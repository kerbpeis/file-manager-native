import React, { memo, useMemo, useState, useRef, useEffect, useCallback } from 'react';
import {
  Alert,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import SettingsPage from './SettingsPage';
import LibraryDocumentDetail from './LibraryDocumentDetail';
import { colors, borderRadius, shadows, spacing, typography } from '../constants/theme';
import { personalKnowledgeSpaces } from '../data/mockData';
import {
  buildEnterpriseKnowledgeTreeSync,
  getFilesForSectionPoint,
  getPointFileCount,
} from '../services/SectionKnowledgeService';
import {
  addReadingRecord,
  getLatestReading,
  getRecentReadings,
  formatReadingDate,
  loadReadingHistory,
  saveReadingHistory,
} from '../services/ReadingHistoryService';
import {
  loadLibraryDocumentDetail,
  saveLibraryDocuments,
  stripLibraryDocumentRuntimeState,
} from '../services/LibraryDocumentService';
import {
  loadRemotePrivateWorkspace,
  loadRemoteFavoriteReferences,
  saveRemotePrivateWorkspace,
  unfavoritePrivateKnowledgeReference,
} from '../services/PrivateKnowledgeService';
import { PrivateKnowledgeAPI } from '../services/api';
import { loadPartnerState } from '../utils/PartnerStore';

const profileFontStack = Platform.OS === 'web'
  ? 'Satoshi, Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  : undefined;

const BOOKMARKS_KEY = 'privateTab_bookmarks_v2';
const ITEMS_KEY = 'privateTab_knowledgeItems_v2';
const FOLDERS_KEY = 'privateTab_folders_v1';
const LEGACY_SPACES_KEY = 'privateTab_mySpaces';
const FAVORITE_BOOKMARK_ID = 'bookmark-frequent';
const SYSTEM_INBOX_ID = 'bookmark-inbox';
const BK_H = 64;

const bookmarkColors = [
  colors.secondary,
  colors.primary,
  colors.info,
  colors.accent,
  colors.professions['地测防治水'],
  colors.professions['安全监管'],
];

const bookmarkIcons = [
  'folder-outline',
  'star-outline',
  'format-quote-open',
  'note-text-outline',
  'tray-full',
  'shield-check-outline',
  'book-open-page-variant-outline',
  'clipboard-text-outline',
];

const defaultBookmarks = [
  {
    id: FAVORITE_BOOKMARK_ID,
    name: '常用资料',
    icon: 'star-outline',
    color: colors.secondary,
    system: false,
  },
  {
    id: 'bookmark-excerpts',
    name: '我的摘录',
    icon: 'format-quote-open',
    color: colors.primary,
    system: false,
  },
  {
    id: 'bookmark-notes',
    name: '个人笔记',
    icon: 'note-text-outline',
    color: colors.professions['地测防治水'],
    system: false,
  },
  {
    id: SYSTEM_INBOX_ID,
    name: '待整理',
    icon: 'tray-full',
    color: colors.warning,
    system: true,
  },
];

const typeMeta = {
  reference: {
    label: '资料库引用',
    icon: 'file-link-outline',
    color: colors.secondary,
    background: colors.successSoft,
  },
  personalFile: {
    label: '个人文件',
    icon: 'file-document-outline',
    color: colors.primary,
    background: colors.primarySoft,
  },
  excerpt: {
    label: '摘录',
    icon: 'format-quote-open',
    color: colors.info,
    background: colors.infoSoft,
  },
  note: {
    label: '笔记',
    icon: 'note-text-outline',
    color: colors.professions['地测防治水'],
    background: colors.professionsSoft['地测防治水'],
  },
};

const learningStatusMeta = {
  not_started: {
    label: '未开始',
    icon: 'circle-outline',
    color: colors.textSecondary,
    background: colors.surfaceSoft,
  },
  in_progress: {
    label: '学习中',
    icon: 'progress-check',
    color: colors.primary,
    background: colors.primarySoft,
  },
  completed: {
    label: '已完成',
    icon: 'check-circle-outline',
    color: colors.successText,
    background: colors.successSoft,
  },
  review_due: {
    label: '待复习',
    icon: 'clock-check-outline',
    color: colors.warningText,
    background: colors.warningSoft,
  },
};

const learningStatusOrder = {
  review_due: 0,
  in_progress: 1,
  not_started: 2,
  completed: 3,
};

function loadFromStorage(key, fallback) {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage(key, value) {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(key, JSON.stringify(value));
      return;
    }
    AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
  } catch { /* ignore */ }
}

async function loadAsyncStorageJson(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function uniqueIds(values) {
  return Array.from(new Set((values || []).filter(Boolean)));
}

function nowIso() {
  return new Date().toISOString();
}

function sanitizeBookmarks(value) {
  const source = Array.isArray(value) && value.length ? value : defaultBookmarks;
  const seen = new Set();
  const next = source
    .filter((bookmark) => bookmark && bookmark.name)
    .map((bookmark, index) => ({
      id: bookmark.id || makeId('bookmark'),
      name: String(bookmark.name || '未命名书签').slice(0, 12),
      icon: bookmark.icon || 'folder-outline',
      color: bookmark.color || bookmarkColors[index % bookmarkColors.length],
      system: Boolean(bookmark.system || bookmark.id === SYSTEM_INBOX_ID),
    }))
    .filter((bookmark) => {
      if (seen.has(bookmark.id)) return false;
      seen.add(bookmark.id);
      return true;
    });

  const favoriteBookmark = defaultBookmarks.find((bookmark) => bookmark.id === FAVORITE_BOOKMARK_ID);
  if (favoriteBookmark && !next.some((bookmark) => bookmark.id === FAVORITE_BOOKMARK_ID)) {
    next.unshift({ ...favoriteBookmark });
  }

  const inboxBookmark = defaultBookmarks.find((bookmark) => bookmark.id === SYSTEM_INBOX_ID);
  if (inboxBookmark && !next.some((bookmark) => bookmark.id === SYSTEM_INBOX_ID)) {
    next.push({ ...inboxBookmark });
  }
  return next;
}

function loadInitialBookmarks() {
  const stored = loadFromStorage(BOOKMARKS_KEY, null);
  if (stored) return sanitizeBookmarks(stored);

  const legacySpaces = loadFromStorage(LEGACY_SPACES_KEY, null);
  if (Array.isArray(legacySpaces) && legacySpaces.length) {
    const legacyBookmarks = legacySpaces.map((space, index) => ({
      id: `bookmark-legacy-${space.id || index}`,
      name: space.name,
      icon: space.icon || 'folder-outline',
      color: space.color || bookmarkColors[index % bookmarkColors.length],
      system: false,
    }));
    return sanitizeBookmarks([...defaultBookmarks, ...legacyBookmarks]);
  }

  return sanitizeBookmarks(defaultBookmarks);
}

function normalizeFolder(folder) {
  return {
    id: folder.id || makeId('folder'),
    bookmarkId: folder.bookmarkId || SYSTEM_INBOX_ID,
    name: String(folder.name || '新建文件夹').trim().slice(0, 16) || '新建文件夹',
    createdAt: folder.createdAt || nowIso(),
    updatedAt: folder.updatedAt || folder.createdAt || nowIso(),
  };
}

function sanitizeFolders(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .filter((folder) => folder && folder.name)
    .map(normalizeFolder)
    .filter((folder) => {
      if (seen.has(folder.id)) return false;
      seen.add(folder.id);
      return true;
    });
}

function buildDefaultItems(libraryDocuments = [], userInfo = {}) {
  const docs = libraryDocuments.slice(0, 3);
  const baseTags = ['个人资料', userInfo.section || '本专业'];
  const referenceItems = docs.map((doc, index) => ({
    id: `knowledge-ref-${doc.id}`,
    type: 'reference',
    referenceKind: 'libraryDocument',
    title: doc.title || `常用资料 ${index + 1}`,
    sourceTitle: doc.owner || doc.section || '资料库',
    documentId: doc.id,
    profession: doc.profession,
    section: doc.section,
    category: doc.category,
    bookmarkIds: index === 0
      ? ['bookmark-frequent', SYSTEM_INBOX_ID]
      : ['bookmark-frequent'],
    tags: doc.tags?.slice(0, 3) || baseTags,
    summary: doc.summary || '从资料库加入的资料引用，原文件仍保留在资料库中。',
    pinned: index === 0,
    createdAt: doc.updatedAt || nowIso(),
    updatedAt: doc.updatedAt || nowIso(),
  }));

  return [
    ...referenceItems,
    {
      id: 'knowledge-excerpt-roof-risk',
      type: 'excerpt',
      title: '过断层现场确认要点',
      sourceTitle: '综采工作面作业规程',
      bookmarkIds: ['bookmark-excerpts', SYSTEM_INBOX_ID],
      tags: ['过断层', '现场确认'],
      summary: '过断层前确认支护参数、瓦斯检查、排水准备和现场签字项。',
      pinned: false,
      createdAt: '2026-03-03T08:00:00.000Z',
      updatedAt: '2026-03-09T10:24:00.000Z',
    },
    {
      id: 'knowledge-note-shift-briefing',
      type: 'note',
      title: '班前会风险提示话术',
      sourceTitle: `${userInfo.name || '用户'}的个人笔记`,
      bookmarkIds: ['bookmark-notes'],
      tags: ['班前会', '顶板管理'],
      summary: '把顶板、运输、瓦斯和人员站位四类风险压缩成班前会可直接使用的话术。',
      pinned: false,
      createdAt: '2026-03-02T07:40:00.000Z',
      updatedAt: '2026-03-08T17:16:00.000Z',
    },
    {
      id: 'knowledge-file-hidden-loop',
      type: 'personalFile',
      title: '隐患闭环检查表模板',
      sourceTitle: `${userInfo.name || '用户'}导入`,
      fileName: '隐患闭环检查表模板.docx',
      bookmarkIds: [SYSTEM_INBOX_ID],
      tags: ['隐患闭环', '模板'],
      summary: '个人导入的表单模板，可整理到任意书签。',
      pinned: false,
      createdAt: '2026-03-05T13:20:00.000Z',
      updatedAt: '2026-03-05T13:20:00.000Z',
    },
  ];
}

function normalizeItem(item) {
  const referenceKind = item.referenceKind || (item.documentId ? 'libraryDocument' : undefined);
  return {
    id: item.id || makeId('knowledge'),
    type: item.type || 'note',
    title: item.title || '未命名资料',
    sourceTitle: item.sourceTitle || '',
    referenceKind,
    documentId: item.documentId,
    groupId: item.groupId,
    groupName: item.groupName,
    fileId: item.fileId,
    fileName: item.fileName,
    remoteFavoriteType: item.remoteFavoriteType,
    remoteFavoriteId: item.remoteFavoriteId ? String(item.remoteFavoriteId) : undefined,
    profession: item.profession,
    section: item.section,
    category: item.category,
    bookmarkIds: uniqueIds(item.bookmarkIds?.length ? item.bookmarkIds : [SYSTEM_INBOX_ID]),
    folderIds: uniqueIds(item.folderIds?.length ? item.folderIds : (item.folderId ? [item.folderId] : [])),
    tags: Array.isArray(item.tags) ? item.tags : [],
    summary: item.summary || '',
    pinned: Boolean(item.pinned),
    createdAt: item.createdAt || nowIso(),
    updatedAt: item.updatedAt || item.createdAt || nowIso(),
  };
}

function makeReferenceKey(kind, parts) {
  return [kind, ...parts.map((part) => String(part ?? ''))].join('::');
}

function getReferenceKeyFromItem(item) {
  if (item.type !== 'reference') return null;
  const kind = item.referenceKind || (item.documentId ? 'libraryDocument' : 'libraryDocument');
  if (kind === 'libraryDocument') return item.documentId ? makeReferenceKey('libraryDocument', [item.documentId]) : null;
  if (kind === 'sectionGroup') return makeReferenceKey('sectionGroup', [item.profession, item.section, item.groupId]);
  if (kind === 'sectionFile') return makeReferenceKey('sectionFile', [item.profession, item.section, item.groupId, item.fileId]);
  return null;
}

function mergeRemoteFavoriteItems(currentItems, remoteItems) {
  if (!Array.isArray(remoteItems) || !remoteItems.length) return currentItems;

  const next = [...currentItems];
  remoteItems.forEach((remoteItem) => {
    const normalizedRemote = normalizeItem(remoteItem);
    const key = getReferenceKeyFromItem(normalizedRemote);
    if (!key) return;

    const existingIndex = next.findIndex((item) => getReferenceKeyFromItem(item) === key);
    if (existingIndex >= 0) {
      const existing = next[existingIndex];
      next[existingIndex] = normalizeItem({
        ...existing,
        ...normalizedRemote,
        bookmarkIds: uniqueIds([...(existing.bookmarkIds || []), ...(normalizedRemote.bookmarkIds || []), FAVORITE_BOOKMARK_ID]),
        folderIds: uniqueIds(existing.folderIds || []),
        pinned: Boolean(existing.pinned),
        createdAt: existing.createdAt || normalizedRemote.createdAt,
        updatedAt: normalizedRemote.updatedAt || existing.updatedAt,
      });
      return;
    }

    next.unshift(normalizedRemote);
  });

  return next;
}

function hasRemoteFavoriteIdentity(item) {
  return Boolean(item?.remoteFavoriteType && item?.remoteFavoriteId);
}

function removeFavoriteBookmarkFromItem(item) {
  const bookmarkIds = (item.bookmarkIds || []).filter((id) => id !== FAVORITE_BOOKMARK_ID);
  if (!bookmarkIds.length && item.type === 'reference') return null;
  return normalizeItem({
    ...item,
    bookmarkIds: bookmarkIds.length ? bookmarkIds : [SYSTEM_INBOX_ID],
    updatedAt: nowIso(),
  });
}

function reconcileRemoteFavoriteItems(currentItems, remoteItems) {
  if (!Array.isArray(remoteItems)) return currentItems;

  const normalizedRemote = remoteItems.map(normalizeItem);
  const remoteKeys = new Set(normalizedRemote.map(getReferenceKeyFromItem).filter(Boolean));
  const merged = mergeRemoteFavoriteItems(currentItems, normalizedRemote);

  return merged.reduce((acc, item) => {
    const key = getReferenceKeyFromItem(item);
    if (
      hasRemoteFavoriteIdentity(item) &&
      item.bookmarkIds.includes(FAVORITE_BOOKMARK_ID) &&
      key &&
      !remoteKeys.has(key)
    ) {
      const updated = removeFavoriteBookmarkFromItem(item);
      if (updated) acc.push(updated);
      return acc;
    }

    acc.push(item);
    return acc;
  }, []);
}

function getReferenceKindLabel(kind) {
  if (kind === 'sectionGroup') return '文件夹引用';
  if (kind === 'sectionFile') return '文件引用';
  return '规程资料引用';
}

function normalizeCompareName(value) {
  return String(value || '').replace(/部$/, '').trim();
}

function makeStableItemId(prefix, key) {
  return `${prefix}-${String(key || '').replace(/[^\w\u4e00-\u9fa5-]+/g, '-').slice(0, 120)}`;
}

function makePathLabel(parts) {
  return parts.filter(Boolean).join(' / ');
}

function optionMatchesQuery(option, query) {
  if (!query) return true;
  const haystack = [
    option.title,
    option.path,
    option.source,
    option.summary,
    option.profession,
    option.section,
    option.groupName,
    option.category,
    ...(option.tags || []),
  ].filter(Boolean).join(' ').toLowerCase();
  return haystack.includes(query);
}

function formatItemDate(value) {
  if (!value) return '刚刚';
  if (/^\d{2}\/\d{2}/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}/${day}`;
}

function getDateTime(value) {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
}

function getReviewTiming(value) {
  const time = getDateTime(value);
  if (!time) return { time: null, daysUntil: null, label: '未设复习' };
  const dayMs = 24 * 60 * 60 * 1000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const reviewDay = new Date(time);
  reviewDay.setHours(0, 0, 0, 0);
  const daysUntil = Math.round((reviewDay.getTime() - today.getTime()) / dayMs);

  if (daysUntil < 0) return { time, daysUntil, label: `逾期 ${Math.abs(daysUntil)} 天` };
  if (daysUntil === 0) return { time, daysUntil, label: '今日复习' };
  if (daysUntil === 1) return { time, daysUntil, label: '明日复习' };
  return { time, daysUntil, label: `${daysUntil} 天后` };
}

const PrivateTab = memo(({
  userInfo = { name: '张三', department: '生产技术', section: '采煤管理室' },
  libraryDocuments = [],
  onOpenDocument,
  onTabChange,
  onOpenKnowledgeReference,
  launchIntent,
  onLaunchIntentConsumed,
  apiStatus = 'local',
  apiMessage = '',
  onRetryConnection,
  onUpdateUser,
  onLogout,
  onDocumentUpdated,
  onDocumentDeleted,
  onLibraryDocumentPromoted,
}) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const bookmarkW = width < 390 ? 60 : 72;
  const showBookmarkLabel = width >= 380;

  const [selectedDoc, setSelectedDoc] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [readingHistory, setReadingHistory] = useState([]);
  const [myTasks, setMyTasks] = useState([]);
  const [privateLoading, setPrivateLoading] = useState(false);
  const [favoriteSyncing, setFavoriteSyncing] = useState(false);
  const [favoriteSyncError, setFavoriteSyncError] = useState('');
  const [privateSyncing, setPrivateSyncing] = useState(false);
  const [privateSyncError, setPrivateSyncError] = useState('');
  const [privateSyncedAt, setPrivateSyncedAt] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [importFeedback, setImportFeedback] = useState(null);
  const [bookmarks, setBookmarks] = useState(loadInitialBookmarks);
  const [knowledgeItems, setKnowledgeItems] = useState(() => {
    const stored = loadFromStorage(ITEMS_KEY, null);
    return Array.isArray(stored) && stored.length
      ? stored.map(normalizeItem)
      : buildDefaultItems(libraryDocuments, userInfo).map(normalizeItem);
  });
  const [folders, setFolders] = useState(() => sanitizeFolders(loadFromStorage(FOLDERS_KEY, [])));
  const [activeBookmarkIndex, setActiveBookmarkIndex] = useState(0);
  const [activeFolderId, setActiveFolderId] = useState(null);
  const [selectedItemIds, setSelectedItemIds] = useState([]);
  const [focusedKnowledgeItemId, setFocusedKnowledgeItemId] = useState(null);
  const [shareRequests, setShareRequests] = useState([]);
  const [reviewShareRequests, setReviewShareRequests] = useState([]);
  const [canReviewShareRequests, setCanReviewShareRequests] = useState(false);
  const [reviewActionId, setReviewActionId] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const [actionInboxVisible, setActionInboxVisible] = useState(false);
  const [learningProgress, setLearningProgress] = useState([]);
  const [learningUpdatingId, setLearningUpdatingId] = useState(null);
  const [learningError, setLearningError] = useState('');
  const [downloadHistory, setDownloadHistory] = useState([]);
  const [downloadHistoryError, setDownloadHistoryError] = useState('');
  const [activityHistory, setActivityHistory] = useState([]);
  const [activityHistoryError, setActivityHistoryError] = useState('');
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [shareTargetItem, setShareTargetItem] = useState(null);
  const [shareSubmitting, setShareSubmitting] = useState(false);
  const [shareError, setShareError] = useState('');
  const [shareDraft, setShareDraft] = useState({
    targetProfession: '',
    targetSection: '',
    targetCategory: '',
    reason: '',
  });
  const [bookmarkModalVisible, setBookmarkModalVisible] = useState(false);
  const [bookmarkModalMode, setBookmarkModalMode] = useState('create');
  const [editingBookmarkId, setEditingBookmarkId] = useState(null);
  const [bookmarkDraft, setBookmarkDraft] = useState({
    name: '',
    icon: 'folder-outline',
    color: colors.secondary,
  });
  const [moveModalVisible, setMoveModalVisible] = useState(false);
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [noteDraft, setNoteDraft] = useState({ title: '', summary: '' });
  const [addDocModalVisible, setAddDocModalVisible] = useState(false);
  const [folderModalVisible, setFolderModalVisible] = useState(false);
  const [folderPanelMode, setFolderPanelMode] = useState('list');
  const [folderEditMode, setFolderEditMode] = useState('create');
  const [editingFolderId, setEditingFolderId] = useState(null);
  const [folderDraft, setFolderDraft] = useState({ name: '' });
  const [deletingFolderId, setDeletingFolderId] = useState(null);
  const [assigningFolderId, setAssigningFolderId] = useState(null);
  const [selectedFolderItemIds, setSelectedFolderItemIds] = useState([]);
  const [folderActionTargetId, setFolderActionTargetId] = useState(null);
  const [documentSearchQuery, setDocumentSearchQuery] = useState('');
  const [documentBrowsePath, setDocumentBrowsePath] = useState({ profession: null, section: null, groupKey: null });
  const [selectedReferenceKeys, setSelectedReferenceKeys] = useState([]);
  const [storageReady, setStorageReady] = useState(Platform.OS === 'web');
  const [mainScrollEnabled, setMainScrollEnabled] = useState(true);

  const privateEntrance = useRef(new Animated.Value(0)).current;
  const privatePulse = useRef(new Animated.Value(0)).current;
  const privateSkeleton = useRef(new Animated.Value(0)).current;
  const bookmarkScrollY = useRef(new Animated.Value(0)).current;
  const bookmarkLensPulse = useRef(new Animated.Value(0)).current;
  const bookmarkPanStartY = useRef(0);
  const bookmarkPanTimestamp = useRef(0);
  const bookmarkTapIndex = useRef(0);
  const bookmarkLongPressTimer = useRef(null);
  const bookmarkIsLongPress = useRef(false);
  const searchInputRef = useRef(null);
  const remoteWorkspaceHydrated = useRef(false);
  const remoteWorkspaceSaveTimer = useRef(null);
  const lastRemoteWorkspaceSignature = useRef('');

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    Promise.all([
      loadAsyncStorageJson(BOOKMARKS_KEY, null),
      loadAsyncStorageJson(ITEMS_KEY, null),
      loadAsyncStorageJson(FOLDERS_KEY, null),
      loadAsyncStorageJson(LEGACY_SPACES_KEY, null),
    ]).then(([storedBookmarks, storedItems, storedFolders, legacySpaces]) => {
      if (!active) return;
      if (storedBookmarks) {
        setBookmarks(sanitizeBookmarks(storedBookmarks));
      } else if (Array.isArray(legacySpaces) && legacySpaces.length) {
        const legacyBookmarks = legacySpaces.map((space, index) => ({
          id: `bookmark-legacy-${space.id || index}`,
          name: space.name,
          icon: space.icon || 'folder-outline',
          color: space.color || bookmarkColors[index % bookmarkColors.length],
          system: false,
        }));
        setBookmarks(sanitizeBookmarks([...defaultBookmarks, ...legacyBookmarks]));
      }
      if (Array.isArray(storedItems) && storedItems.length) {
        setKnowledgeItems(storedItems.map(normalizeItem));
      }
      if (Array.isArray(storedFolders)) {
        setFolders(sanitizeFolders(storedFolders));
      }
      setStorageReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    saveToStorage(BOOKMARKS_KEY, bookmarks);
  }, [bookmarks, storageReady]);

  useEffect(() => {
    if (!storageReady) return;
    saveToStorage(ITEMS_KEY, knowledgeItems);
  }, [knowledgeItems, storageReady]);

  useEffect(() => {
    if (!storageReady) return;
    saveToStorage(FOLDERS_KEY, folders);
  }, [folders, storageReady]);

  const applyRemotePrivateWorkspace = useCallback((workspace) => {
    if (!workspace || typeof workspace !== 'object') return;

    const remoteBookmarks = Array.isArray(workspace.bookmarks) ? workspace.bookmarks : [];
    const remoteFolders = Array.isArray(workspace.folders) ? workspace.folders : [];
    const remoteItems = Array.isArray(workspace.items) ? workspace.items : [];
    const hasPrivateCollections = remoteBookmarks.length > 0
      || remoteFolders.length > 0
      || remoteItems.length > 0;

    if (hasPrivateCollections) {
      if (Array.isArray(workspace.bookmarks)) setBookmarks(sanitizeBookmarks(remoteBookmarks));
      if (Array.isArray(workspace.folders)) setFolders(sanitizeFolders(remoteFolders));
      if (Array.isArray(workspace.items)) setKnowledgeItems(remoteItems.map(normalizeItem));
    }

    if (Array.isArray(workspace.readingHistory)) {
      setReadingHistory(workspace.readingHistory);
    }
  }, []);

  const refreshRemotePrivateWorkspace = useCallback(async ({ isActive = () => true } = {}) => {
    if (isActive()) setPrivateSyncing(true);
    const result = await loadRemotePrivateWorkspace({ withMeta: true });
    if (!isActive()) return result;

    if (!result?.remote) {
      remoteWorkspaceHydrated.current = false;
      setPrivateSyncing(false);
      setPrivateSyncError('');
      return result;
    }

    if (result.error) {
      setPrivateSyncing(false);
      setPrivateSyncError(result.error);
      return result;
    }

    if (result.exists && result.workspace) {
      applyRemotePrivateWorkspace(result.workspace);
      if (result.updatedAt) setPrivateSyncedAt(result.updatedAt);
    }
    remoteWorkspaceHydrated.current = true;
    setPrivateSyncing(false);
    setPrivateSyncError('');
    return result;
  }, [applyRemotePrivateWorkspace]);

  const refreshRemoteFavorites = useCallback(async ({ silent = false, isActive = () => true } = {}) => {
    if (!silent && isActive()) setFavoriteSyncing(true);
    try {
      const result = await loadRemoteFavoriteReferences({ withMeta: true });
      if (!isActive()) return result;

      if (!result?.remote) {
        setFavoriteSyncError('');
        return result;
      }

      if (result.error) {
        setFavoriteSyncError(result.error);
        return result;
      }

      setKnowledgeItems((prev) => reconcileRemoteFavoriteItems(prev, result.items || []));
      setFavoriteSyncError('');
      return result;
    } finally {
      if (!silent && isActive()) setFavoriteSyncing(false);
    }
  }, []);

  const refreshShareRequests = useCallback(async ({ isActive = () => true } = {}) => {
    try {
      const [ownData, reviewData] = await Promise.all([
        PrivateKnowledgeAPI.getShareRequests({ limit: 80 }),
        PrivateKnowledgeAPI.getShareRequests({ scope: 'review', status: 'pending', limit: 40 }),
      ]);
      if (!isActive()) return { ownData, reviewData };
      const canReview = Boolean(reviewData?.canReview || ownData?.canReview);
      setShareRequests(Array.isArray(ownData.shareRequests) ? ownData.shareRequests : []);
      setCanReviewShareRequests(canReview);
      setReviewShareRequests(canReview && Array.isArray(reviewData.shareRequests) ? reviewData.shareRequests : []);
      setReviewError('');
      return { ownData, reviewData };
    } catch (error) {
      if (isActive()) {
        console.warn('读取共享申请失败:', error?.message || error);
        setReviewError(error?.message || '读取共享申请失败');
      }
      return { error: error?.message || '读取共享申请失败' };
    }
  }, []);

  const refreshLearningProgress = useCallback(async ({ isActive = () => true } = {}) => {
    try {
      const data = await PrivateKnowledgeAPI.getLearningProgress({ limit: 200 });
      if (!isActive()) return data;
      setLearningProgress(Array.isArray(data.progress) ? data.progress : []);
      setLearningError('');
      return data;
    } catch (error) {
      if (isActive()) {
        console.warn('读取学习进度失败:', error?.message || error);
        setLearningError(error?.message || '读取学习进度失败');
      }
      return { error: error?.message || '读取学习进度失败' };
    }
  }, []);

  const refreshDownloadHistory = useCallback(async ({ isActive = () => true } = {}) => {
    try {
      const data = await PrivateKnowledgeAPI.getDownloadHistory({ limit: 20 });
      if (!isActive()) return data;
      setDownloadHistory(Array.isArray(data.downloads) ? data.downloads : []);
      setDownloadHistoryError('');
      return data;
    } catch (error) {
      if (isActive()) {
        console.warn('读取下载历史失败:', error?.message || error);
        setDownloadHistoryError(error?.message || '读取下载历史失败');
      }
      return { error: error?.message || '读取下载历史失败' };
    }
  }, []);

  const refreshActivityHistory = useCallback(async ({ isActive = () => true } = {}) => {
    try {
      const data = await PrivateKnowledgeAPI.getActivityHistory({ limit: 30 });
      if (!isActive()) return data;
      setActivityHistory(Array.isArray(data.activities) ? data.activities : []);
      setActivityHistoryError('');
      return data;
    } catch (error) {
      if (isActive()) {
        console.warn('读取最近活动失败:', error?.message || error);
        setActivityHistoryError(error?.message || '读取最近活动失败');
      }
      return { error: error?.message || '读取最近活动失败' };
    }
  }, []);

  useEffect(() => {
    if (!storageReady || !remoteWorkspaceHydrated.current) return undefined;

    const workspace = {
      bookmarks,
      folders,
      items: knowledgeItems,
      readingHistory,
    };
    const signature = JSON.stringify(workspace);
    if (signature === lastRemoteWorkspaceSignature.current) return undefined;

    if (remoteWorkspaceSaveTimer.current) {
      clearTimeout(remoteWorkspaceSaveTimer.current);
    }
    remoteWorkspaceSaveTimer.current = setTimeout(async () => {
      setPrivateSyncing(true);
      const result = await saveRemotePrivateWorkspace(workspace, { withMeta: true });
      if (!result?.remote) {
        setPrivateSyncing(false);
        setPrivateSyncError('');
        return;
      }
      if (result.error) {
        setPrivateSyncing(false);
        setPrivateSyncError(result.error);
        return;
      }
      lastRemoteWorkspaceSignature.current = signature;
      setPrivateSyncedAt(result.updatedAt || new Date().toISOString());
      setPrivateSyncing(false);
      setPrivateSyncError('');
    }, 800);

    return () => {
      if (remoteWorkspaceSaveTimer.current) {
        clearTimeout(remoteWorkspaceSaveTimer.current);
        remoteWorkspaceSaveTimer.current = null;
      }
    };
  }, [bookmarks, folders, knowledgeItems, readingHistory, storageReady]);

  const reloadData = useCallback((options = {}) => {
    const favoriteSilent = options.favoriteSilent ?? true;
    const historyPromise = loadReadingHistory().then((history) => setReadingHistory(history));
    const taskPromise = loadPartnerState().then((state) => {
      const openTasks = (state?.tasks || [])
        .filter((task) => task.status !== 'completed' && task.status !== 'cancelled')
        .slice(0, 5);
      setMyTasks(openTasks);
    });
    const privateWorkspacePromise = refreshRemotePrivateWorkspace()
      .then(() => refreshRemoteFavorites({ silent: favoriteSilent }));
    const shareRequestPromise = refreshShareRequests();
    const learningProgressPromise = refreshLearningProgress();
    const downloadHistoryPromise = refreshDownloadHistory();
    const activityHistoryPromise = refreshActivityHistory();
    return Promise.allSettled([
      historyPromise,
      taskPromise,
      privateWorkspacePromise,
      shareRequestPromise,
      learningProgressPromise,
      downloadHistoryPromise,
      activityHistoryPromise,
    ]);
  }, [refreshActivityHistory, refreshDownloadHistory, refreshLearningProgress, refreshRemoteFavorites, refreshRemotePrivateWorkspace, refreshShareRequests]);

  useEffect(() => {
    let active = true;
    loadReadingHistory().then((history) => {
      if (active) setReadingHistory(history);
    });
    loadPartnerState().then((state) => {
      if (!active) return;
      const openTasks = (state?.tasks || [])
        .filter((task) => task.status !== 'completed' && task.status !== 'cancelled')
        .slice(0, 5);
      setMyTasks(openTasks);
    });
    refreshRemotePrivateWorkspace({ isActive: () => active })
      .then(() => {
        if (active) refreshRemoteFavorites({ silent: true, isActive: () => active });
      });
    refreshShareRequests({ isActive: () => active });
    refreshLearningProgress({ isActive: () => active });
    refreshDownloadHistory({ isActive: () => active });
    refreshActivityHistory({ isActive: () => active });
    return () => { active = false; };
  }, [refreshActivityHistory, refreshDownloadHistory, refreshLearningProgress, refreshRemoteFavorites, refreshRemotePrivateWorkspace, refreshShareRequests]);

  useEffect(() => {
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
    }, 420);

    return () => {
      clearTimeout(loadingTimer);
      skeletonLoop.stop();
      pulseLoop.stop();
      privateEntrance.stopAnimation();
      privatePulse.stopAnimation();
      privateSkeleton.stopAnimation();
    };
  }, [privateEntrance, privatePulse, privateSkeleton]);

  useEffect(() => {
    if (!bookmarks.length) return;
    const nextIndex = Math.min(activeBookmarkIndex, bookmarks.length - 1);
    if (nextIndex !== activeBookmarkIndex) {
      setActiveBookmarkIndex(nextIndex);
    }
    bookmarkScrollY.setValue(nextIndex * BK_H);
  }, [bookmarks.length, activeBookmarkIndex, bookmarkScrollY]);

  useEffect(() => {
    setSelectedItemIds([]);
    setActiveFolderId(null);
  }, [activeBookmarkIndex, searchQuery]);

  useEffect(() => {
    return () => {
      bookmarkLensPulse.stopAnimation();
      if (bookmarkLongPressTimer.current) {
        clearTimeout(bookmarkLongPressTimer.current);
        bookmarkLongPressTimer.current = null;
      }
      if (remoteWorkspaceSaveTimer.current) {
        clearTimeout(remoteWorkspaceSaveTimer.current);
        remoteWorkspaceSaveTimer.current = null;
      }
    };
  }, [bookmarkLensPulse]);

  const activeBookmark = bookmarks[activeBookmarkIndex] || bookmarks[0] || defaultBookmarks[0];
  const selectedBookmarkId = activeBookmark?.id || SYSTEM_INBOX_ID;
  const isSearching = Boolean(searchQuery.trim());

  useEffect(() => {
    if (!activeFolderId) return;
    const exists = folders.some((folder) => folder.id === activeFolderId && folder.bookmarkId === selectedBookmarkId);
    if (!exists) setActiveFolderId(null);
  }, [activeFolderId, folders, selectedBookmarkId]);

  const privateEntranceStyle = {
    opacity: privateEntrance,
    transform: [
      {
        translateY: privateEntrance.interpolate({
          inputRange: [0, 1],
          outputRange: [24, 0],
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

  const privateSkeletonStyle = {
    opacity: privateSkeleton.interpolate({
      inputRange: [0, 1],
      outputRange: [0.38, 0.82],
    }),
  };

  const privateResumeDocument = getLatestReading(readingHistory);
  const privateRecentDocuments = getRecentReadings(readingHistory, 6);
  const recentDownloadItems = useMemo(() => downloadHistory.slice(0, 4), [downloadHistory]);
  const recentActivityItems = useMemo(() => activityHistory.slice(0, 5), [activityHistory]);
  const resolveLibraryDocument = useCallback((doc) => {
    if (!doc?.id) return doc;
    return libraryDocuments.find((item) => item.id === doc.id) || doc;
  }, [libraryDocuments]);
  const learningProgressByDocumentId = useMemo(() => {
    const map = new Map();
    learningProgress.forEach((item) => {
      const documentId = String(item.documentId || item.id || '').trim();
      if (documentId && !map.has(documentId)) map.set(documentId, item);
    });
    return map;
  }, [learningProgress]);
  const learningProgressByTitle = useMemo(() => {
    const map = new Map();
    learningProgress.forEach((item) => {
      const title = String(item.title || '').trim();
      if (title && !map.has(title)) map.set(title, item);
    });
    return map;
  }, [learningProgress]);
  const allRequiredLearningItems = useMemo(() => {
    const userProfession = normalizeCompareName(userInfo.department);
    const userSection = normalizeCompareName(userInfo.section);
    return libraryDocuments
      .filter((document) => {
        if (!document?.id) return false;
        const documentProfession = normalizeCompareName(document.profession || document.owner);
        const documentSection = normalizeCompareName(document.section);
        return document.canManage
          || (userProfession && documentProfession === userProfession)
          || (userSection && documentSection === userSection);
      })
      .map((document) => {
        const progress = learningProgressByDocumentId.get(String(document.id))
          || learningProgressByTitle.get(String(document.title || document.name || '').trim())
          || null;
        const rawPercent = Number(progress?.progressPercent ?? progress?.progress ?? 0);
        const status = progress?.status || 'not_started';
        const progressPercent = status === 'completed'
          ? 100
          : Math.max(0, Math.min(100, Number.isFinite(rawPercent) ? rawPercent : 0));
        return {
          document,
          progress,
          status,
          progressPercent,
        };
      })
      .sort((a, b) => {
        const statusDelta = (learningStatusOrder[a.status] ?? 5) - (learningStatusOrder[b.status] ?? 5);
        if (statusDelta !== 0) return statusDelta;
        if (a.progressPercent !== b.progressPercent) return a.progressPercent - b.progressPercent;
        const aTime = new Date(a.document.updatedAt || a.document.effectiveDate || 0).getTime();
        const bTime = new Date(b.document.updatedAt || b.document.effectiveDate || 0).getTime();
        if (aTime !== bTime) return bTime - aTime;
        return String(a.document.title || '').localeCompare(String(b.document.title || ''), 'zh-Hans-CN');
      })
  }, [learningProgressByDocumentId, learningProgressByTitle, libraryDocuments, userInfo.department, userInfo.section]);
  const requiredLearningItems = useMemo(() => allRequiredLearningItems.slice(0, 4), [allRequiredLearningItems]);
  const learningSummary = useMemo(() => {
    const total = allRequiredLearningItems.length;
    const completed = allRequiredLearningItems.filter((item) => item.status === 'completed').length;
    const inProgress = allRequiredLearningItems.filter((item) => item.status === 'in_progress').length;
    return {
      total,
      completed,
      inProgress,
      percent: total ? Math.round((completed / total) * 100) : 0,
    };
  }, [allRequiredLearningItems]);
  const reviewReminderItems = useMemo(() => {
    const now = Date.now();
    return learningProgress
      .map((progress) => {
        const review = getReviewTiming(progress.reviewAt);
        if (!review.time) return null;
        const documentId = String(progress.documentId || progress.id || '').trim();
        const title = String(progress.title || '').trim();
        const document = libraryDocuments.find((item) => (
          String(item.id) === documentId
          || (title && String(item.title || item.name || '').trim() === title)
        )) || {
          id: documentId,
          title: title || '未命名资料',
          owner: progress.owner,
          profession: progress.profession,
          section: progress.section,
          category: progress.category || '复习资料',
          updatedAt: progress.updatedAt,
        };
        const isDue = progress.status === 'review_due' || review.time <= now;
        if (!isDue && review.daysUntil > 7) return null;
        return {
          progress,
          document,
          isDue,
          review,
        };
      })
      .filter(Boolean)
      .sort((a, b) => {
        if (a.isDue !== b.isDue) return a.isDue ? -1 : 1;
        return a.review.time - b.review.time;
      })
      .slice(0, 3);
  }, [learningProgress, libraryDocuments]);
  const reviewSummary = useMemo(() => {
    const due = reviewReminderItems.filter((item) => item.isDue).length;
    const upcoming = reviewReminderItems.length - due;
    return { due, upcoming, total: reviewReminderItems.length };
  }, [reviewReminderItems]);

  const bookmarkCounts = useMemo(() => {
    return knowledgeItems.reduce((acc, item) => {
      item.bookmarkIds.forEach((bookmarkId) => {
        acc[bookmarkId] = (acc[bookmarkId] || 0) + 1;
      });
      return acc;
    }, {});
  }, [knowledgeItems]);

  const itemsById = useMemo(() => {
    return knowledgeItems.reduce((acc, item) => {
      acc[item.id] = item;
      return acc;
    }, {});
  }, [knowledgeItems]);
  const shareRequestByItemId = useMemo(() => {
    const map = new Map();
    shareRequests.forEach((request) => {
      if (request.privateItemId && !map.has(request.privateItemId)) {
        map.set(request.privateItemId, request);
      }
    });
    return map;
  }, [shareRequests]);

  const selectedItems = selectedItemIds.map((id) => itemsById[id]).filter(Boolean);
  const currentBookmarkFolders = useMemo(() => (
    folders
      .filter((folder) => folder.bookmarkId === selectedBookmarkId)
      .sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime())
  ), [folders, selectedBookmarkId]);
  const activeFolder = currentBookmarkFolders.find((folder) => folder.id === activeFolderId) || null;
  const currentBookmarkItems = useMemo(() => (
    knowledgeItems.filter((item) => item.bookmarkIds.includes(selectedBookmarkId))
  ), [knowledgeItems, selectedBookmarkId]);
  const folderItemCounts = useMemo(() => {
    return currentBookmarkItems.reduce((acc, item) => {
      (item.folderIds || []).forEach((folderId) => {
        acc[folderId] = (acc[folderId] || 0) + 1;
      });
      return acc;
    }, {});
  }, [currentBookmarkItems]);
  const enterpriseTree = useMemo(() => buildEnterpriseKnowledgeTreeSync({ libraryDocuments }), [libraryDocuments]);
  const orderedEnterpriseTree = useMemo(() => {
    const userProfession = normalizeCompareName(userInfo.department);
    return [...enterpriseTree].sort((a, b) => {
      const aMatch = normalizeCompareName(a.name) === userProfession;
      const bMatch = normalizeCompareName(b.name) === userProfession;
      if (aMatch !== bMatch) return aMatch ? -1 : 1;
      return a.name.localeCompare(b.name, 'zh-Hans-CN');
    });
  }, [enterpriseTree, userInfo.department]);
  const currentBookmarkReferenceKeys = useMemo(() => {
    return new Set(knowledgeItems
      .filter((item) => item.type === 'reference' && item.bookmarkIds.includes(selectedBookmarkId))
      .map(getReferenceKeyFromItem)
      .filter(Boolean));
  }, [knowledgeItems, selectedBookmarkId]);

  const makeLibraryDocumentOption = useCallback((document, professionName, sectionName) => {
    const profession = document.profession || professionName || document.owner || '规程资料';
    const section = document.section || sectionName || document.owner || '规程资料';
    return {
      key: makeReferenceKey('libraryDocument', [document.id]),
      referenceKind: 'libraryDocument',
      resultType: 'libraryDocument',
      icon: 'file-document-check-outline',
      title: document.title || '未命名规程资料',
      path: makePathLabel([profession, section, document.category || '规程资料']),
      source: document.owner || document.publisher || '资料库',
      summary: document.summary || '已生效规程资料。',
      tags: document.tags || [],
      profession,
      section,
      category: document.category || '规程资料',
      document,
    };
  }, []);

  const makeSectionGroupOption = useCallback((group, professionName, sectionName, extra = {}) => {
    const groupId = String(group.id ?? group.name ?? extra.groupId ?? 'group');
    return {
      key: makeReferenceKey('sectionGroup', [professionName, sectionName, extra.groupId || groupId]),
      referenceKind: 'sectionGroup',
      resultType: 'group',
      icon: extra.icon || 'folder-outline',
      title: group.name || extra.title || '文件夹',
      path: makePathLabel([professionName, sectionName, group.name || extra.title || '文件夹']),
      source: `${extra.fileCount ?? getPointFileCount(group)} 个文件`,
      summary: group.description || extra.summary || '文件夹入口引用。',
      tags: group.tags || extra.tags || [],
      profession: professionName,
      section: sectionName,
      groupId: extra.groupId || groupId,
      groupName: group.name || extra.title || '文件夹',
      category: group.category || extra.category || group.name || '文件夹',
      group,
      systemGroup: extra.systemGroup,
      fileCount: extra.fileCount ?? getPointFileCount(group),
    };
  }, []);

  const makeSectionFileOption = useCallback((file, group, professionName, sectionName) => {
    const groupId = String(group.id ?? group.name ?? 'group');
    const fileId = String(file.id ?? file.name ?? file.title ?? 'file');
    const title = file.name || file.title || '未命名文件';
    return {
      key: makeReferenceKey('sectionFile', [professionName, sectionName, groupId, fileId]),
      referenceKind: 'sectionFile',
      resultType: 'file',
      icon: file.type === 'pdf' ? 'file-pdf-box' : 'file-document-outline',
      title,
      path: makePathLabel([professionName, sectionName, group.name || '文件夹']),
      source: [file.size, file.date].filter(Boolean).join(' · ') || '文件夹文件',
      summary: group.description || `来自「${group.name || '文件夹'}」的文件。`,
      tags: group.tags || [],
      profession: professionName,
      section: sectionName,
      groupId,
      groupName: group.name || '文件夹',
      category: group.category || group.name || '文件夹',
      file,
      fileId,
      fileName: title,
    };
  }, []);

  const getProfessionNode = useCallback((professionName) => (
    orderedEnterpriseTree.find((profession) => profession.name === professionName)
  ), [orderedEnterpriseTree]);

  const getSectionNode = useCallback((professionName, sectionName) => (
    getProfessionNode(professionName)?.sections.find((section) => section.name === sectionName)
  ), [getProfessionNode]);

  const getSectionGroupOptions = useCallback((sectionNode) => {
    if (!sectionNode) return [];
    const baseGroups = (sectionNode.groups || []).map((group) => (
      makeSectionGroupOption(group, sectionNode.profession, sectionNode.name)
    ));
    if (sectionNode.libraryDocuments?.length) {
      baseGroups.push(makeSectionGroupOption(
        {
          id: 'library-documents',
          name: '规程资料',
          description: '该科室已生效规程资料集合。',
          category: '规程资料',
          tags: ['规程资料', '已生效'],
          fileCount: sectionNode.libraryDocuments.length,
        },
        sectionNode.profession,
        sectionNode.name,
        {
          groupId: 'library-documents',
          systemGroup: 'libraryDocuments',
          icon: 'file-cabinet',
          fileCount: sectionNode.libraryDocuments.length,
        }
      ));
    }
    return baseGroups;
  }, [makeSectionGroupOption]);

  const browseProfessionNode = useMemo(() => (
    documentBrowsePath.profession ? getProfessionNode(documentBrowsePath.profession) : null
  ), [documentBrowsePath.profession, getProfessionNode]);

  const browseSectionNode = useMemo(() => (
    documentBrowsePath.profession && documentBrowsePath.section
      ? getSectionNode(documentBrowsePath.profession, documentBrowsePath.section)
      : null
  ), [documentBrowsePath.profession, documentBrowsePath.section, getSectionNode]);

  const browseGroupOptions = useMemo(() => getSectionGroupOptions(browseSectionNode), [browseSectionNode, getSectionGroupOptions]);
  const browseGroupOption = useMemo(() => (
    documentBrowsePath.groupKey ? browseGroupOptions.find((option) => option.key === documentBrowsePath.groupKey) : null
  ), [browseGroupOptions, documentBrowsePath.groupKey]);

  const browseFileOptions = useMemo(() => {
    if (!browseGroupOption || !browseSectionNode) return [];
    if (browseGroupOption.systemGroup === 'libraryDocuments') {
      return (browseSectionNode.libraryDocuments || []).map((document) => (
        makeLibraryDocumentOption(document, browseSectionNode.profession, browseSectionNode.name)
      ));
    }
    return getFilesForSectionPoint(browseGroupOption.group).map((file) => (
      makeSectionFileOption(file, browseGroupOption.group, browseSectionNode.profession, browseSectionNode.name)
    ));
  }, [browseGroupOption, browseSectionNode, makeLibraryDocumentOption, makeSectionFileOption]);

  const allReferenceOptions = useMemo(() => {
    const options = [];
    orderedEnterpriseTree.forEach((profession) => {
      (profession.sections || []).forEach((section) => {
        const groupOptions = getSectionGroupOptions(section);
        groupOptions.forEach((groupOption) => {
          options.push(groupOption);
          if (groupOption.systemGroup === 'libraryDocuments') {
            (section.libraryDocuments || []).forEach((document) => {
              options.push(makeLibraryDocumentOption(document, section.profession, section.name));
            });
            return;
          }
          getFilesForSectionPoint(groupOption.group).forEach((file) => {
            options.push(makeSectionFileOption(file, groupOption.group, section.profession, section.name));
          });
        });
      });
    });
    return options;
  }, [getSectionGroupOptions, makeLibraryDocumentOption, makeSectionFileOption, orderedEnterpriseTree]);

  const referenceOptionMap = useMemo(() => {
    return allReferenceOptions.reduce((acc, option) => {
      acc.set(option.key, option);
      return acc;
    }, new Map());
  }, [allReferenceOptions]);

  const selectedReferenceOptions = useMemo(() => (
    selectedReferenceKeys
      .map((key) => referenceOptionMap.get(key))
      .filter((option) => option && !currentBookmarkReferenceKeys.has(option.key))
  ), [currentBookmarkReferenceKeys, referenceOptionMap, selectedReferenceKeys]);

  const documentSearchResults = useMemo(() => {
    const query = documentSearchQuery.trim().toLowerCase();
    if (!query) return [];
    const matched = allReferenceOptions.filter((option) => optionMatchesQuery(option, query));
    const buckets = [
      { id: 'group', title: '文件夹', data: matched.filter((option) => option.resultType === 'group') },
      { id: 'file', title: '文件', data: matched.filter((option) => option.resultType === 'file') },
      { id: 'libraryDocument', title: '规程资料', data: matched.filter((option) => option.resultType === 'libraryDocument') },
    ];
    return buckets.filter((bucket) => bucket.data.length);
  }, [allReferenceOptions, documentSearchQuery]);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = q
      ? knowledgeItems.filter((item) => {
          const haystack = [
            item.title,
            item.sourceTitle,
            item.summary,
            item.fileName,
            item.groupName,
            item.profession,
            item.section,
            item.category,
            getReferenceKindLabel(item.referenceKind),
            ...(item.tags || []),
            ...item.bookmarkIds.map((bookmarkId) => bookmarks.find((b) => b.id === bookmarkId)?.name),
          ].filter(Boolean).join(' ').toLowerCase();
          return haystack.includes(q);
        })
      : knowledgeItems.filter((item) => (
          item.bookmarkIds.includes(selectedBookmarkId)
          && (!activeFolderId || item.folderIds?.includes(activeFolderId))
        ));

    return [...base].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
    });
  }, [activeFolderId, bookmarks, knowledgeItems, searchQuery, selectedBookmarkId]);

  const pendingTaskCount = myTasks.length;
  const pendingShareReviewCount = canReviewShareRequests ? reviewShareRequests.length : 0;
  const actionInboxCount = pendingTaskCount + pendingShareReviewCount;
  const hasActionInboxSignal = actionInboxCount > 0 || Boolean(reviewError);
  const displayName = userInfo.name || '个人知识库';
  const displayInitial = (userInfo.name || userInfo.section || '知').charAt(0);
  const privateSummary = useMemo(() => {
    const referenceCount = knowledgeItems.filter((item) => item.type === 'reference').length;
    const noteCount = knowledgeItems.filter((item) => item.type === 'note' || item.type === 'excerpt').length;
    return {
      total: knowledgeItems.length,
      referenceCount,
      noteCount,
      inboxCount: bookmarkCounts[SYSTEM_INBOX_ID] || 0,
    };
  }, [bookmarkCounts, knowledgeItems]);

  const canManageDocument = (doc) => {
    if (typeof doc?.canManage === 'boolean') return doc.canManage;
    if (doc?.access === 'manage') return true;
    const department = String(userInfo.department || '').replace(/部$/, '');
    return doc.section === userInfo.section || (department && String(doc.owner || '').includes(department));
  };

  const snapBookmarkToIndex = useCallback((index, options = {}) => {
    const nextIndex = Math.max(0, Math.min(index, bookmarks.length - 1));
    const nextY = nextIndex * BK_H;
    setActiveBookmarkIndex(nextIndex);
    if (options.animated && !options.skipPulse && !isSearching) {
      bookmarkLensPulse.stopAnimation();
      bookmarkLensPulse.setValue(0);
      Animated.sequence([
        Animated.spring(bookmarkLensPulse, {
          toValue: 1,
          friction: 5,
          tension: 150,
          useNativeDriver: true,
        }),
        Animated.spring(bookmarkLensPulse, {
          toValue: 0,
          friction: 7,
          tension: 110,
          useNativeDriver: true,
        }),
      ]).start();
    }
    if (options.animated) {
      Animated.spring(bookmarkScrollY, {
        toValue: nextY,
        friction: 9,
        tension: 84,
        useNativeDriver: true,
      }).start();
    } else {
      bookmarkScrollY.setValue(nextY);
    }
  }, [bookmarks.length, bookmarkLensPulse, bookmarkScrollY, isSearching]);

  const bookmarkPanResponder = useMemo(() => {
    const maxScrollY = Math.max(0, (bookmarks.length - 1) * BK_H);
    const canPan = () => bookmarks.length > 1 && !isSearching;
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => canPan(),
      onMoveShouldSetPanResponderCapture: (_, gesture) => canPan() && Math.abs(gesture.dy) > 2,
      onPanResponderGrant: (evt) => {
        setMainScrollEnabled(false);
        bookmarkPanTimestamp.current = Date.now();
        const yInGesture = evt.nativeEvent.locationY;
        const currentY = bookmarkScrollY.__getValue?.() ?? bookmarkScrollY._value ?? 0;
        bookmarkTapIndex.current = Math.floor((currentY + yInGesture) / BK_H);
        bookmarkIsLongPress.current = false;
        bookmarkLongPressTimer.current = setTimeout(() => {
          bookmarkIsLongPress.current = true;
          const ti = Math.max(0, Math.min(bookmarks.length - 1, bookmarkTapIndex.current));
          openBookmarkModal('edit', bookmarks[ti]);
        }, 600);
        bookmarkScrollY.stopAnimation((value) => {
          bookmarkPanStartY.current = value;
        });
      },
      onPanResponderMove: (_, gesture) => {
        // Clear long-press timer if user is actually dragging
        if (bookmarkLongPressTimer.current && Math.abs(gesture.dy) > 2) {
          clearTimeout(bookmarkLongPressTimer.current);
          bookmarkLongPressTimer.current = null;
        }
        const nextY = Math.max(0, Math.min(maxScrollY, bookmarkPanStartY.current - gesture.dy));
        bookmarkScrollY.setValue(nextY);
      },
      onPanResponderRelease: (_, gesture) => {
        setMainScrollEnabled(true);
        if (bookmarkLongPressTimer.current) {
          clearTimeout(bookmarkLongPressTimer.current);
          bookmarkLongPressTimer.current = null;
        }
        if (bookmarkIsLongPress.current) {
          bookmarkIsLongPress.current = false;
          return;
        }
        if (Math.abs(gesture.dy) < 4 && Math.abs(gesture.dx) < 8) {
          // Was a tap, not a drag
          const ti = Math.max(0, Math.min(bookmarks.length - 1, bookmarkTapIndex.current));
          snapBookmarkToIndex(ti, { animated: true });
        } else {
          const projectedY = Math.max(0, Math.min(maxScrollY, bookmarkPanStartY.current - gesture.dy));
          snapBookmarkToIndex(Math.round(projectedY / BK_H), { animated: true });
        }
      },
      onPanResponderTerminate: () => {
        setMainScrollEnabled(true);
        if (bookmarkLongPressTimer.current) {
          clearTimeout(bookmarkLongPressTimer.current);
          bookmarkLongPressTimer.current = null;
        }
        bookmarkIsLongPress.current = false;
        bookmarkScrollY.stopAnimation((value) => {
          snapBookmarkToIndex(Math.round(value / BK_H), { animated: true });
        });
      },
    });
  }, [bookmarks, bookmarkScrollY, isSearching, snapBookmarkToIndex]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    reloadData({ favoriteSilent: false })
      .finally(() => setIsRefreshing(false));
  }, [reloadData]);

  const showFeedback = (message) => {
    setImportFeedback(message);
    setTimeout(() => setImportFeedback(null), 2200);
  };

  const handleOpenDocument = async (doc) => {
    const sourceDocument = resolveLibraryDocument(doc);
    if (!sourceDocument) {
      setSelectedDoc(null);
      onOpenDocument?.(null);
      return;
    }

    const cleanDocument = stripLibraryDocumentRuntimeState(sourceDocument);
    setSelectedDoc({ ...cleanDocument, detailLoading: true });
    const detail = await loadLibraryDocumentDetail(cleanDocument);
    setSelectedDoc(detail ? { ...detail, detailLoading: false } : null);
    if (detail) {
      addReadingRecord(stripLibraryDocumentRuntimeState(detail), readingHistory).then((next) => {
        setReadingHistory(next);
        saveReadingHistory(next);
      });
    }
    onOpenDocument?.(detail);
  };

  const openDownloadedDocument = (record) => {
    const recordTitle = String(record?.title || '').trim();
    const documentId = String(record?.documentId || '').trim();
    const existingDocument = libraryDocuments.find((doc) => (
      (documentId && String(doc.id) === documentId)
      || (recordTitle && String(doc.title || doc.name || '').trim() === recordTitle)
    ));

    const document = existingDocument || {
      id: documentId || record?.id,
      title: recordTitle || record?.fileName || '下载资料',
      name: recordTitle || record?.fileName || '下载资料',
      owner: userInfo.department || '资料库',
      profession: userInfo.department,
      section: userInfo.section,
      category: record?.category || '下载记录',
      version: record?.version || record?.fileName || '下载资料',
      updatedAt: record?.downloadedAt ? formatItemDate(record.downloadedAt) : undefined,
      status: '已生效',
      icon: 'download-circle-outline',
      color: colors.info,
      summary: record?.fileName ? `下载文件：${record.fileName}` : '来自下载历史的资料记录。',
      fileName: record?.fileName,
      sourceFile: record?.fileName ? { name: record.fileName } : undefined,
    };

    handleOpenDocument(document);
  };

  const openActivityRecord = (record) => {
    if (record?.resourceType !== 'library_document') return;
    openDownloadedDocument({
      id: record.id,
      documentId: record.resourceId,
      title: record.resourceName || record.title,
      fileName: record.metadata?.fileName,
      category: record.category,
      version: record.version,
      downloadedAt: record.occurredAt,
    });
  };

  const syncLearningProgress = async (document, patch = {}) => {
    if (!document?.id || learningUpdatingId) return null;
    const documentId = String(document.id);
    const title = document.title || document.name || '未命名资料';
    const currentProgress = learningProgressByDocumentId.get(documentId)
      || learningProgressByTitle.get(String(title).trim())
      || {};
    const nextProgress = {
      documentId,
      id: documentId,
      title,
      status: patch.status || currentProgress.status || 'in_progress',
      progressPercent: patch.progressPercent ?? patch.progress ?? currentProgress.progressPercent ?? 35,
      dueAt: patch.dueAt ?? currentProgress.dueAt,
      lastStudiedAt: patch.lastStudiedAt || nowIso(),
      reviewAt: patch.reviewAt ?? currentProgress.reviewAt,
    };

    setLearningUpdatingId(documentId);
    setLearningError('');
    setLearningProgress((current) => [
      nextProgress,
      ...current.filter((item) => String(item.documentId || item.id) !== documentId),
    ]);

    try {
      const data = await PrivateKnowledgeAPI.updateLearningProgress(documentId, nextProgress);
      if (data?.progress) {
        setLearningProgress((current) => [
          data.progress,
          ...current.filter((item) => String(item.documentId || item.id) !== String(data.progress.documentId || data.progress.id)),
        ]);
      }
      return data?.progress || nextProgress;
    } catch (error) {
      setLearningError(error?.message || '学习进度同步失败');
      refreshLearningProgress();
      return null;
    } finally {
      setLearningUpdatingId(null);
    }
  };

  const startLearningDocument = async (document) => {
    const current = learningProgressByDocumentId.get(String(document?.id || ''));
    const currentPercent = Number(current?.progressPercent || 0);
    await syncLearningProgress(document, {
      status: current?.status === 'completed' ? 'review_due' : 'in_progress',
      progressPercent: current?.status === 'completed' ? 100 : Math.max(currentPercent, 35),
    });
    handleOpenDocument(document);
  };

  const completeLearningDocument = async (document) => {
    const reviewAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const saved = await syncLearningProgress(document, {
      status: 'completed',
      progressPercent: 100,
      reviewAt,
    });
    if (saved) showFeedback('已完成必学资料，30 天后复习提醒');
  };

  const completeReviewDocument = async (document) => {
    const reviewAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const saved = await syncLearningProgress(document, {
      status: 'completed',
      progressPercent: 100,
      reviewAt,
    });
    if (saved) showFeedback('复习已完成，下一次提醒已安排');
  };

  const convertItemToDocument = (item) => {
    const meta = typeMeta[item.type] || typeMeta.note;
    const referenceLabel = item.type === 'reference' ? getReferenceKindLabel(item.referenceKind) : meta.label;
    return {
      id: item.id,
      title: item.title,
      owner: item.sourceTitle || `${userInfo.name || '用户'}的个人知识库`,
      profession: item.profession,
      section: item.section,
      category: item.category || referenceLabel,
      version: item.fileName || item.groupName || '个人资料',
      updatedAt: formatItemDate(item.updatedAt),
      status: '已生效',
      icon: meta.icon,
      color: meta.color,
      tags: item.tags,
      summary: item.summary || (item.groupName ? `来自文件夹「${item.groupName}」的资料引用。` : '个人知识库内容。'),
      fileName: item.fileName,
      sourceFile: item.fileName ? { name: item.fileName } : undefined,
    };
  };

  const handleOpenKnowledgeItem = (item) => {
    if (item.type === 'reference' && ['sectionGroup', 'sectionFile'].includes(item.referenceKind)) {
      onOpenKnowledgeReference?.(item);
      return;
    }

    if (item.type === 'reference' && (!item.referenceKind || item.referenceKind === 'libraryDocument') && item.documentId) {
      const sourceDocument = libraryDocuments.find((doc) => doc.id === item.documentId);
      if (sourceDocument) {
        handleOpenDocument(sourceDocument);
        return;
      }
    }
    handleOpenDocument(convertItemToDocument(item));
  };

  const openShareRequestModal = (item) => {
    setShareTargetItem(item);
    setShareDraft({
      targetProfession: item.profession || userInfo.department || '',
      targetSection: item.section || userInfo.section || '',
      targetCategory: item.category || (item.type === 'note' ? '个人笔记' : item.type === 'excerpt' ? '我的摘录' : '个人沉淀'),
      reason: item.summary ? `这条资料已在个人知识库沉淀，可补充到科室资料库：${item.summary}` : '这条资料适合沉淀到科室资料库，供同岗位人员复用。',
    });
    setShareError('');
    setShareModalVisible(true);
  };

  const closeShareRequestModal = () => {
    if (shareSubmitting) return;
    setShareModalVisible(false);
    setShareTargetItem(null);
    setShareError('');
  };

  const submitShareRequest = async () => {
    if (!shareTargetItem) return;
    if (!shareDraft.targetSection.trim()) {
      setShareError('请填写目标科室');
      return;
    }
    if (!shareDraft.reason.trim()) {
      setShareError('请填写共享理由');
      return;
    }

    setShareSubmitting(true);
    setShareError('');
    try {
      const data = await PrivateKnowledgeAPI.createShareRequest({
        privateItemId: shareTargetItem.id,
        title: shareTargetItem.title,
        sourceTitle: shareTargetItem.sourceTitle,
        itemType: shareTargetItem.type,
        targetProfession: shareDraft.targetProfession.trim(),
        targetSection: shareDraft.targetSection.trim(),
        targetCategory: shareDraft.targetCategory.trim(),
        reason: shareDraft.reason.trim(),
        item: shareTargetItem,
      });
      if (Array.isArray(data.shareRequests)) {
        setShareRequests(data.shareRequests);
      } else if (data.shareRequest) {
        setShareRequests((current) => [data.shareRequest, ...current.filter((item) => item.id !== data.shareRequest.id)]);
      }
      setShareModalVisible(false);
      setShareTargetItem(null);
      showFeedback('共享申请已提交，等待资料库负责人审核');
      refreshShareRequests();
    } catch (error) {
      setShareError(error?.message || '共享申请提交失败');
    } finally {
      setShareSubmitting(false);
    }
  };

  const loadPromotedLibraryDocument = async (shareRequest) => {
    if (!shareRequest?.promotedDocumentId) return null;
    const existingDocument = libraryDocuments.find((document) => (
      String(document.id) === String(shareRequest.promotedDocumentId)
    ));
    const seedDocument = existingDocument || {
      id: shareRequest.promotedDocumentId,
      title: shareRequest.title,
      name: shareRequest.title,
      category: shareRequest.targetCategory || '个人共享',
    };
    const detail = await loadLibraryDocumentDetail(seedDocument);
    const document = detail || seedDocument;
    await Promise.resolve(onLibraryDocumentPromoted?.(document));
    return document;
  };

  const reviewShareRequest = async (request, status) => {
    if (!request?.id || reviewActionId) return;
    const actionId = `${request.id}:${status}`;
    setReviewActionId(actionId);
    setReviewError('');
    try {
      const data = await PrivateKnowledgeAPI.updateShareRequest(request.id, {
        status,
        reviewNote: status === 'approved'
          ? '审核通过，已进入资料库'
          : '暂不进入资料库，请补充内容后重新申请',
      });
      setReviewShareRequests((current) => current.filter((item) => String(item.id) !== String(request.id)));
      if (data?.shareRequest) {
        setShareRequests((current) => [
          data.shareRequest,
          ...current.filter((item) => String(item.id) !== String(data.shareRequest.id)),
        ]);
        if (status === 'approved' && data.shareRequest.promotedDocumentId) {
          await loadPromotedLibraryDocument(data.shareRequest);
        }
      }
      showFeedback(status === 'approved' ? '已通过共享申请，资料已进入资料库' : '已退回共享申请');
      refreshShareRequests();
    } catch (error) {
      setReviewError(error?.message || '共享申请审核失败');
    } finally {
      setReviewActionId(null);
    }
  };

  const openPromotedShareDocument = async (shareRequest) => {
    if (!shareRequest?.promotedDocumentId) {
      showFeedback('这条共享申请已通过，资料库记录正在同步');
      refreshShareRequests();
      return;
    }
    const document = await loadPromotedLibraryDocument(shareRequest);
    if (document) handleOpenDocument(document);
  };

  useEffect(() => {
    if (launchIntent?.type !== 'private-knowledge-source') return;
    const source = launchIntent.source || {};
    const privateItemId = String(launchIntent.privateItemId || source.privateItemId || '').trim();
    const documentId = String(launchIntent.documentId || source.documentId || '').trim();
    const title = String(launchIntent.title || source.title || '').trim();
    const targetItem = knowledgeItems.find((item) => (
      (privateItemId && String(item.id) === privateItemId)
      || (documentId && String(item.documentId) === documentId)
      || (title && item.title === title)
    ));

    if (!targetItem) {
      if (title) setSearchQuery(title);
      showFeedback(title ? `已进入我的资料，正在按“${title}”搜索` : '已进入我的资料');
      onLaunchIntentConsumed?.(launchIntent.id);
      return;
    }

    const bookmarkId = (targetItem.bookmarkIds || []).find((id) => bookmarks.some((bookmark) => bookmark.id === id));
    const bookmarkIndex = bookmarks.findIndex((bookmark) => bookmark.id === bookmarkId);
    setSelectedItemIds([]);
    setActiveFolderId(null);
    setSearchQuery('');
    if (bookmarkIndex >= 0) {
      snapBookmarkToIndex(bookmarkIndex, { animated: true });
    }
    setFocusedKnowledgeItemId(targetItem.id);
    showFeedback(`已定位依据：${targetItem.title}`);
    setTimeout(() => {
      setFocusedKnowledgeItemId((current) => current === targetItem.id ? null : current);
    }, 2600);
    setTimeout(() => handleOpenKnowledgeItem(targetItem), 180);
    onLaunchIntentConsumed?.(launchIntent.id);
  }, [bookmarks, knowledgeItems, launchIntent, onLaunchIntentConsumed, snapBookmarkToIndex]);

  const openBookmarkModal = (mode, bookmark) => {
    setBookmarkModalMode(mode);
    setEditingBookmarkId(bookmark?.id || null);
    setBookmarkDraft({
      name: bookmark?.name || '',
      icon: bookmark?.icon || 'folder-outline',
      color: bookmark?.color || colors.secondary,
    });
    setBookmarkModalVisible(true);
  };

  const saveBookmark = () => {
    const name = bookmarkDraft.name.trim();
    if (!name) {
      Alert.alert('提示', '书签名称不能为空');
      return;
    }

    if (bookmarkModalMode === 'create') {
      const nextBookmark = {
        id: makeId('bookmark'),
        name,
        icon: bookmarkDraft.icon,
        color: bookmarkDraft.color,
        system: false,
      };
      setBookmarks((prev) => [...prev, nextBookmark]);
      setBookmarkModalVisible(false);
      setTimeout(() => snapBookmarkToIndex(bookmarks.length, { animated: true }), 0);
      return;
    }

    setBookmarks((prev) => prev.map((bookmark) => (
      bookmark.id === editingBookmarkId
        ? { ...bookmark, name, icon: bookmarkDraft.icon, color: bookmarkDraft.color }
        : bookmark
    )));
    setBookmarkModalVisible(false);
  };

  const moveBookmark = (bookmarkId, direction) => {
    setBookmarks((prev) => {
      const currentIndex = prev.findIndex((bookmark) => bookmark.id === bookmarkId);
      const targetIndex = currentIndex + direction;
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const [current] = next.splice(currentIndex, 1);
      next.splice(targetIndex, 0, current);
      setTimeout(() => snapBookmarkToIndex(targetIndex, { animated: true }), 0);
      return next;
    });
  };

  const deleteBookmark = (bookmark) => {
    if (!bookmark || bookmark.system) {
      Alert.alert('不能删除', '“待整理”是系统书签，用来接收未归类内容。');
      return;
    }

    const cleanup = (moveToInbox) => {
      setKnowledgeItems((prev) => prev.map((item) => {
        if (!item.bookmarkIds.includes(bookmark.id)) return item;
        const remaining = item.bookmarkIds.filter((id) => id !== bookmark.id);
        const nextIds = moveToInbox || remaining.length === 0
          ? uniqueIds([...remaining, SYSTEM_INBOX_ID])
          : remaining;
        return { ...item, bookmarkIds: nextIds, updatedAt: nowIso() };
      }));
      setBookmarks((prev) => {
        const next = prev.filter((item) => item.id !== bookmark.id);
        setTimeout(() => snapBookmarkToIndex(Math.min(activeBookmarkIndex, next.length - 1), { animated: true }), 0);
        return next;
      });
      setBookmarkModalVisible(false);
    };

    Alert.alert('删除书签', `删除“${bookmark.name}”不会删除资料库原文件。`, [
      { text: '取消', style: 'cancel' },
      { text: '资料移入待整理', onPress: () => cleanup(true) },
      { text: '仅删除关联', style: 'destructive', onPress: () => cleanup(false) },
    ]);
  };

  const toggleSelectItem = (itemId) => {
    setSelectedItemIds((prev) => (
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId]
    ));
  };

  const clearSelectionMode = () => {
    setSelectedItemIds([]);
  };

  const toggleSelectAllVisibleItems = () => {
    if (!visibleItems.length) return;
    const visibleIds = visibleItems.map((item) => item.id);
    const allVisibleSelected = visibleIds.every((id) => selectedItemIds.includes(id));
    setSelectedItemIds(allVisibleSelected ? [] : visibleIds);
  };

  const handleTogglePinned = () => {
    if (!selectedItemIds.length) return;
    const allPinned = selectedItems.length > 0 && selectedItems.every((item) => item.pinned);
    setKnowledgeItems((prev) => prev.map((item) => (
      selectedItemIds.includes(item.id)
        ? { ...item, pinned: !allPinned, updatedAt: nowIso() }
        : item
    )));
  };

  const syncFavoriteRemovals = async (items) => {
    const targets = (items || []).filter((item) => (
      item?.type === 'reference' &&
      item?.bookmarkIds?.includes(FAVORITE_BOOKMARK_ID)
    ));
    if (!targets.length) return { failed: false };

    const results = await Promise.all(targets.map((item) => unfavoritePrivateKnowledgeReference(item)));
    return {
      failed: results.some((result) => result?.remoteStatus === 'failed'),
    };
  };

  const removeFavoriteBookmarkForIds = (itemIds) => {
    const idSet = new Set(itemIds);
    setKnowledgeItems((prev) => prev.reduce((acc, item) => {
      if (!idSet.has(item.id)) {
        acc.push(item);
        return acc;
      }

      const updated = removeFavoriteBookmarkFromItem(item);
      if (updated) acc.push(updated);
      return acc;
    }, []));
  };

  const handleUnfavoriteKnowledgeItem = async (item) => {
    if (!item) return;
    const result = await syncFavoriteRemovals([item]);
    removeFavoriteBookmarkForIds([item.id]);
    showFeedback(result.failed ? '已从常用资料移出，后端同步失败' : '已取消收藏');
  };

  const removeSelectedFromCurrentBookmark = async () => {
    if (activeFolderId) {
      setKnowledgeItems((prev) => prev.map((item) => (
        selectedItemIds.includes(item.id)
          ? { ...item, folderIds: (item.folderIds || []).filter((id) => id !== activeFolderId), updatedAt: nowIso() }
          : item
      )));
      setSelectedItemIds([]);
      showFeedback(`已从「${activeFolder?.name || '文件夹'}」移出`);
      return;
    }
    if (selectedBookmarkId === FAVORITE_BOOKMARK_ID) {
      const result = await syncFavoriteRemovals(selectedItems);
      removeFavoriteBookmarkForIds(selectedItemIds);
      setSelectedItemIds([]);
      showFeedback(result.failed ? '已从常用资料移出，部分后端同步失败' : '已取消收藏');
      return;
    }
    if (selectedBookmarkId === SYSTEM_INBOX_ID) {
      Alert.alert('不能移出', '待整理是兜底书签，请先把内容加入其他书签，或直接删除个人项。');
      return;
    }
    setKnowledgeItems((prev) => prev.map((item) => {
      if (!selectedItemIds.includes(item.id)) return item;
      const remaining = item.bookmarkIds.filter((id) => id !== selectedBookmarkId);
      return {
        ...item,
        bookmarkIds: remaining.length ? remaining : [SYSTEM_INBOX_ID],
        updatedAt: nowIso(),
      };
    }));
    setSelectedItemIds([]);
    showFeedback('已从当前书签移出');
  };

  const performDeleteSelectedItems = async () => {
    const result = await syncFavoriteRemovals(selectedItems);
    setKnowledgeItems((prev) => prev.filter((item) => !selectedItemIds.includes(item.id)));
    setSelectedItemIds([]);
    showFeedback(result.failed ? '已删除所选内容，部分后端收藏同步失败' : '已删除所选内容');
  };

  const deleteSelectedItems = () => {
    if (!selectedItemIds.length) return;
    Alert.alert('删除所选内容', '资料库引用只会从“我的”移除，不会删除资料库原文件。个人文件、摘录和笔记会从本机原型数据中删除。', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: performDeleteSelectedItems,
      },
    ]);
  };

  const addSelectedToBookmark = (bookmarkId) => {
    setKnowledgeItems((prev) => prev.map((item) => (
      selectedItemIds.includes(item.id)
        ? { ...item, bookmarkIds: uniqueIds([...item.bookmarkIds, bookmarkId]), updatedAt: nowIso() }
        : item
    )));
    const target = bookmarks.find((bookmark) => bookmark.id === bookmarkId);
    setMoveModalVisible(false);
    setSelectedItemIds([]);
    showFeedback(`已加入「${target?.name || '书签'}」`);
  };

  const closeFolderPanel = () => {
    Keyboard.dismiss();
    setFolderModalVisible(false);
    setFolderPanelMode('list');
    setEditingFolderId(null);
    setDeletingFolderId(null);
    setAssigningFolderId(null);
    setSelectedFolderItemIds([]);
    setFolderDraft({ name: '' });
  };

  const openFolderActionPanel = (folder) => {
    if (!folder?.id) return;
    setDeletingFolderId(null);
    setFolderActionTargetId(folder.id);
  };

  const closeFolderActionPanel = () => {
    setFolderActionTargetId(null);
  };

  const openFolderFromActionPanel = (folder) => {
    if (!folder?.id) return;
    setSelectedItemIds([]);
    setActiveFolderId(folder.id);
    closeFolderActionPanel();
  };

  const assignFolderFromActionPanel = (folder) => {
    if (!folder?.id) return;
    closeFolderActionPanel();
    openAssignFolderModal(folder);
  };

  const renameFolderFromActionPanel = (folder) => {
    if (!folder?.id) return;
    closeFolderActionPanel();
    openFolderEditModal('edit', folder);
  };

  const deleteFolderFromActionPanel = (folder) => {
    if (!folder?.id) return;
    const perform = () => {
      closeFolderActionPanel();
      confirmDeleteFolder(folder);
    };
    const message = `删除“${folder.name}”只会取消文件夹归档，不会删除其中资料。`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(message)) perform();
      return;
    }
    Alert.alert('删除文件夹', message, [
      { text: '取消', style: 'cancel' },
      { text: '删除', style: 'destructive', onPress: perform },
    ]);
  };

  const openFolderEditModal = (mode, folder) => {
    setFolderEditMode(mode);
    setEditingFolderId(folder?.id || null);
    setDeletingFolderId(null);
    setFolderDraft({ name: folder?.name || '' });
    setFolderPanelMode('edit');
    setFolderModalVisible(true);
  };

  const saveFolder = () => {
    Keyboard.dismiss();
    const name = folderDraft.name.trim();
    if (!name) {
      Alert.alert('提示', '文件夹名称不能为空');
      return;
    }
    const duplicate = folders.some((folder) => (
      folder.bookmarkId === selectedBookmarkId
      && folder.id !== editingFolderId
      && folder.name === name
    ));
    if (duplicate) {
      Alert.alert('提示', '当前书签下已有同名文件夹');
      return;
    }

    if (folderEditMode === 'create') {
      const nextFolder = normalizeFolder({
        id: makeId('folder'),
        bookmarkId: selectedBookmarkId,
        name,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      });
      setFolders((prev) => [...prev, nextFolder]);
      setActiveFolderId(nextFolder.id);
      setFolderPanelMode('list');
      setEditingFolderId(null);
      setDeletingFolderId(null);
      setFolderDraft({ name: '' });
      showFeedback(`已创建「${name}」`);
      return;
    }

    setFolders((prev) => prev.map((folder) => (
      folder.id === editingFolderId
        ? { ...folder, name, updatedAt: nowIso() }
        : folder
    )));
    setFolderPanelMode('list');
    setEditingFolderId(null);
    setDeletingFolderId(null);
    setFolderDraft({ name: '' });
    showFeedback('文件夹已重命名');
  };

  const requestDeleteFolder = (folder) => {
    if (!folder) return;
    setDeletingFolderId(folder.id);
  };

  const confirmDeleteFolder = (folder) => {
    if (!folder) return;
    setFolders((prev) => prev.filter((item) => item.id !== folder.id));
    setKnowledgeItems((prev) => prev.map((item) => ({
      ...item,
      folderIds: (item.folderIds || []).filter((id) => id !== folder.id),
    })));
    if (activeFolderId === folder.id) setActiveFolderId(null);
    if (assigningFolderId === folder.id || editingFolderId === folder.id) {
      setAssigningFolderId(null);
      setEditingFolderId(null);
      setSelectedFolderItemIds([]);
      setFolderPanelMode('list');
    }
    if (folderActionTargetId === folder.id) setFolderActionTargetId(null);
    setDeletingFolderId(null);
    showFeedback('文件夹已删除');
  };

  const openAssignFolderModal = (folder) => {
    setAssigningFolderId(folder.id);
    setDeletingFolderId(null);
    setSelectedFolderItemIds([]);
    setFolderPanelMode('assign');
    setFolderModalVisible(true);
  };

  const toggleFolderItemSelection = (itemId) => {
    const item = itemsById[itemId];
    if (item?.folderIds?.includes(assigningFolderId)) {
      showFeedback('这项内容已在文件夹中');
      return;
    }
    setSelectedFolderItemIds((prev) => (
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId]
    ));
  };

  const addSelectedItemsToFolder = () => {
    const folder = currentBookmarkFolders.find((item) => item.id === assigningFolderId);
    const effectiveIds = selectedFolderItemIds.filter((itemId) => !itemsById[itemId]?.folderIds?.includes(assigningFolderId));
    if (!folder || !effectiveIds.length) {
      showFeedback(selectedFolderItemIds.length ? '所选内容已在文件夹中' : '请先选择要加入的内容');
      return;
    }
    setKnowledgeItems((prev) => prev.map((item) => (
      effectiveIds.includes(item.id)
        ? { ...item, folderIds: uniqueIds([...(item.folderIds || []), folder.id]), updatedAt: nowIso() }
        : item
    )));
    setFolderPanelMode('list');
    setAssigningFolderId(null);
    setSelectedFolderItemIds([]);
    setActiveFolderId(folder.id);
    showFeedback(`已加入 ${effectiveIds.length} 项到「${folder.name}」`);
  };

  const handleImportFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'text/csv',
          'text/markdown',
          'text/plain',
        ],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;

      const importedItems = result.assets.map((file) => normalizeItem({
        id: makeId('knowledge-file'),
        type: 'personalFile',
        title: file.name?.replace(/\.[^/.]+$/, '') || '个人文件',
        sourceTitle: `${userInfo.name || '用户'}导入`,
        fileName: file.name,
        bookmarkIds: [selectedBookmarkId || SYSTEM_INBOX_ID],
        folderIds: activeFolderId ? [activeFolderId] : [],
        tags: ['导入文件'],
        summary: `个人导入文件：${file.name || '未命名文件'}`,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }));

      setKnowledgeItems((prev) => [...importedItems, ...prev]);
      showFeedback(`已导入 ${importedItems.length} 个文件`);
    } catch (err) {
      Alert.alert('导入失败', err.message);
    }
  };

  const closeAddDocumentModal = () => {
    Keyboard.dismiss();
    setAddDocModalVisible(false);
    setDocumentSearchQuery('');
    setDocumentBrowsePath({ profession: null, section: null, groupKey: null });
    setSelectedReferenceKeys([]);
  };

  const toggleReferenceSelection = (option) => {
    if (!option?.key) return;
    if (currentBookmarkReferenceKeys.has(option.key)) {
      showFeedback('这项资料已在当前书签中');
      return;
    }
    setSelectedReferenceKeys((prev) => (
      prev.includes(option.key)
        ? prev.filter((key) => key !== option.key)
        : [...prev, option.key]
    ));
  };

  const createKnowledgeItemFromReference = (option) => {
    const common = {
      id: makeStableItemId('knowledge-ref', option.key),
      type: 'reference',
      referenceKind: option.referenceKind,
      title: option.title,
      sourceTitle: option.path || option.source || '资料库',
      bookmarkIds: [selectedBookmarkId],
      folderIds: activeFolderId ? [activeFolderId] : [],
      tags: option.tags?.slice(0, 4) || ['资料库'],
      summary: option.summary || '从资料库加入的资料引用。',
      profession: option.profession,
      section: option.section,
      category: option.category,
      groupId: option.groupId,
      groupName: option.groupName,
      fileId: option.fileId,
      fileName: option.fileName,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };

    if (option.referenceKind === 'libraryDocument') {
      return normalizeItem({
        ...common,
        documentId: option.document?.id,
        sourceTitle: option.source || option.path || '资料库',
      });
    }
    return normalizeItem(common);
  };

  const addSelectedReferencesToBookmark = () => {
    if (!selectedReferenceOptions.length) {
      showFeedback(selectedReferenceKeys.length ? '这些资料已在当前书签中' : '请先选择资料');
      return;
    }

    setKnowledgeItems((prev) => {
      const next = [...prev];
      selectedReferenceOptions.forEach((option) => {
        const existingIndex = next.findIndex((item) => getReferenceKeyFromItem(item) === option.key);
        if (existingIndex >= 0) {
          next[existingIndex] = {
            ...next[existingIndex],
            bookmarkIds: uniqueIds([...next[existingIndex].bookmarkIds, selectedBookmarkId]),
            updatedAt: nowIso(),
          };
          return;
        }
        next.unshift(createKnowledgeItemFromReference(option));
      });
      return next;
    });
    closeAddDocumentModal();
    showFeedback(`已加入 ${selectedReferenceOptions.length} 项到「${activeBookmark.name}」`);
  };

  const saveNote = () => {
    const title = noteDraft.title.trim();
    const summary = noteDraft.summary.trim();
    if (!title) {
      Alert.alert('提示', '笔记标题不能为空');
      return;
    }
    setKnowledgeItems((prev) => [
      normalizeItem({
        id: makeId('knowledge-note'),
        type: 'note',
        title,
        sourceTitle: `${userInfo.name || '用户'}的个人笔记`,
        bookmarkIds: [selectedBookmarkId || SYSTEM_INBOX_ID],
        folderIds: activeFolderId ? [activeFolderId] : [],
        tags: ['个人笔记'],
        summary,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }),
      ...prev,
    ]);
    setNoteDraft({ title: '', summary: '' });
    setNoteModalVisible(false);
    showFeedback('笔记已保存');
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
        setSelectedDoc(nextDocument);
        const saved = await saveLibraryDocuments(nextDocuments);
        if (!saved) {
          setSelectedDoc(previousDocument || selectedDoc);
          throw new Error('本地存储空间不足，未能保存资料变更。');
        }
        onDocumentUpdated?.(nextDocument);
      }}
      onDocumentDeleted={async (deletedDocument) => {
        const nextDocuments = libraryDocuments.filter((item) => String(item.id) !== String(deletedDocument.id));
        const saved = await saveLibraryDocuments(nextDocuments);
        if (!saved) {
          throw new Error('本地存储空间不足，未能保存删除结果。');
        }
        setKnowledgeItems((current) => current.filter((item) => String(item.documentId) !== String(deletedDocument.id)));
        setSelectedDoc(null);
        onDocumentDeleted?.(deletedDocument);
      }}
    />
  );

  const renderPrivateSkeleton = () => (
    <ScrollView
      style={[styles.page, styles.privatePage]}
      contentContainerStyle={[styles.pageContent, styles.privatePageContent, isWide && styles.pageContentWide]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.privateSkeletonLayout, isWide && styles.privateSkeletonLayoutWide]}>
        <Animated.View style={[styles.privateSkeletonHero, privateSkeletonStyle]}>
          <View style={styles.privateSkeletonLineLarge} />
          <View style={styles.privateSkeletonLineMedium} />
          <View style={styles.privateSkeletonAvatar} />
        </Animated.View>
        <Animated.View style={[styles.privateSkeletonPanel, privateSkeletonStyle]}>
          <View style={styles.privateSkeletonLineMedium} />
          <View style={styles.privateSkeletonLineSmall} />
          <View style={styles.privateSkeletonRow} />
          <View style={styles.privateSkeletonRow} />
        </Animated.View>
      </View>
    </ScrollView>
  );

  const renderTaskInbox = () => {
    const summaryParts = [
      pendingTaskCount ? `协作 ${pendingTaskCount} 项` : '',
      pendingShareReviewCount ? `共享审核 ${pendingShareReviewCount} 项` : '',
    ].filter(Boolean);
    const inboxText = summaryParts.length
      ? `${summaryParts.join(' · ')}需要处理`
      : reviewError
        ? '共享审核同步异常，点此查看'
        : '当前没有需要处理的事项';
    const inboxIcon = reviewError
      ? 'alert-circle-outline'
      : pendingTaskCount
        ? 'handshake-outline'
        : pendingShareReviewCount
          ? 'clipboard-check-outline'
          : 'check-circle-outline';
    const inboxIconColor = reviewError ? colors.rose : colors.secondary;

    return (
      <TouchableOpacity
        style={[styles.taskInbox, !hasActionInboxSignal && styles.taskInboxQuiet]}
        activeOpacity={0.78}
        accessibilityRole="button"
        accessibilityLabel={hasActionInboxSignal ? `查看待处理事项，共 ${actionInboxCount} 项` : '暂无待处理事项'}
        onPress={() => {
          if (hasActionInboxSignal) {
            setActionInboxVisible(true);
            return;
          }
          onTabChange?.('community');
        }}
      >
        <View style={[styles.taskInboxIcon, reviewError && styles.taskInboxIconError]}>
          <MaterialCommunityIcons name={inboxIcon} size={22} color={inboxIconColor} />
        </View>
        <View style={styles.taskInboxBody}>
          <Text style={styles.taskInboxTitle}>待我处理</Text>
          <Text style={styles.taskInboxText} numberOfLines={1}>
            {inboxText}
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textSecondary} />
      </TouchableOpacity>
    );
  };

  const renderActionInboxModal = () => (
    <Modal visible={actionInboxVisible} transparent animationType="fade" onRequestClose={() => setActionInboxVisible(false)}>
      <View style={styles.modalOverlay}>
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setActionInboxVisible(false)} />
        <View style={[styles.sheet, styles.actionInboxSheet]}>
          <View style={styles.actionInboxHeader}>
            <View style={styles.actionInboxTitleBlock}>
              <Text style={styles.sheetTitle}>待我处理</Text>
              <Text style={styles.sheetCaption}>
                {actionInboxCount ? `共有 ${actionInboxCount} 项需要处理` : '当前没有需要处理的事项'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.documentPickerClose}
              activeOpacity={0.72}
              accessibilityRole="button"
              accessibilityLabel="关闭待处理事项"
              onPress={() => setActionInboxVisible(false)}
            >
              <MaterialCommunityIcons name="close" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {pendingTaskCount ? (
            <TouchableOpacity
              style={styles.actionInboxRoute}
              activeOpacity={0.78}
              accessibilityRole="button"
              accessibilityLabel="前往搭子处理协作事项"
              onPress={() => {
                setActionInboxVisible(false);
                onTabChange?.('community');
              }}
            >
              <View style={styles.actionInboxRouteIcon}>
                <MaterialCommunityIcons name="handshake-outline" size={21} color={colors.secondary} />
              </View>
              <View style={styles.actionInboxRouteBody}>
                <Text style={styles.actionInboxRouteTitle}>搭子协作</Text>
                <Text style={styles.actionInboxRouteText}>{pendingTaskCount} 项协作邀请、审批或任务进展待查看</Text>
              </View>
              <View style={styles.actionInboxRouteButton}>
                <Text style={styles.actionInboxRouteButtonText}>去处理</Text>
              </View>
            </TouchableOpacity>
          ) : null}

          {canReviewShareRequests || reviewError ? (
            <View style={styles.actionInboxGroup}>
              <View style={styles.actionInboxGroupHeader}>
                <Text style={styles.actionInboxGroupTitle}>共享审核</Text>
                <TouchableOpacity
                  style={styles.actionInboxRefresh}
                  activeOpacity={0.72}
                  accessibilityRole="button"
                  accessibilityLabel="刷新共享审核"
                  onPress={() => refreshShareRequests()}
                >
                  <MaterialCommunityIcons name="refresh" size={17} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {reviewError ? (
                <View style={styles.shareReviewError}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.rose} />
                  <Text style={styles.shareReviewErrorText} numberOfLines={2}>{reviewError}</Text>
                </View>
              ) : null}

              {reviewShareRequests.length ? reviewShareRequests.slice(0, 4).map((request) => {
                const approving = reviewActionId === `${request.id}:approved`;
                const rejecting = reviewActionId === `${request.id}:rejected`;
                const disabled = Boolean(reviewActionId);
                const requesterName = request.requester?.name || '申请人';
                const targetLine = [
                  request.targetProfession,
                  request.targetSection,
                  request.targetCategory,
                ].filter(Boolean).join(' · ');

                return (
                  <View key={request.id} style={styles.shareReviewRow}>
                    <View style={styles.shareReviewRowBody}>
                      <Text style={styles.shareReviewRowTitle} numberOfLines={1}>{request.title}</Text>
                      <Text style={styles.shareReviewRowMeta} numberOfLines={1}>
                        {requesterName}{targetLine ? ` · ${targetLine}` : ''}
                      </Text>
                      {request.reason ? (
                        <Text style={styles.shareReviewReason} numberOfLines={2}>{request.reason}</Text>
                      ) : null}
                    </View>
                    <View style={styles.shareReviewActions}>
                      <TouchableOpacity
                        style={[styles.shareReviewAction, styles.shareReviewApprove, disabled && styles.shareReviewActionDisabled]}
                        activeOpacity={0.74}
                        accessibilityRole="button"
                        accessibilityLabel={`通过共享申请：${request.title}`}
                        accessibilityState={{ disabled }}
                        disabled={disabled}
                        onPress={() => reviewShareRequest(request, 'approved')}
                      >
                        <MaterialCommunityIcons name={approving ? 'loading' : 'check'} size={16} color={colors.white} />
                        <Text style={styles.shareReviewApproveText}>{approving ? '处理中' : '通过'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.shareReviewAction, styles.shareReviewReject, disabled && styles.shareReviewActionDisabled]}
                        activeOpacity={0.74}
                        accessibilityRole="button"
                        accessibilityLabel={`退回共享申请：${request.title}`}
                        accessibilityState={{ disabled }}
                        disabled={disabled}
                        onPress={() => reviewShareRequest(request, 'rejected')}
                      >
                        <MaterialCommunityIcons name={rejecting ? 'loading' : 'close'} size={16} color={colors.rose} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              }) : !reviewError ? (
                <View style={styles.actionInboxEmpty}>
                  <MaterialCommunityIcons name="check-circle-outline" size={18} color={colors.secondary} />
                  <Text style={styles.actionInboxEmptyText}>暂无共享审核事项</Text>
                </View>
              ) : null}

              {reviewShareRequests.length > 4 ? (
                <Text style={styles.actionInboxMoreText}>还有 {reviewShareRequests.length - 4} 项共享审核，可刷新后继续处理。</Text>
              ) : null}
            </View>
          ) : null}

          {!actionInboxCount && !reviewError ? (
            <View style={styles.actionInboxEmptyLarge}>
              <MaterialCommunityIcons name="check-decagram-outline" size={28} color={colors.secondary} />
              <Text style={styles.actionInboxEmptyTitle}>今天很清爽</Text>
              <Text style={[styles.actionInboxEmptyText, styles.actionInboxEmptyTextCentered]}>
                没有协作事项或知识库共享审核需要处理。
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );

  const renderShareReviewQueue = () => {
    if (!canReviewShareRequests && !reviewError) return null;
    if (!reviewShareRequests.length && !reviewError) return null;

    return (
      <View style={styles.shareReviewQueue}>
        <View style={styles.shareReviewHeader}>
          <View style={styles.shareReviewIcon}>
            <MaterialCommunityIcons name="clipboard-check-outline" size={20} color={colors.secondary} />
          </View>
          <View style={styles.shareReviewTitleBlock}>
            <Text style={styles.shareReviewTitle}>共享审核</Text>
            <Text style={styles.shareReviewMeta}>{reviewShareRequests.length} 项待处理</Text>
          </View>
          <TouchableOpacity
            style={styles.shareReviewRefresh}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="刷新共享审核列表"
            onPress={() => refreshShareRequests()}
          >
            <MaterialCommunityIcons name="refresh" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        {reviewError ? (
          <View style={styles.shareReviewError}>
            <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.rose} />
            <Text style={styles.shareReviewErrorText} numberOfLines={2}>{reviewError}</Text>
          </View>
        ) : null}
        {reviewShareRequests.slice(0, 4).map((request) => {
          const approving = reviewActionId === `${request.id}:approved`;
          const rejecting = reviewActionId === `${request.id}:rejected`;
          const disabled = Boolean(reviewActionId);
          const requesterName = request.requester?.name || '申请人';
          const targetLine = [
            request.targetProfession,
            request.targetSection,
            request.targetCategory,
          ].filter(Boolean).join(' · ');

          return (
            <View key={request.id} style={styles.shareReviewRow}>
              <View style={styles.shareReviewRowBody}>
                <Text style={styles.shareReviewRowTitle} numberOfLines={1}>{request.title}</Text>
                <Text style={styles.shareReviewRowMeta} numberOfLines={1}>
                  {requesterName}{targetLine ? ` · ${targetLine}` : ''}
                </Text>
                {request.reason ? (
                  <Text style={styles.shareReviewReason} numberOfLines={2}>{request.reason}</Text>
                ) : null}
              </View>
              <View style={styles.shareReviewActions}>
                <TouchableOpacity
                  style={[styles.shareReviewAction, styles.shareReviewApprove, disabled && styles.shareReviewActionDisabled]}
                  activeOpacity={0.74}
                  accessibilityRole="button"
                  accessibilityLabel={`通过共享申请：${request.title}`}
                  accessibilityState={{ disabled }}
                  disabled={disabled}
                  onPress={() => reviewShareRequest(request, 'approved')}
                >
                  <MaterialCommunityIcons name={approving ? 'loading' : 'check'} size={16} color={colors.white} />
                  <Text style={styles.shareReviewApproveText}>{approving ? '处理中' : '通过'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.shareReviewAction, styles.shareReviewReject, disabled && styles.shareReviewActionDisabled]}
                  activeOpacity={0.74}
                  accessibilityRole="button"
                  accessibilityLabel={`退回共享申请：${request.title}`}
                  accessibilityState={{ disabled }}
                  disabled={disabled}
                  onPress={() => reviewShareRequest(request, 'rejected')}
                >
                  <MaterialCommunityIcons name={rejecting ? 'loading' : 'close'} size={16} color={colors.rose} />
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  const renderReviewReminders = () => {
    if (!reviewReminderItems.length) return null;
    const meta = [
      reviewSummary.due ? `${reviewSummary.due} 项到期` : '',
      reviewSummary.upcoming ? `${reviewSummary.upcoming} 项即将复习` : '',
    ].filter(Boolean).join(' · ');

    return (
      <View style={styles.reviewPanel}>
        <View style={styles.reviewHeader}>
          <View style={styles.reviewIcon}>
            <MaterialCommunityIcons name="bell-ring-outline" size={20} color={colors.warningText} />
          </View>
          <View style={styles.reviewTitleBlock}>
            <Text style={styles.reviewTitle}>复习提醒</Text>
            <Text style={styles.reviewMeta} numberOfLines={1}>{meta || '暂无到期复习'}</Text>
          </View>
          <TouchableOpacity
            style={styles.reviewRefresh}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="刷新复习提醒"
            onPress={() => refreshLearningProgress()}
          >
            <MaterialCommunityIcons name="refresh" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {reviewReminderItems.map(({ document, isDue, review }) => {
          const documentId = String(document.id);
          const updating = learningUpdatingId === documentId;
          const ownerLine = [
            document.profession || document.owner,
            document.section,
            document.category,
          ].filter(Boolean).join(' · ');

          return (
            <View key={`${documentId}:${review.time}`} style={styles.reviewRow}>
              <View style={styles.reviewRowBody}>
                <View style={styles.reviewRowTop}>
                  <Text style={styles.reviewRowTitle} numberOfLines={1}>{document.title || document.name}</Text>
                  <View style={[styles.reviewDueBadge, isDue ? styles.reviewDueBadgeActive : styles.reviewDueBadgeUpcoming]}>
                    <Text style={[styles.reviewDueText, isDue ? styles.reviewDueTextActive : styles.reviewDueTextUpcoming]} numberOfLines={1}>
                      {review.label}
                    </Text>
                  </View>
                </View>
                <Text style={styles.reviewRowMeta} numberOfLines={1}>
                  {ownerLine || '资料库'} · {formatItemDate(new Date(review.time).toISOString())}
                </Text>
              </View>
              <View style={styles.reviewActions}>
                <TouchableOpacity
                  style={[styles.reviewPrimaryButton, updating && styles.learningButtonDisabled]}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel={`复习资料：${document.title || document.name}`}
                  accessibilityState={{ disabled: updating }}
                  disabled={updating}
                  onPress={() => startLearningDocument(document)}
                >
                  <Text style={styles.reviewPrimaryText}>{updating ? '同步中' : '复习'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.reviewDoneButton, updating && styles.learningButtonDisabled]}
                  activeOpacity={0.74}
                  accessibilityRole="button"
                  accessibilityLabel={`完成复习：${document.title || document.name}`}
                  accessibilityState={{ disabled: updating }}
                  disabled={updating}
                  onPress={() => completeReviewDocument(document)}
                >
                  <MaterialCommunityIcons name={updating ? 'loading' : 'check'} size={16} color={colors.warningText} />
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  const renderDownloadHistory = () => {
    if (!recentDownloadItems.length && !downloadHistoryError) return null;
    const headerMeta = downloadHistoryError
      ? '同步失败'
      : `${downloadHistory.length} 条下载记录`;

    return (
      <View style={styles.downloadPanel}>
        <View style={styles.downloadHeader}>
          <View style={styles.downloadIcon}>
            <MaterialCommunityIcons name="download-circle-outline" size={20} color={colors.infoText} />
          </View>
          <View style={styles.downloadTitleBlock}>
            <Text style={styles.downloadTitle}>下载历史</Text>
            <Text style={styles.downloadMeta} numberOfLines={1}>{headerMeta}</Text>
          </View>
          <TouchableOpacity
            style={styles.downloadRefresh}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="刷新下载历史"
            onPress={() => refreshDownloadHistory()}
          >
            <MaterialCommunityIcons name="refresh" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {downloadHistoryError ? (
          <View style={styles.downloadError}>
            <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.errorText} />
            <Text style={styles.downloadErrorText} numberOfLines={2}>{downloadHistoryError}</Text>
          </View>
        ) : null}

        {recentDownloadItems.map((record) => {
          const metaParts = [
            record.fileName,
            [record.category, record.version].filter(Boolean).join(' · '),
            record.downloadedAt ? formatReadingDate(record.downloadedAt) : '',
          ].filter(Boolean);
          const key = record.id || `${record.documentId || record.title}:${record.downloadedAt || ''}`;

          return (
            <TouchableOpacity
              key={key}
              style={styles.downloadRow}
              activeOpacity={0.76}
              accessibilityRole="button"
              accessibilityLabel={`打开下载记录：${record.title || record.fileName || '下载资料'}`}
              onPress={() => openDownloadedDocument(record)}
            >
              <View style={styles.downloadFilePill}>
                <MaterialCommunityIcons name="file-document-outline" size={16} color={colors.infoText} />
              </View>
              <View style={styles.downloadRowBody}>
                <Text style={styles.downloadRowTitle} numberOfLines={1}>
                  {record.title || record.fileName || '下载资料'}
                </Text>
                <Text style={styles.downloadRowMeta} numberOfLines={1}>
                  {metaParts.join(' · ') || '资料库下载记录'}
                </Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const renderActivityHistory = () => {
    if (!recentActivityItems.length && !activityHistoryError) return null;
    const headerMeta = activityHistoryError
      ? '同步失败'
      : `${activityHistory.length} 条操作记录`;

    return (
      <View style={styles.activityPanel}>
        <View style={styles.activityHeader}>
          <View style={styles.activityIcon}>
            <MaterialCommunityIcons name="history" size={20} color={colors.secondary} />
          </View>
          <View style={styles.activityTitleBlock}>
            <Text style={styles.activityTitle}>最近活动</Text>
            <Text style={styles.activityMeta} numberOfLines={1}>{headerMeta}</Text>
          </View>
          <TouchableOpacity
            style={styles.activityRefresh}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="刷新最近活动"
            onPress={() => refreshActivityHistory()}
          >
            <MaterialCommunityIcons name="refresh" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {activityHistoryError ? (
          <View style={styles.activityError}>
            <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.errorText} />
            <Text style={styles.activityErrorText} numberOfLines={2}>{activityHistoryError}</Text>
          </View>
        ) : null}

        {recentActivityItems.map((record) => {
          const action = String(record.action || '');
          const canOpen = record.resourceType === 'library_document';
          const iconName = action.includes('download')
            ? 'download-outline'
            : action.includes('version')
              ? 'file-upload-outline'
              : action.includes('share')
                ? 'share-variant-outline'
                : action.includes('delete')
                  ? 'delete-outline'
                  : 'file-document-outline';
          const metaParts = [
            record.resourceTypeLabel,
            [record.category, record.version].filter(Boolean).join(' · '),
            record.occurredAt ? formatReadingDate(record.occurredAt) : '',
          ].filter(Boolean);

          return (
            <TouchableOpacity
              key={record.id}
              style={[styles.activityRow, !canOpen && styles.activityRowPassive]}
              activeOpacity={canOpen ? 0.76 : 1}
              accessibilityRole={canOpen ? 'button' : 'text'}
              accessibilityLabel={`${record.actionLabel || '活动'}：${record.resourceName || record.title || '操作记录'}`}
              disabled={!canOpen}
              onPress={() => openActivityRecord(record)}
            >
              <View style={styles.activityRowIcon}>
                <MaterialCommunityIcons name={iconName} size={16} color={colors.secondary} />
              </View>
              <View style={styles.activityRowBody}>
                <View style={styles.activityRowTop}>
                  <Text style={styles.activityRowTitle} numberOfLines={1}>
                    {record.resourceName || record.title || '操作记录'}
                  </Text>
                  <View style={styles.activityActionPill}>
                    <Text style={styles.activityActionText} numberOfLines={1}>{record.actionLabel || '活动'}</Text>
                  </View>
                </View>
                <Text style={styles.activityRowMeta} numberOfLines={1}>
                  {metaParts.join(' · ') || '操作历史'}
                </Text>
              </View>
              {canOpen ? (
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const renderLearningChecklist = () => {
    if (!requiredLearningItems.length && !learningError) return null;
    const headerMeta = learningSummary.total
      ? `${learningSummary.completed}/${learningSummary.total} 完成 · ${learningSummary.percent}%`
      : '暂无匹配清单';

    return (
      <View style={styles.learningPanel}>
        <View style={styles.learningHeader}>
          <View style={styles.learningIcon}>
            <MaterialCommunityIcons name="school-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.learningTitleBlock}>
            <Text style={styles.learningTitle}>岗位必学</Text>
            <Text style={styles.learningMeta} numberOfLines={1}>
              {headerMeta}{learningSummary.inProgress ? ` · ${learningSummary.inProgress} 项学习中` : ''}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.learningRefresh}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="刷新岗位必学进度"
            onPress={() => refreshLearningProgress()}
          >
            <MaterialCommunityIcons name="refresh" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.learningSummaryTrack}>
          <View style={[styles.learningSummaryFill, { width: `${learningSummary.percent}%` }]} />
        </View>

        {learningError ? (
          <View style={styles.learningError}>
            <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.errorText} />
            <Text style={styles.learningErrorText} numberOfLines={2}>{learningError}</Text>
          </View>
        ) : null}

        {requiredLearningItems.map(({ document, status, progressPercent }) => {
          const documentId = String(document.id);
          const statusMeta = learningStatusMeta[status] || learningStatusMeta.not_started;
          const updating = learningUpdatingId === documentId;
          const primaryLabel = status === 'completed' || status === 'review_due'
            ? '复习'
            : status === 'in_progress'
              ? '继续'
              : '学习';
          const ownerLine = [
            document.profession || document.owner,
            document.section,
            document.category,
          ].filter(Boolean).join(' · ');

          return (
            <View key={documentId} style={styles.learningRow}>
              <View style={styles.learningRowBody}>
                <View style={styles.learningRowTop}>
                  <Text style={styles.learningRowTitle} numberOfLines={1}>{document.title || document.name}</Text>
                  <View style={[styles.learningStatusBadge, { backgroundColor: statusMeta.background }]}>
                    <MaterialCommunityIcons name={statusMeta.icon} size={12} color={statusMeta.color} />
                    <Text style={[styles.learningStatusText, { color: statusMeta.color }]} numberOfLines={1}>
                      {statusMeta.label}
                    </Text>
                  </View>
                </View>
                <Text style={styles.learningRowMeta} numberOfLines={1}>
                  {ownerLine || '资料库'}
                </Text>
                <View style={styles.learningRowProgress}>
                  <View style={styles.learningRowTrack}>
                    <View style={[styles.learningRowFill, { width: `${progressPercent}%` }]} />
                  </View>
                  <Text style={styles.learningPercent}>{progressPercent}%</Text>
                </View>
              </View>
              <View style={styles.learningActions}>
                <TouchableOpacity
                  style={[styles.learningPrimaryButton, updating && styles.learningButtonDisabled]}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel={`${primaryLabel}必学资料：${document.title || document.name}`}
                  accessibilityState={{ disabled: updating }}
                  disabled={updating}
                  onPress={() => startLearningDocument(document)}
                >
                  <Text style={styles.learningPrimaryText}>{updating ? '同步中' : primaryLabel}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.learningCompleteButton,
                    status === 'completed' && styles.learningCompleteButtonDone,
                    updating && styles.learningButtonDisabled,
                  ]}
                  activeOpacity={0.74}
                  accessibilityRole="button"
                  accessibilityLabel={`标记必学资料已完成：${document.title || document.name}`}
                  accessibilityState={{ disabled: updating || status === 'completed' }}
                  disabled={updating || status === 'completed'}
                  onPress={() => completeLearningDocument(document)}
                >
                  <MaterialCommunityIcons
                    name={updating ? 'loading' : 'check'}
                    size={16}
                    color={status === 'completed' ? colors.successText : colors.primary}
                  />
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  const renderResumeStrip = () => {
    if (!privateResumeDocument && privateRecentDocuments.length === 0) return null;
    const doc = privateResumeDocument || privateRecentDocuments[0];
    return (
      <TouchableOpacity
        style={styles.resumeStrip}
        activeOpacity={0.76}
        accessibilityRole="button"
        accessibilityLabel={`继续查看资料：${doc.title}`}
        onPress={() => handleOpenDocument(doc)}
      >
        <MaterialCommunityIcons name="book-open-page-variant-outline" size={20} color={colors.primary} />
        <View style={styles.resumeStripBody}>
          <Text style={styles.resumeStripTitle} numberOfLines={1}>继续查看：{doc.title}</Text>
          <Text style={styles.resumeStripMeta} numberOfLines={1}>
            {doc.openedAt || doc.updatedAt ? formatReadingDate(doc.openedAt || doc.updatedAt) : '最近查看'}
            {doc.owner ? ` · ${doc.owner}` : ''}
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
    );
  };

  const renderFavoriteSyncStatus = () => {
    if (!favoriteSyncing && !favoriteSyncError) return null;
    const isError = Boolean(favoriteSyncError);
    return (
      <View style={[styles.favoriteSyncBanner, isError && styles.favoriteSyncBannerError]}>
        <MaterialCommunityIcons
          name={isError ? 'cloud-alert-outline' : 'cloud-sync-outline'}
          size={18}
          color={isError ? colors.errorText : colors.secondary}
        />
        <Text style={[styles.favoriteSyncText, isError && styles.favoriteSyncTextError]} numberOfLines={2}>
          {isError ? `资料库收藏同步失败：${favoriteSyncError}` : '正在同步资料库收藏'}
        </Text>
        {isError ? (
          <TouchableOpacity
            style={styles.favoriteSyncRetry}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="重试同步资料库收藏"
            onPress={() => refreshRemoteFavorites({ silent: false })}
          >
            <Text style={styles.favoriteSyncRetryText}>重试</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const renderPrivateSyncStatus = () => {
    if (!privateSyncing && !privateSyncError) return null;
    const isError = Boolean(privateSyncError);
    const syncedLabel = privateSyncedAt
      ? ` · 上次 ${new Date(privateSyncedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`
      : '';
    return (
      <View style={[styles.favoriteSyncBanner, isError && styles.favoriteSyncBannerError]}>
        <MaterialCommunityIcons
          name={isError ? 'cloud-alert-outline' : 'cloud-sync-outline'}
          size={18}
          color={isError ? colors.errorText : colors.secondary}
        />
        <Text style={[styles.favoriteSyncText, isError && styles.favoriteSyncTextError]} numberOfLines={2}>
          {isError ? `个人知识空间同步失败：${privateSyncError}` : `正在保存个人知识库${syncedLabel}`}
        </Text>
        {isError ? (
          <TouchableOpacity
            style={styles.favoriteSyncRetry}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="重试同步个人知识空间"
            onPress={() => refreshRemotePrivateWorkspace()}
          >
            <Text style={styles.favoriteSyncRetryText}>重试</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const renderPrivateOverview = () => (
    <View style={styles.privateOverview}>
      <View style={styles.privateOverviewHead}>
        <View>
          <Text style={styles.privateOverviewKicker}>知识资产</Text>
          <Text style={styles.privateOverviewTitle}>资料、摘录和笔记统一管理</Text>
        </View>
        <View style={styles.privateOverviewBadge}>
          <Text style={styles.privateOverviewBadgeText}>{bookmarks.length} 个书签</Text>
        </View>
      </View>
      <View style={styles.privateOverviewStats}>
        <View style={styles.privateOverviewStat}>
          <Text style={styles.privateOverviewValue}>{privateSummary.total}</Text>
          <Text style={styles.privateOverviewLabel}>全部内容</Text>
        </View>
        <View style={styles.privateOverviewDivider} />
        <View style={styles.privateOverviewStat}>
          <Text style={styles.privateOverviewValue}>{privateSummary.referenceCount}</Text>
          <Text style={styles.privateOverviewLabel}>资料引用</Text>
        </View>
        <View style={styles.privateOverviewDivider} />
        <View style={styles.privateOverviewStat}>
          <Text style={styles.privateOverviewValue}>{privateSummary.inboxCount}</Text>
          <Text style={styles.privateOverviewLabel}>待整理</Text>
        </View>
      </View>
    </View>
  );

  const renderBookmarkWheel = () => {
    const trackY = Animated.multiply(bookmarkScrollY, -1);
    const lensScale = bookmarkLensPulse.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.035],
    });
    const lensTranslateY = bookmarkLensPulse.interpolate({
      inputRange: [0, 1],
      outputRange: [0, -1],
    });
    return (
      <View style={[styles.bookmarkRail, { width: bookmarkW }]}>
        <View style={styles.bookmarkWheel}>
          <Animated.View
            style={[
              styles.bookmarkGlassLens,
              {
                height: BK_H - 20,
                borderColor: colors.borderSoft,
                backgroundColor: 'rgba(255,255,255,0.68)',
                opacity: isSearching ? 0.54 : 1,
                transform: [
                  { translateY: lensTranslateY },
                  { scale: lensScale },
                ],
              },
            ]}
            pointerEvents="none"
          />
          <View
            style={[styles.bookmarkGesture, isSearching && styles.bookmarkGesturePaused]}
            {...(!isSearching ? bookmarkPanResponder.panHandlers : {})}
          >
            <Animated.View style={[styles.bookmarkTrack, { transform: [{ translateY: trackY }] }]}>
              {bookmarks.map((bookmark, index) => {
                const active = index === activeBookmarkIndex && !isSearching;
                const inputRange = [
                  (index - 2) * BK_H,
                  (index - 1) * BK_H,
                  index * BK_H,
                  (index + 1) * BK_H,
                  (index + 2) * BK_H,
                ];
                const opacity = bookmarkScrollY.interpolate({
                  inputRange,
                  outputRange: [0.22, 0.58, 1, 0.6, 0.28],
                  extrapolate: 'clamp',
                });
                const scale = bookmarkScrollY.interpolate({
                  inputRange,
                  outputRange: [0.78, 0.92, 1.14, 0.92, 0.8],
                  extrapolate: 'clamp',
                });
                const translateY = bookmarkScrollY.interpolate({
                  inputRange,
                  outputRange: [-3, -1, 0, 1, 3],
                  extrapolate: 'clamp',
                });
                const translateX = bookmarkScrollY.interpolate({
                  inputRange,
                  outputRange: [4, 2, 0, 2, 4],
                  extrapolate: 'clamp',
                });
                return (
                  <Animated.View key={bookmark.id} style={[styles.bookmarkSlot, {
                    opacity,
                    transform: [{ translateX }, { translateY }, { scale }],
                  }]}>
                    <View style={[styles.bookmarkButton]} pointerEvents="none">
                      <MaterialCommunityIcons
                        name={bookmark.icon}
                        size={showBookmarkLabel ? 17 : 20}
                        color={active ? bookmark.color : colors.textSecondary}
                      />
                      {showBookmarkLabel ? (
                        <Text style={[styles.bookmarkLabel, active && styles.bookmarkLabelActive, active && { color: bookmark.color }]} numberOfLines={1}>
                          {bookmark.name}
                        </Text>
                      ) : (
                        <Text style={[styles.bookmarkShortLabel, active && styles.bookmarkShortLabelActive, active && { color: bookmark.color }]}>
                          {bookmark.name.charAt(0)}
                        </Text>
                      )}
                    </View>
                  </Animated.View>
                );
              })}
            </Animated.View>
          </View>
          <View style={styles.bookmarkFadeTop} pointerEvents="none" />
          <View style={styles.bookmarkFadeBottom} pointerEvents="none" />
        </View>
        <View style={styles.bookmarkManageDock}>
          <TouchableOpacity
            style={[styles.bookmarkManageButton, styles.bookmarkManageButtonDelete]}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel={`删除书签：${activeBookmark?.name || '当前书签'}`}
            accessibilityState={{ disabled: Boolean(activeBookmark?.system) }}
            onPress={() => deleteBookmark(activeBookmark)}
          >
            <MaterialCommunityIcons name="minus" size={19} color={activeBookmark?.system ? colors.textDisabled : colors.danger} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.bookmarkManageButton}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="新建书签"
            onPress={() => openBookmarkModal('create')}
          >
            <MaterialCommunityIcons name="plus" size={20} color={colors.secondary} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderKnowledgeItem = (item) => {
    const meta = typeMeta[item.type] || typeMeta.note;
    const metaLabel = item.type === 'reference' ? getReferenceKindLabel(item.referenceKind) : meta.label;
    const checked = selectedItemIds.includes(item.id);
    const focused = focusedKnowledgeItemId === item.id;
    const selectionMode = selectedItemIds.length > 0;
    const canQuickUnfavorite = item.bookmarkIds.includes(FAVORITE_BOOKMARK_ID);
    const existingShareRequest = shareRequestByItemId.get(item.id);
    const shareStatus = existingShareRequest?.status;
    const sharePending = shareStatus === 'pending';
    const shareApproved = shareStatus === 'approved';
    const shareButtonDisabled = sharePending || (shareApproved && !existingShareRequest?.promotedDocumentId);
    const shareButtonIcon = shareApproved
      ? 'file-document-check-outline'
      : sharePending
        ? 'clock-outline'
        : 'share-variant-outline';
    const shareButtonColor = shareApproved
      ? colors.successText
      : sharePending
        ? colors.textDisabled
        : colors.secondary;
    const shareButtonLabel = shareApproved
      ? '打开已入库资料'
      : sharePending
        ? '共享申请审核中'
        : '申请共享到资料库';
    const itemBookmarks = item.bookmarkIds
      .map((bookmarkId) => bookmarks.find((bookmark) => bookmark.id === bookmarkId)?.name)
      .filter(Boolean);

    return (
      <TouchableOpacity
        key={item.id}
        style={[
          styles.knowledgeRow,
          checked && styles.knowledgeRowSelected,
          focused && styles.knowledgeRowFocused,
        ]}
        activeOpacity={0.76}
        accessibilityRole="button"
        accessibilityLabel={`${selectionMode ? checked ? '取消选择' : '选择' : '打开'}${item.title}`}
        accessibilityState={{ selected: checked }}
        onPress={() => selectionMode ? toggleSelectItem(item.id) : handleOpenKnowledgeItem(item)}
        onLongPress={() => toggleSelectItem(item.id)}
      >
        {selectionMode ? (
          <TouchableOpacity
            style={[styles.itemCheck, checked && styles.itemCheckActive]}
            activeOpacity={0.72}
            accessibilityRole="checkbox"
            accessibilityLabel={`${checked ? '取消选择' : '选择'}${item.title}`}
            accessibilityState={{ checked }}
            onPress={() => toggleSelectItem(item.id)}
          >
            {checked ? <MaterialCommunityIcons name="check" size={16} color={colors.white} /> : null}
          </TouchableOpacity>
        ) : null}
        <View style={[styles.knowledgeTypeIcon, { backgroundColor: meta.background }]}>
          <MaterialCommunityIcons name={meta.icon} size={20} color={meta.color} />
        </View>
        <View style={styles.knowledgeBody}>
          <View style={styles.knowledgeTitleRow}>
            <Text style={styles.knowledgeTitle} numberOfLines={1}>{item.title}</Text>
            {item.pinned ? <MaterialCommunityIcons name="pin" size={14} color={colors.accent} /> : null}
          </View>
          <Text style={styles.knowledgeMeta} numberOfLines={1}>
            {metaLabel}{item.sourceTitle ? ` · ${item.sourceTitle}` : ''} · {formatItemDate(item.updatedAt)}
          </Text>
          <Text style={styles.knowledgeSummary} numberOfLines={2}>{item.summary || '暂无备注'}</Text>
          <View style={styles.knowledgeTags}>
            {item.tags?.slice(0, 3).map((tag) => (
              <View key={`${item.id}-${tag}`} style={styles.knowledgeTag}>
                <Text style={styles.knowledgeTagText}>{tag}</Text>
              </View>
            ))}
            {existingShareRequest ? (
              <View style={styles.shareStatusPill}>
                <MaterialCommunityIcons
                  name={existingShareRequest.status === 'approved' ? 'check-decagram-outline' : existingShareRequest.status === 'rejected' ? 'close-circle-outline' : 'clock-outline'}
                  size={13}
                  color={existingShareRequest.status === 'approved' ? colors.successText : existingShareRequest.status === 'rejected' ? colors.rose : colors.warningText}
                />
                <Text style={styles.shareStatusText}>
                  {existingShareRequest.status === 'approved' ? '已通过' : existingShareRequest.status === 'rejected' ? '未通过' : existingShareRequest.status === 'cancelled' ? '已取消' : '审核中'}
                </Text>
              </View>
            ) : null}
            {isSearching && itemBookmarks.length ? (
              <Text style={styles.knowledgeBookmarkTrail} numberOfLines={1}>{itemBookmarks.join(' / ')}</Text>
            ) : null}
          </View>
        </View>
        {!selectionMode ? (
          <TouchableOpacity
            style={[styles.knowledgeShareButton, shareButtonDisabled && styles.knowledgeShareButtonDisabled, shareApproved && styles.knowledgeShareButtonApproved]}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel={`${shareButtonLabel}：${item.title}`}
            accessibilityState={{ disabled: shareButtonDisabled }}
            disabled={shareButtonDisabled}
            onPress={(event) => {
              event?.stopPropagation?.();
              if (shareApproved) {
                openPromotedShareDocument(existingShareRequest);
                return;
              }
              openShareRequestModal(item);
            }}
          >
            <MaterialCommunityIcons
              name={shareButtonIcon}
              size={17}
              color={shareButtonColor}
            />
          </TouchableOpacity>
        ) : null}
        {!selectionMode && canQuickUnfavorite ? (
          <TouchableOpacity
            style={styles.knowledgeFavoriteRemove}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel={`取消收藏：${item.title}`}
            onPress={(event) => {
              event?.stopPropagation?.();
              handleUnfavoriteKnowledgeItem(item);
            }}
          >
            <MaterialCommunityIcons name="star-off-outline" size={17} color={colors.warningText} />
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>
    );
  };

  const renderFolderContentRow = (folder) => {
    const count = folderItemCounts[folder.id] || 0;
    return (
      <TouchableOpacity
        key={folder.id}
        style={styles.knowledgeFolderRow}
        activeOpacity={0.76}
        accessibilityRole="button"
        accessibilityLabel={`打开文件夹：${folder.name}，${count} 项内容`}
        onPress={() => {
          setSelectedItemIds([]);
          setActiveFolderId(folder.id);
        }}
      >
        <View style={styles.knowledgeFolderIcon}>
          <MaterialCommunityIcons name="folder-outline" size={22} color={colors.secondary} />
        </View>
        <View style={styles.knowledgeBody}>
          <View style={styles.knowledgeTitleRow}>
            <Text style={styles.knowledgeTitle} numberOfLines={1}>{folder.name}</Text>
          </View>
          <Text style={styles.knowledgeMeta} numberOfLines={1}>
            文件夹 · {count} 项内容
          </Text>
          <Text style={styles.knowledgeSummary} numberOfLines={2}>
            点击查看该文件夹中的资料、导入文件和笔记。
          </Text>
        </View>
        <View style={styles.knowledgeFolderTail}>
          <TouchableOpacity
            style={styles.knowledgeFolderMore}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel={`管理文件夹：${folder.name}`}
            onPress={(event) => {
              event?.stopPropagation?.();
              openFolderActionPanel(folder);
            }}
          >
            <MaterialCommunityIcons name="dots-horizontal" size={19} color={colors.textSecondary} />
          </TouchableOpacity>
          <MaterialCommunityIcons name="chevron-right" size={18} color={colors.textSecondary} />
        </View>
      </TouchableOpacity>
    );
  };

  const renderFolderSectionHeader = () => (
    <View style={styles.knowledgeSectionHeader}>
      <View style={styles.knowledgeSectionTitleBlock}>
        <Text style={styles.knowledgeSectionTitle}>文件夹</Text>
        <Text style={styles.knowledgeSectionMeta}>{currentBookmarkFolders.length} 个 · 仅整理当前书签内容</Text>
      </View>
    </View>
  );

  const renderKnowledgeBoard = () => (
    <View style={styles.knowledgeBoard}>
      {renderBookmarkWheel()}
      <View style={styles.knowledgePane}>
        <View style={styles.knowledgePaneHeader}>
          <View style={[styles.activeBookmarkIcon, { backgroundColor: `${activeBookmark.color}18` }]}>
            <MaterialCommunityIcons name={activeFolder ? 'folder-open-outline' : activeBookmark.icon} size={22} color={activeBookmark.color} />
          </View>
          <View style={styles.knowledgePaneTitleBlock}>
            <Text style={styles.knowledgePaneTitle} numberOfLines={1}>
              {isSearching ? '搜索结果' : activeFolder ? activeFolder.name : activeBookmark.name}
            </Text>
            <Text style={styles.knowledgePaneMeta} numberOfLines={1}>
              {isSearching
                ? `共 ${visibleItems.length} 项匹配内容`
                : activeFolder
                  ? `${visibleItems.length} 项内容 · 来自「${activeBookmark.name}」`
                  : `${visibleItems.length} 项内容 · ${currentBookmarkFolders.length} 个文件夹`}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.knowledgePaneMenu}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel={`管理书签：${activeBookmark.name}`}
            onPress={() => openBookmarkModal('edit', activeBookmark)}
          >
            <MaterialCommunityIcons name="dots-horizontal" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.knowledgeActions}>
          <TouchableOpacity
            style={styles.knowledgeAction}
            activeOpacity={0.74}
            accessibilityRole="button"
            accessibilityLabel="从资料库添加资料引用"
            onPress={() => setAddDocModalVisible(true)}
          >
            <MaterialCommunityIcons name="file-plus-outline" size={18} color={colors.secondary} />
            <Text style={styles.knowledgeActionText}>资料</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.knowledgeAction}
            activeOpacity={0.74}
            accessibilityRole="button"
            accessibilityLabel="导入个人文件"
            onPress={handleImportFiles}
          >
            <MaterialCommunityIcons name="tray-arrow-down" size={18} color={colors.secondary} />
            <Text style={styles.knowledgeActionText}>导入</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.knowledgeAction}
            activeOpacity={0.74}
            accessibilityRole="button"
            accessibilityLabel="新建个人笔记"
            onPress={() => setNoteModalVisible(true)}
          >
            <MaterialCommunityIcons name="note-plus-outline" size={18} color={colors.secondary} />
            <Text style={styles.knowledgeActionText}>笔记</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.knowledgeAction}
            activeOpacity={0.74}
            accessibilityRole="button"
            accessibilityLabel="管理文件夹"
            onPress={() => {
              Keyboard.dismiss();
              setFolderActionTargetId(null);
              setDeletingFolderId(null);
              setAssigningFolderId(null);
              setEditingFolderId(null);
              setSelectedFolderItemIds([]);
              setFolderDraft({ name: '' });
              setFolderPanelMode('list');
              setFolderModalVisible(true);
            }}
          >
            <MaterialCommunityIcons name="folder-cog-outline" size={18} color={colors.secondary} />
            <Text style={styles.knowledgeActionText}>文件夹</Text>
          </TouchableOpacity>
        </View>

        {selectedItemIds.length > 0 ? (
          <View style={styles.selectionToolbar}>
            <Text style={styles.selectionText}>已选 {selectedItemIds.length} 项</Text>
            <TouchableOpacity
              style={styles.selectionButton}
              accessibilityRole="button"
              accessibilityLabel={visibleItems.length && visibleItems.every((item) => selectedItemIds.includes(item.id)) ? '取消全选当前内容' : '全选当前内容'}
              onPress={toggleSelectAllVisibleItems}
            >
              <MaterialCommunityIcons name="select-all" size={16} color={colors.secondary} />
              <Text style={styles.selectionButtonText}>
                {visibleItems.length && visibleItems.every((item) => selectedItemIds.includes(item.id)) ? '取消全选' : '全选'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.selectionButton, selectedItemIds.length === 0 && styles.selectionButtonDisabled]}
              disabled={selectedItemIds.length === 0}
              accessibilityRole="button"
              accessibilityLabel="置顶所选内容"
              accessibilityState={{ disabled: selectedItemIds.length === 0 }}
              onPress={handleTogglePinned}
            >
              <MaterialCommunityIcons name="pin-outline" size={16} color={colors.secondary} />
              <Text style={styles.selectionButtonText}>置顶</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.selectionButton, selectedItemIds.length === 0 && styles.selectionButtonDisabled]}
              disabled={selectedItemIds.length === 0}
              accessibilityRole="button"
              accessibilityLabel="把所选内容加入书签或文件夹"
              accessibilityState={{ disabled: selectedItemIds.length === 0 }}
              onPress={() => setMoveModalVisible(true)}
            >
              <MaterialCommunityIcons name="folder-move-outline" size={16} color={colors.secondary} />
              <Text style={styles.selectionButtonText}>加入</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.selectionButton, selectedItemIds.length === 0 && styles.selectionButtonDisabled]}
              disabled={selectedItemIds.length === 0}
              accessibilityRole="button"
              accessibilityLabel={selectedBookmarkId === FAVORITE_BOOKMARK_ID ? '取消收藏所选内容' : '从当前书签移出所选内容'}
              accessibilityState={{ disabled: selectedItemIds.length === 0 }}
              onPress={removeSelectedFromCurrentBookmark}
            >
              <MaterialCommunityIcons name="folder-remove-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.selectionButtonText}>{selectedBookmarkId === FAVORITE_BOOKMARK_ID ? '取消收藏' : '移出'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.selectionDanger, selectedItemIds.length === 0 && styles.selectionButtonDisabled]}
              disabled={selectedItemIds.length === 0}
              accessibilityRole="button"
              accessibilityLabel="删除所选内容"
              accessibilityState={{ disabled: selectedItemIds.length === 0 }}
              onPress={deleteSelectedItems}
            >
              <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.rose} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.selectionCancel}
              accessibilityRole="button"
              accessibilityLabel="完成选择"
              onPress={clearSelectionMode}
            >
              <Text style={styles.selectionCancelText}>完成</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.knowledgeList}>
          {!isSearching && activeFolder ? (
            <TouchableOpacity
              style={styles.knowledgeFolderBackRow}
              activeOpacity={0.74}
              accessibilityRole="button"
              accessibilityLabel={`返回书签：${activeBookmark.name}`}
              onPress={() => {
                setSelectedItemIds([]);
                setActiveFolderId(null);
              }}
            >
              <MaterialCommunityIcons name="arrow-left" size={18} color={colors.secondary} />
              <Text style={styles.knowledgeFolderBackText} numberOfLines={1}>
                返回「{activeBookmark.name}」
              </Text>
            </TouchableOpacity>
          ) : null}
          {!isSearching && !activeFolder ? renderFolderSectionHeader() : null}
          {!isSearching && !activeFolder ? currentBookmarkFolders.map(renderFolderContentRow) : null}
          {visibleItems.length === 0 && (isSearching || activeFolder || currentBookmarkFolders.length === 0) ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="folder-search-outline" size={32} color={colors.textTertiary} />
              <Text style={styles.emptyTitle}>
                {isSearching ? '没有找到内容' : activeFolder ? '这个文件夹还没有内容' : '这个书签还没有内容'}
              </Text>
              <Text style={styles.emptyCaption}>
                {isSearching
                  ? '换个关键词试试，或从资料库加入资料。'
                  : activeFolder
                    ? '可以在这里直接添加资料、导入文件，或从文件夹面板加入已有内容。'
                    : '可以添加资料、导入文件，或用工具栏“文件夹”管理分类。'}
              </Text>
              {!isSearching && !activeFolder && currentBookmarkFolders.length === 0 ? (
                <TouchableOpacity
                  style={styles.emptyCreateFolderButton}
                  activeOpacity={0.76}
                  accessibilityRole="button"
                  accessibilityLabel={`在${activeBookmark.name}中新建文件夹`}
                  onPress={() => openFolderEditModal('create')}
                >
                  <MaterialCommunityIcons name="folder-plus-outline" size={16} color={colors.secondary} />
                  <Text style={styles.emptyCreateFolderText}>创建文件夹</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            visibleItems.map(renderKnowledgeItem)
          )}
        </View>
      </View>
    </View>
  );

  const renderKnowledgeManagementSection = () => (
    <View style={styles.privateManagementSection}>
      <View style={styles.privateManagementHeader}>
        <View style={styles.privateManagementTitleBlock}>
          <Text style={styles.privateManagementTitle}>知识库管理</Text>
          <Text style={styles.privateManagementMeta} numberOfLines={1}>按书签与文件夹整理个人资料</Text>
        </View>
      </View>
      <View style={[styles.searchBarContainer, styles.privateManagementSearch]}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.textSecondary} style={styles.searchIconLeft} />
        <TextInput
          ref={searchInputRef}
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="搜索我的资料、笔记、摘录..."
          placeholderTextColor={colors.textTertiary}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {searchQuery.length > 0 ? (
          <TouchableOpacity
            style={styles.searchClearButton}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="清空我的资料搜索"
            onPress={() => setSearchQuery('')}
          >
            <MaterialCommunityIcons name="close-circle" size={18} color={colors.textTertiary} />
          </TouchableOpacity>
        ) : null}
      </View>
      {renderKnowledgeBoard()}
    </View>
  );

  const renderBookmarkModal = () => {
    const editingBookmark = bookmarks.find((bookmark) => bookmark.id === editingBookmarkId);
    const editingIndex = bookmarks.findIndex((bookmark) => bookmark.id === editingBookmarkId);
    const canDelete = bookmarkModalMode === 'edit' && editingBookmark && !editingBookmark.system;

    return (
      <Modal visible={bookmarkModalVisible} transparent animationType="fade" onRequestClose={() => setBookmarkModalVisible(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setBookmarkModalVisible(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{bookmarkModalMode === 'create' ? '新建书签' : '管理书签'}</Text>
            <TextInput
              style={styles.sheetInput}
              value={bookmarkDraft.name}
              onChangeText={(name) => setBookmarkDraft((draft) => ({ ...draft, name }))}
              placeholder="输入书签名称"
              placeholderTextColor={colors.textSecondary}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={saveBookmark}
            />

            <Text style={styles.sheetLabel}>图标</Text>
            <View style={styles.choiceGrid}>
              {bookmarkIcons.map((icon) => {
                const active = bookmarkDraft.icon === icon;
                return (
                  <TouchableOpacity
                    key={icon}
                    style={[styles.iconChoice, active && styles.iconChoiceActive]}
                    activeOpacity={0.72}
                    onPress={() => setBookmarkDraft((draft) => ({ ...draft, icon }))}
                  >
                    <MaterialCommunityIcons name={icon} size={22} color={active ? colors.secondary : colors.textSecondary} />
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.sheetLabel}>颜色</Text>
            <View style={styles.colorChoices}>
              {bookmarkColors.map((color) => (
                <TouchableOpacity
                  key={color}
                  style={[styles.colorChoice, { backgroundColor: color }, bookmarkDraft.color === color && styles.colorChoiceActive]}
                  activeOpacity={0.72}
                  onPress={() => setBookmarkDraft((draft) => ({ ...draft, color }))}
                />
              ))}
            </View>

            {bookmarkModalMode === 'edit' ? (
              <View style={styles.orderActions}>
                <TouchableOpacity
                  style={[styles.orderButton, editingIndex <= 0 && styles.orderButtonDisabled]}
                  disabled={editingIndex <= 0}
                  onPress={() => moveBookmark(editingBookmarkId, -1)}
                >
                  <MaterialCommunityIcons name="arrow-up" size={18} color={editingIndex <= 0 ? colors.textDisabled : colors.text} />
                  <Text style={styles.orderButtonText}>上移</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.orderButton, editingIndex >= bookmarks.length - 1 && styles.orderButtonDisabled]}
                  disabled={editingIndex >= bookmarks.length - 1}
                  onPress={() => moveBookmark(editingBookmarkId, 1)}
                >
                  <MaterialCommunityIcons name="arrow-down" size={18} color={editingIndex >= bookmarks.length - 1 ? colors.textDisabled : colors.text} />
                  <Text style={styles.orderButtonText}>下移</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={styles.sheetActions}>
              {canDelete ? (
                <TouchableOpacity style={styles.sheetDelete} activeOpacity={0.72} onPress={() => deleteBookmark(editingBookmark)}>
                  <Text style={styles.sheetDeleteText}>删除</Text>
                </TouchableOpacity>
              ) : <View style={{ flex: 1 }} />}
              <TouchableOpacity style={styles.sheetCancel} activeOpacity={0.72} onPress={() => setBookmarkModalVisible(false)}>
                <Text style={styles.sheetCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.sheetSave} activeOpacity={0.82} onPress={saveBookmark}>
                <Text style={styles.sheetSaveText}>保存</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  };

  const renderMoveModal = () => (
    <Modal visible={moveModalVisible} transparent animationType="fade" onRequestClose={() => setMoveModalVisible(false)}>
      <View style={styles.modalOverlay}>
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setMoveModalVisible(false)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>加入其他书签</Text>
          <View style={styles.targetList}>
            {bookmarks.map((bookmark) => (
              <TouchableOpacity
                key={bookmark.id}
                style={styles.targetRow}
                activeOpacity={0.74}
                onPress={() => addSelectedToBookmark(bookmark.id)}
              >
                <View style={[styles.targetIcon, { backgroundColor: `${bookmark.color}16` }]}>
                  <MaterialCommunityIcons name={bookmark.icon} size={20} color={bookmark.color} />
                </View>
                <Text style={styles.targetName}>{bookmark.name}</Text>
                <Text style={styles.targetCount}>{bookmarkCounts[bookmark.id] || 0} 项</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );

  const renderFolderActionModal = () => {
    const folder = currentBookmarkFolders.find((item) => item.id === folderActionTargetId);
    if (!folder) return null;
    const count = folderItemCounts[folder.id] || 0;
    const actionRows = [
      {
        id: 'open',
        icon: 'folder-open-outline',
        title: '打开文件夹',
        caption: `查看其中 ${count} 项内容`,
        tone: 'default',
        onPress: () => openFolderFromActionPanel(folder),
      },
      {
        id: 'assign',
        icon: 'file-plus-outline',
        title: '添加内容',
        caption: '从当前书签已有内容中选择加入',
        tone: 'default',
        onPress: () => assignFolderFromActionPanel(folder),
      },
      {
        id: 'rename',
        icon: 'pencil-outline',
        title: '重命名',
        caption: '修改这个文件夹名称',
        tone: 'default',
        onPress: () => renameFolderFromActionPanel(folder),
      },
      {
        id: 'delete',
        icon: 'trash-can-outline',
        title: '删除文件夹',
        caption: '只取消归档，不删除资料',
        tone: 'danger',
        onPress: () => deleteFolderFromActionPanel(folder),
      },
    ];

    return (
      <Modal visible transparent animationType="fade" onRequestClose={closeFolderActionPanel}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={closeFolderActionPanel} />
          <View style={[styles.sheet, styles.folderActionSheet]}>
            <View style={styles.folderActionHeader}>
              <View style={styles.folderActionIcon}>
                <MaterialCommunityIcons name="folder-outline" size={22} color={colors.secondary} />
              </View>
              <View style={styles.folderActionTitleBlock}>
                <Text style={styles.folderActionTitle} numberOfLines={1}>{folder.name}</Text>
                <Text style={styles.folderActionCaption}>{count} 项内容 · 属于「{activeBookmark.name}」</Text>
              </View>
              <TouchableOpacity style={styles.documentPickerClose} activeOpacity={0.72} onPress={closeFolderActionPanel}>
                <MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.folderActionList}>
              {actionRows.map((action) => (
                <TouchableOpacity
                  key={action.id}
                  style={styles.folderActionRow}
                  activeOpacity={0.74}
                  accessibilityRole="button"
                  accessibilityLabel={`${action.title}：${folder.name}`}
                  onPress={action.onPress}
                >
                  <View style={[styles.folderActionRowIcon, action.tone === 'danger' && styles.folderActionRowIconDanger]}>
                    <MaterialCommunityIcons name={action.icon} size={20} color={action.tone === 'danger' ? colors.rose : colors.secondary} />
                  </View>
                  <View style={styles.folderActionRowBody}>
                    <Text style={[styles.folderActionRowTitle, action.tone === 'danger' && styles.folderActionRowTitleDanger]}>{action.title}</Text>
                    <Text style={styles.folderActionRowCaption}>{action.caption}</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textTertiary} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderFolderModal = () => {
    const folder = currentBookmarkFolders.find((item) => item.id === assigningFolderId);
    const selectedCount = selectedFolderItemIds.length;
    const isEditPanel = folderPanelMode === 'edit';
    const isAssignPanel = folderPanelMode === 'assign';
    const panelTitle = isEditPanel
      ? (folderEditMode === 'create' ? '新建文件夹' : '重命名文件夹')
      : isAssignPanel
        ? `添加到「${folder?.name || '文件夹'}」`
        : `管理「${activeBookmark.name}」文件夹`;
    const panelCaption = isEditPanel
      ? '文件夹只在当前书签内整理内容，不会复制或删除原文件。'
      : isAssignPanel
        ? '从当前书签已有内容中选择，加入后仍保留在原书签。'
        : '文件夹可新建、重命名、删除，也可以把当前书签里的内容加入进去。';

    const renderFolderList = () => (
      <>
        <TouchableOpacity style={styles.folderCreateButton} activeOpacity={0.78} onPress={() => openFolderEditModal('create')}>
          <MaterialCommunityIcons name="folder-plus-outline" size={20} color={colors.secondary} />
          <Text style={styles.folderCreateText}>新建文件夹</Text>
        </TouchableOpacity>

        <ScrollView style={styles.folderList} contentContainerStyle={styles.folderListContent} showsVerticalScrollIndicator={false}>
          {currentBookmarkFolders.map((item) => {
            const active = item.id === activeFolderId;
            return (
              <View key={item.id} style={[styles.folderManageRow, active && styles.folderManageRowActive]}>
                <View style={styles.folderManageMainRow}>
                  <View style={[styles.folderManageIcon, active && styles.folderManageIconActive]}>
                    <MaterialCommunityIcons name={active ? 'folder-open-outline' : 'folder-outline'} size={20} color={active ? colors.white : colors.secondary} />
                  </View>
                  <View style={styles.folderManageBody}>
                    <Text style={styles.folderManageName} numberOfLines={1}>{item.name}</Text>
                    <Text style={styles.folderManageMeta}>{folderItemCounts[item.id] || 0} 项内容</Text>
                  </View>
                  <View style={styles.folderManageActions}>
                    <TouchableOpacity
                      style={styles.folderMiniButton}
                      activeOpacity={0.72}
                      onPress={() => {
                        setActiveFolderId(item.id);
                        closeFolderPanel();
                      }}
                    >
                      <Text style={styles.folderMiniButtonText}>打开</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.folderIconButton}
                      activeOpacity={0.72}
                      accessibilityRole="button"
                      accessibilityLabel={`向文件夹${item.name}添加内容`}
                      onPress={() => openAssignFolderModal(item)}
                    >
                      <MaterialCommunityIcons name="file-plus-outline" size={17} color={colors.secondary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.folderIconButton}
                      activeOpacity={0.72}
                      accessibilityRole="button"
                      accessibilityLabel={`更多文件夹操作：${item.name}`}
                      onPress={() => {
                        closeFolderPanel();
                        openFolderActionPanel(item);
                      }}
                    >
                      <MaterialCommunityIcons name="dots-horizontal" size={18} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })}
          {currentBookmarkFolders.length === 0 ? (
            <View style={styles.folderEmpty}>
              <MaterialCommunityIcons name="folder-plus-outline" size={30} color={colors.textTertiary} />
              <Text style={styles.emptyTitle}>还没有文件夹</Text>
              <Text style={styles.emptyCaption}>创建后可重命名、删除，并把当前书签里的资料、导入文件或笔记加入文件夹。</Text>
            </View>
          ) : null}
        </ScrollView>
      </>
    );

    const renderFolderEdit = () => (
      <View style={styles.folderEditBody}>
        <TextInput
          style={styles.sheetInput}
          value={folderDraft.name}
          onChangeText={(name) => setFolderDraft({ name })}
          placeholder="输入文件夹名称"
          placeholderTextColor={colors.textSecondary}
          autoFocus={folderPanelMode === 'edit'}
          returnKeyType="done"
          onSubmitEditing={saveFolder}
        />
        <View style={styles.sheetActions}>
          <View style={{ flex: 1 }} />
          <TouchableOpacity style={styles.sheetCancel} activeOpacity={0.72} onPress={() => setFolderPanelMode('list')}>
            <Text style={styles.sheetCancelText}>取消</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.sheetSave} activeOpacity={0.82} onPress={saveFolder}>
            <Text style={styles.sheetSaveText}>保存</Text>
          </TouchableOpacity>
        </View>
      </View>
    );

    const renderFolderAssign = () => (
      <>
        <ScrollView style={styles.folderAssignList} contentContainerStyle={styles.folderListContent} showsVerticalScrollIndicator={false}>
          {currentBookmarkItems.map((item) => {
            const meta = typeMeta[item.type] || typeMeta.note;
            const already = item.folderIds?.includes(assigningFolderId);
            const selected = selectedFolderItemIds.includes(item.id);
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.folderAssignRow, selected && styles.folderAssignRowSelected, already && styles.folderAssignRowAdded]}
                activeOpacity={already ? 0.9 : 0.74}
                onPress={() => toggleFolderItemSelection(item.id)}
              >
                <View style={[styles.documentPickerCheck, selected && styles.documentPickerCheckSelected, already && styles.documentPickerCheckAdded]}>
                  <MaterialCommunityIcons name={already || selected ? 'check' : 'plus'} size={16} color={already || selected ? colors.white : colors.secondary} />
                </View>
                <View style={styles.folderAssignBody}>
                  <Text style={styles.folderAssignTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.folderAssignMeta} numberOfLines={1}>
                    {(item.type === 'reference' ? getReferenceKindLabel(item.referenceKind) : meta.label)}{item.sourceTitle ? ` · ${item.sourceTitle}` : ''}
                  </Text>
                </View>
                {already ? <Text style={styles.documentAddedText}>已在文件夹</Text> : null}
              </TouchableOpacity>
            );
          })}
          {currentBookmarkItems.length === 0 ? (
            <View style={styles.folderEmpty}>
              <MaterialCommunityIcons name="file-search-outline" size={30} color={colors.textTertiary} />
              <Text style={styles.emptyTitle}>当前书签还没有内容</Text>
              <Text style={styles.emptyCaption}>先添加资料、导入文件或新建笔记，再加入文件夹。</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.documentPickerFooter}>
          <Text style={styles.documentPickerSelectedText}>已选 {selectedCount} 项</Text>
          <TouchableOpacity
            style={[styles.documentPickerAddButton, selectedCount === 0 && styles.documentPickerAddButtonDisabled]}
            activeOpacity={0.82}
            onPress={addSelectedItemsToFolder}
          >
            <Text style={styles.documentPickerAddText}>加入文件夹</Text>
          </TouchableOpacity>
        </View>
      </>
    );

    return (
      <Modal visible={folderModalVisible} transparent animationType="fade" onRequestClose={closeFolderPanel}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={closeFolderPanel} />
          <View style={[styles.sheet, styles.folderSheet]}>
            <View style={styles.folderSheetHeader}>
              <View style={styles.documentPickerTitleBlock}>
                <Text style={styles.sheetTitle}>{panelTitle}</Text>
                <Text style={styles.sheetCaption}>{panelCaption}</Text>
              </View>
              <TouchableOpacity style={styles.documentPickerClose} activeOpacity={0.72} onPress={closeFolderPanel}>
                <MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {folderPanelMode !== 'list' ? (
              <TouchableOpacity
                style={styles.folderPanelBack}
                activeOpacity={0.72}
                onPress={() => {
                  Keyboard.dismiss();
                  setFolderPanelMode('list');
                  setAssigningFolderId(null);
                  setEditingFolderId(null);
                  setDeletingFolderId(null);
                  setSelectedFolderItemIds([]);
                }}
              >
                <MaterialCommunityIcons name="chevron-left" size={18} color={colors.textSecondary} />
                <Text style={styles.folderPanelBackText}>返回文件夹列表</Text>
              </TouchableOpacity>
            ) : null}

            {folderPanelMode === 'edit'
              ? renderFolderEdit()
              : folderPanelMode === 'assign'
                ? renderFolderAssign()
                : renderFolderList()}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  };

  const renderNoteModal = () => (
    <Modal visible={noteModalVisible} transparent animationType="fade" onRequestClose={() => setNoteModalVisible(false)}>
      <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setNoteModalVisible(false)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>新建笔记</Text>
          <TextInput
            style={styles.sheetInput}
            value={noteDraft.title}
            onChangeText={(title) => setNoteDraft((draft) => ({ ...draft, title }))}
            placeholder="笔记标题"
            placeholderTextColor={colors.textSecondary}
            returnKeyType="next"
          />
          <TextInput
            style={[styles.sheetInput, styles.noteInput]}
            value={noteDraft.summary}
            onChangeText={(summary) => setNoteDraft((draft) => ({ ...draft, summary }))}
            placeholder="写下摘要、做法或提醒"
            placeholderTextColor={colors.textSecondary}
            multiline
            textAlignVertical="top"
          />
          <View style={styles.sheetActions}>
            <View style={{ flex: 1 }} />
            <TouchableOpacity style={styles.sheetCancel} activeOpacity={0.72} onPress={() => setNoteModalVisible(false)}>
              <Text style={styles.sheetCancelText}>取消</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetSave} activeOpacity={0.82} onPress={saveNote}>
              <Text style={styles.sheetSaveText}>保存</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  const renderShareRequestModal = () => (
    <Modal visible={shareModalVisible} transparent animationType="fade" onRequestClose={closeShareRequestModal}>
      <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={closeShareRequestModal} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>申请共享到资料库</Text>
          <Text style={styles.sheetCaption} numberOfLines={2}>
            {shareTargetItem?.title || '个人资料'} 会作为申请快照提交，审核通过后再进入科室资料库。
          </Text>

          <Text style={styles.sheetLabel}>目标专业</Text>
          <TextInput
            style={styles.sheetInput}
            value={shareDraft.targetProfession}
            onChangeText={(value) => setShareDraft((current) => ({ ...current, targetProfession: value }))}
            placeholder="如：生产技术"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={styles.sheetLabel}>目标科室</Text>
          <TextInput
            style={styles.sheetInput}
            value={shareDraft.targetSection}
            onChangeText={(value) => setShareDraft((current) => ({ ...current, targetSection: value }))}
            placeholder="如：采煤管理室"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={styles.sheetLabel}>资料分类</Text>
          <TextInput
            style={styles.sheetInput}
            value={shareDraft.targetCategory}
            onChangeText={(value) => setShareDraft((current) => ({ ...current, targetCategory: value }))}
            placeholder="如：现场确认 / 个人沉淀"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={styles.sheetLabel}>共享理由</Text>
          <TextInput
            style={[styles.sheetInput, styles.noteInput]}
            value={shareDraft.reason}
            onChangeText={(value) => setShareDraft((current) => ({ ...current, reason: value }))}
            placeholder="说明为什么适合进入资料库，以及适用场景。"
            placeholderTextColor={colors.textSecondary}
            multiline
            textAlignVertical="top"
          />

          {shareError ? (
            <View style={styles.shareErrorRow}>
              <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.rose} />
              <Text style={styles.shareErrorText}>{shareError}</Text>
            </View>
          ) : null}

          <View style={styles.sheetActions}>
            <TouchableOpacity style={styles.sheetCancel} activeOpacity={0.72} onPress={closeShareRequestModal} disabled={shareSubmitting}>
              <Text style={styles.sheetCancelText}>取消</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sheetSave, shareSubmitting && styles.sheetSaveDisabled]}
              activeOpacity={0.82}
              onPress={submitShareRequest}
              disabled={shareSubmitting}
            >
              <Text style={styles.sheetSaveText}>{shareSubmitting ? '提交中' : '提交申请'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  const renderAddDocumentModal = () => {
    const isSearchMode = Boolean(documentSearchQuery.trim());
    const selectedCount = selectedReferenceKeys.length;
    const activeProfession = documentBrowsePath.profession;
    const activeSection = documentBrowsePath.section;
    const activeGroupTitle = browseGroupOption?.title;
    const browseCrumbs = [
      { id: 'root', label: '全部专业', path: { profession: null, section: null, groupKey: null } },
      activeProfession ? { id: 'profession', label: activeProfession, path: { profession: activeProfession, section: null, groupKey: null } } : null,
      activeSection ? { id: 'section', label: activeSection, path: { profession: activeProfession, section: activeSection, groupKey: null } } : null,
      activeGroupTitle ? { id: 'group', label: activeGroupTitle, path: documentBrowsePath } : null,
    ].filter(Boolean);

    const browseEmptyText = !activeProfession
      ? '资料库暂无可加入内容'
      : !activeSection
        ? '该专业暂无可引用资料'
        : !browseGroupOption
          ? '该科室暂无文件夹'
          : '该文件夹暂无文件';

    const renderSelectionMark = (option) => {
      const selected = selectedReferenceKeys.includes(option.key);
      const alreadyAdded = currentBookmarkReferenceKeys.has(option.key);
      return (
        <TouchableOpacity
          style={[
            styles.documentPickerCheck,
            selected && styles.documentPickerCheckSelected,
            alreadyAdded && styles.documentPickerCheckAdded,
          ]}
          activeOpacity={0.74}
          accessibilityRole="checkbox"
          accessibilityLabel={`${alreadyAdded ? '已加入' : selected ? '取消选择' : '选择'}资料：${option.title}`}
          accessibilityState={{ checked: alreadyAdded || selected, disabled: alreadyAdded }}
          onPress={() => toggleReferenceSelection(option)}
        >
          <MaterialCommunityIcons
            name={alreadyAdded || selected ? 'check' : 'plus'}
            size={16}
            color={alreadyAdded || selected ? colors.white : colors.secondary}
          />
        </TouchableOpacity>
      );
    };

    const renderTags = (option) => {
      if (!option.tags?.length) return null;
      return (
        <View style={styles.documentTagRow}>
          {option.tags.slice(0, 3).map((tag) => (
            <View key={`${option.key}-${tag}`} style={styles.documentTag}>
              <Text style={styles.documentTagText}>{tag}</Text>
            </View>
          ))}
        </View>
      );
    };

    const renderReferenceRow = (option, options = {}) => {
      const selected = selectedReferenceKeys.includes(option.key);
      const alreadyAdded = currentBookmarkReferenceKeys.has(option.key);
      const BodyComponent = options.canOpen ? TouchableOpacity : View;
      const bodyProps = options.canOpen ? {
        activeOpacity: 0.74,
        accessibilityRole: 'button',
        accessibilityLabel: `打开${option.title}`,
        onPress: options.onOpen,
      } : {};
      const rowContent = (
        <>
          {renderSelectionMark(option)}
          <BodyComponent
            style={styles.documentPickerBody}
            {...bodyProps}
          >
            <View style={styles.documentTitleLine}>
              <Text style={styles.documentPickerTitle} numberOfLines={2}>{option.title}</Text>
              <Text style={styles.documentKindPill}>{getReferenceKindLabel(option.referenceKind).replace('引用', '')}</Text>
            </View>
            <Text style={styles.documentPickerMeta} numberOfLines={1}>{option.path || '资料库'}</Text>
            <Text style={styles.documentPickerSource} numberOfLines={1}>
              {option.source || option.summary || '资料库资料'}
            </Text>
            {renderTags(option)}
          </BodyComponent>
          {alreadyAdded ? (
            <Text style={styles.documentAddedText}>已加入</Text>
          ) : options.canOpen ? (
            <TouchableOpacity
              style={styles.documentRowOpenButton}
              activeOpacity={0.72}
              accessibilityRole="button"
              accessibilityLabel={`打开${option.title}`}
              onPress={options.onOpen}
            >
              <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </>
      );

      if (options.canOpen) {
        return (
          <View
            key={option.key}
            style={[
              styles.documentPickerRow,
              selected && styles.documentPickerRowSelected,
              alreadyAdded && styles.documentPickerRowAdded,
            ]}
          >
            {rowContent}
          </View>
        );
      }

      return (
        <TouchableOpacity
          key={option.key}
          style={[
            styles.documentPickerRow,
            selected && styles.documentPickerRowSelected,
            alreadyAdded && styles.documentPickerRowAdded,
          ]}
          activeOpacity={alreadyAdded ? 0.9 : 0.74}
          accessibilityRole="button"
          accessibilityLabel={`${alreadyAdded ? '已加入' : selected ? '取消选择' : '选择'}资料：${option.title}`}
          accessibilityState={{ selected, disabled: alreadyAdded }}
          onPress={() => toggleReferenceSelection(option)}
        >
          {rowContent}
        </TouchableOpacity>
      );
    };

    const renderNavigationRow = ({ key, title, meta, onPress }) => (
      <TouchableOpacity
        key={key}
        style={styles.documentNavRow}
        activeOpacity={0.74}
        accessibilityRole="button"
        accessibilityLabel={`进入${title}，${meta}`}
        onPress={onPress}
      >
        <View style={styles.documentNavBody}>
          <Text style={styles.documentPickerTitle} numberOfLines={1}>{title}</Text>
          <Text style={styles.documentPickerMeta} numberOfLines={1}>{meta}</Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
    );

    const renderBrowseContent = () => {
      if (!activeProfession) {
        return orderedEnterpriseTree.map((profession) => renderNavigationRow({
          key: `profession-${profession.name}`,
          title: profession.name,
          meta: `${profession.sections?.length || 0} 个科室`,
          onPress: () => setDocumentBrowsePath({ profession: profession.name, section: null, groupKey: null }),
        }));
      }

      if (!activeSection) {
        return (browseProfessionNode?.sections || []).map((section) => renderNavigationRow({
          key: `section-${activeProfession}-${section.name}`,
          title: section.name,
          meta: `${getSectionGroupOptions(section).length} 个文件夹`,
          onPress: () => setDocumentBrowsePath({ profession: activeProfession, section: section.name, groupKey: null }),
        }));
      }

      if (!browseGroupOption) {
        return browseGroupOptions.map((option) => renderReferenceRow(option, {
          canOpen: true,
          onOpen: () => setDocumentBrowsePath((path) => ({ ...path, groupKey: option.key })),
        }));
      }

      return browseFileOptions.map((option) => renderReferenceRow(option));
    };

    const browseContent = renderBrowseContent();
    const hasSearchResults = documentSearchResults.some((group) => group.data.length);

    return (
      <Modal visible={addDocModalVisible} transparent animationType="fade" onRequestClose={closeAddDocumentModal}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={closeAddDocumentModal} />
          <View style={[styles.sheet, styles.documentPickerSheet]}>
            <View style={styles.documentPickerHeader}>
              <View style={styles.documentPickerTitleBlock}>
                <Text style={styles.sheetTitle}>添加资料到「{activeBookmark.name}」</Text>
                <Text style={styles.sheetCaption}>按专业、科室、文件夹、文件逐级选择；也可以直接搜索。</Text>
              </View>
              <TouchableOpacity
                style={styles.documentPickerClose}
                activeOpacity={0.72}
                accessibilityRole="button"
                accessibilityLabel="关闭添加资料引用"
                onPress={closeAddDocumentModal}
              >
                <MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.documentSearchBox}>
              <MaterialCommunityIcons name="magnify" size={19} color={colors.textSecondary} />
              <TextInput
                style={styles.documentSearchInput}
                value={documentSearchQuery}
                onChangeText={setDocumentSearchQuery}
                placeholder="搜索专业、科室、文件夹、文件"
                placeholderTextColor={colors.textTertiary}
                returnKeyType="search"
              />
              {documentSearchQuery ? (
                <TouchableOpacity
                  activeOpacity={0.72}
                  accessibilityRole="button"
                  accessibilityLabel="清空资料引用搜索"
                  onPress={() => setDocumentSearchQuery('')}
                >
                  <MaterialCommunityIcons name="close-circle" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </View>

            {isSearchMode ? (
              <Text style={styles.documentModeHint}>搜索结果会同时匹配文件夹和文件。</Text>
            ) : (
              <View style={styles.documentBreadcrumbRow}>
                {browseCrumbs.map((crumb, index) => (
                  <React.Fragment key={crumb.id}>
                    {index > 0 ? <MaterialCommunityIcons name="chevron-right" size={14} color={colors.textTertiary} /> : null}
                    <TouchableOpacity
                      style={[styles.documentCrumb, index === browseCrumbs.length - 1 && styles.documentCrumbActive]}
                      activeOpacity={0.74}
                      accessibilityRole="button"
                      accessibilityLabel={`返回${crumb.label}`}
                      accessibilityState={{ selected: index === browseCrumbs.length - 1 }}
                      onPress={() => setDocumentBrowsePath(crumb.path)}
                    >
                      <Text
                        style={[styles.documentCrumbText, index === browseCrumbs.length - 1 && styles.documentCrumbTextActive]}
                        numberOfLines={1}
                      >
                        {crumb.label}
                      </Text>
                    </TouchableOpacity>
                  </React.Fragment>
                ))}
              </View>
            )}

            <ScrollView
              style={styles.documentPickerList}
              contentContainerStyle={styles.documentPickerListContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {isSearchMode ? (
                hasSearchResults ? documentSearchResults.map((group) => (
                  <View key={group.id} style={styles.documentResultGroup}>
                    <Text style={styles.documentResultTitle}>{group.title}</Text>
                    {group.data.map((option) => renderReferenceRow(option))}
                  </View>
                )) : null
              ) : (
                browseContent
              )}
              {(isSearchMode ? !hasSearchResults : browseContent.length === 0) ? (
                <View style={styles.documentPickerEmpty}>
                  <MaterialCommunityIcons name="file-search-outline" size={28} color={colors.textTertiary} />
                  <Text style={styles.privateEmptyText}>
                    {isSearchMode ? '没有找到相关资料，换个关键词试试' : browseEmptyText}
                  </Text>
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.documentPickerFooter}>
              <Text style={styles.documentPickerSelectedText}>已选 {selectedCount} 项</Text>
              <TouchableOpacity
                style={[styles.documentPickerAddButton, selectedCount === 0 && styles.documentPickerAddButtonDisabled]}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel={`加入书签，已选 ${selectedCount} 项`}
                onPress={addSelectedReferencesToBookmark}
              >
                <Text style={styles.documentPickerAddText}>加入书签</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  };

  const renderPrivateContent = () => {
    if (privateLoading) return renderPrivateSkeleton();

    return (
      <ScrollView
        style={[styles.page, styles.privatePage]}
        contentContainerStyle={[
          styles.pageContent,
          styles.privatePageContent,
          styles.privateSimplePageContent,
          isWide && styles.privateSimplePageContentWide,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={mainScrollEnabled}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.secondary}
            colors={[colors.secondary]}
          />
        }
      >
        <Animated.View style={[styles.privateStage, privateEntranceStyle]}>
          <View style={styles.privateSimpleIdentity}>
            <View style={styles.privateSimpleAvatar}>
              <Text style={styles.privateSimpleAvatarText}>{displayInitial}</Text>
            </View>
            <View style={styles.privateSimpleIdentityText}>
              <Text style={styles.privateSimpleName}>{displayName}</Text>
              <Text style={styles.privateSimpleMeta}>{userInfo.department} · {userInfo.section}</Text>
            </View>
            <TouchableOpacity
              style={styles.privateSimpleSettingsIcon}
              activeOpacity={0.72}
              accessibilityRole="button"
              accessibilityLabel="打开设置与账户"
              onPress={() => setShowSettings(true)}
            >
              <MaterialCommunityIcons name="cog-outline" size={26} color={colors.text} />
            </TouchableOpacity>
          </View>

          {importFeedback ? (
            <View style={styles.importFeedbackBanner}>
              <MaterialCommunityIcons name="check-circle-outline" size={18} color={colors.secondary} />
              <Text style={styles.importFeedbackText}>{importFeedback}</Text>
            </View>
          ) : null}

          {renderPrivateOverview()}
          {renderTaskInbox()}
          {renderKnowledgeManagementSection()}
        </Animated.View>
        {renderDocumentModal()}
      </ScrollView>
    );
  };

  return (
    <>
      {renderPrivateContent()}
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
      {renderBookmarkModal()}
      {renderMoveModal()}
      {renderFolderActionModal()}
      {renderFolderModal()}
      {renderNoteModal()}
      {renderShareRequestModal()}
      {renderActionInboxModal()}
      {renderAddDocumentModal()}
    </>
  );
});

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
    borderRadius: borderRadius.large,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: spacing.lg,
  },
  privateSkeletonPanel: {
    minHeight: 258,
    flex: 0.8,
    borderRadius: borderRadius.large,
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
  privateSimplePageContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingTop: Platform.OS === 'ios' ? 46 : 20,
    paddingHorizontal: 14,
    paddingBottom: 132,
  },
  privateSimplePageContentWide: {
    maxWidth: 900,
    paddingTop: 30,
    paddingHorizontal: 28,
  },
  privateSimpleIdentity: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  privateSimpleAvatar: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.large,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondary,
    marginRight: 14,
  },
  privateSimpleAvatarText: {
    fontFamily: profileFontStack,
    color: colors.surface,
    fontSize: typography.fontSize.hero,
    fontWeight: typography.fontWeight.black,
    lineHeight: 34,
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
  privateOverview: {
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 14,
    marginBottom: 12,
    ...shadows.light,
  },
  privateOverviewHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  privateOverviewKicker: {
    fontFamily: profileFontStack,
    color: colors.textTertiary,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  privateOverviewTitle: {
    marginTop: 4,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 17,
    fontWeight: typography.fontWeight.black,
    lineHeight: 23,
  },
  privateOverviewBadge: {
    minHeight: 28,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    backgroundColor: colors.successSoft,
  },
  privateOverviewBadgeText: {
    fontFamily: profileFontStack,
    color: colors.successText,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  privateOverviewStats: {
    marginTop: 12,
    paddingTop: 12,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  privateOverviewStat: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  privateOverviewValue: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 19,
    fontWeight: typography.fontWeight.black,
    lineHeight: 24,
  },
  privateOverviewLabel: {
    marginTop: 1,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
  },
  privateOverviewDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.borderSoft,
  },
  privateManagementSection: {
    marginTop: 10,
  },
  privateManagementHeader: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  privateManagementTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  privateManagementTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 18,
    fontWeight: typography.fontWeight.black,
    lineHeight: 24,
  },
  privateManagementMeta: {
    marginTop: 2,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
  },
  privateManagementSearch: {
    marginBottom: 10,
  },
  importFeedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.successSoft,
    borderRadius: borderRadius.button,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  importFeedbackText: {
    fontFamily: profileFontStack,
    color: colors.successText,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.bold,
    marginLeft: 6,
  },
  favoriteSyncBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    backgroundColor: colors.successSoft,
    borderRadius: borderRadius.button,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: `${colors.secondary}30`,
    gap: 8,
  },
  favoriteSyncBannerError: {
    backgroundColor: colors.errorSoft,
    borderColor: `${colors.error}24`,
  },
  favoriteSyncText: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.successText,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
  },
  favoriteSyncTextError: {
    color: colors.errorText,
  },
  favoriteSyncRetry: {
    minHeight: 28,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: `${colors.error}22`,
  },
  favoriteSyncRetryText: {
    fontFamily: profileFontStack,
    color: colors.errorText,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: borderRadius.button,
    height: 44,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  searchIconLeft: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.fontSize.body,
    fontFamily: profileFontStack,
    color: colors.text,
    padding: 0,
    height: 44,
  },
  searchClearButton: {
    marginLeft: 8,
    padding: 4,
  },
  taskInbox: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: 10,
  },
  taskInboxQuiet: {
    backgroundColor: colors.surfaceSoft,
  },
  taskInboxIcon: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.successSoft,
    marginRight: 10,
  },
  taskInboxIconError: {
    backgroundColor: colors.roseSoft,
  },
  taskInboxBody: {
    flex: 1,
    minWidth: 0,
  },
  taskInboxTitle: {
    fontFamily: profileFontStack,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
  },
  taskInboxText: {
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    color: colors.textSecondary,
    marginTop: 3,
  },
  actionInboxSheet: {
    maxHeight: '82%',
  },
  actionInboxHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  actionInboxTitleBlock: {
    flex: 1,
    minWidth: 0,
    paddingRight: 12,
  },
  actionInboxRoute: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: 12,
  },
  actionInboxRouteIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.successSoft,
    marginRight: 10,
  },
  actionInboxRouteBody: {
    flex: 1,
    minWidth: 0,
  },
  actionInboxRouteTitle: {
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
    lineHeight: 19,
  },
  actionInboxRouteText: {
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    color: colors.textSecondary,
    lineHeight: 18,
    marginTop: 2,
  },
  actionInboxRouteButton: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondary,
    marginLeft: 10,
  },
  actionInboxRouteButtonText: {
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
    color: colors.white,
  },
  actionInboxGroup: {
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  actionInboxGroupHeader: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  actionInboxGroupTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  actionInboxRefresh: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  actionInboxEmpty: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  actionInboxEmptyLarge: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 128,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 18,
  },
  actionInboxEmptyTitle: {
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
    marginTop: 8,
  },
  actionInboxEmptyText: {
    flexShrink: 1,
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    color: colors.textSecondary,
    lineHeight: 18,
    marginLeft: 6,
  },
  actionInboxEmptyTextCentered: {
    marginLeft: 0,
    marginTop: 4,
    textAlign: 'center',
  },
  actionInboxMoreText: {
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    color: colors.textSecondary,
    lineHeight: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surfaceSoft,
  },
  shareReviewQueue: {
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: 10,
    overflow: 'hidden',
  },
  shareReviewHeader: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  shareReviewIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.successSoft,
    marginRight: 10,
  },
  shareReviewTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  shareReviewTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  shareReviewMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
    marginTop: 1,
  },
  shareReviewRefresh: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  shareReviewError: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    backgroundColor: colors.roseSoft,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  shareReviewErrorText: {
    flex: 1,
    minWidth: 0,
    marginLeft: 6,
    fontFamily: profileFontStack,
    color: colors.rose,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
  },
  shareReviewRow: {
    minHeight: 92,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  shareReviewRowBody: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  shareReviewRowTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  shareReviewRowMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
    marginTop: 2,
  },
  shareReviewReason: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.medium,
    lineHeight: 17,
    marginTop: 5,
  },
  shareReviewActions: {
    width: 104,
    minHeight: 72,
    justifyContent: 'center',
    alignItems: 'stretch',
    gap: 7,
  },
  shareReviewAction: {
    height: 32,
    borderRadius: borderRadius.input,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  shareReviewApprove: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  shareReviewReject: {
    backgroundColor: colors.roseSoft,
    borderColor: colors.borderSoft,
  },
  shareReviewActionDisabled: {
    opacity: 0.58,
  },
  shareReviewApproveText: {
    marginLeft: 4,
    fontFamily: profileFontStack,
    color: colors.white,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  resumeStrip: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: 12,
  },
  resumeStripBody: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 10,
  },
  resumeStripTitle: {
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
  },
  resumeStripMeta: {
    fontFamily: profileFontStack,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    color: colors.textSecondary,
    marginTop: 2,
  },
  reviewPanel: {
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: 12,
    overflow: 'hidden',
  },
  reviewHeader: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  reviewIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.warningSoft,
    marginRight: 10,
  },
  reviewTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  reviewTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  reviewMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
    marginTop: 1,
  },
  reviewRefresh: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  reviewRow: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  reviewRowBody: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  reviewRowTop: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reviewRowTitle: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  reviewRowMeta: {
    marginTop: 3,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
  },
  reviewDueBadge: {
    maxWidth: 90,
    minHeight: 24,
    justifyContent: 'center',
    paddingHorizontal: 7,
    borderRadius: 7,
    overflow: 'hidden',
  },
  reviewDueBadgeActive: {
    backgroundColor: colors.warningSoft,
  },
  reviewDueBadgeUpcoming: {
    backgroundColor: colors.infoSoft,
  },
  reviewDueText: {
    fontFamily: profileFontStack,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
    lineHeight: 13,
  },
  reviewDueTextActive: {
    color: colors.warningText,
  },
  reviewDueTextUpcoming: {
    color: colors.infoText,
  },
  reviewActions: {
    width: 86,
    minHeight: 60,
    justifyContent: 'center',
    alignItems: 'stretch',
    gap: 7,
  },
  reviewPrimaryButton: {
    height: 32,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.warning,
  },
  reviewPrimaryText: {
    fontFamily: profileFontStack,
    color: colors.white,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  reviewDoneButton: {
    height: 30,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.warningSoft,
  },
  downloadPanel: {
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: 12,
    overflow: 'hidden',
  },
  downloadHeader: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  downloadIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.infoSoft,
    marginRight: 10,
  },
  downloadTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  downloadTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  downloadMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
    marginTop: 1,
  },
  downloadRefresh: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  downloadError: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    backgroundColor: colors.errorSoft,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  downloadErrorText: {
    flex: 1,
    minWidth: 0,
    marginLeft: 6,
    fontFamily: profileFontStack,
    color: colors.errorText,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
  },
  downloadRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  downloadFilePill: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.infoSoft,
    marginRight: 10,
  },
  downloadRowBody: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  downloadRowTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  downloadRowMeta: {
    marginTop: 3,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
  },
  activityPanel: {
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: 12,
    overflow: 'hidden',
  },
  activityHeader: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.successSoft,
    marginRight: 10,
  },
  activityTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  activityTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  activityMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
    marginTop: 1,
  },
  activityRefresh: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  activityError: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    backgroundColor: colors.errorSoft,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  activityErrorText: {
    flex: 1,
    minWidth: 0,
    marginLeft: 6,
    fontFamily: profileFontStack,
    color: colors.errorText,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
  },
  activityRow: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  activityRowPassive: {
    opacity: 0.92,
  },
  activityRowIcon: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.successSoft,
    marginRight: 10,
  },
  activityRowBody: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  activityRowTop: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activityRowTitle: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  activityActionPill: {
    maxWidth: 92,
    minHeight: 23,
    justifyContent: 'center',
    paddingHorizontal: 7,
    borderRadius: 7,
    backgroundColor: colors.successSoft,
    overflow: 'hidden',
  },
  activityActionText: {
    fontFamily: profileFontStack,
    color: colors.successText,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
    lineHeight: 13,
  },
  activityRowMeta: {
    marginTop: 3,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
  },
  learningPanel: {
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: 12,
    overflow: 'hidden',
  },
  learningHeader: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  learningIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    marginRight: 10,
  },
  learningTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  learningTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  learningMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
    marginTop: 1,
  },
  learningRefresh: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  learningSummaryTrack: {
    height: 5,
    backgroundColor: colors.borderSoft,
    overflow: 'hidden',
  },
  learningSummaryFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  learningError: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    backgroundColor: colors.errorSoft,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  learningErrorText: {
    flex: 1,
    minWidth: 0,
    marginLeft: 6,
    fontFamily: profileFontStack,
    color: colors.errorText,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
  },
  learningRow: {
    minHeight: 94,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  learningRowBody: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  learningRowTop: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  learningRowTitle: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 19,
  },
  learningStatusBadge: {
    maxWidth: 86,
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 7,
    borderRadius: 7,
    overflow: 'hidden',
  },
  learningStatusText: {
    fontFamily: profileFontStack,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
    lineHeight: 13,
  },
  learningRowMeta: {
    marginTop: 3,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
  },
  learningRowProgress: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 7,
  },
  learningRowTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: colors.borderSoft,
  },
  learningRowFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.secondary,
  },
  learningPercent: {
    width: 34,
    marginLeft: 8,
    textAlign: 'right',
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
  },
  learningActions: {
    width: 86,
    minHeight: 72,
    justifyContent: 'center',
    alignItems: 'stretch',
    gap: 7,
  },
  learningPrimaryButton: {
    height: 34,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  learningPrimaryText: {
    fontFamily: profileFontStack,
    color: colors.white,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  learningCompleteButton: {
    height: 32,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surfaceSoft,
  },
  learningCompleteButtonDone: {
    backgroundColor: colors.successSoft,
  },
  learningButtonDisabled: {
    opacity: 0.58,
  },
  knowledgeBoard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 520,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    ...shadows.light,
  },
  bookmarkRail: {
    borderRightWidth: 1,
    borderRightColor: colors.borderSoft,
    backgroundColor: colors.surfaceSoft,
    paddingTop: 0,
    paddingBottom: 0,
  },
  bookmarkWheel: {
    flex: 1,
    minHeight: 0,
    position: 'relative',
  },
  bookmarkGlassLens: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: 10,
    borderRadius: 999,
    borderWidth: 1,
    zIndex: 1,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.025,
    shadowRadius: 6,
    elevation: 0,
  },
  bookmarkGesture: {
    flex: 1,
    minHeight: 0,
    overflow: 'visible',
    zIndex: 2,
  },
  bookmarkGesturePaused: {
    opacity: 0.62,
  },
  bookmarkTrack: {
    paddingTop: 0,
  },
  bookmarkSlot: {
    height: BK_H,
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  bookmarkButton: {
    minHeight: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    paddingVertical: 4,
    overflow: 'hidden',
    position: 'relative',
  },
  bookmarkLabel: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 14,
    marginTop: 1,
    maxWidth: 62,
    textAlign: 'center',
  },
  bookmarkLabelActive: {
    fontWeight: typography.fontWeight.black,
    letterSpacing: 0,
  },
  bookmarkShortLabel: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
    marginTop: 1,
  },
  bookmarkShortLabelActive: {
    fontSize: 15,
    fontWeight: typography.fontWeight.black,
  },
  bookmarkFadeTop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 8,
    backgroundColor: 'rgba(248,251,249,0.72)',
    zIndex: 4,
  },
  bookmarkFadeBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 20,
    backgroundColor: 'rgba(248,251,249,0.82)',
    zIndex: 4,
  },
  bookmarkManageDock: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    backgroundColor: colors.surface,
    paddingHorizontal: 6,
    gap: 6,
  },
  bookmarkManageButton: {
    width: 26,
    height: 32,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  bookmarkManageButtonDelete: {
    backgroundColor: colors.roseSoft,
    borderColor: colors.borderSoft,
  },
  knowledgePane: {
    flex: 1,
    minWidth: 0,
    padding: 10,
  },
  knowledgePaneHeader: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  activeBookmarkIcon: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  knowledgePaneTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  knowledgePaneTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 18,
    fontWeight: typography.fontWeight.black,
    lineHeight: 23,
  },
  knowledgePaneMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
    marginTop: 2,
  },
  knowledgePaneMenu: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  knowledgeActions: {
    flexDirection: 'row',
    gap: 7,
    paddingVertical: 10,
  },
  knowledgeAction: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 6,
  },
  knowledgeActionText: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
    marginLeft: 5,
  },
  selectionToolbar: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    borderRadius: borderRadius.button,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 8,
  },
  selectionText: {
    fontFamily: profileFontStack,
    color: colors.primaryDark,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
    marginRight: 2,
  },
  selectionButton: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    borderRadius: borderRadius.input,
    backgroundColor: colors.surface,
  },
  selectionButtonDisabled: {
    opacity: 0.42,
  },
  selectionButtonText: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
    marginLeft: 3,
  },
  selectionDanger: {
    width: 30,
    height: 28,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.roseSoft,
  },
  selectionCancel: {
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: borderRadius.input,
    backgroundColor: colors.primary,
  },
  selectionCancelText: {
    fontFamily: profileFontStack,
    color: colors.white,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  knowledgeList: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  knowledgeSectionHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    backgroundColor: colors.surface,
    paddingVertical: 8,
  },
  knowledgeSectionTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  knowledgeSectionTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  knowledgeSectionMeta: {
    marginTop: 2,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: typography.fontWeight.bold,
  },
  emptyCreateFolderButton: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: borderRadius.input,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: `${colors.secondary}22`,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  emptyCreateFolderText: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  knowledgeFolderRow: {
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    backgroundColor: colors.surface,
  },
  knowledgeFolderIcon: {
    width: 38,
    height: 40,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: `${colors.secondary}22`,
  },
  knowledgeFolderTail: {
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginLeft: 8,
  },
  knowledgeFolderMore: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  knowledgeFolderBackRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    paddingVertical: 8,
  },
  knowledgeFolderBackText: {
    flex: 1,
    minWidth: 0,
    marginLeft: 7,
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
  },
  knowledgeRow: {
    minHeight: 90,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  knowledgeRowSelected: {
    backgroundColor: colors.surfaceMuted,
  },
  knowledgeRowFocused: {
    backgroundColor: colors.successSoft,
    borderBottomColor: `${colors.secondary}36`,
  },
  itemCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginRight: 8,
    backgroundColor: colors.surface,
  },
  itemCheckActive: {
    borderColor: colors.secondary,
    backgroundColor: colors.secondary,
  },
  knowledgeTypeIcon: {
    width: 36,
    height: 40,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  knowledgeBody: {
    flex: 1,
    minWidth: 0,
  },
  knowledgeFavoriteRemove: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    marginTop: 2,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  knowledgeShareButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    marginTop: 2,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  knowledgeShareButtonDisabled: {
    backgroundColor: colors.surfaceMuted,
    opacity: 0.78,
  },
  knowledgeShareButtonApproved: {
    backgroundColor: colors.successSoft,
    borderColor: `${colors.secondary}36`,
  },
  knowledgeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  knowledgeTitle: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    lineHeight: 21,
  },
  knowledgeMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 16,
    marginTop: 2,
  },
  knowledgeSummary: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.medium,
    lineHeight: 17,
    marginTop: 5,
  },
  knowledgeTags: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 7,
  },
  knowledgeTag: {
    minHeight: 20,
    borderRadius: 10,
    backgroundColor: colors.inputBackground,
    paddingHorizontal: 7,
    justifyContent: 'center',
  },
  knowledgeTagText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
  },
  shareStatusPill: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: colors.warningSoft,
    paddingHorizontal: 7,
  },
  shareStatusText: {
    marginLeft: 3,
    fontFamily: profileFontStack,
    color: colors.warningText,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
  },
  knowledgeBookmarkTrail: {
    flex: 1,
    minWidth: 70,
    fontFamily: profileFontStack,
    color: colors.textTertiary,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
  },
  emptyState: {
    minHeight: 178,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  emptyTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    marginTop: 8,
  },
  emptyCaption: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
  },
  privateEmptyText: {
    textAlign: 'center',
    paddingVertical: spacing.lg,
    fontSize: typography.fontSize.small,
    color: colors.textSecondary,
  },
  privateAccountRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    marginTop: 16,
  },
  privateAccountText: {
    flex: 1,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    marginLeft: 10,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 11,
    color: colors.textDisabled,
    marginTop: 24,
    marginBottom: 10,
    fontFamily: profileFontStack,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.large,
    borderTopRightRadius: borderRadius.large,
    padding: spacing.lg,
    shadowColor: shadows.elevated.shadowColor,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  sheetTitle: {
    fontFamily: profileFontStack,
    fontSize: 18,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
    marginBottom: spacing.md,
  },
  sheetCaption: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 18,
    marginTop: -8,
    marginBottom: 10,
  },
  sheetLabel: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
    marginBottom: 8,
  },
  sheetInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.button,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: typography.fontSize.body,
    color: colors.text,
    backgroundColor: colors.background,
    marginBottom: 16,
    fontFamily: profileFontStack,
  },
  noteInput: {
    minHeight: 116,
  },
  choiceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  iconChoice: {
    width: 42,
    height: 38,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surfaceSoft,
  },
  iconChoiceActive: {
    borderColor: colors.secondary,
    backgroundColor: colors.successSoft,
  },
  colorChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  colorChoice: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  colorChoiceActive: {
    borderColor: colors.text,
  },
  orderActions: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  orderButton: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
  },
  orderButtonDisabled: {
    opacity: 0.46,
  },
  orderButtonText: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    marginLeft: 5,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  sheetDelete: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.roseSoft,
  },
  sheetDeleteText: {
    fontSize: 14,
    fontWeight: typography.fontWeight.semibold,
    color: colors.rose,
  },
  sheetCancel: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sheetCancelText: {
    fontSize: 14,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textSecondary,
  },
  sheetSave: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    backgroundColor: colors.secondary,
  },
  sheetSaveDisabled: {
    opacity: 0.58,
  },
  sheetSaveText: {
    fontSize: 14,
    fontWeight: typography.fontWeight.semibold,
    color: colors.white,
  },
  shareErrorRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.roseSoft,
    paddingHorizontal: 10,
    marginTop: -6,
    marginBottom: 12,
  },
  shareErrorText: {
    flex: 1,
    marginLeft: 6,
    fontFamily: profileFontStack,
    color: colors.rose,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  targetList: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  targetRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  targetIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  targetName: {
    flex: 1,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  targetCount: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  folderActionSheet: {
    paddingBottom: spacing.md,
  },
  folderActionHeader: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  folderActionIcon: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: `${colors.secondary}22`,
  },
  folderActionTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  folderActionTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.black,
  },
  folderActionCaption: {
    marginTop: 3,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  folderActionList: {
    paddingTop: 4,
  },
  folderActionRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  folderActionRowIcon: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  folderActionRowIconDanger: {
    backgroundColor: colors.roseSoft,
    borderColor: `${colors.rose}22`,
  },
  folderActionRowBody: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 10,
  },
  folderActionRowTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  folderActionRowTitleDanger: {
    color: colors.rose,
  },
  folderActionRowCaption: {
    marginTop: 3,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  folderSheet: {
    maxHeight: '84%',
    paddingBottom: 0,
  },
  folderSheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  folderCreateButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: `${colors.secondary}66`,
    backgroundColor: colors.successSoft,
    marginBottom: 10,
  },
  folderCreateText: {
    fontFamily: profileFontStack,
    color: colors.secondary,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  folderPanelBack: {
    alignSelf: 'flex-start',
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: borderRadius.input,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  folderPanelBackText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
  },
  folderEditBody: {
    paddingTop: 2,
    paddingBottom: 6,
  },
  folderList: {
    maxHeight: 380,
  },
  folderAssignList: {
    maxHeight: 420,
  },
  folderListContent: {
    paddingBottom: 10,
  },
  folderManageRow: {
    minHeight: 76,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingVertical: 10,
  },
  folderManageRowActive: {
    backgroundColor: colors.successSoft,
  },
  folderManageMainRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  folderManageIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  folderManageIconActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  folderManageBody: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 10,
  },
  folderManageName: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  folderManageMeta: {
    marginTop: 3,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  folderManageActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    maxWidth: 118,
  },
  folderMiniButton: {
    minHeight: 30,
    justifyContent: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    paddingHorizontal: 8,
  },
  folderMiniButtonDanger: {
    backgroundColor: colors.roseSoft,
    borderColor: `${colors.rose}24`,
  },
  folderMiniButtonText: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  folderMiniButtonDangerText: {
    color: colors.rose,
  },
  folderIconButton: {
    width: 30,
    height: 30,
    borderRadius: borderRadius.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  folderIconButtonDanger: {
    backgroundColor: colors.roseSoft,
    borderColor: `${colors.rose}22`,
  },
  folderDeleteConfirm: {
    width: '100%',
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    padding: 10,
    borderRadius: borderRadius.button,
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: `${colors.rose}22`,
  },
  folderDeleteText: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 16,
  },
  folderConfirmCancel: {
    minHeight: 30,
    justifyContent: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    paddingHorizontal: 9,
  },
  folderConfirmCancelText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  folderConfirmDelete: {
    minHeight: 30,
    justifyContent: 'center',
    borderRadius: borderRadius.input,
    backgroundColor: colors.rose,
    paddingHorizontal: 10,
  },
  folderConfirmDeleteText: {
    fontFamily: profileFontStack,
    color: colors.white,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  folderEmpty: {
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  folderAssignRow: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    paddingVertical: 9,
  },
  folderAssignRowSelected: {
    backgroundColor: colors.successSoft,
  },
  folderAssignRowAdded: {
    opacity: 0.68,
  },
  folderAssignBody: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 10,
  },
  folderAssignTitle: {
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
  folderAssignMeta: {
    marginTop: 3,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  documentPickerSheet: {
    maxHeight: '86%',
    paddingBottom: 0,
  },
  documentPickerHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  documentPickerTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  documentPickerClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  documentSearchBox: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: borderRadius.button,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    marginTop: 2,
    marginBottom: 10,
  },
  documentSearchInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.bold,
    paddingVertical: 9,
  },
  documentModeHint: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    marginBottom: 10,
  },
  documentBreadcrumbRow: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  documentCrumb: {
    maxWidth: 120,
    minHeight: 30,
    borderRadius: 15,
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    paddingHorizontal: 10,
  },
  documentCrumbActive: {
    backgroundColor: colors.successSoft,
    borderColor: `${colors.secondary}44`,
  },
  documentCrumbText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  documentCrumbTextActive: {
    color: colors.secondary,
    fontWeight: typography.fontWeight.black,
  },
  documentFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  documentFilterChip: {
    minHeight: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surfaceSoft,
    justifyContent: 'center',
    paddingHorizontal: 11,
  },
  documentFilterChipActive: {
    borderColor: colors.secondary,
    backgroundColor: colors.successSoft,
  },
  documentFilterText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
  },
  documentFilterTextActive: {
    color: colors.secondary,
  },
  documentPickerList: {
    maxHeight: 430,
  },
  documentPickerListContent: {
    paddingBottom: 10,
  },
  documentPickerRow: {
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    paddingVertical: 11,
  },
  documentNavRow: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    paddingVertical: 10,
  },
  documentNavBody: {
    flex: 1,
    minWidth: 0,
    marginRight: 10,
  },
  documentPickerRowSelected: {
    backgroundColor: colors.successSoft,
  },
  documentPickerRowAdded: {
    opacity: 0.68,
  },
  documentPickerCheck: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  documentPickerCheckSelected: {
    borderColor: colors.secondary,
    backgroundColor: colors.secondary,
  },
  documentPickerCheckAdded: {
    borderColor: colors.successText,
    backgroundColor: colors.successText,
  },
  documentPickerBody: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 10,
  },
  documentTitleLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  documentPickerTitle: {
    flex: 1,
    minWidth: 0,
    fontFamily: profileFontStack,
    color: colors.text,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
    lineHeight: 20,
  },
  documentKindPill: {
    marginTop: 1,
    borderRadius: 10,
    backgroundColor: colors.inputBackground,
    paddingHorizontal: 7,
    paddingVertical: 2,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
    overflow: 'hidden',
  },
  documentPickerMeta: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.bold,
    marginTop: 3,
  },
  documentPickerSource: {
    fontFamily: profileFontStack,
    color: colors.textTertiary,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
    marginTop: 2,
  },
  documentTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 7,
  },
  documentTag: {
    minHeight: 20,
    borderRadius: 10,
    backgroundColor: colors.inputBackground,
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  documentTagText: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
  },
  documentAddedText: {
    marginTop: 5,
    fontFamily: profileFontStack,
    color: colors.successText,
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
  },
  documentRowOpenButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    marginTop: 2,
  },
  documentResultGroup: {
    marginBottom: 10,
  },
  documentResultTitle: {
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
    marginTop: 4,
    marginBottom: 4,
  },
  documentPickerEmpty: {
    minHeight: 180,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  documentPickerFooter: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    marginHorizontal: -spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 18 : 12,
    backgroundColor: colors.surface,
  },
  documentPickerSelectedText: {
    flex: 1,
    fontFamily: profileFontStack,
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.black,
  },
  documentPickerAddButton: {
    minWidth: 112,
    minHeight: 40,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondary,
    paddingHorizontal: 16,
  },
  documentPickerAddButtonDisabled: {
    opacity: 0.42,
  },
  documentPickerAddText: {
    fontFamily: profileFontStack,
    color: colors.white,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.black,
  },
});

export default PrivateTab;
