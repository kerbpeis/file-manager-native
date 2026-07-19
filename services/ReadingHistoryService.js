import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  getAuthToken,
  isApiConfigured,
  PrivateKnowledgeAPI,
} from './api';

const HISTORY_KEY = 'readingHistory:v1';
const MAX_HISTORY = 50;

const canUseRemoteReadingHistory = () => isApiConfigured() && Boolean(getAuthToken());

const getStorage = () => {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    return {
      getItem: (key) => Promise.resolve(window.localStorage.getItem(key)),
      setItem: (key, value) => Promise.resolve(window.localStorage.setItem(key, value)),
    };
  }
  return AsyncStorage;
};

export const loadReadingHistory = async () => {
  if (canUseRemoteReadingHistory()) {
    try {
      const data = await PrivateKnowledgeAPI.getReadingHistory();
      if (Array.isArray(data?.readingHistory)) {
        await getStorage().setItem(HISTORY_KEY, JSON.stringify(data.readingHistory.slice(0, MAX_HISTORY)));
        return data.readingHistory;
      }
    } catch (error) {
      console.warn('最近阅读远端读取失败，使用本地缓存。', error?.message || error);
    }
  }

  try {
    const raw = await getStorage().getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveReadingHistory = async (history) => {
  const nextHistory = (history || []).slice(0, MAX_HISTORY);
  let localSaved = false;
  try {
    await getStorage().setItem(HISTORY_KEY, JSON.stringify(nextHistory));
    localSaved = true;
  } catch {
    localSaved = false;
  }

  if (canUseRemoteReadingHistory()) {
    try {
      await PrivateKnowledgeAPI.saveReadingHistory(nextHistory);
    } catch (error) {
      console.warn('最近阅读远端同步失败。', error?.message || error);
    }
  }

  return localSaved;
};

export const addReadingRecord = async (doc, existingHistory = []) => {
  const record = {
    id: doc.id,
    title: doc.title,
    owner: doc.owner,
    profession: doc.profession,
    section: doc.section,
    category: doc.category,
    version: doc.version,
    status: doc.status,
    effectiveDate: doc.effectiveDate,
    reviewDate: doc.reviewDate,
    issuer: doc.issuer,
    approver: doc.approver,
    icon: doc.icon || 'file-document-outline',
    color: doc.color,
    tags: doc.tags,
    summary: doc.summary,
    openedAt: new Date().toISOString(),
  };

  const filtered = existingHistory.filter((item) => item.id !== doc.id);
  return [record, ...filtered].slice(0, MAX_HISTORY);
};

export const updateReadingProgress = async (doc, page, totalPages, existingHistory = []) => {
  const idx = existingHistory.findIndex((item) => item.id === doc.id);
  const progress = { page, totalPages, updatedAt: new Date().toISOString() };

  if (idx >= 0) {
    const next = [...existingHistory];
    next[idx] = { ...next[idx], ...progress };
    return next;
  }

  return [
    {
      id: doc.id,
      title: doc.title,
      owner: doc.owner,
      profession: doc.profession,
      section: doc.section,
      category: doc.category,
      version: doc.version,
      icon: doc.icon || 'file-document-outline',
      color: doc.color,
      tags: doc.tags,
      summary: doc.summary,
      ...progress,
      openedAt: new Date().toISOString(),
    },
    ...existingHistory,
  ].slice(0, MAX_HISTORY);
};

export const getLatestReading = (history) => {
  if (!history.length) return null;
  const sorted = [...history].sort(
    (a, b) => new Date(b.openedAt || b.updatedAt) - new Date(a.openedAt || a.updatedAt)
  );
  return sorted[0];
};

export const getRecentReadings = (history, limit = 10) => {
  return [...history]
    .sort((a, b) => new Date(b.openedAt || b.updatedAt) - new Date(a.openedAt || a.updatedAt))
    .slice(0, limit);
};

export const formatReadingDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
};
