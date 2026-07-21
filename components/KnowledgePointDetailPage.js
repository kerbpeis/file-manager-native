import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, borderRadius, shadows } from '../constants/theme';
import StorageManager from '../utils/StorageManager';
import {
  buildApiUrl,
  FileAPI,
  getAuthToken,
  isApiConfigured,
  KnowledgePointAPI,
} from '../services/api';
import {
  favoriteSectionFileToPrivateKnowledge,
  favoriteSectionGroupToPrivateKnowledge,
  unfavoriteSectionFileFromPrivateKnowledge,
  unfavoriteSectionGroupFromPrivateKnowledge,
} from '../services/PrivateKnowledgeService';
import { updateSectionKnowledgePoint } from '../services/SectionKnowledgeService';

// ---- Helpers ----

const formatFileSize = (bytes) => {
  if (!bytes && bytes !== 0) return '未知大小';
  const b = Number(bytes);
  if (Number.isNaN(b)) return String(bytes);
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
  return (b / 1048576).toFixed(1) + ' MB';
};

const getFileIcon = (fileName) => {
  const ext = (fileName || '').toLowerCase().split('.').pop();
  const map = { pdf: 'file-pdf-box', doc: 'file-word', docx: 'file-word', xls: 'file-excel', xlsx: 'file-excel', ppt: 'file-powerpoint', pptx: 'file-powerpoint', jpg: 'file-image', jpeg: 'file-image', png: 'file-image', gif: 'file-image', mp4: 'file-video', mov: 'file-video', zip: 'zip-box', rar: 'zip-box', csv: 'table', md: 'file-document-edit', txt: 'file-document-outline' };
  return map[ext] || 'file-document-outline';
};

const getFileIconColor = (fileName) => {
  const ext = (fileName || '').toLowerCase().split('.').pop();
  const map = { pdf: colors.error, doc: colors.primary, docx: colors.primary, xls: colors.success, xlsx: colors.success, ppt: colors.warning, pptx: colors.warning };
  return map[ext] || colors.primary;
};

const getFileTypeBadge = (fileName) => {
  const ext = (fileName || '').toLowerCase().split('.').pop();
  const map = { pdf: 'PDF', doc: 'DOC', docx: 'DOC', xls: 'XLS', xlsx: 'XLS', ppt: 'PPT', pptx: 'PPT', jpg: 'IMG', jpeg: 'IMG', png: 'IMG', gif: 'IMG', mp4: 'VID', mov: 'VID', zip: 'ZIP', rar: 'RAR' };
  return map[ext] || 'FILE';
};

const sanitizeFileName = (value) => String(value || '资料').replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
const canUseRemoteFiles = () => isApiConfigured() && Boolean(getAuthToken());
const parseLooseTags = (value) => String(value || '')
  .split(/[，,、\s]+/)
  .map((item) => item.trim())
  .filter(Boolean);
const normalizeSearchText = (value) => String(value || '').trim().toLowerCase();

const fileFilterOptions = [
  { id: 'all', label: '全部', icon: 'folder-outline' },
  { id: 'favorite', label: '已收藏', icon: 'star-outline' },
  { id: 'document', label: '文档', icon: 'file-document-outline' },
  { id: 'sheet', label: '表格', icon: 'file-excel-outline' },
  { id: 'image', label: '图片', icon: 'file-image-outline' },
  { id: 'media', label: '音视频', icon: 'file-video-outline' },
  { id: 'archive', label: '压缩包', icon: 'folder-zip-outline' },
  { id: 'remote', label: '后端文件', icon: 'cloud-outline' },
  { id: 'local', label: '本地文件', icon: 'cellphone-link' },
];

const getFileFilterKind = (file) => {
  const ext = getFileExtension(file?.name);
  const mime = String(file?.mimeType || file?.type || '').toLowerCase();
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'heic'].includes(ext)) return 'image';
  if (mime.startsWith('video/') || mime.startsWith('audio/') || ['mp4', 'mov', 'avi', 'mp3', 'wav', 'm4a'].includes(ext)) return 'media';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'sheet';
  if (['zip', 'rar', '7z'].includes(ext)) return 'archive';
  return 'document';
};

const fileMatchesFilter = (file, filterId) => {
  if (filterId === 'all') return true;
  if (filterId === 'favorite') return Boolean(file?.isFavorited);
  if (filterId === 'remote') return Boolean(file?.remote);
  if (filterId === 'local') return !file?.remote;
  return getFileFilterKind(file) === filterId;
};

const fileMatchesSearch = (file, query) => {
  const normalized = normalizeSearchText(query);
  if (!normalized) return true;
  return [
    file?.name,
    file?.description,
    file?.type,
    file?.mimeType,
    file?.extension,
    file?.uploadDate,
    file?.date,
    ...(Array.isArray(file?.tags) ? file.tags : []),
  ].some((value) => normalizeSearchText(value).includes(normalized));
};

const normalizeApiFile = (file) => ({
  ...file,
  id: String(file.id || file._id),
  name: file.name || file.originalName || '未命名文件',
  type: file.mimeType || file.extension || file.type || 'file',
  size: Number(file.size || 0),
  uploadDate: file.createdAt || file.updatedAt,
  date: file.createdAt || file.updatedAt,
  remote: true,
  isFavorited: Boolean(file.isFavorited),
});

const getFileExtension = (fileName = '') => String(fileName || '').toLowerCase().split('.').pop();

const getPreviewKind = (file, mimeType = '') => {
  const ext = getFileExtension(file?.name);
  const mime = String(mimeType || file?.mimeType || file?.type || '').toLowerCase();
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(ext)) return 'image';
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (mime.startsWith('text/') || ['txt', 'md', 'csv', 'json', 'log'].includes(ext)) return 'text';
  return 'summary';
};

const makeDataBlobUrl = (file) => {
  if (!file?.data || typeof file.data !== 'string' || typeof Blob === 'undefined' || typeof URL === 'undefined') return null;
  const base64 = file.data.includes('base64,') ? file.data.split('base64,')[1] : file.data;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: file.mimeType || file.type || 'application/octet-stream' });
  return URL.createObjectURL(blob);
};

const buildViewerContent = (file, point) => {
  const ext = (file.name || '').toLowerCase().split('.').pop();
  const displayName = (file.name || '未命名').replace(/\.[^.]+$/, '');
  const isImage = ['jpg', 'jpeg', 'png', 'gif', 'tiff', 'tif', 'bmp', 'webp'].includes(ext);

  return {
    title: displayName,
    meta: [
      { label: '类型', value: file.type || file.mimeType || ext.toUpperCase() },
      { label: '大小', value: formatFileSize(file.size) },
      { label: '上传日期', value: file.uploadDate ? new Date(file.uploadDate).toLocaleDateString('zh-CN') : (file.date || '未知') },
      { label: '所属资料', value: point?.name || '未命名' },
    ],
    preview: [
      `资料预览 — ${displayName}`,
      '',
      `所属资料：${point?.name || '未命名'}`,
      `文件类型：${ext.toUpperCase()}`,
      `文件大小：${formatFileSize(file.size)}`,
      `所属科室：${point?.profession || ''} / ${point?.department || ''}`,
      `分类：${point?.category || '未分类'}`,
      `标签：${(point?.tags || []).join('、') || '未设置'}`,
      '',
      isImage ? '[ 图片文件 — 建议下载后查看完整内容 ]' : '[ 文档内容 — 此预览由系统生成，正式内容以源文件为准 ]',
      '',
      '提示：点击下方"下载"按钮获取原始文件，或返回文件列表选择其他文件阅览。',
    ].join('\n'),
  };
};

const downloadFile = async (file) => {
  if (file?.remote && canUseRemoteFiles()) {
    const link = await FileAPI.downloadFile(file.id);
    const url = buildApiUrl(link.downloadUrl);
    const fileName = link.file?.name || file.name || 'download';
    const token = getAuthToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    if (Platform.OS === 'web') {
      const response = await fetch(url, { headers });
      if (!response.ok) throw new Error('下载失败');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      return { fileName };
    }

    const sharingAvailable = await Sharing.isAvailableAsync();
    if (!sharingAvailable) throw new Error('当前设备不支持系统分享面板');
    if (!FileSystem.cacheDirectory) throw new Error('无法访问手机临时存储目录');
    const targetUri = `${FileSystem.cacheDirectory}${sanitizeFileName(fileName)}`;
    const result = await FileSystem.downloadAsync(url, targetUri, { headers });
    await Sharing.shareAsync(result.uri, { dialogTitle: `保存 ${fileName}`, mimeType: link.file?.mimeType || file.mimeType || 'application/octet-stream' });
    return { fileName };
  }

  if (Platform.OS === 'web') {
    if (file.uri && /^https?:|^blob:|^data:/.test(file.uri)) {
      const anchor = window.document.createElement('a');
      anchor.href = file.uri;
      anchor.download = file.name || 'download';
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return { fileName: file.name };
    }
    if (file.data && typeof file.data === 'string') {
      let base64 = file.data.includes('base64,') ? file.data.split('base64,')[1] : file.data;
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: file.mimeType || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = file.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { fileName: file.name };
    }
    throw new Error(`文件 ${file.name} 数据不可用`);
  }

  const sharingAvailable = await Sharing.isAvailableAsync();
  if (!sharingAvailable) throw new Error('当前设备不支持系统分享面板');

  let fileUri = file.uri;
  if (!fileUri && file.data && FileSystem.cacheDirectory) {
    fileUri = `${FileSystem.cacheDirectory}${sanitizeFileName(file.name)}`;
    await FileSystem.writeAsStringAsync(fileUri, file.data, { encoding: FileSystem.EncodingType.Base64 });
  }
  if (!fileUri) throw new Error('无法访问文件数据');

  await Sharing.shareAsync(fileUri, { dialogTitle: `保存 ${file.name}`, mimeType: file.mimeType || 'application/octet-stream' });
  return { fileName: file.name };
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---- Sub-components ----

const HeaderButton = ({ icon, label, onPress, disabled }) => (
  <TouchableOpacity style={s.headerBtn} onPress={onPress} disabled={disabled} activeOpacity={0.72} accessibilityRole="button" accessibilityLabel={label}>
    <MaterialCommunityIcons name={icon} size={23} color={colors.text} />
  </TouchableOpacity>
);

// Inline file viewer panel
const ViewerPanel = ({
  file,
  point,
  onDownload,
  busyAction,
  previewState,
  versions = [],
  versionsLoading,
  canManage,
  onUploadVersion,
  onRefreshVersions,
}) => {
  if (!file) {
    return (
      <View style={s.viewerEmpty}>
        <MaterialCommunityIcons name="file-document-outline" size={48} color={colors.border} />
        <Text style={s.viewerEmptyTitle}>选择文件以阅览</Text>
        <Text style={s.viewerEmptySub}>点击左侧文件即可在线阅览内容</Text>
      </View>
    );
  }

  const vc = buildViewerContent(file, point);
  const renderPreview = () => {
    if (previewState?.fileId === String(file.id) && previewState.status === 'loading') {
      return (
        <View style={s.realPreviewLoading}>
          <ActivityIndicator color={colors.primary} size="small" />
          <Text style={s.realPreviewHint}>正在加载原文件预览</Text>
        </View>
      );
    }

    if (previewState?.fileId === String(file.id) && previewState.status === 'ready' && previewState.url) {
      if (previewState.kind === 'image') {
        return React.createElement('img', {
          src: previewState.url,
          alt: file.name,
          style: {
            display: 'block',
            maxWidth: '100%',
            maxHeight: 560,
            margin: '0 auto',
            objectFit: 'contain',
          },
        });
      }

      return React.createElement('iframe', {
        src: previewState.url,
        title: file.name,
        style: {
          width: '100%',
          minHeight: 560,
          border: 0,
          background: colors.white,
        },
      });
    }

    return <Text style={s.docContent}>{vc.preview}</Text>;
  };

  const latestVersion = versions[0];
  return (
    <View style={s.viewerWrap}>
      {/* Toolbar */}
      <View style={s.viewerBar}>
        <View style={s.viewerBarLeft}>
          <MaterialCommunityIcons name={getFileIcon(file.name)} size={18} color={getFileIconColor(file.name)} />
          <Text style={s.viewerBarName} numberOfLines={1}>{file.name}</Text>
        </View>
        <Text style={s.viewerBarPages}>{formatFileSize(file.size)}</Text>
      </View>

      {/* Document page */}
      <ScrollView style={s.viewerScroll} contentContainerStyle={s.viewerScrollInner} showsVerticalScrollIndicator>
        <View style={s.docPage}>
          <Text style={s.docTitle}>{vc.title}</Text>

          {/* Metadata row */}
          <View style={s.docMetaRow}>
            {vc.meta.map((m, i) => (
              <View key={i} style={s.docMetaItem}>
                <Text style={s.docMetaLabel}>{m.label}</Text>
                <Text style={s.docMetaValue}>{m.value}</Text>
              </View>
            ))}
          </View>

          <View style={s.docDivider} />

          {/* Preview content */}
          {renderPreview()}

          <View style={s.docDivider} />

          {/* Page indicator */}
          <Text style={s.docPageNum}>
            {previewState?.fileId === String(file.id) && previewState.status === 'ready' ? '原文件预览' : '资料摘要预览'}
          </Text>

          {file.remote && (
            <View style={s.versionPanel}>
              <View style={s.versionHead}>
                <View>
                  <Text style={s.versionTitle}>版本记录</Text>
                  <Text style={s.versionCaption}>
                    {latestVersion?.version ? `当前 ${latestVersion.version}` : '当前文件版本'}
                  </Text>
                </View>
                <View style={s.versionActions}>
                  <TouchableOpacity style={s.versionIconBtn} onPress={() => onRefreshVersions?.(file)} disabled={versionsLoading || !!busyAction} activeOpacity={0.72}>
                    {versionsLoading ? <ActivityIndicator size="small" color={colors.primary} /> : <MaterialCommunityIcons name="refresh" size={17} color={colors.primary} />}
                  </TouchableOpacity>
                  {canManage && (
                    <TouchableOpacity style={s.versionUploadBtn} onPress={() => onUploadVersion?.(file)} disabled={!!busyAction} activeOpacity={0.78}>
                      {busyAction === 'version' ? <ActivityIndicator size="small" color={colors.white} /> : <MaterialCommunityIcons name="upload-outline" size={16} color={colors.white} />}
                      <Text style={s.versionUploadText}>{busyAction === 'version' ? '上传中' : '上传新版'}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              {versions.length > 0 ? (
                versions.slice(0, 4).map((version) => (
                  <View key={version.id || version._id} style={s.versionRow}>
                    <View style={s.versionDot} />
                    <View style={s.versionBody}>
                      <Text style={s.versionName}>{version.version || `V${version.versionNumber || ''}`}</Text>
                      <Text style={s.versionMeta} numberOfLines={1}>
                        {version.sourceFile?.name || file.name} · {formatFileSize(version.size || version.sourceFile?.size)}
                      </Text>
                    </View>
                    <Text style={s.versionDate}>{version.createdAt ? new Date(version.createdAt).toLocaleDateString('zh-CN') : ''}</Text>
                  </View>
                ))
              ) : (
                <Text style={s.versionEmpty}>{versionsLoading ? '正在读取版本记录' : '暂无版本记录'}</Text>
              )}
            </View>
          )}

          {/* Download button */}
          <TouchableOpacity style={s.docDlBtn} onPress={() => onDownload(file)} disabled={!!busyAction} activeOpacity={0.82}>
            {busyAction === 'download' ? (
              <ActivityIndicator color={colors.white} size="small" />
            ) : (
              <MaterialCommunityIcons name="download-outline" size={18} color={colors.white} />
            )}
            <Text style={s.docDlBtnText}>{busyAction === 'download' ? '处理中' : '下载此文件'}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

// ---- Main Component ----

const KnowledgePointDetailPage = ({
  visible,
  knowledgePoint,
  onClose,
  userDepartment,
  userSection,
  sectionInfo,
  canManageFiles,
  fileCapabilities,
  onUpdateKnowledgePoint,
  onTabChange,
  onImmersiveChange,
}) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width < 768;

  const [localPoint, setLocalPoint] = useState(null);
  const [showMore, setShowMore] = useState(false);
  const [busyAction, setBusyAction] = useState(null);
  const [notice, setNotice] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [viewedFile, setViewedFile] = useState(null);  // file being viewed inline
  const [filesLoading, setFilesLoading] = useState(false);
  const [filesLoadError, setFilesLoadError] = useState('');
  const [previewState, setPreviewState] = useState({ status: 'idle', fileId: null, url: null, kind: 'summary' });
  const [fileVersions, setFileVersions] = useState([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [mobileViewerVisible, setMobileViewerVisible] = useState(false);
  const [mobileViewerFile, setMobileViewerFile] = useState(null);
  const [showMoveFilesModal, setShowMoveFilesModal] = useState(false);
  const [moveFileIds, setMoveFileIds] = useState([]);
  const [moveTargetPointId, setMoveTargetPointId] = useState('');
  const [remoteMoveTargets, setRemoteMoveTargets] = useState([]);
  const [moveTargetsLoading, setMoveTargetsLoading] = useState(false);
  const [moveTargetsError, setMoveTargetsError] = useState('');
  const [fileActionTarget, setFileActionTarget] = useState(null);
  const [fileEditTarget, setFileEditTarget] = useState(null);
  const [fileEditName, setFileEditName] = useState('');
  const [fileEditDesc, setFileEditDesc] = useState('');
  const [fileEditTags, setFileEditTags] = useState('');
  const [fileSearchQuery, setFileSearchQuery] = useState('');
  const [fileFilter, setFileFilter] = useState('all');
  const [showFileFilters, setShowFileFilters] = useState(false);

  // Derive point data
  const point = useMemo(() => {
    if (!knowledgePoint) return null;
    const merged = { ...knowledgePoint, ...(localPoint || {}) };
    const profName = sectionInfo?.profession?.name || knowledgePoint.profession || '';
    const deptName = sectionInfo?.department || knowledgePoint.department || '';
    return {
      ...merged,
      name: merged.name || '未命名资料',
      description: merged.description || '',
      category: merged.category || '资料',
      tags: merged.tags || [],
      profession: profName,
      department: deptName,
      icon: merged.icon || 'file-document-outline',
      color: merged.color || colors.primary,
      files: merged.files || [],
      id: merged.id,
    };
  }, [knowledgePoint, localPoint, sectionInfo]);

  const isUserSection = typeof canManageFiles === 'boolean'
    ? canManageFiles
    : Boolean(userDepartment && userSection && point?.profession && point?.department && userDepartment === point.profession && userSection === point.department);
  const canUploadFiles = fileCapabilities?.canUpload ?? isUserSection;
  const canEditFiles = fileCapabilities?.canEdit ?? isUserSection;
  const canDeleteFiles = fileCapabilities?.canDelete ?? isUserSection;
  const canUploadVersions = fileCapabilities?.canUploadVersion ?? canEditFiles;
  const canEditGroup = fileCapabilities?.canEditGroup ?? isUserSection;
  const sectionKnowledgePoints = useMemo(
    () => Array.isArray(sectionInfo?.knowledgePoints) ? sectionInfo.knowledgePoints : [],
    [sectionInfo?.knowledgePoints]
  );
  const moveTargetPoints = useMemo(() => {
    const byId = new Map();
    [...sectionKnowledgePoints, ...remoteMoveTargets].forEach((item) => {
      if (!item?.id || String(item.id) === String(point?.id)) return;
      const itemId = String(item.id);
      if (!byId.has(itemId)) {
        byId.set(itemId, {
          ...item,
          id: itemId,
          files: Array.isArray(item.files) ? item.files : [],
        });
      }
    });
    return Array.from(byId.values());
  }, [point?.id, remoteMoveTargets, sectionKnowledgePoints]);
  const canMoveFiles = canEditFiles || canUploadFiles || canEditGroup;
  const canSelectFiles = canDeleteFiles || canMoveFiles;

  const loadMoveTargets = useCallback(async () => {
    if (!point?.id || !canUseRemoteFiles()) return [];
    const professionName = sectionInfo?.profession?.name || point.profession || knowledgePoint?.profession || '';
    const departmentName = sectionInfo?.department || point.department || knowledgePoint?.department || knowledgePoint?.section || '';
    const params = { limit: 200, sortBy: 'name', sortOrder: 'asc' };
    if (professionName) params.professionId = professionName;
    if (departmentName) params.departmentId = departmentName;

    setMoveTargetsLoading(true);
    setMoveTargetsError('');
    try {
      const data = await KnowledgePointAPI.getKnowledgePoints(params);
      const targets = Array.isArray(data?.knowledgePoints)
        ? data.knowledgePoints.filter((item) => String(item.id) !== String(point.id))
        : [];
      setRemoteMoveTargets(targets);
      return targets;
    } catch (error) {
      const message = error?.message || '目标文件夹读取失败';
      setMoveTargetsError(message);
      return [];
    } finally {
      setMoveTargetsLoading(false);
    }
  }, [
    knowledgePoint?.department,
    knowledgePoint?.profession,
    knowledgePoint?.section,
    point?.department,
    point?.id,
    point?.profession,
    sectionInfo?.department,
    sectionInfo?.profession?.name,
  ]);

  useEffect(() => {
    setRemoteMoveTargets([]);
    setMoveTargetsError('');
    setMoveTargetPointId('');
  }, [point?.id]);

  useEffect(() => {
    if (!visible || !canMoveFiles || sectionKnowledgePoints.length > 1 || !canUseRemoteFiles()) return;
    loadMoveTargets();
  }, [canMoveFiles, loadMoveTargets, sectionKnowledgePoints.length, visible]);

  useEffect(() => {
    if (showMoveFilesModal && !moveTargetPointId && moveTargetPoints.length > 0) {
      setMoveTargetPointId(String(moveTargetPoints[0].id));
    }
  }, [moveTargetPointId, moveTargetPoints, showMoveFilesModal]);

  const reloadFiles = useCallback(async () => {
    if (!knowledgePoint?.id || !visible) return;
    setFilesLoading(true);
    setFilesLoadError('');
    let remoteFailed = null;

    try {
      if (knowledgePoint.remote && canUseRemoteFiles()) {
        try {
          const data = await FileAPI.getFiles({
            knowledgePoint: knowledgePoint.id,
            limit: 100,
            sortBy: 'createdAt',
            sortOrder: 'desc',
          });
          if (Array.isArray(data.files)) {
            const remoteFiles = data.files.map(normalizeApiFile);
            setLocalPoint((prev) => ({
              ...(prev || knowledgePoint),
              files: remoteFiles,
              fileCount: remoteFiles.length,
            }));
            return;
          }
        } catch (error) {
          remoteFailed = error;
          console.warn('文件列表后端读取失败，已切换到本地文件。', error);
        }
      }

      const stored = await StorageManager.getFilesForKnowledgePoint(knowledgePoint.id);
      if (Array.isArray(stored)) {
        setLocalPoint((prev) => ({ ...(prev || knowledgePoint), files: stored, fileCount: stored.length }));
      }
      if (remoteFailed) {
        setFilesLoadError(remoteFailed?.message || '后端文件清单读取失败，已尝试使用本地缓存。');
      }
    } finally {
      setFilesLoading(false);
    }
  }, [knowledgePoint, visible]);

  // Load persisted files
  useEffect(() => {
    reloadFiles();
  }, [reloadFiles]);

  const loadFileVersions = useCallback(async (file) => {
    if (!file?.remote || !canUseRemoteFiles()) {
      setFileVersions([]);
      return;
    }

    setVersionsLoading(true);
    try {
      const versions = await FileAPI.getFileVersions(file.id);
      setFileVersions(Array.isArray(versions) ? versions : []);
    } catch (error) {
      console.warn('文件版本记录读取失败。', error);
      setFileVersions([]);
    } finally {
      setVersionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible || !viewedFile) {
      setFileVersions([]);
      return;
    }
    loadFileVersions(viewedFile);
  }, [loadFileVersions, viewedFile?.id, visible]);

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    const clearPreview = () => {
      if (objectUrl && typeof URL !== 'undefined') URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    };

    const loadPreview = async () => {
      if (!visible || !viewedFile) {
        setPreviewState({ status: 'idle', fileId: null, url: null, kind: 'summary' });
        return;
      }

      const fileId = String(viewedFile.id);
      const previewKind = getPreviewKind(viewedFile);
      if (Platform.OS !== 'web' || previewKind === 'summary') {
        setPreviewState({ status: 'summary', fileId, url: null, kind: previewKind });
        return;
      }

      setPreviewState({ status: 'loading', fileId, url: null, kind: previewKind });
      try {
        if (!viewedFile.remote && viewedFile.uri && /^https?:|^blob:|^data:/.test(viewedFile.uri)) {
          if (active) setPreviewState({ status: 'ready', fileId, url: viewedFile.uri, kind: previewKind });
          return;
        }

        if (!viewedFile.remote && viewedFile.data) {
          objectUrl = makeDataBlobUrl(viewedFile);
          if (active && objectUrl) setPreviewState({ status: 'ready', fileId, url: objectUrl, kind: previewKind });
          return;
        }

        if (viewedFile.remote && canUseRemoteFiles()) {
          const link = await FileAPI.downloadFile(viewedFile.id);
          const token = getAuthToken();
          const response = await fetch(buildApiUrl(link.downloadUrl), {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
          if (!response.ok) throw new Error('原文件读取失败');
          const blob = await response.blob();
          objectUrl = URL.createObjectURL(blob);
          if (active) {
            setPreviewState({
              status: 'ready',
              fileId,
              url: objectUrl,
              kind: getPreviewKind(viewedFile, blob.type || link.file?.mimeType),
            });
          }
          return;
        }

        setPreviewState({ status: 'summary', fileId, url: null, kind: previewKind });
      } catch (error) {
        console.warn('原文件预览加载失败。', error);
        if (active) setPreviewState({ status: 'error', fileId, url: null, kind: previewKind });
      }
    };

    loadPreview();

    return () => {
      active = false;
      clearPreview();
    };
  }, [viewedFile?.id, viewedFile?.name, viewedFile?.updatedAt, visible]);

  // Immersive mode for mobile
  useEffect(() => {
    onImmersiveChange?.(visible && isCompact);
    return () => onImmersiveChange?.(false);
  }, [visible, isCompact, onImmersiveChange]);

  // Reset on close
  useEffect(() => {
    if (!visible) {
      setShowMore(false); setIsEditing(false); setBusyAction(null); setNotice(null);
      setSelectedFiles([]); setViewedFile(null); setLocalPoint(null);
      setFileVersions([]); setPreviewState({ status: 'idle', fileId: null, url: null, kind: 'summary' });
      setMobileViewerVisible(false); setMobileViewerFile(null);
      setShowMoveFilesModal(false); setMoveFileIds([]); setMoveTargetPointId('');
      setFileActionTarget(null); setFileEditTarget(null);
      setFileSearchQuery(''); setFileFilter('all'); setShowFileFilters(false);
    }
  }, [visible]);

  // Sync edit fields
  useEffect(() => {
    if (point) { setEditName(point.name || ''); setEditDesc(point.description || ''); }
  }, [point?.name, point?.description]);

  // Auto-select first file for viewing when files load
  useEffect(() => {
    if (point?.files?.length > 0 && knowledgePoint?.focusFileId) {
      const focusedFile = point.files.find((file) => String(file.id) === String(knowledgePoint.focusFileId));
      if (focusedFile && (!viewedFile || String(viewedFile.id) !== String(focusedFile.id))) {
        setViewedFile(focusedFile);
        if (isCompact) {
          setMobileViewerFile(focusedFile);
          setMobileViewerVisible(true);
        }
        return;
      }
    }

    if (point?.files?.length > 0 && !viewedFile) {
      setViewedFile(point.files[0]);
    }
  }, [point?.files, knowledgePoint?.focusFileId, isCompact, viewedFile?.id]);

  if (!visible || !point) return null;

  const files = point.files || [];
  const fileCount = files.length;
  const activeFileFilter = fileFilterOptions.find((item) => item.id === fileFilter) || fileFilterOptions[0];
  const filteredFiles = files.filter((file) => (
    fileMatchesFilter(file, fileFilter) && fileMatchesSearch(file, fileSearchQuery)
  ));
  const filteredFileCount = filteredFiles.length;
  const isFilteringFiles = Boolean(fileSearchQuery.trim()) || fileFilter !== 'all';
  const allFileIds = filteredFiles.map((file, index) => String(file.id || index));
  const allFilesSelected = filteredFileCount > 0 && allFileIds.every((id) => selectedFiles.includes(id));

  const getFilterCount = (filterId) => files.filter((file) => fileMatchesFilter(file, filterId)).length;
  const resetFileSearchFilters = () => {
    setFileSearchQuery('');
    setFileFilter('all');
  };

  const showNotice = (tone, message) => { setNotice({ tone, message }); setTimeout(() => setNotice(null), 3600); };
  const showFavoriteResult = (result, targetLabel = '资料') => {
    if (result?.remoteStatus === 'failed') {
      showNotice('error', `本地已更新，后端同步失败：${result.remoteError || targetLabel}`);
      return;
    }
    if (['removed', 'missing'].includes(result?.status)) {
      showNotice('success', `已取消收藏：${targetLabel}`);
      return;
    }
    if (result?.status === 'exists') {
      showNotice('success', `「${targetLabel}」已在“我的 / 常用资料”中`);
      return;
    }
    if (result?.status === 'updated') {
      showNotice('success', `已加入“我的 / 常用资料”：${targetLabel}`);
      return;
    }
    if (result?.status === 'created') {
      showNotice('success', `已收藏到“我的 / 常用资料”：${targetLabel}`);
      return;
    }
    showNotice('error', result?.message || '收藏失败');
  };

  const setPointFavoriteState = (isFavorited) => {
    const updatedPoint = { ...point, isFavorited };
    setLocalPoint((prev) => ({ ...(prev || point), isFavorited }));
    onUpdateKnowledgePoint?.(updatedPoint);
  };

  const setFileFavoriteState = (targetFile, isFavorited) => {
    const updatedFiles = files.map((file) => (
      String(file.id) === String(targetFile.id) ? { ...file, isFavorited } : file
    ));
    setLocalPoint((prev) => ({ ...(prev || point), files: updatedFiles, fileCount: updatedFiles.length }));
    onUpdateKnowledgePoint?.({ ...point, files: updatedFiles, fileCount: updatedFiles.length });
    setViewedFile((current) => (
      current && String(current.id) === String(targetFile.id) ? { ...current, isFavorited } : current
    ));
    setMobileViewerFile((current) => (
      current && String(current.id) === String(targetFile.id) ? { ...current, isFavorited } : current
    ));
  };

  const handleFavoriteGroup = async () => {
    try {
      const nextFavorited = !point.isFavorited;
      const action = nextFavorited ? favoriteSectionGroupToPrivateKnowledge : unfavoriteSectionGroupFromPrivateKnowledge;
      const result = await action(point, {
        professionName: point.profession,
        sectionName: point.department,
      });
      if (result?.status !== 'error') setPointFavoriteState(nextFavorited);
      showFavoriteResult(result, point.name || '文件夹');
    } catch (error) {
      showNotice('error', error?.message || '收藏失败');
    }
  };
  const handleFavoriteFile = async (file) => {
    try {
      const nextFavorited = !file.isFavorited;
      const action = nextFavorited ? favoriteSectionFileToPrivateKnowledge : unfavoriteSectionFileFromPrivateKnowledge;
      const result = await action(file, point, {
        professionName: point.profession,
        sectionName: point.department,
      });
      if (result?.status !== 'error') setFileFavoriteState(file, nextFavorited);
      showFavoriteResult(result, file?.name || '文件');
    } catch (error) {
      showNotice('error', error?.message || '收藏失败');
    }
  };

  // ---- File Operations ----

  const handleUpload = async () => {
    if (!canUploadFiles) { Alert.alert('权限不足', '当前账号没有在本科室上传文件的权限'); return; }
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: true, copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.length) return;
      setBusyAction('upload');
      if (point.remote && canUseRemoteFiles()) {
        const uploadedFiles = [];
        for (const asset of result.assets) {
          const data = await FileAPI.uploadFile(asset, {
            knowledgePointId: point.id,
            visibility: point.visibility || 'department',
          });
          uploadedFiles.push(normalizeApiFile(data.file));
        }
        const updatedFiles = [...uploadedFiles, ...files];
        const updatedPoint = { ...point, files: updatedFiles, fileCount: updatedFiles.length };
        setLocalPoint((prev) => ({ ...(prev || point), files: updatedFiles, fileCount: updatedFiles.length }));
        onUpdateKnowledgePoint?.(updatedPoint);
        if (!viewedFile) setViewedFile(updatedFiles[0]);
        showNotice('success', `已上传 ${uploadedFiles.length} 个文件`);
        return;
      }
      const newFiles = result.assets.map((asset) => ({
        id: Date.now() + Math.random(),
        name: asset.name,
        type: asset.mimeType || 'file',
        size: asset.size || 0,
        uri: asset.uri,
        uploadDate: new Date().toISOString(),
      }));
      const updatedFiles = [...files, ...newFiles];
      setLocalPoint((prev) => ({ ...(prev || point), files: updatedFiles, fileCount: updatedFiles.length }));
      onUpdateKnowledgePoint?.({ ...point, files: updatedFiles, fileCount: updatedFiles.length });
      if (knowledgePoint?.id) await StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, updatedFiles);
      // If no file is being viewed yet, view the first new one
      if (!viewedFile) setViewedFile(updatedFiles[0]);
      showNotice('success', `已上传 ${newFiles.length} 个文件`);
    } catch (e) {
      showNotice('error', e?.message || '上传失败');
    } finally { setBusyAction(null); }
  };

  const handleDownloadFile = async (file) => {
    if (busyAction) return;
    setBusyAction('download');
    try {
      const result = await downloadFile(file);
      showNotice('success', `已下载"${result.fileName}"`);
    } catch (e) {
      showNotice('error', e?.message || '下载失败');
    } finally { setBusyAction(null); }
  };

  const handleDeleteFile = async (file) => {
    if (!canDeleteFiles) { Alert.alert('权限不足', '当前账号没有删除本科室文件的权限'); return; }
    const perform = async () => {
      try {
        setBusyAction('delete');
        if (file.remote && canUseRemoteFiles()) {
          await FileAPI.deleteFile(file.id);
        }
        const updated = files.filter((f) => String(f.id) !== String(file.id));
        setLocalPoint((prev) => ({ ...(prev || point), files: updated, fileCount: updated.length }));
        onUpdateKnowledgePoint?.({ ...point, files: updated, fileCount: updated.length });
        if (knowledgePoint?.id && !point.remote) await StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, updated);
        // Clear viewer if deleted file was being viewed
        if (viewedFile && String(viewedFile.id) === String(file.id)) {
          setViewedFile(updated.length > 0 ? updated[0] : null);
        }
        setSelectedFiles((prev) => prev.filter((id) => id !== String(file.id)));
        showNotice('success', `已删除"${file.name}"`);
      } catch (e) {
        showNotice('error', e?.message || '删除失败');
      } finally {
        setBusyAction(null);
      }
    };
    if (Platform.OS === 'web') { if (window.confirm(`确认删除"${file.name}"？`)) perform(); }
    else { Alert.alert('确认删除', `删除"${file.name}"？`, [{ text: '取消', style: 'cancel' }, { text: '删除', style: 'destructive', onPress: perform }]); }
  };

  const openFileActions = (file) => {
    setFileActionTarget(file);
  };

  const closeFileActions = () => {
    setFileActionTarget(null);
  };

  const openFileEdit = (file) => {
    if (!canEditFiles) {
      Alert.alert('权限不足', '当前账号没有编辑本科室文件的权限');
      return;
    }
    setFileActionTarget(null);
    setFileEditTarget(file);
    setFileEditName(file?.name || '');
    setFileEditDesc(file?.description || '');
    setFileEditTags(Array.isArray(file?.tags) ? file.tags.join('，') : String(file?.tags || ''));
  };

  const closeFileEdit = () => {
    if (busyAction) return;
    Keyboard.dismiss();
    setFileEditTarget(null);
  };

  const applyUpdatedFile = async (sourceFile, nextFile) => {
    const updated = files.map((file) => (
      String(file.id) === String(sourceFile.id) ? { ...file, ...nextFile } : file
    ));
    setLocalPoint((prev) => ({ ...(prev || point), files: updated, fileCount: updated.length }));
    onUpdateKnowledgePoint?.({ ...point, files: updated, fileCount: updated.length });
    if (knowledgePoint?.id && !sourceFile.remote) {
      await StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, updated);
    }
    setViewedFile((current) => (
      current && String(current.id) === String(sourceFile.id) ? { ...current, ...nextFile } : current
    ));
    setMobileViewerFile((current) => (
      current && String(current.id) === String(sourceFile.id) ? { ...current, ...nextFile } : current
    ));
  };

  const saveFileEdit = async () => {
    if (!fileEditTarget || busyAction) return;
    const safeName = String(fileEditName || '').trim();
    if (!safeName) {
      showNotice('error', '文件名不能为空');
      return;
    }
    const description = String(fileEditDesc || '').trim();
    const tags = parseLooseTags(fileEditTags);
    Keyboard.dismiss();

    try {
      setBusyAction('fileEdit');
      let nextFile = {
        ...fileEditTarget,
        name: safeName,
        description,
        tags,
        updatedAt: new Date().toISOString(),
      };
      if (fileEditTarget.remote && canUseRemoteFiles()) {
        const data = await FileAPI.updateFile(fileEditTarget.id, {
          name: safeName,
          description,
          tags,
          visibility: fileEditTarget.visibility || point.visibility || 'department',
        });
        nextFile = {
          ...nextFile,
          ...normalizeApiFile(data.file),
          description: data.file?.description ?? description,
          tags: Array.isArray(data.file?.tags) ? data.file.tags : tags,
        };
      }
      await applyUpdatedFile(fileEditTarget, nextFile);
      setFileEditTarget(null);
      showNotice('success', '文件信息已更新');
    } catch (error) {
      showNotice('error', error?.message || '文件信息保存失败');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadNewVersion = async (file) => {
    if (!canUploadVersions) { Alert.alert('权限不足', '当前账号没有上传新版本的权限'); return; }
    if (!file?.remote || !canUseRemoteFiles()) {
      showNotice('error', '本地演示文件暂不支持版本管理');
      return;
    }

    try {
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: false, copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.length) return;

      setBusyAction('version');
      const asset = result.assets[0];
      const versionResult = await FileAPI.uploadNewVersion(
        file.id,
        asset,
        `移动端上传新版本：${asset.name || '未命名文件'}`
      );
      const refreshedFileData = versionResult.file || await FileAPI.getFile(file.id);
      const refreshedFile = normalizeApiFile(refreshedFileData);
      const updated = files.map((item) => String(item.id) === String(file.id) ? { ...item, ...refreshedFile } : item);
      setLocalPoint((prev) => ({ ...(prev || point), files: updated, fileCount: updated.length }));
      onUpdateKnowledgePoint?.({ ...point, files: updated, fileCount: updated.length });
      setViewedFile((current) => (current && String(current.id) === String(file.id) ? { ...current, ...refreshedFile } : current));
      setMobileViewerFile((current) => (current && String(current.id) === String(file.id) ? { ...current, ...refreshedFile } : current));
      await loadFileVersions(refreshedFile);
      showNotice('success', `已上传 ${versionResult.version?.version || '新版本'}`);
    } catch (error) {
      showNotice('error', error?.message || '上传新版本失败');
    } finally {
      setBusyAction(null);
    }
  };

  const toggleSelect = (fileId) => {
    setSelectedFiles((prev) => prev.includes(fileId) ? prev.filter((id) => id !== fileId) : [...prev, fileId]);
  };

  const toggleSelectAllFiles = () => {
    if (!canSelectFiles || fileCount === 0) return;
    setSelectedFiles(allFilesSelected ? [] : allFileIds);
  };

  const batchDelete = async () => {
    if (!canDeleteFiles || selectedFiles.length === 0) return;
    const perform = async () => {
      try {
        setBusyAction('delete');
        const deleting = files.filter((f) => selectedFiles.includes(String(f.id)));
        await Promise.all(deleting.filter((file) => file.remote && canUseRemoteFiles()).map((file) => FileAPI.deleteFile(file.id)));
        const updated = files.filter((f) => !selectedFiles.includes(String(f.id)));
        setLocalPoint((prev) => ({ ...(prev || point), files: updated, fileCount: updated.length }));
        onUpdateKnowledgePoint?.({ ...point, files: updated, fileCount: updated.length });
        if (knowledgePoint?.id && !point.remote) await StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, updated);
        // Clear viewer if viewed file was among deleted
        if (viewedFile && selectedFiles.includes(String(viewedFile.id))) {
          setViewedFile(updated.length > 0 ? updated[0] : null);
        }
        setSelectedFiles([]);
        showNotice('success', `已删除 ${selectedFiles.length} 个文件`);
      } catch (error) {
        showNotice('error', error?.message || '删除失败');
      } finally {
        setBusyAction(null);
      }
    };
    if (Platform.OS === 'web') { if (window.confirm(`确认删除 ${selectedFiles.length} 个文件？`)) perform(); }
    else { Alert.alert('确认批量删除', `删除 ${selectedFiles.length} 个文件？`, [{ text: '取消', style: 'cancel' }, { text: '删除', style: 'destructive', onPress: perform }]); }
  };

  const batchDownload = async () => {
    if (selectedFiles.length === 0 || busyAction) return;
    setBusyAction('download');
    const targets = files.filter((f) => selectedFiles.includes(String(f.id)));
    try {
      let successCount = 0;
      let failureCount = 0;
      for (let index = 0; index < targets.length; index += 1) {
        try {
          await downloadFile(targets[index]);
          successCount += 1;
        } catch {
          failureCount += 1;
        }
        if (Platform.OS === 'web' && index < targets.length - 1) await wait(300);
      }
      if (successCount > 0) setSelectedFiles([]);
      if (failureCount > 0) {
        showNotice('error', successCount > 0 ? `已下载 ${successCount} 个文件，${failureCount} 个失败` : '下载失败');
      } else {
        showNotice('success', `已下载 ${successCount} 个文件`);
      }
    } finally { setBusyAction(null); }
  };

  const openMoveFiles = (targetFiles = null) => {
    if (!canMoveFiles) {
      showNotice('error', '当前账号没有整理文件权限');
      return;
    }
    const ids = Array.isArray(targetFiles) && targetFiles.length > 0
      ? targetFiles.map((file) => String(file.id))
      : selectedFiles;
    if (!ids.length) {
      showNotice('error', '请先选择要移动的文件');
      return;
    }
    setShowMore(false);
    setMoveFileIds(ids);
    setMoveTargetPointId(String(moveTargetPoints[0]?.id || ''));
    setShowMoveFilesModal(true);
    if (moveTargetPoints.length === 0 && canUseRemoteFiles()) {
      loadMoveTargets();
    }
  };

  const moveFilesToTarget = async () => {
    if (!canMoveFiles || !moveFileIds.length || !moveTargetPointId || busyAction || moveTargetsLoading) return;
    const targetPoint = moveTargetPoints.find((item) => String(item.id) === String(moveTargetPointId));
    if (!targetPoint) {
      showNotice('error', '请选择要移动到的文件夹');
      return;
    }

    const movingFiles = files.filter((file) => moveFileIds.includes(String(file.id)));
    if (!movingFiles.length) {
      showNotice('error', '没有可移动的文件');
      return;
    }
    const remoteMovingFiles = movingFiles.filter((file) => file.remote);
    const localMovingFiles = movingFiles.filter((file) => !file.remote);
    if (remoteMovingFiles.length > 0 && !canUseRemoteFiles()) {
      showNotice('error', '后端未连接，远端文件暂不能移动');
      return;
    }

    try {
      setBusyAction('move');
      const movedAt = new Date().toISOString();
      const remainingFiles = files.filter((file) => !moveFileIds.includes(String(file.id)));
      const movedRemoteFiles = [];
      for (const remoteFile of remoteMovingFiles) {
        const result = await FileAPI.moveFile(remoteFile.id, targetPoint.id);
        if (result?.file) movedRemoteFiles.push(normalizeApiFile(result.file));
      }
      const storedTargetFiles = targetPoint.remote
        ? []
        : await StorageManager.getFilesForKnowledgePoint(targetPoint.id);
      const baseTargetFiles = storedTargetFiles.length > 0
        ? storedTargetFiles
        : (Array.isArray(targetPoint.files) ? targetPoint.files : []);
      const targetIds = new Set(baseTargetFiles.map((file) => String(file.id)));
      const movedFiles = localMovingFiles.map((file, index) => {
        const nextFile = { ...file, movedAt, movedFromPointId: point.id, movedFromPointName: point.name };
        if (targetIds.has(String(nextFile.id))) {
          return { ...nextFile, id: `${point.id}-${nextFile.id}-moved-${Date.now()}-${index}` };
        }
        return nextFile;
      }).concat(movedRemoteFiles);
      const movedIdSet = new Set(movedFiles.map((file) => String(file.id)));
      const targetFiles = [
        ...movedFiles,
        ...baseTargetFiles.filter((file) => !movedIdSet.has(String(file.id))),
      ];
      const nextSourcePoint = { ...point, files: remainingFiles, fileCount: remainingFiles.length, updatedAt: movedAt };
      const nextTargetPoint = { ...targetPoint, files: targetFiles, fileCount: targetFiles.length, updatedAt: movedAt };

      setLocalPoint((prev) => ({ ...(prev || point), files: remainingFiles, fileCount: remainingFiles.length, updatedAt: movedAt }));
      if (typeof sectionInfo?.updateKnowledgePoints === 'function') {
        sectionInfo.updateKnowledgePoints((prev) => prev.map((item) => {
          if (String(item.id) === String(point.id)) return { ...item, ...nextSourcePoint };
          if (String(item.id) === String(targetPoint.id)) return { ...item, ...nextTargetPoint };
          return item;
        }));
      } else {
        onUpdateKnowledgePoint?.(nextSourcePoint);
      }
      setRemoteMoveTargets((prev) => prev.map((item) => (
        String(item.id) === String(targetPoint.id) ? { ...item, ...nextTargetPoint } : item
      )));

      if (!point.remote) await StorageManager.saveFilesForKnowledgePoint(point.id, remainingFiles);
      if (!targetPoint.remote) await StorageManager.saveFilesForKnowledgePoint(targetPoint.id, targetFiles);

      setViewedFile((current) => (
        current && moveFileIds.includes(String(current.id)) ? (remainingFiles[0] || null) : current
      ));
      setMobileViewerFile((current) => (
        current && moveFileIds.includes(String(current.id)) ? null : current
      ));
      setMobileViewerVisible((currentVisible) => (
        mobileViewerFile && moveFileIds.includes(String(mobileViewerFile.id)) ? false : currentVisible
      ));
      setSelectedFiles([]);
      setMoveFileIds([]);
      setMoveTargetPointId('');
      setShowMoveFilesModal(false);
      setFileActionTarget(null);
      showNotice('success', `已移动 ${movingFiles.length} 个文件到「${targetPoint.name}」`);
    } catch (error) {
      showNotice('error', error?.message || '移动失败');
    } finally {
      setBusyAction(null);
    }
  };

  // ---- Edit Info ----

  const saveEdit = async () => {
    if (!canEditGroup) { Alert.alert('权限不足', '当前账号没有编辑本科室文件夹信息的权限'); return; }
    if (!editName.trim()) { Alert.alert('错误', '资料名称不能为空'); return; }
    try {
      setBusyAction('save');
      const draft = { ...point, name: editName.trim(), description: editDesc.trim(), updatedAt: new Date().toISOString() };
      const updated = point.remote && canUseRemoteFiles()
        ? await updateSectionKnowledgePoint(draft)
        : draft;
      setLocalPoint((prev) => ({ ...(prev || point), ...updated }));
      onUpdateKnowledgePoint?.({ ...point, ...updated });
      if (knowledgePoint?.id && !point.remote) await StorageManager.updateKnowledgePoint(updated);
      setIsEditing(false);
      showNotice('success', '资料信息已更新');
    } catch (error) {
      showNotice('error', error?.message || '保存失败');
    } finally {
      setBusyAction(null);
    }
  };

  // ---- Cross-module Navigation ----

  const navigateTo = (type, tab, intentType) => {
    if (busyAction) return;
    setBusyAction(type);
    setShowMore(false);
    const docRef = { id: point.id, title: point.name, version: 'V1.0', profession: point.profession, section: point.department };
    onTabChange?.(tab, { type: intentType, document: docRef });
    onClose?.();
    setBusyAction(null);
  };

  // ---- Render ----

  const openMobileViewer = (file) => {
    setViewedFile(file);
    setMobileViewerFile(file);
    setMobileViewerVisible(true);
  };

  const renderFileLoadStatus = () => {
    if (!filesLoadError) return null;
    return (
      <View style={s.fileLoadStatus}>
        <MaterialCommunityIcons name="cloud-alert-outline" size={18} color={colors.errorText} />
        <Text style={s.fileLoadText}>{filesLoadError}</Text>
        <TouchableOpacity style={s.fileLoadRetry} onPress={reloadFiles} disabled={filesLoading} activeOpacity={0.72}>
          {filesLoading ? <ActivityIndicator size="small" color={colors.primary} /> : <MaterialCommunityIcons name="refresh" size={16} color={colors.primary} />}
          <Text style={s.fileLoadRetryText}>重试</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderFilesLoading = () => (
    <View style={s.fileLoadingState}>
      <ActivityIndicator color={colors.primary} />
      <Text style={s.fileLoadingText}>正在读取文件清单</Text>
    </View>
  );

  const renderMobileViewer = () => (
    <Modal visible={mobileViewerVisible} animationType="slide" onRequestClose={() => setMobileViewerVisible(false)}>
      <View style={[s.mobileViewerShell, { paddingTop: insets.top }]}>
        <View style={s.mobileViewerHeader}>
          <TouchableOpacity onPress={() => setMobileViewerVisible(false)} style={s.headerBtn}>
            <MaterialCommunityIcons name="arrow-left" size={23} color={colors.text} />
          </TouchableOpacity>
          <Text style={s.mobileViewerTitle} numberOfLines={1}>{mobileViewerFile?.name || '阅览'}</Text>
          <TouchableOpacity onPress={() => { if (mobileViewerFile) handleDownloadFile(mobileViewerFile); }} style={s.headerBtn}>
            <MaterialCommunityIcons name="download-outline" size={23} color={colors.primary} />
          </TouchableOpacity>
        </View>
        <ViewerPanel
          file={mobileViewerFile}
          point={point}
          onDownload={handleDownloadFile}
          busyAction={busyAction}
          previewState={previewState}
          versions={fileVersions}
          versionsLoading={versionsLoading}
          canManage={canUploadVersions}
          onUploadVersion={handleUploadNewVersion}
          onRefreshVersions={loadFileVersions}
        />
      </View>
    </Modal>
  );

  const renderContent = () => (
    <>
      {/* Header */}
      <View style={[s.detailHeader, { paddingTop: isCompact ? Math.max(insets.top, 10) : 14 }]}>
        <HeaderButton icon={isCompact ? 'arrow-left' : 'close'} label="返回" onPress={onClose} disabled={!!busyAction} />
        <View style={s.detailHeaderCopy}>
          <Text style={s.detailHeaderEyebrow}>资料详情</Text>
          <Text style={s.detailHeaderName} numberOfLines={1}>{point.name}</Text>
        </View>
        <HeaderButton icon="dots-horizontal" label="更多操作" onPress={() => setShowMore(true)} disabled={!!busyAction} />
      </View>

      {/* Notice */}
      {!!notice && (
        <View style={[s.notice, notice.tone === 'error' ? s.noticeError : s.noticeSuccess]}>
          <MaterialCommunityIcons name={notice.tone === 'error' ? 'alert-circle-outline' : 'check-circle-outline'} size={18} color={notice.tone === 'error' ? colors.errorText : colors.successText} />
          <Text style={[s.noticeText, notice.tone === 'error' ? s.noticeTextError : s.noticeTextSuccess]}>{notice.message}</Text>
        </View>
      )}

      {/* Body: info row + workspace */}
      <View style={s.body}>
        {/* Info Summary (compact) */}
        <View style={s.infoRow}>
          {isEditing ? (
            <View style={s.editWrap}>
              <TextInput style={s.editInput} value={editName} onChangeText={setEditName} placeholder="资料名称" placeholderTextColor={colors.textSecondary} maxLength={50} />
              <TextInput style={[s.editInput, s.editTextArea]} value={editDesc} onChangeText={setEditDesc} placeholder="资料说明" placeholderTextColor={colors.textSecondary} multiline maxLength={200} />
              <View style={s.editBtns}>
                <TouchableOpacity style={s.editCancelBtn} onPress={() => { setIsEditing(false); setEditName(point.name); setEditDesc(point.description); }}><Text style={s.editCancelText}>取消</Text></TouchableOpacity>
                <TouchableOpacity style={s.editSaveBtn} onPress={saveEdit}><Text style={s.editSaveText}>保存</Text></TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <View style={s.infoLeft}>
                <View style={[s.infoIcon, { backgroundColor: `${point.color}16` }]}>
                  <MaterialCommunityIcons name={point.icon} size={24} color={point.color} />
                </View>
                <View style={s.infoBody}>
                  <Text style={s.infoName} numberOfLines={1}>{point.name}</Text>
                  <Text style={s.infoDesc} numberOfLines={2}>{point.description || '暂无说明'}</Text>
                  <View style={s.infoMeta}>
                    <MaterialCommunityIcons name="source-branch" size={13} color={colors.textSecondary} />
                    <Text style={s.infoMetaText}>{point.profession} / {point.department} / {point.category}</Text>
                  </View>
                </View>
              </View>
              <View style={s.infoRight}>
                <Text style={s.fileCountBadge}>{fileCount} 个文件</Text>
                <TouchableOpacity style={[s.favoriteBtnSmall, point.isFavorited && s.favoriteBtnSmallActive]} onPress={handleFavoriteGroup} activeOpacity={0.72}>
                  <MaterialCommunityIcons name={point.isFavorited ? 'star' : 'star-plus-outline'} size={16} color={colors.warningText} />
                  <Text style={s.favoriteBtnSmallText}>{point.isFavorited ? '已收藏' : '收藏'}</Text>
                </TouchableOpacity>
                {canUploadFiles && (
                  <TouchableOpacity style={s.uploadBtnSmall} onPress={handleUpload} activeOpacity={0.72}>
                    <MaterialCommunityIcons name="cloud-upload-outline" size={16} color={colors.primary} />
                    <Text style={s.uploadBtnSmallText}>上传</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}
        </View>

        {/* Workspace: file list + viewer (desktop) or stacked (mobile) */}
        {isCompact ? (
          // Mobile: file list full-width, tap to open fullscreen viewer
          <View style={s.workspaceMobile}>
            <View style={s.mobileFileToolbar}>
              <View style={s.mobileFileToolbarCopy}>
                <Text style={s.filePanelTitle}>文件清单</Text>
                <Text style={s.filePanelCount}>{isFilteringFiles ? `${filteredFileCount}/${fileCount} 个` : `${fileCount} 个`}</Text>
              </View>
              {canSelectFiles && filteredFileCount > 0 && (
                <TouchableOpacity style={s.filePanelToolBtn} onPress={toggleSelectAllFiles} disabled={!!busyAction} activeOpacity={0.76}>
                  <Text style={s.filePanelToolText}>{allFilesSelected ? '取消全选' : '全选'}</Text>
                </TouchableOpacity>
              )}
              {canMoveFiles && filteredFileCount > 0 && (
                <TouchableOpacity
                  style={[s.filePanelToolBtn, s.filePanelMoveBtn, selectedFiles.length > 0 && s.filePanelMoveBtnActive]}
                  onPress={() => openMoveFiles()}
                  disabled={!!busyAction}
                  activeOpacity={0.76}
                >
                  <MaterialCommunityIcons name="folder-move-outline" size={15} color={selectedFiles.length > 0 ? colors.white : colors.primary} />
                  <Text style={[s.filePanelToolText, selectedFiles.length > 0 && s.filePanelMoveTextActive]}>整理文件</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={s.fileSearchWrap}>
              <View style={s.fileSearchRow}>
                <View style={s.fileSearchBox}>
                  <MaterialCommunityIcons name="magnify" size={18} color={colors.textSecondary} />
                  <TextInput
                    style={s.fileSearchInput}
                    value={fileSearchQuery}
                    onChangeText={setFileSearchQuery}
                    placeholder="搜索当前文件夹内文件"
                    placeholderTextColor={colors.textSecondary}
                    returnKeyType="search"
                  />
                  {!!fileSearchQuery && (
                    <TouchableOpacity style={s.fileSearchClear} onPress={() => setFileSearchQuery('')} activeOpacity={0.72}>
                      <MaterialCommunityIcons name="close" size={16} color={colors.textSecondary} />
                    </TouchableOpacity>
                  )}
                </View>
                <TouchableOpacity
                  style={[s.fileFilterBtn, fileFilter !== 'all' && s.fileFilterBtnActive]}
                  onPress={() => setShowFileFilters(true)}
                  activeOpacity={0.76}
                >
                  <MaterialCommunityIcons name="filter-variant" size={17} color={fileFilter !== 'all' ? colors.white : colors.primary} />
                  <Text style={[s.fileFilterBtnText, fileFilter !== 'all' && s.fileFilterBtnTextActive]}>筛选</Text>
                </TouchableOpacity>
              </View>
              {isFilteringFiles && (
                <View style={s.fileFilterSummary}>
                  <Text style={s.fileFilterSummaryText} numberOfLines={1}>显示 {filteredFileCount} / {fileCount} 个 · {activeFileFilter.label}</Text>
                  <TouchableOpacity onPress={resetFileSearchFilters} activeOpacity={0.7}>
                    <Text style={s.fileFilterResetText}>清空</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
            {renderFileLoadStatus()}
            {filesLoading && fileCount === 0 ? (
              renderFilesLoading()
            ) : filteredFileCount > 0 ? (
              <ScrollView style={s.fileListMobile} showsVerticalScrollIndicator={false}>
                {filteredFiles.map((file, index) => {
                  const fileId = String(file.id || index);
                  const isSelected = selectedFiles.includes(fileId);
                  return (
                    <View key={fileId} style={[s.fileItemMobile, index === filteredFileCount - 1 && s.fileItemLast]}>
                      {canSelectFiles && (
                        <TouchableOpacity style={[s.checkbox, isSelected && s.checkboxChecked]} onPress={() => toggleSelect(fileId)} activeOpacity={0.7}>
                          {isSelected && <MaterialCommunityIcons name="check" size={14} color={colors.white} />}
                        </TouchableOpacity>
                      )}
	                      <TouchableOpacity style={s.fileMainMobile} activeOpacity={0.72} onPress={() => openMobileViewer(file)}>
	                        <View style={[s.fileIconWrap, { backgroundColor: `${getFileIconColor(file.name)}16` }]}>
	                          <MaterialCommunityIcons name={getFileIcon(file.name)} size={22} color={getFileIconColor(file.name)} />
                        </View>
                        <View style={s.fileInfo}>
                          <Text style={s.fileName} numberOfLines={1}>{file.name}</Text>
                          <Text style={s.fileMeta}>{formatFileSize(file.size)} · {file.uploadDate ? new Date(file.uploadDate).toLocaleDateString('zh-CN') : (file.date || '')}</Text>
	                        </View>
	                        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.border} />
	                      </TouchableOpacity>
	                      <TouchableOpacity style={[s.fileFavoriteBtn, file.isFavorited && s.fileFavoriteBtnActive]} onPress={() => handleFavoriteFile(file)} activeOpacity={0.72}>
	                        <MaterialCommunityIcons name={file.isFavorited ? 'star' : 'star-plus-outline'} size={18} color={colors.warningText} />
	                      </TouchableOpacity>
                        <TouchableOpacity style={s.fileActionBtn} onPress={() => openFileActions(file)} disabled={!!busyAction} activeOpacity={0.72}>
                          <MaterialCommunityIcons name="dots-horizontal" size={20} color={colors.textSecondary} />
                        </TouchableOpacity>
	                    </View>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={s.emptyState}>
                <MaterialCommunityIcons name={fileCount === 0 ? 'folder-open-outline' : 'file-search-outline'} size={48} color={colors.border} />
                <Text style={s.emptyText}>{fileCount === 0 ? '暂无文件' : '没有找到匹配文件'}</Text>
                <Text style={s.emptySubtext}>{fileCount === 0 ? (canUploadFiles ? '使用上方“上传”按钮添加文件' : '该资料暂未上传文件') : '试试清空搜索或调整筛选条件'}</Text>
                {fileCount > 0 && isFilteringFiles && (
                  <TouchableOpacity style={s.emptyActionBtn} onPress={resetFileSearchFilters} activeOpacity={0.78}>
                    <Text style={s.emptyActionText}>清空条件</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        ) : (
          // Desktop: file list panel + viewer panel side by side
          <View style={s.workspaceDesktop}>
            {/* File list panel */}
            <View style={s.filePanel}>
              <View style={s.filePanelHead}>
                <View style={s.filePanelHeadCopy}>
                  <Text style={s.filePanelTitle}>文件清单</Text>
                  <Text style={s.filePanelCount}>{isFilteringFiles ? `${filteredFileCount}/${fileCount} 个` : `${fileCount} 个`}</Text>
                </View>
                <View style={s.filePanelTools}>
                  {canSelectFiles && filteredFileCount > 0 && (
                    <TouchableOpacity style={s.filePanelToolBtn} onPress={toggleSelectAllFiles} disabled={!!busyAction} activeOpacity={0.76}>
                      <Text style={s.filePanelToolText}>{allFilesSelected ? '取消全选' : '全选'}</Text>
                    </TouchableOpacity>
                  )}
                  {canMoveFiles && filteredFileCount > 0 && (
                    <TouchableOpacity
                      style={[s.filePanelToolBtn, s.filePanelMoveBtn, selectedFiles.length > 0 && s.filePanelMoveBtnActive]}
                      onPress={() => openMoveFiles()}
                      disabled={!!busyAction}
                      activeOpacity={0.76}
                    >
                      <MaterialCommunityIcons name="folder-move-outline" size={15} color={selectedFiles.length > 0 ? colors.white : colors.primary} />
                      <Text style={[s.filePanelToolText, selectedFiles.length > 0 && s.filePanelMoveTextActive]}>整理</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              <View style={s.fileSearchWrap}>
                <View style={s.fileSearchRow}>
                  <View style={s.fileSearchBox}>
                    <MaterialCommunityIcons name="magnify" size={18} color={colors.textSecondary} />
                    <TextInput
                      style={s.fileSearchInput}
                      value={fileSearchQuery}
                      onChangeText={setFileSearchQuery}
                      placeholder="搜索当前文件夹内文件"
                      placeholderTextColor={colors.textSecondary}
                      returnKeyType="search"
                    />
                    {!!fileSearchQuery && (
                      <TouchableOpacity style={s.fileSearchClear} onPress={() => setFileSearchQuery('')} activeOpacity={0.72}>
                        <MaterialCommunityIcons name="close" size={16} color={colors.textSecondary} />
                      </TouchableOpacity>
                    )}
                  </View>
                  <TouchableOpacity
                    style={[s.fileFilterBtn, fileFilter !== 'all' && s.fileFilterBtnActive]}
                    onPress={() => setShowFileFilters(true)}
                    activeOpacity={0.76}
                  >
                    <MaterialCommunityIcons name="filter-variant" size={17} color={fileFilter !== 'all' ? colors.white : colors.primary} />
                    <Text style={[s.fileFilterBtnText, fileFilter !== 'all' && s.fileFilterBtnTextActive]}>筛选</Text>
                  </TouchableOpacity>
                </View>
                {isFilteringFiles && (
                  <View style={s.fileFilterSummary}>
                    <Text style={s.fileFilterSummaryText} numberOfLines={1}>显示 {filteredFileCount} / {fileCount} 个 · {activeFileFilter.label}</Text>
                    <TouchableOpacity onPress={resetFileSearchFilters} activeOpacity={0.7}>
                      <Text style={s.fileFilterResetText}>清空</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              {renderFileLoadStatus()}
              {filesLoading && fileCount === 0 ? (
                renderFilesLoading()
              ) : filteredFileCount > 0 ? (
                <ScrollView style={s.filePanelList} showsVerticalScrollIndicator={false}>
                  {filteredFiles.map((file, index) => {
                    const fileId = String(file.id || index);
                    const isSelected = selectedFiles.includes(fileId);
                    const isViewed = viewedFile && String(viewedFile.id) === fileId;
                    return (
                      <View key={fileId} style={[s.fileItemDesktop, isViewed && s.fileItemActive, index === filteredFileCount - 1 && s.fileItemLast]}>
                        {canSelectFiles && (
                          <TouchableOpacity style={[s.checkbox, isSelected && s.checkboxChecked]} onPress={() => toggleSelect(fileId)} activeOpacity={0.7}>
                          {isSelected && <MaterialCommunityIcons name="check" size={13} color={colors.white} />}
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity style={s.fileMainDesktop} activeOpacity={0.72} onPress={() => setViewedFile(file)}>
                          <View style={[s.fileTypeBadge, { backgroundColor: getFileIconColor(file.name) }]}>
                            <Text style={s.fileTypeBadgeText}>{getFileTypeBadge(file.name)}</Text>
                          </View>
                          <View style={s.fileInfo}>
                            <Text style={s.fileName} numberOfLines={1}>{file.name}</Text>
                            <Text style={s.fileMeta}>{formatFileSize(file.size)} · {file.uploadDate ? new Date(file.uploadDate).toLocaleDateString('zh-CN') : (file.date || '')}</Text>
                          </View>
	                        </TouchableOpacity>
	                        <View style={s.fileActions}>
	                          <TouchableOpacity style={[s.fileActionBtn, s.fileFavoriteBtn, file.isFavorited && s.fileFavoriteBtnActive]} onPress={() => handleFavoriteFile(file)} disabled={!!busyAction} activeOpacity={0.7}>
	                            <MaterialCommunityIcons name={file.isFavorited ? 'star' : 'star-plus-outline'} size={18} color={colors.warningText} />
	                          </TouchableOpacity>
                            <TouchableOpacity style={s.fileActionBtn} onPress={() => openFileActions(file)} disabled={!!busyAction} activeOpacity={0.7}>
                              <MaterialCommunityIcons name="dots-horizontal" size={20} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              ) : (
                <View style={s.emptyState}>
                  <MaterialCommunityIcons name={fileCount === 0 ? 'folder-open-outline' : 'file-search-outline'} size={48} color={colors.border} />
                  <Text style={s.emptyText}>{fileCount === 0 ? '暂无文件' : '没有找到匹配文件'}</Text>
                  <Text style={s.emptySubtext}>{fileCount === 0 ? (canUploadFiles ? '使用上方“上传”按钮添加文件' : '该资料暂未上传文件') : '试试清空搜索或调整筛选条件'}</Text>
                  {fileCount > 0 && isFilteringFiles && (
                    <TouchableOpacity style={s.emptyActionBtn} onPress={resetFileSearchFilters} activeOpacity={0.78}>
                      <Text style={s.emptyActionText}>清空条件</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            {/* Viewer panel */}
            <ViewerPanel
              file={viewedFile}
              point={point}
              onDownload={handleDownloadFile}
              busyAction={busyAction}
              previewState={previewState}
              versions={fileVersions}
              versionsLoading={versionsLoading}
              canManage={canUploadVersions}
              onUploadVersion={handleUploadNewVersion}
              onRefreshVersions={loadFileVersions}
            />
          </View>
        )}
      </View>

      {/* Batch action bar — shown when files are selected */}
      {selectedFiles.length > 0 && (
        <View style={[s.batchBar, { paddingBottom: isCompact ? Math.max(insets.bottom, 8) : 8 }]}>
          <Text style={s.batchCount}>已选 {selectedFiles.length} 个文件</Text>
          <TouchableOpacity style={s.batchBtn} onPress={() => setSelectedFiles([])}>
            <Text style={s.batchBtnCancel}>取消</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.batchBtnDl} onPress={batchDownload} disabled={!!busyAction} activeOpacity={0.82}>
            {busyAction === 'download' ? (
              <ActivityIndicator color={colors.white} size="small" />
            ) : (
              <MaterialCommunityIcons name="download-outline" size={18} color={colors.white} />
            )}
            <Text style={s.batchBtnDlText}>{busyAction === 'download' ? '处理中' : '下载所选'}</Text>
          </TouchableOpacity>
          {canMoveFiles && (
            <TouchableOpacity style={s.batchBtnMove} onPress={() => openMoveFiles()} disabled={!!busyAction} activeOpacity={0.82}>
              <MaterialCommunityIcons name="folder-move-outline" size={18} color={colors.primary} />
              <Text style={s.batchBtnMoveText}>移动</Text>
            </TouchableOpacity>
          )}
          {canDeleteFiles && (
            <TouchableOpacity style={s.batchBtnDel} onPress={batchDelete}>
              <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.errorText} />
              <Text style={s.batchBtnDelText}>删除</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {showMoveFilesModal && (
        <View style={[s.moveOverlay, isCompact && s.moveOverlayCompact]}>
          <Pressable style={s.moreBackdrop} onPress={busyAction ? undefined : () => setShowMoveFilesModal(false)} />
          <View style={[s.moveSheet, !isCompact && s.moveSheetWide, { paddingBottom: isCompact ? Math.max(insets.bottom, 16) : 16 }]}>
            {isCompact && <View style={s.sheetHandle} />}
            <View style={s.moveHead}>
              <View style={s.moveTitleWrap}>
                <Text style={s.moveTitle}>移动到文件夹</Text>
                <Text style={s.moveCaption}>已选 {moveFileIds.length} 个文件 · 当前文件夹不会保留副本</Text>
              </View>
              <HeaderButton icon="close" label="关闭" onPress={() => setShowMoveFilesModal(false)} disabled={!!busyAction} />
            </View>
            <ScrollView style={s.moveList} contentContainerStyle={s.moveListInner} showsVerticalScrollIndicator={false}>
              {moveTargetsLoading ? (
                <View style={s.moveState}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={s.moveStateText}>正在读取本科室其他文件夹</Text>
                </View>
              ) : moveTargetsError ? (
                <View style={s.moveState}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={24} color={colors.error} />
                  <Text style={s.moveStateText}>{moveTargetsError}</Text>
                  <TouchableOpacity style={s.moveRetryBtn} onPress={loadMoveTargets} activeOpacity={0.78}>
                    <MaterialCommunityIcons name="refresh" size={15} color={colors.primary} />
                    <Text style={s.moveRetryText}>重试</Text>
                  </TouchableOpacity>
                </View>
              ) : moveTargetPoints.length === 0 ? (
                <View style={s.moveState}>
                  <MaterialCommunityIcons name="folder-alert-outline" size={26} color={colors.textSecondary} />
                  <Text style={s.moveStateTitle}>暂无可移动到的其他文件夹</Text>
                  <Text style={s.moveStateText}>请先在当前科室新建另一个资料组，再回来整理文件。</Text>
                </View>
              ) : (
                moveTargetPoints.map((target) => {
                  const isTarget = String(target.id) === String(moveTargetPointId);
                  const targetCount = Number(target.fileCount ?? target.files?.length ?? 0) || 0;
                  return (
                    <TouchableOpacity
                      key={target.id}
                      style={[s.moveTargetRow, isTarget && s.moveTargetRowActive]}
                      onPress={() => setMoveTargetPointId(String(target.id))}
                      activeOpacity={0.78}
                    >
                      <View style={[s.moveFolderIcon, isTarget && s.moveFolderIconActive]}>
                        <MaterialCommunityIcons name="folder-outline" size={20} color={isTarget ? colors.white : colors.primary} />
                      </View>
                      <View style={s.moveTargetCopy}>
                        <Text style={s.moveTargetName} numberOfLines={1}>{target.name}</Text>
                        <Text style={s.moveTargetMeta} numberOfLines={1}>{target.category || '未分类'} · {targetCount} 个文件</Text>
                      </View>
                      <View style={[s.moveRadio, isTarget && s.moveRadioActive]}>
                        {isTarget && <MaterialCommunityIcons name="check" size={14} color={colors.white} />}
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
            <View style={s.moveFooter}>
              <TouchableOpacity style={s.moveCancelBtn} onPress={() => setShowMoveFilesModal(false)} disabled={!!busyAction} activeOpacity={0.78}>
                <Text style={s.moveCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.moveConfirmBtn, (!moveTargetPointId || !!busyAction || moveTargetsLoading) && s.disabled]}
                onPress={moveFilesToTarget}
                disabled={!moveTargetPointId || !!busyAction || moveTargetsLoading}
                activeOpacity={0.82}
              >
                {busyAction === 'move' ? (
                  <ActivityIndicator color={colors.white} size="small" />
                ) : (
                  <MaterialCommunityIcons name="folder-move-outline" size={18} color={colors.white} />
                )}
                <Text style={s.moveConfirmText}>{busyAction === 'move' ? '移动中' : '确认移动'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {showFileFilters && (
        <View style={[s.fileFilterOverlay, isCompact && s.fileFilterOverlayCompact]}>
          <Pressable style={s.moreBackdrop} onPress={() => setShowFileFilters(false)} />
          <View style={[s.fileFilterSheet, !isCompact && s.fileFilterSheetWide, { paddingBottom: isCompact ? Math.max(insets.bottom, 16) : 16 }]}>
            {isCompact && <View style={s.sheetHandle} />}
            <View style={s.fileFilterHead}>
              <View>
                <Text style={s.fileFilterTitle}>筛选文件</Text>
                <Text style={s.fileFilterCaption}>只筛选当前资料组内的文件</Text>
              </View>
              <HeaderButton icon="close" label="关闭" onPress={() => setShowFileFilters(false)} />
            </View>
            <View style={s.fileFilterGrid}>
              {fileFilterOptions.map((option) => {
                const isActive = option.id === fileFilter;
                const count = getFilterCount(option.id);
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[s.fileFilterOption, isActive && s.fileFilterOptionActive]}
                    onPress={() => {
                      setFileFilter(option.id);
                      setShowFileFilters(false);
                    }}
                    activeOpacity={0.78}
                  >
                    <View style={[s.fileFilterOptionIcon, isActive && s.fileFilterOptionIconActive]}>
                      <MaterialCommunityIcons name={option.icon} size={18} color={isActive ? colors.white : colors.primary} />
                    </View>
                    <View style={s.fileFilterOptionCopy}>
                      <Text style={[s.fileFilterOptionText, isActive && s.fileFilterOptionTextActive]}>{option.label}</Text>
                      <Text style={[s.fileFilterOptionCount, isActive && s.fileFilterOptionCountActive]}>{count} 个</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
            {isFilteringFiles && (
              <TouchableOpacity
                style={s.fileFilterClearBtn}
                onPress={() => {
                  resetFileSearchFilters();
                  setShowFileFilters(false);
                }}
                activeOpacity={0.78}
              >
                <MaterialCommunityIcons name="filter-remove-outline" size={18} color={colors.primary} />
                <Text style={s.fileFilterClearText}>清空搜索与筛选</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {fileActionTarget && (
        <View style={[s.fileActionOverlay, isCompact && s.fileActionOverlayCompact]}>
          <Pressable style={s.moreBackdrop} onPress={closeFileActions} />
          <View style={[s.fileActionSheet, !isCompact && s.fileActionSheetWide, { paddingBottom: isCompact ? Math.max(insets.bottom, 16) : 16 }]}>
            {isCompact && <View style={s.sheetHandle} />}
            <View style={s.fileActionHead}>
              <View style={s.fileActionTitleWrap}>
                <Text style={s.fileActionTitle}>文件操作</Text>
                <Text style={s.fileActionName} numberOfLines={1}>{fileActionTarget.name}</Text>
              </View>
              <HeaderButton icon="close" label="关闭" onPress={closeFileActions} disabled={!!busyAction} />
            </View>
            {canEditFiles && (
              <TouchableOpacity style={s.fileSheetAction} onPress={() => openFileEdit(fileActionTarget)} disabled={!!busyAction} activeOpacity={0.78}>
                <View style={s.fileSheetIcon}><MaterialCommunityIcons name="pencil-outline" size={21} color={colors.primary} /></View>
                <View style={s.fileSheetCopy}><Text style={s.fileSheetTitle}>编辑名称与说明</Text><Text style={s.fileSheetCaption}>修改文件名、备注和标签</Text></View>
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
            {canMoveFiles && (
              <TouchableOpacity style={s.fileSheetAction} onPress={() => { const target = fileActionTarget; setFileActionTarget(null); openMoveFiles([target]); }} disabled={!!busyAction} activeOpacity={0.78}>
                <View style={s.fileSheetIcon}><MaterialCommunityIcons name="folder-move-outline" size={21} color={colors.primary} /></View>
                <View style={s.fileSheetCopy}><Text style={s.fileSheetTitle}>移动到其他文件夹</Text><Text style={s.fileSheetCaption}>从当前文件夹移出并归入目标文件夹</Text></View>
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={s.fileSheetAction} onPress={() => { const target = fileActionTarget; setFileActionTarget(null); setViewedFile(target); handleDownloadFile(target); }} disabled={!!busyAction} activeOpacity={0.78}>
              <View style={s.fileSheetIcon}><MaterialCommunityIcons name="download-outline" size={21} color={colors.primary} /></View>
              <View style={s.fileSheetCopy}><Text style={s.fileSheetTitle}>下载文件</Text><Text style={s.fileSheetCaption}>保存到本机或浏览器下载目录</Text></View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            {fileActionTarget.remote && canUploadVersions && (
              <TouchableOpacity style={s.fileSheetAction} onPress={() => { const target = fileActionTarget; setFileActionTarget(null); handleUploadNewVersion(target); }} disabled={!!busyAction} activeOpacity={0.78}>
                <View style={s.fileSheetIcon}><MaterialCommunityIcons name="upload-outline" size={21} color={colors.primary} /></View>
                <View style={s.fileSheetCopy}><Text style={s.fileSheetTitle}>上传新版本</Text><Text style={s.fileSheetCaption}>保留版本记录并替换当前文件</Text></View>
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={s.fileSheetAction} onPress={() => { const target = fileActionTarget; setFileActionTarget(null); handleFavoriteFile(target); }} disabled={!!busyAction} activeOpacity={0.78}>
              <View style={[s.fileSheetIcon, s.fileSheetIconFavorite]}><MaterialCommunityIcons name={fileActionTarget.isFavorited ? 'star-off-outline' : 'star-plus-outline'} size={21} color={colors.warningText} /></View>
              <View style={s.fileSheetCopy}><Text style={s.fileSheetTitle}>{fileActionTarget.isFavorited ? '取消收藏' : '收藏到我的'}</Text><Text style={s.fileSheetCaption}>{fileActionTarget.isFavorited ? '从个人常用资料中移除' : '在“我的”里快速找到这个文件'}</Text></View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            {canDeleteFiles && (
              <TouchableOpacity style={[s.fileSheetAction, s.fileSheetActionDanger]} onPress={() => { const target = fileActionTarget; setFileActionTarget(null); handleDeleteFile(target); }} disabled={!!busyAction} activeOpacity={0.78}>
                <View style={[s.fileSheetIcon, s.fileSheetIconDanger]}><MaterialCommunityIcons name="trash-can-outline" size={21} color={colors.error} /></View>
                <View style={s.fileSheetCopy}><Text style={[s.fileSheetTitle, s.fileSheetTitleDanger]}>删除文件</Text><Text style={s.fileSheetCaption}>删除前会再次确认</Text></View>
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.error} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {fileEditTarget && (
        <View style={[s.fileEditOverlay, isCompact && s.fileEditOverlayCompact]}>
          <Pressable style={s.moreBackdrop} onPress={closeFileEdit} />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[s.fileEditKeyboard, isCompact && s.fileEditKeyboardCompact]}
          >
            <View style={[s.fileEditSheet, !isCompact && s.fileEditSheetWide, { paddingBottom: isCompact ? Math.max(insets.bottom, 16) : 16 }]}>
              {isCompact && <View style={s.sheetHandle} />}
              <View style={s.fileActionHead}>
                <View style={s.fileActionTitleWrap}>
                  <Text style={s.fileActionTitle}>编辑文件信息</Text>
                  <Text style={s.fileActionName} numberOfLines={1}>{fileEditTarget.name}</Text>
                </View>
                <HeaderButton icon="close" label="关闭" onPress={closeFileEdit} disabled={!!busyAction} />
              </View>
              <View style={s.fileEditField}>
                <Text style={s.fileEditLabel}>文件名</Text>
                <TextInput
                  style={s.fileEditInput}
                  value={fileEditName}
                  onChangeText={setFileEditName}
                  placeholder="输入文件名"
                  placeholderTextColor={colors.textSecondary}
                  returnKeyType="done"
                  onSubmitEditing={Keyboard.dismiss}
                />
              </View>
              <View style={s.fileEditField}>
                <Text style={s.fileEditLabel}>说明</Text>
                <TextInput
                  style={[s.fileEditInput, s.fileEditArea]}
                  value={fileEditDesc}
                  onChangeText={setFileEditDesc}
                  placeholder="补充文件用途、适用场景或注意事项"
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  textAlignVertical="top"
                />
              </View>
              <View style={s.fileEditField}>
                <Text style={s.fileEditLabel}>标签</Text>
                <TextInput
                  style={s.fileEditInput}
                  value={fileEditTags}
                  onChangeText={setFileEditTags}
                  placeholder="多个标签用空格或逗号分隔"
                  placeholderTextColor={colors.textSecondary}
                  returnKeyType="done"
                  onSubmitEditing={Keyboard.dismiss}
                />
                <Text style={s.fileEditHint}>标签只用于检索和整理，不改变资料库原始分类。</Text>
              </View>
              <View style={s.fileEditFooter}>
                <TouchableOpacity style={s.fileEditCancelBtn} onPress={closeFileEdit} disabled={!!busyAction} activeOpacity={0.78}>
                  <Text style={s.fileEditCancelText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.fileEditSaveBtn, (!fileEditName.trim() || !!busyAction) && s.disabled]} onPress={saveFileEdit} disabled={!fileEditName.trim() || !!busyAction} activeOpacity={0.82}>
                  {busyAction === 'fileEdit' ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <MaterialCommunityIcons name="content-save-outline" size={18} color={colors.white} />
                  )}
                  <Text style={s.fileEditSaveText}>{busyAction === 'fileEdit' ? '保存中' : '保存'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      )}

      {/* Mobile viewer overlay */}
      {isCompact && renderMobileViewer()}

      {/* More Actions Sheet */}
      {showMore && (
        <View style={[s.moreOverlay, isCompact && s.moreOverlayCompact]}>
          <Pressable style={s.moreBackdrop} onPress={() => setShowMore(false)} />
          <View style={[s.moreSheet, !isCompact && s.moreSheetWide, { paddingBottom: isCompact ? Math.max(insets.bottom, 16) : 16 }]}>
            {isCompact && <View style={s.sheetHandle} />}
	            <View style={s.moreHeading}><Text style={s.moreTitle}>更多操作</Text><HeaderButton icon="close" label="关闭" onPress={() => setShowMore(false)} /></View>
	            <TouchableOpacity style={s.moreAction} onPress={() => { setShowMore(false); handleFavoriteGroup(); }} disabled={!!busyAction}>
	              <View style={[s.moreActionIcon, s.moreActionIconFavorite]}><MaterialCommunityIcons name={point.isFavorited ? 'star-off-outline' : 'star-plus-outline'} size={22} color={colors.warningText} /></View>
	              <View style={s.moreActionCopy}><Text style={s.moreActionTitle}>{point.isFavorited ? '取消收藏' : '收藏文件夹'}</Text><Text style={s.moreActionCaption}>{point.isFavorited ? '从“我的 / 常用资料”移除' : '加入“我的 / 常用资料”'}</Text></View>
	              <MaterialCommunityIcons name="chevron-right" size={21} color={colors.textSecondary} />
	            </TouchableOpacity>
	            {(canEditGroup || canUploadFiles) && (
              <>
                {canEditGroup && (
                  <TouchableOpacity style={s.moreAction} onPress={() => { setShowMore(false); setIsEditing(true); }} disabled={!!busyAction}>
                    <View style={s.moreActionIcon}><MaterialCommunityIcons name="pencil-outline" size={22} color={colors.primary} /></View>
                    <View style={s.moreActionCopy}><Text style={s.moreActionTitle}>编辑信息</Text><Text style={s.moreActionCaption}>修改名称与说明</Text></View>
                    <MaterialCommunityIcons name="chevron-right" size={21} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
                {canUploadFiles && (
                  <TouchableOpacity style={s.moreAction} onPress={() => { setShowMore(false); handleUpload(); }} disabled={!!busyAction}>
                    <View style={s.moreActionIcon}><MaterialCommunityIcons name="cloud-upload-outline" size={22} color={colors.primary} /></View>
                    <View style={s.moreActionCopy}><Text style={s.moreActionTitle}>上传文件</Text><Text style={s.moreActionCaption}>添加 PDF、Word、Excel 等文件</Text></View>
                    <MaterialCommunityIcons name="chevron-right" size={21} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </>
            )}
            <TouchableOpacity style={s.moreAction} onPress={() => navigateTo('agent', 'agent', 'agent-document')} disabled={!!busyAction}>
              <View style={s.moreActionIcon}><MaterialCommunityIcons name="robot-outline" size={22} color={colors.primary} /></View>
              <View style={s.moreActionCopy}><Text style={s.moreActionTitle}>询问智能体</Text><Text style={s.moreActionCaption}>带入当前资料作为回答依据</Text></View>
              <MaterialCommunityIcons name="chevron-right" size={21} color={colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity style={s.moreAction} onPress={() => navigateTo('collaboration', 'community', 'collaboration-document')} disabled={!!busyAction}>
              <View style={s.moreActionIcon}><MaterialCommunityIcons name="handshake-outline" size={22} color={colors.primary} /></View>
              <View style={s.moreActionCopy}><Text style={s.moreActionTitle}>发起协作</Text><Text style={s.moreActionCaption}>围绕资料建立任务并关联原文</Text></View>
              <MaterialCommunityIcons name="chevron-right" size={21} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </>
  );

  // Mobile: fullscreen modal
  if (isCompact) {
    return (
      <Modal visible={visible} animationType="slide" onRequestClose={busyAction ? undefined : onClose}>
        <View style={s.detailFullscreen}>{renderContent()}</View>
      </Modal>
    );
  }

  // Desktop: side panel
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={busyAction ? undefined : onClose}>
      <View style={s.detailOverlay}>
        <Pressable style={s.detailBackdrop} onPress={busyAction ? undefined : onClose} />
        <View style={s.detailPanel}>{renderContent()}</View>
      </View>
    </Modal>
  );
};

// ---- Styles ----

const s = StyleSheet.create({
  disabled: { opacity: 0.5 },

  // Shell
  detailFullscreen: { flex: 1, backgroundColor: colors.background, ...(Platform.OS === 'web' ? { overscrollBehavior: 'contain' } : {}) },
  detailOverlay: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end' },
  detailBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.overlay },
  detailPanel: { width: '72%', minWidth: 640, maxWidth: 900, height: '100%', backgroundColor: colors.background, borderLeftWidth: 1, borderLeftColor: colors.border, ...shadows.strong, ...(Platform.OS === 'web' ? { overscrollBehavior: 'contain' } : {}) },

  // Header
  detailHeader: { minHeight: 56, paddingHorizontal: 14, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  headerBtn: { width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  detailHeaderCopy: { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  detailHeaderEyebrow: { fontSize: 14, fontWeight: '900', color: colors.text },
  detailHeaderName: { marginTop: 1, fontSize: 11, fontWeight: '600', color: colors.textSecondary },

  // Notice
  notice: { marginHorizontal: 14, marginTop: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8, flexDirection: 'row', alignItems: 'flex-start', zIndex: 3 },
  noticeSuccess: { backgroundColor: colors.successSoft },
  noticeError: { backgroundColor: colors.errorSoft },
  noticeText: { flex: 1, marginLeft: 8, fontSize: 12, lineHeight: 18, fontWeight: '700' },
  noticeTextSuccess: { color: colors.successText },
  noticeTextError: { color: colors.errorText },

  // Body
  body: { flex: 1, minHeight: 0, paddingHorizontal: 14, paddingTop: 12 },

  // Info row
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.borderSoft, marginBottom: 8 },
  infoLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  infoIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  infoBody: { flex: 1, minWidth: 0 },
  infoName: { fontSize: 15, fontWeight: '800', color: colors.text },
  infoDesc: { marginTop: 2, fontSize: 12, color: colors.textSecondary },
  infoMeta: { marginTop: 3, flexDirection: 'row', alignItems: 'center' },
  infoMetaText: { marginLeft: 4, fontSize: 10, fontWeight: '600', color: colors.textSecondary },
  infoRight: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 12 },
  fileCountBadge: { fontSize: 11, fontWeight: '700', color: colors.textSecondary, backgroundColor: colors.surfaceMuted, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  favoriteBtnSmall: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: colors.warningSoft, gap: 4 },
  favoriteBtnSmallActive: { borderWidth: 1, borderColor: colors.warning },
  favoriteBtnSmallText: { fontSize: 11, fontWeight: '700', color: colors.warningText },
  uploadBtnSmall: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: colors.primarySoft, gap: 4 },
  uploadBtnSmallText: { fontSize: 11, fontWeight: '700', color: colors.primary },

  // Edit
  editWrap: { flex: 1 },
  editInput: { minHeight: 36, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: colors.surfaceSoft, color: colors.text, fontSize: 13, marginBottom: 6 },
  editTextArea: { minHeight: 52 },
  editBtns: { flexDirection: 'row', gap: 8, marginTop: 2 },
  editCancelBtn: { flex: 1, minHeight: 32, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  editCancelText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  editSaveBtn: { flex: 1, minHeight: 32, borderRadius: 8, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  editSaveText: { fontSize: 12, fontWeight: '700', color: colors.white },

  // ── Desktop: workspace ──
  workspaceDesktop: { flex: 1, flexDirection: 'row', minHeight: 0, borderWidth: 1, borderColor: colors.borderSoft, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surface },

  // File panel
  filePanel: { width: 300, flexShrink: 0, borderRightWidth: 1, borderRightColor: colors.borderSoft, backgroundColor: colors.surfaceSoft },
  filePanelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  filePanelHeadCopy: { flex: 1, minWidth: 0 },
  filePanelTitle: { fontSize: 11, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  filePanelCount: { fontSize: 11, fontWeight: '700', color: colors.primary },
  filePanelTools: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  filePanelToolBtn: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9, borderRadius: 8, borderWidth: 1, borderColor: colors.borderSoft, backgroundColor: colors.surface, gap: 4 },
  filePanelToolText: { fontSize: 11, fontWeight: '800', color: colors.primary },
  filePanelMoveBtn: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  filePanelMoveBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filePanelMoveTextActive: { color: colors.white },
  fileSearchWrap: { paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.borderSoft, backgroundColor: colors.surface },
  fileSearchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fileSearchBox: { flex: 1, minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.borderSoft, backgroundColor: colors.surfaceSoft },
  fileSearchInput: { flex: 1, minWidth: 0, paddingVertical: 7, fontSize: 13, fontWeight: '700', color: colors.text, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) },
  fileSearchClear: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
  fileFilterBtn: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.primarySoft, backgroundColor: colors.primarySoft },
  fileFilterBtnActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  fileFilterBtnText: { fontSize: 12, fontWeight: '900', color: colors.primary },
  fileFilterBtnTextActive: { color: colors.white },
  fileFilterSummary: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 7 },
  fileFilterSummaryText: { flex: 1, minWidth: 0, fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  fileFilterResetText: { fontSize: 11, fontWeight: '900', color: colors.primary },
  filePanelList: { flex: 1 },
  fileLoadStatus: { minHeight: 46, flexDirection: 'row', alignItems: 'center', margin: 8, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: colors.errorSoft },
  fileLoadText: { flex: 1, marginLeft: 7, fontSize: 11, lineHeight: 16, fontWeight: '700', color: colors.errorText },
  fileLoadRetry: { minHeight: 30, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, borderRadius: 7, backgroundColor: colors.surface },
  fileLoadRetryText: { marginLeft: 4, fontSize: 11, fontWeight: '800', color: colors.primary },
  fileLoadingState: { minHeight: 160, alignItems: 'center', justifyContent: 'center', padding: 18 },
  fileLoadingText: { marginTop: 10, fontSize: 12, fontWeight: '700', color: colors.textSecondary },

  // File item (desktop)
  fileItemDesktop: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  fileItemActive: { backgroundColor: colors.primarySoft, borderLeftWidth: 3, borderLeftColor: colors.primary, paddingLeft: 7 },
  fileItemLast: { borderBottomWidth: 0 },
  fileMainDesktop: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  fileTypeBadge: { width: 28, height: 28, borderRadius: 5, alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  fileTypeBadgeText: { fontSize: 9, fontWeight: '800', color: colors.white, letterSpacing: 0.5 },
  fileInfo: { flex: 1, minWidth: 0 },
  fileName: { fontSize: 13, fontWeight: '700', color: colors.text },
  fileMeta: { marginTop: 1, fontSize: 10, color: colors.textSecondary },
  fileActions: { flexDirection: 'row', gap: 1, marginLeft: 4 },
  fileActionBtn: { width: 32, height: 32, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  fileFavoriteBtn: { width: 32, height: 32, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.warningSoft },
  fileFavoriteBtnActive: { borderWidth: 1, borderColor: colors.warning },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },

  // ── Mobile: workspace ──
  workspaceMobile: { flex: 1, minHeight: 0 },
  mobileFileToolbar: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingBottom: 8 },
  mobileFileToolbarCopy: { flex: 1, minWidth: 0 },
  fileListMobile: { flex: 1 },
  fileItemMobile: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  fileMainMobile: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  fileIconWrap: { width: 40, height: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginRight: 10 },

  // Mobile viewer
  mobileViewerShell: { flex: 1, backgroundColor: colors.background },
  mobileViewerHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.borderSoft, backgroundColor: colors.surface },
  mobileViewerTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text, textAlign: 'center' },

  // ── Inline Viewer ──
  viewerWrap: { flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 },
  viewerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.borderSoft, backgroundColor: colors.surfaceSoft },
  viewerBarLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0, gap: 8 },
  viewerBarName: { fontSize: 13, fontWeight: '600', color: colors.text, flex: 1 },
  viewerBarPages: { fontSize: 11, color: colors.textSecondary, marginLeft: 12 },
  viewerScroll: { flex: 1, backgroundColor: colors.surfaceMuted },
  viewerScrollInner: { padding: 20, alignItems: 'center' },
  viewerEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  viewerEmptyTitle: { marginTop: 14, fontSize: 15, fontWeight: '700', color: colors.textSecondary },
  viewerEmptySub: { marginTop: 4, fontSize: 12, color: colors.textSecondary },

  // Document page
  docPage: { width: '100%', maxWidth: 540, backgroundColor: colors.white, borderRadius: 2, padding: 28, ...shadows.medium },
  docTitle: { fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: 16 },
  docMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 16 },
  docMetaItem: {},
  docMetaLabel: { fontSize: 10, fontWeight: '600', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  docMetaValue: { fontSize: 12, fontWeight: '600', color: colors.text },
  docDivider: { height: 1, backgroundColor: colors.borderSoft, marginVertical: 16 },
  docContent: { fontSize: 13, lineHeight: 22, color: colors.text, fontFamily: Platform.OS === 'web' ? 'Georgia, "Noto Serif SC", serif' : undefined },
  docPageNum: { textAlign: 'center', fontSize: 11, color: colors.textSecondary, marginBottom: 14 },
  realPreviewLoading: { minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: 8 },
  realPreviewHint: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  versionPanel: { marginBottom: 14, padding: 12, borderWidth: 1, borderColor: colors.borderSoft, borderRadius: 8, backgroundColor: colors.surfaceSoft },
  versionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 12 },
  versionTitle: { fontSize: 13, fontWeight: '900', color: colors.text },
  versionCaption: { marginTop: 2, fontSize: 10, fontWeight: '700', color: colors.textSecondary },
  versionActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  versionIconBtn: { width: 32, height: 32, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  versionUploadBtn: { minHeight: 32, paddingHorizontal: 10, borderRadius: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: colors.primary },
  versionUploadText: { fontSize: 11, fontWeight: '800', color: colors.white },
  versionRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.borderSoft },
  versionDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary, marginRight: 8 },
  versionBody: { flex: 1, minWidth: 0 },
  versionName: { fontSize: 12, fontWeight: '900', color: colors.text },
  versionMeta: { marginTop: 2, fontSize: 10, color: colors.textSecondary },
  versionDate: { marginLeft: 8, fontSize: 10, fontWeight: '700', color: colors.textSecondary },
  versionEmpty: { paddingTop: 4, fontSize: 11, color: colors.textSecondary },
  docDlBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: 8, backgroundColor: colors.primary, gap: 6, marginTop: 4 },
  docDlBtnText: { fontSize: 13, fontWeight: '700', color: colors.white },

  // ── Batch bar ──
  batchBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.primarySoft, backgroundColor: colors.surface, gap: 8 },
  batchCount: { flex: 1, fontSize: 12, fontWeight: '800', color: colors.primary },
  batchBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  batchBtnCancel: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  batchBtnDl: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 7, backgroundColor: colors.primary, gap: 5 },
  batchBtnDlText: { fontSize: 12, fontWeight: '700', color: colors.white },
  batchBtnMove: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 7, backgroundColor: colors.primarySoft, gap: 4 },
  batchBtnMoveText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  batchBtnDel: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 7, backgroundColor: colors.errorSoft, gap: 4 },
  batchBtnDelText: { fontSize: 12, fontWeight: '700', color: colors.errorText },

  // Move files sheet
  moveOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 22, justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 64, paddingRight: 10 },
  moveOverlayCompact: { justifyContent: 'flex-end', alignItems: 'stretch', paddingTop: 0, paddingRight: 0 },
  moveSheet: { width: '100%', maxHeight: '78%', padding: 16, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.surface },
  moveSheetWide: { width: 380, borderRadius: 12, ...shadows.medium },
  moveHead: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  moveTitleWrap: { flex: 1, minWidth: 0 },
  moveTitle: { fontSize: 18, fontWeight: '900', color: colors.text },
  moveCaption: { marginTop: 3, fontSize: 11, lineHeight: 16, color: colors.textSecondary },
  moveList: { maxHeight: 360, marginTop: 8 },
  moveListInner: { paddingBottom: 4 },
  moveState: { minHeight: 150, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 22, borderRadius: 12, borderWidth: 1, borderColor: colors.borderSoft, backgroundColor: colors.surfaceSoft },
  moveStateTitle: { marginTop: 8, fontSize: 13, fontWeight: '900', color: colors.text, textAlign: 'center' },
  moveStateText: { marginTop: 8, fontSize: 12, lineHeight: 18, fontWeight: '700', color: colors.textSecondary, textAlign: 'center' },
  moveRetryBtn: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 12, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.primarySoft },
  moveRetryText: { fontSize: 12, fontWeight: '900', color: colors.primary },
  moveTargetRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.borderSoft, backgroundColor: colors.surfaceSoft, marginBottom: 8 },
  moveTargetRowActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  moveFolderIcon: { width: 38, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  moveFolderIconActive: { backgroundColor: colors.primary },
  moveTargetCopy: { flex: 1, minWidth: 0, marginLeft: 10 },
  moveTargetName: { fontSize: 14, fontWeight: '800', color: colors.text },
  moveTargetMeta: { marginTop: 3, fontSize: 11, color: colors.textSecondary },
  moveRadio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  moveRadioActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  moveFooter: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 },
  moveCancelBtn: { flex: 1, minHeight: 40, borderRadius: 9, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  moveCancelText: { fontSize: 13, fontWeight: '800', color: colors.textSecondary },
  moveConfirmBtn: { flex: 1.2, minHeight: 40, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, gap: 6 },
  moveConfirmText: { fontSize: 13, fontWeight: '800', color: colors.white },

  // File filter sheet
  fileFilterOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 23, justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 64, paddingRight: 10 },
  fileFilterOverlayCompact: { justifyContent: 'flex-end', alignItems: 'stretch', paddingTop: 0, paddingRight: 0 },
  fileFilterSheet: { width: '100%', padding: 16, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.surface },
  fileFilterSheetWide: { width: 390, borderRadius: 12, ...shadows.medium },
  fileFilterHead: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  fileFilterTitle: { fontSize: 18, fontWeight: '900', color: colors.text },
  fileFilterCaption: { marginTop: 3, fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  fileFilterGrid: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fileFilterOption: { width: '48%', minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.borderSoft, backgroundColor: colors.surfaceSoft },
  fileFilterOptionActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  fileFilterOptionIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  fileFilterOptionIconActive: { backgroundColor: colors.primary },
  fileFilterOptionCopy: { flex: 1, minWidth: 0, marginLeft: 9 },
  fileFilterOptionText: { fontSize: 13, fontWeight: '900', color: colors.text },
  fileFilterOptionTextActive: { color: colors.primary },
  fileFilterOptionCount: { marginTop: 2, fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  fileFilterOptionCountActive: { color: colors.primary },
  fileFilterClearBtn: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14, borderRadius: 10, backgroundColor: colors.primarySoft },
  fileFilterClearText: { fontSize: 13, fontWeight: '900', color: colors.primary },

  // File action sheet
  fileActionOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 24, justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 64, paddingRight: 10 },
  fileActionOverlayCompact: { justifyContent: 'flex-end', alignItems: 'stretch', paddingTop: 0, paddingRight: 0 },
  fileActionSheet: { width: '100%', padding: 16, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.surface },
  fileActionSheetWide: { width: 390, borderRadius: 12, ...shadows.medium },
  fileActionHead: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 4 },
  fileActionTitleWrap: { flex: 1, minWidth: 0 },
  fileActionTitle: { fontSize: 18, fontWeight: '900', color: colors.text },
  fileActionName: { marginTop: 3, fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  fileSheetAction: { minHeight: 62, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.borderSoft },
  fileSheetActionDanger: { marginTop: 2 },
  fileSheetIcon: { width: 38, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  fileSheetIconFavorite: { backgroundColor: colors.warningSoft },
  fileSheetIconDanger: { backgroundColor: colors.errorSoft },
  fileSheetCopy: { flex: 1, minWidth: 0, marginLeft: 11 },
  fileSheetTitle: { fontSize: 14, fontWeight: '900', color: colors.text },
  fileSheetTitleDanger: { color: colors.errorText },
  fileSheetCaption: { marginTop: 3, fontSize: 11, lineHeight: 16, color: colors.textSecondary },

  // File edit sheet
  fileEditOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 25, justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 64, paddingRight: 10 },
  fileEditOverlayCompact: { justifyContent: 'flex-end', alignItems: 'stretch', paddingTop: 0, paddingRight: 0 },
  fileEditKeyboard: { width: 390, maxWidth: '100%' },
  fileEditKeyboardCompact: { width: '100%' },
  fileEditSheet: { width: '100%', padding: 16, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.surface },
  fileEditSheetWide: { borderRadius: 12, ...shadows.medium },
  fileEditField: { marginTop: 12 },
  fileEditLabel: { marginBottom: 6, fontSize: 12, fontWeight: '900', color: colors.textSecondary },
  fileEditInput: { minHeight: 42, borderWidth: 1, borderColor: colors.borderSoft, borderRadius: 10, backgroundColor: colors.surfaceSoft, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, fontWeight: '700', color: colors.text },
  fileEditArea: { minHeight: 92, lineHeight: 20 },
  fileEditHint: { marginTop: 6, fontSize: 11, lineHeight: 16, color: colors.textSecondary },
  fileEditFooter: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  fileEditCancelBtn: { flex: 1, minHeight: 42, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  fileEditCancelText: { fontSize: 13, fontWeight: '800', color: colors.textSecondary },
  fileEditSaveBtn: { flex: 1.2, minHeight: 42, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primary },
  fileEditSaveText: { fontSize: 13, fontWeight: '900', color: colors.white },

  // ── Empty state ──
  emptyState: { padding: 48, alignItems: 'center' },
  emptyText: { marginTop: 12, fontSize: 14, fontWeight: '700', color: colors.textSecondary },
  emptySubtext: { marginTop: 4, fontSize: 11, color: colors.textSecondary, textAlign: 'center' },
  emptyActionBtn: { minHeight: 34, marginTop: 12, paddingHorizontal: 14, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  emptyActionText: { fontSize: 12, fontWeight: '900', color: colors.primary },

  // ── More actions ──
  moreOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 20, justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 60, paddingRight: 10 },
  moreOverlayCompact: { justifyContent: 'flex-end', alignItems: 'stretch', paddingTop: 0, paddingRight: 0 },
  moreBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(23, 33, 43, 0.22)' },
  moreSheet: { width: '100%', padding: 16, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.surface },
  moreSheetWide: { width: 340, borderRadius: 12, ...shadows.medium },
  sheetHandle: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12, backgroundColor: colors.border },
  moreHeading: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  moreTitle: { fontSize: 18, fontWeight: '900', color: colors.text },
  moreAction: { minHeight: 60, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.borderSoft },
  moreActionIcon: { width: 40, height: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  moreActionIconFavorite: { backgroundColor: colors.warningSoft },
  moreActionCopy: { flex: 1, marginLeft: 11 },
  moreActionTitle: { fontSize: 14, fontWeight: '900', color: colors.text },
  moreActionCaption: { marginTop: 3, fontSize: 11, color: colors.textSecondary },
});

export default KnowledgePointDetailPage;
