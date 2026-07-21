import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  FavoriteAPI,
  getAuthToken,
  isApiConfigured,
  PrivateKnowledgeAPI,
} from './api';

export const PRIVATE_KNOWLEDGE_ITEMS_KEY = 'privateTab_knowledgeItems_v2';
export const PRIVATE_BOOKMARKS_KEY = 'privateTab_bookmarks_v2';
export const PRIVATE_FAVORITE_BOOKMARK_ID = 'bookmark-frequent';

const SYSTEM_INBOX_ID = 'bookmark-inbox';
const PRIVATE_FAVORITE_BOOKMARK = {
  id: PRIVATE_FAVORITE_BOOKMARK_ID,
  name: '常用资料',
  icon: 'star-outline',
  color: '#2F9E7E',
  system: false,
};
const PRIVATE_EXCERPTS_BOOKMARK = {
  id: 'bookmark-excerpts',
  name: '我的摘录',
  icon: 'format-quote-open',
  color: '#1E63D6',
  system: false,
};
const PRIVATE_NOTES_BOOKMARK = {
  id: 'bookmark-notes',
  name: '个人笔记',
  icon: 'note-text-outline',
  color: '#5C8DD6',
  system: false,
};
const SYSTEM_INBOX_BOOKMARK = {
  id: SYSTEM_INBOX_ID,
  name: '待整理',
  icon: 'tray-full',
  color: '#D59327',
  system: true,
};
const DEFAULT_PRIVATE_BOOKMARKS = [
  PRIVATE_FAVORITE_BOOKMARK,
  PRIVATE_EXCERPTS_BOOKMARK,
  PRIVATE_NOTES_BOOKMARK,
  SYSTEM_INBOX_BOOKMARK,
];

const nowIso = () => new Date().toISOString();

const uniqueIds = (values) => Array.from(new Set((values || []).filter(Boolean)));

const makeReferenceKey = (kind, parts) => [kind, ...parts.map((part) => String(part ?? ''))].join('::');

const makeStableItemId = (prefix, key) => `${prefix}-${String(key || '').replace(/[^\w\u4e00-\u9fa5-]+/g, '-').slice(0, 120)}`;

const normalizeName = (value, fallback = '') => String(value || fallback).trim() || fallback;

const stripExtension = (value) => String(value || '未命名文件').replace(/\.[^.]+$/, '');

const canUseRemoteFavorites = () => isApiConfigured() && Boolean(getAuthToken());

const canUseRemotePrivateWorkspace = () => isApiConfigured() && Boolean(getAuthToken());

const toRemoteId = (value) => {
  const id = String(value ?? '').trim();
  return id ? id : null;
};

const getRemoteName = (value, fallback = '') => {
  if (!value) return fallback;
  if (typeof value === 'string') return value;
  return value.name || fallback;
};

const addRemoteFavorite = async (type, id) => {
  const remoteId = toRemoteId(id);
  if (!canUseRemoteFavorites() || !remoteId) {
    return { remoteStatus: 'skipped' };
  }

  try {
    await FavoriteAPI.addFavorite({ type, id: remoteId });
    return { remoteStatus: 'synced' };
  } catch (error) {
    console.warn('同步资料库收藏失败:', error?.message || error);
    return {
      remoteStatus: 'failed',
      remoteError: error?.message || '后端收藏同步失败',
    };
  }
};

const deleteRemoteFavorite = async (type, id) => {
  const remoteId = toRemoteId(id);
  if (!canUseRemoteFavorites() || !remoteId) {
    return { remoteStatus: 'skipped' };
  }

  try {
    await FavoriteAPI.deleteFavorite(type, remoteId);
    return { remoteStatus: 'synced' };
  } catch (error) {
    console.warn('取消资料库收藏同步失败:', error?.message || error);
    return {
      remoteStatus: 'failed',
      remoteError: error?.message || '后端取消收藏同步失败',
    };
  }
};

const getPointFileCount = (point) => {
  const count = Number(point?.fileCount ?? point?.files?.length ?? 0);
  return Number.isFinite(count) ? count : 0;
};

const normalizeItem = (item) => ({
  id: item.id || makeStableItemId('knowledge-ref', item.key),
  type: 'reference',
  referenceKind: item.referenceKind,
  title: item.title || '未命名资料',
  sourceTitle: item.sourceTitle || '资料库',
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
  bookmarkIds: uniqueIds(item.bookmarkIds?.length ? item.bookmarkIds : [PRIVATE_FAVORITE_BOOKMARK_ID]),
  tags: Array.isArray(item.tags) ? item.tags : ['资料库'],
  summary: item.summary || '从资料库收藏的资料引用。',
  pinned: Boolean(item.pinned),
  createdAt: item.createdAt || nowIso(),
  updatedAt: item.updatedAt || item.createdAt || nowIso(),
});

const normalizeRemoteFavoriteReference = (favorite) => {
  if (favorite?.type === 'knowledge_point') {
    const point = favorite.knowledgePoint || favorite.item;
    const groupId = point?.id || point?._id;
    if (!groupId) return null;

    const profession = normalizeName(getRemoteName(point.profession), '资料库');
    const section = normalizeName(getRemoteName(point.department), '科室');
    const key = makeReferenceKey('sectionGroup', [profession, section, groupId]);

    return normalizeItem({
      key,
      id: makeStableItemId('knowledge-ref', key),
      referenceKind: 'sectionGroup',
      title: point.name || '未命名文件夹',
      sourceTitle: [profession, section, point.category].filter(Boolean).join(' / '),
      summary: point.description || `收藏自「${section}」的文件夹。`,
      tags: Array.isArray(point.tags) && point.tags.length ? point.tags : ['资料库', '文件夹'],
      profession,
      section,
      category: point.category || point.name || '文件夹',
      groupId: String(groupId),
      groupName: point.name || '文件夹',
      remoteFavoriteType: 'knowledge_point',
      remoteFavoriteId: String(groupId),
      createdAt: favorite.favoriteCreatedAt || point.createdAt,
      updatedAt: favorite.favoriteCreatedAt || point.updatedAt || point.createdAt,
    });
  }

  if (favorite?.type === 'file') {
    const file = favorite.file || favorite.item;
    const fileId = file?.id || file?._id;
    if (!fileId) return null;

    const group = file.knowledgePoint || {};
    const groupId = group.id || group._id || file.knowledgePointId || 'files';
    const profession = normalizeName(getRemoteName(file.profession), '资料库');
    const section = normalizeName(getRemoteName(file.department), '科室');
    const fileName = file.name || file.originalName || '未命名文件';
    const groupName = group.name || '资料文件';
    const key = makeReferenceKey('sectionFile', [profession, section, groupId, fileId]);

    return normalizeItem({
      key,
      id: makeStableItemId('knowledge-ref', key),
      referenceKind: 'sectionFile',
      title: stripExtension(fileName),
      sourceTitle: [profession, section, groupName].filter(Boolean).join(' / '),
      summary: file.description || `收藏自文件夹「${groupName}」的文件。`,
      tags: Array.isArray(file.tags) && file.tags.length ? file.tags : ['资料库', '文件'],
      profession,
      section,
      category: file.category || groupName || '文件',
      groupId: String(groupId),
      groupName,
      fileId: String(fileId),
      fileName,
      remoteFavoriteType: 'file',
      remoteFavoriteId: String(fileId),
      createdAt: favorite.favoriteCreatedAt || file.createdAt,
      updatedAt: favorite.favoriteCreatedAt || file.updatedAt || file.createdAt,
    });
  }

  return null;
};

const getReferenceKeyFromItem = (item) => {
  if (item?.type !== 'reference') return null;
  const kind = item.referenceKind || (item.documentId ? 'libraryDocument' : undefined);
  if (kind === 'sectionGroup') return makeReferenceKey('sectionGroup', [item.profession, item.section, item.groupId]);
  if (kind === 'sectionFile') return makeReferenceKey('sectionFile', [item.profession, item.section, item.groupId, item.fileId]);
  if (kind === 'libraryDocument') return item.documentId ? makeReferenceKey('libraryDocument', [item.documentId]) : null;
  return null;
};

const loadItems = async () => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PRIVATE_KNOWLEDGE_ITEMS_KEY);
      return raw ? JSON.parse(raw) : [];
    }
    const raw = await AsyncStorage.getItem(PRIVATE_KNOWLEDGE_ITEMS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const saveItems = async (items) => {
  const payload = JSON.stringify(items || []);
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(PRIVATE_KNOWLEDGE_ITEMS_KEY, payload);
    return;
  }
  await AsyncStorage.setItem(PRIVATE_KNOWLEDGE_ITEMS_KEY, payload);
};

const loadBookmarks = async () => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PRIVATE_BOOKMARKS_KEY);
      return raw ? JSON.parse(raw) : [];
    }
    const raw = await AsyncStorage.getItem(PRIVATE_BOOKMARKS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const saveBookmarks = async (bookmarks) => {
  const payload = JSON.stringify(bookmarks || []);
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(PRIVATE_BOOKMARKS_KEY, payload);
    return;
  }
  await AsyncStorage.setItem(PRIVATE_BOOKMARKS_KEY, payload);
};

const ensureFavoriteBookmark = async () => {
  const loadedBookmarks = await loadBookmarks();
  const bookmarks = Array.isArray(loadedBookmarks) ? loadedBookmarks : [];

  if (!bookmarks.length) {
    await saveBookmarks(DEFAULT_PRIVATE_BOOKMARKS.map((bookmark) => ({ ...bookmark })));
    return;
  }

  const next = [...bookmarks];
  let changed = false;

  if (!next.some((bookmark) => bookmark?.id === PRIVATE_FAVORITE_BOOKMARK_ID)) {
    next.unshift({ ...PRIVATE_FAVORITE_BOOKMARK });
    changed = true;
  }

  if (!next.some((bookmark) => bookmark?.id === SYSTEM_INBOX_ID)) {
    next.push({ ...SYSTEM_INBOX_BOOKMARK });
    changed = true;
  }

  if (changed) await saveBookmarks(next);
};

export const addPrivateKnowledgeReference = async (reference) => {
  const key = reference?.key;
  if (!key) return { status: 'error', message: '资料引用缺少唯一标识' };

  await ensureFavoriteBookmark();

  const loadedItems = await loadItems();
  const items = Array.isArray(loadedItems) ? loadedItems : [];
  const existingIndex = items.findIndex((item) => getReferenceKeyFromItem(item) === key);
  const now = nowIso();

  if (existingIndex >= 0) {
    const existing = items[existingIndex];
    const alreadyInFavorite = existing.bookmarkIds?.includes(PRIVATE_FAVORITE_BOOKMARK_ID);
    items[existingIndex] = {
      ...existing,
      bookmarkIds: uniqueIds([...(existing.bookmarkIds || [SYSTEM_INBOX_ID]), PRIVATE_FAVORITE_BOOKMARK_ID]),
      updatedAt: now,
    };
    await saveItems(items);
    return { status: alreadyInFavorite ? 'exists' : 'updated', item: items[existingIndex] };
  }

  const item = normalizeItem({
    ...reference,
    id: makeStableItemId('knowledge-ref', key),
    bookmarkIds: [PRIVATE_FAVORITE_BOOKMARK_ID],
    createdAt: now,
    updatedAt: now,
  });
  await saveItems([item, ...items]);
  return { status: 'created', item };
};

export const removePrivateKnowledgeReference = async (reference) => {
  const key = reference?.key;
  if (!key) return { status: 'error', message: '资料引用缺少唯一标识' };

  const loadedItems = await loadItems();
  const items = Array.isArray(loadedItems) ? loadedItems : [];
  const existingIndex = items.findIndex((item) => getReferenceKeyFromItem(item) === key);
  if (existingIndex < 0) return { status: 'missing' };

  const existing = items[existingIndex];
  const bookmarkIds = (existing.bookmarkIds || []).filter((id) => id !== PRIVATE_FAVORITE_BOOKMARK_ID);
  if (!bookmarkIds.length) {
    const next = items.filter((_, index) => index !== existingIndex);
    await saveItems(next);
    return { status: 'removed', item: existing };
  }

  const updated = {
    ...existing,
    bookmarkIds,
    updatedAt: nowIso(),
  };
  const next = [...items];
  next[existingIndex] = updated;
  await saveItems(next);
  return { status: 'removed', item: updated };
};

export const loadRemoteFavoriteReferences = async (options = {}) => {
  const withMeta = Boolean(options?.withMeta);
  if (!canUseRemoteFavorites()) {
    return withMeta
      ? { remote: false, items: [], error: '' }
      : null;
  }

  try {
    const data = await FavoriteAPI.getFavorites({ type: 'all', limit: 200 });
    const items = (data.favorites || [])
      .map(normalizeRemoteFavoriteReference)
      .filter(Boolean);
    return withMeta
      ? { remote: true, items, error: '' }
      : items;
  } catch (error) {
    const message = error?.message || '资料库收藏读取失败';
    console.warn('读取资料库收藏失败:', message);
    return withMeta
      ? { remote: true, items: [], error: message }
      : null;
  }
};

export const loadRemotePrivateWorkspace = async (options = {}) => {
  const withMeta = Boolean(options?.withMeta);
  if (!canUseRemotePrivateWorkspace()) {
    return withMeta
      ? { remote: false, exists: false, workspace: null, error: '' }
      : null;
  }

  try {
    const data = await PrivateKnowledgeAPI.getWorkspace();
    return withMeta
      ? {
        remote: true,
        exists: Boolean(data?.exists),
        workspace: data?.workspace || null,
        updatedAt: data?.updatedAt || '',
        error: '',
      }
      : data?.workspace || null;
  } catch (error) {
    const message = error?.message || '个人知识空间读取失败';
    console.warn('读取个人知识空间失败:', message);
    return withMeta
      ? { remote: true, exists: false, workspace: null, error: message }
      : null;
  }
};

export const saveRemotePrivateWorkspace = async (workspace, options = {}) => {
  const withMeta = Boolean(options?.withMeta);
  if (!canUseRemotePrivateWorkspace()) {
    return withMeta
      ? { remote: false, workspace: null, error: '' }
      : null;
  }

  try {
    const data = await PrivateKnowledgeAPI.saveWorkspace(workspace);
    return withMeta
      ? {
        remote: true,
        exists: Boolean(data?.exists),
        workspace: data?.workspace || null,
        updatedAt: data?.updatedAt || '',
        error: '',
      }
      : data?.workspace || null;
  } catch (error) {
    const message = error?.message || '个人知识空间同步失败';
    console.warn('同步个人知识空间失败:', message);
    return withMeta
      ? { remote: true, workspace: null, error: message }
      : null;
  }
};

const getRemoteFavoritePayloadFromItem = (item) => {
  if (item?.remoteFavoriteType && item?.remoteFavoriteId) {
    return {
      type: item.remoteFavoriteType,
      id: item.remoteFavoriteId,
    };
  }

  if (item?.referenceKind === 'sectionGroup' && toRemoteId(item.groupId)) {
    return {
      type: 'knowledge_point',
      id: item.groupId,
    };
  }

  if (item?.referenceKind === 'sectionFile' && toRemoteId(item.fileId)) {
    return {
      type: 'file',
      id: item.fileId,
    };
  }

  return null;
};

export const favoriteSectionGroupToPrivateKnowledge = async (group, context = {}) => {
  const profession = normalizeName(context.professionName || context.profession?.name || group?.profession, '资料库');
  const section = normalizeName(context.sectionName || context.department || group?.department, '科室');
  const groupId = String(group?.id ?? group?.name ?? 'group');
  const key = makeReferenceKey('sectionGroup', [profession, section, groupId]);
  const result = await addPrivateKnowledgeReference({
    key,
    referenceKind: 'sectionGroup',
    title: group?.name || '未命名文件夹',
    sourceTitle: [profession, section, group?.category].filter(Boolean).join(' / '),
    summary: group?.description || `收藏自「${section}」的文件夹。`,
    tags: Array.isArray(group?.tags) && group.tags.length ? group.tags : ['资料库', '文件夹'],
    profession,
    section,
    category: group?.category || group?.name || '文件夹',
    groupId,
    groupName: group?.name || '文件夹',
    remoteFavoriteType: group?.remote && toRemoteId(group.id) ? 'knowledge_point' : undefined,
    remoteFavoriteId: group?.remote && toRemoteId(group.id) ? String(group.id) : undefined,
    fileCount: getPointFileCount(group),
  });
  if (result.status === 'error' || !group?.remote) return result;
  const remoteResult = await addRemoteFavorite('knowledge_point', group.id);
  return { ...result, ...remoteResult };
};

export const unfavoriteSectionGroupFromPrivateKnowledge = async (group, context = {}) => {
  const profession = normalizeName(context.professionName || context.profession?.name || group?.profession, '资料库');
  const section = normalizeName(context.sectionName || context.department || group?.department, '科室');
  const groupId = String(group?.id ?? group?.name ?? 'group');
  const key = makeReferenceKey('sectionGroup', [profession, section, groupId]);
  const result = await removePrivateKnowledgeReference({ key });
  if (result.status === 'error' || !group?.remote) return result;
  const remoteResult = await deleteRemoteFavorite('knowledge_point', group.id);
  return { ...result, ...remoteResult };
};

export const favoriteSectionFileToPrivateKnowledge = async (file, group, context = {}) => {
  const profession = normalizeName(context.professionName || context.profession?.name || group?.profession, '资料库');
  const section = normalizeName(context.sectionName || context.department || group?.department, '科室');
  const groupId = String(group?.id ?? group?.name ?? 'group');
  const fileId = String(file?.id ?? file?.name ?? 'file');
  const key = makeReferenceKey('sectionFile', [profession, section, groupId, fileId]);
  const fileName = file?.name || '未命名文件';
  const result = await addPrivateKnowledgeReference({
    key,
    referenceKind: 'sectionFile',
    title: stripExtension(fileName),
    sourceTitle: [profession, section, group?.name].filter(Boolean).join(' / '),
    summary: group?.description || `收藏自文件夹「${group?.name || '文件夹'}」的文件。`,
    tags: Array.isArray(group?.tags) && group.tags.length ? group.tags : ['资料库', '文件'],
    profession,
    section,
    category: group?.category || group?.name || '文件',
    groupId,
    groupName: group?.name || '文件夹',
    fileId,
    fileName,
    remoteFavoriteType: file?.remote && toRemoteId(file.id) ? 'file' : undefined,
    remoteFavoriteId: file?.remote && toRemoteId(file.id) ? String(file.id) : undefined,
  });
  if (result.status === 'error' || !file?.remote) return result;
  const remoteResult = await addRemoteFavorite('file', file.id);
  return { ...result, ...remoteResult };
};

export const unfavoriteSectionFileFromPrivateKnowledge = async (file, group, context = {}) => {
  const profession = normalizeName(context.professionName || context.profession?.name || group?.profession, '资料库');
  const section = normalizeName(context.sectionName || context.department || group?.department, '科室');
  const groupId = String(group?.id ?? group?.name ?? 'group');
  const fileId = String(file?.id ?? file?.name ?? 'file');
  const key = makeReferenceKey('sectionFile', [profession, section, groupId, fileId]);
  const result = await removePrivateKnowledgeReference({ key });
  if (result.status === 'error' || !file?.remote) return result;
  const remoteResult = await deleteRemoteFavorite('file', file.id);
  return { ...result, ...remoteResult };
};

export const unfavoritePrivateKnowledgeReference = async (item) => {
  const key = getReferenceKeyFromItem(item);
  if (!key) return { status: 'error', message: '资料引用缺少唯一标识' };

  const localResult = await removePrivateKnowledgeReference({ key });
  if (localResult.status === 'error') return localResult;

  const remotePayload = getRemoteFavoritePayloadFromItem(item);
  if (!remotePayload) return localResult;

  const remoteResult = await deleteRemoteFavorite(remotePayload.type, remotePayload.id);
  return { ...localResult, ...remoteResult };
};
