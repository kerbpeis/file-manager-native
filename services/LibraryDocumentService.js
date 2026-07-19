import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import {
  buildApiUrl,
  getAuthToken,
  isApiConfigured,
  LibraryDocumentAPI,
} from './api';

const STORAGE_KEY = 'libraryDocuments:v1';

const CATEGORY_META = {
  国家规程: { icon: 'book-open-page-variant-outline', color: '#1F6F8B' },
  企业标准: { icon: 'file-certificate-outline', color: '#5C8DD6' },
  措施模板: { icon: 'clipboard-text-outline', color: '#2F9E7E' },
  验收清单: { icon: 'clipboard-check-outline', color: '#D59327' },
  操作流程: { icon: 'source-branch', color: '#B8574A' },
};

const LOCAL_LIBRARY_CAPABILITIES = {
  canRead: true,
  canCreate: true,
  canUpdate: true,
  canDelete: true,
  canUploadVersion: true,
  canPublishPublic: false,
  defaultVisibility: 'department',
  visibilityOptions: ['department', 'section', 'private'],
  scope: {},
};

const canUseRemoteLibrary = () => isApiConfigured() && Boolean(getAuthToken());

const isRemoteDocument = (document) => (
  Boolean(document?.sourceFile?.downloadUrl) || /^\d+$/.test(String(document?.id || ''))
);

export const stripLibraryDocumentRuntimeState = (document) => {
  if (!document) return document;
  const {
    detailLoading,
    detailLoadError,
    detailLoadedFromCache,
    ...persistableDocument
  } = document;
  return persistableDocument;
};

const getStorage = () => {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    return {
      getItem: (key) => Promise.resolve(window.localStorage.getItem(key)),
      setItem: (key, value) => Promise.resolve(window.localStorage.setItem(key, value)),
    };
  }
  return AsyncStorage;
};

const mergeDocuments = (defaults, stored) => {
  const storedById = Object.fromEntries((stored || []).map((doc) => [doc.id, doc]));
  const mergedDefaults = defaults.map((doc) => ({ ...doc, ...(storedById[doc.id] || {}) }));
  const defaultIds = new Set(defaults.map((doc) => doc.id));
  return [...mergedDefaults, ...(stored || []).filter((doc) => !defaultIds.has(doc.id))];
};

const loadLocalLibraryDocuments = async (defaults) => {
  try {
    const raw = await getStorage().getItem(STORAGE_KEY);
    if (!raw) return defaults;
    return mergeDocuments(defaults, JSON.parse(raw)).map((document) => {
      if (Platform.OS !== 'web' || !document.sourceFile?.transient) return document;
      return { ...document, sourceFile: { ...document.sourceFile, uri: null } };
    });
  } catch (error) {
    console.warn('资料清单读取失败，已恢复默认资料。', error);
    return defaults;
  }
};

const categoryGroups = {
  regulation: ['国家规程', '企业标准'],
  template: ['措施模板', '验收清单'],
  procedure: ['操作流程'],
};

const fileTypeGroups = {
  pdf: ['pdf'],
  word: ['doc', 'docx'],
  spreadsheet: ['xls', 'xlsx', 'csv'],
  presentation: ['ppt', 'pptx'],
  image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'],
  text: ['txt', 'md', 'json', 'log'],
  archive: ['zip', 'rar', '7z'],
};

const normalizeString = (value) => String(value || '').trim();

const parseDocumentDate = (value) => {
  if (!value) return null;
  const normalized = String(value).slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(normalized)
    ? new Date(`${normalized}T00:00:00`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const getStartOfDay = (value = new Date()) => new Date(value.getFullYear(), value.getMonth(), value.getDate());

const getDaysBetween = (from, to) => Math.ceil((getStartOfDay(to) - getStartOfDay(from)) / 86400000);

export const getLibraryDocumentExtension = (document = {}) => {
  const sourceName = document.sourceFile?.name || document.fileName || document.name || document.title || '';
  const directExtension = normalizeString(document.extension || document.sourceFile?.extension).replace(/^\./, '').toLowerCase();
  if (directExtension) return directExtension;
  const matched = String(sourceName).match(/\.([a-z0-9]+)$/i);
  return matched ? matched[1].toLowerCase() : '';
};

export const getLibraryFileType = (document = {}) => {
  const extension = getLibraryDocumentExtension(document);
  const mimeType = normalizeString(document.mimeType || document.sourceFile?.mimeType).toLowerCase();
  if (fileTypeGroups.pdf.includes(extension) || mimeType.includes('pdf')) return 'pdf';
  if (fileTypeGroups.word.includes(extension) || mimeType.includes('word')) return 'word';
  if (fileTypeGroups.spreadsheet.includes(extension) || mimeType.includes('spreadsheet') || mimeType.includes('excel')) return 'spreadsheet';
  if (fileTypeGroups.presentation.includes(extension) || mimeType.includes('presentation') || mimeType.includes('powerpoint')) return 'presentation';
  if (fileTypeGroups.image.includes(extension) || mimeType.startsWith('image/')) return 'image';
  if (fileTypeGroups.text.includes(extension) || mimeType.startsWith('text/')) return 'text';
  if (fileTypeGroups.archive.includes(extension) || mimeType.includes('zip') || mimeType.includes('archive')) return 'archive';
  return 'other';
};

export const getLibraryReviewState = (document = {}, now = new Date()) => {
  const reviewDate = parseDocumentDate(document.reviewDate);
  if (!reviewDate) {
    return { state: 'none', label: '未设复审', caption: '未设置复审日期', daysUntil: null, tone: 'neutral' };
  }

  const daysUntil = getDaysBetween(now, reviewDate);
  if (daysUntil < 0) {
    return { state: 'overdue', label: '复审逾期', caption: `已逾期 ${Math.abs(daysUntil)} 天`, daysUntil, tone: 'error' };
  }
  if (daysUntil <= 60) {
    return { state: 'due', label: '待复审', caption: `${daysUntil} 天后到期`, daysUntil, tone: 'warning' };
  }
  return { state: 'current', label: '复审正常', caption: `${daysUntil} 天后复审`, daysUntil, tone: 'success' };
};

export const getLibraryEffectState = (document = {}) => {
  const rawStatus = normalizeString(document.status || document.remoteStatus || '已生效');
  const lower = rawStatus.toLowerCase();
  if (/(失效|停用|废止|作废|archived|inactive|deleted)/i.test(rawStatus)) {
    return { state: 'inactive', label: rawStatus || '已失效', tone: 'error' };
  }
  if (/(草稿|待发布|draft|pending)/i.test(rawStatus)) {
    return { state: 'pending', label: rawStatus || '待发布', tone: 'warning' };
  }
  if (!rawStatus || lower === 'active' || rawStatus === '已生效') {
    return { state: 'effective', label: '已生效', tone: 'success' };
  }
  return { state: 'effective', label: rawStatus, tone: 'success' };
};

const matchesUpdatedRange = (document, range) => {
  if (!range || range === 'all') return true;
  const daysMap = { '30d': 30, '90d': 90, year: 365 };
  const days = daysMap[range];
  if (!days) return true;
  const updatedAt = parseDocumentDate(document.updatedAt || document.updated_at);
  if (!updatedAt) return false;
  const diffDays = getDaysBetween(updatedAt, new Date());
  return diffDays >= 0 && diffDays <= days;
};

const matchesReviewFilter = (document, review) => {
  if (!review || review === 'all') return true;
  const state = getLibraryReviewState(document).state;
  if (review === 'due') return state === 'due';
  if (review === 'overdue') return state === 'overdue';
  if (review === 'none') return state === 'none';
  if (review === 'current') return state === 'current';
  return true;
};

const matchesStatusFilter = (document, status) => {
  if (!status || status === 'all') return true;
  const state = getLibraryEffectState(document).state;
  if (status === 'effective') return state === 'effective';
  if (status === 'pending') return state === 'pending';
  if (status === 'inactive') return state === 'inactive';
  return true;
};

const filterLocalDocuments = (documents = [], params = {}) => {
  const keyword = String(params.search || '').trim().toLowerCase();
  const category = params.category || 'all';
  const access = params.access || 'all';
  const sort = params.sort || 'title';
  const status = params.status || 'all';
  const profession = params.profession || 'all';
  const section = params.section || 'all';
  const fileType = params.fileType || 'all';
  const updated = params.updated || 'all';
  const review = params.review || 'all';
  const categories = categoryGroups[category] || (category === 'all' ? null : [category]);

  return documents
    .filter((document) => {
      const matchesKeyword = !keyword || [
        document.title,
        document.name,
        document.owner,
        document.profession,
        document.section,
        document.category,
        document.summary,
        ...(document.tags || []),
      ].some((field) => String(field || '').toLowerCase().includes(keyword));
      const canManage = document?.canManage === true || document?.access === 'manage';
      const matchesAccess = access === 'all' || (access === 'manage' ? canManage : !canManage);
      const matchesCategory = !categories || categories.includes(document.category);
      const matchesProfession = profession === 'all' || document.profession === profession;
      const matchesSection = section === 'all' || document.section === section;
      const matchesFileType = fileType === 'all' || getLibraryFileType(document) === fileType;
      return matchesKeyword
        && matchesAccess
        && matchesCategory
        && matchesStatusFilter(document, status)
        && matchesProfession
        && matchesSection
        && matchesFileType
        && matchesUpdatedRange(document, updated)
        && matchesReviewFilter(document, review);
    })
    .sort((a, b) => {
      if (sort === 'category') {
        return String(a.category || '').localeCompare(String(b.category || ''), 'zh-CN')
          || String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN');
      }
      if (sort === 'updated_desc') {
        return (parseDocumentDate(b.updatedAt)?.getTime() || 0) - (parseDocumentDate(a.updatedAt)?.getTime() || 0)
          || String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN');
      }
      if (sort === 'review_asc') {
        return (parseDocumentDate(a.reviewDate)?.getTime() || Number.MAX_SAFE_INTEGER)
          - (parseDocumentDate(b.reviewDate)?.getTime() || Number.MAX_SAFE_INTEGER)
          || String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN');
      }
      if (sort === 'version_desc') {
        return String(b.version || '').localeCompare(String(a.version || ''), 'zh-CN', { numeric: true })
          || String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN');
      }
      return String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN');
    });
};

export const loadLibraryDocumentPage = async (defaults, params = {}) => {
  const page = Math.max(Number.parseInt(params.page || 1, 10), 1);
  const limit = Math.max(Number.parseInt(params.limit || 20, 10), 1);

  if (canUseRemoteLibrary()) {
    try {
      const data = await LibraryDocumentAPI.getDocuments({
        ...params,
        page,
        limit,
      });
      if (Array.isArray(data.documents)) {
        return {
          documents: data.documents,
          pagination: data.pagination || {
            current: page,
            pages: 1,
            total: data.documents.length,
          },
          remote: true,
        };
      }
    } catch (error) {
      console.warn('资料库后端读取失败，已切换到本地资料。', error);
    }
  }

  const localDocuments = filterLocalDocuments(await loadLocalLibraryDocuments(defaults), params);
  const total = localDocuments.length;
  const pages = Math.max(Math.ceil(total / limit), 1);
  const start = (page - 1) * limit;

  return {
    documents: localDocuments.slice(start, start + limit),
    pagination: {
      current: page,
      pages,
      total,
    },
    remote: false,
  };
};

export const loadLibraryDocuments = async (defaults) => {
  const page = await loadLibraryDocumentPage(defaults, { limit: 100, sort: 'title' });
  return page.documents;
};

export const loadLibraryAccess = async () => {
  if (canUseRemoteLibrary()) {
    try {
      const data = await LibraryDocumentAPI.getAccess();
      return {
        ...LOCAL_LIBRARY_CAPABILITIES,
        ...(data.capabilities || {}),
      };
    } catch (error) {
      console.warn('资料库权限读取失败，已使用只读兜底能力。', error);
      return {
        ...LOCAL_LIBRARY_CAPABILITIES,
        canCreate: false,
        canUpdate: false,
        canDelete: false,
        canUploadVersion: false,
      };
    }
  }

  return LOCAL_LIBRARY_CAPABILITIES;
};

const buildLocalLibraryStats = (documents = []) => {
  const activeDocuments = Array.isArray(documents) ? documents : [];
  const countBy = (field) => activeDocuments.reduce((map, document) => {
    const key = document?.[field] || '未归属';
    map[key] = (map[key] || 0) + 1;
    return map;
  }, {});
  const toDistribution = (map) => Object.entries(map)
    .map(([key, total]) => ({ key, label: key, total, downloadCount: 0, viewCount: 0 }))
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'zh-CN'));

  return {
    summary: {
      totalDocuments: activeDocuments.length,
      manageableDocuments: activeDocuments.filter((document) => document?.canManage === true || document?.access === 'manage').length,
      totalVersions: activeDocuments.reduce((total, document) => total + Math.max(1, document?.versionHistory?.length || 1), 0),
      totalDownloads: activeDocuments.reduce((total, document) => total + Number(document?.downloadCount || 0), 0),
      totalViews: activeDocuments.reduce((total, document) => total + Number(document?.viewCount || 0), 0),
      updatedLast30Days: activeDocuments.length,
      createdLast30Days: 0,
      reviewOverdue: 0,
      reviewDueSoon: 0,
    },
    distributions: {
      byCategory: toDistribution(countBy('category')),
      byProfession: toDistribution(countBy('profession')),
      bySection: toDistribution(countBy('section')),
    },
    recentDocuments: activeDocuments.slice(0, 5),
    recentActivities: [],
    capabilities: LOCAL_LIBRARY_CAPABILITIES,
    local: true,
  };
};

export const loadLibraryStats = async (documents = []) => {
  if (canUseRemoteLibrary()) {
    try {
      return await LibraryDocumentAPI.getStats({ recentLimit: 5, activityLimit: 6 });
    } catch (error) {
      console.warn('资料库统计读取失败，已使用本地统计。', error);
    }
  }

  return buildLocalLibraryStats(documents);
};

export const saveLibraryDocuments = async (documents) => {
  if (canUseRemoteLibrary()) {
    return true;
  }

  try {
    await getStorage().setItem(STORAGE_KEY, JSON.stringify(documents));
    return true;
  } catch (error) {
    console.warn('资料清单保存失败。', error);
    return false;
  }
};

export const loadLibraryDocumentDetail = async (document, options = {}) => {
  if (!document) return null;
  if (canUseRemoteLibrary() && isRemoteDocument(document)) {
    try {
      return await LibraryDocumentAPI.getDocument(document.id);
    } catch (error) {
      if (typeof options.onRemoteError === 'function') {
        options.onRemoteError(error);
      }
      console.warn('资料详情后端读取失败，使用当前列表数据。', error);
      return {
        ...document,
        detailLoadError: error?.message || '资料详情后端读取失败',
        detailLoadedFromCache: true,
      };
    }
  }
  return document;
};

export const buildDocumentPreviewText = (document) => {
  const tags = (document.tags || []).join('、') || '未设置';
  const versions = (document.versionHistory || [])
    .map((item) => `${item.version}  ${item.date}\n${item.note}`)
    .join('\n\n');

  return [
    '资料预览（由原型生成，不是正式 PDF 文件）',
    '',
    document.title,
    `${document.version}`,
    '',
    `适用路径：${document.profession} / ${document.section} / ${document.category}`,
    `发布单位：${document.issuer || document.owner}`,
    `批准单位：${document.approver || '未设置'}`,
    `生效日期：${document.effectiveDate || '未设置'}`,
    `标签：${tags}`,
    '',
    '资料摘要',
    document.summary || '暂无摘要。',
    '',
    '执行提示',
    '1. 资料库仅收录已明确、已生效文件，使用前确认资料版本和适用科室。',
    '2. 正式执行前结合现场条件完成风险辨识与审批。',
    '3. 过程记录、确认结果和成果文件应按要求归档。',
    '',
    '版本记录',
    versions || '暂无版本记录。',
  ].join('\n');
};

const sanitizeFileName = (value) => String(value || '资料')
  .replace(/[\\/:*?"<>|]/g, '-')
  .replace(/\s+/g, ' ')
  .trim();

export const downloadLibraryDocument = async (document) => {
  const sourceFile = document.sourceFile;
  const generatedName = `${sanitizeFileName(document.title)}-${sanitizeFileName(document.version)}-预览.txt`;

  if (canUseRemoteLibrary() && isRemoteDocument(document)) {
    const { downloadUrl, file } = await LibraryDocumentAPI.getDownload(document.id);
    const fileName = file?.name || sourceFile?.name || generatedName;
    const url = buildApiUrl(downloadUrl);
    const headers = { Authorization: `Bearer ${getAuthToken()}` };

    if (Platform.OS === 'web') {
      const response = await fetch(url, { headers });
      if (!response.ok) throw new Error('资料下载失败');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      return { status: 'started', fileName };
    }

    if (!FileSystem.cacheDirectory) throw new Error('无法访问设备临时目录');
    const targetUri = `${FileSystem.cacheDirectory}${sanitizeFileName(fileName)}`;
    const downloaded = await FileSystem.downloadAsync(url, targetUri, { headers });
    const sharingAvailable = await Sharing.isAvailableAsync();
    if (!sharingAvailable) throw new Error('当前设备不支持系统保存或分享面板');
    await Sharing.shareAsync(downloaded.uri, {
      dialogTitle: `保存 ${fileName}`,
      mimeType: file?.mimeType || sourceFile?.mimeType || 'application/octet-stream',
    });
    return { status: 'shared', fileName };
  }

  if (Platform.OS === 'web') {
    if (sourceFile?.uri && /^https?:|^blob:|^data:/.test(sourceFile.uri)) {
      const anchor = window.document.createElement('a');
      anchor.href = sourceFile.uri;
      anchor.download = sourceFile.name || generatedName;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return { status: 'started', fileName: sourceFile.name || generatedName };
    }

    const blob = new Blob([buildDocumentPreviewText(document)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = generatedName;
    window.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { status: 'started', fileName: generatedName, generated: true };
  }

  const sharingAvailable = await Sharing.isAvailableAsync();
  if (!sharingAvailable) throw new Error('当前设备不支持系统保存或分享面板');

  let fileUri = sourceFile?.uri;
  let fileName = sourceFile?.name;
  if (!fileUri) {
    if (!FileSystem.cacheDirectory) throw new Error('无法访问设备临时目录');
    fileName = generatedName;
    fileUri = `${FileSystem.cacheDirectory}${generatedName}`;
    await FileSystem.writeAsStringAsync(fileUri, buildDocumentPreviewText(document), {
      encoding: FileSystem.EncodingType.UTF8,
    });
  }

  await Sharing.shareAsync(fileUri, {
    dialogTitle: `保存 ${fileName || document.title}`,
    mimeType: sourceFile?.mimeType || 'text/plain',
    UTI: sourceFile?.mimeType === 'application/pdf' ? 'com.adobe.pdf' : 'public.plain-text',
  });
  return { status: 'shared', fileName: fileName || generatedName, generated: !sourceFile?.uri };
};

const cleanSourceFile = (sourceFile) => sourceFile && ({
  name: sourceFile.name,
  uri: sourceFile.uri,
  mimeType: sourceFile.mimeType,
  size: sourceFile.size,
  transient: sourceFile.transient,
});

const parseTagInput = (value) => {
  if (Array.isArray(value)) return value.map((tag) => String(tag).trim()).filter(Boolean);
  return String(value || '')
    .split(/[,，、\n]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
};

const normalizeDateInput = (value) => {
  if (!value) return '';
  return String(value).trim();
};

const getCategoryMeta = (category) => CATEGORY_META[category] || {
  icon: 'file-document-outline',
  color: '#1F6F8B',
};

const buildDocumentMetadata = (form, fallback = {}) => {
  const today = new Date().toISOString().slice(0, 10);
  const category = form.category || fallback.category || '资料';
  const categoryMeta = getCategoryMeta(category);

  return {
    title: form.title?.trim() || fallback.title || fallback.name || '',
    versionLabel: form.version?.trim() || fallback.version || 'V1',
    summary: form.summary?.trim() || fallback.summary || fallback.description || '',
    note: form.note?.trim() || '初始版本',
    category,
    profession: form.profession?.trim() || fallback.profession || '',
    section: form.section?.trim() || fallback.section || '',
    effectiveDate: normalizeDateInput(form.effectiveDate) || fallback.effectiveDate || today,
    reviewDate: normalizeDateInput(form.reviewDate) || fallback.reviewDate || '',
    issuer: form.issuer?.trim() || fallback.issuer || fallback.owner || form.profession?.trim() || '',
    approver: form.approver?.trim() || fallback.approver || '',
    tags: Object.prototype.hasOwnProperty.call(form, 'tags') ? parseTagInput(form.tags) : (fallback.tags || []),
    icon: categoryMeta.icon,
    color: categoryMeta.color,
    visibility: form.visibility || fallback.visibility || 'department',
  };
};

export const createLibraryDocument = async (form, sourceFile) => {
  const today = new Date().toISOString().slice(0, 10);
  const metadata = buildDocumentMetadata(form);

  if (canUseRemoteLibrary()) {
    const data = await LibraryDocumentAPI.createDocument(sourceFile, metadata);
    if (data.document?.id) {
      return LibraryDocumentAPI.getDocument(data.document.id);
    }
    return data.document;
  }

  const storedSourceFile = cleanSourceFile(sourceFile);
  const version = metadata.versionLabel;
  return {
    id: `local-doc-${Date.now()}`,
    title: metadata.title,
    name: metadata.title,
    owner: metadata.issuer,
    profession: metadata.profession,
    section: metadata.section,
    category: metadata.category,
    version,
    updatedAt: today,
    createdAt: today,
    status: '已生效',
    effectiveDate: metadata.effectiveDate,
    reviewDate: metadata.reviewDate,
    issuer: metadata.issuer,
    approver: metadata.approver,
    icon: metadata.icon,
    color: metadata.color,
    tags: metadata.tags,
    summary: metadata.summary,
    description: metadata.summary,
    canManage: true,
    access: 'manage',
    sourceFile: storedSourceFile,
    versionHistory: [{
      version,
      date: today,
      note: metadata.note,
      sourceFile: storedSourceFile ? {
        name: storedSourceFile.name,
        mimeType: storedSourceFile.mimeType,
        size: storedSourceFile.size,
      } : null,
    }],
  };
};

export const updateLibraryDocument = async (document, form) => {
  const today = new Date().toISOString().slice(0, 10);
  const metadata = buildDocumentMetadata(form, document);

  if (canUseRemoteLibrary() && isRemoteDocument(document)) {
    await LibraryDocumentAPI.updateDocument(document.id, metadata);
    return LibraryDocumentAPI.getDocument(document.id);
  }

  return {
    ...document,
    title: metadata.title,
    name: metadata.title,
    owner: metadata.issuer,
    profession: metadata.profession,
    section: metadata.section,
    category: metadata.category,
    effectiveDate: metadata.effectiveDate,
    reviewDate: metadata.reviewDate,
    issuer: metadata.issuer,
    approver: metadata.approver,
    icon: metadata.icon,
    color: metadata.color,
    tags: metadata.tags,
    summary: metadata.summary,
    description: metadata.summary,
    visibility: metadata.visibility,
    updatedAt: today,
  };
};

export const deleteLibraryDocument = async (document) => {
  if (canUseRemoteLibrary() && isRemoteDocument(document)) {
    await LibraryDocumentAPI.deleteDocument(document.id);
  }
  return true;
};

export const createUpdatedDocumentVersion = (document, form, sourceFile) => {
  const today = new Date().toISOString().slice(0, 10);
  const storedSourceFile = cleanSourceFile(sourceFile);
  const nextVersion = {
    version: form.version.trim(),
    date: today,
    note: form.note.trim(),
    sourceFile: storedSourceFile ? {
      name: storedSourceFile.name,
      mimeType: storedSourceFile.mimeType,
      size: storedSourceFile.size,
    } : null,
  };

  return {
    ...document,
    version: nextVersion.version,
    status: '已生效',
    effectiveDate: today,
    updatedAt: today,
    sourceFile: storedSourceFile,
    versionHistory: [nextVersion, ...(document.versionHistory || [])],
  };
};

export const publishLibraryDocumentVersion = async (document, form, sourceFile) => {
  if (canUseRemoteLibrary() && isRemoteDocument(document)) {
    await LibraryDocumentAPI.uploadNewVersion(document.id, sourceFile, {
      versionLabel: form.version.trim(),
      note: form.note.trim(),
    });
    return LibraryDocumentAPI.getDocument(document.id);
  }

  return createUpdatedDocumentVersion(document, form, sourceFile);
};
