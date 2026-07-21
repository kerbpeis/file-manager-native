import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { professions } from '../data/mockData';
import {
  getAuthToken,
  isApiConfigured,
  KnowledgePointAPI,
  SectionCategoryAPI,
} from './api';

export const SECTION_KNOWLEDGE_PREFIX = 'knowledgePoints_';
export const SECTION_CATEGORY_PREFIX = 'sectionCategories_';

const todayString = () => new Date().toISOString().split('T')[0];

const normalizeName = (value, fallback = '未分类') => String(value || fallback).trim() || fallback;
const canUseRemoteKnowledge = () => isApiConfigured() && Boolean(getAuthToken());

export const getSectionKnowledgeStorageKey = (sectionName) => `${SECTION_KNOWLEDGE_PREFIX}${normalizeName(sectionName, '默认科室')}`;
export const getSectionCategoryStorageKey = ({ profession, section } = {}) => (
  `${SECTION_CATEGORY_PREFIX}${normalizeName(profession, '默认专业')}_${normalizeName(section, '默认科室')}`
);

export const getPointFileCount = (point) => {
  const count = Number(point?.fileCount ?? point?.files?.length ?? 0);
  return Number.isFinite(count) ? count : 0;
};

export const getFilesForSectionPoint = (point, today = todayString()) => {
  if (Array.isArray(point?.files) && point.files.length > 0) return point.files;
  const count = Math.max(1, Math.min(getPointFileCount(point) || 3, 4));
  return Array.from({ length: count }).map((_, index) => ({
    id: `${point?.id || 'group'}-ph-${index}`,
    name: `${point?.name || '文件夹'}资料 ${index + 1}`,
    type: index % 2 === 0 ? 'pdf' : 'document',
    size: index % 2 === 0 ? '2.4MB' : '1.2MB',
    date: point?.updatedAt || today,
  }));
};

const getRemoteName = (value, fallback = '') => {
  if (!value) return fallback;
  if (typeof value === 'string') return value;
  return value.name || fallback;
};

const normalizeRemoteFile = (file) => ({
  ...file,
  id: String(file.id || file._id),
  name: file.name || file.originalName || '未命名文件',
  type: file.mimeType || file.extension || 'file',
  size: Number(file.size || 0),
  date: file.updatedAt || file.createdAt || todayString(),
  uploadDate: file.createdAt || file.updatedAt,
  remote: true,
  isFavorited: Boolean(file.isFavorited),
});

const normalizeRemoteKnowledgePoint = (point, fallback = {}) => ({
  ...point,
  id: String(point.id || point._id),
  name: point.name || '未命名文件夹',
  description: point.description || '',
  fileCount: Number(point.fileCount ?? point.files?.length ?? fallback.fileCount ?? fallback.files?.length ?? 0),
  icon: point.icon || 'folder-outline',
  category: point.category || '未分类',
  tags: Array.isArray(point.tags) ? point.tags : [],
  profession: getRemoteName(point.profession, fallback.profession || ''),
  department: getRemoteName(point.department, fallback.section || fallback.department || ''),
  section: getRemoteName(point.department, fallback.section || ''),
  color: point.color || '#1F6F8B',
  createdAt: point.createdAt || todayString(),
  updatedAt: point.updatedAt || point.createdAt || todayString(),
  isFavorited: Boolean(point.isFavorited),
  files: Array.isArray(point.files)
    ? point.files.map(normalizeRemoteFile)
    : Array.isArray(fallback.files) ? fallback.files : [],
  remote: true,
});

const buildRemoteParams = ({ profession, section, search, limit = 100 } = {}) => {
  const params = { limit, sortBy: 'name', sortOrder: 'asc' };
  if (profession) params.professionId = profession;
  if (section) params.departmentId = section;
  if (search) params.search = search;
  return params;
};

export const getDefaultSectionKnowledgePoints = ({ today = todayString() } = {}) => [
  {
    id: 1,
    name: '设备维护',
    description: '设备日常维护和故障处理规程。',
    fileCount: 8,
    icon: 'wrench',
    category: '设备',
    tags: ['维护', '故障'],
    version: 'V2.1',
    color: '#D97706',
    createdAt: today,
    updatedAt: today,
    files: [
      { id: 1, name: '设备维护手册.pdf', type: 'pdf', size: '4.2MB', date: '2024-01-12' },
      { id: 2, name: '常见故障处理方法.docx', type: 'document', size: '2.8MB', date: '2024-01-10' },
      { id: 3, name: '定期维护计划.md', type: 'markdown', size: '0.8MB', date: '2024-01-08' },
    ],
  },
  {
    id: 2,
    name: '工艺流程',
    description: '详细的生产工艺流程说明。',
    fileCount: 3,
    icon: 'sitemap',
    category: '工艺',
    tags: ['流程', '操作标准'],
    version: 'V3.2',
    color: '#2F855A',
    createdAt: today,
    updatedAt: today,
    files: [
      { id: 1, name: '工艺流程说明.pdf', type: 'pdf', size: '3.5MB', date: '2024-01-15' },
      { id: 2, name: '工艺流程图表.docx', type: 'document', size: '2.2MB', date: '2024-01-12' },
      { id: 3, name: '流程优化建议.md', type: 'markdown', size: '0.9MB', date: '2024-01-10' },
    ],
  },
  {
    id: 3,
    name: '质量标准',
    description: '产品质量检验标准和方法。',
    fileCount: 6,
    icon: 'check-circle',
    category: '质量',
    tags: ['质量', '标准'],
    version: 'V1.5',
    color: '#1F6F8B',
    createdAt: today,
    updatedAt: today,
    files: [],
  },
  {
    id: 4,
    name: '应急处理',
    description: '突发事件的应急处理方案。',
    fileCount: 4,
    icon: 'alert-circle',
    category: '应急',
    tags: ['应急', '安全'],
    version: 'V2.0',
    color: '#DC2626',
    createdAt: today,
    updatedAt: today,
    files: [],
  },
  {
    id: 5,
    name: '技术参数',
    description: '各类设备和工艺的技术参数标准。',
    fileCount: 7,
    icon: 'cog',
    category: '设备',
    tags: ['技术', '参数'],
    version: 'V1.8',
    color: '#2563EB',
    createdAt: today,
    updatedAt: today,
    files: [],
  },
];

export const loadSectionKnowledgePointsSync = (sectionName, options = {}) => {
  const fallback = options.fallback || getDefaultSectionKnowledgePoints(options);
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = localStorage.getItem(getSectionKnowledgeStorageKey(sectionName));
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export const loadSectionKnowledgePoints = async (sectionName, options = {}) => {
  const fallback = options.fallback || getDefaultSectionKnowledgePoints(options);
  if (canUseRemoteKnowledge()) {
    try {
      const data = await KnowledgePointAPI.getKnowledgePoints(buildRemoteParams({
        profession: options.profession,
        section: sectionName || options.section,
        search: options.search,
      }));
      if (Array.isArray(data.knowledgePoints)) {
        return data.knowledgePoints.map((point) => normalizeRemoteKnowledgePoint(point, {
          profession: options.profession,
          section: sectionName || options.section,
        }));
      }
    } catch (error) {
      if (typeof options.onRemoteError === 'function') {
        options.onRemoteError(error);
      }
      console.warn('科室文件夹后端读取失败，已切换到本地资料。', error);
    }
  }

  if (Platform.OS === 'web') return loadSectionKnowledgePointsSync(sectionName, options);
  try {
    const raw = await AsyncStorage.getItem(getSectionKnowledgeStorageKey(sectionName));
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export const saveSectionKnowledgePoints = async (sectionName, points) => {
  if (canUseRemoteKnowledge()) return true;
  const key = getSectionKnowledgeStorageKey(sectionName);
  try {
    const value = JSON.stringify(points);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    } else {
      await AsyncStorage.setItem(key, value);
    }
    return true;
  } catch (error) {
    console.warn('科室文件夹保存失败。', error);
    return false;
  }
};

const readLocalJson = async (key, fallback = null) => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    }
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeLocalJson = async (key, value) => {
  const payload = JSON.stringify(value);
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(key, payload);
    return true;
  }
  await AsyncStorage.setItem(key, payload);
  return true;
};

export const loadSectionCategoryConfig = async ({ profession, section, fallback = [], onRemoteError } = {}) => {
  const professionName = normalizeName(profession, '默认专业');
  const sectionName = normalizeName(section, '默认科室');
  if (canUseRemoteKnowledge()) {
    try {
      const data = await SectionCategoryAPI.getCategories({
        profession: professionName,
        section: sectionName,
      });
      if (Array.isArray(data.categories)) return data.categories;
    } catch (error) {
      if (typeof onRemoteError === 'function') onRemoteError(error);
      console.warn('科室分类配置后端读取失败，已切换到本地配置。', error);
    }
  }

  const currentKey = getSectionCategoryStorageKey({ profession: professionName, section: sectionName });
  const legacyKey = `${SECTION_CATEGORY_PREFIX}${sectionName}`;
  const current = await readLocalJson(currentKey, null);
  if (Array.isArray(current)) return current;
  const legacy = await readLocalJson(legacyKey, null);
  return Array.isArray(legacy) ? legacy : fallback;
};

export const saveSectionCategoryConfig = async ({ profession, section, categories } = {}) => {
  const professionName = normalizeName(profession, '默认专业');
  const sectionName = normalizeName(section, '默认科室');
  if (canUseRemoteKnowledge()) {
    try {
      await SectionCategoryAPI.saveCategories({
        profession: professionName,
        section: sectionName,
        categories: Array.isArray(categories) ? categories : [],
      });
      return true;
    } catch (error) {
      console.warn('科室分类配置后端保存失败，已保存到本地缓存。', error);
    }
  }

  const currentKey = getSectionCategoryStorageKey({ profession: professionName, section: sectionName });
  await writeLocalJson(currentKey, Array.isArray(categories) ? categories : []);
  return true;
};

export const createSectionKnowledgePoint = async (point, context = {}) => {
  if (!canUseRemoteKnowledge()) return point;

  const data = await KnowledgePointAPI.createKnowledgePoint({
    name: point.name,
    description: point.description,
    category: point.category,
    tags: point.tags,
    icon: point.icon,
    profession: context.profession || point.profession,
    section: context.section || point.section || point.department,
    visibility: point.visibility || 'department',
  });

  return normalizeRemoteKnowledgePoint(data.knowledgePoint, context);
};

export const updateSectionKnowledgePoint = async (point) => {
  if (!canUseRemoteKnowledge() || !point?.remote) return point;

  const data = await KnowledgePointAPI.updateKnowledgePoint(point.id, {
    name: point.name,
    description: point.description,
    category: point.category,
    tags: point.tags,
    icon: point.icon,
    visibility: point.visibility || 'department',
  });

  return normalizeRemoteKnowledgePoint(data.knowledgePoint, {
    profession: point.profession,
    section: point.section || point.department,
    fileCount: point.fileCount,
    files: point.files,
  });
};

export const deleteSectionKnowledgePoint = async (point) => {
  if (canUseRemoteKnowledge() && point?.remote) {
    await KnowledgePointAPI.deleteKnowledgePoint(point.id);
  }
  return true;
};

export const buildEnterpriseKnowledgeTreeSync = ({ libraryDocuments = [], today = todayString() } = {}) => {
  const professionMap = new Map();
  const ensureProfession = (professionName) => {
    const name = normalizeName(professionName, '未分专业');
    if (!professionMap.has(name)) {
      professionMap.set(name, { name, sections: new Map() });
    }
    return professionMap.get(name);
  };
  const ensureSection = (professionName, sectionName) => {
    const professionNode = ensureProfession(professionName);
    const name = normalizeName(sectionName, '未分科室');
    if (!professionNode.sections.has(name)) {
      const groups = loadSectionKnowledgePointsSync(name, { today }).map((group) => ({
        ...group,
        profession: professionNode.name,
        section: name,
      }));
      professionNode.sections.set(name, {
        name,
        profession: professionNode.name,
        groups,
        libraryDocuments: [],
      });
    }
    return professionNode.sections.get(name);
  };

  professions.forEach((profession) => {
    ensureProfession(profession.name);
    (profession.subcategories || []).forEach((section) => ensureSection(profession.name, section));
  });

  libraryDocuments.forEach((document) => {
    const professionName = normalizeName(document.profession || document.owner, '规程资料');
    const sectionName = normalizeName(document.section || document.owner, '规程资料');
    ensureSection(professionName, sectionName).libraryDocuments.push(document);
  });

  return Array.from(professionMap.values()).map((professionNode) => ({
    name: professionNode.name,
    sections: Array.from(professionNode.sections.values()),
  }));
};
