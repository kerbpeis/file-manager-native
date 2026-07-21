import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, ScrollView, TouchableOpacity, Alert, Platform, TextInput, BackHandler, useWindowDimensions, Modal, Animated, PanResponder, KeyboardAvoidingView, Keyboard, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, typography, spacing, borderRadius, shadows } from '../constants/theme';
import JSZip from 'jszip';
import Mammoth from 'mammoth';
import XLSX from 'xlsx';
import StorageManager from '../utils/StorageManager';
import InfoGraphicView from './InfoGraphicView';
import {
  createSectionKnowledgePoint,
  deleteSectionKnowledgePoint,
  getDefaultSectionKnowledgePoints,
  loadSectionCategoryConfig,
  loadSectionKnowledgePoints,
  saveSectionCategoryConfig,
  saveSectionKnowledgePoints,
  updateSectionKnowledgePoint,
} from '../services/SectionKnowledgeService';
import {
  AuditLogAPI,
  FileAPI,
  getAuthToken,
  isApiConfigured,
} from '../services/api';
import {
  favoriteSectionGroupToPrivateKnowledge,
  unfavoriteSectionGroupFromPrivateKnowledge,
} from '../services/PrivateKnowledgeService';

// ---- Category meta ----
const CATEGORY_META = {
  '设备':   { icon: 'wrench-outline',            color: '#D97706' },
  '工艺':   { icon: 'sitemap-outline',           color: '#2F855A' },
  '质量':   { icon: 'check-circle-outline',      color: '#1F6F8B' },
  '应急':   { icon: 'alert-circle-outline',      color: '#DC2626' },
  '技术':   { icon: 'cog-outline',               color: '#2563EB' },
  '安全':   { icon: 'shield-check-outline',      color: '#7C3AED' },
  '导入资料': { icon: 'folder-upload-outline',   color: '#0891B2' },
  '未分类': { icon: 'folder-outline',            color: colors.textSecondary },
};
const ALL_META = { icon: 'view-grid-outline', color: colors.primary };
const getCatMeta = (cat) => cat === '全部' ? ALL_META : (CATEGORY_META[cat] || { icon: 'folder-outline', color: colors.textSecondary });
const SYSTEM_CATEGORY = '未分类';
const CATEGORY_COLOR_OPTIONS = ['#2F855A', '#1F6F8B', '#D97706', '#7C3AED', '#DC2626', '#0891B2', '#2563EB', '#64748B'];
const CATEGORY_ICON_OPTIONS = ['folder-outline', 'wrench-outline', 'sitemap-outline', 'check-circle-outline', 'alert-circle-outline', 'shield-check-outline', 'cog-outline', 'folder-upload-outline'];
const normalizeText = (value, fallback = '') => String(value || fallback).trim();
const makeCategoryConfig = (name, index = 0, seed = {}) => {
  const key = normalizeText(name, SYSTEM_CATEGORY) || SYSTEM_CATEGORY;
  const meta = getCatMeta(key);
  const system = Boolean(seed.system || key === SYSTEM_CATEGORY);
  return {
    name: key,
    label: normalizeText(seed.label || seed.displayName || seed.title || key, key),
    icon: seed.icon || meta.icon || CATEGORY_ICON_OPTIONS[index % CATEGORY_ICON_OPTIONS.length],
    color: seed.color || meta.color || CATEGORY_COLOR_OPTIONS[index % CATEGORY_COLOR_OPTIONS.length],
    system,
  };
};
const buildCategoryConfig = (points = [], stored = []) => {
  const byName = new Map();
  const orderedNames = [];
  const push = (rawName, seed = {}) => {
    const name = normalizeText(rawName, SYSTEM_CATEGORY) || SYSTEM_CATEGORY;
    if (!name) return;
    if (!byName.has(name)) orderedNames.push(name);
    byName.set(name, { ...(byName.get(name) || {}), ...seed, name });
  };
  (Array.isArray(stored) ? stored : []).forEach((item) => push(item?.name || item?.category || item?.label, item));
  (Array.isArray(points) ? points : []).forEach((point) => push(point?.category || SYSTEM_CATEGORY));
  push(SYSTEM_CATEGORY, { system: true, ...getCatMeta(SYSTEM_CATEGORY) });
  return orderedNames.map((name, index) => makeCategoryConfig(name, index, byName.get(name)));
};
const sameCategoryConfig = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
const splitTags = (value) => String(value || '').split(/[，,]/).map((item) => item.trim()).filter(Boolean);
const canUseRemoteFiles = () => isApiConfigured() && Boolean(getAuthToken());
const getRemoteSearchFilePointId = (file) => String(
  file?.knowledgePoint?.id
  || file?.knowledgePoint?._id
  || file?.knowledgePointId
  || ''
);
const normalizeRemoteSearchFile = (file) => ({
  ...file,
  id: String(file?.id || file?._id || ''),
  name: file?.name || file?.originalName || '未命名文件',
  type: file?.mimeType || file?.extension || file?.type || 'file',
  size: Number(file?.size || 0),
  date: file?.updatedAt || file?.createdAt || new Date().toISOString(),
  uploadDate: file?.createdAt || file?.updatedAt,
  remote: true,
});

// ---- Helpers ----
const formatFileSize = (bytes) => {
  if (bytes < 1024) return bytes + 'B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + 'KB';
  return (bytes / 1048576).toFixed(1) + 'MB';
};
const getFileDisplayName = (name) => String(name || '未命名资料').replace(/\.[^.]+$/, '');
const getPointFileCount = (point) => { const c = Number(point?.fileCount ?? point?.files?.length ?? 0); return Number.isFinite(c) ? c : 0; };
const getFilesForPoint = (point, today) => {
  if (Array.isArray(point.files) && point.files.length > 0) return point.files;
  const n = Math.max(1, Math.min(getPointFileCount(point) || 3, 4));
  return Array.from({ length: n }).map((_, i) => ({ id: `${point.id}-ph-${i}`, name: `${point.name}资料 ${i+1}`, type: i%2===0?'pdf':'document', size: i%2===0?'2.4MB':'1.2MB', date: point.updatedAt || today }));
};
const sanitizePkg = (v, fb='未命名') => { const c = String(v||fb).replace(/[\\/:*?"<>|]/g,'-').replace(/\s+/g,' ').trim(); return c||fb; };
const AUDIT_ACTION_LABELS = {
  section_categories_updated: '更新分类',
  knowledge_point_created: '新建文件夹',
  knowledge_point_updated: '编辑文件夹',
  knowledge_point_deleted: '删除文件夹',
  file_uploaded: '上传文件',
  file_version_uploaded: '更新版本',
  file_moved: '移动文件',
  file_updated: '编辑文件',
  file_deleted: '删除文件',
};
const AUDIT_ENTITY_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'knowledge_point', label: '文件夹' },
  { id: 'file', label: '文件' },
  { id: 'section_categories', label: '书签' },
];
const getAuditActionLabel = (action) => AUDIT_ACTION_LABELS[action] || action || '操作记录';
const getAuditToneColor = (action = '') => {
  if (action.includes('deleted')) return colors.error;
  if (action.includes('uploaded') || action.includes('created')) return colors.success;
  if (action.includes('moved')) return colors.warning;
  return colors.primary;
};
const formatAuditTime = (value) => {
  if (!value) return '刚刚';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  if (diff >= 0 && diff < 60000) return '刚刚';
  if (diff >= 0 && diff < 3600000) return `${Math.max(1, Math.floor(diff / 60000))} 分钟前`;
  const sameYear = date.getFullYear() === now.getFullYear();
  const pad = (num) => String(num).padStart(2, '0');
  const datePart = sameYear
    ? `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    : `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${datePart} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const SectionRoomPage = ({ profession, department, userDepartment, userSection, canManageFiles, sectionCapabilities, launchIntent, onBack, onKnowledgePointPress, onUpdateKnowledgePoint }) => {
  const { width: vw } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // 使用容器实际宽度判断，避免窗口非最大化时错误触发移动端布局
  const [containerWidth, setContainerWidth] = useState(vw);
  const today = new Date().toISOString().split('T')[0];
  const profName = typeof profession === 'string' ? profession : profession?.name;
  const sectName = typeof department === 'string' ? department : department?.name;
  // 自适应书签栏：窄屏只显图标+角标，宽屏显完整文字
  const bookmarkW = containerWidth < 400 ? 80 : containerWidth < 600 ? 84 : 92;
  const showBookmarkLabel = containerWidth >= 500;

  // ---- Core state ----
  const defaultData = useMemo(() => getDefaultSectionKnowledgePoints({ profession: profName, section: sectName, today }), [profName, sectName, today]);
  const [knowledgePoints, setKnowledgePoints] = useState(defaultData);
  const [isLoading, setIsLoading] = useState(false);
  const [sectionLoadError, setSectionLoadError] = useState('');
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [remoteSearchRetryKey, setRemoteSearchRetryKey] = useState(0);
  const [remoteFileSearch, setRemoteFileSearch] = useState({
    loading: false,
    error: '',
    query: '',
    files: [],
  });
  const [searchFocused, setSearchFocused] = useState(false);
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [showManageMenu, setShowManageMenu] = useState(false);
  const [selectedTool, setSelectedTool] = useState(null);
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [selectedPoints, setSelectedPoints] = useState([]);
  const [showVisualization, setShowVisualization] = useState(false);
  const [mainScrollEnabled, setMainScrollEnabled] = useState(true);
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState('');
  const [auditFilter, setAuditFilter] = useState('all');

  // Bookmark state — 滚动即选
  const [activeCategory, setActiveCategory] = useState(null); // 当前书签；搜索时保留但不参与筛选
  const [activeBookmarkIndex, setActiveBookmarkIndex] = useState(0);
  const bookmarkScrollY = useRef(new Animated.Value(0)).current;
  const bookmarkPanStartY = useRef(0);
  const bookmarkSnapPulse = useRef(new Animated.Value(0)).current;
  const wheelNudgeAnim = useRef(new Animated.Value(0)).current;
  const wheelIndicatorOpacity = useRef(new Animated.Value(0)).current;
  const wheelIndicatorGuideY = useRef(new Animated.Value(0)).current;
  const [wheelEdgeState, setWheelEdgeState] = useState('normal');
  const wheelIndicatorHideTimer = useRef(null);
  const wheelIndicatorGuideAnim = useRef(null);
  const isBookmarkDraggingRef = useRef(false);
  const wheelEdgeStateRef = useRef('normal');
  const hasNudgedWheel = useRef(false);
  const bookmarkLongPressTimer = useRef(null);
  const bookmarkLongPressTriggered = useRef(false);

  const BK_H = 64;
  // 根据滚动位置算出在选中区域（顶部）的书签索引
  const getSelectedIndex = (scrollY) => {
    return Math.round(scrollY / BK_H);
  };

  // Import/Export state
  const [showImportExportModal, setShowImportExportModal] = useState(false);
  const [importExportMode, setImportExportMode] = useState('import');
  const [importStatus, setImportStatus] = useState(null);
  const [exportStatus, setExportStatus] = useState(null);
  const [importProgress, setImportProgress] = useState(0);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportResult, setExportResult] = useState(null);
  const [importErrors, setImportErrors] = useState([]);
  const [importMode, setImportMode] = useState('incremental');
  const [pendingImportFiles, setPendingImportFiles] = useState([]);
  const [uploadTargetMode, setUploadTargetMode] = useState('new');
  const [uploadTargetPointId, setUploadTargetPointId] = useState('');
  const [uploadFolderName, setUploadFolderName] = useState('');
  const [exportScope, setExportScope] = useState('all');
  const [selectedExportKnowledgePoints, setSelectedExportKnowledgePoints] = useState([]);

  // Tag state
  const [showTagModal, setShowTagModal] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState([]);
  const [showTagFilter, setShowTagFilter] = useState(false);
  const [selectedTags, setSelectedTags] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [sectionCategories, setSectionCategories] = useState(() => buildCategoryConfig(defaultData));
  const [categoriesReady, setCategoriesReady] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [categoryModalMode, setCategoryModalMode] = useState('edit');
  const [categoryDraft, setCategoryDraft] = useState({ originalName: '', name: '', icon: 'folder-outline', color: colors.primary, deleteTarget: '' });
  const [groupFormVisible, setGroupFormVisible] = useState(false);
  const [groupFormMode, setGroupFormMode] = useState('create');
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [groupDraft, setGroupDraft] = useState({ name: '', description: '', tags: '', category: SYSTEM_CATEGORY });
  const [groupActionPoint, setGroupActionPoint] = useState(null);
  const [moveCategoryVisible, setMoveCategoryVisible] = useState(false);
  const [moveContext, setMoveContext] = useState(null);
  const [focusedGroupField, setFocusedGroupField] = useState(null);
  const [reorderedCategoryId, setReorderedCategoryId] = useState(null);
  const [batchDeleteConfirmVisible, setBatchDeleteConfirmVisible] = useState(false);
  const [deleteBookmarkVisible, setDeleteBookmarkVisible] = useState(false);
  const [deleteBookmarkDraft, setDeleteBookmarkDraft] = useState({ name: '', deleteTarget: '' });
  const groupNameRef = useRef(null);
  const groupDescriptionRef = useRef(null);
  const groupTagsRef = useRef(null);
  const groupFormScrollRef = useRef(null);
  const consumedLaunchIntentRef = useRef(null);

  const canManage = typeof canManageFiles === 'boolean' ? canManageFiles : Boolean(profName && sectName && userDepartment === profName && userSection === sectName);
  const canCreateGroup = sectionCapabilities?.canCreateGroup ?? canManage;
  const canEditGroup = sectionCapabilities?.canEditGroup ?? canManage;
  const canDeleteGroup = sectionCapabilities?.canDeleteGroup ?? canManage;
  const canUploadFiles = sectionCapabilities?.canUploadFiles ?? canManage;
  const canImportFiles = canCreateGroup && canUploadFiles;
  const canManageBookmarks = canEditGroup;
  const canBatchManageGroups = canEditGroup || canDeleteGroup;
  const todayStr = today;

  // ---- Category grouping ----
  const categoryGroups = useMemo(() => {
    const g = {};
    sectionCategories.forEach((cat) => { if (cat?.name) g[cat.name] = []; });
    knowledgePoints.forEach(p => { const c = p.category || SYSTEM_CATEGORY; if (!g[c]) g[c] = []; g[c].push(p); });
    return g;
  }, [knowledgePoints, sectionCategories]);

  const bookmarkCats = useMemo(() => {
    const configured = sectionCategories.map((cat) => cat.name).filter(Boolean);
    const extras = Object.keys(categoryGroups).filter((cat) => !configured.includes(cat));
    const cats = [...configured, ...extras];
    return cats.length ? cats : [SYSTEM_CATEGORY];
  }, [categoryGroups, sectionCategories]);

  const getSectionCatMeta = React.useCallback((cat) => {
    return sectionCategories.find((item) => item.name === cat) || getCatMeta(cat);
  }, [sectionCategories]);

  const getCategoryLabel = React.useCallback((cat) => {
    return getSectionCatMeta(cat)?.label || cat || SYSTEM_CATEGORY;
  }, [getSectionCatMeta]);

  const selectedBookmarkCat = activeCategory || bookmarkCats[activeBookmarkIndex] || bookmarkCats[0] || SYSTEM_CATEGORY;
  const selectedBookmarkMeta = getSectionCatMeta(selectedBookmarkCat);
  const selectedBookmarkLabel = getCategoryLabel(selectedBookmarkCat);
  const uploadTargetPoints = useMemo(
    () => knowledgePoints.filter((point) => normalizeText(point.category, SYSTEM_CATEGORY) === selectedBookmarkCat),
    [knowledgePoints, selectedBookmarkCat]
  );
  const selectedUploadTargetPoint = useMemo(
    () => uploadTargetPoints.find((point) => String(point.id) === String(uploadTargetPointId)) || null,
    [uploadTargetPointId, uploadTargetPoints]
  );

  useEffect(() => {
    if (uploadTargetMode !== 'existing') return;
    if (!uploadTargetPoints.length) {
      setUploadTargetMode('new');
      setUploadTargetPointId('');
      return;
    }
    if (!uploadTargetPoints.some((point) => String(point.id) === String(uploadTargetPointId))) {
      setUploadTargetPointId(String(uploadTargetPoints[0].id));
    }
  }, [uploadTargetMode, uploadTargetPointId, uploadTargetPoints]);

  const openCategoryModal = React.useCallback((mode = 'edit', cat = activeCategory || bookmarkCats[activeBookmarkIndex] || SYSTEM_CATEGORY) => {
    if (mode === 'edit' && searchKeyword.trim()) {
      Alert.alert('先退出搜索', '搜索时会跨书签展示资料，请先清除搜索后再管理书签。');
      return;
    }
    const target = mode === 'create' ? '' : (cat || SYSTEM_CATEGORY);
    const meta = target ? getSectionCatMeta(target) : { icon: 'folder-outline', color: colors.primary, label: '' };
    setCategoryModalMode(mode);
    setCategoryDraft({
      originalName: target,
      name: mode === 'create' ? '' : (meta.label || target),
      icon: meta.icon || 'folder-outline',
      color: meta.color || colors.primary,
      deleteTarget: '',
    });
    setCategoryModalVisible(true);
  }, [activeBookmarkIndex, activeCategory, bookmarkCats, getSectionCatMeta, searchKeyword]);

  const clampBookmarkIndex = React.useCallback((idx) => {
    if (bookmarkCats.length <= 0) return 0;
    const safeIdx = Number.isFinite(idx) ? idx : 0;
    return Math.max(0, Math.min(safeIdx, bookmarkCats.length - 1));
  }, [bookmarkCats.length]);

  const snapBookmarkToIndex = React.useCallback((idx, { animated = true, updateCategory = true } = {}) => {
    const targetIdx = clampBookmarkIndex(idx);
    const targetY = targetIdx * BK_H;
    setActiveBookmarkIndex(targetIdx);
    const cat = bookmarkCats[targetIdx];
    if (cat && updateCategory) setActiveCategory(cat);
    bookmarkSnapPulse.stopAnimation();
    bookmarkSnapPulse.setValue(0);
    Animated.sequence([
      Animated.timing(bookmarkSnapPulse, {
        toValue: 1,
        duration: 120,
        useNativeDriver: false,
      }),
      Animated.spring(bookmarkSnapPulse, {
        toValue: 0,
        useNativeDriver: false,
        tension: 190,
        friction: 7,
      }),
    ]).start();
    if (animated) {
      Animated.spring(bookmarkScrollY, {
        toValue: targetY,
        useNativeDriver: false,
        tension: 180,
        friction: 24,
      }).start();
    } else {
      bookmarkScrollY.setValue(targetY);
    }
    return targetIdx;
  }, [bookmarkCats, bookmarkScrollY, bookmarkSnapPulse, clampBookmarkIndex]);

  const stopWheelIndicatorGuide = React.useCallback(() => {
    if (wheelIndicatorGuideAnim.current) {
      wheelIndicatorGuideAnim.current.stop();
      wheelIndicatorGuideAnim.current = null;
    }
    wheelIndicatorGuideY.stopAnimation();
    wheelIndicatorGuideY.setValue(0);
  }, [wheelIndicatorGuideY]);

  const getWheelEdgeFeedbackState = React.useCallback((scrollY = activeBookmarkIndex * BK_H) => {
    const maxScrollY = Math.max(0, (bookmarkCats.length - 1) * BK_H);
    if (maxScrollY <= 0) return 'at_edge';
    const y = Math.max(0, Math.min(maxScrollY, Number.isFinite(scrollY) ? scrollY : 0));
    const edgeDistance = Math.min(y, maxScrollY - y);
    if (edgeDistance <= 2) return 'at_edge';
    if (edgeDistance <= BK_H) return 'near_edge';
    return 'normal';
  }, [activeBookmarkIndex, bookmarkCats.length]);

  const setWheelEdgeFeedbackState = React.useCallback((nextState) => {
    const state = nextState === 'at_edge' || nextState === 'near_edge' ? nextState : 'normal';
    if (wheelEdgeStateRef.current === state) return;
    wheelEdgeStateRef.current = state;
    setWheelEdgeState(state);
  }, []);

  const showWheelIndicator = React.useCallback(() => {
    if (searchKeyword.trim() || bookmarkCats.length <= 1) return;
    if (wheelIndicatorHideTimer.current) {
      clearTimeout(wheelIndicatorHideTimer.current);
      wheelIndicatorHideTimer.current = null;
    }
    const currentY = bookmarkScrollY.__getValue?.() ?? bookmarkScrollY._value ?? activeBookmarkIndex * BK_H;
    const edgeState = getWheelEdgeFeedbackState(currentY);
    wheelEdgeStateRef.current = edgeState;
    setWheelEdgeState(edgeState);
    wheelIndicatorOpacity.stopAnimation();
    Animated.timing(wheelIndicatorOpacity, {
      toValue: 0.88,
      duration: 120,
      useNativeDriver: false,
    }).start();
  }, [activeBookmarkIndex, bookmarkCats.length, bookmarkScrollY, getWheelEdgeFeedbackState, searchKeyword, wheelIndicatorOpacity]);

  const hideWheelIndicator = React.useCallback((delay = 450) => {
    if (wheelIndicatorHideTimer.current) clearTimeout(wheelIndicatorHideTimer.current);
    wheelIndicatorHideTimer.current = setTimeout(() => {
      wheelIndicatorOpacity.stopAnimation();
      Animated.timing(wheelIndicatorOpacity, {
        toValue: 0,
        duration: 260,
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished) stopWheelIndicatorGuide();
      });
      wheelIndicatorHideTimer.current = null;
    }, delay);
  }, [stopWheelIndicatorGuide, wheelIndicatorOpacity]);

  const bookmarkPanResponder = React.useMemo(() => {
    const maxScrollY = Math.max(0, (bookmarkCats.length - 1) * BK_H);
    const canPan = () => bookmarkCats.length > 1 && !searchKeyword.trim();
    const canTouchBookmark = () => !searchKeyword.trim() && (bookmarkCats.length > 1 || canManageBookmarks);
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => canTouchBookmark(),
      onMoveShouldSetPanResponderCapture: (_, gesture) => canPan() && Math.abs(gesture.dy) > 2,
      onPanResponderGrant: (evt) => {
        setMainScrollEnabled(false);
        isBookmarkDraggingRef.current = false;
        wheelIndicatorGuideY.setValue(0);
        showWheelIndicator();
        bookmarkLongPressTriggered.current = false;
        const currentY = bookmarkScrollY.__getValue?.() ?? bookmarkScrollY._value ?? 0;
        const touchIndex = clampBookmarkIndex(Math.floor((currentY + evt.nativeEvent.locationY) / BK_H));
        if (canManageBookmarks && !searchKeyword.trim()) {
          bookmarkLongPressTimer.current = setTimeout(() => {
            bookmarkLongPressTriggered.current = true;
            setMainScrollEnabled(true);
            openCategoryModal('edit', bookmarkCats[touchIndex]);
          }, 560);
        }
        bookmarkScrollY.stopAnimation((value) => {
          bookmarkPanStartY.current = value;
        });
      },
      onPanResponderMove: (_, gesture) => {
        if (bookmarkLongPressTimer.current && Math.abs(gesture.dy) > 3) {
          clearTimeout(bookmarkLongPressTimer.current);
          bookmarkLongPressTimer.current = null;
        }
        if (!isBookmarkDraggingRef.current && Math.abs(gesture.dy) > 3) {
          isBookmarkDraggingRef.current = true;
          stopWheelIndicatorGuide();
        }
        if (canPan()) {
          const nextY = Math.max(0, Math.min(maxScrollY, bookmarkPanStartY.current - gesture.dy));
          bookmarkScrollY.setValue(nextY);
          const scrolledBy = nextY - bookmarkPanStartY.current;
          wheelIndicatorGuideY.setValue(Math.max(-84, Math.min(84, scrolledBy * 0.82)));
          setWheelEdgeFeedbackState(getWheelEdgeFeedbackState(nextY));
        }
      },
      onPanResponderRelease: (_, gesture) => {
        setMainScrollEnabled(true);
        if (bookmarkLongPressTimer.current) {
          clearTimeout(bookmarkLongPressTimer.current);
          bookmarkLongPressTimer.current = null;
        }
        if (bookmarkLongPressTriggered.current) {
          bookmarkLongPressTriggered.current = false;
          isBookmarkDraggingRef.current = false;
          hideWheelIndicator(120);
          return;
        }
        const projectedY = bookmarkPanStartY.current - gesture.dy;
        const movedEnough = Math.abs(gesture.dy) > BK_H * 0.22 || Math.abs(gesture.vy) > 0.28;
        const velocityDirection = gesture.vy < -0.28 ? 1 : gesture.vy > 0.28 ? -1 : 0;
        const dragDirection = gesture.dy < 0 ? 1 : gesture.dy > 0 ? -1 : 0;
        const nearestIdx = getSelectedIndex(projectedY);
        const targetIdx = movedEnough
          ? (nearestIdx === activeBookmarkIndex ? activeBookmarkIndex + (velocityDirection || dragDirection) : nearestIdx)
          : activeBookmarkIndex;
        const snappedIdx = clampBookmarkIndex(targetIdx);
        snapBookmarkToIndex(snappedIdx, { animated: true, updateCategory: true });
        setWheelEdgeFeedbackState(getWheelEdgeFeedbackState(snappedIdx * BK_H));
        isBookmarkDraggingRef.current = false;
        hideWheelIndicator(450);
      },
      onPanResponderTerminate: (_, gesture) => {
        setMainScrollEnabled(true);
        if (bookmarkLongPressTimer.current) {
          clearTimeout(bookmarkLongPressTimer.current);
          bookmarkLongPressTimer.current = null;
        }
        bookmarkLongPressTriggered.current = false;
        isBookmarkDraggingRef.current = false;
        bookmarkScrollY.stopAnimation((value) => {
          const snappedIdx = clampBookmarkIndex(Math.round(value / BK_H));
          snapBookmarkToIndex(snappedIdx, { animated: true, updateCategory: true });
          setWheelEdgeFeedbackState(getWheelEdgeFeedbackState(snappedIdx * BK_H));
        });
        hideWheelIndicator(300);
      },
    });
  }, [activeBookmarkIndex, bookmarkCats, bookmarkCats.length, bookmarkScrollY, canManageBookmarks, clampBookmarkIndex, getWheelEdgeFeedbackState, hideWheelIndicator, openCategoryModal, searchKeyword, setWheelEdgeFeedbackState, showWheelIndicator, snapBookmarkToIndex, stopWheelIndicatorGuide]);

  // 初始默认选中第一个书签，并在书签变化后让轮盘与当前书签保持同步。
  useEffect(() => {
    if (bookmarkCats.length <= 0) {
      setActiveBookmarkIndex(0);
      setActiveCategory(null);
      bookmarkScrollY.setValue(0);
      return;
    }

    const idxFromCategory = activeCategory ? bookmarkCats.indexOf(activeCategory) : -1;
    const nextIdx = idxFromCategory >= 0 ? idxFromCategory : clampBookmarkIndex(activeBookmarkIndex);
    if (nextIdx !== activeBookmarkIndex) {
      setActiveBookmarkIndex(nextIdx);
      bookmarkScrollY.setValue(nextIdx * BK_H);
    }
    if (!searchKeyword.trim() && bookmarkCats[nextIdx] && activeCategory !== bookmarkCats[nextIdx]) {
      setActiveCategory(bookmarkCats[nextIdx]);
    }
  }, [bookmarkCats, activeCategory, activeBookmarkIndex, searchKeyword, bookmarkScrollY, clampBookmarkIndex]);

  useEffect(() => {
    let timer = null;
    if (!hasNudgedWheel.current && bookmarkCats.length > 1 && !searchKeyword.trim()) {
      hasNudgedWheel.current = true;
      timer = setTimeout(() => {
        Animated.sequence([
          Animated.timing(wheelNudgeAnim, {
            toValue: 1,
            duration: 190,
            useNativeDriver: false,
          }),
          Animated.timing(wheelNudgeAnim, {
            toValue: -1,
            duration: 240,
            useNativeDriver: false,
          }),
          Animated.spring(wheelNudgeAnim, {
            toValue: 0,
            useNativeDriver: false,
            tension: 150,
            friction: 9,
          }),
        ]).start();
      }, 650);
    }
    return () => {
      if (timer) clearTimeout(timer);
      wheelNudgeAnim.stopAnimation();
      bookmarkSnapPulse.stopAnimation();
      wheelIndicatorOpacity.stopAnimation();
      stopWheelIndicatorGuide();
      if (wheelIndicatorHideTimer.current) clearTimeout(wheelIndicatorHideTimer.current);
      if (bookmarkLongPressTimer.current) clearTimeout(bookmarkLongPressTimer.current);
    };
  }, [bookmarkCats.length, bookmarkSnapPulse, searchKeyword, stopWheelIndicatorGuide, wheelIndicatorOpacity, wheelNudgeAnim]);

  useEffect(() => {
    const query = searchKeyword.trim();
    const resetSearch = { loading: false, error: '', query, files: [] };

    if (!query || !canUseRemoteFiles()) {
      setRemoteFileSearch(resetSearch);
      return undefined;
    }

    let active = true;
    setRemoteFileSearch({ loading: true, error: '', query, files: [] });

    const timer = setTimeout(async () => {
      try {
        const data = await FileAPI.getFiles({
          search: query,
          profession: profName,
          department: sectName,
          limit: 80,
          sortBy: 'updatedAt',
          sortOrder: 'desc',
        });
        if (!active) return;
        setRemoteFileSearch({
          loading: false,
          error: '',
          query,
          files: Array.isArray(data?.files) ? data.files.map(normalizeRemoteSearchFile) : [],
        });
      } catch (error) {
        if (!active) return;
        setRemoteFileSearch({
          loading: false,
          error: error?.message || '后端文件搜索失败',
          query,
          files: [],
        });
      }
    }, 260);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [profName, remoteSearchRetryKey, searchKeyword, sectName]);

  const remoteFileMatchesByPointId = useMemo(() => {
    const grouped = new Map();
    remoteFileSearch.files.forEach((file) => {
      const pointId = getRemoteSearchFilePointId(file);
      if (!pointId) return;
      const current = grouped.get(pointId) || [];
      if (!current.some((item) => String(item.id) === String(file.id))) {
        current.push(file);
      }
      grouped.set(pointId, current);
    });
    return grouped;
  }, [remoteFileSearch.files]);

  const getSearchMatches = React.useCallback((point, rawQuery) => {
    const q = String(rawQuery || '').trim().toLowerCase();
    if (!q) return [];
    const matches = [];
    const add = (type, text) => {
      if (text && !matches.some(m => m.type === type && m.text === text)) matches.push({ type, text });
    };
    if (String(point.name || '').toLowerCase().includes(q)) add('文件夹', point.name);
    const remoteFileHits = remoteFileMatchesByPointId.get(String(point.id)) || [];
    if (remoteFileHits.length > 0) add('后端文件', getFileDisplayName(remoteFileHits[0].name));
    const hitFile = getFilesForPoint(point, todayStr).find(f => String(f.name || '').toLowerCase().includes(q));
    if (hitFile) add('文件名', getFileDisplayName(hitFile.name));
    const hitTag = Array.isArray(point.tags) ? point.tags.find(t => String(t || '').toLowerCase().includes(q)) : null;
    if (hitTag) add('标签', hitTag);
    if (String(point.description || '').toLowerCase().includes(q)) add('资料说明', '说明内容');
    if (String(point.category || '').toLowerCase().includes(q)) add('书签', point.category);
    return matches.slice(0, 3);
  }, [remoteFileMatchesByPointId, todayStr]);

  // ---- Filtered list ----
  const filteredPoints = useMemo(() => {
    let list = knowledgePoints;
    const isSearching = !!searchKeyword.trim();
    if (!isSearching && activeCategory) list = list.filter(p => (p.category||SYSTEM_CATEGORY) === activeCategory);
    if (isSearching) {
      list = list.filter(p => getSearchMatches(p, searchKeyword).length > 0);
    }
    list = [...list].sort((a,b) => {
      if (sortBy === 'name') return sortOrder==='asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      if (sortBy === 'files') return sortOrder==='asc' ? getPointFileCount(a)-getPointFileCount(b) : getPointFileCount(b)-getPointFileCount(a);
      if (sortBy === 'recent') return sortOrder==='asc' ? new Date(a.updatedAt)-new Date(b.updatedAt) : new Date(b.updatedAt)-new Date(a.updatedAt);
      return 0;
    });
    return list;
  }, [knowledgePoints, activeCategory, searchKeyword, sortBy, sortOrder, getSearchMatches]);

  const filteredFileCount = filteredPoints.reduce((sum, p) => sum + (getPointFileCount(p) || getFilesForPoint(p, todayStr).length), 0);
  const visibleAuditLogs = useMemo(() => {
    if (auditFilter === 'all') return auditLogs;
    return auditLogs.filter((log) => log.entityType === auditFilter);
  }, [auditFilter, auditLogs]);

  // ---- Persistence ----
  const saveKPs = React.useCallback(async (pts) => {
    await saveSectionKnowledgePoints(sectName, pts);
  }, [sectName]);

  const loadKPs = React.useCallback(async () => {
    setIsLoading(true);
    let remoteErrorMessage = '';
    try {
      const points = await loadSectionKnowledgePoints(sectName, {
        fallback: defaultData,
        profession: profName,
        section: sectName,
        today,
        onRemoteError: (error) => {
          remoteErrorMessage = error?.message || '后端读取失败';
        },
      });
      setKnowledgePoints(points);
      setSectionLoadError(
        remoteErrorMessage
          ? `后端文件夹读取失败，当前显示本地缓存：${remoteErrorMessage}`
          : ''
      );
    } catch(e) {
      console.warn('科室文件夹读取失败', e);
      setSectionLoadError(e?.message || '科室文件夹读取失败');
    } finally { setIsLoading(false); }
  }, [defaultData, profName, sectName, today]);

  const persistSectionCategories = React.useCallback(async (cats) => {
    await saveSectionCategoryConfig({
      profession: profName,
      section: sectName,
      categories: cats,
    });
  }, [profName, sectName]);

  const loadAuditLogs = React.useCallback(async () => {
    setAuditError('');
    if (!isApiConfigured() || !getAuthToken()) {
      setAuditLogs([]);
      setAuditError('审计记录需要连接后端并登录后查看。');
      return;
    }
    setAuditLoading(true);
    try {
      const data = await AuditLogAPI.getLogs({
        section: sectName,
        limit: 80,
      });
      setAuditLogs(Array.isArray(data?.auditLogs) ? data.auditLogs : []);
    } catch (error) {
      setAuditLogs([]);
      setAuditError(error?.message || '读取操作记录失败');
    } finally {
      setAuditLoading(false);
    }
  }, [sectName]);

  const openAuditLog = React.useCallback(() => {
    setShowAuditLog(true);
    loadAuditLogs();
  }, [loadAuditLogs]);

  useEffect(() => { loadKPs(); }, [loadKPs]);
  useEffect(() => {
    let alive = true;
    const loadCategories = async () => {
      setCategoriesReady(false);
      try {
        const stored = await loadSectionCategoryConfig({
          profession: profName,
          section: sectName,
          fallback: [],
        });
        if (alive) setSectionCategories(buildCategoryConfig(knowledgePoints, stored));
      } catch(e) {
        if (alive) setSectionCategories(buildCategoryConfig(knowledgePoints));
      } finally {
        if (alive) setCategoriesReady(true);
      }
    };
    loadCategories();
    return () => { alive = false; };
  }, [profName, sectName]);
  useEffect(() => {
    if (!categoriesReady) return;
    const merged = buildCategoryConfig(knowledgePoints, sectionCategories);
    if (!sameCategoryConfig(merged, sectionCategories)) setSectionCategories(merged);
  }, [knowledgePoints, categoriesReady, sectionCategories]);
  useEffect(() => {
    if (categoriesReady) persistSectionCategories(sectionCategories);
  }, [sectionCategories, categoriesReady, persistSectionCategories]);
  useEffect(() => { if (Platform.OS==='web') return; const sub = BackHandler.addEventListener('hardwareBackPress', () => { onBack?.(); return true; }); return () => sub.remove(); }, [onBack]);

  const updateKPs = React.useCallback((np) => {
    const arr = typeof np === 'function' ? np(knowledgePoints) : np;
    setKnowledgePoints(arr);
    saveKPs(arr);
    return arr;
  }, [knowledgePoints, saveKPs]);
  const handleUpdateKP = (up) => { updateKPs(prev => prev.map(p => String(p.id)===String(up.id) ? up : p)); };

  // ---- Bookmark switch ----
  // 搜索时跨书签显示，但保留当前书签位置，避免搜索过程误切书签。

  // ---- File operations ----
  const ensureCategory = (name) => {
    const safeName = normalizeText(name, SYSTEM_CATEGORY) || SYSTEM_CATEGORY;
    if (sectionCategories.some((cat) => cat.name === safeName)) return;
    setSectionCategories((prev) => buildCategoryConfig([], [...prev, makeCategoryConfig(safeName, prev.length)]));
  };
  const focusCategory = (name) => {
    const idx = bookmarkCats.indexOf(name);
    if (idx >= 0) snapBookmarkToIndex(idx, { animated: true, updateCategory: true });
    else setActiveCategory(name);
  };
  const groupFieldRefs = {
    name: groupNameRef,
    description: groupDescriptionRef,
    tags: groupTagsRef,
  };
  const groupFieldOrder = ['name', 'description', 'tags'];
  const focusGroupField = (field) => {
    setFocusedGroupField(field);
    const y = field === 'description' ? 68 : field === 'tags' ? 232 : 0;
    setTimeout(() => {
      groupFormScrollRef.current?.scrollTo?.({ y, animated: true });
      groupFieldRefs[field]?.current?.focus?.();
    }, 40);
  };
  const moveGroupFieldFocus = (direction) => {
    const currentIndex = Math.max(0, groupFieldOrder.indexOf(focusedGroupField || 'name'));
    const nextIndex = Math.max(0, Math.min(groupFieldOrder.length - 1, currentIndex + direction));
    focusGroupField(groupFieldOrder[nextIndex]);
  };
  const closeGroupForm = () => {
    Keyboard.dismiss();
    setFocusedGroupField(null);
    setGroupFormVisible(false);
  };
  const selectCategoryForEditing = (cat) => {
    const meta = cat || makeCategoryConfig(SYSTEM_CATEGORY);
    setCategoryModalMode('edit');
    setCategoryDraft({
      originalName: meta.name || SYSTEM_CATEGORY,
      name: meta.label || meta.name || SYSTEM_CATEGORY,
      icon: meta.icon || 'folder-outline',
      color: meta.color || colors.primary,
      deleteTarget: '',
    });
  };
  const startCreateBookmark = () => {
    setCategoryModalMode('create');
    setCategoryDraft({ originalName: '', name: '', icon: 'folder-outline', color: colors.primary, deleteTarget: '' });
    setCategoryModalVisible(true);
  };
  const openDeleteBookmarkFromRail = () => {
    if (searchKeyword.trim()) {
      Alert.alert('先退出搜索', '搜索时会跨书签展示资料，请先清除搜索后再删除书签。');
      return;
    }
    const current = selectedBookmarkCat || SYSTEM_CATEGORY;
    const meta = getSectionCatMeta(current);
    if (!current || meta?.system || current === SYSTEM_CATEGORY) {
      Alert.alert('不能删除', '“未分类”是系统书签，用于接收未归类文件夹。');
      return;
    }
    const count = (categoryGroups[current] || []).length;
    if (count <= 0) {
      const remove = () => removeCategoryByName(current, SYSTEM_CATEGORY);
      if (Platform.OS === 'web') {
        if (window.confirm(`删除书签“${getCategoryLabel(current)}”？该书签为空。`)) remove();
        return;
      }
      Alert.alert('删除书签', `删除“${getCategoryLabel(current)}”？该书签为空。`, [
        { text: '取消', style: 'cancel' },
        { text: '删除书签', style: 'destructive', onPress: remove },
      ]);
      return;
    }
    setDeleteBookmarkDraft({ name: current, deleteTarget: '' });
    setDeleteBookmarkVisible(true);
  };
  const openGroupForm = (mode = 'create', point = null) => {
    const defaultCategory = point?.category || selectedBookmarkCat || SYSTEM_CATEGORY;
    setGroupFormMode(mode);
    setEditingGroupId(point?.id || null);
    setGroupDraft({
      name: point?.name || '',
      description: point?.description || '',
      tags: Array.isArray(point?.tags) ? point.tags.join('，') : '',
      category: defaultCategory,
    });
    setGroupFormVisible(true);
    setFocusedGroupField(null);
  };

  const openImportPanel = React.useCallback(() => {
    const firstTarget = uploadTargetPoints[0];
    setImportExportMode('import');
    setPendingImportFiles([]);
    setImportErrors([]);
    setImportStatus(null);
    setImportProgress(0);
    setUploadTargetMode(firstTarget ? 'existing' : 'new');
    setUploadTargetPointId(firstTarget ? String(firstTarget.id) : '');
    setUploadFolderName(`上传资料 ${today}`);
    setShowImportExportModal(true);
  }, [today, uploadTargetPoints]);

  useEffect(() => {
    if (!launchIntent?.id || consumedLaunchIntentRef.current === launchIntent.id) return;
    consumedLaunchIntentRef.current = launchIntent.id;
    setSearchQuery('');
    setSearchKeyword('');
    setSelectedPoints([]);
    setIsBatchMode(false);
    setShowManageMenu(false);
    setGroupActionPoint(null);

    if (launchIntent.type === 'create-group') {
      if (!canCreateGroup) {
        Alert.alert('权限不足', '当前账号没有在本科室新建文件夹的权限。');
        return;
      }
      setTimeout(() => openGroupForm('create'), 80);
      return;
    }

    if (launchIntent.type === 'import-files') {
      if (canUploadFiles && (canCreateGroup || uploadTargetPoints.length > 0)) {
        setTimeout(openImportPanel, 80);
        return;
      }
      if (canUploadFiles) {
        Alert.alert('请选择文件夹', '当前账号可上传文件，但不能新建文件夹。请先由管理员创建文件夹。');
        return;
      }
      Alert.alert('权限不足', '当前账号没有在本科室上传资料的权限。');
    }
  }, [launchIntent?.id, launchIntent?.type, canCreateGroup, canUploadFiles, openImportPanel, uploadTargetPoints.length]);

  const saveGroupForm = async () => {
    Keyboard.dismiss();
    if (groupFormMode === 'create' && !canCreateGroup) {
      Alert.alert('权限不足', '当前账号没有在本科室新建文件夹的权限。');
      return;
    }
    if (groupFormMode !== 'create' && !canEditGroup) {
      Alert.alert('权限不足', '当前账号没有编辑本科室文件夹的权限。');
      return;
    }
    const name = normalizeText(groupDraft.name);
    if (!name) { Alert.alert('提示', '请填写文件夹名称'); return; }
    const category = normalizeText(groupDraft.category, selectedBookmarkCat || SYSTEM_CATEGORY) || SYSTEM_CATEGORY;
    const meta = getSectionCatMeta(category);
    ensureCategory(category);
    const tags = splitTags(groupDraft.tags);

    setIsLoading(true);
    try {
      if (groupFormMode === 'create') {
        const np = {
          id: Date.now(),
          name,
          description: normalizeText(groupDraft.description, '已生效文件夹。'),
          fileCount: 0,
          icon: meta.icon || 'folder-outline',
          profession: profName,
          department: sectName,
          section: sectName,
          category,
          tags,
          color: meta.color || colors.primary,
          createdAt: today,
          updatedAt: today,
          files: [],
        };
        const savedPoint = await createSectionKnowledgePoint(np, {
          profession: profName,
          section: sectName,
        });
        updateKPs(prev => [savedPoint, ...prev]);
        closeGroupForm();
        setGroupDraft({ name: '', description: '', tags: '', category: SYSTEM_CATEGORY });
        focusCategory(category);
        Alert.alert('添加成功', `文件夹已加入「${getCategoryLabel(category)}」`);
        return;
      }

      const currentPoint = knowledgePoints.find((point) => String(point.id) === String(editingGroupId));
      if (!currentPoint) throw new Error('未找到要编辑的文件夹');
      const draftPoint = {
        ...currentPoint,
        name,
        description: normalizeText(groupDraft.description, currentPoint.description || ''),
        tags,
        category,
        color: currentPoint.color || meta.color,
        updatedAt: today,
      };
      const savedPoint = await updateSectionKnowledgePoint(draftPoint);
      updateKPs(prev => prev.map((point) => String(point.id) === String(editingGroupId) ? {
        ...point,
        ...savedPoint,
        files: savedPoint.files?.length ? savedPoint.files : point.files,
      } : point));
      closeGroupForm();
      setGroupActionPoint(null);
      focusCategory(category);
    } catch (error) {
      Alert.alert(groupFormMode === 'create' ? '添加失败' : '保存失败', error?.message || '请稍后重试。');
    } finally {
      setIsLoading(false);
    }
  };
  const saveCategory = async () => {
    const draftName = normalizeText(categoryDraft.name);
    if (!draftName) { Alert.alert('提示', '请填写书签名称'); return; }
    const originalName = categoryDraft.originalName;
    const isSystem = originalName === SYSTEM_CATEGORY;
    const nextName = isSystem ? SYSTEM_CATEGORY : draftName;
    const exists = sectionCategories.some((cat) => cat.name === nextName && cat.name !== originalName);
    if (exists) { Alert.alert('名称重复', '已经存在同名书签'); return; }
    if (categoryModalMode === 'create') {
      const nextConfig = makeCategoryConfig(nextName, sectionCategories.length, {
        label: draftName,
        icon: categoryDraft.icon,
        color: categoryDraft.color,
      });
      setSectionCategories((prev) => [...prev, nextConfig]);
      setCategoryModalVisible(false);
      setTimeout(() => focusCategory(nextName), 0);
      return;
    }
    if (!isSystem && originalName !== nextName) {
      const renamedPoints = knowledgePoints
        .filter((point) => (point.category || SYSTEM_CATEGORY) === originalName)
        .map((point) => ({ ...point, category: nextName, updatedAt: today }));
      setIsLoading(true);
      try {
        await Promise.all(renamedPoints.map(updateSectionKnowledgePoint));
      } catch (error) {
        setIsLoading(false);
        Alert.alert('保存失败', error?.message || '请稍后重试。');
        return;
      }
      setIsLoading(false);
    }
    setSectionCategories((prev) => prev.map((cat) => cat.name === originalName ? {
      ...cat,
      name: nextName,
      label: draftName,
      icon: categoryDraft.icon,
      color: categoryDraft.color,
      system: cat.system || isSystem,
    } : cat));
    if (!isSystem && originalName !== nextName) {
      updateKPs(prev => prev.map((point) => (point.category || SYSTEM_CATEGORY) === originalName ? { ...point, category: nextName, updatedAt: today } : point));
    }
    setCategoryModalVisible(false);
    setActiveCategory(nextName);
    setTimeout(() => focusCategory(nextName), 0);
  };
  const moveCategoryByName = (name, direction) => {
    const originalName = name;
    const currentMeta = sectionCategories.find((cat) => cat.name === originalName);
    if (currentMeta) selectCategoryForEditing(currentMeta);
    setSectionCategories((prev) => {
      const currentIndex = prev.findIndex((cat) => cat.name === originalName);
      const targetIndex = currentIndex + direction;
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const [current] = next.splice(currentIndex, 1);
      next.splice(targetIndex, 0, current);
      setReorderedCategoryId(originalName);
      setTimeout(() => setReorderedCategoryId(null), 900);
      setTimeout(() => snapBookmarkToIndex(targetIndex, { animated: true, updateCategory: true }), 0);
      return next;
    });
  };
  const removeCategoryByName = async (originalName, target = SYSTEM_CATEGORY) => {
    const safeTarget = target || SYSTEM_CATEGORY;
    const movedPoints = knowledgePoints
      .filter((point) => (point.category || SYSTEM_CATEGORY) === originalName)
      .map((point) => ({ ...point, category: safeTarget, updatedAt: today }));
    setIsLoading(true);
    try {
      await Promise.all(movedPoints.map(updateSectionKnowledgePoint));
    } catch (error) {
      setIsLoading(false);
      Alert.alert('删除书签失败', error?.message || '请稍后重试。');
      return;
    }
    setIsLoading(false);
    setSectionCategories((prev) => prev.filter((cat) => cat.name !== originalName));
    updateKPs(prev => prev.map((point) => (point.category || SYSTEM_CATEGORY) === originalName ? { ...point, category: safeTarget, updatedAt: today } : point));
    setCategoryModalVisible(false);
    setDeleteBookmarkVisible(false);
    setTimeout(() => focusCategory(safeTarget), 0);
  };
  const confirmDeleteBookmarkFromRail = () => {
    const originalName = deleteBookmarkDraft.name;
    if (!originalName || originalName === SYSTEM_CATEGORY) {
      Alert.alert('不能删除', '“未分类”是系统书签，用于接收未归类文件夹。');
      return;
    }
    const count = (categoryGroups[originalName] || []).length;
    const target = deleteBookmarkDraft.deleteTarget && deleteBookmarkDraft.deleteTarget !== originalName ? deleteBookmarkDraft.deleteTarget : '';
    if (count > 0 && !target) {
      Alert.alert('请选择迁移目标', '删除非空书签前，需要先选择接收这些文件夹的目标书签。');
      return;
    }
    removeCategoryByName(originalName, target || SYSTEM_CATEGORY);
  };
  const toggleBM = () => { if(!canBatchManageGroups){setSelectedPoints([]);return;} const nx=!isBatchMode; setIsBatchMode(nx); if(!nx)setSelectedPoints([]); };
  const togglePSel = (id) => setSelectedPoints(prev => prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  const isPSel = (id) => selectedPoints.includes(id);
  const toggleVisSel = () => {
    const vids = filteredPoints.map(p=>p.id);
    const all = vids.length>0 && vids.every(id=>selectedPoints.includes(id));
    if(all) setSelectedPoints(prev=>prev.filter(id=>!vids.includes(id)));
    else setSelectedPoints(prev=>Array.from(new Set([...prev,...vids])));
  };
  const requestBatchDelete = () => {
    if(!canDeleteGroup||selectedPoints.length===0)return;
    setBatchDeleteConfirmVisible(true);
  };
  const confirmBatchDelete = async () => {
    if (!canDeleteGroup) {
      setBatchDeleteConfirmVisible(false);
      Alert.alert('权限不足', '当前账号没有删除本科室文件夹的权限。');
      return;
    }
    const perf = async () => {
      const selectedIdSet = new Set(selectedPoints.map(String));
      const deletingPoints = knowledgePoints.filter(p=>selectedIdSet.has(String(p.id)));
      setIsLoading(true);
      try {
        await Promise.all(deletingPoints.map(deleteSectionKnowledgePoint));
        const up = knowledgePoints.filter(p=>!selectedIdSet.has(String(p.id)));
        setKnowledgePoints(up); await saveKPs(up); setSelectedPoints([]); setIsBatchMode(false);
        setBatchDeleteConfirmVisible(false);
        Alert.alert('成功',`已删除 ${knowledgePoints.length-up.length} 个文件夹`);
      } catch (error) {
        Alert.alert('删除失败', error?.message || '请稍后重试。');
      } finally {
        setIsLoading(false);
      }
    };
    await perf();
  };
  const handleManage = (tool) => {
    setShowManageMenu(false); setSelectedTool(tool);
    if(tool==='add'){
      if (!canCreateGroup) { Alert.alert('权限不足', '当前账号没有在本科室新建文件夹的权限。'); return; }
      openGroupForm('create');setTimeout(()=>setSelectedTool(null),2000);return;
    }
    if(tool==='import'){
      if (!canUploadFiles) { Alert.alert('权限不足', '当前账号没有在本科室上传资料的权限。'); return; }
      if (!canCreateGroup && uploadTargetPoints.length === 0) { Alert.alert('请选择文件夹', '当前账号可上传文件，但不能新建文件夹。请先由管理员创建文件夹。'); return; }
      openImportPanel();setTimeout(()=>setSelectedTool(null),2000);return;
    }
    if(tool==='chart'){setShowVisualization(true);setTimeout(()=>setSelectedTool(null),2000);}
  };
  const showFavoriteResult = (result, targetLabel = '资料') => {
    if (result?.remoteStatus === 'failed') {
      Alert.alert('同步失败', `本地已更新，后端同步失败：${result.remoteError || targetLabel}`);
      return;
    }
    if (['removed', 'missing'].includes(result?.status)) {
      Alert.alert('已取消收藏', `「${targetLabel}」已从“我的 / 常用资料”移除。`);
      return;
    }
    if (result?.status === 'exists') {
      Alert.alert('已收藏', `「${targetLabel}」已在“我的 / 常用资料”中。`);
      return;
    }
    if (result?.status === 'updated') {
      Alert.alert('已加入常用资料', `「${targetLabel}」已加入“我的 / 常用资料”。`);
      return;
    }
    if (result?.status === 'created') {
      Alert.alert('收藏成功', `已将「${targetLabel}」收藏到“我的 / 常用资料”。`);
      return;
    }
    Alert.alert('收藏失败', result?.message || '请稍后重试。');
  };
  const favoriteGroup = async (point) => {
    if (!point) return;
    try {
      const nextFavorited = !point.isFavorited;
      const action = nextFavorited ? favoriteSectionGroupToPrivateKnowledge : unfavoriteSectionGroupFromPrivateKnowledge;
      const result = await action(point, {
        professionName: profName,
        sectionName: sectName,
        department: sectName,
      });
      if (result?.status !== 'error') {
        updateKPs(prev => prev.map((item) => (
          String(item.id) === String(point.id) ? { ...item, isFavorited: nextFavorited } : item
        )));
      }
      showFavoriteResult(result, point.name || '文件夹');
    } catch (error) {
      Alert.alert('收藏失败', error?.message || '请稍后重试。');
    }
  };
  const openGroupActions = (point) => {
    if (!canEditGroup && !canDeleteGroup) return;
    setGroupActionPoint(point);
  };
  const deleteGroup = (point) => {
    if (!canDeleteGroup) { Alert.alert('权限不足', '当前账号没有删除本科室文件夹的权限。'); return; }
    if (!point) return;
    const remove = async () => {
      setIsLoading(true);
      try {
        await deleteSectionKnowledgePoint(point);
        updateKPs(prev => prev.filter((item) => String(item.id) !== String(point.id)));
        setGroupActionPoint(null);
      } catch (error) {
        Alert.alert('删除失败', error?.message || '请稍后重试。');
      } finally {
        setIsLoading(false);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`删除文件夹“${point.name}”？`)) remove();
      return;
    }
    Alert.alert('删除文件夹', `确认删除“${point.name}”？`, [
      { text: '取消', style: 'cancel' },
      { text: '删除', style: 'destructive', onPress: remove },
    ]);
  };
  const openMoveCategory = (mode = 'single', point = null) => {
    if (!canEditGroup) { Alert.alert('权限不足', '当前账号没有迁移本科室文件夹的权限。'); return; }
    const pointIds = mode === 'batch'
      ? selectedPoints
      : (point?.id ? [point.id] : groupActionPoint?.id ? [groupActionPoint.id] : []);
    if (!pointIds.length) return;
    setMoveContext({
      mode,
      pointIds,
      title: mode === 'batch' ? `迁移 ${pointIds.length} 个文件夹` : `迁移「${point?.name || groupActionPoint?.name || '文件夹'}」`,
    });
    setGroupActionPoint(null);
    setMoveCategoryVisible(true);
  };
  const closeMoveCategory = () => {
    setMoveCategoryVisible(false);
    setMoveContext(null);
  };
  const moveGroupsToCategory = async (category) => {
    if (!canEditGroup) { Alert.alert('权限不足', '当前账号没有迁移本科室文件夹的权限。'); return; }
    const target = normalizeText(category, SYSTEM_CATEGORY);
    const ids = moveContext?.pointIds || [];
    if (!ids.length) { closeMoveCategory(); return; }
    ensureCategory(target);
    const idSet = new Set(ids.map(String));
    const movingPoints = knowledgePoints
      .filter((point) => idSet.has(String(point.id)))
      .map((point) => ({ ...point, category: target, updatedAt: today }));
    setIsLoading(true);
    try {
      const savedPoints = await Promise.all(movingPoints.map(updateSectionKnowledgePoint));
      const savedById = new Map(savedPoints.map((point) => [String(point.id), point]));
      updateKPs(prev => prev.map((point) => {
        if (!idSet.has(String(point.id))) return point;
        return {
          ...point,
          ...(savedById.get(String(point.id)) || {}),
          category: target,
          updatedAt: today,
        };
      }));
      closeMoveCategory();
      setGroupActionPoint(null);
      if (moveContext?.mode === 'batch') {
        setSelectedPoints([]);
        setIsBatchMode(false);
      }
      focusCategory(target);
    } catch (error) {
      Alert.alert('迁移失败', error?.message || '请稍后重试。');
    } finally {
      setIsLoading(false);
    }
  };

  // ---- File import logic ----
  const checkCompat = (fn) => { const ext = fn.toLowerCase().substring(fn.lastIndexOf('.')); return ['.pdf','.docx','.md','.csv','.xlsx'].includes(ext); };
  const selectFiles = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type:'*/*', multiple:true, copyToCacheDirectory:true });
      if(r.canceled||!r.assets?.length)return;
      const sup = r.assets.filter(f=>checkCompat(f.name)); const unsup = r.assets.filter(f=>!checkCompat(f.name));
      setPendingImportFiles(sup); setImportStatus(null); setImportProgress(0);
      setImportErrors(unsup.length>0?[`暂不支持：${unsup.map(f=>f.name).join('、')}`]:[]);
    } catch(e) { setImportStatus('error'); setImportErrors([e.message||'无法打开文件选择器']); }
  };
  const importFiles = async () => {
    if(pendingImportFiles.length===0){Alert.alert('请选择文件','可一次选择多个 PDF、Word、Markdown、CSV 或 Excel 文件');return;}
    if(!canUploadFiles){Alert.alert('权限不足','当前账号没有在本科室上传资料的权限。');return;}
    const isExistingTarget = uploadTargetMode === 'existing';
    if(!isExistingTarget && !canCreateGroup){Alert.alert('权限不足','当前账号不能新建文件夹，请选择已有文件夹后再上传。');return;}
    if (isExistingTarget && !selectedUploadTargetPoint) {
      Alert.alert('请选择文件夹', '请选择一个已有文件夹，或切换为新建文件夹后再上传。');
      return;
    }
    setImportStatus(canUseRemoteFiles() ? 'uploading' : 'processing'); setImportProgress(12);
    const importedAt = new Date().toISOString().split('T')[0];
    const category = selectedBookmarkCat || SYSTEM_CATEGORY;
    const targetName = isExistingTarget
      ? selectedUploadTargetPoint.name
      : normalizeText(uploadFolderName, `上传资料 ${importedAt}`);
    const basePoint = {
      id: Date.now(),
      name: targetName,
      description: `一次上传 ${pendingImportFiles.length} 个文件`,
      category,
      tags: ['上传资料'],
      fileCount: pendingImportFiles.length,
      icon: 'folder-upload-outline',
      profession: profName,
      department: sectName,
      section: sectName,
      createdAt: importedAt,
      updatedAt: importedAt,
      files: [],
    };

    try {
      if (canUseRemoteFiles()) {
        const savedPoint = isExistingTarget
          ? selectedUploadTargetPoint
          : await createSectionKnowledgePoint(basePoint, {
              profession: profName,
              section: sectName,
            });
        const uploadedFiles = [];
        const failedFiles = [];

        for (let index = 0; index < pendingImportFiles.length; index += 1) {
          const asset = pendingImportFiles[index];
          try {
            const result = await FileAPI.uploadFile(asset, {
              knowledgePointId: savedPoint.id,
              visibility: savedPoint.visibility || 'department',
              tags: ['上传资料'],
            });
            if (result?.file) uploadedFiles.push(normalizeRemoteSearchFile(result.file));
          } catch (error) {
            failedFiles.push(asset.name || `文件 ${index + 1}`);
          }
          setImportProgress(20 + Math.round(((index + 1) / pendingImportFiles.length) * 70));
        }

        if (uploadedFiles.length === 0 && failedFiles.length > 0) {
          if (!isExistingTarget && savedPoint?.remote) {
            await deleteSectionKnowledgePoint(savedPoint).catch(() => {});
          }
          throw new Error(`文件上传失败：${failedFiles.join('、')}`);
        }

        const currentFiles = Array.isArray(savedPoint.files) ? savedPoint.files : [];
        const nextPoint = {
          ...savedPoint,
          files: [...currentFiles, ...uploadedFiles],
          fileCount: (Number(savedPoint.fileCount ?? currentFiles.length) || 0) + uploadedFiles.length,
          updatedAt: new Date().toISOString(),
        };
        const persistedPoint = await updateSectionKnowledgePoint(nextPoint).catch(() => nextPoint);
        updateKPs(prev => isExistingTarget
          ? prev.map((item) => String(item.id) === String(persistedPoint.id) ? persistedPoint : item)
          : [persistedPoint, ...prev.filter((item) => String(item.id) !== String(persistedPoint.id))]
        );
        setImportProgress(100);
        setImportStatus('completed');
        setPendingImportFiles([]);
        setTimeout(() => {
          const suffix = failedFiles.length ? `，${failedFiles.length} 个文件失败` : '';
          Alert.alert('上传完成', `已将 ${uploadedFiles.length} 个文件上传到「${persistedPoint.name}」${suffix}`);
          setShowImportExportModal(false);
        }, 650);
        return;
      }

      const localFiles = pendingImportFiles.map((f,i)=>({id:`${isExistingTarget ? selectedUploadTargetPoint.id : basePoint.id}-file-${Date.now()}-${i}`,name:f.name,type:f.mimeType||f.type||'file',size:formatFileSize(f.size||0),uri:f.uri,sourceFile:Platform.OS==='web'?f.file:undefined,date:importedAt}));
      const np = isExistingTarget
        ? {
            ...selectedUploadTargetPoint,
            files: [...(Array.isArray(selectedUploadTargetPoint.files) ? selectedUploadTargetPoint.files : []), ...localFiles],
            fileCount: (Number(selectedUploadTargetPoint.fileCount ?? selectedUploadTargetPoint.files?.length ?? 0) || 0) + localFiles.length,
            updatedAt: importedAt,
          }
        : {
            ...basePoint,
            files: localFiles,
            fileCount: localFiles.length,
          };
      StorageManager.saveFilesForKnowledgePoint(np.id, np.files);
      updateKPs(prev=>isExistingTarget ? prev.map((point) => String(point.id) === String(np.id) ? np : point) : [np,...prev]); setImportProgress(100); setImportStatus('completed');
      setPendingImportFiles([]);
      setTimeout(()=>{Alert.alert('上传完成',`已将 ${localFiles.length} 个文件加入「${np.name}」`);setShowImportExportModal(false);},650);
    } catch (error) {
      setImportStatus('error');
      setImportErrors([error?.message || '上传失败，请稍后重试']);
    }
  };
  const handleImportFolder = () => {
    if(!canImportFiles){Alert.alert('权限不足','当前账号需要同时具备新建文件夹和上传文件权限。');return;}
    const fi = document.createElement('input'); fi.type='file'; fi.multiple=true; fi.webkitdirectory=true; fi.directory=true;
    fi.onchange = async (e) => {
      const files = Array.from(e.target.files);
      if(files.length===0)return; setImportStatus('uploading'); setImportProgress(10);
      try {
        const fm = new Map();
        files.forEach((f,i)=>{const rp=f.webkitRelativePath; const fn=rp.split('/')[0]; if(!fm.has(fn))fm.set(fn,[]); fm.get(fn).push(f); setImportProgress(10+Math.round((i+1)/files.length*40));});
        if(fm.size===0){Alert.alert('提示','未找到有效的文件夹');setImportStatus(null);return;}
        setImportProgress(60);
        const remoteImport = canUseRemoteFiles();
        const modeText = remoteImport ? '增量上传（后端安全模式）' : (importMode==='incremental'?'增量上传':'全量上传（将覆盖现有数据）');
        if(!window.confirm(`确认上传\n\n文件夹数量：${fm.size} 个\n总文件数：${files.length} 个\n上传模式：${modeText}\n\n是否继续？`)){setImportStatus(null);return;}
        const category = selectedBookmarkCat || SYSTEM_CATEGORY;
        if (remoteImport) {
          setImportStatus('uploading');
          const createdPoints = [];
          const failedFolders = [];
          let uploadedCount = 0;
          let processedCount = 0;

          for (const [folderName, folderFiles] of fm.entries()) {
            const basePoint = {
              id: Date.now() + processedCount,
              name: folderName,
              description: `从文件夹 ${folderName} 上传的资料`,
              category,
              tags: ['上传', '文件夹'],
              fileCount: folderFiles.length,
              icon: folderFiles.length > 1 ? 'folder-upload-outline' : 'file-document-outline',
              department: sectName,
              profession: profName,
              section: sectName,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              files: [],
            };
            let savedPoint = null;
            const uploadedFiles = [];
            try {
              savedPoint = await createSectionKnowledgePoint(basePoint, {
                profession: profName,
                section: sectName,
              });
              const failedFileNames = [];
              for (const file of folderFiles) {
                try {
                  const result = await FileAPI.uploadFile(file, {
                    knowledgePointId: savedPoint.id,
                    visibility: savedPoint.visibility || 'department',
                    tags: ['上传', '文件夹'],
                  });
                  if (result?.file) {
                    uploadedFiles.push(normalizeRemoteSearchFile(result.file));
                    uploadedCount += 1;
                  }
                } catch (error) {
                  failedFileNames.push(file.name || '未命名文件');
                }
                processedCount += 1;
                setImportProgress(20 + Math.round((processedCount / files.length) * 72));
              }
              if (uploadedFiles.length === 0 && failedFileNames.length > 0) {
                throw new Error(`文件上传失败：${failedFileNames.join('、')}`);
              }
              if (failedFileNames.length > 0) {
                failedFolders.push(`${folderName}（${failedFileNames.length} 个文件失败）`);
              }
              createdPoints.push({
                ...savedPoint,
                files: uploadedFiles,
                fileCount: uploadedFiles.length,
                updatedAt: new Date().toISOString(),
              });
            } catch (error) {
              failedFolders.push(folderName);
              if (savedPoint?.remote && uploadedFiles.length === 0) {
                await deleteSectionKnowledgePoint(savedPoint).catch(() => {});
              }
            }
          }

          if (createdPoints.length === 0) throw new Error(`文件夹上传失败：${failedFolders.join('、') || '没有文件上传成功'}`);
          updateKPs(prev => [...createdPoints, ...prev.filter((item) => !createdPoints.some((point) => String(point.id) === String(item.id)))]);
          setImportProgress(100); setImportStatus('completed');
          setTimeout(()=>{Alert.alert('上传完成',`已上传 ${createdPoints.length} 个文件夹、${uploadedCount} 个文件${failedFolders.length?`，${failedFolders.length} 个文件夹失败`:''}`);setImportStatus(null);setImportProgress(0);setShowImportExportModal(false);},500);
          return;
        }

        setImportProgress(90);
        const fkps = []; let idx=0;
        fm.forEach((fl,fn)=>{fkps.push({id:Date.now()+idx,name:fn,description:`从文件夹 ${fn} 上传的资料`,category,tags:['上传','文件夹'],fileCount:fl.length,icon:fl.length>1?'folder':'file-document',department,profession:profName,section:'',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),files:fl.map((f,fi)=>({id:Date.now()+idx*1000+fi,name:f.name,type:f.type.split('/')[1]||'file',size:formatFileSize(f.size),date:today}))});idx++;});
        updateKPs(prev=>importMode==='full'?fkps:[...prev,...fkps]);
        fkps.forEach(p=>{if(p.files?.length)StorageManager.saveFilesForKnowledgePoint(p.id,p.files);});
        setImportProgress(100); setImportStatus('completed');
        setTimeout(()=>{Alert.alert('上传完成',`已上传 ${fm.size} 个文件夹到「${getCategoryLabel(category)}」。`);setImportStatus(null);setImportProgress(0);},500);
      } catch(er){setImportStatus('error');Alert.alert('错误',`上传失败：${er.message}`);setImportStatus(null);}
    };
    fi.click();
  };

  // ---- Export logic ----
  const readExportFile = async (file) => {
    if(Platform.OS==='web'&&file?.sourceFile)return{data:file.sourceFile,options:{}};
    if(!file?.uri)return null;
    if(Platform.OS==='web'){const resp=await fetch(file.uri);if(!resp.ok)throw new Error(`无法读取 ${file.name}`);return{data:await resp.blob(),options:{}};}
    const b64=await FileSystem.readAsStringAsync(file.uri,{encoding:FileSystem.EncodingType.Base64});return{data:b64,options:{base64:true}};
  };
  const getExportPoints = () => exportScope==='all'?knowledgePoints:knowledgePoints.filter(p=>selectedExportKnowledgePoints.includes(p.id));
  const toggleExpSel = (pid) => setSelectedExportKnowledgePoints(prev=>prev.includes(pid)?prev.filter(id=>id!==pid):[...prev,pid]);
  const isExpSel = (pid) => selectedExportKnowledgePoints.includes(pid);
  const exportPkg = async () => {
    const eps = getExportPoints();
    if(eps.length===0){Alert.alert('请选择资料','请至少选择一个文件夹进行打包');return;}
    setExportStatus('processing');setExportProgress(4);setExportResult(null);
    try{
      const zip=new JSZip();const et=new Date();const pn=`${sanitizePkg(profName)}-${sanitizePkg(sectName)}-资料包-${et.toISOString().slice(0,10)}.zip`;
      const mf={profession:profName,section:sectName,exportedAt:et.toISOString(),groupCount:eps.length,groups:[]};
      let rfc=0,ifc=0,ufc=0;
      zip.file('导出说明.txt',[`${profName} / ${sectName} 资料包`,`导出时间：${et.toLocaleString('zh-CN')}`,'目录结构：每个文件夹包含资料信息、可读取的原文件'].join('\n'));
      for(let pi=0;pi<eps.length;pi+=1){
        const p=eps[pi];const pfn=`${String(pi+1).padStart(2,'0')}-${sanitizePkg(p.name)}`;const pf=zip.folder(pfn);
        const fls=getFilesForPoint(p,todayStr);const pm={id:p.id,name:p.name,description:p.description||'',category:p.category||'',tags:p.tags||[],createdAt:p.createdAt||'',updatedAt:p.updatedAt||'',files:[]};
        for(let fi=0;fi<fls.length;fi+=1){
          const f=fls[fi];const sfn=`${String(fi+1).padStart(2,'0')}-${sanitizePkg(f.name,`文件-${fi+1}`)}`;rfc+=1;let avail=false;
          try{const ef=await readExportFile(f);if(ef){pf.file(`原文件/${sfn}`,ef.data,ef.options);ifc+=1;avail=true;}}catch(fer){avail=false;}
          if(!avail){ufc+=1;pf.file(`缺失原文件说明/${sfn}.txt`,`原型数据只保存了文件索引，未保存该文件的二进制内容。\n文件名：${f.name}\n记录大小：${f.size||'未知'}\n记录日期：${f.date||'未知'}`);}
          pm.files.push({name:f.name,type:f.type||'',size:f.size||'',date:f.date||'',originalIncluded:avail});
        }
        pf.file('资料信息.json',JSON.stringify(pm,null,2));mf.groups.push(pm);
        setExportProgress(Math.min(58,8+Math.round(((pi+1)/eps.length)*50)));
      }
      zip.file('资料目录.json',JSON.stringify(mf,null,2));
      if(Platform.OS==='web'){
        const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}},({percent})=>setExportProgress(58+Math.round(percent*0.4)));
        const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=pn;document.body.appendChild(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),1500);
        setExportResult({platform:'web',fileName:pn,message:`已提交到浏览器下载，文件名：${pn}`,includedFileCount:ifc,requestedFileCount:rfc,unavailableFileCount:ufc});
      }else{
        const b64=await zip.generateAsync({type:'base64',compression:'DEFLATE',compressionOptions:{level:6}},({percent})=>setExportProgress(58+Math.round(percent*0.4)));
        if(!FileSystem.cacheDirectory)throw new Error('无法访问手机临时存储目录');
        const fu=`${FileSystem.cacheDirectory}${pn}`;await FileSystem.writeAsStringAsync(fu,b64,{encoding:FileSystem.EncodingType.Base64});
        const sa=await Sharing.isAvailableAsync();if(!sa)throw new Error('当前设备不支持系统分享');
        setExportResult({platform:Platform.OS,fileName:pn,message:'资料包已生成，正在打开系统分享面板',includedFileCount:ifc,requestedFileCount:rfc,unavailableFileCount:ufc,fileUri:fu});
        await Sharing.shareAsync(fu,{mimeType:'application/zip',dialogTitle:'保存或分享资料包',UTI:'com.pkware.zip-archive'});
      }
      setExportProgress(100);setExportStatus('completed');
    }catch(er){setExportStatus('error');setExportResult({platform:Platform.OS,fileName:'',message:er.message||'资料包生成失败'});}
  };

  // Tag
  const addTag = () => { if(tagInput.trim()){setTags(prev=>[...prev,tagInput.trim()]);setTagInput('');} };
  const removeTag = (t) => setTags(prev=>prev.filter(x=>x!==t));
  const saveTags = () => { setShowTagModal(false); };
  const toggleTagSel = (t) => setSelectedTags(prev=>prev.includes(t)?prev.filter(x=>x!==t):[...prev,t]);
  const clearTagFilter = () => setSelectedTags([]);
  const applyTagFilter = () => { setShowTagFilter(false); };

  const vfl = vw >= 720 ? 4 : 3;
  const isSearching = !!searchKeyword.trim();
  const bookmarkTrackY = Animated.multiply(bookmarkScrollY, -1);

  const manageActions = [
    canCreateGroup ? { id:'add', title:'新建文件夹', caption:`添加到「${selectedBookmarkLabel}」`, icon:'folder-plus-outline' } : null,
    canUploadFiles ? { id:'import', title:'上传资料', caption:canCreateGroup ? `上传到「${selectedBookmarkLabel}」文件夹` : '上传到已有文件夹', icon:'folder-upload-outline' } : null,
  ].filter(Boolean);

  const sortLabel = sortBy === 'name' ? '名称' : sortBy === 'recent' ? '最近' : '文件';
  const cycleSort = () => {
    if (sortBy === 'name') {
      setSortBy('recent');
      setSortOrder('desc');
    } else if (sortBy === 'recent') {
      setSortBy('files');
      setSortOrder('desc');
    } else {
      setSortBy('name');
      setSortOrder('asc');
    }
  };
  const wheelNudgeStyle = {
    transform: [
      {
        translateY: wheelNudgeAnim.interpolate({
          inputRange: [-1, 0, 1],
          outputRange: [-4, 0, 4],
        }),
      },
    ],
  };
  const wheelFiberTrackColor = colors.primaryDark;
  const wheelSliderHeight = wheelEdgeState === 'at_edge' ? 26 : wheelEdgeState === 'near_edge' ? 32 : 38;
  const wheelIndicatorGuideOffset = wheelIndicatorGuideY.interpolate({
    inputRange: [-84, 0, 84],
    outputRange: [-84, 0, 84],
    extrapolate: 'clamp',
  });
  const wheelIndicatorStyle = {
    opacity: wheelIndicatorOpacity,
    shadowColor: wheelFiberTrackColor,
    transform: [{ translateY: wheelIndicatorGuideOffset }],
  };
  const wheelSliderThumbStyle = {
    height: wheelSliderHeight,
    backgroundColor: wheelFiberTrackColor,
    shadowColor: wheelFiberTrackColor,
  };
  const deleteBookmarkCount = (categoryGroups[deleteBookmarkDraft.name] || []).length;
  const deleteBookmarkTargets = sectionCategories.filter((cat) => cat.name !== deleteBookmarkDraft.name);
  const deleteBookmarkLabel = getCategoryLabel(deleteBookmarkDraft.name);

  return (
    <View style={s.ct} onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}>
      {/* Top bar */}
      <View style={[s.tb,{paddingTop:Platform.OS==='web'?12:insets.top+10}]}>
        <TouchableOpacity style={s.tbBack} onPress={onBack} activeOpacity={0.72}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={colors.text} />
          <Text style={s.tbBackLbl} numberOfLines={1}>{profName||'上级'}</Text>
        </TouchableOpacity>
        <View style={s.tbCenter}>
          <Text style={s.tbEyebrow}>资料库 / {profName||'专业'}</Text>
          <Text style={s.tbTitle}>{sectName}</Text>
        </View>
        <TouchableOpacity style={s.tbSearch} onPress={()=>{setSearchExpanded(v=>!v);if(searchExpanded){setSearchQuery('');setSearchKeyword('');}}}>
          <MaterialCommunityIcons name="magnify" size={22} color={colors.text} />
        </TouchableOpacity>
      </View>

      {showVisualization ? (
        <View style={{flex:1,padding:16}}>
          <InfoGraphicView items={knowledgePoints} />
          <TouchableOpacity style={s.vizBack} onPress={()=>setShowVisualization(false)}><Text style={s.vizBackT}>返回列表</Text></TouchableOpacity>
        </View>
      ) : (
        <View style={s.ws}>
          {/* Search */}
          {searchExpanded && (
            <View style={s.sr}><View style={[s.siw,{borderColor:searchFocused?colors.primary:colors.border}]}>
              <TextInput style={s.si} placeholder="搜索资料..." placeholderTextColor={colors.textSecondary} value={searchQuery} onChangeText={t=>{setSearchQuery(t);setSearchKeyword(t);}} onFocus={()=>setSearchFocused(true)} onBlur={()=>setSearchFocused(false)} autoFocus />
              {searchQuery.length>0 && <TouchableOpacity onPress={()=>{setSearchQuery('');setSearchKeyword('');}}><MaterialCommunityIcons name="close-circle" size={18} color={colors.textSecondary} /></TouchableOpacity>}
            </View></View>
          )}

          {/* Summary */}
          <View style={s.su}>
            <View style={[s.suIco,{backgroundColor:colors.primary+'16'}]}><MaterialCommunityIcons name="folder-open" size={20} color={colors.primary} /></View>
            <Text style={s.suTxt} numberOfLines={1}>
              {isSearching
                ? `搜索 · ${filteredPoints.length} 个结果${remoteFileSearch.loading ? ' · 同步文件索引' : remoteFileSearch.files.length ? ` · 命中 ${remoteFileSearch.files.length} 个文件` : ''}`
                : `${selectedBookmarkLabel} · ${filteredPoints.length} 个文件夹 · ${filteredFileCount} 份文件`}
            </Text>
            {remoteFileSearch.loading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
          </View>

          {/* Main: bookmark bar with scroll-to-select + content */}
          <View style={s.dl}>
            <View style={[s.bb, { width: bookmarkW, backgroundColor: colors.surfaceSoft }]}>
              {/* Bookmark wheel */}
              <View style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                <Animated.View
                  style={[
                    s.wheelSelectedSlot,
                    {
                      top: 13,
                      height: BK_H - 26,
                      borderColor: colors.borderSoft,
                      backgroundColor: 'rgba(255,255,255,0.62)',
                    },
                  ]}
                  pointerEvents="none"
                />
                <Animated.View style={[s.wheelFiberIndicator, wheelIndicatorStyle]} pointerEvents="none">
                  <Animated.View style={[s.wheelSliderThumb, wheelSliderThumbStyle]}>
                    <View style={s.wheelSliderThumbCore} />
                  </Animated.View>
                </Animated.View>
                <View
                  style={[s.wheelScroll, isSearching && s.wheelScrollPaused]}
                  {...(!isSearching ? bookmarkPanResponder.panHandlers : {})}
                >
                  <Animated.View style={[s.wheelTrack, { transform: [{ translateY: bookmarkTrackY }, ...(wheelNudgeStyle.transform || [])] }]}>
                    {bookmarkCats.map((cat, i) => {
                      const label = getCategoryLabel(cat);
                      const act = i === activeBookmarkIndex && !isSearching;
                      const inputRange = [
                        (i - 2) * BK_H,
                        (i - 1) * BK_H,
                        i * BK_H,
                        (i + 1) * BK_H,
                        (i + 2) * BK_H,
                      ];
                      const opacity = bookmarkScrollY.interpolate({
                        inputRange,
                        outputRange: [0.32, 0.62, 1, 0.64, 0.34],
                        extrapolate: 'clamp',
                      });
                      const translateX = bookmarkScrollY.interpolate({
                        inputRange,
                        outputRange: [5, 2, 0, 2, 5],
                        extrapolate: 'clamp',
                      });
                      const translateY = bookmarkScrollY.interpolate({
                        inputRange,
                        outputRange: [-3, -1, 0, 1, 3],
                        extrapolate: 'clamp',
                      });
                      const fontSize = bookmarkScrollY.interpolate({
                        inputRange: [(i - 0.82) * BK_H, i * BK_H, (i + 0.82) * BK_H],
                        outputRange: showBookmarkLabel ? [11, 15, 11] : [14, 22, 14],
                        extrapolate: 'clamp',
                      });
                      const lineHeight = bookmarkScrollY.interpolate({
                        inputRange: [(i - 0.82) * BK_H, i * BK_H, (i + 0.82) * BK_H],
                        outputRange: showBookmarkLabel ? [15, 19, 15] : [18, 25, 18],
                        extrapolate: 'clamp',
                      });
                      const activePulseScale = act ? bookmarkSnapPulse.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 1.045],
                      }) : 1;
                      const displayLabel = showBookmarkLabel ? label : (label.length <= 2 ? label : label.slice(0, 2));
                      const labelBaseStyle = showBookmarkLabel ? s.bkLbl : s.bkLblShort;
                      return (
                        <Animated.View
                          key={cat}
                          style={[s.bkWrap, { opacity, transform: [{ translateX }, { translateY }, { scale: activePulseScale }] }]}
                        >
                          <View style={s.bk} pointerEvents="none">
                            <View style={[s.bkTextStack, showBookmarkLabel ? s.bkTextStackFull : s.bkTextStackShort]}>
                              <Animated.Text
                                style={[
                                  labelBaseStyle,
                                  { color: colors.text, fontSize, lineHeight },
                                ]}
                                numberOfLines={1}
                              >
                                {displayLabel}
                              </Animated.Text>
                            </View>
                          </View>
                        </Animated.View>
                      );
                    })}
                  </Animated.View>
                </View>
	                <View style={s.wheelFadeTop} pointerEvents="none" />
	                <View style={s.wheelFadeBottom} pointerEvents="none" />
	              </View>
	              {canManageBookmarks && (
	                <View style={s.bookmarkManageDock}>
	                  <TouchableOpacity
	                    style={[s.bookmarkManageButton, s.bookmarkManageButtonDelete, selectedBookmarkCat === SYSTEM_CATEGORY && s.bookmarkManageButtonDisabled]}
	                    activeOpacity={0.72}
	                    onPress={openDeleteBookmarkFromRail}
	                  >
	                    <MaterialCommunityIcons name="minus" size={19} color={selectedBookmarkCat === SYSTEM_CATEGORY ? colors.textDisabled : colors.error} />
	                  </TouchableOpacity>
	                  <TouchableOpacity
	                    style={s.bookmarkManageButton}
	                    activeOpacity={0.72}
	                    onPress={startCreateBookmark}
	                  >
	                    <MaterialCommunityIcons name="plus" size={20} color={colors.primary} />
	                  </TouchableOpacity>
	                </View>
	              )}
	            </View>
            <View style={s.ca}>
              <ScrollView style={{flex:1}} showsVerticalScrollIndicator={false} contentContainerStyle={{padding:14,paddingBottom:140}}>
                <View style={s.sh}>
                  {isSearching ? (
                    <Text style={s.shT} numberOfLines={1}>搜索结果</Text>
                  ) : activeCategory ? (
                    <>
                      <View style={[s.shDot,{backgroundColor:getSectionCatMeta(activeCategory).color}]} />
                      <Text style={s.shT} numberOfLines={1}>{getCategoryLabel(activeCategory)}</Text>
                    </>
                  ) : (
                    <Text style={s.shT} numberOfLines={1}>资料</Text>
                  )}
                  <Text style={s.shC}>{filteredPoints.length} 个文件夹</Text>
                  {canManageBookmarks && (
                    <TouchableOpacity style={s.shManageBtn} onPress={() => openCategoryModal('edit', selectedBookmarkCat)} activeOpacity={0.72}>
                      <MaterialCommunityIcons name="folder-cog-outline" size={13} color={colors.primary} />
                      <Text style={s.shManageText}>管理</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={s.shAuditBtn} onPress={openAuditLog} activeOpacity={0.72}>
                    <MaterialCommunityIcons name="history" size={13} color={colors.textSecondary} />
                    <Text style={s.shAuditText}>记录</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={s.shSortBtn} onPress={cycleSort} activeOpacity={0.72}>
                    <MaterialCommunityIcons name="sort-variant" size={13} color={colors.textSecondary} />
                    <Text style={s.shSortText}>{sortLabel}</Text>
                  </TouchableOpacity>
                </View>
                {sectionLoadError ? (
                  <View style={s.syncNotice}>
                    <View style={s.syncNoticeIcon}>
                      <MaterialCommunityIcons name="cloud-alert-outline" size={18} color={colors.warning} />
                    </View>
                    <View style={s.syncNoticeBody}>
                      <Text style={s.syncNoticeTitle}>已切换到本地缓存</Text>
                      <Text style={s.syncNoticeText} numberOfLines={2}>{sectionLoadError}</Text>
                    </View>
                    <TouchableOpacity
                      style={[s.syncRetry, isLoading && s.syncRetryDisabled]}
                      onPress={loadKPs}
                      disabled={isLoading}
                      activeOpacity={0.72}
                    >
                      <Text style={s.syncRetryText}>{isLoading ? '同步中' : '重试'}</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
                {isSearching && remoteFileSearch.error ? (
                  <View style={s.syncNotice}>
                    <View style={s.syncNoticeIcon}>
                      <MaterialCommunityIcons name="database-alert-outline" size={18} color={colors.warning} />
                    </View>
                    <View style={s.syncNoticeBody}>
                      <Text style={s.syncNoticeTitle}>文件索引暂不可用</Text>
                      <Text style={s.syncNoticeText} numberOfLines={2}>当前只使用文件夹、标签和说明搜索：{remoteFileSearch.error}</Text>
                    </View>
                    <TouchableOpacity
                      style={[s.syncRetry, remoteFileSearch.loading && s.syncRetryDisabled]}
                      onPress={() => setRemoteSearchRetryKey((value) => value + 1)}
                      disabled={remoteFileSearch.loading}
                      activeOpacity={0.72}
                    >
                      <Text style={s.syncRetryText}>{remoteFileSearch.loading ? '搜索中' : '重试'}</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
                <View style={{gap:10}}>
                  {filteredPoints.map((p,i)=>{
                    const remoteFileHits = isSearching ? (remoteFileMatchesByPointId.get(String(p.id)) || []) : [];
                    const localFiles = getFilesForPoint(p, todayStr);
                    const files = remoteFileHits.length > 0
                      ? [
                          ...remoteFileHits,
                          ...localFiles.filter((file) => !remoteFileHits.some((hit) => (
                            String(hit.id) === String(file.id) || hit.name === file.name
                          ))),
                        ]
                      : localFiles;
                    const total = getPointFileCount(p) || files.length;
                    const visible = files.slice(0, vfl);
                    const pc = p.color || colors.primary;
                    const searchMatches = isSearching ? getSearchMatches(p, searchKeyword) : [];
                    return(
	                    <TouchableOpacity key={p.id} style={[s.card,{borderColor:isPSel(p.id)?pc:colors.borderSoft}]} activeOpacity={0.78} onPress={()=>{if(isBatchMode)togglePSel(p.id);else onKnowledgePointPress?.(p,handleUpdateKP,{department,profession,knowledgePoints,updateKnowledgePoints:updateKPs});}} onLongPress={()=>{if(canBatchManageGroups&&!isBatchMode){toggleBM();togglePSel(p.id);}}}>
	                      <View style={s.cardRow}>
	                        <Text style={s.cardName} numberOfLines={1}>{p.name}</Text>
		                        {isBatchMode ? (
		                          <View style={[s.cardChk,isPSel(p.id)&&{backgroundColor:pc,borderColor:pc}]}>{isPSel(p.id)&&<MaterialCommunityIcons name="check" size={13} color={colors.white} />}</View>
		                        ) : (
		                          <View style={s.cardActionCluster}>
		                            <TouchableOpacity style={[s.cardFavorite, p.isFavorited && s.cardFavoriteActive]} onPress={(e)=>{e.stopPropagation?.();favoriteGroup(p);}} activeOpacity={0.72}>
		                              <MaterialCommunityIcons name={p.isFavorited ? 'star' : 'star-plus-outline'} size={16} color={colors.warning} />
		                            </TouchableOpacity>
                                {(canEditGroup || canDeleteGroup) && (
		                              <TouchableOpacity style={s.cardMore} onPress={(e)=>{e.stopPropagation?.();openGroupActions(p);}} activeOpacity={0.72}>
		                                <MaterialCommunityIcons name="dots-horizontal" size={16} color={colors.textSecondary} />
		                              </TouchableOpacity>
                                )}
		                          </View>
		                        )}
	                      </View>
                      {searchMatches.length > 0 && (
                        <View style={s.hitRow}>
                          {searchMatches.map((m,mi)=>(
                            <View key={`${m.type}-${mi}`} style={s.hitChip}>
                              <Text style={s.hitType}>{m.type}</Text>
                              <Text style={s.hitText} numberOfLines={1}>{m.text}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                      {remoteFileHits.length > 0 && (
                        <View style={s.remoteHitNote}>
                          <MaterialCommunityIcons name="database-search-outline" size={13} color={colors.primary} />
                          <Text style={s.remoteHitNoteText} numberOfLines={1}>后端文件索引命中 {remoteFileHits.length} 个文件</Text>
                        </View>
                      )}
                      {visible.map((f,fi)=>(
                        <View key={f.id||`${p.id}-${fi}`} style={s.cardFR}>
                          <View style={[s.cardFD,{backgroundColor:f.remote ? colors.primary : pc}]} />
                          <Text style={s.cardFN} numberOfLines={1}>{getFileDisplayName(f.name)}</Text>
                        </View>
                      ))}
                      {total > visible.length && <Text style={{fontSize:11,color:colors.textSecondary,marginTop:2}}>+{total-visible.length} 个文件</Text>}
                      <View style={[s.cardBot,{marginTop:10}]}>
                        <Text style={s.cardDate}>{total} 项 · {p.updatedAt||todayStr}</Text>
                      </View>
                    </TouchableOpacity>
                  );})}
	                  {filteredPoints.length===0 && !isLoading && (
	                    <View style={s.em}>
	                      <MaterialCommunityIcons name="folder-open-outline" size={48} color={colors.border} />
	                      <Text style={s.emT}>{searchKeyword?'未找到匹配资料':'该书签暂无文件夹'}</Text>
	                      {!searchKeyword && (canCreateGroup || canImportFiles) && (
	                        <View style={s.emActs}>
	                          {canCreateGroup && (
	                            <TouchableOpacity style={s.emPrimary} onPress={() => openGroupForm('create')} activeOpacity={0.78}>
	                              <Text style={s.emPrimaryT}>新建文件夹</Text>
	                            </TouchableOpacity>
                            )}
	                          {canImportFiles && (
	                            <TouchableOpacity style={s.emSecondary} onPress={openImportPanel} activeOpacity={0.78}>
                              <Text style={s.emSecondaryT}>上传资料</Text>
	                            </TouchableOpacity>
                            )}
	                        </View>
	                      )}
	                    </View>
	                  )}
                </View>
              </ScrollView>
            </View>
          </View>

          {/* Loading */}
          {isLoading && <View style={s.lo}><MaterialCommunityIcons name="cog" size={40} color={colors.primary} /><Text style={s.loT}>加载中...</Text></View>}

          {/* Batch bar */}
          {isBatchMode && (
            <View style={[s.bbar,{paddingBottom:Math.max(insets.bottom,10)}]}>
              <View style={s.bbarInfo}>
                <Text style={s.bbarTitle}>选择文件夹</Text>
                <Text style={s.bbarT}>已选 {selectedPoints.length} 项</Text>
              </View>
              <TouchableOpacity style={s.bbarA} onPress={toggleVisSel}><Text style={s.bbarAT}>全选</Text></TouchableOpacity>
              {canEditGroup && (
                <TouchableOpacity style={[s.bbarA,selectedPoints.length===0&&s.bbarDisabled]} onPress={() => openMoveCategory('batch')} disabled={selectedPoints.length===0}>
                  <Text style={s.bbarAT}>迁移</Text>
                </TouchableOpacity>
              )}
              {canDeleteGroup && (
                <TouchableOpacity style={[s.bbarA,s.bbarDel,selectedPoints.length===0&&s.bbarDisabled]} onPress={requestBatchDelete} disabled={selectedPoints.length===0}>
                  <MaterialCommunityIcons name="delete-outline" size={16} color={colors.white} /><Text style={s.bbarDelT}>删除所选</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={s.bbarDone} onPress={()=>{setSelectedPoints([]);setIsBatchMode(false);}}><Text style={s.bbarDoneT}>取消选择</Text></TouchableOpacity>
            </View>
          )}

          {/* FAB */}
          {manageActions.length > 0 && !isBatchMode && !showManageMenu && (
            <TouchableOpacity style={[s.fab,{bottom:24+Math.max(insets.bottom,0)}]} activeOpacity={0.86} onPress={()=>setShowManageMenu(v=>!v)}>
              <MaterialCommunityIcons name="plus" size={28} color={colors.white} />
            </TouchableOpacity>
          )}

          {/* Manage sheet */}
          {manageActions.length > 0 && showManageMenu && (
            <>
              <TouchableOpacity style={s.mmBack} activeOpacity={1} onPress={()=>setShowManageMenu(false)} />
              <View style={[s.mm,{paddingBottom:Math.max(insets.bottom+16,24)}]}>
                <View style={s.mmGrab} />
	                <View style={s.mmHead}>
	                  <View style={s.mmHeadTxt}>
		                    <Text style={s.mmTitle}>添加到「{selectedBookmarkLabel}」</Text>
		                    <Text style={s.mmSub}>只处理当前书签下的文件夹添加</Text>
	                  </View>
                  <TouchableOpacity style={s.mmClose} onPress={()=>setShowManageMenu(false)} activeOpacity={0.72}>
                    <MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <View style={s.mmGrid}>
                {manageActions.map(a=>(<TouchableOpacity key={a.id} style={s.mmI} onPress={()=>handleManage(a.id)} activeOpacity={0.84}>
                  <View style={s.mmIIco}><MaterialCommunityIcons name={a.icon} size={22} color={colors.primary} /></View>
                  <View style={s.mmITxt}><Text style={s.mmIT}>{a.title}</Text><Text style={s.mmICap}>{a.caption}</Text></View>
                </TouchableOpacity>))}
                </View>
              </View>
            </>
          )}

          {/* Audit log sheet */}
          {showAuditLog && (
            <Modal visible transparent animationType="fade" onRequestClose={()=>setShowAuditLog(false)}>
              <View style={s.moBottom}>
                <TouchableOpacity style={s.mmBack} activeOpacity={1} onPress={()=>setShowAuditLog(false)} />
                <View style={[s.auditSheet,{paddingBottom:Math.max(insets.bottom+16,24)}]}>
                  <View style={s.mmGrab} />
                  <View style={s.auditHead}>
                    <View style={s.auditHeadText}>
                      <Text style={s.auditTitle}>操作记录</Text>
                      <Text style={s.auditSubtitle}>当前科室最近资料变更</Text>
                    </View>
                    <TouchableOpacity
                      style={[s.auditRefresh, auditLoading && s.auditRefreshDisabled]}
                      onPress={loadAuditLogs}
                      disabled={auditLoading}
                      activeOpacity={0.72}
                    >
                      <MaterialCommunityIcons name={auditLoading ? 'loading' : 'refresh'} size={17} color={colors.primary} />
                      <Text style={s.auditRefreshText}>{auditLoading ? '读取中' : '刷新'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.mmClose} onPress={()=>setShowAuditLog(false)} activeOpacity={0.72}>
                      <MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  <View style={s.auditFilterRow}>
                    {AUDIT_ENTITY_FILTERS.map((filter) => {
                      const active = auditFilter === filter.id;
                      return (
                        <TouchableOpacity
                          key={filter.id}
                          style={[s.auditFilterChip, active && s.auditFilterChipActive]}
                          onPress={()=>setAuditFilter(filter.id)}
                          activeOpacity={0.72}
                        >
                          <Text style={[s.auditFilterText, active && s.auditFilterTextActive]}>{filter.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <ScrollView style={s.auditList} contentContainerStyle={s.auditListContent} showsVerticalScrollIndicator={false}>
                    {auditLoading ? (
                      <View style={s.auditState}>
                        <ActivityIndicator size="small" color={colors.primary} />
                        <Text style={s.auditStateText}>正在读取操作记录</Text>
                      </View>
                    ) : auditError ? (
                      <View style={s.auditState}>
                        <MaterialCommunityIcons name="cloud-alert-outline" size={24} color={colors.warning} />
                        <Text style={s.auditStateText}>{auditError}</Text>
                      </View>
                    ) : visibleAuditLogs.length === 0 ? (
                      <View style={s.auditState}>
                        <MaterialCommunityIcons name="history" size={26} color={colors.textDisabled} />
                        <Text style={s.auditStateText}>暂无操作记录</Text>
                      </View>
                    ) : (
                      visibleAuditLogs.map((log) => {
                        const tone = getAuditToneColor(log.action);
                        return (
                          <View key={log.id || `${log.action}-${log.createdAt}`} style={s.auditRow}>
                            <View style={s.auditTimeline}>
                              <View style={[s.auditDot,{backgroundColor:tone}]} />
                            </View>
                            <View style={s.auditBody}>
                              <View style={s.auditRowTop}>
                                <Text style={[s.auditAction,{color:tone}]} numberOfLines={1}>{getAuditActionLabel(log.action)}</Text>
                                <Text style={s.auditTime}>{formatAuditTime(log.createdAt)}</Text>
                              </View>
                              <Text style={s.auditSummary} numberOfLines={2}>{log.summary || log.entityName || '资料库操作'}</Text>
                              <Text style={s.auditMeta} numberOfLines={1}>
                                {(log.userName || '未知用户')} · {log.entityName || log.entityId || '未命名对象'}
                              </Text>
                            </View>
                          </View>
                        );
                      })
                    )}
                  </ScrollView>
                </View>
              </View>
            </Modal>
          )}
        </View>
      )}

      {/* Category modal */}
      {categoryModalVisible && (
        <Modal visible transparent animationType="fade" onRequestClose={()=>setCategoryModalVisible(false)}>
          <View style={s.mo}>
            <View style={s.ms}>
              <View style={s.msHead}>
                <View style={s.msHeadTxt}>
                  <Text style={s.msT}>{categoryModalMode === 'create' ? '新增书签' : '管理'}</Text>
                  <Text style={s.msSub}>{categoryModalMode === 'create' ? '创建后会出现在左侧书签栏' : '管理书签名称、样式、排序和迁移'}</Text>
                </View>
                {categoryModalMode === 'create' && (
                  <TouchableOpacity style={s.headerMiniBtn} onPress={() => openCategoryModal('edit', selectedBookmarkCat)} activeOpacity={0.72}>
                    <MaterialCommunityIcons name="arrow-left" size={15} color={colors.primary} />
                    <Text style={s.headerMiniBtnT}>管理</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={()=>setCategoryModalVisible(false)}><MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} /></TouchableOpacity>
              </View>
              <ScrollView style={s.msScroll} contentContainerStyle={s.msScrollIn} showsVerticalScrollIndicator={false}>
                <Text style={s.optLbl}>书签名称</Text>
                <TextInput style={s.formInput} value={categoryDraft.name} onChangeText={(name)=>setCategoryDraft(prev=>({...prev,name}))} placeholder="例如：设备" placeholderTextColor={colors.textSecondary} />
                <Text style={s.optLbl}>图标</Text>
                <View style={s.choiceGrid}>
                  {CATEGORY_ICON_OPTIONS.map((icon)=>(<TouchableOpacity key={icon} style={[s.iconPick,categoryDraft.icon===icon&&{borderColor:categoryDraft.color,backgroundColor:`${categoryDraft.color}14`}]} onPress={()=>setCategoryDraft(prev=>({...prev,icon}))} activeOpacity={0.72}><MaterialCommunityIcons name={icon} size={22} color={categoryDraft.icon===icon?categoryDraft.color:colors.textSecondary} /></TouchableOpacity>))}
                </View>
                <Text style={s.optLbl}>颜色</Text>
                <View style={s.colorGrid}>
                  {CATEGORY_COLOR_OPTIONS.map((color)=>(<TouchableOpacity key={color} style={[s.colorPick,{backgroundColor:color},categoryDraft.color===color&&s.colorPickActive]} onPress={()=>setCategoryDraft(prev=>({...prev,color}))} activeOpacity={0.72} />))}
                </View>
                {categoryModalMode === 'edit' && (
                  <>
                    <Text style={s.optLbl}>书签排序</Text>
                    <View style={s.categoryOrderList}>
                      {sectionCategories.map((cat, index) => {
                        const active = cat.name === categoryDraft.originalName;
                        const justMoved = cat.name === reorderedCategoryId;
                        const catCount = (categoryGroups[cat.name] || []).length;
                        return (
                          <TouchableOpacity
                            key={cat.name}
                            style={[
                              s.categoryOrderRow,
                              active && { borderColor: cat.color, backgroundColor: `${cat.color}12` },
                              justMoved && s.categoryOrderRowMoved,
                            ]}
                            onPress={() => selectCategoryForEditing(cat)}
                            activeOpacity={0.78}
                          >
                            <View style={[s.categoryOrderIndex, { backgroundColor: `${cat.color}16` }]}>
                              <Text style={[s.categoryOrderIndexT, { color: cat.color }]}>{index + 1}</Text>
                            </View>
                            <View style={[s.categoryOrderIcon, { backgroundColor: `${cat.color}16` }]}>
                              <MaterialCommunityIcons name={cat.icon} size={18} color={cat.color} />
                            </View>
                            <View style={s.categoryOrderBody}>
                              <Text style={[s.categoryOrderName, active && { color: cat.color }]} numberOfLines={1}>{cat.label || cat.name}</Text>
                              <Text style={s.categoryOrderMeta}>{catCount} 个文件夹</Text>
                            </View>
                            <View style={s.categoryOrderBtns}>
                              <TouchableOpacity
                                style={[s.categoryOrderBtn, index === 0 && s.categoryOrderBtnDisabled]}
                                disabled={index === 0}
                                onPress={(e) => { e.stopPropagation?.(); moveCategoryByName(cat.name, -1); }}
                                activeOpacity={0.72}
                              >
                                <MaterialCommunityIcons name="arrow-up" size={15} color={index === 0 ? colors.textDisabled : colors.textSecondary} />
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[s.categoryOrderBtn, index === sectionCategories.length - 1 && s.categoryOrderBtnDisabled]}
                                disabled={index === sectionCategories.length - 1}
                                onPress={(e) => { e.stopPropagation?.(); moveCategoryByName(cat.name, 1); }}
                                activeOpacity={0.72}
                              >
                                <MaterialCommunityIcons name="arrow-down" size={15} color={index === sectionCategories.length - 1 ? colors.textDisabled : colors.textSecondary} />
                              </TouchableOpacity>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </>
                )}
                <View style={s.msActs}>
                  <TouchableOpacity style={[s.msBtn,s.msBtnSec]} onPress={()=>setCategoryModalVisible(false)}><Text style={s.msBtnSecT}>取消</Text></TouchableOpacity>
                  <TouchableOpacity style={[s.msBtn,s.msBtnPri]} onPress={saveCategory}><Text style={s.msBtnPriT}>保存</Text></TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {/* Delete bookmark modal */}
      {deleteBookmarkVisible && (
        <Modal visible transparent animationType="fade" onRequestClose={()=>setDeleteBookmarkVisible(false)}>
          <View style={s.mo}>
            <View style={s.ms}>
              <View style={s.msHead}>
                <View style={s.msHeadTxt}>
                  <Text style={s.msT}>删除书签</Text>
                  <Text style={s.msSub}>{deleteBookmarkLabel}</Text>
                </View>
                <TouchableOpacity onPress={()=>setDeleteBookmarkVisible(false)}><MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} /></TouchableOpacity>
              </View>
              <ScrollView style={s.msScroll} contentContainerStyle={s.msScrollIn} showsVerticalScrollIndicator={false}>
                <View style={s.deleteBookmarkSummary}>
                  <View style={s.deleteBookmarkIcon}>
                    <MaterialCommunityIcons name="bookmark-minus-outline" size={24} color={colors.error} />
                  </View>
                  <View style={s.deleteBookmarkText}>
                    <Text style={s.deleteBookmarkTitle}>删除「{deleteBookmarkLabel}」</Text>
                    <Text style={s.deleteBookmarkHint}>
                      当前书签下有 {deleteBookmarkCount} 个文件夹。选择目标书签后，这些文件夹会先迁移过去，再删除当前书签。
                    </Text>
                  </View>
                </View>
                <Text style={s.optLbl}>迁移到</Text>
                <View style={s.targetChips}>
                  {deleteBookmarkTargets.map((cat)=>(
                    <TouchableOpacity
                      key={cat.name}
                      style={[
                        s.targetChip,
                        deleteBookmarkDraft.deleteTarget===cat.name&&{borderColor:cat.color,backgroundColor:`${cat.color}12`},
                      ]}
                      onPress={()=>setDeleteBookmarkDraft(prev=>({...prev,deleteTarget:cat.name}))}
                      activeOpacity={0.72}
                    >
                      <Text style={[s.targetChipT,deleteBookmarkDraft.deleteTarget===cat.name&&{color:cat.color}]}>{cat.label || cat.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={s.msActs}>
                  <TouchableOpacity style={[s.msBtn,s.msBtnSec]} onPress={()=>setDeleteBookmarkVisible(false)} activeOpacity={0.76}>
                    <Text style={s.msBtnSecT}>取消</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.msBtn,s.confirmDeleteBtn,deleteBookmarkCount > 0 && !deleteBookmarkDraft.deleteTarget && s.modalBtnDisabled]}
                    disabled={deleteBookmarkCount > 0 && !deleteBookmarkDraft.deleteTarget}
                    onPress={confirmDeleteBookmarkFromRail}
                    activeOpacity={0.76}
                  >
                    <Text style={s.msBtnPriT}>确认</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {/* Knowledge group form */}
      {groupFormVisible && (
        <Modal visible transparent animationType="fade" onRequestClose={closeGroupForm}>
          <View style={s.mo}>
            <KeyboardAvoidingView
              style={s.kav}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              keyboardVerticalOffset={Platform.OS === 'ios' ? Math.max(insets.top, 12) : 0}
            >
              <View style={s.ms}>
                <View style={s.msHead}>
                  <Text style={s.msT}>{groupFormMode === 'create' ? '新建文件夹' : '编辑文件夹'}</Text>
                  <TouchableOpacity onPress={closeGroupForm}><MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} /></TouchableOpacity>
                </View>
                <ScrollView
                  ref={groupFormScrollRef}
                  style={s.msScroll}
                  contentContainerStyle={s.msScrollIn}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  onScrollBeginDrag={Keyboard.dismiss}
                >
                  <Pressable onPress={Keyboard.dismiss}>
                    <Text style={s.optLbl}>文件夹名称</Text>
                  </Pressable>
                  <TextInput
                    ref={groupNameRef}
                    style={s.formInput}
                    value={groupDraft.name}
                    onChangeText={(name)=>setGroupDraft(prev=>({...prev,name}))}
                    placeholder="例如：设备维护"
                    placeholderTextColor={colors.textSecondary}
                    returnKeyType="next"
                    onFocus={()=>setFocusedGroupField('name')}
                    onSubmitEditing={()=>focusGroupField('description')}
                  />
                  <Pressable onPress={Keyboard.dismiss}>
                    <Text style={s.optLbl}>说明</Text>
                  </Pressable>
                  <TextInput
                    ref={groupDescriptionRef}
                    style={[s.formInput,s.formTextArea]}
                    value={groupDraft.description}
                    onChangeText={(description)=>setGroupDraft(prev=>({...prev,description}))}
                    placeholder="补充文件夹用途或包含内容"
                    placeholderTextColor={colors.textSecondary}
                    multiline
                    blurOnSubmit={false}
                    textAlignVertical="top"
                    onFocus={()=>setFocusedGroupField('description')}
                  />
                  <Pressable onPress={Keyboard.dismiss}>
                    <Text style={s.optLbl}>所在书签</Text>
                  </Pressable>
                  <View style={s.targetChips}>
                    {sectionCategories.map((cat)=>(<TouchableOpacity key={cat.name} style={[s.targetChip,groupDraft.category===cat.name&&{borderColor:cat.color,backgroundColor:`${cat.color}12`}]} onPress={()=>{Keyboard.dismiss();setGroupDraft(prev=>({...prev,category:cat.name}));}} activeOpacity={0.72}><Text style={[s.targetChipT,groupDraft.category===cat.name&&{color:cat.color}]}>{cat.label || cat.name}</Text></TouchableOpacity>))}
                  </View>
                  <Pressable onPress={Keyboard.dismiss}>
                    <Text style={s.optLbl}>标签</Text>
                  </Pressable>
                  <TextInput
                    ref={groupTagsRef}
                    style={s.formInput}
                    value={groupDraft.tags}
                    onChangeText={(tags)=>setGroupDraft(prev=>({...prev,tags}))}
                    placeholder="多个标签用逗号分隔"
                    placeholderTextColor={colors.textSecondary}
                    returnKeyType="done"
                    onFocus={()=>setFocusedGroupField('tags')}
                    onSubmitEditing={()=>Keyboard.dismiss()}
                  />
                  <View style={s.msActs}>
                    <TouchableOpacity style={[s.msBtn,s.msBtnSec]} onPress={closeGroupForm}><Text style={s.msBtnSecT}>取消</Text></TouchableOpacity>
                    <TouchableOpacity style={[s.msBtn,s.msBtnPri]} onPress={saveGroupForm}><Text style={s.msBtnPriT}>{groupFormMode === 'create' ? '创建' : '保存'}</Text></TouchableOpacity>
                  </View>
                </ScrollView>
                {!!focusedGroupField && (
                  <View style={s.keyboardBar}>
                    <TouchableOpacity
                      style={[s.keyboardBarBtn, focusedGroupField === 'name' && s.keyboardBarBtnDisabled]}
                      disabled={focusedGroupField === 'name'}
                      onPress={()=>moveGroupFieldFocus(-1)}
                      activeOpacity={0.72}
                    >
                      <MaterialCommunityIcons name="chevron-up" size={16} color={focusedGroupField === 'name' ? colors.textDisabled : colors.textSecondary} />
                      <Text style={[s.keyboardBarText, focusedGroupField === 'name' && s.keyboardBarTextDisabled]}>上一项</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[s.keyboardBarBtn, focusedGroupField === 'tags' && s.keyboardBarBtnDisabled]}
                      disabled={focusedGroupField === 'tags'}
                      onPress={()=>moveGroupFieldFocus(1)}
                      activeOpacity={0.72}
                    >
                      <Text style={[s.keyboardBarText, focusedGroupField === 'tags' && s.keyboardBarTextDisabled]}>下一项</Text>
                      <MaterialCommunityIcons name="chevron-down" size={16} color={focusedGroupField === 'tags' ? colors.textDisabled : colors.textSecondary} />
                    </TouchableOpacity>
                    <TouchableOpacity style={s.keyboardBarDone} onPress={()=>{Keyboard.dismiss();setFocusedGroupField(null);}} activeOpacity={0.78}>
                      <Text style={s.keyboardBarDoneText}>完成</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </KeyboardAvoidingView>
          </View>
        </Modal>
      )}

      {/* Knowledge group actions */}
      {!!groupActionPoint && (
        <Modal visible transparent animationType="fade" onRequestClose={()=>setGroupActionPoint(null)}>
          <View style={s.moBottom}>
            <TouchableOpacity style={s.mmBack} activeOpacity={1} onPress={()=>setGroupActionPoint(null)} />
            <View style={[s.mm,{paddingBottom:Math.max(insets.bottom+16,24)}]}>
              <View style={s.mmGrab} />
              <View style={s.mmHead}><View style={s.mmHeadTxt}><Text style={s.mmTitle}>{groupActionPoint.name}</Text><Text style={s.mmSub}>管理这个文件夹</Text></View><TouchableOpacity style={s.mmClose} onPress={()=>setGroupActionPoint(null)}><MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} /></TouchableOpacity></View>
              {canEditGroup && (
                <>
                  <TouchableOpacity style={s.actionRow} onPress={()=>{const point=groupActionPoint;setGroupActionPoint(null);openGroupForm('edit',point);}} activeOpacity={0.78}><MaterialCommunityIcons name="pencil-outline" size={20} color={colors.primary} /><Text style={s.actionRowT}>重命名 / 编辑说明</Text></TouchableOpacity>
                  <TouchableOpacity style={s.actionRow} onPress={()=>openMoveCategory('single', groupActionPoint)} activeOpacity={0.78}><MaterialCommunityIcons name="folder-move-outline" size={20} color={colors.primary} /><Text style={s.actionRowT}>迁移</Text></TouchableOpacity>
                </>
              )}
              {canDeleteGroup && (
                <TouchableOpacity style={[s.actionRow,s.actionRowDanger]} onPress={()=>deleteGroup(groupActionPoint)} activeOpacity={0.78}><MaterialCommunityIcons name="delete-outline" size={20} color={colors.error} /><Text style={[s.actionRowT,{color:colors.error}]}>删除文件夹</Text></TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>
      )}

      {/* Move category modal */}
      {moveCategoryVisible && (
        <Modal visible transparent animationType="fade" onRequestClose={closeMoveCategory}>
          <View style={s.mo}>
            <View style={s.ms}>
              <View style={s.msHead}>
                <View style={s.msHeadTxt}>
                  <Text style={s.msT}>迁移</Text>
                  <Text style={s.moveContextText}>{moveContext?.title || '选择目标书签'}</Text>
                </View>
                <TouchableOpacity onPress={closeMoveCategory}><MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} /></TouchableOpacity>
              </View>
              <ScrollView style={s.msScroll} contentContainerStyle={s.msScrollIn} showsVerticalScrollIndicator={false}>
                {sectionCategories.map((cat)=>(<TouchableOpacity key={cat.name} style={s.moveRow} onPress={()=>moveGroupsToCategory(cat.name)} activeOpacity={0.74}><View style={[s.moveIcon,{backgroundColor:`${cat.color}16`}]}><MaterialCommunityIcons name={cat.icon} size={20} color={cat.color} /></View><View style={s.moveBody}><Text style={s.moveTitle}>{cat.label || cat.name}</Text><Text style={s.moveMeta}>{(categoryGroups[cat.name] || []).length} 个文件夹</Text></View><MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} /></TouchableOpacity>))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {/* Batch delete confirm */}
      {batchDeleteConfirmVisible && (
        <Modal visible transparent animationType="fade" onRequestClose={()=>setBatchDeleteConfirmVisible(false)}>
          <View style={s.mo}>
            <View style={s.confirmCard}>
              <View style={s.confirmIcon}>
                <MaterialCommunityIcons name="delete-alert-outline" size={24} color={colors.error} />
              </View>
              <Text style={s.confirmTitle}>删除所选文件夹</Text>
              <Text style={s.confirmText}>将删除 {selectedPoints.length} 个文件夹。资料库原始文件不会从公共资料库删除，但当前科室页中的这些文件夹会移除。</Text>
              <View style={s.confirmActions}>
                <TouchableOpacity style={[s.msBtn,s.msBtnSec]} onPress={()=>setBatchDeleteConfirmVisible(false)} activeOpacity={0.76}>
                  <Text style={s.msBtnSecT}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.msBtn,s.confirmDeleteBtn]} onPress={confirmBatchDelete} activeOpacity={0.76}>
                  <Text style={s.msBtnPriT}>删除所选</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Import/Export Modal */}
      <Modal visible={showImportExportModal} transparent animationType="fade" onRequestClose={()=>setShowImportExportModal(false)}>
        <View style={s.mo}>
          <View style={s.ms}>
            <View style={s.msHead}><Text style={s.msT}>{importExportMode==='import'?`上传资料 · ${selectedBookmarkLabel}`:'打包导出'}</Text><TouchableOpacity onPress={()=>setShowImportExportModal(false)}><MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} /></TouchableOpacity></View>
            {importExportMode==='import'?(
              <ScrollView style={s.msScroll} contentContainerStyle={s.msScrollIn} showsVerticalScrollIndicator={false}>
                <View style={s.capNote}><MaterialCommunityIcons name="cellphone-check" size={22} color={colors.primary} /><View style={s.capNoteTxt}><Text style={s.capNoteTi}>手机端支持批量选择文件</Text><Text style={s.capNoteTx}>可一次选择多个文件，上传到已有文件夹或新建文件夹。受系统限制，整文件夹上传仅在电脑端提供。</Text></View></View>
                <View style={s.optGrp}>
                  <Text style={s.optLbl}>上传位置</Text>
                  <View style={s.uploadTargetSwitch}>
                    <TouchableOpacity
                      style={[s.uploadTargetTab, uploadTargetMode==='existing'&&s.uploadTargetTabActive, uploadTargetPoints.length===0&&s.uploadTargetTabDisabled]}
                      activeOpacity={0.76}
                      disabled={uploadTargetPoints.length===0}
                      onPress={()=>setUploadTargetMode('existing')}
                    >
                      <Text style={[s.uploadTargetTabText, uploadTargetMode==='existing'&&s.uploadTargetTabTextActive]}>已有文件夹</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[s.uploadTargetTab, uploadTargetMode==='new'&&s.uploadTargetTabActive, !canCreateGroup&&s.uploadTargetTabDisabled]}
                      activeOpacity={0.76}
                      disabled={!canCreateGroup}
                      onPress={()=>setUploadTargetMode('new')}
                    >
                      <Text style={[s.uploadTargetTabText, uploadTargetMode==='new'&&s.uploadTargetTabTextActive]}>新建文件夹</Text>
                    </TouchableOpacity>
                  </View>
                  {uploadTargetMode==='existing' ? (
                    uploadTargetPoints.length > 0 ? (
                      <View style={s.uploadTargetList}>
                        {uploadTargetPoints.map((point)=> {
                          const active = String(uploadTargetPointId) === String(point.id);
                          return (
                            <TouchableOpacity key={point.id} style={[s.uploadTargetRow, active&&s.uploadTargetRowActive]} activeOpacity={0.74} onPress={()=>setUploadTargetPointId(String(point.id))}>
                              <MaterialCommunityIcons name={active?'radiobox-marked':'radiobox-blank'} size={20} color={active?colors.primary:colors.textSecondary} />
                              <View style={s.uploadTargetBody}>
                                <Text style={[s.uploadTargetName, active&&s.uploadTargetNameActive]} numberOfLines={1}>{point.name}</Text>
                                <Text style={s.uploadTargetMeta}>{getPointFileCount(point)} 个文件 · {point.updatedAt || todayStr}</Text>
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    ) : (
                      <View style={s.uploadTargetEmpty}>
                        <MaterialCommunityIcons name="folder-open-outline" size={18} color={colors.textSecondary} />
                        <Text style={s.uploadTargetEmptyText}>当前书签暂无文件夹，请新建文件夹后上传。</Text>
                      </View>
                    )
                  ) : (
                    <View style={s.uploadNameBox}>
                      <TextInput
                        style={s.uploadNameInput}
                        value={uploadFolderName}
                        onChangeText={setUploadFolderName}
                        placeholder={`上传资料 ${todayStr}`}
                        placeholderTextColor={colors.textSecondary}
                      />
                      <Text style={s.uploadNameHint}>上传完成后会在「{selectedBookmarkLabel}」下生成这个文件夹。</Text>
                    </View>
                  )}
                </View>
                <View style={s.optGrp}><Text style={s.optLbl}>选择资料文件</Text>
                  <TouchableOpacity style={s.fuBtn} onPress={selectFiles}><MaterialCommunityIcons name="file-multiple-outline" size={28} color={colors.primary} /><Text style={[s.fuBtnT,{color:colors.primary}]}>选择多个文件</Text><Text style={s.fuBtnH}>PDF、Word、Markdown、CSV、Excel</Text></TouchableOpacity>
                  {Platform.OS==='web'&&canImportFiles&&(<TouchableOpacity style={s.fdBtn} onPress={handleImportFolder}><MaterialCommunityIcons name="folder-upload-outline" size={20} color={colors.text} /><View style={s.fdBtnTxt}><Text style={s.fdBtnTi}>上传整个文件夹</Text><Text style={s.fdBtnCap}>电脑端专用，保留文件夹分组</Text></View><MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} /></TouchableOpacity>)}
                </View>
                {pendingImportFiles.length>0&&(<View style={s.sfPanel}><View style={s.sfHead}><Text style={s.optLbl}>已选择</Text><Text style={[s.sfCnt,{color:colors.primary}]}>{pendingImportFiles.length} 个文件</Text></View>{pendingImportFiles.slice(0,5).map((f,i)=>(<View key={`${f.name}-${i}`} style={s.sfRow}><MaterialCommunityIcons name="file-outline" size={18} color={colors.textSecondary} /><Text style={s.sfName} numberOfLines={1}>{f.name}</Text><Text style={s.sfSize}>{formatFileSize(f.size||0)}</Text></View>))}{pendingImportFiles.length>5&&<Text style={s.sfMore}>另有 {pendingImportFiles.length-5} 个文件</Text>}</View>)}
                {importErrors.length>0&&(<View style={s.errSec}><View style={s.errHead}><MaterialCommunityIcons name="alert-circle" size={16} color={colors.error} /><Text style={s.errT}>部分文件未加入</Text></View>{importErrors.map((e,i)=><Text key={i} style={s.errTx}>{e}</Text>)}</View>)}
                {importStatus&&(<View style={s.stSec}><View style={s.stHead}><Text style={s.stT}>{importStatus==='uploading'?'上传中...':importStatus==='validating'?'验证中...':importStatus==='processing'?'处理中...':importStatus==='completed'?'上传完成':'上传失败'}</Text><MaterialCommunityIcons name={importStatus==='uploading'?'cloud-upload':importStatus==='validating'?'check-circle':importStatus==='processing'?'cog':importStatus==='completed'?'check-circle':'alert-circle'} size={20} color={importStatus==='completed'?colors.success:importStatus==='error'?colors.error:colors.primary} /></View>{importProgress>0&&(<View style={s.progC}><View style={s.progB}><View style={[s.progF,{width:`${importProgress}%`,backgroundColor:importStatus==='error'?colors.error:colors.primary}]} /></View><Text style={[s.progT,importStatus==='error'&&{color:colors.error}]}>{importProgress}%</Text></View>)}</View>)}
                <View style={s.msActs}><TouchableOpacity style={[s.msBtn,s.msBtnSec]} onPress={()=>setShowImportExportModal(false)}><Text style={s.msBtnSecT}>取消</Text></TouchableOpacity><TouchableOpacity style={[s.msBtn,s.msBtnPri,{backgroundColor:pendingImportFiles.length>0?colors.primary:colors.border}]} disabled={pendingImportFiles.length===0||importStatus==='processing'} onPress={importFiles}><Text style={s.msBtnPriT}>{pendingImportFiles.length>0?`上传 ${pendingImportFiles.length} 个文件`:'请先选择文件'}</Text></TouchableOpacity></View>
              </ScrollView>
            ):(
              <ScrollView style={s.msScroll} contentContainerStyle={s.msScrollIn} showsVerticalScrollIndicator={false}>
                <View style={s.expFmt}><MaterialCommunityIcons name="folder-zip-outline" size={22} color={colors.primary} /><View style={s.expFmtTxt}><Text style={s.expFmtEy}>输出格式</Text><Text style={s.expFmtTi}>ZIP 压缩包</Text></View><Text style={s.expFmtMeta}>保留目录结构</Text></View>
                <View style={s.optGrp}><Text style={s.optLbl}>导出范围</Text>
                  <View style={s.expScopeRow}>
                    <TouchableOpacity style={[s.expScopeOpt,exportScope==='all'&&{borderColor:colors.primary,backgroundColor:colors.primary+'12'}]} onPress={()=>setExportScope('all')}><MaterialCommunityIcons name={exportScope==='all'?'radiobox-marked':'radiobox-blank'} size={20} color={exportScope==='all'?colors.primary:colors.textSecondary} /><View><Text style={s.expScopeTi}>当前科室全部资料</Text><Text style={s.expScopeCap}>{knowledgePoints.length} 个文件夹，完整打包</Text></View></TouchableOpacity>
                    <TouchableOpacity style={[s.expScopeOpt,exportScope==='selected'&&{borderColor:colors.primary,backgroundColor:colors.primary+'12'}]} onPress={()=>setExportScope('selected')}><MaterialCommunityIcons name={exportScope==='selected'?'radiobox-marked':'radiobox-blank'} size={20} color={exportScope==='selected'?colors.primary:colors.textSecondary} /><View><Text style={s.expScopeTi}>选择文件夹</Text><Text style={s.expScopeCap}>只打包勾选内容</Text></View></TouchableOpacity>
                  </View>
                </View>
                {exportScope==='selected'&&(<View style={s.optGrp}><Text style={s.optLbl}>选择文件夹</Text><View style={s.kpSelList}>{knowledgePoints.map(p=>(<TouchableOpacity key={p.id} style={s.kpSelI} onPress={()=>toggleExpSel(p.id)}><MaterialCommunityIcons name={isExpSel(p.id)?'checkbox-marked':'checkbox-blank-outline'} size={20} color={isExpSel(p.id)?colors.primary:colors.textSecondary} /><Text style={[s.kpSelT,isExpSel(p.id)&&s.kpSelTSel]}>{p.name}</Text><Text style={s.kpSelMeta}>{p.fileCount} 个文件</Text></TouchableOpacity>))}</View></View>)}
                <View style={s.optGrp}><Text style={s.optLbl}>资料包包含</Text>{[['file-multiple-outline','所有原始资料文件'],['folder-multiple-outline','文件夹目录结构'],['history','版本、标签和更新时间']].map(([ico,lb])=>(<View key={lb} style={s.expOpt}><MaterialCommunityIcons name="check-circle" size={19} color={colors.success} /><MaterialCommunityIcons name={ico} size={19} color={colors.textSecondary} /><Text style={s.expOptT}>{lb}</Text></View>))}</View>
                {exportStatus==='processing'&&(<View style={s.stSec}><View style={s.stHead}><Text style={s.stT}>正在收集文件并压缩...</Text><MaterialCommunityIcons name="folder-sync-outline" size={20} color={colors.primary} /></View><View style={s.progC}><View style={s.progB}><View style={[s.progF,{width:`${exportProgress}%`,backgroundColor:colors.primary}]} /></View><Text style={s.progT}>{exportProgress}%</Text></View></View>)}
                {exportResult&&exportStatus!=='processing'&&(<View style={[s.expRes,exportStatus==='error'&&s.expResErr]}><MaterialCommunityIcons name={exportStatus==='error'?'alert-circle-outline':Platform.OS==='web'?'download-circle-outline':'cellphone-arrow-down'} size={24} color={exportStatus==='error'?colors.error:colors.success} /><View style={s.expResTxt}><Text style={[s.expResTi,exportStatus==='error'&&{color:colors.error}]}>{exportStatus==='error'?'导出失败':Platform.OS==='web'?'已开始下载':'已交给手机系统'}</Text><Text style={s.expResMsg}>{exportResult.message}</Text>{exportStatus==='completed'&&<Text style={s.expResMeta}>已写入 {exportResult.includedFileCount}/{exportResult.requestedFileCount} 个可读取原文件{exportResult.unavailableFileCount>0?`，${exportResult.unavailableFileCount} 个原型索引附缺失说明`:''}</Text>}</View></View>)}
                <View style={s.msActs}><TouchableOpacity style={[s.msBtn,s.msBtnSec]} onPress={()=>setShowImportExportModal(false)}><Text style={s.msBtnSecT}>取消</Text></TouchableOpacity><TouchableOpacity style={[s.msBtn,s.msBtnPri,{backgroundColor:colors.primary}]} disabled={exportStatus==='processing'} onPress={exportPkg}><Text style={s.msBtnPriT}>{exportStatus==='completed'?Platform.OS==='web'?'再次下载':'再次保存 / 分享':'生成并导出 ZIP'}</Text></TouchableOpacity></View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Tag modal */}
      {showTagModal && (
        <Modal visible transparent animationType="fade" onRequestClose={()=>setShowTagModal(false)}>
          <View style={s.mo}><View style={s.tagMod}>
            <View style={s.msHead}><Text style={s.msT}>编辑标签</Text><TouchableOpacity onPress={()=>setShowTagModal(false)}><MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} /></TouchableOpacity></View>
            <View style={{marginBottom:20}}><Text style={{fontSize:14,color:colors.textSecondary,marginBottom:14}}>为资料添加标签</Text>
              <View style={{flexDirection:'row',alignItems:'center',marginBottom:14}}><TextInput style={{flex:1,height:44,borderWidth:1,borderColor:colors.border,borderRadius:8,paddingHorizontal:12,fontSize:15,color:colors.text,backgroundColor:colors.surfaceSoft}} placeholder="输入标签..." placeholderTextColor={colors.textSecondary} value={tagInput} onChangeText={setTagInput} onSubmitEditing={addTag} returnKeyType="done" /><TouchableOpacity style={{width:40,height:40,borderRadius:8,backgroundColor:colors.primary,alignItems:'center',justifyContent:'center'}} onPress={addTag}><MaterialCommunityIcons name="plus" size={20} color={colors.white} /></TouchableOpacity></View>
              <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{tags.map((t,i)=>(<View key={i} style={{flexDirection:'row',alignItems:'center',paddingHorizontal:12,paddingVertical:6,borderRadius:6,backgroundColor:colors.primary+'10',gap:6}}><Text style={{fontSize:14,fontWeight:'500',color:colors.primary}}>{t}</Text><TouchableOpacity onPress={()=>removeTag(t)}><MaterialCommunityIcons name="close-circle" size={16} color={colors.primary} /></TouchableOpacity></View>))}</View>
            </View>
            <View style={{flexDirection:'row',justifyContent:'flex-end',gap:12}}><TouchableOpacity style={{paddingHorizontal:20,paddingVertical:12,borderRadius:8,backgroundColor:colors.surfaceMuted}} onPress={()=>setShowTagModal(false)}><Text style={{fontSize:16,fontWeight:'600',color:colors.textSecondary}}>取消</Text></TouchableOpacity><TouchableOpacity style={{paddingHorizontal:20,paddingVertical:12,borderRadius:8,backgroundColor:colors.primary}} onPress={saveTags}><Text style={{fontSize:16,fontWeight:'600',color:colors.white}}>保存</Text></TouchableOpacity></View>
          </View></View>
        </Modal>
      )}

      {/* Tag filter modal */}
      {showTagFilter && (
        <Modal visible transparent animationType="fade" onRequestClose={()=>setShowTagFilter(false)}>
          <View style={s.mo}><View style={s.tagMod}>
            <View style={s.msHead}><Text style={s.msT}>标签筛选</Text><TouchableOpacity onPress={()=>setShowTagFilter(false)}><MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} /></TouchableOpacity></View>
            <ScrollView style={{maxHeight:300}}>{allTags.length>0?allTags.map((t,i)=>(<TouchableOpacity key={i} style={[{flexDirection:'row',alignItems:'center',padding:12,borderRadius:8,marginBottom:8},selectedTags.includes(t)&&{backgroundColor:colors.primary+'10'}]} onPress={()=>toggleTagSel(t)}><View style={[{width:20,height:20,borderRadius:4,borderWidth:2,borderColor:colors.border,alignItems:'center',justifyContent:'center',marginRight:12},selectedTags.includes(t)&&{borderColor:colors.primary,backgroundColor:colors.primary}]}>{selectedTags.includes(t)&&<MaterialCommunityIcons name="check" size={16} color={colors.white} />}</View><Text style={[{fontSize:16,color:colors.text},selectedTags.includes(t)&&{color:colors.primary,fontWeight:'600'}]}>{t}</Text></TouchableOpacity>)):<View style={{alignItems:'center',padding:40}}><MaterialCommunityIcons name="tag-outline" size={48} color={colors.border} /><Text style={{fontSize:18,fontWeight:'600',color:colors.textSecondary,marginTop:16,marginBottom:8}}>暂无标签</Text></View>}</ScrollView>
            <View style={{flexDirection:'row',justifyContent:'flex-end',gap:12,marginTop:20}}><TouchableOpacity style={{paddingHorizontal:20,paddingVertical:12,borderRadius:8,backgroundColor:colors.surfaceMuted}} onPress={clearTagFilter}><Text style={{fontSize:16,fontWeight:'600',color:colors.textSecondary}}>清除</Text></TouchableOpacity><TouchableOpacity style={{paddingHorizontal:20,paddingVertical:12,borderRadius:8,backgroundColor:colors.primary}} onPress={applyTagFilter}><Text style={{fontSize:16,fontWeight:'600',color:colors.white}}>应用筛选</Text></TouchableOpacity></View>
          </View></View>
        </Modal>
      )}
    </View>
  );
};

// ---- Styles ----
const s = StyleSheet.create({
  ct:{flex:1,backgroundColor:colors.background},
  ws:{flex:1,position:'relative'},
  // Top bar
  tb:{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:10,backgroundColor:colors.surface,borderBottomWidth:1,borderBottomColor:colors.border},
  tbBack:{minWidth:76,maxWidth:118,height:40,flexDirection:'row',alignItems:'center',justifyContent:'center',paddingHorizontal:9,borderRadius:20,backgroundColor:colors.white,borderWidth:1,borderColor:colors.border},
  tbBackLbl:{flexShrink:1,marginLeft:2,fontSize:12,fontWeight:'700',color:colors.text},
  tbCenter:{flex:1,marginHorizontal:12,minWidth:0},
  tbEyebrow:{color:colors.textSecondary,fontSize:11,marginBottom:2},
  tbTitle:{fontSize:20,fontWeight:'800',color:colors.text},
  tbSearch:{width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:colors.surfaceMuted,borderWidth:1,borderColor:colors.border},
  // Search
  sr:{paddingHorizontal:14,paddingVertical:8,backgroundColor:colors.surfaceSoft,borderBottomWidth:1,borderBottomColor:colors.borderSoft},
  siw:{flexDirection:'row',alignItems:'center',backgroundColor:colors.surface,borderRadius:8,borderWidth:1,paddingHorizontal:12,height:42},
  si:{flex:1,fontSize:14,color:colors.text},
  // Summary
  su:{flexDirection:'row',alignItems:'center',paddingHorizontal:14,paddingVertical:10,borderBottomWidth:1,borderBottomColor:colors.borderSoft,backgroundColor:colors.surfaceSoft},
  suIco:{width:34,height:34,borderRadius:8,alignItems:'center',justifyContent:'center',marginRight:10},
  suTxt:{fontSize:13,fontWeight:'600',color:colors.textSecondary,flex:1},
  // Desktop layout
  dl:{flex:1,flexDirection:'row',minHeight:0},
  // Bookmark bar
  bb:{width:86,flexShrink:0,borderRightWidth:1,borderRightColor:colors.borderSoft,overflow:'hidden',position:'relative'},
  wheelScroll:{flex:1,zIndex:2,overflow:'visible',touchAction:'none'},
  wheelScrollPaused:{opacity:0.54},
  wheelTrack:{position:'relative'},
  wheelSelectedSlot:{position:'absolute',top:5,left:7,right:22,zIndex:1,borderRadius:999,borderWidth:1,overflow:'hidden',shadowColor:shadows.elevated.shadowColor,shadowOffset:{width:0,height:1},shadowOpacity:0.015,shadowRadius:2,elevation:0},
  wheelFiberIndicator:{position:'absolute',top:10,bottom:12,right:0,width:20,borderRadius:999,zIndex:6,overflow:'hidden',alignItems:'center',shadowOffset:{width:0,height:0},shadowOpacity:0.1,shadowRadius:3,elevation:1},
  wheelSliderThumb:{position:'absolute',top:14,left:2,width:16,borderRadius:999,alignItems:'center',shadowOffset:{width:0,height:0},shadowOpacity:0.14,shadowRadius:3,elevation:2},
  wheelSliderThumbCore:{width:2,flex:1,borderRadius:999,backgroundColor:'rgba(255,255,255,0.42)',marginVertical:6},
  bkWrap:{height:64,justifyContent:'center',paddingLeft:7,paddingRight:22},
  bk:{minHeight:54,borderRadius:9,alignItems:'center',justifyContent:'center',paddingVertical:6,paddingHorizontal:0,gap:2},
  bkTextStack:{width:'100%',alignItems:'center',justifyContent:'center',position:'relative'},
  bkTextStackFull:{height:24},
  bkTextStackShort:{height:34},
  bkLbl:{fontSize:11,fontWeight:'500',color:colors.textSecondary,textAlign:'center',lineHeight:15},
  bkLblShort:{fontSize:14,fontWeight:'500',color:colors.textSecondary,textAlign:'center',lineHeight:18},
  wheelFadeTop:{position:'absolute',top:0,left:0,right:0,height:14,zIndex:3,backgroundColor:'rgba(255,255,255,0.2)'},
  wheelFadeBottom:{position:'absolute',left:0,right:0,bottom:0,height:40,zIndex:3,backgroundColor:'rgba(255,255,255,0.78)'},
  bookmarkManageDock:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,borderTopWidth:1,borderTopColor:colors.borderSoft,backgroundColor:colors.surface,paddingHorizontal:6},
  bookmarkManageButton:{width:28,height:32,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:colors.surfaceSoft,borderWidth:1,borderColor:colors.borderSoft},
  bookmarkManageButtonDelete:{backgroundColor:colors.errorSoft,borderColor:colors.borderSoft},
  bookmarkManageButtonDisabled:{opacity:0.48},
  // Content area
  ca:{flex:1,backgroundColor:colors.background},
  // Section header
  sh:{flexDirection:'row',alignItems:'center',marginBottom:12,gap:7},
  shDot:{width:10,height:10,borderRadius:5},
  shT:{fontSize:17,fontWeight:'800',color:colors.text,flexShrink:0,minWidth:34},
  shC:{fontSize:11,fontWeight:'700',color:colors.textSecondary,marginLeft:'auto',backgroundColor:colors.surfaceMuted,paddingHorizontal:7,paddingVertical:3,borderRadius:6},
  shManageBtn:{minHeight:28,flexDirection:'row',alignItems:'center',borderRadius:8,borderWidth:1,borderColor:colors.primarySoft,backgroundColor:colors.primary+'0F',paddingHorizontal:7,gap:3},
  shManageText:{fontSize:11,fontWeight:'800',color:colors.primary},
  shAuditBtn:{minHeight:28,flexDirection:'row',alignItems:'center',borderRadius:8,borderWidth:1,borderColor:colors.borderSoft,backgroundColor:colors.surface,paddingHorizontal:7,gap:3},
  shAuditText:{fontSize:11,fontWeight:'700',color:colors.textSecondary},
  shSortBtn:{minHeight:28,flexDirection:'row',alignItems:'center',borderRadius:8,borderWidth:1,borderColor:colors.borderSoft,backgroundColor:colors.surface,paddingHorizontal:7,gap:3},
  shSortText:{fontSize:11,fontWeight:'700',color:colors.textSecondary},
  syncNotice:{minHeight:58,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:12,paddingVertical:10,borderRadius:10,borderWidth:1,borderColor:colors.warning+'33',backgroundColor:colors.warningSoft,marginBottom:12},
  syncNoticeIcon:{width:34,height:34,borderRadius:9,alignItems:'center',justifyContent:'center',backgroundColor:colors.surface,borderWidth:1,borderColor:colors.warning+'22'},
  syncNoticeBody:{flex:1,minWidth:0},
  syncNoticeTitle:{fontSize:13,fontWeight:'900',color:colors.warningText},
  syncNoticeText:{marginTop:2,fontSize:12,lineHeight:17,color:colors.textSecondary},
  syncRetry:{minHeight:32,alignItems:'center',justifyContent:'center',paddingHorizontal:10,borderRadius:8,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.warning+'35'},
  syncRetryDisabled:{opacity:0.5},
  syncRetryText:{fontSize:12,fontWeight:'900',color:colors.warningText},
  // Card
  card:{backgroundColor:colors.surface,borderRadius:12,borderWidth:1,padding:16,marginBottom:0,...shadows.light},
  cardRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10},
  cardName:{fontSize:15,fontWeight:'800',color:colors.text,flex:1},
  cardActionCluster:{flexDirection:'row',alignItems:'center',gap:6,marginLeft:8},
  cardFavorite:{width:30,height:30,borderRadius:15,alignItems:'center',justifyContent:'center',backgroundColor:colors.warningSoft,borderWidth:1,borderColor:colors.borderSoft},
  cardFavoriteActive:{borderColor:colors.warning},
  cardMore:{width:30,height:30,borderRadius:15,alignItems:'center',justifyContent:'center',backgroundColor:colors.surfaceMuted},
  cardChk:{width:20,height:20,borderRadius:5,borderWidth:2,borderColor:colors.border,alignItems:'center',justifyContent:'center'},
  hitRow:{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:-2,marginBottom:10},
  hitChip:{maxWidth:'100%',minHeight:24,flexDirection:'row',alignItems:'center',paddingHorizontal:8,borderRadius:6,backgroundColor:colors.primarySoft,borderWidth:1,borderColor:colors.primary+'24'},
  hitType:{fontSize:10,fontWeight:'800',color:colors.primary,marginRight:5},
  hitText:{fontSize:11,fontWeight:'600',color:colors.textSecondary,maxWidth:170},
  remoteHitNote:{minHeight:28,flexDirection:'row',alignItems:'center',gap:5,alignSelf:'flex-start',paddingHorizontal:8,borderRadius:7,backgroundColor:colors.surfaceMuted,borderWidth:1,borderColor:colors.borderSoft,marginBottom:8},
  remoteHitNoteText:{fontSize:11,fontWeight:'800',color:colors.primary},
  cardFR:{flexDirection:'row',alignItems:'center',marginBottom:5},
  cardFD:{width:7,height:7,borderRadius:4,marginRight:10},
  cardFN:{fontSize:13,color:colors.textSecondary,flex:1},
  cardBot:{flexDirection:'row',alignItems:'center'},
  cardDate:{fontSize:11,fontWeight:'600',color:colors.textSecondary},
  // Mobile layout
  ml:{flex:1},
  mbs:{maxHeight:52,borderBottomWidth:1,borderBottomColor:colors.borderSoft,backgroundColor:colors.surface},
  mbsIn:{paddingHorizontal:12,paddingVertical:8,gap:8,alignItems:'center'},
  mb:{flexDirection:'row',alignItems:'center',paddingHorizontal:12,paddingVertical:6,borderRadius:16,borderWidth:1,borderColor:colors.borderSoft,gap:6,backgroundColor:colors.surfaceMuted},
  mbT:{fontSize:12,fontWeight:'600',color:colors.textSecondary},
  mbC:{fontSize:11,color:colors.textSecondary,backgroundColor:colors.borderSoft,paddingHorizontal:6,paddingVertical:1,borderRadius:8},
  mc:{flex:1,padding:14},
  // Empty
  em:{alignItems:'center',padding:48},
  emT:{marginTop:12,fontSize:14,fontWeight:'700',color:colors.textSecondary},
  emActs:{marginTop:14,flexDirection:'row',flexWrap:'wrap',gap:8,justifyContent:'center'},
  emPrimary:{minHeight:34,borderRadius:8,paddingHorizontal:13,alignItems:'center',justifyContent:'center',backgroundColor:colors.primary},
  emPrimaryT:{fontSize:12,fontWeight:'800',color:colors.white},
  emSecondary:{minHeight:34,borderRadius:8,paddingHorizontal:13,alignItems:'center',justifyContent:'center',backgroundColor:colors.surface,borderWidth:1,borderColor:colors.borderSoft},
  emSecondaryT:{fontSize:12,fontWeight:'800',color:colors.textSecondary},
  // Loading
  lo:{position:'absolute',left:0,right:0,top:0,bottom:0,alignItems:'center',justifyContent:'center',backgroundColor:colors.background},
  loT:{marginTop:12,fontSize:14,color:colors.textSecondary},
  // Batch bar
  bbar:{position:'absolute',left:10,right:10,bottom:0,flexDirection:'row',alignItems:'center',flexWrap:'wrap',paddingHorizontal:12,paddingVertical:10,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.primarySoft,borderRadius:14,gap:8,...shadows.strong},
  bbarInfo:{flex:1,minWidth:98},
  bbarTitle:{fontSize:13,fontWeight:'900',color:colors.text},
  bbarT:{marginTop:2,fontSize:11,fontWeight:'800',color:colors.primary},
  bbarA:{paddingHorizontal:14,paddingVertical:7,borderRadius:7,backgroundColor:colors.surfaceMuted},
  bbarAT:{fontSize:12,fontWeight:'700',color:colors.textSecondary},
  bbarDel:{flexDirection:'row',backgroundColor:colors.error,gap:4},
  bbarDisabled:{opacity:0.42},
  bbarDelT:{fontSize:12,fontWeight:'700',color:colors.white},
  bbarDone:{paddingHorizontal:14,paddingVertical:7,borderRadius:7,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.borderSoft},
  bbarDoneT:{fontSize:12,fontWeight:'800',color:colors.textSecondary},
  // FAB
  fab:{position:'absolute',right:22,width:56,height:56,borderRadius:28,backgroundColor:colors.primary,alignItems:'center',justifyContent:'center',...shadows.strong},
  // Manage
  mmBack:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(15,23,42,0.18)',zIndex:20},
  mm:{position:'absolute',left:0,right:0,bottom:0,backgroundColor:colors.surface,borderTopLeftRadius:18,borderTopRightRadius:18,borderWidth:1,borderColor:colors.border,paddingTop:8,paddingHorizontal:16,zIndex:21,...shadows.strong},
  mmGrab:{alignSelf:'center',width:42,height:4,borderRadius:2,backgroundColor:colors.border,marginBottom:12},
  mmHead:{flexDirection:'row',alignItems:'center',marginBottom:14},
  mmHeadTxt:{flex:1,minWidth:0},
  mmTitle:{fontSize:17,fontWeight:'900',color:colors.text},
  mmSub:{marginTop:3,fontSize:12,fontWeight:'600',color:colors.textSecondary},
  mmClose:{width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:colors.surfaceMuted,borderWidth:1,borderColor:colors.borderSoft},
  mmGrid:{flexDirection:'row',flexWrap:'wrap',gap:10},
  mmI:{width:'48%',minHeight:76,flexDirection:'row',alignItems:'center',paddingHorizontal:11,paddingVertical:12,borderRadius:10,borderWidth:1,borderColor:colors.borderSoft,backgroundColor:colors.surfaceSoft},
  mmIIco:{width:40,height:40,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:colors.primarySoft,marginRight:10},
  mmITxt:{flex:1},
  mmIT:{fontSize:13,fontWeight:'800',color:colors.text},
  mmICap:{fontSize:11,color:colors.textSecondary,marginTop:2},
  // Audit log
  auditSheet:{position:'absolute',left:0,right:0,bottom:0,maxHeight:'78%',backgroundColor:colors.surface,borderTopLeftRadius:18,borderTopRightRadius:18,borderWidth:1,borderColor:colors.border,paddingTop:8,paddingHorizontal:16,zIndex:21,...shadows.strong},
  auditHead:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:12},
  auditHeadText:{flex:1,minWidth:0},
  auditTitle:{fontSize:18,fontWeight:'800',color:colors.text},
  auditSubtitle:{marginTop:3,fontSize:12,fontWeight:'600',color:colors.textSecondary},
  auditRefresh:{minHeight:34,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingHorizontal:10,borderRadius:10,backgroundColor:colors.primary+'0D',borderWidth:1,borderColor:colors.primarySoft},
  auditRefreshDisabled:{opacity:0.55},
  auditRefreshText:{fontSize:12,fontWeight:'800',color:colors.primary},
  auditFilterRow:{flexDirection:'row',gap:8,marginBottom:10},
  auditFilterChip:{minHeight:30,alignItems:'center',justifyContent:'center',paddingHorizontal:12,borderRadius:15,backgroundColor:colors.surfaceSoft,borderWidth:1,borderColor:colors.borderSoft},
  auditFilterChipActive:{backgroundColor:colors.primary+'12',borderColor:colors.primarySoft},
  auditFilterText:{fontSize:12,fontWeight:'700',color:colors.textSecondary},
  auditFilterTextActive:{color:colors.primary,fontWeight:'800'},
  auditList:{maxHeight:430},
  auditListContent:{paddingBottom:12},
  auditState:{minHeight:160,alignItems:'center',justifyContent:'center',gap:10,paddingHorizontal:18},
  auditStateText:{fontSize:13,fontWeight:'700',lineHeight:19,color:colors.textSecondary,textAlign:'center'},
  auditRow:{flexDirection:'row',alignItems:'stretch',paddingVertical:10,borderBottomWidth:1,borderBottomColor:colors.borderSoft},
  auditTimeline:{width:18,alignItems:'center',paddingTop:5},
  auditDot:{width:8,height:8,borderRadius:4},
  auditBody:{flex:1,minWidth:0,paddingLeft:7},
  auditRowTop:{flexDirection:'row',alignItems:'center',gap:8},
  auditAction:{fontSize:12,fontWeight:'900',flex:1},
  auditTime:{fontSize:11,fontWeight:'700',color:colors.textSecondary},
  auditSummary:{marginTop:4,fontSize:13,fontWeight:'800',lineHeight:18,color:colors.text},
  auditMeta:{marginTop:4,fontSize:11,fontWeight:'600',color:colors.textSecondary},
  // Modal
  mo:{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:'rgba(0,0,0,0.5)',justifyContent:'center',alignItems:'center',zIndex:1000},
  moBottom:{position:'absolute',top:0,left:0,right:0,bottom:0,justifyContent:'flex-end',zIndex:1000},
  kav:{width:'100%',alignItems:'center',justifyContent:'center'},
  ms:{backgroundColor:colors.white,borderRadius:12,width:'90%',maxWidth:500,maxHeight:'88%',overflow:'hidden',borderWidth:1,borderColor:colors.border},
  msHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:20,borderBottomWidth:1,borderBottomColor:colors.border},
  msHeadTxt:{flex:1,minWidth:0,paddingRight:12},
  msT:{fontSize:18,fontWeight:'700',color:colors.text},
  msSub:{marginTop:3,fontSize:12,fontWeight:'600',color:colors.textSecondary},
  headerMiniBtn:{minHeight:34,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingHorizontal:10,borderRadius:8,borderWidth:1,borderColor:colors.primarySoft,backgroundColor:colors.primary+'0E',marginRight:10},
  headerMiniBtnT:{fontSize:12,fontWeight:'900',color:colors.primary},
  msScroll:{flexShrink:1,width:'100%'},
  msScrollIn:{padding:20,paddingBottom:24},
  msActs:{flexDirection:'row',justifyContent:'flex-end',gap:12,marginTop:24},
  msBtn:{paddingHorizontal:20,paddingVertical:10,borderRadius:8,minWidth:100,alignItems:'center'},
  msBtnPri:{backgroundColor:colors.primary},
  msBtnSec:{backgroundColor:colors.surfaceMuted,borderWidth:1,borderColor:colors.border},
  msBtnPriT:{fontSize:14,fontWeight:'600',color:colors.white},
  msBtnSecT:{fontSize:14,fontWeight:'500',color:colors.textSecondary},
  modalBtnDisabled:{opacity:0.42},
  deleteBookmarkSummary:{flexDirection:'row',alignItems:'flex-start',gap:12,padding:14,borderRadius:10,borderWidth:1,borderColor:colors.error+'22',backgroundColor:colors.errorSoft,marginBottom:18},
  deleteBookmarkIcon:{width:42,height:42,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:colors.surface,borderWidth:1,borderColor:colors.error+'22'},
  deleteBookmarkText:{flex:1,minWidth:0},
  deleteBookmarkTitle:{fontSize:15,fontWeight:'900',color:colors.text},
  deleteBookmarkHint:{marginTop:5,fontSize:12,lineHeight:18,color:colors.textSecondary},
  formInput:{minHeight:46,borderWidth:1,borderColor:colors.border,borderRadius:8,paddingHorizontal:12,paddingVertical:10,fontSize:14,color:colors.text,backgroundColor:colors.surfaceSoft,marginBottom:16},
  formTextArea:{minHeight:96},
  keyboardBar:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,paddingVertical:10,borderTopWidth:1,borderTopColor:colors.borderSoft,backgroundColor:colors.surface},
  keyboardBarBtn:{minHeight:34,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3,paddingHorizontal:10,borderRadius:8,backgroundColor:colors.surfaceMuted},
  keyboardBarBtnDisabled:{opacity:0.42},
  keyboardBarText:{fontSize:12,fontWeight:'800',color:colors.textSecondary},
  keyboardBarTextDisabled:{color:colors.textDisabled},
  keyboardBarDone:{marginLeft:'auto',minHeight:34,alignItems:'center',justifyContent:'center',paddingHorizontal:16,borderRadius:8,backgroundColor:colors.primary},
  keyboardBarDoneText:{fontSize:12,fontWeight:'900',color:colors.white},
  choiceGrid:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:16},
  iconPick:{width:42,height:38,borderRadius:8,borderWidth:1,borderColor:colors.borderSoft,alignItems:'center',justifyContent:'center',backgroundColor:colors.surfaceSoft},
  colorGrid:{flexDirection:'row',flexWrap:'wrap',gap:10,marginBottom:16},
  colorPick:{width:30,height:30,borderRadius:15,borderWidth:2,borderColor:colors.white},
  colorPickActive:{borderColor:colors.text,transform:[{scale:1.08}]},
  inlineActions:{flexDirection:'row',gap:8,marginBottom:16},
  inlineBtn:{minHeight:36,flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,borderRadius:8,borderWidth:1,borderColor:colors.borderSoft,backgroundColor:colors.surfaceSoft},
  inlineBtnDisabled:{opacity:0.45},
  inlineBtnT:{fontSize:12,fontWeight:'800',color:colors.text},
  categoryOrderList:{gap:8,marginBottom:16},
  categoryOrderRow:{minHeight:58,flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:10,paddingVertical:8,borderWidth:1,borderColor:colors.borderSoft,borderRadius:10,backgroundColor:colors.surfaceSoft},
  categoryOrderRowMoved:{transform:[{scale:1.01}],borderColor:colors.primarySoft,backgroundColor:colors.primary+'10'},
  categoryOrderIndex:{width:26,height:26,borderRadius:13,alignItems:'center',justifyContent:'center'},
  categoryOrderIndexT:{fontSize:11,fontWeight:'900'},
  categoryOrderIcon:{width:34,height:34,borderRadius:8,alignItems:'center',justifyContent:'center'},
  categoryOrderBody:{flex:1,minWidth:0},
  categoryOrderName:{fontSize:13,fontWeight:'900',color:colors.text},
  categoryOrderMeta:{marginTop:2,fontSize:11,fontWeight:'600',color:colors.textSecondary},
  categoryOrderBtns:{flexDirection:'row',gap:5},
  categoryOrderBtn:{width:30,height:30,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:colors.surface,borderWidth:1,borderColor:colors.borderSoft},
  categoryOrderBtnDisabled:{opacity:0.36},
  categoryAddRow:{minHeight:42,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,borderRadius:10,borderWidth:1,borderStyle:'dashed',borderColor:colors.primarySoft,backgroundColor:colors.primary+'08'},
  categoryAddRowT:{fontSize:13,fontWeight:'900',color:colors.primary},
  dangerBox:{borderRadius:10,borderWidth:1,borderColor:colors.error+'33',backgroundColor:colors.errorSoft,padding:12,marginTop:4,marginBottom:4},
  dangerTitle:{fontSize:14,fontWeight:'900',color:colors.error},
  dangerHint:{marginTop:4,fontSize:12,lineHeight:17,color:colors.textSecondary},
  targetChips:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:10,marginBottom:12},
  targetChip:{minHeight:32,borderRadius:16,borderWidth:1,borderColor:colors.borderSoft,backgroundColor:colors.surface,paddingHorizontal:10,alignItems:'center',justifyContent:'center'},
  targetChipT:{fontSize:12,fontWeight:'800',color:colors.textSecondary},
  deleteWide:{minHeight:38,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:colors.error},
  deleteWideT:{fontSize:13,fontWeight:'900',color:colors.white},
  actionRow:{minHeight:52,flexDirection:'row',alignItems:'center',gap:10,borderTopWidth:1,borderTopColor:colors.borderSoft},
  actionRowDanger:{borderTopColor:colors.error+'22'},
  actionRowT:{fontSize:14,fontWeight:'800',color:colors.text},
  moveRow:{minHeight:58,flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:1,borderBottomColor:colors.borderSoft},
  moveIcon:{width:38,height:38,borderRadius:9,alignItems:'center',justifyContent:'center'},
  moveBody:{flex:1,minWidth:0},
  moveTitle:{fontSize:14,fontWeight:'800',color:colors.text},
  moveMeta:{marginTop:2,fontSize:11,fontWeight:'600',color:colors.textSecondary},
  moveContextText:{marginTop:3,fontSize:12,fontWeight:'600',color:colors.textSecondary},
  confirmCard:{width:'86%',maxWidth:420,borderRadius:14,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,padding:20,alignItems:'center',...shadows.strong},
  confirmIcon:{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:colors.errorSoft,marginBottom:12},
  confirmTitle:{fontSize:18,fontWeight:'900',color:colors.text},
  confirmText:{marginTop:8,fontSize:13,lineHeight:20,color:colors.textSecondary,textAlign:'center'},
  confirmActions:{marginTop:18,flexDirection:'row',justifyContent:'center',gap:10},
  confirmDeleteBtn:{backgroundColor:colors.error},
  // Capability note
  capNote:{flexDirection:'row',alignItems:'flex-start',gap:12,padding:14,marginBottom:20,borderRadius:8,backgroundColor:colors.primarySoft},
  capNoteTxt:{flex:1},
  capNoteTi:{fontSize:14,fontWeight:'800',color:colors.text},
  capNoteTx:{marginTop:3,fontSize:12,lineHeight:18,color:colors.textSecondary},
  // Option group
  optGrp:{marginBottom:24},
  optLbl:{fontSize:14,fontWeight:'600',color:colors.text,marginBottom:12},
  uploadTargetSwitch:{flexDirection:'row',gap:8,marginBottom:10},
  uploadTargetTab:{flex:1,minHeight:38,borderRadius:10,borderWidth:1,borderColor:colors.borderSoft,backgroundColor:colors.surface,paddingHorizontal:10,alignItems:'center',justifyContent:'center'},
  uploadTargetTabActive:{borderColor:colors.primary,backgroundColor:colors.primary+'12'},
  uploadTargetTabDisabled:{opacity:0.45},
  uploadTargetTabText:{fontSize:13,fontWeight:'700',color:colors.textSecondary},
  uploadTargetTabTextActive:{color:colors.primary,fontWeight:'800'},
  uploadTargetList:{borderWidth:1,borderColor:colors.border,borderRadius:10,backgroundColor:colors.white,overflow:'hidden'},
  uploadTargetRow:{minHeight:58,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:12,borderBottomWidth:1,borderBottomColor:colors.borderSoft},
  uploadTargetRowActive:{backgroundColor:colors.primary+'08'},
  uploadTargetBody:{flex:1,minWidth:0},
  uploadTargetName:{fontSize:14,fontWeight:'700',color:colors.text},
  uploadTargetNameActive:{color:colors.primary,fontWeight:'800'},
  uploadTargetMeta:{marginTop:2,fontSize:12,color:colors.textSecondary},
  uploadTargetEmpty:{minHeight:50,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,borderRadius:10,borderWidth:1,borderColor:colors.borderSoft,backgroundColor:colors.surfaceSoft},
  uploadTargetEmptyText:{flex:1,fontSize:12,lineHeight:18,color:colors.textSecondary},
  uploadNameBox:{borderRadius:10,borderWidth:1,borderColor:colors.border,backgroundColor:colors.white,padding:12},
  uploadNameInput:{minHeight:42,borderRadius:8,backgroundColor:colors.surfaceSoft,paddingHorizontal:12,fontSize:14,fontWeight:'700',color:colors.text},
  uploadNameHint:{marginTop:8,fontSize:12,lineHeight:17,color:colors.textSecondary},
  // File upload
  fuBtn:{borderWidth:2,borderColor:colors.border,borderStyle:'dashed',borderRadius:8,padding:32,alignItems:'center',gap:12,backgroundColor:colors.surfaceSoft},
  fuBtnT:{fontSize:16,fontWeight:'500'},
  fuBtnH:{fontSize:14,color:colors.textSecondary},
  // Folder button
  fdBtn:{minHeight:62,marginTop:10,paddingHorizontal:14,flexDirection:'row',alignItems:'center',gap:11,borderWidth:1,borderColor:colors.border,borderRadius:8,backgroundColor:colors.white},
  fdBtnTxt:{flex:1},
  fdBtnTi:{fontSize:14,fontWeight:'700',color:colors.text},
  fdBtnCap:{marginTop:2,fontSize:12,color:colors.textSecondary},
  // Selected files
  sfPanel:{marginBottom:20,padding:14,borderWidth:1,borderColor:colors.border,borderRadius:8,backgroundColor:colors.surfaceSoft},
  sfHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  sfCnt:{fontSize:12,fontWeight:'800'},
  sfRow:{minHeight:36,flexDirection:'row',alignItems:'center',gap:8,borderTopWidth:1,borderTopColor:colors.borderSoft},
  sfName:{flex:1,fontSize:13,color:colors.text},
  sfSize:{fontSize:11,color:colors.textSecondary},
  sfMore:{marginTop:7,fontSize:12,fontWeight:'700',color:colors.textSecondary,textAlign:'center'},
  // Error
  errSec:{marginTop:12,padding:12,backgroundColor:colors.errorSoft,borderRadius:8},
  errHead:{flexDirection:'row',alignItems:'center',gap:6,marginBottom:8},
  errT:{fontSize:14,fontWeight:'600',color:colors.error},
  errTx:{fontSize:13,color:colors.error,marginBottom:4},
  // Status
  stSec:{marginBottom:20,padding:16,backgroundColor:colors.surfaceSoft,borderRadius:8},
  stHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12},
  stT:{fontSize:14,fontWeight:'600',color:colors.text},
  // Progress
  progC:{gap:8},
  progB:{height:8,backgroundColor:colors.border,borderRadius:4,overflow:'hidden'},
  progF:{height:'100%',borderRadius:4},
  progT:{fontSize:12,color:colors.textSecondary,textAlign:'right'},
  // Export format
  expFmt:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48,marginBottom:20,paddingBottom:16,borderBottomWidth:1,borderBottomColor:colors.border},
  expFmtTxt:{flex:1},
  expFmtEy:{fontSize:11,fontWeight:'700',color:colors.textSecondary},
  expFmtTi:{marginTop:1,fontSize:16,fontWeight:'800',color:colors.text},
  expFmtMeta:{fontSize:11,fontWeight:'700',color:colors.textSecondary},
  // Export scope
  expScopeRow:{gap:10},
  expScopeOpt:{minHeight:64,paddingHorizontal:13,flexDirection:'row',alignItems:'center',gap:10,borderWidth:1,borderColor:colors.border,borderRadius:8,backgroundColor:colors.white},
  expScopeTi:{fontSize:14,fontWeight:'700',color:colors.text},
  expScopeCap:{marginTop:2,fontSize:12,color:colors.textSecondary},
  // Knowledge point selection
  kpSelList:{borderWidth:1,borderColor:colors.border,borderRadius:8},
  kpSelI:{minHeight:48,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:9,borderBottomWidth:1,borderBottomColor:colors.borderSoft},
  kpSelT:{flex:1,fontSize:13,color:colors.textSecondary},
  kpSelTSel:{color:colors.text,fontWeight:'700'},
  kpSelMeta:{fontSize:11,color:colors.textSecondary},
  // Export result
  expRes:{flexDirection:'row',alignItems:'flex-start',gap:11,marginBottom:18,padding:14,borderWidth:1,borderColor:colors.success+'55',borderRadius:8,backgroundColor:colors.successSoft},
  expResErr:{borderColor:colors.error+'55',backgroundColor:colors.errorSoft},
  expResTxt:{flex:1},
  expResTi:{fontSize:14,fontWeight:'800',color:colors.successText},
  expResMsg:{marginTop:3,fontSize:12,lineHeight:18,color:colors.text},
  expResMeta:{marginTop:6,fontSize:11,lineHeight:16,color:colors.textSecondary},
  // Export option
  expOpt:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:8},
  expOptT:{fontSize:14,color:colors.textSecondary},
  // Tag modal
  tagMod:{backgroundColor:colors.surface,borderRadius:12,padding:20,width:'85%',maxWidth:400,borderWidth:1,borderColor:colors.border},
  // Viz
  vizBack:{marginTop:16,padding:14,borderRadius:8,backgroundColor:colors.primary,alignItems:'center'},
  vizBackT:{fontSize:15,fontWeight:'600',color:colors.white},
});

export default SectionRoomPage;
