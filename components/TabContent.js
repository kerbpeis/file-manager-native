import React, { memo, useMemo, useState, useRef, useEffect } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Modal,
  Platform,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
  Animated,
  TouchableWithoutFeedback,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as DocumentPicker from 'expo-document-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import ProfessionCard from './ProfessionCard';
import HomePage from './HomePage';
import LibraryDocumentDetail from './LibraryDocumentDetail';
import SettingsPage from './SettingsPage';
import PrivateTab from './PrivateTab';
import { colors, typography, spacing, borderRadius, shadows } from '../constants/theme';
import {
  agentPrompts,
  communityUpdates,
  mineRegulationDocuments,
  personalKnowledgeSpaces,
  professions as defaultProfessions,
} from '../data/mockData';
import { createAgentRecordingResult, formatRecordingDuration } from '../services/AgentRecordingService';
import {
  createLibraryDocument,
  getLibraryEffectState,
  getLibraryFileType,
  getLibraryReviewState,
  loadLibraryAccess,
  loadLibraryDocumentPage,
  loadLibraryDocumentDetail,
  loadLibraryStats,
  saveLibraryDocuments,
  stripLibraryDocumentRuntimeState,
} from '../services/LibraryDocumentService';
import { AgentAPI, DepartmentAPI, FileAPI, getAuthToken, isApiConfigured, KnowledgePointAPI, PrivateKnowledgeAPI } from '../services/api';
import {
  loadReadingHistory,
  saveReadingHistory,
  addReadingRecord,
  getLatestReading,
  getRecentReadings,
  formatReadingDate,
} from '../services/ReadingHistoryService';
import { loadPartnerState } from '../utils/PartnerStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const greetingIllustrations = {
  '早上好': require('../assets/workbench-morning.png'),
  '上午好': require('../assets/workbench-forenoon.png'),
  '中午好': require('../assets/workbench-noon.png'),
  '下午好': require('../assets/workbench-afternoon.png'),
  '晚上好': require('../assets/workbench-evening.png'),
  '夜深了': require('../assets/workbench-night-rest.png'),
};

const profileFontStack = Platform.OS === 'web'
  ? 'Satoshi, Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  : undefined;

const profileMonoStack = Platform.OS === 'web'
  ? '"Geist Mono", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace'
  : undefined;

const agentProductName = '规程智能体';

const initialLibraryFilters = {
  access: 'all',
  category: 'all',
  status: 'all',
  profession: 'all',
  section: 'all',
  fileType: 'all',
  updated: 'all',
  review: 'all',
  sort: 'title',
};

const libraryAccessOptions = [
  { value: 'all', label: '全部权限' },
  { value: 'manage', label: '我可管理' },
  { value: 'read', label: '仅可阅览' },
];

const libraryCategoryOptions = [
  { value: 'all', label: '全部类型' },
  { value: 'regulation', label: '规程 / 标准' },
  { value: 'template', label: '模板 / 清单' },
  { value: 'procedure', label: '操作流程' },
];

const libraryStatusOptions = [
  { value: 'all', label: '全部状态' },
  { value: 'effective', label: '已生效' },
  { value: 'pending', label: '待发布' },
  { value: 'inactive', label: '已失效' },
];

const libraryFileTypeOptions = [
  { value: 'all', label: '全部文件' },
  { value: 'pdf', label: 'PDF' },
  { value: 'word', label: 'Word' },
  { value: 'spreadsheet', label: '表格' },
  { value: 'presentation', label: '演示文稿' },
  { value: 'image', label: '图片' },
  { value: 'text', label: '文本' },
  { value: 'archive', label: '压缩包' },
  { value: 'other', label: '其他' },
];

const libraryUpdatedOptions = [
  { value: 'all', label: '全部更新' },
  { value: '30d', label: '近 30 天' },
  { value: '90d', label: '近 90 天' },
  { value: 'year', label: '近 1 年' },
];

const libraryReviewOptions = [
  { value: 'all', label: '全部复审' },
  { value: 'due', label: '待复审' },
  { value: 'overdue', label: '复审逾期' },
  { value: 'current', label: '复审正常' },
  { value: 'none', label: '未设复审' },
];

const librarySortOptions = [
  { value: 'title', label: '按名称' },
  { value: 'updated_desc', label: '最近更新' },
  { value: 'review_asc', label: '复审优先' },
  { value: 'category', label: '按资料类型' },
  { value: 'version_desc', label: '按版本' },
];

const librarySortParams = {
  title: { sort: 'title', sortBy: 'title', sortOrder: 'asc' },
  updated_desc: { sort: 'updatedAt', sortBy: 'updatedAt', sortOrder: 'desc' },
  review_asc: { sort: 'reviewDate', sortBy: 'reviewDate', sortOrder: 'asc' },
  category: { sort: 'category', sortBy: 'category', sortOrder: 'asc' },
  version_desc: { sort: 'version', sortBy: 'version', sortOrder: 'desc' },
};

const libraryCreateCategories = ['国家规程', '企业标准', '措施模板', '验收清单', '操作流程'];
const LIBRARY_PAGE_SIZE = 20;

const libraryActivityLabels = {
  'library_document.create': { label: '新增资料', icon: 'file-plus-outline', color: colors.success },
  'library_document.view': { label: '查看资料', icon: 'eye-outline', color: colors.primary },
  'library_document.update': { label: '编辑资料', icon: 'pencil-outline', color: colors.secondary },
  'library_document.version_upload': { label: '发布版本', icon: 'file-replace-outline', color: colors.warning },
  'library_document.version_list': { label: '查看版本', icon: 'history', color: colors.primary },
  'library_document.download_link': { label: '准备下载', icon: 'download-outline', color: colors.primary },
  'library_document.download_content': { label: '下载资料', icon: 'tray-arrow-down', color: colors.primary },
  'library_document.delete': { label: '删除资料', icon: 'delete-outline', color: colors.error },
};

const getTodayDate = () => new Date().toISOString().slice(0, 10);

const formatFileSize = (size) => {
  const value = Number(size || 0);
  if (!value) return '大小待识别';
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
};

const parseLibraryDate = (value) => {
  if (!value) return null;
  const normalized = String(value).slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(normalized)
    ? new Date(`${normalized}T00:00:00`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatLibraryDate = (value) => {
  const date = parseLibraryDate(value);
  if (!date) return '未设置';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const getLibraryOptionLabel = (options, value) => options.find((option) => option.value === value)?.label || value;

const buildLibrarySelectOptions = (allLabel, values = []) => [
  { value: 'all', label: allLabel },
  ...Array.from(new Set(values.map((value) => String(value || '').trim()).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, 'zh-CN'))
    .map((value) => ({ value, label: value })),
];

const getLibraryFilterRequestParams = (filters = initialLibraryFilters) => {
  const sortParams = librarySortParams[filters.sort] || librarySortParams.title;
  return {
    access: filters.access,
    category: filters.category,
    status: filters.status,
    profession: filters.profession,
    section: filters.section,
    fileType: filters.fileType,
    updated: filters.updated,
    review: filters.review,
    sort: filters.sort,
    sortBy: sortParams.sortBy,
    sortOrder: sortParams.sortOrder,
  };
};

const libraryTonePalette = {
  success: { background: colors.successSoft, color: colors.successText, icon: 'check-circle-outline' },
  warning: { background: colors.warningSoft, color: colors.warningText, icon: 'calendar-clock-outline' },
  error: { background: colors.errorSoft, color: colors.errorText, icon: 'calendar-alert-outline' },
  neutral: { background: colors.surfaceMuted, color: colors.textSecondary, icon: 'calendar-blank-outline' },
};

const getLibraryReviewVisual = (document) => {
  const state = getLibraryReviewState(document);
  return {
    ...state,
    ...(libraryTonePalette[state.tone] || libraryTonePalette.neutral),
  };
};

const getSearchEntityName = (value, fallback = '') => {
  if (!value) return fallback;
  if (typeof value === 'string') return value;
  return value.name || fallback;
};

const getSearchItemId = (item) => String(item?.id || item?._id || '');

const normalizeKnowledgeSearchReference = (point) => ({
  type: 'reference',
  referenceKind: 'sectionGroup',
  groupId: getSearchItemId(point),
  groupName: point?.name || '资料文件夹',
  title: point?.name || '资料文件夹',
  summary: point?.description || '',
  profession: getSearchEntityName(point?.profession),
  section: getSearchEntityName(point?.department),
  category: point?.category || '资料文件夹',
  remoteFavoriteType: 'knowledge_point',
  remoteFavoriteId: getSearchItemId(point),
});

const normalizeFileSearchReference = (file) => {
  const knowledgePoint = file?.knowledgePoint || {};
  return {
    type: 'reference',
    referenceKind: 'sectionFile',
    groupId: getSearchItemId(knowledgePoint) || String(file?.knowledgePointId || ''),
    groupName: knowledgePoint.name || '资料文件夹',
    fileId: getSearchItemId(file),
    fileName: file?.name || file?.originalName || '未命名文件',
    title: file?.name || file?.originalName || '未命名文件',
    summary: file?.description || '',
    profession: getSearchEntityName(file?.profession),
    section: getSearchEntityName(file?.department),
    category: file?.mimeType || '资料文件',
    remoteFavoriteType: 'file',
    remoteFavoriteId: getSearchItemId(file),
  };
};

const departmentOwnerName = (department) => {
  const name = String(department || '').trim();
  if (!name) return '';
  return name.endsWith('部') ? name : `${name}部`;
};

const getDefaultLibraryCreateForm = (userInfo = {}) => ({
  title: '',
  category: '措施模板',
  version: 'V1',
  summary: '',
  profession: userInfo.department || '生产技术',
  section: userInfo.section || '采煤管理室',
  effectiveDate: getTodayDate(),
  reviewDate: '',
  issuer: departmentOwnerName(userInfo.department),
  approver: '',
  tags: '',
  visibility: 'department',
});

const normalizeProfessionCatalog = (items = []) => {
  const fallbackByName = new Map(defaultProfessions.map((item) => [item.name, item]));
  return items.map((item, index) => {
    const fallback = fallbackByName.get(item?.name) || {};
    const sectionObjects = Array.isArray(item?.sections) ? item.sections : [];
    const subcategories = Array.isArray(item?.subcategories) && item.subcategories.length
      ? item.subcategories
      : sectionObjects.map((section) => section?.name).filter(Boolean);

    return {
      ...fallback,
      ...item,
      id: String(item?.id || item?._id || fallback.id || item?.name || index),
      description: item?.description || fallback.description || '专业资料目录',
      tags: Array.isArray(item?.tags) ? item.tags : fallback.tags || [],
      subcategories: subcategories.length ? subcategories : fallback.subcategories || [],
      sections: sectionObjects,
      knowledgePointCount: Number(item?.knowledgePointCount ?? fallback.knowledgePointCount ?? 0),
      fileCount: Number(item?.fileCount ?? fallback.fileCount ?? 0),
      remote: Boolean(item?.id || item?._id),
    };
  });
};

const formatLibraryNumber = (value) => Number(value || 0).toLocaleString('zh-CN');

const formatLibraryActivityTime = (value) => {
  if (!value) return '刚刚';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const TabContent = ({
  selectedTab,
  searchText,
  setSearchText,
  onProfessionPress,
  onPartnerImmersiveChange,
  onTabChange,
  onOpenKnowledgeReference,
  launchIntent,
  onLaunchIntentConsumed,
  userInfo = { name: '张三', department: '生产技术', section: '采煤管理室' },
  checkFilePermission,
  apiStatus = 'local',
  apiMessage = '',
  onRetryConnection,
  onUpdateUser,
  onLogout,
}) => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = width >= 900;
  const agentSimpleTopPadding = isWide ? 34 : Math.max(insets.top + 12, Platform.OS === 'ios' ? 50 : 26);
  const agentAnswerTopPadding = isWide ? 34 : Math.max(insets.top + 10, Platform.OS === 'ios' ? 46 : 18);
  const agentRecordingTopPadding = isWide ? 34 : Math.max(insets.top + 10, Platform.OS === 'ios' ? 48 : 22);
  const [agentQuestion, setAgentQuestion] = useState('综采工作面过断层前，需要提前准备哪些资料和安全措施？');
  const [agentFollowup, setAgentFollowup] = useState('');
  const [agentStatus, setAgentStatus] = useState('idle');
  const [agentMode, setAgentMode] = useState('ask');
  const [agentRecordingPhase, setAgentRecordingPhase] = useState('idle');
  const [agentRecordingKind, setAgentRecordingKind] = useState('question');
  const [agentRecordingResult, setAgentRecordingResult] = useState(null);
  const [recordedDurationMillis, setRecordedDurationMillis] = useState(0);
  const [recordingPermissionError, setRecordingPermissionError] = useState('');
  const [recordedInBackground, setRecordedInBackground] = useState(false);
  const [showAllAgentSources, setShowAllAgentSources] = useState(false);
  const [agentAnswerResult, setAgentAnswerResult] = useState(null);
  const [agentAnswerError, setAgentAnswerError] = useState('');
  const [agentHistory, setAgentHistory] = useState([]);
  const [agentHistoryLoading, setAgentHistoryLoading] = useState(false);
  const [agentHistoryError, setAgentHistoryError] = useState('');
  const [showAgentHistory, setShowAgentHistory] = useState(false);
  const agentTimerRef = useRef(null);
  const agentProcessingTimerRef = useRef(null);
  const agentRecordingRequestRef = useRef(0);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const audioRecorderState = useAudioRecorderState(audioRecorder, 250);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [libraryDocuments, setLibraryDocuments] = useState(mineRegulationDocuments);
  const [libraryAccess, setLibraryAccess] = useState({ canCreate: true });
  const [libraryStats, setLibraryStats] = useState(null);
  const [libraryStatsLoading, setLibraryStatsLoading] = useState(false);
  const [libraryStatsError, setLibraryStatsError] = useState('');
  const [libraryPagination, setLibraryPagination] = useState({
    current: 1,
    pages: 1,
    total: mineRegulationDocuments.length,
    remote: false,
  });
  const [libraryListLoading, setLibraryListLoading] = useState(false);
  const [libraryListLoadingMore, setLibraryListLoadingMore] = useState(false);
  const [libraryListError, setLibraryListError] = useState('');
  const [libraryRemoteSearch, setLibraryRemoteSearch] = useState({
    loading: false,
    error: '',
    query: '',
    knowledgePoints: [],
    files: [],
  });
  const [agentReferenceDoc, setAgentReferenceDoc] = useState(null);
  const [agentAccidentDetail, setAgentAccidentDetail] = useState(null);
  const [showLibraryFilters, setShowLibraryFilters] = useState(false);
  const [libraryFilters, setLibraryFilters] = useState(initialLibraryFilters);
  const [libraryFilterDraft, setLibraryFilterDraft] = useState(initialLibraryFilters);
  const [showLibraryList, setShowLibraryList] = useState(false);
  const [showLibraryCreate, setShowLibraryCreate] = useState(false);
  const [libraryCreateForm, setLibraryCreateForm] = useState(() => getDefaultLibraryCreateForm(userInfo));
  const [libraryCreateFile, setLibraryCreateFile] = useState(null);
  const [libraryCreateError, setLibraryCreateError] = useState('');
  const [libraryCreateSaving, setLibraryCreateSaving] = useState(false);
  const [professionList, setProfessionList] = useState(defaultProfessions);
  const [professionLoading, setProfessionLoading] = useState(false);
  const [professionError, setProfessionError] = useState('');
  const [professionCatalogRemote, setProfessionCatalogRemote] = useState(false);
  const [selectedSpace, setSelectedSpace] = useState(personalKnowledgeSpaces[0]?.id);
  const [mySpaces, setMySpaces] = useState(personalKnowledgeSpaces);
  const [showSpaceModal, setShowSpaceModal] = useState(false);
  const [spaceModalMode, setSpaceModalMode] = useState('create');
  const [editingSpaceId, setEditingSpaceId] = useState(null);
  const [spaceInputName, setSpaceInputName] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [readingHistory, setReadingHistory] = useState([]);
  const [myTasks, setMyTasks] = useState([]);
  const [privateLoading, setPrivateLoading] = useState(false);
  const privateEntrance = useRef(new Animated.Value(0)).current;
  const privatePulse = useRef(new Animated.Value(0)).current;
  const privateSkeleton = useRef(new Animated.Value(0)).current;

  const refreshProfessionCatalog = async () => {
    if (!isApiConfigured() || !getAuthToken()) {
      setProfessionList(defaultProfessions);
      setProfessionCatalogRemote(false);
      setProfessionError('');
      return defaultProfessions;
    }

    setProfessionLoading(true);
    setProfessionError('');
    try {
      const result = await DepartmentAPI.getProfessions();
      const rawProfessions = Array.isArray(result) ? result : result?.professions || [];
      if (rawProfessions.length) {
        const normalized = normalizeProfessionCatalog(rawProfessions);
        setProfessionList(normalized);
        setProfessionCatalogRemote(!result?.fallback);
        if (result?.fallback) setProfessionError(result.error || '后端专业目录读取失败，已显示本地目录');
        return normalized;
      }

      setProfessionList(defaultProfessions);
      setProfessionCatalogRemote(false);
      setProfessionError(result?.error || '后端专业目录为空，已显示本地目录');
      return defaultProfessions;
    } catch (error) {
      setProfessionList(defaultProfessions);
      setProfessionCatalogRemote(false);
      setProfessionError(error?.message || '专业目录读取失败，已显示本地目录');
      return defaultProfessions;
    } finally {
      setProfessionLoading(false);
    }
  };

  const refreshLibraryStats = async (documents = libraryDocuments) => {
    setLibraryStatsLoading(true);
    setLibraryStatsError('');
    try {
      const stats = await loadLibraryStats(documents);
      setLibraryStats(stats);
      return stats;
    } catch (error) {
      setLibraryStatsError(error?.message || '资料库统计读取失败');
      return null;
    } finally {
      setLibraryStatsLoading(false);
    }
  };

  const refreshLibraryDocuments = async ({
    page = 1,
    append = false,
    filters = libraryFilters,
    search = searchText,
  } = {}) => {
    if (append) {
      setLibraryListLoadingMore(true);
    } else {
      setLibraryListLoading(true);
    }
    setLibraryListError('');

    try {
      const result = await loadLibraryDocumentPage(mineRegulationDocuments, {
        page,
        limit: LIBRARY_PAGE_SIZE,
        search: String(search || '').trim(),
        ...getLibraryFilterRequestParams(filters),
      });

      setLibraryPagination({
        ...(result.pagination || { current: page, pages: 1, total: result.documents?.length || 0 }),
        remote: Boolean(result.remote),
      });

      setLibraryDocuments((current) => {
        if (!append) return result.documents || [];
        const existingIds = new Set(current.map((item) => String(item.id)));
        const nextItems = (result.documents || []).filter((item) => !existingIds.has(String(item.id)));
        return [...current, ...nextItems];
      });

      return result;
    } catch (error) {
      setLibraryListError(error?.message || '资料清单读取失败');
      return null;
    } finally {
      setLibraryListLoading(false);
      setLibraryListLoadingMore(false);
    }
  };

  const normalizeAgentInteraction = (interaction = {}) => ({
    id: interaction.id || `agent-interaction-${Date.now()}`,
    type: interaction.type || 'question',
    title: interaction.title || (interaction.type === 'field_note' ? '现场记录整理' : '智能体问答'),
    question: interaction.question || '',
    status: interaction.status || 'answered',
    answer: interaction.answer || null,
    referencedDocument: interaction.referencedDocument || null,
    referencedDocumentId: interaction.referencedDocumentId || interaction.referencedDocument?.id,
    createdAt: interaction.createdAt || new Date().toISOString(),
  });

  const canUseRemoteAgentHistory = () => isApiConfigured() && Boolean(getAuthToken());

  const loadAgentHistory = async ({ silent = false } = {}) => {
    if (!canUseRemoteAgentHistory()) {
      setAgentHistoryError('');
      return [];
    }

    if (!silent) setAgentHistoryLoading(true);
    try {
      const data = await PrivateKnowledgeAPI.getAgentInteractions({ limit: 30 });
      const interactions = Array.isArray(data?.interactions)
        ? data.interactions.map(normalizeAgentInteraction)
        : [];
      setAgentHistory(interactions);
      setAgentHistoryError('');
      return interactions;
    } catch (error) {
      setAgentHistoryError(error?.message || '智能体历史读取失败');
      return [];
    } finally {
      if (!silent) setAgentHistoryLoading(false);
    }
  };

  const persistAgentInteraction = async (interaction) => {
    const normalized = normalizeAgentInteraction(interaction);
    setAgentHistory((prev) => [
      normalized,
      ...prev.filter((item) => item.id !== normalized.id),
    ].slice(0, 30));

    if (!canUseRemoteAgentHistory()) return normalized;

    try {
      const data = await PrivateKnowledgeAPI.createAgentInteraction(normalized);
      if (Array.isArray(data?.interactions)) {
        setAgentHistory(data.interactions.map(normalizeAgentInteraction));
      }
      setAgentHistoryError('');
    } catch (error) {
      setAgentHistoryError(error?.message || '智能体历史保存失败');
    }
    return normalized;
  };

  const buildLocalAgentAnswer = (question) => {
    const profiles = {
      fire: {
        conclusion: '先确认作业条件与审批材料，再落实现场监护',
        summary: '动火作业应完成风险辨识、审批、气体检测和隔离措施确认，审批通过后方可组织实施。',
        steps: [
          { title: '准备审批材料', detail: '提交作业申请、风险辨识、施工方案和人员资质。' },
          { title: '确认现场条件', detail: '完成可燃物清理、气体检测、停送电和消防器材检查。' },
          { title: '落实监护与验收', detail: '明确监护人、作业时限、复测频次和完工检查。' },
        ],
        risks: ['正式执行前需复核现场条件'],
      },
      gas: {
        conclusion: '立即停止作业、撤出人员，并按程序排查瓦斯来源',
        summary: '瓦斯超限时应先停电撤人、设置警戒并汇报，确认原因和治理措施后再申请恢复作业。',
        steps: [
          { title: '停电撤人并警戒', detail: '停止受影响区域作业，切断电源并撤至安全地点。' },
          { title: '汇报并排查原因', detail: '通知调度与通风岗位，复核传感器和现场检测结果。' },
          { title: '治理复测后恢复', detail: '落实通风治理，连续复测合格并履行恢复审批。' },
        ],
        risks: ['瓦斯浓度和通风条件未复核前，不应恢复作业。'],
      },
      water: {
        conclusion: '先核对设计与现场记录，再逐项完成验收闭环',
        summary: '探放水验收应统一设计参数、钻孔记录和现场实测口径，差异项必须说明原因并复核。',
        steps: [
          { title: '核对设计参数', detail: '确认孔位、方位、倾角、深度和超前距离。' },
          { title: '比对施工记录', detail: '检查原始记录、异常情况、出水变化和封孔质量。' },
          { title: '处理差异并签认', detail: '对偏差补测复核，明确结论、责任人和签字记录。' },
        ],
        risks: ['设计参数与施工记录不一致时，应先复核原因再验收。'],
      },
      fault: {
        conclusion: '先完成资料确认与联合会审，再形成现场执行清单',
        summary: '过断层前应确认适用资料并组织多岗位会审，针对风险制定措施并形成班前执行清单，确保安全可控。',
        steps: [
          { title: '确认适用资料', detail: '收集并确认地质构造、设计、作业规程、灾害预报等资料。' },
          { title: '组织多岗位会审', detail: '由生产、技术、通风、机电、安全等岗位联合会审资料与风险。' },
          { title: '形成班前执行清单', detail: '明确风险、措施、责任人与验收标准，交底并批准执行。' },
        ],
        risks: ['现场构造变化、支护参数和瓦斯水害条件需要班前复核。'],
      },
    };
    const answerKey = question.includes('瓦斯')
      ? 'gas'
      : question.includes('动火')
        ? 'fire'
        : question.includes('探放水')
          ? 'water'
          : 'fault';
    return {
      ...profiles[answerKey],
      sources: libraryDocuments.slice(0, 3),
      confidence: 'local',
    };
  };

  const normalizeAgentSourceForUi = (source = {}, index = 0) => ({
    id: source.documentId || source.id || `agent-source-${index}`,
    title: source.title || source.name || '未命名依据',
    owner: source.owner || source.sourceTitle || source.typeLabel || '资料依据',
    profession: source.profession,
    section: source.section,
    category: source.category || source.typeLabel || '资料',
    version: source.version || source.fileName || source.groupName || '资料依据',
    updatedAt: source.updatedAt,
    status: source.status || '已生效',
    icon: source.icon || 'file-document-outline',
    color: source.color || colors.secondary,
    tags: Array.isArray(source.tags) ? source.tags : [],
    summary: source.summary || source.description || '',
    sourceFile: source.sourceFile,
    sourceType: source.sourceType,
    privateItemId: source.privateItemId,
    readingId: source.readingId,
    documentId: source.documentId,
    passages: Array.isArray(source.passages)
      ? source.passages
        .filter((passage) => passage && passage.text)
        .slice(0, 2)
        .map((passage) => ({
          chunkIndex: passage.chunkIndex,
          text: String(passage.text).trim(),
        }))
      : [],
  });

  const normalizeAgentAnswer = (answer, question) => {
    const fallback = buildLocalAgentAnswer(question);
    const sources = Array.isArray(answer?.sources)
      ? answer.sources.map(normalizeAgentSourceForUi)
      : fallback.sources.map(normalizeAgentSourceForUi);
    return {
      conclusion: answer?.conclusion || fallback.conclusion,
      summary: answer?.summary || fallback.summary,
      steps: Array.isArray(answer?.steps) && answer.steps.length ? answer.steps : fallback.steps,
      risks: Array.isArray(answer?.risks) && answer.risks.length ? answer.risks : fallback.risks,
      sources,
      confidence: answer?.confidence || fallback.confidence,
      intent: answer?.intent || 'qa',
      intentLabel: answer?.intentLabel || '问答',
      checklist: Array.isArray(answer?.checklist) ? answer.checklist : [],
      clauses: Array.isArray(answer?.clauses)
        ? answer.clauses
          .filter((clause) => clause && clause.text)
          .slice(0, 6)
          .map((clause, clauseIndex) => ({
            id: clause.id || `${clause.fileId || 'clause'}-${clause.clauseNo || clauseIndex}`,
            clauseNo: clause.clauseNo || '',
            documentTitle: clause.documentTitle || '未命名资料',
            version: clause.version || '',
            text: String(clause.text).trim(),
          }))
        : [],
      riskLevel: answer?.riskLevel || 'normal',
      highRiskScenarios: Array.isArray(answer?.highRiskScenarios) ? answer.highRiskScenarios : [],
      disclaimer: answer?.disclaimer || null,
      notice: answer?.notice || null,
      queryTerms: Array.isArray(answer?.queryTerms) ? answer.queryTerms : [],
      followupOf: answer?.followupOf || null,
      contextUsed: answer?.contextUsed || null,
      generatedAt: answer?.generatedAt || new Date().toISOString(),
      generator: answer?.generator === 'llm' ? 'llm' : 'template',
    };
  };

  const canUseRemoteAgentQuery = () => isApiConfigured() && Boolean(getAuthToken());

  const buildAgentQueryContext = ({
    followup = false,
    previousQuestion = agentQuestion,
    previousAnswer = agentAnswerResult,
  } = {}) => ({
    referencedDocumentId: agentReferenceDoc?.id,
    isFollowup: Boolean(followup),
    previousQuestion: followup ? previousQuestion : '',
    previousConclusion: followup ? previousAnswer?.conclusion || '' : '',
    previousSummary: followup ? previousAnswer?.summary || '' : '',
    queryTerms: followup && Array.isArray(previousAnswer?.queryTerms) ? previousAnswer.queryTerms : [],
    previousSources: followup && Array.isArray(previousAnswer?.sources)
      ? previousAnswer.sources.slice(0, 6).map((source) => ({
        id: source.id,
        sourceType: source.sourceType,
        documentId: source.documentId,
        privateItemId: source.privateItemId,
        readingId: source.readingId,
        title: source.title,
        owner: source.owner,
        category: source.category,
        summary: source.summary,
        tags: source.tags,
      }))
      : [],
  });

  const openAgentHistory = () => {
    setShowAgentHistory(true);
    loadAgentHistory({ silent: true });
  };

  useEffect(() => {
    let active = true;
    setLibraryStatsLoading(true);
    setLibraryListLoading(true);
    loadLibraryDocumentPage(mineRegulationDocuments, {
      page: 1,
      limit: LIBRARY_PAGE_SIZE,
      ...getLibraryFilterRequestParams(initialLibraryFilters),
    }).then((result) => {
      if (!active) return null;
      const documents = result.documents || [];
      setLibraryDocuments(documents);
      setLibraryPagination({
        ...(result.pagination || { current: 1, pages: 1, total: documents.length }),
        remote: Boolean(result.remote),
      });
      return loadLibraryStats(documents)
        .then((stats) => {
          if (!active) return;
          setLibraryStats(stats);
          setLibraryStatsError('');
        })
        .catch((error) => {
          if (!active) return;
          setLibraryStatsError(error?.message || '资料库统计读取失败');
        })
        .finally(() => {
          if (active) setLibraryStatsLoading(false);
          if (active) setLibraryListLoading(false);
        });
    });
    refreshProfessionCatalog();
    loadLibraryAccess().then((capabilities) => {
      if (active) setLibraryAccess(capabilities);
    });
    loadReadingHistory().then((history) => {
      if (active) setReadingHistory(history);
    });
    loadPartnerState().then((state) => {
      if (!active) return;
      const today = new Date().toISOString().slice(0, 10);
      const openTasks = (state?.tasks || []).filter(
        (t) => t.status !== 'completed' && t.status !== 'cancelled' &&
        (t.deadlineAt || '').slice(0, 10) <= today
      );
      setMyTasks(openTasks);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const query = searchText.trim();
    const resetSearch = {
      loading: false,
      error: '',
      query,
      knowledgePoints: [],
      files: [],
    };

    if (selectedTab !== 'library' || !query) {
      setLibraryRemoteSearch(resetSearch);
      return undefined;
    }

    if (!isApiConfigured() || !getAuthToken()) {
      setLibraryRemoteSearch({
        ...resetSearch,
        error: isApiConfigured() ? '请先登录后再搜索后端资料库' : '后端 API 未配置，当前只搜索本地演示资料',
      });
      return undefined;
    }

    let active = true;
    setLibraryRemoteSearch({
      loading: true,
      error: '',
      query,
      knowledgePoints: [],
      files: [],
    });

    const timer = setTimeout(async () => {
      try {
        const [knowledgePointData, fileData] = await Promise.all([
          KnowledgePointAPI.getKnowledgePoints({
            search: query,
            limit: 8,
            sortBy: 'updatedAt',
            sortOrder: 'desc',
          }),
          FileAPI.getFiles({
            search: query,
            limit: 12,
            sortBy: 'updatedAt',
            sortOrder: 'desc',
          }),
        ]);

        if (!active) return;
        setLibraryRemoteSearch({
          loading: false,
          error: '',
          query,
          knowledgePoints: Array.isArray(knowledgePointData?.knowledgePoints) ? knowledgePointData.knowledgePoints : [],
          files: Array.isArray(fileData?.files) ? fileData.files : [],
        });
      } catch (error) {
        if (!active) return;
        setLibraryRemoteSearch({
          loading: false,
          error: error?.message || '资料库搜索失败',
          query,
          knowledgePoints: [],
          files: [],
        });
      }
    }, 280);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [selectedTab, searchText]);

  useEffect(() => {
    if (selectedTab !== 'library') return undefined;
    const timer = setTimeout(() => {
      refreshLibraryDocuments({ page: 1 });
    }, searchText.trim() ? 320 : 0);
    return () => clearTimeout(timer);
  }, [
    selectedTab,
    searchText,
    libraryFilters.access,
    libraryFilters.category,
    libraryFilters.status,
    libraryFilters.profession,
    libraryFilters.section,
    libraryFilters.fileType,
    libraryFilters.updated,
    libraryFilters.review,
    libraryFilters.sort,
  ]);

  useEffect(() => {
    if (selectedTab !== 'agent' || launchIntent?.type !== 'agent-document') return;
    const document = launchIntent.document;
    setAgentReferenceDoc(document);
    setAgentQuestion(`请结合《${document.title}》说明这份资料的适用条件、关键要求和执行注意事项。`);
    setAgentAnswerResult(null);
    setAgentAnswerError('');
    setAgentStatus('idle');
    onLaunchIntentConsumed?.(launchIntent.id);
  }, [launchIntent, onLaunchIntentConsumed, selectedTab]);

  useEffect(() => {
    if (selectedTab === 'agent') {
      loadAgentHistory({ silent: true });
    }
  }, [selectedTab]);

  useEffect(() => () => {
    agentRecordingRequestRef.current += 1;
    if (agentTimerRef.current) clearTimeout(agentTimerRef.current);
    if (agentProcessingTimerRef.current) clearTimeout(agentProcessingTimerRef.current);
    try {
      audioRecorder.stop().catch(() => {});
    } catch {
      // The recorder may not have been prepared when the screen unmounts.
    }
    setAudioModeAsync({ allowsRecording: false, shouldPlayInBackground: false, allowsBackgroundRecording: false }).catch(() => {});
  }, [audioRecorder]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' && agentRecordingPhase === 'recording') {
        setRecordedInBackground(true);
      }
    });
    return () => subscription.remove();
  }, [agentRecordingPhase]);

  useEffect(() => {
    const recordingSessionActive = ['requesting', 'recording', 'paused', 'processing'].includes(agentRecordingPhase);
    if (selectedTab === 'agent') onPartnerImmersiveChange?.(recordingSessionActive);
    return () => {
      if (recordingSessionActive) onPartnerImmersiveChange?.(false);
    };
  }, [agentRecordingPhase, onPartnerImmersiveChange, selectedTab]);

  // 搜索历史
  const [searchHistory, setSearchHistory] = useState(['动火作业', '瓦斯超限', '探放水']);
  const [showSearchHistory, setShowSearchHistory] = useState(false);

  // 热门搜索
  const hotSearches = ['过断层措施', '停产撤人', '一通三防', '避灾路线', '机电设备'];

  // 数字动画
  const totalFilesAnim = useRef(new Animated.Value(0)).current;
  const weeklyUpdateAnim = useRef(new Animated.Value(0)).current;
  const [totalFilesCount, setTotalFilesCount] = useState(0);
  const [weeklyUpdateCount, setWeeklyUpdateCount] = useState(0);

  const filteredProfessions = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return professionList;
    return professionList.filter((item) => {
      const fields = [
        item.name,
        item.description,
        ...(item.subcategories || []),
        ...(item.tags || []),
      ];
      return fields.some((field) => String(field).toLowerCase().includes(keyword));
    });
  }, [professionList, searchText]);

  const libraryProfessionOptions = useMemo(
    () => buildLibrarySelectOptions('全部专业', [
      ...professionList.map((item) => item.name),
      ...libraryDocuments.map((doc) => doc.profession),
    ]),
    [libraryDocuments, professionList]
  );

  const librarySectionOptions = useMemo(
    () => buildLibrarySelectOptions('全部科室', [
      ...professionList.flatMap((item) => item.subcategories || []),
      ...libraryDocuments.map((doc) => doc.section),
    ]),
    [libraryDocuments, professionList]
  );

  const canManageDocument = (doc) => {
    if (typeof doc?.canManage === 'boolean') return doc.canManage;
    if (doc?.access === 'manage') return true;
    const department = String(userInfo.department || '').replace(/部$/, '');
    return doc.section === userInfo.section || (department && String(doc.owner || '').includes(department));
  };

  const filteredDocuments = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    const categoryMatches = (doc) => {
      if (libraryFilters.category === 'all') return true;
      if (libraryFilters.category === 'regulation') return ['国家规程', '企业标准'].includes(doc.category);
      if (libraryFilters.category === 'template') return ['措施模板', '验收清单'].includes(doc.category);
      return doc.category === '操作流程';
    };

    const matchesUpdated = (doc) => {
      if (libraryFilters.updated === 'all') return true;
      const date = parseLibraryDate(doc.updatedAt);
      if (!date) return false;
      const daysMap = { '30d': 30, '90d': 90, year: 365 };
      const days = daysMap[libraryFilters.updated] || 0;
      if (!days) return true;
      const today = new Date();
      const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      const diffDays = Math.ceil((startOfToday - startOfDate) / 86400000);
      return diffDays >= 0 && diffDays <= days;
    };

    return libraryDocuments
      .filter((doc) => {
        const fields = [
          doc.title,
          doc.owner,
          doc.profession,
          doc.section,
          doc.category,
          ...(doc.tags || []),
        ];
        const matchesKeyword = !keyword || fields.some((field) => String(field).toLowerCase().includes(keyword));
        const manageable = canManageDocument(doc);
        const matchesAccess = libraryFilters.access === 'all'
          || (libraryFilters.access === 'manage' ? manageable : !manageable);
        const effectState = getLibraryEffectState(doc).state;
        const reviewState = getLibraryReviewState(doc).state;
        const matchesStatus = libraryFilters.status === 'all' || effectState === libraryFilters.status;
        const matchesProfession = libraryFilters.profession === 'all' || doc.profession === libraryFilters.profession;
        const matchesSection = libraryFilters.section === 'all' || doc.section === libraryFilters.section;
        const matchesFileType = libraryFilters.fileType === 'all' || getLibraryFileType(doc) === libraryFilters.fileType;
        const matchesReview = libraryFilters.review === 'all' || reviewState === libraryFilters.review;
        return matchesKeyword
          && matchesAccess
          && categoryMatches(doc)
          && matchesStatus
          && matchesProfession
          && matchesSection
          && matchesFileType
          && matchesUpdated(doc)
          && matchesReview;
      })
      .sort((a, b) => {
        if (libraryFilters.sort === 'title') return a.title.localeCompare(b.title, 'zh-CN');
        if (libraryFilters.sort === 'category') return a.category.localeCompare(b.category, 'zh-CN') || a.title.localeCompare(b.title, 'zh-CN');
        if (libraryFilters.sort === 'updated_desc') {
          return (parseLibraryDate(b.updatedAt)?.getTime() || 0) - (parseLibraryDate(a.updatedAt)?.getTime() || 0)
            || a.title.localeCompare(b.title, 'zh-CN');
        }
        if (libraryFilters.sort === 'review_asc') {
          return (parseLibraryDate(a.reviewDate)?.getTime() || Number.MAX_SAFE_INTEGER)
            - (parseLibraryDate(b.reviewDate)?.getTime() || Number.MAX_SAFE_INTEGER)
            || a.title.localeCompare(b.title, 'zh-CN');
        }
        if (libraryFilters.sort === 'version_desc') {
          return String(b.version || '').localeCompare(String(a.version || ''), 'zh-CN', { numeric: true })
            || a.title.localeCompare(b.title, 'zh-CN');
        }
        return a.title.localeCompare(b.title, 'zh-CN');
      });
  }, [libraryDocuments, libraryFilters, searchText, userInfo.department, userInfo.section]);

  const activeLibraryFilterCount = useMemo(
    () => ['access', 'category', 'status', 'profession', 'section', 'fileType', 'updated', 'review']
      .filter((key) => libraryFilters[key] !== 'all').length
      + (libraryFilters.sort !== 'title' ? 1 : 0),
    [libraryFilters]
  );

  const manageableLibraryCount = useMemo(
    () => libraryDocuments.filter((doc) => canManageDocument(doc)).length,
    [libraryDocuments, userInfo.department, userInfo.section]
  );
  const professionManageHints = useMemo(() => {
    const hints = new Map();
    const documentHints = new Map();

    libraryDocuments.forEach((doc) => {
      if (!canManageDocument(doc)) return;
      const professionName = String(doc.profession || '').trim();
      if (!professionName) return;
      const current = documentHints.get(professionName) || { count: 0, sections: new Set() };
      current.count += 1;
      if (doc.section) current.sections.add(doc.section);
      documentHints.set(professionName, current);
    });

    professionList.forEach((profession) => {
      const professionName = String(profession?.name || '').trim();
      if (!professionName) return;

      const sectionObjects = Array.isArray(profession?.sections) ? profession.sections : [];
      const sectionNames = new Set();
      (profession?.subcategories || []).forEach((section) => {
        const sectionName = String(section || '').trim();
        if (sectionName) sectionNames.add(sectionName);
      });
      sectionObjects.forEach((section) => {
        const sectionName = String(section?.name || '').trim();
        if (sectionName) sectionNames.add(sectionName);
      });

      const manageableSections = new Set();
      sectionNames.forEach((sectionName) => {
        const sectionMeta = sectionObjects.find((section) => String(section?.name || '').trim() === sectionName);
        const manageable = sectionMeta?.canManage === true
          || Boolean(checkFilePermission?.(professionName, sectionName, 'manageSection'));
        if (manageable) manageableSections.add(sectionName);
      });

      if (manageableSections.size) {
        hints.set(professionName, { count: manageableSections.size, sections: manageableSections });
      }
    });

    documentHints.forEach((documentHint, professionName) => {
      if (!hints.has(professionName)) hints.set(professionName, documentHint);
    });

    return hints;
  }, [checkFilePermission, libraryDocuments, professionList, userInfo.department, userInfo.section]);

  const canCreateLibraryDocument = libraryAccess?.canCreate !== false;
  const libraryHasSearchOrFilter = Boolean(searchText.trim()) || activeLibraryFilterCount > 0;
  const shouldShowLibraryResults = showLibraryList || libraryHasSearchOrFilter;
  const shouldRenderLibraryResults = shouldShowLibraryResults;
  const libraryResultTitle = searchText.trim()
    ? '搜索结果'
    : activeLibraryFilterCount > 0
      ? '筛选结果'
      : '全部资料';
  const libraryRemoteSearchTotal = libraryRemoteSearch.knowledgePoints.length + libraryRemoteSearch.files.length;
  const libraryListTotal = Number(libraryPagination.total ?? filteredDocuments.length);
  const libraryHasNextPage = Number(libraryPagination.current || 1) < Number(libraryPagination.pages || 1);
  const visibleLibraryCount = libraryDocuments.length;
  const librarySummary = libraryStats?.summary || {};
  const libraryStatsCards = [
    {
      key: 'total',
      label: '资料总数',
      value: formatLibraryNumber(librarySummary.totalDocuments ?? libraryDocuments.length),
      meta: `${formatLibraryNumber(librarySummary.updatedLast30Days || 0)} 份近 30 日更新`,
      icon: 'file-document-multiple-outline',
      color: colors.primary,
      soft: colors.primarySoft,
    },
    {
      key: 'manage',
      label: '可维护',
      value: formatLibraryNumber(librarySummary.manageableDocuments ?? manageableLibraryCount),
      meta: `${formatLibraryNumber(librarySummary.totalVersions || 0)} 个版本记录`,
      icon: 'shield-edit-outline',
      color: colors.secondary,
      soft: colors.successSoft,
    },
    {
      key: 'download',
      label: '下载次数',
      value: formatLibraryNumber(librarySummary.totalDownloads || 0),
      meta: `${formatLibraryNumber(librarySummary.totalViews || 0)} 次阅览`,
      icon: 'tray-arrow-down',
      color: colors.primary,
      soft: colors.primarySoft,
    },
    {
      key: 'review',
      label: '复审提醒',
      value: formatLibraryNumber((librarySummary.reviewOverdue || 0) + (librarySummary.reviewDueSoon || 0)),
      meta: `${formatLibraryNumber(librarySummary.reviewOverdue || 0)} 已逾期 / ${formatLibraryNumber(librarySummary.reviewDueSoon || 0)} 将到期`,
      icon: 'calendar-alert-outline',
      color: colors.warning,
      soft: colors.warningSoft,
    },
  ];
  const recentLibraryActivities = libraryStats?.recentActivities || [];

  const selectedKnowledgeSpace = useMemo(
    () => personalKnowledgeSpaces.find((space) => space.id === selectedSpace) || personalKnowledgeSpaces[0],
    [selectedSpace]
  );

  useEffect(() => {
    const totalListener = totalFilesAnim.addListener(({ value }) => {
      setTotalFilesCount(Math.round(value));
    });
    const weeklyListener = weeklyUpdateAnim.addListener(({ value }) => {
      setWeeklyUpdateCount(Math.round(value));
    });

    Animated.timing(totalFilesAnim, {
      toValue: 248,
      duration: 1500,
      useNativeDriver: false,
    }).start();

    Animated.timing(weeklyUpdateAnim, {
      toValue: 12,
      duration: 1500,
      useNativeDriver: false,
    }).start();

    return () => {
      totalFilesAnim.removeListener(totalListener);
      weeklyUpdateAnim.removeListener(weeklyListener);
    };
  }, [totalFilesAnim, weeklyUpdateAnim]);

  useEffect(() => {
    if (selectedTab !== 'private') return undefined;

    setPrivateLoading(true);
    privateEntrance.setValue(0);
    privatePulse.setValue(0);
    privateSkeleton.setValue(0);

    const skeletonLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(privateSkeleton, {
          toValue: 1,
          duration: 760,
          useNativeDriver: true,
        }),
        Animated.timing(privateSkeleton, {
          toValue: 0,
          duration: 760,
          useNativeDriver: true,
        }),
      ])
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(privatePulse, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: true,
        }),
        Animated.timing(privatePulse, {
          toValue: 0,
          duration: 1400,
          useNativeDriver: true,
        }),
      ])
    );

    skeletonLoop.start();
    pulseLoop.start();

    const loadingTimer = setTimeout(() => {
      setPrivateLoading(false);
      Animated.spring(privateEntrance, {
        toValue: 1,
        friction: 8,
        tension: 74,
        useNativeDriver: true,
      }).start();
    }, 520);

    return () => {
      clearTimeout(loadingTimer);
      skeletonLoop.stop();
      pulseLoop.stop();
      privateEntrance.stopAnimation();
      privatePulse.stopAnimation();
      privateSkeleton.stopAnimation();
    };
  }, [selectedTab, privateEntrance, privatePulse, privateSkeleton]);
  
  // 获取欢迎语
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 6) return '夜深了';
    if (hour < 9) return '早上好';
    if (hour < 12) return '上午好';
    if (hour < 14) return '中午好';
    if (hour < 18) return '下午好';
    if (hour < 22) return '晚上好';
    return '夜深了';
  };
  
  // 添加到搜索历史
  const addToSearchHistory = (term) => {
    if (!term.trim()) return;
    setSearchHistory(prev => {
      const filtered = prev.filter(item => item !== term);
      return [term, ...filtered].slice(0, 5);
    });
  };
  
  // 处理搜索
  const handleSearch = (text) => {
    setSearchText(text);
    if (text.trim() && !searchHistory.includes(text)) {
      addToSearchHistory(text.trim());
    }
    setShowSearchHistory(false);
  };

  const handleOpenDocument = async (doc) => {
    const cleanDoc = stripLibraryDocumentRuntimeState(doc);
    setSelectedDoc(cleanDoc ? { ...cleanDoc, detailLoading: true } : null);
    if (doc) {
      addReadingRecord(cleanDoc, readingHistory).then((next) => {
        setReadingHistory(next);
        saveReadingHistory(next);
      });
      const detail = await loadLibraryDocumentDetail(cleanDoc);
      if (detail && String(detail.id) === String(doc.id)) {
        setSelectedDoc({ ...detail, detailLoading: false });
        if (!detail.detailLoadError) {
          const persistableDetail = stripLibraryDocumentRuntimeState(detail);
          setLibraryDocuments((current) => current.map((item) => item.id === persistableDetail.id ? { ...item, ...persistableDetail } : item));
        }
      }
    }
  };

  const findLibraryDocumentForAgentSource = (source = {}) => {
    const sourceDocumentId = source.documentId
      || (source.sourceType === 'library_document' ? source.id : null)
      || (source.sourceType === 'reading_history' ? source.readingId : null);
    if (sourceDocumentId) {
      const matched = libraryDocuments.find((doc) => String(doc.id) === String(sourceDocumentId));
      if (matched) return matched;
    }
    if (source.title) {
      return libraryDocuments.find((doc) => doc.title === source.title || doc.name === source.title);
    }
    return null;
  };

  const handleOpenAgentSource = (source = {}) => {
    const sourceType = String(source.sourceType || '');
    if (sourceType === 'private_knowledge' || source.privateItemId) {
      setSelectedDoc(null);
      onTabChange?.('private', {
        type: 'private-knowledge-source',
        source,
        privateItemId: source.privateItemId || source.id,
        documentId: source.documentId,
        title: source.title,
      });
      return;
    }

    const sourceDocumentId = source.documentId
      || (sourceType === 'library_document' ? source.id : null)
      || (sourceType === 'reading_history' ? source.readingId : null);
    const matchedDocument = findLibraryDocumentForAgentSource(source);
    handleOpenDocument(matchedDocument || {
      ...source,
      id: sourceDocumentId || source.id,
      documentId: sourceDocumentId || source.documentId,
    });
  };

  const handleCreateSpace = () => {
    setSpaceModalMode('create');
    setEditingSpaceId(null);
    setSpaceInputName('');
    setShowSpaceModal(true);
  };

  const handleEditSpace = (spaceId) => {
    const space = mySpaces.find((s) => s.id === spaceId);
    if (!space) return;
    setSpaceModalMode('edit');
    setEditingSpaceId(spaceId);
    setSpaceInputName(space.name);
    setShowSpaceModal(true);
  };

  const handleDeleteSpace = (spaceId) => {
    Alert.alert('删除体系', '确定要删除这个知识体系吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          const next = mySpaces.filter((s) => s.id !== spaceId);
          setMySpaces(next);
          if (selectedSpace === spaceId) {
            setSelectedSpace(next[0]?.id || null);
          }
        },
      },
    ]);
  };

  const handleSaveSpace = () => {
    const name = spaceInputName.trim();
    if (!name) {
      Alert.alert('提示', '体系名称不能为空');
      return;
    }
    if (spaceModalMode === 'create') {
      const newSpace = { id: `space-${Date.now()}`, name, count: 0 };
      setMySpaces((prev) => [...prev, newSpace]);
      setSelectedSpace(newSpace.id);
    } else {
      setMySpaces((prev) =>
        prev.map((s) => (s.id === editingSpaceId ? { ...s, name } : s))
      );
    }
    setShowSpaceModal(false);
  };

  const handleImportFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'text/csv', 'text/markdown', 'text/plain'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const names = result.assets.map((f) => f.name).join('、');
      setMySpaces((prev) => prev.map((space) =>
        space.id === selectedSpace ? { ...space, count: space.count + result.assets.length } : space
      ));
      Alert.alert('导入成功', `已将 ${result.assets.length} 个文件加入「${mySpaces.find((s) => s.id === selectedSpace)?.name || '当前体系'}」\n${names}`);
    } catch (err) {
      Alert.alert('导入失败', err.message);
    }
  };

  const openLibraryCreateModal = () => {
    if (!canCreateLibraryDocument) {
      const message = '当前账号没有上传资料权限，请联系管理员调整角色或资料库权限。';
      if (Platform.OS === 'web') {
        window.alert(message);
      } else {
        Alert.alert('无上传权限', message);
      }
      return;
    }

    setLibraryCreateForm(getDefaultLibraryCreateForm(userInfo));
    setLibraryCreateFile(null);
    setLibraryCreateError('');
    setLibraryCreateSaving(false);
    setShowLibraryCreate(true);
  };

  useEffect(() => {
    if (selectedTab !== 'library' || launchIntent?.type !== 'library-upload') return;
    openLibraryCreateModal();
    onLaunchIntentConsumed?.(launchIntent.id);
  }, [launchIntent, onLaunchIntentConsumed, selectedTab]);

  const updateLibraryCreateField = (key, value) => {
    setLibraryCreateForm((current) => ({ ...current, [key]: value }));
    if (libraryCreateError) setLibraryCreateError('');
  };

  const pickLibraryCreateFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'image/*', 'text/csv', 'text/markdown', 'text/plain'],
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset) return;

      let uri = asset.uri;
      let transient = false;
      if (Platform.OS === 'web' && asset.file) {
        if ((asset.size || 0) <= 2 * 1024 * 1024) {
          uri = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('无法读取所选文件'));
            reader.readAsDataURL(asset.file);
          });
        } else {
          transient = true;
        }
      }

      setLibraryCreateFile({
        name: asset.name,
        uri,
        mimeType: asset.mimeType,
        size: asset.size,
        transient,
        file: asset.file || null,
      });
      setLibraryCreateError('');
    } catch (error) {
      setLibraryCreateError(error?.message || '文件选择失败，请重新选择。');
    }
  };

  const handleCreateLibraryDocument = async () => {
    if (!libraryCreateForm.title.trim() || !libraryCreateForm.version.trim() || !libraryCreateFile) {
      setLibraryCreateError('请填写资料名称、版本号，并选择源文件。');
      return;
    }

    setLibraryCreateSaving(true);
    setLibraryCreateError('');
    try {
      const createdDocument = await createLibraryDocument(libraryCreateForm, libraryCreateFile);
      const nextDocuments = [
        createdDocument,
        ...libraryDocuments.filter((item) => String(item.id) !== String(createdDocument.id)),
      ];
      setLibraryDocuments(nextDocuments);
      const saved = await saveLibraryDocuments(nextDocuments);
      if (!saved) {
        setLibraryDocuments(libraryDocuments);
        throw new Error('本地存储空间不足，未能保存资料。');
      }
      setSearchText('');
      setLibraryFilters(initialLibraryFilters);
      await refreshLibraryDocuments({ page: 1, search: '', filters: initialLibraryFilters });
      await refreshLibraryStats(nextDocuments);
      setSelectedDoc(createdDocument);
      setShowLibraryCreate(false);
    } catch (error) {
      setLibraryCreateError(error?.message || '资料创建失败，请稍后重试。');
    } finally {
      setLibraryCreateSaving(false);
    }
  };

  const handleLibraryDocumentPromoted = async (document) => {
    const promotedDocument = stripLibraryDocumentRuntimeState(document);
    if (!promotedDocument?.id || promotedDocument.detailLoadError) {
      await refreshLibraryDocuments({ page: 1 });
      return;
    }

    const nextDocuments = [
      promotedDocument,
      ...libraryDocuments.filter((item) => String(item.id) !== String(promotedDocument.id)),
    ];
    setLibraryDocuments(nextDocuments);
    await saveLibraryDocuments(nextDocuments);
    await refreshLibraryStats(nextDocuments);
  };

  const handleAction = (title, message) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const runAgentQuery = async (question, options = {}) => {
    const normalizedQuestion = question.trim();
    if (!normalizedQuestion) {
      setAgentStatus('error');
      return;
    }

    if (agentTimerRef.current) clearTimeout(agentTimerRef.current);
    setAgentStatus('loading');
    setAgentAnswerError('');
    setShowAllAgentSources(false);

    let nextAnswer = null;
    let answerStatus = 'answered';
    const queryContext = buildAgentQueryContext({
      followup: options.followup,
      previousQuestion: options.previousQuestion,
      previousAnswer: options.previousAnswer,
    });
    try {
      if (canUseRemoteAgentQuery()) {
        const data = await AgentAPI.query({
          question: normalizedQuestion,
          referencedDocumentId: agentReferenceDoc?.id,
          context: queryContext,
        });
        nextAnswer = normalizeAgentAnswer(data?.answer, normalizedQuestion);
      } else {
        nextAnswer = normalizeAgentAnswer(buildLocalAgentAnswer(normalizedQuestion), normalizedQuestion);
      }
    } catch (error) {
      console.warn('智能体后端检索失败，使用本地答案。', error);
      nextAnswer = normalizeAgentAnswer(buildLocalAgentAnswer(normalizedQuestion), normalizedQuestion);
      setAgentAnswerError(error?.message || '后端检索失败，已使用本地答案');
      answerStatus = 'fallback';
    }

    setAgentAnswerResult(nextAnswer);
    agentTimerRef.current = setTimeout(() => {
      setAgentStatus('answer');
      persistAgentInteraction({
        id: `agent-question-${Date.now()}`,
        type: 'question',
        title: options.followup
          ? '智能体追问'
          : agentReferenceDoc ? `引用《${agentReferenceDoc.title}》的问答` : '智能体问答',
        question: normalizedQuestion,
        status: answerStatus,
        referencedDocument: agentReferenceDoc ? stripLibraryDocumentRuntimeState(agentReferenceDoc) : null,
        context: queryContext,
        answer: {
          ...nextAnswer,
          sourceCount: nextAnswer.sources.length,
        },
        createdAt: new Date().toISOString(),
      });
      agentTimerRef.current = null;
    }, 620);
  };

  const handleAgentAsk = () => runAgentQuery(agentQuestion);

  const handleAgentFollowup = () => {
    const nextQuestion = agentFollowup.trim();
    if (!nextQuestion) return;
    const previousQuestion = agentQuestion;
    const previousAnswer = agentAnswerResult;
    setAgentQuestion(nextQuestion);
    setAgentFollowup('');
    runAgentQuery(nextQuestion, { followup: true, previousQuestion, previousAnswer });
  };

  const handleAgentSuggestion = (question) => {
    setAgentQuestion(question);
    setAgentAnswerResult(null);
    setAgentAnswerError('');
    setAgentStatus('idle');
  };

  const resetAgentRecording = () => {
    if (agentProcessingTimerRef.current) {
      clearTimeout(agentProcessingTimerRef.current);
      agentProcessingTimerRef.current = null;
    }
    setAgentRecordingPhase('idle');
    setAgentRecordingResult(null);
    setRecordedDurationMillis(0);
    setRecordingPermissionError('');
    setRecordedInBackground(false);
  };

  const startAgentRecording = async (kind) => {
    if (!['idle', 'review'].includes(agentRecordingPhase)) return;
    const requestId = agentRecordingRequestRef.current + 1;
    agentRecordingRequestRef.current = requestId;
    setRecordingPermissionError('');
    setAgentRecordingKind(kind);
    setAgentRecordingResult(null);
    setRecordedDurationMillis(0);
    setRecordedInBackground(false);
    setAgentRecordingPhase('requesting');
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (requestId !== agentRecordingRequestRef.current) return;
      if (!permission.granted) {
        setRecordingPermissionError('需要麦克风权限才能开始录音。请在系统设置中允许访问后重试。');
        setAgentRecordingPhase('idle');
        return;
      }
      const backgroundRecording = kind === 'field_note' && Platform.OS !== 'web';
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
        shouldPlayInBackground: backgroundRecording,
        allowsBackgroundRecording: backgroundRecording,
        interruptionMode: 'doNotMix',
      });
      if (requestId !== agentRecordingRequestRef.current) {
        await setAudioModeAsync({ allowsRecording: false, shouldPlayInBackground: false, allowsBackgroundRecording: false });
        return;
      }
      await audioRecorder.prepareToRecordAsync();
      if (requestId !== agentRecordingRequestRef.current) {
        await setAudioModeAsync({ allowsRecording: false, shouldPlayInBackground: false, allowsBackgroundRecording: false });
        return;
      }
      audioRecorder.record();
      setAgentRecordingPhase('recording');
    } catch (error) {
      console.warn('智能体录音启动失败。', error);
      setRecordingPermissionError('暂时无法启动录音，请检查麦克风是否被其他应用占用。');
      setAgentRecordingPhase('idle');
    }
  };

  const pauseAgentRecording = () => {
    if (agentRecordingPhase !== 'recording') return;
    audioRecorder.pause();
    setAgentRecordingPhase('paused');
  };

  const resumeAgentRecording = () => {
    if (agentRecordingPhase !== 'paused') return;
    audioRecorder.record();
    setAgentRecordingPhase('recording');
  };

  const stopAgentRecording = async () => {
    if (!['recording', 'paused'].includes(agentRecordingPhase)) return;
    const durationMillis = Math.max(audioRecorderState.durationMillis || 0, 1000);
    setRecordedDurationMillis(durationMillis);
    setAgentRecordingPhase('processing');
    try {
      await audioRecorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        shouldPlayInBackground: false,
        allowsBackgroundRecording: false,
      });
      const result = createAgentRecordingResult({
        durationMillis,
        kind: agentRecordingKind,
        uri: audioRecorder.uri,
      });
      agentProcessingTimerRef.current = setTimeout(() => {
        setAgentRecordingResult(result);
        if (agentRecordingKind === 'question') {
          setAgentQuestion(result.transcript);
          setAgentRecordingPhase('idle');
          runAgentQuery(result.transcript);
        } else {
          setAgentRecordingPhase('review');
        }
        agentProcessingTimerRef.current = null;
      }, 900);
    } catch (error) {
      console.warn('智能体录音结束失败。', error);
      setRecordingPermissionError('录音已停止，但整理结果时出现问题，请重新录制。');
      setAgentRecordingPhase('idle');
    }
  };

  const cancelAgentRecording = async () => {
    agentRecordingRequestRef.current += 1;
    try {
      if (['recording', 'paused'].includes(agentRecordingPhase)) await audioRecorder.stop();
      await setAudioModeAsync({ allowsRecording: false, shouldPlayInBackground: false, allowsBackgroundRecording: false });
    } catch (error) {
      console.warn('取消录音时音频会话未完全释放。', error);
    }
    resetAgentRecording();
  };

  const completeRecordingAction = (title, message) => {
    if (title === '已保存' && agentRecordingResult) {
      persistAgentInteraction({
        id: agentRecordingResult.id || `agent-recording-${Date.now()}`,
        type: agentRecordingResult.kind || 'field_note',
        title: agentRecordingResult.title || '现场记录整理',
        question: agentRecordingResult.transcript || '',
        status: 'saved',
        answer: {
          summary: agentRecordingResult.summary,
          facts: agentRecordingResult.facts,
          risks: agentRecordingResult.risks,
          actions: agentRecordingResult.actions,
          references: agentRecordingResult.references,
          durationMillis: agentRecordingResult.durationMillis || recordedDurationMillis,
        },
        createdAt: agentRecordingResult.createdAt || new Date().toISOString(),
      });
    }
    handleAction(title, message);
  };

  const todayTasks = [
    {
      id: 'task-study',
      icon: 'book-open-variant-outline',
      label: '必读',
      title: '过构造措施学习清单',
      meta: '安全监察部 · 5 条重点',
      action: '查看',
      color: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    {
      id: 'task-learn',
      icon: 'book-check-outline',
      label: '必学',
      title: '岗位必学条款清单',
      meta: '培训考试室 · 5 条未读',
      action: '学习',
      color: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    {
      id: 'task-confirm',
      icon: 'shield-alert-outline',
      label: '确认',
      title: '瓦斯异常处置案例',
      meta: '通风防突部 · 3 篇新增',
      action: '查看',
      color: colors.error,
      backgroundColor: colors.errorSoft,
    },
  ];

  const recentAccessItems = libraryDocuments.slice(0, 3);
  const homeAgentPrompts = agentPrompts.slice(0, 2);
  const greeting = getGreeting();
  const greetingIllustration = greetingIllustrations[greeting];

  const agentEvidenceItems = libraryDocuments.slice(0, 3);
  const privateEntranceStyle = {
    opacity: privateEntrance,
    transform: [
      {
        translateY: privateEntrance.interpolate({
          inputRange: [0, 1],
          outputRange: [26, 0],
        }),
      },
      {
        scale: privateEntrance.interpolate({
          inputRange: [0, 1],
          outputRange: [0.985, 1],
        }),
      },
    ],
  };
  const privateSecondaryEntranceStyle = {
    opacity: privateEntrance,
    transform: [
      {
        translateY: privateEntrance.interpolate({
          inputRange: [0, 1],
          outputRange: [42, 0],
        }),
      },
    ],
  };
  const privatePulseStyle = {
    opacity: privatePulse.interpolate({
      inputRange: [0, 1],
      outputRange: [0.54, 1],
    }),
    transform: [
      {
        scale: privatePulse.interpolate({
          inputRange: [0, 1],
          outputRange: [0.92, 1.08],
        }),
      },
    ],
  };
  const privateSkeletonStyle = {
    opacity: privateSkeleton.interpolate({
      inputRange: [0, 1],
      outputRange: [0.38, 0.82],
    }),
  };
  const privateMetricItems = [
    { label: '个人文件', value: '37', detail: '本周新增 4 份' },
    { label: '摘录条款', value: '92', detail: '常用 18 条' },
    { label: '复习队列', value: '12', detail: '最晚 21:30' },
  ];
  const privateSignalItems = [
    { label: '权限边界', value: `${userInfo.department} / ${userInfo.section}`, icon: 'shield-key-outline' },
    { label: '同步状态', value: '资料库已校准', icon: 'cloud-check-outline' },
    { label: '引用偏好', value: '优先本科室来源', icon: 'source-branch' },
  ];
  const privateQuickActions = [
    {
      id: 'system',
      icon: 'folder-plus-outline',
      title: '新建体系',
      text: '按专题、岗位或作业场景整理资料',
      tone: colors.secondary,
      soft: colors.secondarySoft,
    },
    {
      id: 'import',
      icon: 'file-import-outline',
      title: '导入资料',
      text: '接入 PDF、Word、Excel 与扫描件',
      tone: colors.warning,
      soft: colors.warningSoft,
    },
  ];
  const privateActivityRows = [
    { title: '过构造措施模板已加入常用区', meta: '生产技术部 · 17分钟前', icon: 'pin-outline' },
    { title: '瓦斯异常案例被标记为班前学习', meta: '通风防突部 · 2小时前', icon: 'school-outline' },
    { title: '探放水验收清单等待复核', meta: '地测防治水部 · 昨天', icon: 'clipboard-alert-outline' },
  ];
  const privateResumeDocument = getLatestReading(readingHistory) || {
    id: 'private-resume',
    title: '过断层现场确认清单',
    owner: `${userInfo.name || '用户'}创建`,
    category: '个人清单',
    version: '第 3/12 页',
    updatedAt: '02/28 15:42',
    status: '阅读中',
    icon: 'file-document-outline',
    color: colors.secondary,
    tags: ['过断层', '现场确认'],
    summary: '整理过断层前的风险确认、支护参数、瓦斯检查、排水准备和现场签字项。',
  };
  const privateRecentDocuments = getRecentReadings(readingHistory, 10);

  const renderSearch = (placeholder = '搜索规程、标准、科室或文件', onHero = false) => (
    <View style={[styles.searchContainer, onHero && styles.heroSearch]}>
      <MaterialCommunityIcons name="magnify" size={22} color={onHero ? colors.primary : colors.subtext} />
      <TextInput
        style={[styles.searchInput, onHero && styles.heroSearchInput]}
        placeholder={placeholder}
        placeholderTextColor={colors.subtext}
        value={searchText}
        onChangeText={setSearchText}
        onFocus={() => setShowSearchHistory(true)}
        clearButtonMode="while-editing"
        onSubmitEditing={() => handleSearch(searchText)}
      />
      {searchText ? (
        <TouchableOpacity onPress={() => { setSearchText(''); setShowSearchHistory(false); }} activeOpacity={0.7}>
          <MaterialCommunityIcons name="close-circle" size={20} color={colors.subtext} />
        </TouchableOpacity>
      ) : null}
    </View>
  );

  const renderPermissionBadge = (doc) => {
    const managed = canManageDocument(doc);
    return (
      <View style={[styles.permissionBadge, managed ? styles.manageBadge : styles.readBadge]}>
        <MaterialCommunityIcons
          name={managed ? 'shield-edit-outline' : 'eye-outline'}
          size={14}
          color={managed ? colors.secondary : colors.primary}
        />
        <Text style={[styles.permissionText, { color: managed ? colors.secondary : colors.primary }]}>
          {managed ? '可管理' : '可阅览'}
        </Text>
      </View>
    );
  };

  const renderDocumentRow = (doc, index) => {
    const managed = canManageDocument(doc);
    const reviewVisual = getLibraryReviewVisual(doc);
    const fileTypeLabel = getLibraryOptionLabel(libraryFileTypeOptions, getLibraryFileType(doc));
    return (
      <TouchableOpacity
        key={doc.id}
        style={[styles.documentRow, isWide && styles.documentRowWide, index !== filteredDocuments.length - 1 && styles.rowDivider]}
        activeOpacity={0.78}
        accessibilityRole="button"
        accessibilityLabel={`打开资料：${doc.title}，${doc.version}，${managed ? '可管理' : '可阅览'}，${reviewVisual.label}`}
        onPress={() => handleOpenDocument(doc)}
      >
        <View style={[styles.docIcon, { backgroundColor: doc.color + '16' }]}>
          <MaterialCommunityIcons name={doc.icon} size={24} color={doc.color} />
        </View>
        <View style={styles.docBody}>
          <View style={styles.docTitleLine}>
            <Text style={styles.docTitle} numberOfLines={2}>{doc.title}</Text>
            <Text style={styles.versionText}>{doc.version}</Text>
          </View>
          <View style={styles.docPathRow}>
            <MaterialCommunityIcons name="source-branch" size={14} color={colors.subtext} />
            <Text style={styles.docPathText} numberOfLines={1}>{doc.profession} / {doc.section}</Text>
          </View>
          <View style={styles.docSignalRow}>
            <View style={[styles.docSignalBadge, { backgroundColor: reviewVisual.background }]}>
              <MaterialCommunityIcons name={reviewVisual.icon} size={13} color={reviewVisual.color} />
              <Text style={[styles.docSignalText, { color: reviewVisual.color }]}>{reviewVisual.label}</Text>
            </View>
            <Text style={styles.docSignalMeta} numberOfLines={1}>{fileTypeLabel} · 更新 {formatLibraryDate(doc.updatedAt)}</Text>
          </View>
          <View style={styles.docCompactMeta}>
            <Text style={styles.docOwner} numberOfLines={1}>{doc.category} · {doc.owner}</Text>
            {renderPermissionBadge(doc)}
          </View>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={22} color={colors.subtext} />
      </TouchableOpacity>
    );
  };

  const handleOpenLibrarySearchReference = (reference) => {
    if (!reference?.groupId) {
      Alert.alert('暂不能打开', '这个文件还没有关联到资料文件夹，暂时无法从资料库详情中定位。');
      return;
    }

    if (!onOpenKnowledgeReference) {
      Alert.alert('暂不能打开', '资料库详情入口还没有准备好，请稍后再试。');
      return;
    }

    onOpenKnowledgeReference(reference);
  };

  const renderGlobalSearchResult = (item, kind) => {
    const isFolder = kind === 'folder';
    const reference = isFolder
      ? normalizeKnowledgeSearchReference(item)
      : normalizeFileSearchReference(item);
    const metaParts = [
      isFolder ? '资料文件夹' : reference.groupName,
      reference.profession,
      reference.section,
      !isFolder && item?.size ? formatFileSize(item.size) : reference.category,
    ].filter(Boolean);
    const title = isFolder ? reference.groupName : reference.fileName;
    const iconName = isFolder ? 'folder-outline' : 'file-document-outline';
    const iconColor = isFolder ? colors.primary : colors.secondary;

    return (
      <TouchableOpacity
        key={`library-global-${kind}-${reference.remoteFavoriteId || title}`}
        style={styles.libraryGlobalResultRow}
        activeOpacity={0.78}
        accessibilityRole="button"
        accessibilityLabel={`打开${isFolder ? '资料文件夹' : '资料文件'}：${title}`}
        onPress={() => handleOpenLibrarySearchReference(reference)}
      >
        <View style={[styles.libraryGlobalResultIcon, { backgroundColor: `${iconColor}14` }]}>
          <MaterialCommunityIcons name={iconName} size={22} color={iconColor} />
        </View>
        <View style={styles.libraryGlobalResultBody}>
          <Text style={styles.libraryGlobalResultTitle} numberOfLines={2}>{title}</Text>
          <Text style={styles.libraryGlobalResultMeta} numberOfLines={1}>{metaParts.join(' / ')}</Text>
          {reference.summary ? (
            <Text style={styles.libraryGlobalResultSnippet} numberOfLines={2}>{reference.summary}</Text>
          ) : null}
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
    );
  };

  const renderGlobalSearchResults = () => {
    const keyword = searchText.trim();
    if (!keyword) return null;

    return (
      <View style={styles.libraryGlobalSearchBlock}>
        <View style={styles.libraryGlobalSearchHeader}>
          <View>
            <Text style={styles.libraryGlobalSearchTitle}>资料库全局结果</Text>
            <Text style={styles.libraryGlobalSearchMeta}>
              {libraryRemoteSearch.loading
                ? `正在搜索“${keyword}”`
                : `${libraryRemoteSearchTotal} 条后端结果`}
            </Text>
          </View>
          {libraryRemoteSearch.loading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <MaterialCommunityIcons name="database-search-outline" size={20} color={colors.primary} />
          )}
        </View>

        {libraryRemoteSearch.error ? (
          <View style={styles.libraryGlobalMessage}>
            <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.danger || colors.error || colors.textSecondary} />
            <Text style={styles.libraryGlobalMessageText}>{libraryRemoteSearch.error}</Text>
          </View>
        ) : null}

        {!libraryRemoteSearch.loading && !libraryRemoteSearch.error && libraryRemoteSearchTotal === 0 ? (
          <View style={styles.libraryGlobalMessage}>
            <MaterialCommunityIcons name="file-search-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.libraryGlobalMessageText}>后端资料库暂未找到匹配的文件夹或文件。</Text>
          </View>
        ) : null}

        {libraryRemoteSearch.knowledgePoints.length > 0 ? (
          <View style={styles.libraryGlobalGroup}>
            <Text style={styles.libraryGlobalSectionLabel}>文件夹</Text>
            {libraryRemoteSearch.knowledgePoints.map((point) => renderGlobalSearchResult(point, 'folder'))}
          </View>
        ) : null}

        {libraryRemoteSearch.files.length > 0 ? (
          <View style={styles.libraryGlobalGroup}>
            <Text style={styles.libraryGlobalSectionLabel}>文件</Text>
            {libraryRemoteSearch.files.map((file) => renderGlobalSearchResult(file, 'file'))}
          </View>
        ) : null}
      </View>
    );
  };

  const libraryFilterOptionSets = {
    access: libraryAccessOptions,
    category: libraryCategoryOptions,
    status: libraryStatusOptions,
    profession: libraryProfessionOptions,
    section: librarySectionOptions,
    fileType: libraryFileTypeOptions,
    updated: libraryUpdatedOptions,
    review: libraryReviewOptions,
    sort: librarySortOptions,
  };

  const libraryFilterChips = Object.entries(libraryFilters)
    .map(([key, value]) => {
      const isDefault = key === 'sort' ? value === 'title' : value === 'all';
      if (isDefault) return null;
      return {
        key,
        label: getLibraryOptionLabel(libraryFilterOptionSets[key] || [], value),
      };
    })
    .filter(Boolean);

  const clearLibraryFilter = (key) => {
    setLibraryFilters((current) => ({
      ...current,
      [key]: key === 'sort' ? 'title' : 'all',
    }));
  };

  const renderLibraryResultsSection = (wide = false) => (
    <View style={[styles.libraryResultsSection, wide && styles.libraryResultsSectionWide]}>
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>{libraryResultTitle}</Text>
          <Text style={styles.sectionCaption}>命中 {formatLibraryNumber(filteredDocuments.length)} 份 · 已加载 {formatLibraryNumber(visibleLibraryCount)} / 共 {formatLibraryNumber(libraryListTotal)} 份 · {libraryPagination.remote ? '后端分页' : '本地分页'}</Text>
        </View>
        <View style={styles.libraryHeaderActions}>
          <TouchableOpacity
            style={[styles.headerAction, activeLibraryFilterCount > 0 && styles.headerActionActive]}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel={`筛选资料${activeLibraryFilterCount ? `，已启用 ${activeLibraryFilterCount} 项` : ''}`}
            onPress={() => {
              setLibraryFilterDraft(libraryFilters);
              setShowLibraryFilters(true);
            }}
          >
            <Text style={[styles.headerActionText, activeLibraryFilterCount > 0 && styles.headerActionTextActive]}>筛选{activeLibraryFilterCount ? ` ${activeLibraryFilterCount}` : ''}</Text>
            <MaterialCommunityIcons name="filter-variant" size={16} color={colors.primary} />
          </TouchableOpacity>
          {!libraryHasSearchOrFilter && !wide ? (
            <TouchableOpacity
              style={styles.headerAction}
              activeOpacity={0.72}
              accessibilityRole="button"
              accessibilityLabel="收起资料结果"
              onPress={() => setShowLibraryList(false)}
            >
              <Text style={styles.headerActionText}>收起</Text>
              <MaterialCommunityIcons name="chevron-up" size={16} color={colors.primary} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      {libraryFilterChips.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.libraryFilterChips}>
          {libraryFilterChips.map((chip) => (
            <TouchableOpacity key={chip.key} style={styles.libraryFilterChip} onPress={() => clearLibraryFilter(chip.key)} activeOpacity={0.72}>
              <Text style={styles.libraryFilterChipText}>{chip.label}</Text>
              <MaterialCommunityIcons name="close" size={15} color={colors.primary} />
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.libraryClearFilters} onPress={() => setLibraryFilters(initialLibraryFilters)} activeOpacity={0.72}>
            <Text style={styles.libraryClearFiltersText}>清除全部</Text>
          </TouchableOpacity>
        </ScrollView>
      ) : null}
      {renderGlobalSearchResults()}
      {!!libraryListError && (
        <View style={styles.libraryListMessage}>
          <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.errorText} />
          <Text style={styles.libraryListMessageText}>{libraryListError}</Text>
        </View>
      )}
      {libraryListLoading && filteredDocuments.length === 0 ? (
        <View style={styles.libraryListLoading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.libraryListLoadingText}>正在读取资料清单</Text>
        </View>
      ) : filteredDocuments.length > 0 ? (
        <View style={styles.listCard}>
          {isWide ? (
            <View style={styles.documentTableHeader}>
              <Text style={[styles.documentTableLabel, styles.documentTableMain]}>资料与归属</Text>
              <Text style={styles.documentTableLabel}>状态与权限</Text>
            </View>
          ) : null}
          {filteredDocuments.map(renderDocumentRow)}
        </View>
      ) : (
        <View style={styles.libraryEmptyState}>
          <View style={styles.libraryEmptyIcon}><MaterialCommunityIcons name="file-search-outline" size={30} color={colors.primary} /></View>
          <Text style={styles.libraryEmptyTitle}>没有符合条件的资料</Text>
          <Text style={styles.libraryEmptyText}>试试清除筛选、缩短关键词，或进入对应专业继续浏览。</Text>
          <TouchableOpacity style={styles.libraryEmptyAction} onPress={() => { setSearchText(''); setLibraryFilters(initialLibraryFilters); }} activeOpacity={0.8}>
            <Text style={styles.libraryEmptyActionText}>重置查找条件</Text>
          </TouchableOpacity>
        </View>
      )}
      {libraryHasNextPage ? (
        <TouchableOpacity
          style={[styles.libraryLoadMore, libraryListLoadingMore && styles.disabledButton]}
          activeOpacity={0.78}
          disabled={libraryListLoadingMore}
          accessibilityRole="button"
          accessibilityLabel="加载更多资料"
          onPress={() => refreshLibraryDocuments({ page: Number(libraryPagination.current || 1) + 1, append: true })}
        >
          {libraryListLoadingMore ? <ActivityIndicator size="small" color={colors.primary} /> : <MaterialCommunityIcons name="chevron-down" size={19} color={colors.primary} />}
          <Text style={styles.libraryLoadMoreText}>{libraryListLoadingMore ? '正在加载' : `加载更多（${formatLibraryNumber(visibleLibraryCount)} / ${formatLibraryNumber(libraryListTotal)}）`}</Text>
        </TouchableOpacity>
      ) : filteredDocuments.length > 0 ? (
        <View style={styles.libraryListEnd}>
          <Text style={styles.libraryListEndText}>已显示全部 {formatLibraryNumber(libraryListTotal)} 份资料</Text>
        </View>
      ) : null}
    </View>
  );

  // 导航处理函数
  const renderCommunityContent = () => (
    <HomePage
      userDepartment={userInfo.department}
      userSection={userInfo.section}
      onImmersiveChange={onPartnerImmersiveChange}
      launchIntent={launchIntent?.type === 'collaboration-document' ? launchIntent : null}
      onLaunchIntentConsumed={onLaunchIntentConsumed}
    />
  );

  const renderLibraryContent = () => (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.pageContent, isWide && styles.pageContentWide]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.libraryHeader}>
        <View style={styles.libraryTitleRow}>
          <View>
            <Text style={styles.libraryTitle}>资料库</Text>
            <Text style={styles.libraryCaption}>按专业、科室和资料类型快速定位已生效文件</Text>
          </View>
          <View style={styles.libraryBadge}>
            <MaterialCommunityIcons name="shield-check-outline" size={15} color={colors.primary} />
            <Text style={styles.libraryBadgeText}>权限内</Text>
          </View>
        </View>
        {renderSearch('搜索资料名称、专业、科室或标签')}
      </View>

      <View style={styles.homeWorkspace}>
        <View style={styles.homeColumn}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>专业目录</Text>
              <Text style={styles.sectionCaption}>
                {professionCatalogRemote ? '后端同步目录' : '本地目录'} · {professionList.length} 个专业
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.headerAction, professionLoading && styles.disabledButton]}
              activeOpacity={0.72}
              disabled={professionLoading}
              accessibilityRole="button"
              accessibilityLabel="刷新专业目录"
              onPress={refreshProfessionCatalog}
            >
              {professionLoading
                ? <ActivityIndicator size="small" color={colors.primary} />
                : <MaterialCommunityIcons name="refresh" size={18} color={colors.primary} />}
            </TouchableOpacity>
          </View>
          {!!professionError && (
            <View style={styles.catalogMessage}>
              <MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.errorText} />
              <Text style={styles.catalogMessageText}>{professionError}</Text>
            </View>
          )}
          <View style={styles.professionGrid}>
            {filteredProfessions.map((profession, index) => {
              const manageInfo = professionManageHints.get(profession.name);
              const manageableSections = manageInfo?.sections?.size || 0;
              const manageHint = manageInfo
                ? `${formatLibraryNumber(manageableSections || manageInfo.count)} ${manageableSections ? '个科室' : '份资料'}可管理`
                : '';
              return (
                <ProfessionCard
                  key={profession.id || index}
                  profession={profession}
                  manageHint={manageHint}
                  wrapperStyle={isWide && styles.professionCardWide}
                  onPress={() => onProfessionPress(profession)}
                />
              );
            })}
          </View>
        </View>
      </View>

      {shouldRenderLibraryResults ? (
        renderLibraryResultsSection(false)
      ) : null}
      {renderDocumentModal()}
      {renderLibraryCreateModal()}
      {renderLibraryFilterModal()}
    </ScrollView>
  );

  const renderAgentModeSwitch = () => (
    <View style={styles.agentModeSwitch}>
      <TouchableOpacity
        style={[styles.agentModeOption, agentMode === 'ask' && styles.agentModeOptionActive]}
        disabled={['requesting', 'recording', 'paused', 'processing'].includes(agentRecordingPhase)}
        onPress={() => { setAgentMode('ask'); if (agentRecordingPhase === 'review') resetAgentRecording(); }}
      >
        <MaterialCommunityIcons name="message-processing-outline" size={18} color={agentMode === 'ask' ? colors.surface : colors.textSecondary} />
        <Text style={[styles.agentModeOptionText, agentMode === 'ask' && styles.agentModeOptionTextActive]}>智能问答</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.agentModeOption, agentMode === 'field' && styles.agentModeOptionActive]}
        disabled={['requesting', 'recording', 'paused', 'processing'].includes(agentRecordingPhase)}
        onPress={() => { setAgentMode('field'); setAgentStatus('idle'); }}
      >
        <MaterialCommunityIcons name="waveform" size={19} color={agentMode === 'field' ? colors.surface : colors.textSecondary} />
        <Text style={[styles.agentModeOptionText, agentMode === 'field' && styles.agentModeOptionTextActive]}>现场记录</Text>
      </TouchableOpacity>
    </View>
  );

  const renderAgentRecordingSession = () => {
    const processing = ['requesting', 'processing'].includes(agentRecordingPhase);
    const paused = agentRecordingPhase === 'paused';
    const duration = processing && recordedDurationMillis ? recordedDurationMillis : audioRecorderState.durationMillis || recordedDurationMillis;
    const waveform = [18, 30, 44, 24, 54, 35, 62, 28, 48, 22, 58, 38, 66, 31, 50, 25, 43, 20];
    return (
      <View style={[styles.page, styles.agentSimplePage, styles.agentRecorderPage, { paddingTop: agentRecordingTopPadding }]}>
        <View style={styles.agentRecorderHeader}>
          <TouchableOpacity style={styles.agentRoundIconButton} onPress={cancelAgentRecording} accessibilityLabel="取消录音"><MaterialCommunityIcons name="close" size={25} color={colors.text} /></TouchableOpacity>
          <Text style={styles.agentRecorderHeaderTitle}>{agentRecordingKind === 'question' ? '语音提问' : '现场记录'}</Text>
          <View style={styles.agentRecorderHeaderSpacer} />
        </View>
        <View style={styles.agentRecorderStage}>
          <View style={[styles.agentRecordingStatus, paused && styles.agentRecordingStatusPaused]}>
            <View style={[styles.agentRecordingLiveDot, paused && styles.agentRecordingLiveDotPaused]} />
            <Text style={[styles.agentRecordingStatusText, paused && styles.agentRecordingStatusTextPaused]}>{agentRecordingPhase === 'requesting' ? '正在请求麦克风权限' : agentRecordingPhase === 'processing' ? '正在整理录音' : paused ? '录音已暂停' : '正在录音'}</Text>
          </View>
          <Text style={styles.agentRecordingTimer}>{formatRecordingDuration(duration)}</Text>
          <Text style={styles.agentRecordingContext}>{processing ? agentRecordingPhase === 'processing' ? '正在生成转写与行动项' : '请在系统提示中允许麦克风访问' : agentRecordingKind === 'field_note' ? Platform.OS === 'web' ? '网页预览录音需保持页面打开' : '锁屏或切换应用后仍会持续录音' : '结束后将自动转写并向智能体提问'}</Text>
          <View style={[styles.agentWaveform, (paused || processing) && styles.agentWaveformMuted]}>{waveform.map((height, index) => <View key={`${height}-${index}`} style={[styles.agentWaveformBar, { height }]} />)}</View>
          {recordedInBackground && <View style={styles.agentBackgroundSuccess}><MaterialCommunityIcons name="check-circle-outline" size={18} color={colors.secondary} /><Text style={styles.agentBackgroundSuccessText}>已验证后台持续录音，本段声音完整保留</Text></View>}
          {processing ? <View style={styles.agentProcessingMark}><ActivityIndicator color={colors.secondary} /><Text style={styles.agentProcessingText}>请稍候</Text></View> : <View style={styles.agentRecorderControls}><TouchableOpacity style={styles.agentRecorderSecondaryButton} onPress={paused ? resumeAgentRecording : pauseAgentRecording}><MaterialCommunityIcons name={paused ? 'play' : 'pause'} size={25} color={colors.secondary} /><Text style={styles.agentRecorderSecondaryText}>{paused ? '继续' : '暂停'}</Text></TouchableOpacity><TouchableOpacity style={styles.agentRecorderStopButton} onPress={stopAgentRecording} accessibilityLabel="结束录音"><View style={styles.agentRecorderStopSquare} /></TouchableOpacity></View>}
        </View>
        <View style={styles.agentPrivacyBar}><MaterialCommunityIcons name="shield-lock-outline" size={18} color={colors.textSecondary} /><Text style={styles.agentPrivacyBarText}>录音仅在你主动开始后进行，并始终显示录音状态。</Text></View>
      </View>
    );
  };

  const renderAgentRecordingReview = () => {
    const result = agentRecordingResult;
    if (!result) return null;
    return (
      <View style={[styles.page, styles.agentSimplePage]}>
        <ScrollView style={styles.agentAnswerScroll} contentContainerStyle={[styles.agentRecordingReviewContent, isWide && styles.agentSimpleContentWide, { paddingTop: agentAnswerTopPadding }]} showsVerticalScrollIndicator={false}>
          <View style={styles.agentAnswerHeader}><TouchableOpacity style={styles.agentRoundIconButton} onPress={resetAgentRecording} accessibilityLabel="返回现场记录"><MaterialCommunityIcons name="arrow-left" size={25} color={colors.text} /></TouchableOpacity><Text style={styles.agentAnswerHeaderTitle}>记录整理</Text><TouchableOpacity style={styles.agentRoundIconButton} onPress={() => completeRecordingAction('已保存', '录音与整理结果已保存到本地记录。')} accessibilityLabel="保存记录"><MaterialCommunityIcons name="bookmark-outline" size={24} color={colors.text} /></TouchableOpacity></View>
          <View style={styles.agentRecordingFileRow}><View style={styles.agentRecordingFileIcon}><MaterialCommunityIcons name="waveform" size={24} color={colors.secondary} /></View><View style={styles.agentRecordingFileBody}><Text style={styles.agentRecordingFileTitle}>{result.title}</Text><Text style={styles.agentRecordingFileMeta}>{formatRecordingDuration(result.durationMillis)} · 已完成转写 · 本地录音</Text></View><MaterialCommunityIcons name="check-circle" size={21} color={colors.secondary} /></View>
          <View style={styles.agentRecordingReviewSection}><View style={styles.agentAnswerSectionLabel}><MaterialCommunityIcons name="text-box-check-outline" size={24} color={colors.secondary} /><Text style={styles.agentAnswerSectionLabelText}>工作摘要</Text></View><Text style={styles.agentRecordingSummary}>{result.summary}</Text><View style={styles.agentRecordingFacts}>{result.facts.map((fact) => <View key={fact.label} style={styles.agentRecordingFact}><View style={styles.agentRecordingFactIcon}><MaterialCommunityIcons name={fact.icon} size={19} color={colors.secondary} /></View><View style={styles.agentRecordingFactBody}><Text style={styles.agentRecordingFactLabel}>{fact.label}</Text><Text style={styles.agentRecordingFactValue}>{fact.value}</Text></View></View>)}</View></View>
          <View style={styles.agentAnswerDivider} />
          <View style={styles.agentRecordingReviewSection}><View style={styles.agentAnswerSectionLabel}><MaterialCommunityIcons name="alert-outline" size={24} color={colors.rose} /><Text style={[styles.agentAnswerSectionLabelText, { color: colors.rose }]}>风险与待确认</Text></View>{result.risks.map((risk, index) => <View key={risk} style={styles.agentRecordingRiskRow}><Text style={styles.agentRecordingRiskNumber}>{index + 1}</Text><Text style={styles.agentRecordingRiskText}>{risk}</Text></View>)}</View>
          <View style={styles.agentAnswerDivider} />
          <View style={styles.agentRecordingReviewSection}><View style={styles.agentAnswerSectionLabel}><MaterialCommunityIcons name="format-list-checks" size={24} color={colors.secondary} /><Text style={styles.agentAnswerSectionLabelText}>行动项 {result.actions.length}</Text></View>{result.actions.map((action) => <View key={action.id} style={styles.agentRecordingActionRow}><View style={styles.agentRecordingActionCheck}><MaterialCommunityIcons name="checkbox-blank-circle-outline" size={21} color={colors.textSecondary} /></View><View style={styles.agentRecordingActionBody}><Text style={styles.agentRecordingActionTitle}>{action.title}</Text><Text style={styles.agentRecordingActionMeta}>负责人 {action.owner} · {action.status}</Text></View></View>)}</View>
          <View style={styles.agentAnswerDivider} />
          <View style={styles.agentRecordingReviewSection}><View style={styles.agentAnswerSectionLabel}><MaterialCommunityIcons name="text-long" size={24} color={colors.secondary} /><Text style={styles.agentAnswerSectionLabelText}>完整转写</Text></View><Text style={styles.agentRecordingTranscript}>{result.transcript}</Text></View>
          <View style={styles.agentRecordingReviewActions}><TouchableOpacity style={styles.agentRecordingPrimaryAction} onPress={() => completeRecordingAction('协作任务已生成', '行动项已带入协作任务草稿，可继续选择搭子与截止时间。')}><MaterialCommunityIcons name="handshake-outline" size={20} color={colors.surface} /><Text style={styles.agentRecordingPrimaryText}>创建协作任务</Text></TouchableOpacity><View style={styles.agentRecordingSecondaryActions}><TouchableOpacity style={styles.agentRecordingSecondaryAction} onPress={() => completeRecordingAction('已保存到资料库', '录音、转写和整理结果已保存到“我的资料”。')}><MaterialCommunityIcons name="folder-plus-outline" size={20} color={colors.secondary} /><Text style={styles.agentRecordingSecondaryActionText}>存入资料库</Text></TouchableOpacity><TouchableOpacity style={styles.agentRecordingSecondaryAction} onPress={() => completeRecordingAction('选择搭子', '将打开人员目录，选择接收这份现场记录的同事。')}><MaterialCommunityIcons name="account-arrow-right-outline" size={20} color={colors.secondary} /><Text style={styles.agentRecordingSecondaryActionText}>发送给搭子</Text></TouchableOpacity></View></View>
        </ScrollView>
      </View>
    );
  };

  const renderAgentHistoryModal = () => (
    <Modal
      visible={showAgentHistory}
      transparent
      animationType="fade"
      onRequestClose={() => setShowAgentHistory(false)}
    >
      <View style={styles.agentHistoryOverlay}>
        <TouchableWithoutFeedback onPress={() => setShowAgentHistory(false)}>
          <View style={styles.agentHistoryBackdrop} />
        </TouchableWithoutFeedback>
        <View style={[styles.agentHistorySheet, isWide && styles.agentHistorySheetWide]}>
          <View style={styles.agentHistoryHeader}>
            <View>
              <Text style={styles.agentHistoryKicker}>历史记录</Text>
              <Text style={styles.agentHistoryTitle}>智能体问答与现场整理</Text>
            </View>
            <View style={styles.agentHistoryActions}>
              <TouchableOpacity
                style={styles.agentHistoryIconButton}
                activeOpacity={0.74}
                accessibilityRole="button"
                accessibilityLabel="刷新智能体历史"
                onPress={() => loadAgentHistory({ silent: false })}
              >
                <MaterialCommunityIcons name="refresh" size={21} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.agentHistoryIconButton}
                activeOpacity={0.74}
                accessibilityRole="button"
                accessibilityLabel="关闭智能体历史"
                onPress={() => setShowAgentHistory(false)}
              >
                <MaterialCommunityIcons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {agentHistoryError ? (
            <View style={styles.agentHistoryError}>
              <MaterialCommunityIcons name="cloud-alert-outline" size={18} color={colors.rose} />
              <Text style={styles.agentHistoryErrorText}>{agentHistoryError}</Text>
            </View>
          ) : null}

          {agentHistoryLoading ? (
            <View style={styles.agentHistoryLoading}>
              <ActivityIndicator size="small" color={colors.secondary} />
              <Text style={styles.agentHistoryEmptyText}>正在读取历史记录</Text>
            </View>
          ) : (
            <ScrollView style={styles.agentHistoryList} contentContainerStyle={styles.agentHistoryListContent} showsVerticalScrollIndicator={false}>
              {agentHistory.length ? agentHistory.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.agentHistoryItem}
                  activeOpacity={0.76}
                  accessibilityRole="button"
                  accessibilityLabel={`打开智能体历史：${item.title || item.question || '未命名记录'}`}
                  onPress={() => {
                    if (item.question) {
                      setAgentQuestion(item.question);
                      if (item.answer) {
                        setAgentAnswerResult(normalizeAgentAnswer(item.answer, item.question));
                      }
                      setAgentStatus(item.type === 'question' ? 'answer' : 'idle');
                    }
                    setShowAgentHistory(false);
                  }}
                >
                  <View style={styles.agentHistoryItemIcon}>
                    <MaterialCommunityIcons
                      name={item.type === 'field_note' ? 'microphone-outline' : 'robot-outline'}
                      size={18}
                      color={colors.secondary}
                    />
                  </View>
                  <View style={styles.agentHistoryItemBody}>
                    <Text style={styles.agentHistoryItemTitle} numberOfLines={1}>{item.title || '智能体记录'}</Text>
                    <Text style={styles.agentHistoryItemQuestion} numberOfLines={2}>{item.question || item.answer?.summary || '没有记录正文'}</Text>
                    <Text style={styles.agentHistoryItemMeta} numberOfLines={1}>
                      {formatReadingDate(item.createdAt)}
                      {item.referencedDocument?.title ? ` · 引用《${item.referencedDocument.title}》` : ''}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={colors.subtext} />
                </TouchableOpacity>
              )) : (
                <View style={styles.agentHistoryEmpty}>
                  <MaterialCommunityIcons name="history" size={30} color={colors.textTertiary} />
                  <Text style={styles.agentHistoryEmptyText}>还没有智能体历史</Text>
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );

  const renderAgentContent = () => {
    const recentCoalMineAccidents = [
      {
        id: 'gas-overrun',
        type: '瓦斯事故',
        location: '山西某煤矿',
        occurredOn: '2026-06-22',
        status: '官方通报样式',
        title: '局部通风异常引发瓦斯超限',
        summary: '井下局部通风出现异常后，作业区域瓦斯浓度升高，现场组织停电撤人并开展原因排查。',
        source: '国家矿山安全监察局 · 原型数据',
        detail: '通报样式显示，事故处置重点集中在局部通风异常识别、瓦斯浓度复核、停电撤人和恢复作业审批。',
        toneStart: '#123D46',
        toneEnd: '#1D7D80',
      },
      {
        id: 'hot-work',
        type: '火灾事故',
        location: '内蒙古某煤矿',
        occurredOn: '2026-06-19',
        status: '官方通报样式',
        title: '井下检维修作业引发火情',
        summary: '检维修过程中现场可燃物清理、监护和复测记录不完整，火情发生后企业启动应急处置。',
        source: '应急管理部 · 原型数据',
        detail: '通报样式显示，事故涉及检维修作业现场确认、动火审批、气体复测和专人监护衔接。',
        toneStart: '#46311D',
        toneEnd: '#9A6A28',
      },
      {
        id: 'water-probe',
        type: '水害事故',
        location: '贵州某煤矿',
        occurredOn: '2026-06-16',
        status: '官方通报样式',
        title: '采掘区域出现异常涌水',
        summary: '采掘接近疑似积水区域时出现异常涌水，现场撤人后对探放水资料和施工记录进行复核。',
        source: '省级矿山安全监察机构 · 原型数据',
        detail: '通报样式显示，事故关注采掘区域水害预判、探放水记录、验收资料和异常涌水后的撤人处置。',
        toneStart: '#1B3C5A',
        toneEnd: '#3A8796',
      },
    ];
    const formatAccidentRelativeTime = (dateString) => {
      const occurred = new Date(`${dateString}T00:00:00+08:00`);
      if (Number.isNaN(occurred.getTime())) return '时间待核';
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const occurredDay = new Date(occurred.getFullYear(), occurred.getMonth(), occurred.getDate());
      const diffDays = Math.max(0, Math.round((today.getTime() - occurredDay.getTime()) / 86400000));
      if (diffDays === 0) return '今天';
      if (diffDays === 1) return '昨天';
      if (diffDays <= 30) return `${diffDays}天前`;
      return `${occurred.getMonth() + 1}月${occurred.getDate()}日`;
    };
    const formatAccidentDate = (dateString) => {
      const occurred = new Date(`${dateString}T00:00:00+08:00`);
      if (Number.isNaN(occurred.getTime())) return '日期待核';
      return `${occurred.getMonth() + 1}月${occurred.getDate()}日`;
    };
    const currentAnswer = agentAnswerResult || normalizeAgentAnswer(buildLocalAgentAnswer(agentQuestion), agentQuestion);
    const executionSteps = Array.isArray(currentAnswer.steps) ? currentAnswer.steps : [];
    const answerSources = Array.isArray(currentAnswer.sources)
      ? currentAnswer.sources
      : agentEvidenceItems.map(normalizeAgentSourceForUi);
    const answerRisks = Array.isArray(currentAnswer.risks) && currentAnswer.risks.length
      ? currentAnswer.risks
      : ['正式执行前需复核现场条件'];
    const answerDisclaimer = currentAnswer.disclaimer || null;
    const answerHighRiskScenarios = Array.isArray(currentAnswer.highRiskScenarios) ? currentAnswer.highRiskScenarios : [];
    const answerChecklist = Array.isArray(currentAnswer.checklist) ? currentAnswer.checklist : [];
    const answerClauses = Array.isArray(currentAnswer.clauses) ? currentAnswer.clauses : [];
    const answerIntentLabel = currentAnswer.intentLabel || '';

    if (['requesting', 'recording', 'paused', 'processing'].includes(agentRecordingPhase)) {
      return renderAgentRecordingSession();
    }

    if (agentRecordingPhase === 'review' && agentRecordingResult) {
      return renderAgentRecordingReview();
    }

    if (agentStatus === 'loading') {
      return (
        <View style={[styles.page, styles.agentSimplePage, styles.agentLoadingState]}>
          <View style={styles.agentLoadingMark}>
            <ActivityIndicator size="small" color={colors.secondary} />
          </View>
          <Text style={styles.agentLoadingTitle}>正在检索适用资料</Text>
          <Text style={styles.agentLoadingText}>正在按你的科室权限整理结论、步骤与引用依据。</Text>
        </View>
      );
    }

    if (agentStatus === 'answer') {
      const visibleSources = showAllAgentSources ? answerSources : answerSources.slice(0, 2);

      return (
        <View style={[styles.page, styles.agentSimplePage]}>
          <ScrollView
            style={styles.agentAnswerScroll}
            contentContainerStyle={[
              styles.agentAnswerContent,
              isWide && styles.agentSimpleContentWide,
              { paddingTop: agentAnswerTopPadding },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.agentAnswerHeader}>
              <TouchableOpacity
                style={styles.agentRoundIconButton}
                activeOpacity={0.72}
                accessibilityRole="button"
                accessibilityLabel="返回提问"
                onPress={() => setAgentStatus('idle')}
              >
                <MaterialCommunityIcons name="arrow-left" size={25} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.agentAnswerHeaderTitle}>{agentProductName}</Text>
              <TouchableOpacity
                style={styles.agentRoundIconButton}
                activeOpacity={0.72}
                accessibilityRole="button"
                accessibilityLabel="打开智能体历史"
                onPress={openAgentHistory}
              >
                <MaterialCommunityIcons name="dots-vertical" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.agentAnswerQuery}
              activeOpacity={0.78}
              onPress={() => setAgentStatus('idle')}
            >
              <MaterialCommunityIcons name="magnify" size={25} color={colors.textSecondary} />
              <Text style={styles.agentAnswerQueryText} numberOfLines={1}>{agentQuestion}</Text>
              <MaterialCommunityIcons name="pencil-outline" size={23} color={colors.secondary} />
            </TouchableOpacity>

            <View style={styles.agentConclusionPanel}>
              <View style={styles.agentConclusionRail} />
              <View style={styles.agentConclusionCopy}>
                <View style={styles.agentAnswerLabelCompact}>
                  <View style={styles.agentAnswerLabelIcon}>
                    <MaterialCommunityIcons name="bookmark-outline" size={18} color={colors.secondary} />
                  </View>
                  <Text style={styles.agentAnswerLabelText}>结论</Text>
                </View>
                <Text style={styles.agentConclusionTitle}>{currentAnswer.conclusion}</Text>
                <Text style={styles.agentConclusionBody}>{currentAnswer.summary}</Text>
              </View>
            </View>

            {currentAnswer.generator === 'llm' ? (
              <View style={styles.agentAiGeneratedRow}>
                <MaterialCommunityIcons name="robot-outline" size={15} color={colors.textSecondary} />
                <Text style={styles.agentAiGeneratedText}>本回答由 AI 生成，仅供参检，执行前请以现行有效文件与审批流程为准</Text>
              </View>
            ) : null}

            {agentAnswerError ? (
              <View style={styles.agentRiskRow}>
                <View style={styles.agentRiskIcon}>
                  <MaterialCommunityIcons name="cloud-alert-outline" size={18} color={colors.warningText} />
                </View>
                <Text style={styles.agentRiskText}>{agentAnswerError}</Text>
              </View>
            ) : null}

            {currentAnswer.notice ? (
              <View style={styles.agentRiskRow}>
                <View style={styles.agentRiskIcon}>
                  <MaterialCommunityIcons name="information-outline" size={18} color={colors.warningText} />
                </View>
                <Text style={styles.agentRiskText}>{currentAnswer.notice}</Text>
              </View>
            ) : null}

            <View style={styles.agentAnswerSection}>
              <View style={styles.agentAnswerSectionHeader}>
                <View style={styles.agentAnswerLabelCompact}>
                  <View style={styles.agentAnswerLabelIcon}>
                    <MaterialCommunityIcons name="format-list-numbered" size={18} color={colors.secondary} />
                  </View>
                  <Text style={styles.agentAnswerLabelText}>执行步骤</Text>
                </View>
                <Text style={styles.agentAnswerSectionCount}>{executionSteps.length} 步</Text>
              </View>
              <View style={styles.agentExecutionList}>
                {executionSteps.map((step, index) => (
                  <View
                    key={step.title}
                    style={[
                      styles.agentExecutionRow,
                      index !== executionSteps.length - 1 && styles.agentExecutionRowDivider,
                    ]}
                  >
                    <View style={styles.agentExecutionNumber}>
                      <Text style={styles.agentExecutionNumberText}>{index + 1}</Text>
                    </View>
                    <View style={styles.agentExecutionCopy}>
                      <Text style={styles.agentExecutionTitle}>{step.title}</Text>
                      <Text style={styles.agentExecutionDetail}>{step.detail}</Text>
                      {step.quote?.text ? (
                        <Text style={styles.agentSourcePassage} numberOfLines={3}>
                          原文（{step.quote.documentTitle}{step.quote.version ? ` ${step.quote.version}` : ''}）：{step.quote.text}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {answerClauses.length ? (
              <View style={styles.agentAnswerSection}>
                <View style={styles.agentAnswerSectionHeader}>
                  <View style={styles.agentAnswerLabelCompact}>
                    <View style={styles.agentAnswerLabelIcon}>
                      <MaterialCommunityIcons name="format-quote-close-outline" size={18} color={colors.secondary} />
                    </View>
                    <Text style={styles.agentAnswerLabelText}>条款原文</Text>
                  </View>
                  <Text style={styles.agentAnswerSectionCount}>{answerClauses.length} 条</Text>
                </View>
                <View style={styles.agentSourcePanel}>
                  {answerClauses.map((clause, clauseIndex) => (
                    <View
                      key={clause.id}
                      style={clauseIndex !== answerClauses.length - 1 ? styles.agentSourceRowDivider : null}
                    >
                      <Text style={styles.agentChecklistGroupTitle}>
                        {clause.clauseNo} · {clause.documentTitle}{clause.version ? ` · ${clause.version}` : ''}
                      </Text>
                      <Text style={styles.agentSourcePassage}>{clause.text}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {answerChecklist.length ? (
              <View style={styles.agentAnswerSection}>
                <View style={styles.agentAnswerSectionHeader}>
                  <View style={styles.agentAnswerLabelCompact}>
                    <View style={styles.agentAnswerLabelIcon}>
                      <MaterialCommunityIcons name="clipboard-check-outline" size={18} color={colors.secondary} />
                    </View>
                    <Text style={styles.agentAnswerLabelText}>{answerIntentLabel || '检查清单'}</Text>
                  </View>
                  <Text style={styles.agentAnswerSectionCount}>
                    {answerChecklist.reduce((count, group) => count + (Array.isArray(group.items) ? group.items.length : 0), 0)} 项
                  </Text>
                </View>
                <View style={styles.agentSourcePanel}>
                  {answerChecklist.map((group, groupIndex) => (
                    <View
                      key={`${group.documentTitle}-${groupIndex}`}
                      style={groupIndex !== answerChecklist.length - 1 ? styles.agentSourceRowDivider : null}
                    >
                      <Text style={styles.agentChecklistGroupTitle}>
                        {group.documentTitle}{group.version ? ` · ${group.version}` : ''}
                      </Text>
                      {(Array.isArray(group.items) ? group.items : []).map((item, itemIndex) => (
                        <View key={`${groupIndex}-${itemIndex}`} style={styles.agentChecklistItem}>
                          <MaterialCommunityIcons name="checkbox-marked-circle-outline" size={17} color={colors.secondary} />
                          <Text style={styles.agentChecklistItemText}>{item}</Text>
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {answerDisclaimer ? (
              <View style={styles.agentHighRiskBanner}>
                <View style={styles.agentRiskIcon}>
                  <MaterialCommunityIcons name="shield-alert-outline" size={18} color={colors.errorText} />
                </View>
                <View style={styles.agentHighRiskCopy}>
                  {answerHighRiskScenarios.length ? (
                    <Text style={styles.agentHighRiskTitle}>高风险场景：{answerHighRiskScenarios.join('、')}</Text>
                  ) : null}
                  <Text style={styles.agentHighRiskText}>{answerDisclaimer}</Text>
                </View>
              </View>
            ) : null}

            <View style={styles.agentRiskRow}>
              <View style={styles.agentRiskIcon}>
                <MaterialCommunityIcons name="alert-outline" size={18} color={colors.warningText} />
              </View>
              <Text style={styles.agentRiskText}>{answerRisks[0]}</Text>
            </View>

            <View style={styles.agentAnswerSection}>
              <View style={styles.agentAnswerSectionHeader}>
                <View style={styles.agentAnswerLabelCompact}>
                  <View style={styles.agentAnswerLabelIcon}>
                    <MaterialCommunityIcons name="file-document-outline" size={18} color={colors.secondary} />
                  </View>
                  <Text style={styles.agentAnswerLabelText}>引用依据</Text>
                </View>
                <Text style={styles.agentAnswerSectionCount}>{answerSources.length} 条</Text>
              </View>
              <View style={styles.agentSourcePanel}>
                {visibleSources.length ? visibleSources.map((doc, index) => (
                  <TouchableOpacity
                    key={doc.id}
                    style={[
                      styles.agentSourceRow,
                      index !== visibleSources.length - 1 && styles.agentSourceRowDivider,
                    ]}
                    activeOpacity={0.74}
                    accessibilityRole="button"
                    accessibilityLabel={`打开依据：${doc.title}`}
                    onPress={() => handleOpenAgentSource(doc)}
                  >
                    <View style={[styles.agentSourceIcon, { backgroundColor: `${doc.color || colors.secondary}14` }]}>
                      <MaterialCommunityIcons name={doc.icon || 'file-document-outline'} size={25} color={doc.color || colors.secondary} />
                    </View>
                    <View style={styles.agentSourceCopy}>
                      <Text style={styles.agentSourceName} numberOfLines={2}>{doc.title}</Text>
                      <Text style={styles.agentSourceMeta}>{doc.owner} · {doc.version}</Text>
                      {Array.isArray(doc.passages) && doc.passages.length ? (
                        <View>
                          {doc.passages.map((passage, passageIndex) => (
                            <Text key={`${doc.id}-passage-${passageIndex}`} style={styles.agentSourcePassage} numberOfLines={3}>
                              原文：{passage.text}
                            </Text>
                          ))}
                        </View>
                      ) : null}
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={23} color={colors.textSecondary} />
                  </TouchableOpacity>
                )) : (
                  <View style={styles.agentSourceEmpty}>
                    <MaterialCommunityIcons name="file-search-outline" size={21} color={colors.textSecondary} />
                    <Text style={styles.agentSourceEmptyText}>当前没有可追溯依据，请补充资料名称或指定引用资料后再问。</Text>
                  </View>
                )}
              </View>
              {answerSources.length > 2 ? (
                <TouchableOpacity
                  style={styles.agentShowSourcesButton}
                  activeOpacity={0.72}
                  onPress={() => setShowAllAgentSources((value) => !value)}
                >
                  <Text style={styles.agentShowSourcesText}>{showAllAgentSources ? '收起' : '查看全部'}</Text>
                  <MaterialCommunityIcons
                    name={showAllAgentSources ? 'chevron-up' : 'chevron-down'}
                    size={21}
                    color={colors.secondary}
                  />
                </TouchableOpacity>
              ) : null}
            </View>
        {renderDocumentModal()}
        <SettingsPage
          visible={showSettings}
          userInfo={userInfo}
          apiStatus={apiStatus}
          apiMessage={apiMessage}
          onRetryConnection={onRetryConnection}
          onClose={() => setShowSettings(false)}
          onUpdateUser={onUpdateUser}
          onLogout={onLogout}
        />
        <Modal visible={showSpaceModal} transparent animationType="fade" onRequestClose={() => setShowSpaceModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setShowSpaceModal(false)} />
            <View style={styles.spaceModalSheet}>
              <Text style={styles.spaceModalTitle}>{spaceModalMode === 'create' ? '新建知识体系' : '编辑名称'}</Text>
              <TextInput
                style={styles.spaceModalInput}
                value={spaceInputName}
                onChangeText={setSpaceInputName}
                placeholder="输入体系名称，如：通风系统资料"
                placeholderTextColor={colors.textSecondary}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleSaveSpace}
              />
              <View style={styles.spaceModalActions}>
                {spaceModalMode === 'edit' ? (
                  <TouchableOpacity
                    style={styles.spaceModalDelete}
                    activeOpacity={0.72}
                    onPress={() => {
                      setShowSpaceModal(false);
                      handleDeleteSpace(editingSpaceId);
                    }}
                  >
                    <Text style={styles.spaceModalDeleteText}>删除体系</Text>
                  </TouchableOpacity>
                ) : <View style={{ flex: 1 }} />}
                <TouchableOpacity style={styles.spaceModalCancel} activeOpacity={0.72} onPress={() => setShowSpaceModal(false)}>
                  <Text style={styles.spaceModalCancelText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.spaceModalSave} activeOpacity={0.82} onPress={handleSaveSpace}>
                  <Text style={styles.spaceModalSaveText}>保存</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
          </ScrollView>

          <View style={styles.agentFollowupDock}>
            <TouchableOpacity style={styles.agentFollowupVoice} onPress={() => startAgentRecording('question')} accessibilityLabel="语音追问">
              <MaterialCommunityIcons name="microphone-outline" size={23} color={colors.secondary} />
            </TouchableOpacity>
            <TextInput
              style={styles.agentFollowupInput}
              value={agentFollowup}
              onChangeText={setAgentFollowup}
              placeholder="继续追问..."
              placeholderTextColor={colors.textSecondary}
              returnKeyType="send"
              onSubmitEditing={handleAgentFollowup}
            />
            <TouchableOpacity
              style={styles.agentFollowupSend}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="发送追问"
              onPress={handleAgentFollowup}
            >
              <MaterialCommunityIcons name="send" size={22} color={colors.surface} />
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return (
      <>
      <ScrollView
        style={[styles.page, styles.agentSimplePage]}
        contentContainerStyle={[
          styles.agentSimpleContent,
          isWide && styles.agentSimpleContentWide,
          { paddingTop: agentSimpleTopPadding },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.agentSimpleHeader}>
          <Text style={styles.agentSimpleBrand}>{agentProductName}</Text>
          <View style={styles.agentSimpleHeaderActions}>
            <View style={styles.agentOnlineStatus}>
              <View style={styles.agentOnlineDot} />
              <Text style={styles.agentOnlineText}>在线</Text>
            </View>
            <TouchableOpacity
              style={styles.agentMoreButton}
              activeOpacity={0.72}
              accessibilityRole="button"
              accessibilityLabel="打开智能体历史"
              onPress={openAgentHistory}
            >
              <MaterialCommunityIcons name="dots-horizontal" size={25} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>
        {renderAgentModeSwitch()}

        {recordingPermissionError ? <View style={styles.agentRecordingError}><MaterialCommunityIcons name="microphone-off" size={18} color={colors.rose} /><Text style={styles.agentRecordingErrorText}>{recordingPermissionError}</Text></View> : null}

        {agentMode === 'ask' ? <>
          <View style={styles.agentHeroSpace} />
          <Text style={styles.agentSimpleTitle}>今天想解决什么问题？</Text>
          <View style={[styles.agentQuestionBox, agentStatus === 'error' && styles.agentQuestionBoxError]}>
            <MaterialCommunityIcons name="magnify" size={30} color={colors.textSecondary} />
            <TextInput style={styles.agentQuestionField} value={agentQuestion} onChangeText={(value) => { setAgentQuestion(value); setAgentAnswerResult(null); setAgentAnswerError(''); if (agentStatus === 'error') setAgentStatus('idle'); }} multiline placeholder="输入规程、现场问题或文件..." placeholderTextColor={colors.textSecondary} textAlignVertical="top" />
            {!!agentQuestion && <TouchableOpacity style={styles.agentClearButton} activeOpacity={0.72} accessibilityRole="button" accessibilityLabel="清空问题" onPress={() => { setAgentQuestion(''); setAgentAnswerResult(null); setAgentAnswerError(''); }}><MaterialCommunityIcons name="close-circle-outline" size={24} color={colors.textSecondary} /></TouchableOpacity>}
            <View style={styles.agentQuestionActions}>
              <TouchableOpacity style={styles.agentVoiceQuestionButton} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="语音提问" onPress={() => startAgentRecording('question')}><MaterialCommunityIcons name="microphone-outline" size={23} color={colors.secondary} /></TouchableOpacity>
              <TouchableOpacity style={styles.agentSendButtonInline} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="发送问题" onPress={handleAgentAsk}><MaterialCommunityIcons name="send" size={22} color={colors.surface} /></TouchableOpacity>
            </View>
          </View>
          {agentReferenceDoc ? (
            <View style={styles.agentDocumentReference}>
              <View style={styles.agentDocumentReferenceIcon}><MaterialCommunityIcons name="file-link-outline" size={20} color={colors.secondary} /></View>
              <View style={styles.agentDocumentReferenceCopy}>
                <Text style={styles.agentDocumentReferenceLabel}>已引用资料</Text>
                <Text style={styles.agentDocumentReferenceTitle} numberOfLines={2}>{agentReferenceDoc.title} · {agentReferenceDoc.version}</Text>
              </View>
              <TouchableOpacity onPress={() => { setAgentReferenceDoc(null); setAgentAnswerResult(null); setAgentAnswerError(''); }} accessibilityRole="button" accessibilityLabel="移除资料引用"><MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} /></TouchableOpacity>
            </View>
          ) : null}
          {agentStatus === 'error' && <View style={styles.agentInlineError}><MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.rose} /><Text style={styles.agentInlineErrorText}>请输入问题后再发送。</Text></View>}
          <View style={styles.agentScopeNote}><MaterialCommunityIcons name="shield-check-outline" size={19} color={colors.textSecondary} /><Text style={styles.agentScopeText}>检索资料库与我的资料 · 默认附引用依据</Text></View>
          <View style={styles.agentSafetyHeader}>
            <View style={styles.agentSafetyHeaderCopy}>
              <Text style={styles.agentSafetyEyebrow}>原型数据</Text>
              <Text style={styles.agentSafetyTitle}>近期事故</Text>
            </View>
            <Text style={styles.agentSafetyCaption}>仅展示煤矿生产安全事故简要信息</Text>
          </View>
          <View style={styles.agentAccidentList}>
            {recentCoalMineAccidents.map((accident) => (
              <View key={accident.id} style={styles.agentSafetyShell}>
                <View style={styles.agentSafetyCard}>
                  <LinearGradient
                    colors={[accident.toneStart, accident.toneEnd]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.agentAccidentCover}
                  >
                    <View style={styles.agentAccidentTraceLarge} />
                    <View style={styles.agentAccidentTraceSmall} />
                    <View style={styles.agentAccidentCoverTop}>
                      <Text style={styles.agentAccidentCoverDate}>{formatAccidentRelativeTime(accident.occurredOn)}</Text>
                    </View>
                    <Text style={styles.agentAccidentCoverTitle} numberOfLines={3}>{accident.title}</Text>
                    <Text style={styles.agentAccidentCoverSummary} numberOfLines={2}>{accident.summary}</Text>
                  </LinearGradient>
                  <View style={styles.agentAccidentSourceBar}>
                    <View style={styles.agentAccidentSourceMark}>
                      <Text style={styles.agentAccidentSourceMarkText}>通报</Text>
                    </View>
                    <View style={styles.agentAccidentSourceCopy}>
                      <Text style={styles.agentAccidentSourceName} numberOfLines={1}>{accident.source}</Text>
                      <Text style={styles.agentAccidentSourceMeta} numberOfLines={1}>{accident.location} · {formatAccidentDate(accident.occurredOn)}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.agentAccidentDetailButton}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel={`查看${accident.title}详情`}
                      onPress={() => setAgentAccidentDetail(accident)}
                    >
                      <Text style={styles.agentAccidentDetailButtonText}>详情</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </> : <>
          <View style={styles.agentFieldHero}>
            <View style={styles.agentFieldHeroTop}><View style={styles.agentFieldMark}><MaterialCommunityIcons name="waveform" size={28} color={colors.secondary} /></View><View style={styles.agentFieldHeroCopy}><Text style={styles.agentFieldTitle}>现场记录</Text><Text style={styles.agentFieldCaption}>交底、巡检、故障描述与会议纪要</Text></View></View>
            <View style={styles.agentFieldCapabilities}>
              <View style={styles.agentFieldCapability}><MaterialCommunityIcons name="cellphone-lock" size={18} color={colors.secondary} /><Text style={styles.agentFieldCapabilityText}>{Platform.OS === 'web' ? '网页录音' : '锁屏续录'}</Text></View>
              <View style={styles.agentFieldCapability}><MaterialCommunityIcons name="text-box-check-outline" size={18} color={colors.secondary} /><Text style={styles.agentFieldCapabilityText}>自动转写</Text></View>
              <View style={styles.agentFieldCapability}><MaterialCommunityIcons name="format-list-checks" size={18} color={colors.secondary} /><Text style={styles.agentFieldCapabilityText}>提取行动项</Text></View>
            </View>
            <TouchableOpacity style={styles.agentFieldStartButton} onPress={() => startAgentRecording('field_note')} activeOpacity={0.8}><View style={styles.agentFieldStartIcon}><MaterialCommunityIcons name="microphone" size={25} color={colors.surface} /></View><View style={styles.agentFieldStartBody}><Text style={styles.agentFieldStartTitle}>开始现场记录</Text><Text style={styles.agentFieldStartMeta}>录音过程中可暂停或结束</Text></View><MaterialCommunityIcons name="chevron-right" size={23} color={colors.surface} /></TouchableOpacity>
          </View>
          <View style={styles.agentRecordingDisclosure}><MaterialCommunityIcons name="shield-account-outline" size={21} color={colors.warning} /><Text style={styles.agentRecordingDisclosureText}>开始前请确认现场人员知情，并遵守企业录音和资料保密要求。</Text></View>
          <Text style={styles.agentCommonTitle}>记录后可直接处理</Text>
          <View style={styles.agentFieldUseList}><View style={styles.agentFieldUseRow}><MaterialCommunityIcons name="handshake-outline" size={21} color={colors.secondary} /><Text style={styles.agentFieldUseText}>将行动项生成协作任务</Text></View><View style={styles.agentFieldUseRow}><MaterialCommunityIcons name="folder-plus-outline" size={21} color={colors.secondary} /><Text style={styles.agentFieldUseText}>保存录音与转写到资料库</Text></View><View style={styles.agentFieldUseRow}><MaterialCommunityIcons name="account-arrow-right-outline" size={21} color={colors.secondary} /><Text style={styles.agentFieldUseText}>把整理结果发送给搭子</Text></View></View>
        </>}
      </ScrollView>
      <Modal
        visible={!!agentAccidentDetail}
        transparent
        animationType="fade"
        onRequestClose={() => setAgentAccidentDetail(null)}
      >
        <View style={styles.agentAccidentDetailOverlay}>
          <TouchableOpacity
            style={styles.agentAccidentDetailBackdrop}
            activeOpacity={1}
            onPress={() => setAgentAccidentDetail(null)}
          />
          {agentAccidentDetail ? (
            <View style={styles.agentAccidentDetailSheet}>
              <View style={styles.agentAccidentDetailTop}>
                <View style={styles.agentAccidentDetailPill}>
                  <Text style={styles.agentAccidentDetailPillText}>{formatAccidentRelativeTime(agentAccidentDetail.occurredOn)}</Text>
                </View>
                <TouchableOpacity
                  style={styles.agentAccidentDetailClose}
                  activeOpacity={0.72}
                  accessibilityRole="button"
                  accessibilityLabel="关闭事故详情"
                  onPress={() => setAgentAccidentDetail(null)}
                >
                  <MaterialCommunityIcons name="close" size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
              <Text style={styles.agentAccidentDetailTitle}>{agentAccidentDetail.title}</Text>
              <Text style={styles.agentAccidentDetailSummary}>{agentAccidentDetail.summary}</Text>
              <View style={styles.agentAccidentDetailBlock}>
                <Text style={styles.agentAccidentDetailLabel}>情况说明</Text>
                <Text style={styles.agentAccidentDetailText}>{agentAccidentDetail.detail}</Text>
              </View>
              <View style={styles.agentAccidentDetailSourceRow}>
                <Text style={styles.agentAccidentDetailSourceMark}>来源</Text>
                <Text style={styles.agentAccidentDetailSource} numberOfLines={2}>{agentAccidentDetail.location} · {agentAccidentDetail.source}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
      </>
    );
  };

  const renderDocumentModal = () => (
    <LibraryDocumentDetail
      visible={!!selectedDoc}
      document={selectedDoc}
      canManage={selectedDoc ? canManageDocument(selectedDoc) : false}
      onClose={() => setSelectedDoc(null)}
      onAskAgent={(document) => {
        setSelectedDoc(null);
        onTabChange?.('agent', { type: 'agent-document', document });
      }}
      onStartCollaboration={(document) => {
        setSelectedDoc(null);
        onTabChange?.('community', { type: 'collaboration-document', document });
      }}
      onReloadDocument={handleOpenDocument}
      onDocumentUpdated={async (nextDocument) => {
        const previousDocument = libraryDocuments.find((item) => item.id === nextDocument.id);
        const nextDocuments = libraryDocuments.map((item) => item.id === nextDocument.id ? nextDocument : item);
        setLibraryDocuments(nextDocuments);
        setSelectedDoc(nextDocument);
        const saved = await saveLibraryDocuments(nextDocuments);
        if (!saved) {
          setLibraryDocuments(libraryDocuments);
          setSelectedDoc(previousDocument || selectedDoc);
          throw new Error('本地存储空间不足，未能保存资料变更。');
        }
        await refreshLibraryDocuments({ page: 1 });
        await refreshLibraryStats(nextDocuments);
      }}
      onDocumentDeleted={async (deletedDocument) => {
        const nextDocuments = libraryDocuments.filter((item) => String(item.id) !== String(deletedDocument.id));
        const saved = await saveLibraryDocuments(nextDocuments);
        if (!saved) {
          throw new Error('本地存储空间不足，未能保存删除结果。');
        }
        setLibraryDocuments(nextDocuments);
        setSelectedDoc(null);
        await refreshLibraryDocuments({ page: 1 });
        await refreshLibraryStats(nextDocuments);
      }}
    />
  );

  const renderLibraryCreateModal = () => (
    <Modal
      visible={showLibraryCreate}
      transparent
      animationType="slide"
      onRequestClose={libraryCreateSaving ? undefined : () => setShowLibraryCreate(false)}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={libraryCreateSaving ? undefined : () => setShowLibraryCreate(false)}
        />
        <View style={[styles.modalSheet, styles.libraryCreateSheet]}>
          <View style={styles.modalHandle} />
          <View style={styles.libraryFilterHeader}>
            <View>
              <Text style={styles.libraryFilterTitle}>上传资料</Text>
              <Text style={styles.libraryFilterCaption}>创建一份可检索、可版本管理的资料库文件</Text>
            </View>
            <TouchableOpacity
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel="关闭上传资料"
              disabled={libraryCreateSaving}
              onPress={() => setShowLibraryCreate(false)}
            >
              <MaterialCommunityIcons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.libraryCreateScroll}
            contentContainerStyle={styles.libraryCreateContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <TouchableOpacity
              style={[styles.libraryCreateFilePicker, libraryCreateFile && styles.libraryCreateFilePickerSelected]}
              activeOpacity={0.78}
              onPress={pickLibraryCreateFile}
              disabled={libraryCreateSaving}
              accessibilityRole="button"
              accessibilityLabel="选择资料源文件"
            >
              <View style={styles.libraryCreateFileIcon}>
                <MaterialCommunityIcons name={libraryCreateFile ? 'file-check-outline' : 'tray-arrow-up'} size={24} color={colors.primary} />
              </View>
              <View style={styles.libraryCreateFileCopy}>
                <Text style={styles.libraryCreateFileTitle} numberOfLines={1}>
                  {libraryCreateFile?.name || '选择资料源文件'}
                </Text>
                <Text style={styles.libraryCreateFileCaption}>
                  {libraryCreateFile ? `${formatFileSize(libraryCreateFile.size)} · 点击可重新选择` : '支持 PDF、Word、Excel、图片和文本资料'}
                </Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={22} color={colors.subtext} />
            </TouchableOpacity>

            <View style={styles.libraryCreateField}>
              <Text style={styles.libraryCreateLabel}>资料名称</Text>
              <TextInput
                style={styles.libraryCreateInput}
                value={libraryCreateForm.title}
                onChangeText={(value) => updateLibraryCreateField('title', value)}
                placeholder="例如：综采工作面过断层安全技术措施"
                placeholderTextColor={colors.subtext}
                editable={!libraryCreateSaving}
              />
            </View>

            <View style={styles.libraryCreateField}>
              <Text style={styles.libraryCreateLabel}>资料类型</Text>
              <View style={styles.libraryCreateOptions}>
                {libraryCreateCategories.map((category) => {
                  const active = libraryCreateForm.category === category;
                  return (
                    <TouchableOpacity
                      key={category}
                      style={[styles.libraryFilterOption, active && styles.libraryFilterOptionActive]}
                      activeOpacity={0.76}
                      disabled={libraryCreateSaving}
                      onPress={() => updateLibraryCreateField('category', category)}
                    >
                      <Text style={[styles.libraryFilterOptionText, active && styles.libraryFilterOptionTextActive]}>{category}</Text>
                      {active ? <MaterialCommunityIcons name="check" size={16} color={colors.white} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.libraryCreateGrid}>
              <View style={[styles.libraryCreateField, styles.libraryCreateFieldHalf]}>
                <Text style={styles.libraryCreateLabel}>版本号</Text>
                <TextInput
                  style={styles.libraryCreateInput}
                  value={libraryCreateForm.version}
                  onChangeText={(value) => updateLibraryCreateField('version', value)}
                  placeholder="V1"
                  placeholderTextColor={colors.subtext}
                  editable={!libraryCreateSaving}
                />
              </View>
              <View style={[styles.libraryCreateField, styles.libraryCreateFieldHalf]}>
                <Text style={styles.libraryCreateLabel}>生效日期</Text>
                <TextInput
                  style={styles.libraryCreateInput}
                  value={libraryCreateForm.effectiveDate}
                  onChangeText={(value) => updateLibraryCreateField('effectiveDate', value)}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.subtext}
                  editable={!libraryCreateSaving}
                />
              </View>
            </View>

            <View style={styles.libraryCreateGrid}>
              <View style={[styles.libraryCreateField, styles.libraryCreateFieldHalf]}>
                <Text style={styles.libraryCreateLabel}>专业</Text>
                <TextInput
                  style={styles.libraryCreateInput}
                  value={libraryCreateForm.profession}
                  onChangeText={(value) => updateLibraryCreateField('profession', value)}
                  placeholder="生产技术"
                  placeholderTextColor={colors.subtext}
                  editable={!libraryCreateSaving}
                />
              </View>
              <View style={[styles.libraryCreateField, styles.libraryCreateFieldHalf]}>
                <Text style={styles.libraryCreateLabel}>科室</Text>
                <TextInput
                  style={styles.libraryCreateInput}
                  value={libraryCreateForm.section}
                  onChangeText={(value) => updateLibraryCreateField('section', value)}
                  placeholder="采煤管理室"
                  placeholderTextColor={colors.subtext}
                  editable={!libraryCreateSaving}
                />
              </View>
            </View>

            <View style={styles.libraryCreateGrid}>
              <View style={[styles.libraryCreateField, styles.libraryCreateFieldHalf]}>
                <Text style={styles.libraryCreateLabel}>发布单位</Text>
                <TextInput
                  style={styles.libraryCreateInput}
                  value={libraryCreateForm.issuer}
                  onChangeText={(value) => updateLibraryCreateField('issuer', value)}
                  placeholder="生产技术部"
                  placeholderTextColor={colors.subtext}
                  editable={!libraryCreateSaving}
                />
              </View>
              <View style={[styles.libraryCreateField, styles.libraryCreateFieldHalf]}>
                <Text style={styles.libraryCreateLabel}>批准单位</Text>
                <TextInput
                  style={styles.libraryCreateInput}
                  value={libraryCreateForm.approver}
                  onChangeText={(value) => updateLibraryCreateField('approver', value)}
                  placeholder="可选"
                  placeholderTextColor={colors.subtext}
                  editable={!libraryCreateSaving}
                />
              </View>
            </View>

            <View style={styles.libraryCreateGrid}>
              <View style={[styles.libraryCreateField, styles.libraryCreateFieldHalf]}>
                <Text style={styles.libraryCreateLabel}>复审日期</Text>
                <TextInput
                  style={styles.libraryCreateInput}
                  value={libraryCreateForm.reviewDate}
                  onChangeText={(value) => updateLibraryCreateField('reviewDate', value)}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.subtext}
                  editable={!libraryCreateSaving}
                />
              </View>
              <View style={[styles.libraryCreateField, styles.libraryCreateFieldHalf]}>
                <Text style={styles.libraryCreateLabel}>标签</Text>
                <TextInput
                  style={styles.libraryCreateInput}
                  value={libraryCreateForm.tags}
                  onChangeText={(value) => updateLibraryCreateField('tags', value)}
                  placeholder="过断层、审批、现场确认"
                  placeholderTextColor={colors.subtext}
                  editable={!libraryCreateSaving}
                />
              </View>
            </View>

            <View style={styles.libraryCreateField}>
              <Text style={styles.libraryCreateLabel}>资料摘要</Text>
              <TextInput
                style={[styles.libraryCreateInput, styles.libraryCreateTextArea]}
                value={libraryCreateForm.summary}
                onChangeText={(value) => updateLibraryCreateField('summary', value)}
                placeholder="简要说明适用场景、关键要求和归档注意事项"
                placeholderTextColor={colors.subtext}
                editable={!libraryCreateSaving}
                multiline
                textAlignVertical="top"
              />
            </View>

            {libraryCreateError ? (
              <View style={styles.libraryCreateError}>
                <MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.error} />
                <Text style={styles.libraryCreateErrorText}>{libraryCreateError}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.libraryCreateFooter}>
            <TouchableOpacity
              style={styles.libraryCreateCancel}
              activeOpacity={0.76}
              disabled={libraryCreateSaving}
              onPress={() => setShowLibraryCreate(false)}
            >
              <Text style={styles.libraryCreateCancelText}>取消</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.libraryCreateSubmit, libraryCreateSaving && styles.libraryCreateSubmitDisabled]}
              activeOpacity={0.82}
              disabled={libraryCreateSaving}
              onPress={handleCreateLibraryDocument}
            >
              {libraryCreateSaving ? <ActivityIndicator size="small" color={colors.white} /> : null}
              <Text style={styles.libraryCreateSubmitText}>{libraryCreateSaving ? '上传中' : '创建资料'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  const renderLibraryFilterModal = () => {
    const optionGroups = [
      { key: 'access', title: '我的权限', options: libraryAccessOptions },
      { key: 'category', title: '资料类型', options: libraryCategoryOptions },
      { key: 'status', title: '效力状态', options: libraryStatusOptions },
      { key: 'profession', title: '专业', options: libraryProfessionOptions },
      { key: 'section', title: '科室', options: librarySectionOptions },
      { key: 'fileType', title: '文件类型', options: libraryFileTypeOptions },
      { key: 'updated', title: '更新时间', options: libraryUpdatedOptions },
      { key: 'review', title: '复审状态', options: libraryReviewOptions },
      { key: 'sort', title: '排序方式', options: librarySortOptions },
    ];
    return (
      <Modal visible={showLibraryFilters} transparent animationType="slide" onRequestClose={() => setShowLibraryFilters(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setShowLibraryFilters(false)} />
          <View style={[styles.modalSheet, styles.libraryFilterSheet]}>
            <View style={styles.modalHandle} />
            <View style={styles.libraryFilterHeader}>
              <View><Text style={styles.libraryFilterTitle}>筛选资料</Text><Text style={styles.libraryFilterCaption}>按权限、归属、文件类型、更新和复审状态缩小范围</Text></View>
              <TouchableOpacity style={styles.iconButton} accessibilityRole="button" accessibilityLabel="关闭筛选" onPress={() => setShowLibraryFilters(false)}><MaterialCommunityIcons name="close" size={22} color={colors.text} /></TouchableOpacity>
            </View>
            <ScrollView style={styles.libraryFilterScroll} contentContainerStyle={styles.libraryFilterScrollContent} showsVerticalScrollIndicator={false}>
              {optionGroups.map((group) => (
                <View key={group.key} style={styles.libraryFilterGroup}>
                  <Text style={styles.libraryFilterGroupTitle}>{group.title}</Text>
                  <View style={styles.libraryFilterOptions}>
                    {group.options.map((option) => {
                      const active = libraryFilterDraft[group.key] === option.value;
                      return (
                        <TouchableOpacity key={option.value} style={[styles.libraryFilterOption, active && styles.libraryFilterOptionActive]} activeOpacity={0.76} onPress={() => setLibraryFilterDraft((current) => ({ ...current, [group.key]: option.value }))}>
                          <Text style={[styles.libraryFilterOptionText, active && styles.libraryFilterOptionTextActive]}>{option.label}</Text>
                          {active ? <MaterialCommunityIcons name="check" size={16} color={colors.white} /> : null}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={styles.libraryFilterFooter}>
              <TouchableOpacity style={styles.libraryFilterReset} onPress={() => setLibraryFilterDraft(initialLibraryFilters)} activeOpacity={0.76}><Text style={styles.libraryFilterResetText}>重置</Text></TouchableOpacity>
              <TouchableOpacity style={styles.libraryFilterApply} onPress={() => { setLibraryFilters(libraryFilterDraft); setShowLibraryFilters(false); }} activeOpacity={0.82}><Text style={styles.libraryFilterApplyText}>查看筛选结果</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  if (selectedTab === 'agent') return (
    <>
      {renderAgentContent()}
      {renderAgentHistoryModal()}
    </>
  );
  if (selectedTab === 'private') return (
    <PrivateTab
      userInfo={userInfo}
      apiStatus={apiStatus}
      apiMessage={apiMessage}
      onRetryConnection={onRetryConnection}
      onUpdateUser={onUpdateUser}
      onLogout={onLogout}
      libraryDocuments={libraryDocuments}
      onTabChange={onTabChange}
      onOpenKnowledgeReference={onOpenKnowledgeReference}
      launchIntent={launchIntent?.type === 'private-knowledge-source' ? launchIntent : null}
      onLaunchIntentConsumed={onLaunchIntentConsumed}
      onLibraryDocumentPromoted={handleLibraryDocumentPromoted}
      onDocumentUpdated={async (nextDocument) => {
        const previousDocument = libraryDocuments.find((item) => item.id === nextDocument.id);
        const nextDocuments = libraryDocuments.map((item) => item.id === nextDocument.id ? nextDocument : item);
        setLibraryDocuments(nextDocuments);
        const saved = await saveLibraryDocuments(nextDocuments);
        if (!saved) {
          setLibraryDocuments(libraryDocuments);
          throw new Error('本地存储空间不足，未能保存资料变更。');
        }
        await refreshLibraryDocuments({ page: 1 });
        await refreshLibraryStats(nextDocuments);
      }}
      onDocumentDeleted={async (deletedDocument) => {
        const nextDocuments = libraryDocuments.filter((item) => String(item.id) !== String(deletedDocument.id));
        const saved = await saveLibraryDocuments(nextDocuments);
        if (!saved) {
          throw new Error('本地存储空间不足，未能保存删除结果。');
        }
        setLibraryDocuments(nextDocuments);
        await refreshLibraryDocuments({ page: 1 });
        await refreshLibraryStats(nextDocuments);
      }}
    />
  );
  if (selectedTab === 'library') return renderLibraryContent();
  return renderCommunityContent();
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  pageContent: {
    paddingHorizontal: spacing.md,
    paddingTop: 14,
    paddingBottom: 118,
  },
  pageContentWide: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    paddingHorizontal: 22,
  },
  heroPanel: {
    minHeight: 180,
    borderRadius: borderRadius.card,
    padding: 20,
    marginBottom: 20,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    overflow: 'hidden',
    shadowColor: colors.disabled,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 2,
  },
  heroPanelIllustrated: {
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.borderSoft,
  },
  heroGreetingIllustration: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    opacity: 0.72,
  },
  heroImageWash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  heroReadabilityWash: {
    ...StyleSheet.absoluteFillObject,
  },
  heroTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  userOrgPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    maxWidth: '70%',
  },
  userOrgText: {
    flexShrink: 1,
    marginLeft: 6,
    color: colors.primaryDark,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.bold,
  },
  heroTitle: {
    fontSize: typography.fontSize.title,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
    marginBottom: spacing.xs,
    lineHeight: 28,
  },
  heroSubtitle: {
    maxWidth: 480,
    fontSize: 14,
    color: colors.subtext,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  heroGreeting: {
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.medium,
    color: colors.subtext,
    marginBottom: spacing.sm,
  },
  heroKicker: {
    display: 'none',
  },
  libraryHeader: {
    padding: spacing.md,
    marginBottom: 6,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  libraryTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  libraryTitle: {
    color: colors.text,
    fontSize: 23,
    fontWeight: typography.fontWeight.black,
    lineHeight: 29,
  },
  libraryCaption: {
    marginTop: spacing.xs,
    color: colors.subtext,
    fontSize: typography.fontSize.small,
    lineHeight: 18,
    fontWeight: typography.fontWeight.medium,
  },
  libraryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.chip,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  libraryBadgeText: {
    marginLeft: 5,
    color: colors.primary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
  },
  searchSuggestions: {
    marginTop: 12,
    marginBottom: 14,
  },
  suggestionSection: {
    marginBottom: 12,
  },
  suggestionTitle: {
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    color: colors.subtext,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0,
  },
  suggestionChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.large,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggestionText: {
    marginLeft: 6,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
    color: colors.text,
  },
  heroStatus: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.xtiny,
    backgroundColor: colors.online,
    marginRight: 6,
  },
  heroStatusText: {
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
  },
  searchContainer: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.input,
    paddingLeft: 14,
    paddingRight: 14,
    marginBottom: 0,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroSearch: {
    backgroundColor: colors.surface,
    shadowColor: colors.disabled,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 1,
  },
  heroSearchInput: {
    color: colors.text,
  },
  heroFooterGrid: {
    marginTop: spacing.md,
    gap: 12,
  },
  heroFooterGridWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  heroMetrics: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  heroMetric: {
    flex: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderRadius: borderRadius.small,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  heroMetricValue: {
    color: colors.text,
    fontSize: typography.fontSize.subtitle,
    fontWeight: typography.fontWeight.bold,
  },
  heroMetricLabel: {
    color: colors.subtext,
    fontSize: typography.fontSize.tiny,
    marginTop: 2,
  },
  dutyPanel: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    borderRadius: borderRadius.small,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningSoft,
  },
  dutyIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.warningSoft,
    marginRight: 10,
  },
  dutyBody: {
    minWidth: 0,
  },
  dutyLabel: {
    color: 'rgba(16,24,40,0.68)',
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.extrabold,
  },
  dutyTitle: {
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
    marginTop: 1,
  },
  dutyMeta: {
    color: 'rgba(16,24,40,0.72)',
    fontSize: typography.fontSize.caption,
    marginTop: 1,
  },
  communityRail: {
    marginTop: 14,
    gap: spacing.sm,
  },
  communityRailWide: {
    flexDirection: 'row',
  },
  communityUpdate: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: borderRadius.small,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  updateDot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.xtiny,
    marginRight: 9,
  },
  updateBody: {
    flex: 1,
    minWidth: 0,
  },
  updateTitle: {
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
  },
  updateMeta: {
    color: colors.subtext,
    fontSize: typography.fontSize.tiny,
    marginTop: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: typography.fontSize.subtitle,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
    letterSpacing: 0.2,
  },
  sectionCaption: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.small,
    marginTop: 3,
    fontWeight: typography.fontWeight.medium,
  },
  libraryHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  headerAction: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: borderRadius.small,
    backgroundColor: colors.primarySoft,
  },
  headerActionActive: {
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  headerActionSolid: {
    backgroundColor: colors.primary,
  },
  headerActionText: {
    fontSize: 14,
    fontWeight: typography.fontWeight.semibold,
    color: colors.primary,
    marginRight: spacing.xs,
  },
  headerActionSolidText: {
    marginLeft: 6,
    color: colors.white,
    fontSize: 14,
    fontWeight: typography.fontWeight.extrabold,
  },
  headerActionTextActive: {
    fontWeight: typography.fontWeight.extrabold,
  },
  disabledButton: {
    opacity: 0.55,
  },
  libraryEntryStack: {
    gap: 10,
  },
  libraryEntryCard: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  libraryEntryUploadCard: {
    backgroundColor: colors.primarySoft,
  },
  libraryEntryIcon: {
    width: 46,
    height: 46,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginRight: 12,
  },
  libraryEntryBody: {
    flex: 1,
    minWidth: 0,
  },
  libraryEntryTitle: {
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
    lineHeight: 21,
  },
  libraryEntryMeta: {
    marginTop: 4,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
  },
  libraryStatsSection: {
    marginTop: 18,
  },
  libraryStatsHeader: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  libraryStatsTitle: {
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
    lineHeight: 21,
  },
  libraryStatsCaption: {
    marginTop: 2,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
  },
  libraryStatsRefresh: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  libraryStatsMessage: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 10,
    borderRadius: borderRadius.small,
    backgroundColor: colors.errorSoft,
  },
  libraryStatsMessageText: {
    flex: 1,
    marginLeft: 7,
    color: colors.errorText,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 18,
  },
  libraryStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  libraryStatCard: {
    width: '48.5%',
    minHeight: 132,
    padding: 12,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  libraryStatIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
  },
  libraryStatValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: typography.fontWeight.black,
    lineHeight: 28,
  },
  libraryStatLabel: {
    marginTop: 2,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 17,
  },
  libraryStatMeta: {
    marginTop: 4,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 16,
  },
  libraryActivityList: {
    marginTop: 12,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 4,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  libraryActivityHeader: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  libraryActivityTitle: {
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  libraryActivityCount: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  libraryActivityRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  libraryActivityDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  libraryActivityIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  libraryActivityBody: {
    flex: 1,
    minWidth: 0,
  },
  libraryActivityName: {
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 18,
  },
  libraryActivityMeta: {
    marginTop: 3,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
  },
  libraryActivityEmpty: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  libraryActivityEmptyText: {
    marginLeft: 7,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
  },
  libraryResultsSection: {
    marginTop: 2,
  },
  libraryResultsSectionWide: {
    marginTop: 0,
  },
  libraryWideWorkbench: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
    marginTop: 8,
  },
  libraryWideTreePanel: {
    width: 308,
    flexShrink: 0,
    padding: 14,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  libraryWideResultsPane: {
    flex: 1,
    minWidth: 0,
  },
  libraryWideTreeHeader: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  libraryWideTreeTitle: {
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
    lineHeight: 21,
  },
  libraryWideTreeCaption: {
    marginTop: 3,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
  },
  libraryTreeAllButton: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  libraryTreeAllButtonActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  libraryTreeAllIcon: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  libraryTreeAllCopy: {
    flex: 1,
    minWidth: 0,
  },
  libraryTreeAllTitle: {
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 18,
  },
  libraryTreeAllMeta: {
    marginTop: 3,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
  },
  libraryTreeGroupList: {
    marginTop: 12,
    gap: 8,
  },
  libraryTreeGroup: {
    borderRadius: borderRadius.button,
  },
  libraryTreeProfessionRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: borderRadius.button,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  libraryTreeProfessionRowActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  libraryTreeProfessionCopy: {
    flex: 1,
    minWidth: 0,
  },
  libraryTreeProfessionName: {
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 18,
  },
  libraryTreeProfessionNameActive: {
    color: colors.primaryDark,
  },
  libraryTreeProfessionMeta: {
    marginTop: 2,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 15,
  },
  libraryTreeSectionList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    paddingTop: 8,
    paddingHorizontal: 4,
  },
  libraryTreeSectionChip: {
    minHeight: 30,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    borderRadius: borderRadius.small,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  libraryTreeSectionChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  libraryTreeSectionText: {
    maxWidth: 170,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 17,
  },
  libraryTreeSectionTextActive: {
    color: colors.white,
  },
  libraryTreeSectionCount: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 15,
  },
  libraryTreeSectionCountActive: {
    color: colors.white,
  },
  libraryQuickFilterPanel: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  libraryQuickFilterTitle: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 17,
    marginBottom: 8,
  },
  libraryQuickFilterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  libraryQuickFilterButton: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: borderRadius.small,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  libraryQuickFilterButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  libraryQuickFilterText: {
    color: colors.primary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 17,
  },
  libraryQuickFilterTextActive: {
    color: colors.white,
  },
  libraryTreeReset: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    borderRadius: borderRadius.small,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  libraryTreeResetText: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 17,
  },
  libraryListMessage: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 11,
    borderRadius: borderRadius.small,
    backgroundColor: colors.errorSoft,
  },
  libraryListMessageText: {
    flex: 1,
    marginLeft: 8,
    color: colors.errorText,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 18,
  },
  libraryListLoading: {
    minHeight: 180,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  libraryListLoadingText: {
    marginTop: 10,
    color: colors.textSecondary,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
  },
  libraryLoadMore: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    borderRadius: borderRadius.button,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  libraryLoadMoreText: {
    marginLeft: 7,
    color: colors.primary,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
  },
  libraryListEnd: {
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  libraryListEndText: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
  },
  libraryGlobalSearchBlock: {
    marginBottom: 14,
    padding: 12,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.light,
  },
  libraryGlobalSearchHeader: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  libraryGlobalSearchTitle: {
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
    lineHeight: 21,
  },
  libraryGlobalSearchMeta: {
    marginTop: 3,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
  },
  libraryGlobalGroup: {
    marginTop: 12,
    gap: 8,
  },
  libraryGlobalSectionLabel: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 17,
  },
  libraryGlobalResultRow: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.background,
  },
  libraryGlobalResultIcon: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  libraryGlobalResultBody: {
    flex: 1,
    minWidth: 0,
  },
  libraryGlobalResultTitle: {
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 21,
  },
  libraryGlobalResultMeta: {
    marginTop: 3,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
  },
  libraryGlobalResultSnippet: {
    marginTop: 4,
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    lineHeight: 18,
  },
  libraryGlobalMessage: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingHorizontal: 10,
    borderRadius: borderRadius.small,
    backgroundColor: colors.primarySoft,
  },
  libraryGlobalMessageText: {
    flex: 1,
    marginLeft: 7,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 18,
  },
  libraryFilterChips: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingBottom: 12,
  },
  libraryFilterChip: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: borderRadius.small,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  libraryFilterChipText: {
    color: colors.primaryDark,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  libraryClearFilters: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  libraryClearFiltersText: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  catalogMessage: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: borderRadius.small,
    backgroundColor: colors.errorSoft,
    marginBottom: 12,
  },
  catalogMessageText: {
    flex: 1,
    color: colors.errorText,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 18,
  },
  professionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  professionCardWide: {
    width: '31.8%',
  },
  homeWorkspace: {
    width: '100%',
  },
  homeWorkspaceWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  homeColumn: {
    minWidth: 0,
  },
  catalogColumn: {
    flex: 0.9,
  },
  documentsColumn: {
    flex: 1.1,
  },
  todayWorkspace: {
    width: '100%',
  },
  todayWorkspaceWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  todayColumn: {
    minWidth: 0,
  },
  todayMainColumn: {
    flex: 1.1,
  },
  todaySideColumn: {
    flex: 0.9,
  },
  taskStack: {
    gap: 10,
  },
  todayTaskCard: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  todayTaskIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  todayTaskBody: {
    flex: 1,
    minWidth: 0,
  },
  todayTaskTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  todayTaskLabel: {
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
  },
  todayTaskAction: {
    color: colors.primary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
  },
  todayTaskTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: typography.fontWeight.black,
    lineHeight: 21,
  },
  todayTaskMeta: {
    marginTop: spacing.xs,
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
  },
  recentAccessRail: {
    gap: 10,
    paddingRight: spacing.md,
    paddingBottom: spacing.xs,
  },
  recentAccessCard: {
    width: 178,
    minHeight: 128,
    padding: 13,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  recentAccessIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  recentAccessTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  recentAccessMeta: {
    marginTop: spacing.sm,
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
  },
  homeAssistCard: {
    padding: 14,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  homeAssistHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  homeAssistIcon: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    marginRight: 10,
  },
  homeAssistText: {
    flex: 1,
    minWidth: 0,
  },
  homeAssistTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: typography.fontWeight.black,
  },
  homeAssistMeta: {
    marginTop: 3,
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
  },
  homePromptItem: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingVertical: 10,
  },
  homePromptText: {
    flex: 1,
    marginLeft: 9,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 18,
  },
  homeUpdateStack: {
    padding: 14,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  homeUpdateItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  homeUpdateDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginTop: 5,
    marginRight: 10,
  },
  homeUpdateBody: {
    flex: 1,
    minWidth: 0,
  },
  homeUpdateTitle: {
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 18,
  },
  homeUpdateMeta: {
    marginTop: spacing.xs,
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
  },
  listCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadows.light,
  },
  documentTableHeader: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  documentTableLabel: {
    width: 190,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.extrabold,
  },
  documentTableMain: {
    flex: 1,
    width: 'auto',
  },
  documentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
  },
  documentRowWide: {
    minHeight: 92,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  docIcon: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  docBody: {
    flex: 1,
  },
  docTitleLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  docTitle: {
    flex: 1,
    fontSize: typography.fontSize.body,
    color: colors.text,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 21,
  },
  versionText: {
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    marginLeft: spacing.sm,
    marginTop: 2,
  },
  docCompactMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  docPathRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  docPathText: {
    flex: 1,
    marginLeft: 5,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
  },
  docSignalRow: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 7,
  },
  docSignalBadge: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    borderRadius: borderRadius.small,
  },
  docSignalText: {
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.extrabold,
  },
  docSignalMeta: {
    flexShrink: 1,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.semibold,
  },
  docStateGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  manageDot: {
    width: 25,
    height: 25,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  docOwner: {
    flex: 1,
    color: colors.subtext,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
  },
  permissionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: borderRadius.small,
    marginLeft: spacing.sm,
  },
  manageBadge: {
    backgroundColor: colors.primarySoft,
  },
  readBadge: {
    backgroundColor: colors.primarySoft,
  },
  permissionText: {
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    marginLeft: spacing.xs,
  },
  libraryEmptyState: {
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.card,
  },
  libraryEmptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  libraryEmptyTitle: {
    marginTop: 15,
    color: colors.text,
    fontSize: 17,
    fontWeight: typography.fontWeight.extrabold,
  },
  libraryEmptyText: {
    maxWidth: 360,
    marginTop: 7,
    color: colors.textSecondary,
    fontSize: typography.fontSize.small,
    lineHeight: 20,
    textAlign: 'center',
  },
  libraryEmptyAction: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.button,
    backgroundColor: colors.primary,
  },
  libraryEmptyActionText: {
    color: colors.white,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
  },
  agentSimplePage: {
    backgroundColor: colors.background,
  },
  agentSimpleContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingTop: Platform.OS === 'ios' ? 50 : 26,
    paddingHorizontal: 20,
    paddingBottom: 118,
  },
  agentSimpleContentWide: {
    maxWidth: 820,
    paddingTop: 34,
    paddingHorizontal: 30,
  },
  agentSimpleHeader: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  agentSimpleBrand: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.smallTitle,
    fontWeight: typography.fontWeight.black,
    lineHeight: 27,
  },
  agentSimpleHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  agentOnlineStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 14,
  },
  agentOnlineDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.secondary,
    marginRight: 7,
  },
  agentOnlineText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  agentMoreButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agentModeSwitch: {
    minHeight: 46,
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: borderRadius.button,
    backgroundColor: colors.surfaceSoft,
    marginTop: 14,
  },
  agentModeOption: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
  },
  agentModeOptionActive: {
    backgroundColor: colors.secondary,
  },
  agentModeOptionText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    marginLeft: 7,
  },
  agentModeOptionTextActive: {
    color: colors.surface,
  },
  agentRecordingError: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.roseSoft,
    borderRadius: borderRadius.input,
    backgroundColor: colors.roseSoft,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  agentRecordingErrorText: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.rose,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 17,
    marginLeft: spacing.sm,
  },
  agentHeroSpace: {
    height: 72,
  },
  agentSimpleTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 23,
    fontWeight: typography.fontWeight.black,
    lineHeight: 31,
    marginBottom: 18,
  },
  agentQuestionBox: {
    minHeight: 128,
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.secondary,
    borderRadius: 17,
    paddingTop: 18,
    paddingLeft: 18,
    paddingRight: 18,
    paddingBottom: 46,
    position: 'relative',
  },
  agentQuestionBoxError: {
    borderColor: colors.rose,
  },
  agentQuestionField: {
    flex: 1,
    minWidth: 0,
    minHeight: 58,
    marginLeft: 13,
    padding: 0,
    paddingRight: 46,
    outlineStyle: 'none',
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 22,
  },
  agentClearButton: {
    position: 'absolute',
    right: 18,
    top: 19,
    width: 32,
    height: 32,
    borderRadius: borderRadius.large,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    zIndex: 2,
  },
  agentQuestionActions: {
    position: 'absolute',
    right: 14,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  agentVoiceQuestionButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondarySoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  agentSendButtonInline: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondary,
  },
  agentSendButton: {
    position: 'absolute',
    right: 16,
    bottom: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondary,
    shadowColor: colors.secondary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 2,
  },
  agentInlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 9,
    paddingHorizontal: spacing.xs,
  },
  agentInlineErrorText: {
    fontFamily: profileFontStack,
    color: colors.rose,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    marginLeft: 6,
  },
  agentDocumentReference: {
    minHeight: 64,
    marginTop: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  agentDocumentReferenceIcon: {
    width: 38,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondarySoft,
  },
  agentDocumentReferenceCopy: {
    flex: 1,
    marginHorizontal: 10,
  },
  agentDocumentReferenceLabel: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
  },
  agentDocumentReferenceTitle: {
    marginTop: 2,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    lineHeight: 17,
    fontWeight: typography.fontWeight.extrabold,
  },
  agentScopeNote: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  agentScopeText: {
    flex: 1,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    marginLeft: spacing.sm,
  },
  agentFieldHero: {
    marginTop: 28,
    padding: spacing.md,
    borderRadius: borderRadius.button,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  agentFieldHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  agentFieldMark: {
    width: 52,
    height: 52,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondarySoft,
  },
  agentFieldHeroCopy: {
    flex: 1,
    minWidth: 0,
    marginLeft: 12,
  },
  agentFieldTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 19,
    fontWeight: typography.fontWeight.black,
  },
  agentFieldCaption: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
    marginTop: 3,
  },
  agentFieldCapabilities: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 18,
  },
  agentFieldCapability: {
    flex: 1,
    minWidth: 0,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  agentFieldCapabilityText: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 9,
    fontWeight: typography.fontWeight.extrabold,
    marginTop: 5,
  },
  agentFieldStartButton: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.secondary,
    paddingHorizontal: 12,
    marginTop: 14,
  },
  agentFieldStartIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  agentFieldStartBody: {
    flex: 1,
    minWidth: 0,
    marginLeft: 11,
  },
  agentFieldStartTitle: {
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
  },
  agentFieldStartMeta: {
    fontFamily: profileFontStack,
    color: 'rgba(255,255,255,0.74)',
    fontSize: 10,
    fontWeight: typography.fontWeight.semibold,
    marginTop: 3,
  },
  agentRecordingDisclosure: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: borderRadius.input,
    backgroundColor: colors.warningSoft,
    padding: 11,
    marginTop: 12,
  },
  agentRecordingDisclosureText: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.warningText,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 16,
    marginLeft: spacing.sm,
  },
  agentFieldUseList: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  agentFieldUseRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.xs,
  },
  agentFieldUseText: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    marginLeft: 11,
  },
  agentCommonTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.subtitle,
    fontWeight: typography.fontWeight.black,
    lineHeight: 24,
    marginTop: 14,
    marginBottom: 7,
  },
  agentCommonList: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  agentCommonRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
  },
  agentCommonRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  agentCommonQuestion: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 21,
    marginHorizontal: 12,
  },
  agentSafetyHeader: {
    marginTop: 18,
    marginBottom: 11,
  },
  agentSafetyHeaderCopy: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  agentSafetyEyebrow: {
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    fontFamily: profileFontStack,
    color: colors.primaryDark,
    fontSize: 10,
    fontWeight: typography.fontWeight.extrabold,
    letterSpacing: 0,
  },
  agentSafetyTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.subtitle,
    fontWeight: typography.fontWeight.black,
    lineHeight: 24,
  },
  agentSafetyCaption: {
    marginTop: 7,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
  },
  agentAccidentList: {
    gap: 18,
    marginTop: 2,
    marginBottom: 10,
  },
  agentSafetyShell: {
    borderRadius: 24,
    backgroundColor: colors.surface,
    shadowColor: shadows.elevated.shadowColor,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.13,
    shadowRadius: 24,
    elevation: 3,
  },
  agentSafetyShellInset: {
    marginLeft: 10,
  },
  agentSafetyCard: {
    borderRadius: 24,
    backgroundColor: colors.surface,
    paddingHorizontal: 0,
    paddingVertical: 0,
    overflow: 'hidden',
  },
  agentAccidentCover: {
    minHeight: 148,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 18,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  agentAccidentTraceLarge: {
    position: 'absolute',
    right: -62,
    bottom: 14,
    width: 190,
    height: 96,
    borderRadius: 92,
    borderWidth: 18,
    borderColor: 'rgba(255,255,255,0.075)',
    transform: [{ rotate: '-24deg' }],
  },
  agentAccidentTraceSmall: {
    position: 'absolute',
    right: -22,
    top: -34,
    width: 170,
    height: 84,
    borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.035)',
    transform: [{ rotate: '-18deg' }],
  },
  agentAccidentCoverTop: {
    minHeight: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
  },
  agentAccidentCoverDate: {
    overflow: 'hidden',
    minHeight: 31,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: 13,
    fontWeight: typography.fontWeight.extrabold,
  },
  agentAccidentCoverTitle: {
    maxWidth: 260,
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: 25,
    fontWeight: typography.fontWeight.black,
    lineHeight: 31,
    marginTop: 18,
  },
  agentAccidentCoverSummary: {
    maxWidth: 292,
    fontFamily: profileFontStack,
    color: 'rgba(255,255,255,0.74)',
    fontSize: 13,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 19,
    marginTop: 8,
  },
  agentAccidentSourceBar: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: colors.primaryDark,
  },
  agentAccidentSourceMark: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    marginRight: 12,
  },
  agentAccidentSourceMarkText: {
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: 12,
    fontWeight: typography.fontWeight.black,
  },
  agentAccidentSourceCopy: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  agentAccidentSourceName: {
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: 14,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 20,
  },
  agentAccidentSourceMeta: {
    fontFamily: profileFontStack,
    color: 'rgba(255,255,255,0.68)',
    fontSize: 11,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 16,
    marginTop: 1,
  },
  agentAccidentDetailButton: {
    minWidth: 68,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  agentAccidentDetailButtonText: {
    fontFamily: profileFontStack,
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: typography.fontWeight.black,
  },
  agentSafetyMetaRow: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  agentSafetyTypePill: {
    minHeight: 24,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 9,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  agentSafetyTypeText: {
    fontFamily: profileFontStack,
    color: colors.primaryDark,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
  },
  agentSafetySource: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
  },
  agentSafetyDate: {
    fontFamily: profileFontStack,
    color: colors.textTertiary,
    fontSize: 10,
    fontWeight: typography.fontWeight.semibold,
  },
  agentSafetyCardTitle: {
    marginTop: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 15,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 21,
  },
  agentSafetySummary: {
    marginTop: 5,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 18,
  },
  agentAccidentMetaFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  agentAccidentSource: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.textTertiary,
    fontSize: 10,
    fontWeight: typography.fontWeight.semibold,
  },
  agentAccidentStatus: {
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.surfaceSoft,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
  },
  agentAccidentDetailOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(10,19,23,0.24)',
  },
  agentAccidentDetailBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  agentAccidentDetailSheet: {
    marginHorizontal: 14,
    marginBottom: Platform.OS === 'ios' ? 24 : 16,
    borderRadius: 24,
    backgroundColor: colors.surface,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 18,
    shadowColor: shadows.elevated.shadowColor,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.2,
    shadowRadius: 30,
    elevation: 8,
  },
  agentAccidentDetailTop: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  agentAccidentDetailPill: {
    minHeight: 30,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
    backgroundColor: colors.primarySoft,
  },
  agentAccidentDetailPillText: {
    fontFamily: profileFontStack,
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: typography.fontWeight.extrabold,
  },
  agentAccidentDetailClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  agentAccidentDetailTitle: {
    marginTop: 10,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 20,
    fontWeight: typography.fontWeight.black,
    lineHeight: 27,
  },
  agentAccidentDetailSummary: {
    marginTop: 8,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 22,
  },
  agentAccidentDetailBlock: {
    marginTop: 14,
    borderRadius: 16,
    backgroundColor: colors.surfaceSoft,
    padding: 13,
  },
  agentAccidentDetailLabel: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 12,
    fontWeight: typography.fontWeight.extrabold,
    marginBottom: 6,
  },
  agentAccidentDetailText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 20,
  },
  agentAccidentDetailSourceRow: {
    marginTop: 13,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  agentAccidentDetailSourceMark: {
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: typography.fontWeight.extrabold,
  },
  agentAccidentDetailSource: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
  },
  agentSafetyFooter: {
    marginTop: 11,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  agentSafetyIssueWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  agentSafetyIssueChip: {
    minHeight: 24,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 9,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  agentSafetyIssueText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
  },
  agentSafetyAskIsland: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    borderRadius: 999,
    paddingLeft: 11,
    paddingRight: 4,
    backgroundColor: colors.primaryDark,
  },
  agentSafetyAskText: {
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: 10,
    fontWeight: typography.fontWeight.extrabold,
    marginRight: 7,
  },
  agentSafetyAskIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  agentLoadingState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 34,
  },
  agentLoadingMark: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondarySoft,
    marginBottom: 18,
  },
  agentLoadingTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.smallTitle,
    fontWeight: typography.fontWeight.black,
  },
  agentLoadingText: {
    maxWidth: 330,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 7,
  },
  agentRecorderPage: {
    paddingTop: Platform.OS === 'ios' ? 44 : 18,
    paddingHorizontal: 20,
    paddingBottom: 22,
  },
  agentRecorderHeader: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  agentRecorderHeaderTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 17,
    fontWeight: typography.fontWeight.black,
  },
  agentRecorderHeaderSpacer: {
    width: 42,
    height: 42,
  },
  agentRecorderStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 12,
  },
  agentRecordingStatus: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.large,
    backgroundColor: colors.roseSoft,
    paddingHorizontal: 12,
  },
  agentRecordingStatusPaused: {
    backgroundColor: colors.warningSoft,
  },
  agentRecordingLiveDot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.xtiny,
    backgroundColor: colors.rose,
    marginRight: 7,
  },
  agentRecordingLiveDotPaused: {
    backgroundColor: colors.warning,
  },
  agentRecordingStatusText: {
    fontFamily: profileFontStack,
    color: colors.rose,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.black,
  },
  agentRecordingStatusTextPaused: {
    color: colors.warningText,
  },
  agentRecordingTimer: {
    fontFamily: profileMonoStack,
    color: colors.text,
    fontSize: 47,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 58,
    marginTop: spacing.lg,
  },
  agentRecordingContext: {
    maxWidth: 330,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  agentWaveform: {
    width: '100%',
    maxWidth: 390,
    height: 92,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 28,
  },
  agentWaveformMuted: {
    opacity: 0.34,
  },
  agentWaveformBar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: colors.secondary,
  },
  agentBackgroundSuccess: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.secondarySoft,
    paddingHorizontal: 11,
    marginTop: spacing.sm,
  },
  agentBackgroundSuccessText: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.extrabold,
    marginLeft: 7,
  },
  agentProcessingMark: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  agentProcessingText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    marginLeft: 9,
  },
  agentRecorderControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 34,
    marginTop: 26,
  },
  agentRecorderSecondaryButton: {
    minWidth: 86,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  agentRecorderSecondaryText: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
    marginLeft: 6,
  },
  agentRecorderStopButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.roseSoft,
    borderWidth: 2,
    borderColor: colors.roseSoft,
  },
  agentRecorderStopSquare: {
    width: 25,
    height: 25,
    borderRadius: 5,
    backgroundColor: colors.rose,
  },
  agentPrivacyBar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.xs,
  },
  agentPrivacyBarText: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 16,
    marginLeft: spacing.sm,
  },
  agentHistoryOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  agentHistoryBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 25, 38, 0.32)',
  },
  agentHistorySheet: {
    width: '100%',
    maxHeight: '78%',
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    ...shadows.heavy,
  },
  agentHistorySheetWide: {
    width: 520,
    alignSelf: 'center',
    borderRadius: borderRadius.xl,
    marginBottom: spacing.xl,
  },
  agentHistoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  agentHistoryKicker: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
  },
  agentHistoryTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.medium,
    fontWeight: typography.fontWeight.black,
    marginTop: 3,
  },
  agentHistoryActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  agentHistoryIconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  agentHistoryError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: borderRadius.input,
    backgroundColor: colors.errorSoft,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  agentHistoryErrorText: {
    flex: 1,
    color: colors.rose,
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
  },
  agentHistoryLoading: {
    minHeight: 180,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  agentHistoryList: {
    maxHeight: 460,
  },
  agentHistoryListContent: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  agentHistoryItem: {
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.input,
    backgroundColor: colors.background,
    padding: spacing.sm,
  },
  agentHistoryItemIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondarySoft,
    marginRight: spacing.sm,
  },
  agentHistoryItemBody: {
    flex: 1,
    minWidth: 0,
  },
  agentHistoryItemTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  agentHistoryItemQuestion: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: typography.fontWeight.medium,
    lineHeight: 16,
    marginTop: 4,
  },
  agentHistoryItemMeta: {
    fontFamily: profileFontStack,
    color: colors.textTertiary,
    fontSize: 10,
    fontWeight: typography.fontWeight.medium,
    marginTop: 5,
  },
  agentHistoryEmpty: {
    minHeight: 180,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  agentHistoryEmptyText: {
    color: colors.textSecondary,
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
  },
  agentRecordingReviewContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingTop: Platform.OS === 'ios' ? 42 : 16,
    paddingHorizontal: 20,
    paddingBottom: 118,
  },
  agentRecordingFileRow: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.input,
    backgroundColor: colors.surface,
    paddingHorizontal: 11,
    marginBottom: 20,
  },
  agentRecordingFileIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.secondarySoft,
  },
  agentRecordingFileBody: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 10,
  },
  agentRecordingFileTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  agentRecordingFileMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 9,
    fontWeight: typography.fontWeight.bold,
    marginTop: spacing.xs,
  },
  agentRecordingReviewSection: {
    width: '100%',
  },
  agentRecordingSummary: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 22,
  },
  agentRecordingFacts: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  agentRecordingFact: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  agentRecordingFactIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: colors.secondarySoft,
  },
  agentRecordingFactBody: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
  },
  agentRecordingFactLabel: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 9,
    fontWeight: typography.fontWeight.bold,
  },
  agentRecordingFactValue: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
    marginTop: 2,
  },
  agentRecordingRiskRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 9,
  },
  agentRecordingRiskNumber: {
    width: 24,
    height: 24,
    borderRadius: borderRadius.card,
    overflow: 'hidden',
    backgroundColor: colors.roseSoft,
    color: colors.rose,
    fontFamily: profileMonoStack,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.black,
    lineHeight: 24,
    textAlign: 'center',
  },
  agentRecordingRiskText: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 17,
    marginLeft: 10,
  },
  agentRecordingActionRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  agentRecordingActionCheck: {
    width: 34,
  },
  agentRecordingActionBody: {
    flex: 1,
    minWidth: 0,
  },
  agentRecordingActionTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
  },
  agentRecordingActionMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 9,
    fontWeight: typography.fontWeight.bold,
    marginTop: 3,
  },
  agentRecordingTranscript: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 21,
  },
  agentRecordingReviewActions: {
    marginTop: 22,
  },
  agentRecordingPrimaryAction: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.secondary,
  },
  agentRecordingPrimaryText: {
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    marginLeft: 7,
  },
  agentRecordingSecondaryActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  agentRecordingSecondaryAction: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 7,
  },
  agentRecordingSecondaryActionText: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
    marginLeft: 5,
  },
  agentAnswerScroll: {
    flex: 1,
  },
  agentAnswerContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingTop: Platform.OS === 'ios' ? 30 : 14,
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  agentAnswerHeader: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  agentAnswerHeaderTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.subtitle,
    fontWeight: typography.fontWeight.black,
  },
  agentRoundIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agentAnswerQuery: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 13,
    marginBottom: 12,
  },
  agentAnswerQueryText: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.bold,
    marginHorizontal: 11,
  },
  agentAnswerSection: {
    width: '100%',
    marginTop: 11,
  },
  agentAnswerSectionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  agentAnswerSectionLabelText: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
    marginLeft: 10,
  },
  agentConclusionPanel: {
    position: 'relative',
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 15,
    overflow: 'hidden',
    ...shadows.subtle,
  },
  agentConclusionRail: {
    width: 3,
    alignSelf: 'stretch',
    borderRadius: 3,
    backgroundColor: colors.secondary,
    marginRight: 12,
  },
  agentAiGeneratedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  agentAiGeneratedText: {
    marginLeft: 5,
    fontSize: 11,
    lineHeight: 15,
    color: colors.textSecondary,
  },
  agentConclusionCopy: {
    flex: 1,
    minWidth: 0,
  },
  agentAnswerLabelCompact: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  agentAnswerLabelIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondarySoft,
  },
  agentAnswerLabelText: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
    marginLeft: 8,
  },
  agentAnswerSectionHeader: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  agentAnswerSectionCount: {
    fontFamily: profileMonoStack,
    color: colors.textTertiary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
  },
  agentConclusionTitle: {
    maxWidth: 650,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.subtitle,
    fontWeight: typography.fontWeight.black,
    lineHeight: 25,
    marginTop: 8,
  },
  agentConclusionBody: {
    maxWidth: 680,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 19,
    marginTop: 6,
  },
  agentAnswerDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 10,
  },
  agentExecutionList: {
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  agentExecutionRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 7,
  },
  agentExecutionRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  agentExecutionNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 11,
    marginTop: 1,
  },
  agentExecutionNumberText: {
    fontFamily: profileMonoStack,
    color: colors.secondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
  },
  agentExecutionCopy: {
    flex: 1,
    minWidth: 0,
  },
  agentExecutionTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  agentExecutionDetail: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
    marginTop: 3,
  },
  agentRiskRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: borderRadius.card,
    backgroundColor: colors.warningSoft,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  agentRiskIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(138, 86, 0, 0.18)',
  },
  agentRiskText: {
    flex: 1,
    fontFamily: profileFontStack,
    color: colors.warningText,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    marginLeft: 10,
  },
  agentSourceList: {
    width: '100%',
  },
  agentSourcePanel: {
    width: '100%',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
  },
  agentSourceRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
  },
  agentSourceRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  agentSourceIcon: {
    width: 32,
    height: 36,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondarySoft,
    marginRight: 11,
  },
  agentSourceCopy: {
    flex: 1,
    minWidth: 0,
    marginRight: spacing.sm,
  },
  agentSourceEmpty: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  agentSourceEmptyText: {
    flex: 1,
    marginLeft: 8,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 17,
  },
  agentSourceName: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 18,
  },
  agentSourceMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    marginTop: spacing.xs,
  },
  agentSourcePassage: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    lineHeight: 18,
    marginTop: spacing.xs,
    paddingLeft: spacing.sm,
    borderLeftWidth: 2,
    borderLeftColor: colors.border,
  },
  agentHighRiskBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.errorSoft,
    borderRadius: borderRadius.card,
    padding: spacing.sm,
    marginTop: spacing.sm,
  },
  agentHighRiskCopy: {
    flex: 1,
  },
  agentHighRiskTitle: {
    fontFamily: profileFontStack,
    color: colors.errorText,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  agentHighRiskText: {
    fontFamily: profileFontStack,
    color: colors.errorText,
    fontSize: typography.fontSize.tiny,
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  agentChecklistGroupTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  agentChecklistItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
  },
  agentChecklistItemText: {
    flex: 1,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    lineHeight: 18,
    marginLeft: spacing.xs,
  },
  agentShowSourcesButton: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  agentShowSourcesText: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    marginRight: 5,
  },
  agentFollowupDock: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  agentFollowupVoice: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  agentFollowupInput: {
    flex: 1,
    minWidth: 0,
    height: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.input,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 15,
    outlineStyle: 'none',
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
  },
  agentFollowupSend: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondary,
    marginLeft: 8,
  },
  agentHeader: {
    borderRadius: borderRadius.card,
    padding: spacing.md,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.disabled,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 2,
  },
  agentHeaderTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  agentIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  agentWorkspace: {
    width: '100%',
  },
  agentWorkspaceWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  agentColumn: {
    flex: 1,
    minWidth: 0,
  },
  agentOrb: {
    width: 50,
    height: 50,
    borderRadius: borderRadius.button,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  agentHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  agentKicker: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: borderRadius.chip,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.primaryDark,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.black,
    marginBottom: 6,
  },
  agentTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: typography.fontWeight.black,
    lineHeight: 30,
  },
  agentSubtitle: {
    maxWidth: 620,
    color: colors.subtext,
    fontSize: typography.fontSize.small,
    lineHeight: 19,
    marginTop: spacing.xs,
  },
  agentLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  agentLiveText: {
    color: colors.primaryDark,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  agentSignalGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 14,
  },
  agentSignal: {
    flex: 1,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 10,
    borderRadius: borderRadius.small,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  agentSignalCopy: {
    flex: 1,
    minWidth: 0,
  },
  agentSignalValue: {
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  agentSignalLabel: {
    color: colors.subtext,
    fontSize: typography.fontSize.tiny,
    marginTop: 2,
  },
  agentModePanel: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 14,
    ...shadows.light,
  },
  agentModeGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  agentModeCard: {
    flex: 1,
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.small,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    gap: 6,
  },
  agentModeText: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
  },
  sourcePanel: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 14,
  },
  sourceTitle: {
    color: colors.text,
    fontWeight: typography.fontWeight.bold,
    fontSize: typography.fontSize.body,
  },
  sourceCaption: {
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    marginTop: 3,
  },
  panelTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  sourceGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  sourceItem: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    borderRadius: borderRadius.small,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sourceValue: {
    color: colors.text,
    fontSize: 17,
    fontWeight: typography.fontWeight.extrabold,
  },
  sourceLabel: {
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    marginTop: 3,
  },
  questionCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 14,
    ...shadows.light,
  },
  inputLabel: {
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.extrabold,
    color: colors.text,
  },
  questionCaption: {
    marginTop: 3,
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
  },
  modelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(53,166,154,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(53,166,154,0.2)',
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  modelPillText: {
    color: colors.secondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    marginLeft: spacing.xs,
  },
  questionInput: {
    minHeight: 120,
    textAlignVertical: 'top',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.small,
    padding: 12,
    fontSize: 16,
    color: colors.text,
    lineHeight: 22,
  },
  queryAssistRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 10,
  },
  queryAssistChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.small,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  queryAssistText: {
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    marginLeft: spacing.xs,
  },
  askButton: {
    minHeight: 46,
    marginTop: 12,
    borderRadius: borderRadius.button,
    backgroundColor: colors.heroDeep,
    shadowColor: colors.heroDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  askButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: typography.fontWeight.extrabold,
    marginLeft: spacing.sm,
  },
  answerCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.card,
    padding: spacing.md,
    marginBottom: 14,
    ...shadows.light,
  },
  answerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  answerHeaderIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.small,
    backgroundColor: colors.warningSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  answerHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  answerTitle: {
    fontSize: 17,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
  },
  answerSubtitle: {
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    marginTop: 3,
  },
  answerStep: {
    flexDirection: 'row',
    marginTop: 11,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: borderRadius.card,
    backgroundColor: colors.primarySoft,
    color: colors.primaryDark,
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: typography.fontWeight.extrabold,
    marginRight: 9,
  },
  answerStepText: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    lineHeight: 21,
  },
  answerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.errorSoft,
    borderWidth: 1,
    borderColor: 'rgba(220,38,38,0.18)',
    borderRadius: borderRadius.small,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 12,
  },
  answerFooterText: {
    marginLeft: 7,
    color: colors.danger,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
  },
  answerSource: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    ...shadows.light,
  },
  answerSourceHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  answerSourceTitle: {
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.extrabold,
  },
  answerSourceText: {
    color: colors.subtext,
    fontSize: typography.fontSize.small,
    lineHeight: 19,
    marginTop: 3,
  },
  sourceStatusBadge: {
    marginLeft: 10,
    borderRadius: borderRadius.small,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  sourceStatusText: {
    color: colors.primary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
  },
  evidenceRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  evidenceRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  evidenceIcon: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  evidenceBody: {
    flex: 1,
    minWidth: 0,
  },
  evidenceTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 19,
  },
  evidenceMeta: {
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    marginTop: 2,
  },
  agentQuickHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  agentQuickCount: {
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
  },
  promptGrid: {
    gap: 10,
  },
  promptChip: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.small,
    paddingHorizontal: 10,
    ...shadows.subtle,
  },
  promptIconBox: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.small,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptText: {
    flex: 1,
    marginLeft: 10,
    marginRight: spacing.sm,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 20,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.large,
    borderWidth: 0,
    padding: 20,
    marginBottom: 18,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 3,
  },
  privateWorkspace: {
    width: '100%',
  },
  privateWorkspaceWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  privateColumn: {
    minWidth: 0,
  },
  privateSideColumn: {
    flex: 0.82,
  },
  privateMainColumn: {
    flex: 1.18,
  },
  profileAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  profileAvatarText: {
    color: colors.white,
    fontSize: 26,
    fontWeight: typography.fontWeight.black,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    color: colors.white,
    fontSize: typography.fontSize.subtitle,
    fontWeight: typography.fontWeight.bold,
  },
  profileMeta: {
    color: 'rgba(255,255,255,0.76)',
    fontSize: typography.fontSize.small,
    marginTop: 3,
  },
  profileAction: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  primaryAction: {
    flex: 1,
    minHeight: 48,
    borderRadius: borderRadius.button,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: typography.fontWeight.extrabold,
    marginLeft: 7,
  },
  secondaryAction: {
    flex: 1,
    minHeight: 48,
    borderRadius: borderRadius.button,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: typography.fontWeight.extrabold,
    marginLeft: 7,
  },
  personalStats: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.input,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  personalStatItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
  },
  personalStatNumber: {
    fontSize: typography.fontSize.title,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
  },
  personalStatLabel: {
    marginTop: 2,
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
  },
  spaceTabs: {
    paddingBottom: 12,
    gap: spacing.sm,
  },
  spaceTab: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
  },
  spaceTabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  spaceTabText: {
    marginLeft: 6,
    color: colors.primary,
    fontWeight: typography.fontWeight.extrabold,
  },
  spaceTabTextActive: {
    color: colors.white,
  },
  spaceDetailCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 14,
    marginBottom: 14,
  },
  spaceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  spaceIcon: {
    width: 50,
    height: 50,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  spaceHeaderText: {
    flex: 1,
  },
  spaceName: {
    fontSize: typography.fontSize.subtitle,
    color: colors.text,
    fontWeight: typography.fontWeight.black,
  },
  spaceMeta: {
    color: colors.subtext,
    fontSize: typography.fontSize.small,
    marginTop: 3,
  },
  nodeList: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  nodeItem: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  nodeBullet: {
    width: 7,
    height: 7,
    borderRadius: borderRadius.xtiny,
    backgroundColor: colors.primary,
    marginRight: 10,
  },
  nodeTextWrap: {
    flex: 1,
  },
  nodeTitle: {
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.extrabold,
  },
  workbenchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  workbenchItem: {
    width: '48%',
    minHeight: 92,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    marginBottom: 10,
  },
  workbenchTitle: {
    marginTop: 10,
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
  },
  privatePage: {
    backgroundColor: colors.background,
  },
  privatePageContent: {
    paddingTop: 18,
    paddingBottom: 130,
  },
  privateStage: {
    width: '100%',
  },
  privateSkeletonLayout: {
    gap: 18,
  },
  privateSkeletonLayoutWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  privateSkeletonHero: {
    minHeight: 258,
    flex: 1.35,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: spacing.lg,
  },
  privateSkeletonPanel: {
    minHeight: 258,
    flex: 0.8,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 22,
  },
  privateSkeletonLineLarge: {
    width: '62%',
    height: 34,
    borderRadius: borderRadius.input,
    backgroundColor: colors.borderSoft,
    marginBottom: spacing.md,
  },
  privateSkeletonLineMedium: {
    width: '46%',
    height: 16,
    borderRadius: borderRadius.input,
    backgroundColor: colors.border,
    marginBottom: 14,
  },
  privateSkeletonLineSmall: {
    width: '32%',
    height: 12,
    borderRadius: borderRadius.small,
    backgroundColor: colors.borderSoft,
    marginBottom: 26,
  },
  privateSkeletonAvatar: {
    position: 'absolute',
    right: 28,
    bottom: 26,
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.borderSoft,
  },
  privateSkeletonRow: {
    height: 52,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  privateHeroSplit: {
    gap: 14,
  },
  privateHeroSplitWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 22,
  },
  privateIdentityPanel: {
    minHeight: 268,
    borderRadius: 18,
    backgroundColor: colors.text,
    borderWidth: 1,
    borderColor: colors.darkBorder,
    padding: spacing.lg,
    overflow: 'hidden',
    shadowColor: colors.mineral,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.11,
    shadowRadius: 36,
    elevation: 3,
  },
  privateIdentityPanelWide: {
    flex: 1.36,
    minHeight: 316,
    padding: 34,
  },
  privateIdentityCopy: {
    maxWidth: 450,
  },
  privateKicker: {
    fontFamily: profileMonoStack,
    color: 'rgba(255,255,255,0.58)',
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    letterSpacing: 0,
    marginBottom: 18,
  },
  privateName: {
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: 39,
    fontWeight: typography.fontWeight.black,
    letterSpacing: 0,
    lineHeight: 48,
  },
  privateMeta: {
    fontFamily: profileFontStack,
    color: 'rgba(255,255,255,0.72)',
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.bold,
    marginTop: 6,
    lineHeight: 22,
  },
  privateRoleLine: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 9,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  privateLiveDot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.xtiny,
    backgroundColor: colors.success,
    marginRight: spacing.sm,
  },
  privateRoleText: {
    fontFamily: profileFontStack,
    color: 'rgba(255,255,255,0.74)',
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 16,
  },
  privatePortraitZone: {
    position: 'absolute',
    right: -18,
    bottom: -20,
    width: 174,
    height: 174,
  },
  privateMonogram: {
    position: 'absolute',
    right: 34,
    bottom: 36,
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.darkMuted,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  privateMonogramText: {
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: 46,
    fontWeight: typography.fontWeight.black,
    lineHeight: 54,
  },
  privateMonogramRing: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 156,
    height: 156,
    borderRadius: 78,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  privateCommandPanel: {
    minHeight: 236,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 20,
    shadowColor: colors.mineral,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.07,
    shadowRadius: 28,
    elevation: 2,
  },
  privateCommandPanelWide: {
    flex: 0.8,
    minHeight: 316,
    padding: spacing.lg,
  },
  privateCommandHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  privatePanelLabel: {
    fontFamily: profileMonoStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.extrabold,
    letterSpacing: 0,
    marginBottom: spacing.xs,
  },
  privatePanelTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 24,
    fontWeight: typography.fontWeight.black,
    lineHeight: 30,
  },
  privateIconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  privateSignalList: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  privateSignalRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
  },
  privateSignalDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  privateSignalIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondarySoft,
    marginRight: 12,
  },
  privateSignalText: {
    flex: 1,
    minWidth: 0,
  },
  privateSignalLabel: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  privateSignalValue: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    marginTop: 2,
  },
  privateMetricLadder: {
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
    gap: spacing.sm,
  },
  privateMetricLine: {
    width: '100%',
    maxWidth: 570,
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  privateMetricLineOffset: {
    alignSelf: 'flex-end',
    maxWidth: 506,
  },
  privateMetricLineShort: {
    maxWidth: 420,
  },
  privateMetricValue: {
    width: 86,
    fontFamily: profileMonoStack,
    color: colors.text,
    fontSize: typography.fontSize.hero,
    fontWeight: typography.fontWeight.black,
    lineHeight: 34,
  },
  privateMetricText: {
    flex: 1,
  },
  privateMetricLabel: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
  },
  privateMetricDetail: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    marginTop: 2,
  },
  privateWorkspace: {
    width: '100%',
    gap: 30,
  },
  privateWorkspaceWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 34,
  },
  privateMainColumn: {
    flex: 1.26,
    minWidth: 0,
  },
  privateSideRail: {
    flex: 0.74,
    minWidth: 0,
    gap: spacing.md,
  },
  privateSectionTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 14,
    marginBottom: 18,
  },
  privateSectionTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 26,
    fontWeight: typography.fontWeight.black,
    lineHeight: 32,
  },
  privateSectionCaption: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 19,
    marginTop: spacing.xs,
  },
  privateTextButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  privateTextButtonText: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
    marginRight: 6,
  },
  privateSpaceTabsScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  privateSpaceTabs: {
    paddingBottom: 18,
    alignItems: 'center',
    gap: 9,
  },
  privateSpaceTab: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 21,
    paddingHorizontal: 13,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.border,
  },
  privateSpaceTabActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  privateSpaceTabText: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    marginLeft: 7,
  },
  privateSpaceTabTextActive: {
    color: colors.surface,
  },
  privateSpacePreview: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: spacing.xs,
    shadowColor: colors.mineral,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.06,
    shadowRadius: 30,
    elevation: 2,
  },
  privateSpacePreviewHead: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  privateSpaceIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  privateSpaceTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  privateSpaceName: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 19,
    fontWeight: typography.fontWeight.black,
    lineHeight: 25,
  },
  privateSpaceMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
    marginTop: 2,
  },
  privateNodeList: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  privateNodeRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
  },
  privateNodeDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  privateNodeIndex: {
    width: 36,
  },
  privateNodeIndexText: {
    fontFamily: profileMonoStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
  },
  privateNodeTitle: {
    flex: 1,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
    lineHeight: 21,
  },
  privateActionStack: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  privateActionItem: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  privateActionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  privateActionText: {
    flex: 1,
    minWidth: 0,
  },
  privateActionTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
    lineHeight: 21,
  },
  privateActionMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
    marginTop: 2,
  },
  privateEmptyState: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    padding: 18,
  },
  privateStateTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
    lineHeight: 21,
    marginTop: 10,
  },
  privateStateText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  privateErrorState: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.rose,
    backgroundColor: colors.roseSoft,
    padding: spacing.md,
  },
  privateErrorTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  privateErrorTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    lineHeight: 20,
  },
  privateErrorText: {
    fontFamily: profileFontStack,
    color: colors.rose,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 17,
    marginTop: 3,
  },
  privateRetryButton: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: borderRadius.large,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.roseSoft,
  },
  privateRetryText: {
    fontFamily: profileFontStack,
    color: colors.rose,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
  },
  privateActivityPanel: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  privateActivityTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 16,
    fontWeight: typography.fontWeight.black,
    lineHeight: 22,
    marginBottom: 6,
  },
  privateActivityRow: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
  },
  privateActivityDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  privateActivityText: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
  },
  privateActivityName: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  privateActivityMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 16,
    marginTop: 2,
  },
  privateSimplePageContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingTop: Platform.OS === 'ios' ? 46 : 20,
    paddingHorizontal: 18,
    paddingBottom: 132,
  },
  privateSimplePageContentWide: {
    maxWidth: 820,
    paddingTop: 30,
    paddingHorizontal: 28,
  },
  privateSimpleIdentity: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  privateSimpleAvatar: {
    width: 58,
    height: 58,
    borderRadius: borderRadius.large,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondary,
    marginRight: 15,
  },
  privateSimpleAvatarText: {
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: typography.fontSize.hero,
    fontWeight: typography.fontWeight.black,
    lineHeight: 35,
  },
  privateSimpleIdentityText: {
    flex: 1,
    minWidth: 0,
  },
  privateSimpleName: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 25,
    fontWeight: typography.fontWeight.black,
    lineHeight: 31,
  },
  privateSimpleMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 20,
    marginTop: 3,
  },
  privateSimpleSettingsIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  privateSimpleSectionTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 21,
    fontWeight: typography.fontWeight.black,
    lineHeight: 28,
  },
  privateResumeCard: {
    minHeight: 160,
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: 18,
    padding: spacing.md,
    marginTop: 10,
    marginBottom: spacing.md,
    shadowColor: colors.mineral,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.07,
    shadowRadius: 26,
    elevation: 2,
  },
  privateResumeIcon: {
    width: 54,
    height: 60,
    borderRadius: borderRadius.card,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondarySoft,
    marginRight: 14,
  },
  privateResumeBody: {
    flex: 1,
    minWidth: 0,
  },
  privateResumeTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.subtitle,
    fontWeight: typography.fontWeight.black,
    lineHeight: 24,
  },
  privateResumeProgress: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
    marginTop: 7,
  },
  privateResumeOwner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 13,
  },
  privateResumeOwnerText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    marginLeft: 6,
  },
  privateResumeButtonRow: {
    alignItems: 'flex-end',
    marginTop: 12,
  },
  privateResumeButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    backgroundColor: colors.secondary,
    paddingHorizontal: spacing.md,
  },
  privateResumeButtonText: {
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    marginRight: 5,
  },
  privateEmptyText: {
    textAlign: 'center',
    paddingVertical: spacing.lg,
    fontSize: typography.fontSize.small,
    color: colors.textSecondary,
  },
  spaceModalSheet: {
    width: '85%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.large,
    padding: spacing.lg,
    shadowColor: shadows.elevated.shadowColor,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  spaceModalTitle: {
    fontSize: 17,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
    marginBottom: spacing.md,
  },
  spaceModalInput: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.button,
    paddingHorizontal: 14,
    fontSize: typography.fontSize.body,
    color: colors.text,
    backgroundColor: colors.background,
    marginBottom: 20,
  },
  spaceModalActions: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  spaceModalDelete: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.roseSoft,
  },
  spaceModalDeleteText: {
    fontSize: 14,
    fontWeight: typography.fontWeight.semibold,
    color: colors.rose,
  },
  spaceModalCancel: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.border,
  },
  spaceModalCancelText: {
    fontSize: 14,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textSecondary,
  },
  spaceModalSave: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    backgroundColor: colors.secondary,
  },
  spaceModalSaveText: {
    fontSize: 14,
    fontWeight: typography.fontWeight.semibold,
    color: colors.white,
  },
  privateTodoSection: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  privateTodoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  privateTodoDot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.xtiny,
    backgroundColor: colors.secondary,
    marginRight: 10,
  },
  privateTodoBody: {
    flex: 1,
    minWidth: 0,
  },
  privateTodoTitle: {
    fontSize: 14,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  privateTodoMeta: {
    fontSize: typography.fontSize.tiny,
    color: colors.textSecondary,
    marginTop: 2,
  },
  privateTodoMore: {
    textAlign: 'center',
    paddingVertical: 12,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
    color: colors.secondary,
  },
  privateSimpleSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  privateSimpleTextAction: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
  },
  privateSimpleTextActionLabel: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
  },
  privateRecentList: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderSoft,
    paddingHorizontal: 2,
    marginBottom: spacing.md,
  },
  privateRecentRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  privateRecentDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  privateRecentIcon: {
    width: 38,
    height: 42,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondarySoft,
    marginRight: 12,
  },
  privateRecentBody: {
    flex: 1,
    minWidth: 0,
    marginRight: spacing.sm,
  },
  privateRecentTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    lineHeight: 20,
  },
  privateRecentMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 16,
    marginTop: 3,
  },
  privateSpaceRail: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: spacing.md,
  },
  privateSpaceRailItem: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingVertical: 5,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  privateSpaceRailItemActive: {
    backgroundColor: colors.secondarySoft,
    borderBottomColor: colors.secondary,
  },
  privateSpaceRailIcon: {
    width: 30,
    height: 30,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: 3,
  },
  privateSpaceRailIconActive: {
    borderColor: colors.border,
  },
  privateSpaceRailName: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
    lineHeight: 17,
    maxWidth: '100%',
  },
  privateSpaceRailCount: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
    marginTop: 3,
  },
  privateSimpleActionRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    marginBottom: 6,
  },
  privateSimpleAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  privateSimpleActionDivider: {
    width: 1,
    marginVertical: 15,
    backgroundColor: colors.borderSoft,
  },
  privateSimpleActionText: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    marginLeft: spacing.sm,
  },
  privateSummaryRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderSoft,
    paddingHorizontal: spacing.sm,
  },
  privateSummaryMetric: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  privateSummaryText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.extrabold,
    marginLeft: spacing.xs,
  },
  privateSummaryDot: {
    color: colors.border,
    fontSize: 16,
    marginHorizontal: 7,
  },
  privateAccountRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  privateAccountText: {
    flex: 1,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    marginLeft: 10,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 720,
    maxHeight: '88%',
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.large,
    borderTopRightRadius: borderRadius.large,
    padding: spacing.md,
    paddingBottom: Platform.OS === 'ios' ? 34 : 18,
  },
  documentModalContent: {
    paddingBottom: Platform.OS === 'ios' ? 34 : 18,
  },
  modalHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalTitleWrap: {
    flex: 1,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: typography.fontWeight.black,
    lineHeight: 22,
  },
  modalMeta: {
    color: colors.subtext,
    marginTop: 3,
    fontSize: typography.fontSize.small,
  },
  modalSummary: {
    color: colors.subtext,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 14,
  },
  modalPathRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingHorizontal: 10,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.small,
    backgroundColor: colors.primarySoft,
  },
  modalPathText: {
    flex: 1,
    marginLeft: 6,
    color: colors.primaryDark,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  modalInfoGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  modalInfoItem: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    borderRadius: borderRadius.small,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  modalInfoLabel: {
    color: colors.subtext,
    fontSize: typography.fontSize.caption,
  },
  modalInfoValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.extrabold,
    marginTop: spacing.xs,
  },
  modalAuthorityPanel: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.small,
    overflow: 'hidden',
  },
  modalAuthorityRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  modalAuthorityRowLast: {
    borderBottomWidth: 0,
  },
  modalAuthorityLabel: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
  },
  modalAuthorityValue: {
    flex: 1,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
    textAlign: 'right',
  },
  modalVersionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginBottom: 7,
  },
  modalVersionTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
  },
  modalVersionCount: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
  },
  modalVersionList: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderSoft,
  },
  modalVersionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
  },
  modalVersionDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  modalVersionDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginTop: 5,
    marginRight: 10,
    backgroundColor: colors.border,
  },
  modalVersionDotActive: {
    backgroundColor: colors.primary,
  },
  modalVersionBody: {
    flex: 1,
  },
  modalVersionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalVersionName: {
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
  },
  modalVersionDate: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.semibold,
  },
  modalVersionNote: {
    marginTop: 3,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    lineHeight: 17,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.md,
  },
  modalPrimaryButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: borderRadius.button,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPrimaryText: {
    color: colors.white,
    fontWeight: typography.fontWeight.black,
    marginLeft: 6,
  },
  modalSecondaryButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: borderRadius.button,
    backgroundColor: colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSecondaryText: {
    color: colors.primary,
    fontWeight: typography.fontWeight.black,
    marginLeft: 6,
  },
  modalAssistActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: 10,
  },
  modalAssistButton: {
    minHeight: 40,
    flexGrow: 1,
    flexBasis: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  modalAssistText: {
    marginLeft: 6,
    color: colors.primary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
  },
  libraryCreateSheet: {
    maxWidth: 680,
    maxHeight: '90%',
  },
  libraryCreateScroll: {
    maxHeight: 560,
  },
  libraryCreateContent: {
    paddingBottom: spacing.sm,
  },
  libraryCreateFilePicker: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: borderRadius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
    marginTop: spacing.sm,
    marginBottom: 14,
  },
  libraryCreateFilePickerSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  libraryCreateFileIcon: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  libraryCreateFileCopy: {
    flex: 1,
    marginLeft: 12,
  },
  libraryCreateFileTitle: {
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
  },
  libraryCreateFileCaption: {
    marginTop: 4,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    lineHeight: 17,
  },
  libraryCreateGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  libraryCreateField: {
    marginBottom: 12,
  },
  libraryCreateFieldHalf: {
    flex: 1,
    minWidth: 0,
  },
  libraryCreateLabel: {
    marginBottom: 7,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.extrabold,
  },
  libraryCreateInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.small,
    backgroundColor: colors.inputBackground,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  libraryCreateTextArea: {
    minHeight: 92,
    lineHeight: 20,
  },
  libraryCreateOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  libraryCreateError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    padding: spacing.sm,
    borderRadius: borderRadius.small,
    backgroundColor: colors.errorSoft,
    marginTop: 2,
  },
  libraryCreateErrorText: {
    flex: 1,
    color: colors.errorText,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 17,
  },
  libraryCreateFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  libraryCreateCancel: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: borderRadius.button,
    backgroundColor: colors.surfaceMuted,
  },
  libraryCreateCancelText: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
  },
  libraryCreateSubmit: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: borderRadius.button,
    backgroundColor: colors.primary,
  },
  libraryCreateSubmitDisabled: {
    backgroundColor: colors.disabled,
  },
  libraryCreateSubmitText: {
    color: colors.white,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  libraryFilterSheet: {
    maxWidth: 620,
    maxHeight: '88%',
  },
  libraryFilterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  libraryFilterTitle: {
    color: colors.text,
    fontSize: typography.fontSize.smallTitle,
    fontWeight: typography.fontWeight.black,
  },
  libraryFilterCaption: {
    marginTop: 3,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
  },
  libraryFilterGroup: {
    marginTop: 14,
  },
  libraryFilterScroll: {
    maxHeight: 520,
  },
  libraryFilterScrollContent: {
    paddingBottom: 4,
  },
  libraryFilterGroupTitle: {
    marginBottom: spacing.sm,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
  },
  libraryFilterOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  libraryFilterOption: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: borderRadius.small,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
  },
  libraryFilterOptionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  libraryFilterOptionText: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  libraryFilterOptionTextActive: {
    color: colors.white,
  },
  libraryFilterFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  libraryFilterReset: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: borderRadius.button,
    backgroundColor: colors.surfaceMuted,
  },
  libraryFilterResetText: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.extrabold,
  },
  libraryFilterApply: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    backgroundColor: colors.primary,
  },
  libraryFilterApplyText: {
    color: colors.white,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
});

export default memo(TabContent);
