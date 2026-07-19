import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { CURRENT_PARTNER_USER_ID, partnerSeedState } from '../data/partnerData';
import { parseTaskDeadline } from '../services/PartnerNotificationService';
import { getAcceptedParticipantIds, migrateTaskToV4 } from '../services/AssistanceWorkflowService';
import {
  getAuthToken,
  isApiConfigured,
  PartnerStateAPI,
} from '../services/api';

const STORAGE_KEY = 'partnerHub:v6';
const LEGACY_STORAGE_KEYS = ['partnerHub:v5', 'partnerHub:v4', 'partnerHub:v3', 'partnerHub:v2', 'partnerHub:v1'];

const cloneSeed = () => JSON.parse(JSON.stringify(partnerSeedState));

const nowIso = () => new Date().toISOString();

const canUseRemotePartnerState = () => isApiConfigured() && Boolean(getAuthToken());

const createPartnerSyncStatus = (overrides = {}) => ({
  phase: 'idle',
  source: 'local',
  label: '本地待载入',
  detail: '正在准备搭子工作台',
  updatedAt: null,
  lastSavedAt: null,
  lastSyncedAt: null,
  error: '',
  retryable: false,
  ...overrides,
});

let partnerSyncStatus = createPartnerSyncStatus();
let partnerSyncSequence = 0;
let pendingRemoteState = null;
const partnerSyncListeners = new Set();

const emitPartnerSyncStatus = (next) => {
  partnerSyncStatus = {
    ...partnerSyncStatus,
    ...next,
    updatedAt: nowIso(),
  };
  partnerSyncListeners.forEach((listener) => {
    try {
      listener(partnerSyncStatus);
    } catch (error) {
      console.warn('搭子同步状态监听失败。', error);
    }
  });
};

const getRemoteDisabledDetail = () => {
  if (!isApiConfigured()) return '后端地址未配置，当前数据只保存在本机。';
  if (!getAuthToken()) return '登录后会自动同步到后端，当前数据只保存在本机。';
  return '当前数据只保存在本机。';
};

const normalizeErrorMessage = (error) => error?.message || String(error || '未知错误');

const getStateTimestamp = (state, fallback) => {
  const value = state?.clientUpdatedAt || state?.updatedAt || fallback;
  const time = value ? new Date(value).getTime() : 0;
  return Number.isFinite(time) ? time : 0;
};

const stampPartnerState = (state) => ({
  ...state,
  clientUpdatedAt: nowIso(),
});

const mergePartnerDirectoryUsers = (state, directoryUsers = [], options = {}) => {
  if (!Array.isArray(directoryUsers) || directoryUsers.length === 0) return state;
  const existingUsersById = new Map((state?.users || []).map((user) => [user.id, user]));
  const mergedUsersById = new Map();
  const preferRemotePresence = options.preferRemotePresence === true;

  directoryUsers.forEach((user) => {
    if (!user?.id) return;
    const existing = existingUsersById.get(user.id);
    const presence = preferRemotePresence
      ? user.presence || existing?.presence || 'offline'
      : existing?.presence || user.presence || 'offline';
    const cameOnlineAt = preferRemotePresence
      ? user.cameOnlineAt ?? existing?.cameOnlineAt
      : existing?.cameOnlineAt ?? user.cameOnlineAt;
    const presenceUpdatedAt = preferRemotePresence
      ? user.presenceUpdatedAt ?? existing?.presenceUpdatedAt
      : existing?.presenceUpdatedAt ?? user.presenceUpdatedAt;
    mergedUsersById.set(user.id, {
      ...(existing || {}),
      ...user,
      presence,
      cameOnlineAt,
      presenceUpdatedAt,
    });
  });

  (state?.users || []).forEach((user) => {
    if (!user?.id || mergedUsersById.has(user.id)) return;
    mergedUsersById.set(user.id, user);
  });

  return {
    ...state,
    users: [...mergedUsersById.values()],
    partnerDirectorySyncedAt: nowIso(),
  };
};

const loadRemotePartnerDirectory = async (state, options = {}) => {
  if (!canUseRemotePartnerState()) return state;
  try {
    const directory = await PartnerStateAPI.getMembers();
    return mergePartnerDirectoryUsers(state, directory?.users || [], options);
  } catch (error) {
    console.warn('搭子成员目录远程读取失败，已使用本地成员。', error?.message || error);
    return state;
  }
};

const migratePartnerState = (state) => {
  const seed = cloneSeed();
  const existingUserIds = new Set((state?.users || []).map((user) => user.id));
  const users = [
    ...(state?.users || []),
    ...seed.users.filter((user) => !existingUserIds.has(user.id)),
  ];

  const seedTaskById = Object.fromEntries(seed.tasks.map((task) => [task.id, task]));
  const tasks = (state?.tasks || seed.tasks).map((task) => {
    const seedTask = seedTaskById[task.id];
    const taskWithSeedDocument = seedTask?.documentCollaboration && !task.documentCollaboration
      ? { ...task, linkedDocuments: seedTask.linkedDocuments, documentCollaboration: seedTask.documentCollaboration }
      : task;
    return migrateTaskToV4({
      ...taskWithSeedDocument,
      matchScope: task.status === 'matching' ? task.matchScope || 'section' : task.matchScope || null,
      deadlineAt: task.deadlineAt || parseTaskDeadline(task.deadline)?.toISOString() || null,
      deadlineReminderOffsets: Array.isArray(task.deadlineReminderOffsets) ? task.deadlineReminderOffsets : [],
      candidateIds: task.candidateIds || [],
      publishedToPool: Boolean(task.publishedToPool),
      matchingActivities: task.matchingActivities || [],
    }, parseTaskDeadline);
  });
  const tasksByConversation = Object.fromEntries(tasks.map((task) => [task.conversationId, task]));

  return {
    ...seed,
    ...state,
    version: seed.version,
    users,
    notifications: state?.notifications || [],
    tasks,
    conversations: (state?.conversations || seed.conversations).map((conversation) => {
      const task = tasksByConversation[conversation.id];
      const migratedConversation = {
        pinned: false,
        muted: false,
        archived: false,
        draft: '',
        mentioned: false,
        lastReadAt: null,
        ...conversation,
      };
      return task
        ? { ...migratedConversation, memberIds: getAcceptedParticipantIds(task) }
        : migratedConversation;
    }),
  };
};

const preserveLocalConversationDrafts = (remoteState, localState) => {
  const localConversationsById = new Map(
    (localState?.conversations || [])
      .filter((conversation) => (
        conversation?.id
        && (
          conversation.draft
          || ['pending', 'failed'].includes(conversation.preferenceSyncStatus)
        )
      ))
      .map((conversation) => {
        const localFields = {};
        if (conversation.draft) {
          Object.assign(localFields, {
            draft: conversation.draft,
            draftSyncStatus: conversation.draftSyncStatus,
            draftSyncError: conversation.draftSyncError,
            draftSyncedAt: conversation.draftSyncedAt,
          });
        }
        if (['pending', 'failed'].includes(conversation.preferenceSyncStatus)) {
          Object.assign(localFields, {
            pinned: conversation.pinned,
            muted: conversation.muted,
            archived: conversation.archived,
            preferenceSyncStatus: conversation.preferenceSyncStatus,
            preferenceSyncError: conversation.preferenceSyncError,
            preferenceSyncedAt: conversation.preferenceSyncedAt,
          });
        }
        return [conversation.id, localFields];
      })
  );
  if (localConversationsById.size === 0) return remoteState;

  return {
    ...remoteState,
    conversations: (remoteState.conversations || []).map((conversation) => (
      localConversationsById.has(conversation.id)
        ? { ...conversation, ...localConversationsById.get(conversation.id) }
        : conversation
    )),
  };
};

const preserveLocalConversationReadState = (remoteState, localState) => {
  const localReadConversations = (localState?.conversations || []).filter((conversation) => (
    conversation?.id && ['pending', 'failed'].includes(conversation.readSyncStatus)
  ));
  if (localReadConversations.length === 0) return remoteState;

  const localReadConversationIds = new Set(localReadConversations.map((conversation) => conversation.id));
  const localReadFieldsById = new Map(localReadConversations.map((conversation) => [conversation.id, {
    unreadCount: conversation.unreadCount,
    mentioned: conversation.mentioned,
    lastReadAt: conversation.lastReadAt,
    readSyncStatus: conversation.readSyncStatus,
    readSyncError: conversation.readSyncError,
    readSyncedAt: conversation.readSyncedAt,
  }]));
  const localReadMessagesById = new Map(
    (localState?.messages || [])
      .filter((message) => (
        localReadConversationIds.has(message.conversationId)
        && (message.readBy || []).includes(CURRENT_PARTNER_USER_ID)
      ))
      .map((message) => [message.id, message])
  );

  return {
    ...remoteState,
    conversations: (remoteState.conversations || []).map((conversation) => (
      localReadFieldsById.has(conversation.id)
        ? { ...conversation, ...localReadFieldsById.get(conversation.id) }
        : conversation
    )),
    messages: (remoteState.messages || []).map((message) => {
      const localMessage = localReadMessagesById.get(message.id);
      if (!localMessage) return message;
      const readBy = new Set([...(message.readBy || []), ...(localMessage.readBy || [])]);
      return { ...message, readBy: [...readBy] };
    }),
  };
};

const preserveLocalUnsyncedConversations = (remoteState, localState) => {
  const localConversations = (localState?.conversations || []).filter((conversation) => (
    conversation?.id && ['pending', 'failed'].includes(conversation.conversationSyncStatus)
  ));
  if (localConversations.length === 0) return remoteState;

  const localConversationIds = new Set(localConversations.map((conversation) => conversation.id));
  const localConversationsById = new Map(localConversations.map((conversation) => [conversation.id, conversation]));
  const remoteConversationIds = new Set((remoteState.conversations || []).map((conversation) => conversation.id));
  const remoteMessageIds = new Set((remoteState.messages || []).map((message) => message.id));
  const localConversationMessages = (localState?.messages || []).filter((message) => (
    localConversationIds.has(message.conversationId) && !remoteMessageIds.has(message.id)
  ));

  return {
    ...remoteState,
    conversations: [
      ...(remoteState.conversations || []).map((conversation) => (
        localConversationIds.has(conversation.id)
          ? localConversationsById.get(conversation.id)
          : conversation
      )),
      ...localConversations.filter((conversation) => !remoteConversationIds.has(conversation.id)),
    ],
    messages: [
      ...(remoteState.messages || []),
      ...localConversationMessages,
    ],
  };
};

const preserveLocalUnsyncedTasks = (remoteState, localState) => {
  const localTasks = (localState?.tasks || []).filter((task) => (
    task?.id && ['pending', 'failed'].includes(task.taskSyncStatus)
  ));
  if (localTasks.length === 0) return remoteState;

  const localTaskIds = new Set(localTasks.map((task) => task.id));
  const localConversationIds = new Set(localTasks.map((task) => task.conversationId).filter(Boolean));
  const localTasksById = new Map(localTasks.map((task) => [task.id, task]));
  const localConversationsById = new Map(
    (localState?.conversations || [])
      .filter((conversation) => localConversationIds.has(conversation.id))
      .map((conversation) => [conversation.id, conversation])
  );
  const remoteTaskIds = new Set((remoteState.tasks || []).map((task) => task.id));
  const remoteConversationIds = new Set((remoteState.conversations || []).map((conversation) => conversation.id));
  const remoteMessageIds = new Set((remoteState.messages || []).map((message) => message.id));
  const localTaskMessages = (localState?.messages || []).filter((message) => (
    localConversationIds.has(message.conversationId) && !remoteMessageIds.has(message.id)
  ));

  return {
    ...remoteState,
    tasks: [
      ...(remoteState.tasks || []).map((task) => (
        localTaskIds.has(task.id) ? localTasksById.get(task.id) : task
      )),
      ...localTasks.filter((task) => !remoteTaskIds.has(task.id)),
    ],
    conversations: [
      ...(remoteState.conversations || []).map((conversation) => (
        localConversationIds.has(conversation.id)
          ? localConversationsById.get(conversation.id) || conversation
          : conversation
      )),
      ...(localState?.conversations || []).filter((conversation) => (
        localConversationIds.has(conversation.id) && !remoteConversationIds.has(conversation.id)
      )),
    ],
    messages: [
      ...(remoteState.messages || []),
      ...localTaskMessages,
    ],
  };
};

const preserveLocalUnsyncedNotifications = (remoteState, localState) => {
  const localNotifications = (localState?.notifications || []).filter((notification) => (
    notification?.id && ['pending', 'failed'].includes(notification.notificationSyncStatus)
  ));
  if (localNotifications.length === 0) return remoteState;

  const localNotificationIds = new Set(localNotifications.map((notification) => notification.id));
  const localNotificationsById = new Map(localNotifications.map((notification) => [notification.id, notification]));
  const remoteNotificationIds = new Set((remoteState.notifications || []).map((notification) => notification.id));

  return {
    ...remoteState,
    notifications: [
      ...(remoteState.notifications || []).map((notification) => (
        localNotificationIds.has(notification.id)
          ? localNotificationsById.get(notification.id)
          : notification
      )),
      ...localNotifications.filter((notification) => !remoteNotificationIds.has(notification.id)),
    ],
  };
};

const toIdMap = (items = []) => new Map(
  (Array.isArray(items) ? items : [])
    .filter((item) => item?.id)
    .map((item) => [item.id, item])
);

const toTime = (value) => {
  const time = value ? new Date(value).getTime() : 0;
  return Number.isFinite(time) ? time : 0;
};

const summarizeRemoteRefresh = (previousState, nextState) => {
  const previousMessages = toIdMap(previousState?.messages);
  const previousConversations = toIdMap(previousState?.conversations);
  const previousTasks = toIdMap(previousState?.tasks);
  const previousUsers = toIdMap(previousState?.users);

  const newMessageCount = (nextState?.messages || []).filter((message) => (
    message?.id
    && !previousMessages.has(message.id)
    && message.senderId !== CURRENT_PARTNER_USER_ID
    && !(message.readBy || []).includes(CURRENT_PARTNER_USER_ID)
  )).length;

  const unreadConversationCount = (nextState?.conversations || []).filter((conversation) => {
    const previous = previousConversations.get(conversation.id);
    if (!previous) return (Number(conversation.unreadCount) || 0) > 0 || Boolean(conversation.mentioned);
    return (Number(conversation.unreadCount) || 0) > (Number(previous.unreadCount) || 0)
      || (Boolean(conversation.mentioned) && !previous.mentioned);
  }).length;

  const updatedTaskCount = (nextState?.tasks || []).filter((task) => {
    if (
      task?.requesterId !== CURRENT_PARTNER_USER_ID
      && !task?.participants?.some((participant) => participant.userId === CURRENT_PARTNER_USER_ID && participant.active)
    ) {
      return false;
    }
    const previous = previousTasks.get(task.id);
    if (!previous) return true;
    return toTime(task.updatedAt || task.clientUpdatedAt || task.createdAt) > toTime(previous.updatedAt || previous.clientUpdatedAt || previous.createdAt);
  }).length;

  const presenceChangeCount = (nextState?.users || []).filter((user) => {
    const previous = previousUsers.get(user.id);
    return previous
      && user.id !== CURRENT_PARTNER_USER_ID
      && (previous.presence !== user.presence || previous.cameOnlineAt !== user.cameOnlineAt);
  }).length;

  return {
    newMessageCount,
    unreadConversationCount,
    updatedTaskCount,
    presenceChangeCount,
  };
};

const getRefreshDetail = (summary, fallback = '协作数据已是最新。') => {
  const parts = [];
  if (summary?.newMessageCount) parts.push(`收到 ${summary.newMessageCount} 条新消息`);
  if (summary?.unreadConversationCount) parts.push(`${summary.unreadConversationCount} 个会话有未读变化`);
  if (summary?.updatedTaskCount) parts.push(`${summary.updatedTaskCount} 个任务有更新`);
  if (summary?.presenceChangeCount) parts.push(`${summary.presenceChangeCount} 位成员状态更新`);
  return parts.length ? parts.join(' · ') : fallback;
};

const hasUnsyncedOutgoingMessages = (state) => (
  (state?.messages || []).some((message) => (
    message.senderId === CURRENT_PARTNER_USER_ID
    && ['pending', 'failed'].includes(message.syncStatus)
  ))
);

const writeLocalPartnerState = async (state) => {
  await getStorage().setItem(STORAGE_KEY, JSON.stringify(state));
};

export const savePartnerStateLocal = async (state) => {
  try {
    await writeLocalPartnerState(state);
    return true;
  } catch (error) {
    emitPartnerSyncStatus({
      phase: 'error',
      source: 'local',
      label: '保存失败',
      detail: '本地搭子数据保存失败。',
      error: normalizeErrorMessage(error),
      retryable: false,
    });
    console.warn('搭子本地数据保存失败。', error);
    return false;
  }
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

const saveRemotePartnerState = async (state, options = {}) => {
  if (!canUseRemotePartnerState()) {
    pendingRemoteState = state;
    emitPartnerSyncStatus({
      phase: 'local',
      source: 'local',
      label: '本地已保存',
      detail: getRemoteDisabledDetail(),
      lastSavedAt: state?.clientUpdatedAt || nowIso(),
      error: '',
      retryable: false,
    });
    return { ok: false, skipped: true };
  }

  const sequence = ++partnerSyncSequence;
  pendingRemoteState = state;
  emitPartnerSyncStatus({
    phase: 'syncing',
    source: 'local',
    label: options.label || '正在同步',
    detail: options.detail || '正在保存到后端。',
    lastSavedAt: state?.clientUpdatedAt || nowIso(),
    error: '',
    retryable: false,
  });

  try {
    const remote = await PartnerStateAPI.saveState(state);
    if (sequence === partnerSyncSequence) {
      pendingRemoteState = null;
      emitPartnerSyncStatus({
        phase: 'synced',
        source: 'remote',
        label: '后端已同步',
        detail: options.successDetail || '搭子数据已保存到后端。',
        lastSavedAt: state?.clientUpdatedAt || nowIso(),
        lastSyncedAt: remote?.updatedAt || remote?.clientUpdatedAt || state?.clientUpdatedAt || nowIso(),
        error: '',
        retryable: false,
      });
    }
    return { ok: true, remote };
  } catch (error) {
    if (sequence === partnerSyncSequence) {
      emitPartnerSyncStatus({
        phase: 'error',
        source: 'local',
        label: '本地已保存',
        detail: '远程同步失败，可稍后重试。',
        lastSavedAt: state?.clientUpdatedAt || nowIso(),
        error: normalizeErrorMessage(error),
        retryable: true,
      });
    }
    return { ok: false, error };
  }
};

const runPartnerDomainAction = async (action, options = {}) => {
  if (!canUseRemotePartnerState()) {
    emitPartnerSyncStatus({
      phase: 'local',
      source: 'local',
      label: '本地已保存',
      detail: getRemoteDisabledDetail(),
      error: '',
      retryable: false,
    });
    return { ok: false, skipped: true };
  }

  const sequence = ++partnerSyncSequence;
  emitPartnerSyncStatus({
    phase: 'syncing',
    source: 'local',
    label: options.label || '正在同步',
    detail: options.detail || '正在保存协作变更到后端。',
    error: '',
    retryable: false,
  });

  try {
    const result = await action();
    if (sequence === partnerSyncSequence) {
      emitPartnerSyncStatus({
        phase: 'synced',
        source: 'remote',
        label: '后端已同步',
        detail: options.successDetail || '协作变更已保存到后端。',
        lastSyncedAt: nowIso(),
        error: '',
        retryable: false,
      });
    }
    return { ok: true, result };
  } catch (error) {
    if (sequence === partnerSyncSequence) {
      emitPartnerSyncStatus({
        phase: 'error',
        source: 'local',
        label: '本地已保存',
        detail: options.errorDetail || '协作变更远程同步失败，可稍后重试。',
        error: normalizeErrorMessage(error),
        retryable: true,
      });
    }
    return { ok: false, error };
  }
};

export const getPartnerSyncStatus = () => partnerSyncStatus;

export const subscribePartnerSyncStatus = (listener) => {
  partnerSyncListeners.add(listener);
  listener(partnerSyncStatus);
  return () => partnerSyncListeners.delete(listener);
};

export const retryPartnerStateSync = async () => {
  try {
    const storage = getStorage();
    const raw = await storage.getItem(STORAGE_KEY);
    const state = pendingRemoteState || (raw ? migratePartnerState(JSON.parse(raw)) : migratePartnerState(cloneSeed()));
    const stampedState = stampPartnerState(state);
    await storage.setItem(STORAGE_KEY, JSON.stringify(stampedState));
    return saveRemotePartnerState(stampedState, {
      label: '正在重试同步',
      detail: '正在重新保存到后端。',
      successDetail: '搭子数据已重新同步到后端。',
    });
  } catch (error) {
    emitPartnerSyncStatus({
      phase: 'error',
      source: 'local',
      label: '重试失败',
      detail: '读取本地搭子数据失败。',
      error: normalizeErrorMessage(error),
      retryable: true,
    });
    return { ok: false, error };
  }
};

export const loadPartnerState = async () => {
  try {
    emitPartnerSyncStatus({
      phase: 'loading',
      source: 'local',
      label: '正在载入',
      detail: '正在读取搭子工作台。',
      error: '',
      retryable: false,
    });
    const storage = getStorage();
    const currentRaw = await storage.getItem(STORAGE_KEY);
    let legacyRaw = null;
    if (!currentRaw) {
      for (const key of LEGACY_STORAGE_KEYS) {
        legacyRaw = await storage.getItem(key);
        if (legacyRaw) break;
      }
    }
    const raw = currentRaw || legacyRaw;
    const parsed = raw ? JSON.parse(raw) : null;
    const localState = parsed
      ? migratePartnerState(parsed)
      : migratePartnerState(cloneSeed());

    if (canUseRemotePartnerState()) {
      try {
        const remote = await PartnerStateAPI.getState();
        if (remote?.exists && remote.state) {
          const remoteState = migratePartnerState(remote.state);
          const remoteTime = getStateTimestamp(remoteState, remote.updatedAt);
          const localTime = getStateTimestamp(localState);
          const shouldUseRemote = !raw || remoteTime >= localTime;
          const selectedState = await loadRemotePartnerDirectory(
            shouldUseRemote ? remoteState : localState,
            { preferRemotePresence: shouldUseRemote }
          );
          await writeLocalPartnerState(selectedState);
          if (!shouldUseRemote) {
            saveRemotePartnerState(stampPartnerState(selectedState), {
              label: '正在上传本机版本',
              detail: '本机协作状态较新，正在同步到后端。',
            }).then((result) => {
              if (result.ok) return;
              if (result.skipped) return;
              const error = result.error;
              console.warn('搭子数据远程同步失败，已保留本地数据。', error?.message || error);
            });
          } else {
            emitPartnerSyncStatus({
              phase: 'synced',
              source: 'remote',
              label: '后端已同步',
              detail: '已载入后端协作状态。',
              lastSyncedAt: remote.updatedAt || remote.clientUpdatedAt || remoteState.clientUpdatedAt || nowIso(),
              error: '',
              retryable: false,
            });
          }
          return selectedState;
        }

        const initializedState = await loadRemotePartnerDirectory(localState);
        saveRemotePartnerState(stampPartnerState(initializedState), {
          label: '正在初始化同步',
          detail: '正在把本机协作状态保存到后端。',
        }).then((result) => {
          if (result.ok) return;
          if (result.skipped) return;
          const error = result.error;
          console.warn('搭子数据首次远程同步失败，已保留本地数据。', error?.message || error);
        });
        await writeLocalPartnerState(initializedState);
        return initializedState;
      } catch (error) {
        pendingRemoteState = stampPartnerState(localState);
        emitPartnerSyncStatus({
          phase: 'error',
          source: 'local',
          label: '本地已载入',
          detail: '后端同步暂时不可用，可稍后重试。',
          lastSavedAt: pendingRemoteState.clientUpdatedAt,
          error: normalizeErrorMessage(error),
          retryable: true,
        });
        console.warn('搭子数据远程读取失败，已使用本地数据。', error?.message || error);
      }
    } else {
      emitPartnerSyncStatus({
        phase: 'local',
        source: 'local',
        label: '本地已载入',
        detail: getRemoteDisabledDetail(),
        lastSavedAt: localState.clientUpdatedAt || nowIso(),
        error: '',
        retryable: false,
      });
    }

    if (!currentRaw || parsed?.version !== partnerSeedState.version) {
      await writeLocalPartnerState(localState);
    }
    return localState;
  } catch (error) {
    emitPartnerSyncStatus({
      phase: 'local',
      source: 'local',
      label: '已恢复示例数据',
      detail: '本地搭子数据读取失败，已使用示例工作台。',
      error: normalizeErrorMessage(error),
      retryable: false,
    });
    console.warn('搭子数据读取失败，已恢复示例数据。', error);
    return cloneSeed();
  }
};

export const refreshRemotePartnerState = async (currentState, options = {}) => {
  if (!currentState || !canUseRemotePartnerState()) {
    return { ok: false, skipped: true, state: currentState };
  }
  if (!options.force && (pendingRemoteState || partnerSyncStatus.phase === 'syncing')) {
    return { ok: false, skipped: true, state: currentState };
  }
  if (!options.force && hasUnsyncedOutgoingMessages(currentState)) {
    if (!options.silent) {
      emitPartnerSyncStatus({
        phase: 'local',
        source: 'local',
        label: '等待消息同步',
        detail: '有消息尚未成功发送，暂缓刷新以保护本地消息。',
        error: '',
        retryable: false,
      });
    }
    return { ok: false, skipped: true, state: currentState };
  }

  try {
    if (!options.silent) {
      emitPartnerSyncStatus({
        phase: 'loading',
        source: 'remote',
        label: options.label || '正在刷新',
        detail: options.detail || '正在从后端拉取最新协作数据。',
        error: '',
        retryable: false,
      });
    }

    const remote = await PartnerStateAPI.getState();
    if (!remote?.exists || !remote.state) {
      const directoryState = await loadRemotePartnerDirectory(currentState, { preferRemotePresence: true });
      const changed = JSON.stringify(directoryState.users || []) !== JSON.stringify(currentState.users || []);
      const summary = summarizeRemoteRefresh(currentState, directoryState);
      if (changed) await writeLocalPartnerState(directoryState);
      if (!options.silent) {
        emitPartnerSyncStatus({
          phase: 'synced',
          source: 'remote',
          label: '后端已同步',
          detail: getRefreshDetail(summary, changed ? '成员目录已刷新。' : '协作数据已是最新。'),
          lastSyncedAt: nowIso(),
          error: '',
          retryable: false,
        });
      }
      return { ok: true, changed, state: directoryState, summary };
    }

    const remoteState = migratePartnerState(remote.state);
    const remoteTime = getStateTimestamp(remoteState, remote.updatedAt);
    const localTime = getStateTimestamp(currentState);
    if (!options.force && remoteTime <= localTime) {
      const directoryState = await loadRemotePartnerDirectory(currentState, { preferRemotePresence: true });
      const changed = JSON.stringify(directoryState.users || []) !== JSON.stringify(currentState.users || []);
      const summary = summarizeRemoteRefresh(currentState, directoryState);
      if (changed) await writeLocalPartnerState(directoryState);
      if (!options.silent) {
        emitPartnerSyncStatus({
          phase: 'synced',
          source: 'remote',
          label: '后端已同步',
          detail: getRefreshDetail(summary, changed ? '成员在线状态已刷新。' : '协作数据已是最新。'),
          lastSyncedAt: remote.updatedAt || remote.clientUpdatedAt || nowIso(),
          error: '',
          retryable: false,
        });
      }
      return { ok: true, changed, state: directoryState, summary };
    }

    const mergedConversationState = options.preserveDrafts === false
      ? remoteState
      : preserveLocalConversationDrafts(remoteState, currentState);
    const mergedReadState = preserveLocalConversationReadState(mergedConversationState, currentState);
    const mergedUnsyncedConversationState = preserveLocalUnsyncedConversations(mergedReadState, currentState);
    const mergedNotificationState = preserveLocalUnsyncedNotifications(mergedUnsyncedConversationState, currentState);
    const mergedState = preserveLocalUnsyncedTasks(mergedNotificationState, currentState);
    const refreshedState = await loadRemotePartnerDirectory(mergedState, { preferRemotePresence: true });
    const summary = summarizeRemoteRefresh(currentState, refreshedState);
    await writeLocalPartnerState(refreshedState);
    if (!options.silent) {
      emitPartnerSyncStatus({
        phase: 'synced',
        source: 'remote',
        label: '后端已同步',
        detail: options.successDetail || getRefreshDetail(summary, '协作数据已刷新。'),
        lastSyncedAt: remote.updatedAt || remote.clientUpdatedAt || remoteState.clientUpdatedAt || nowIso(),
        error: '',
        retryable: false,
      });
    }
    return { ok: true, changed: true, state: refreshedState, summary };
  } catch (error) {
    if (!options.silent) {
      emitPartnerSyncStatus({
        phase: 'error',
        source: 'local',
        label: '刷新失败',
        detail: '远程协作数据刷新失败，可稍后重试。',
        error: normalizeErrorMessage(error),
        retryable: true,
      });
    }
    console.warn('搭子远程刷新失败，已保留本地状态。', error?.message || error);
    return { ok: false, error, state: currentState };
  }
};

export const savePartnerState = async (state) => {
  try {
    const stampedState = stampPartnerState(state);
    await getStorage().setItem(STORAGE_KEY, JSON.stringify(stampedState));
    saveRemotePartnerState(stampedState).then((result) => {
      if (result.ok) return;
      if (result.skipped) return;
      const error = result.error;
      console.warn('搭子数据远程保存失败，已保留本地数据。', error?.message || error);
    });
    return true;
  } catch (error) {
    emitPartnerSyncStatus({
      phase: 'error',
      source: 'local',
      label: '保存失败',
      detail: '本地搭子数据保存失败。',
      error: normalizeErrorMessage(error),
      retryable: false,
    });
    console.warn('搭子数据保存失败。', error);
    return false;
  }
};

export const updateRemotePartnerConversation = async (conversationId, changes, options = {}) => (
  runPartnerDomainAction(
    () => PartnerStateAPI.updateConversation(conversationId, changes),
    {
      label: options.label || '正在同步会话',
      detail: options.detail || '正在保存会话状态。',
      successDetail: options.successDetail || '会话状态已保存到后端。',
      errorDetail: options.errorDetail || '会话状态远程同步失败，本地变更已保留。',
    }
  )
);

export const createRemotePartnerConversation = async (conversation, messages = [], options = {}) => (
  runPartnerDomainAction(
    () => PartnerStateAPI.createConversation({ conversation, messages }),
    {
      label: options.label || '正在同步会话',
      detail: options.detail || '正在创建协作会话。',
      successDetail: options.successDetail || '协作会话已保存到后端。',
      errorDetail: options.errorDetail || '会话创建远程同步失败，本地变更已保留。',
    }
  )
);

export const markRemotePartnerConversationRead = async (conversationId, readerId, readAt, options = {}) => (
  runPartnerDomainAction(
    () => PartnerStateAPI.markConversationRead(conversationId, { readerId, readAt }),
    {
      label: options.label || '正在同步已读',
      detail: options.detail || '正在保存会话已读状态。',
      successDetail: options.successDetail || '会话已读状态已保存到后端。',
      errorDetail: options.errorDetail || '会话已读远程同步失败，本地变更已保留。',
    }
  )
);

export const updateRemotePartnerMemberPresence = async (memberId, data, options = {}) => (
  runPartnerDomainAction(
    () => PartnerStateAPI.updateMemberPresence(memberId, data),
    {
      label: options.label || '正在同步状态',
      detail: options.detail || '正在保存成员在线状态。',
      successDetail: options.successDetail || '成员在线状态已保存到后端。',
      errorDetail: options.errorDetail || '成员在线状态远程同步失败，本地变更已保留。',
    }
  )
);

export const appendRemotePartnerMessage = async (conversationId, message, options = {}) => (
  runPartnerDomainAction(
    () => PartnerStateAPI.appendMessage(conversationId, message),
    {
      label: options.label || '正在同步消息',
      detail: options.detail || '正在保存消息到后端。',
      successDetail: options.successDetail || '消息已保存到后端。',
      errorDetail: options.errorDetail || '消息远程同步失败，本地消息已保留。',
    }
  )
);

export const updateRemotePartnerTask = async (taskId, payload, options = {}) => (
  runPartnerDomainAction(
    () => PartnerStateAPI.updateTask(taskId, payload),
    {
      label: options.label || '正在同步任务',
      detail: options.detail || '正在保存任务协作状态。',
      successDetail: options.successDetail || '任务协作状态已保存到后端。',
      errorDetail: options.errorDetail || '任务远程同步失败，本地变更已保留。',
    }
  )
);

export const createRemotePartnerNotifications = async (notifications, options = {}) => (
  runPartnerDomainAction(
    () => PartnerStateAPI.createNotifications(notifications),
    {
      label: options.label || '正在同步提醒',
      detail: options.detail || '正在保存协作提醒。',
      successDetail: options.successDetail || '协作提醒已保存到后端。',
      errorDetail: options.errorDetail || '提醒远程同步失败，本地变更已保留。',
    }
  )
);

export const updateRemotePartnerNotification = async (notificationId, changes, options = {}) => (
  runPartnerDomainAction(
    () => PartnerStateAPI.updateNotification(notificationId, changes),
    {
      label: options.label || '正在同步提醒',
      detail: options.detail || '正在保存提醒状态。',
      successDetail: options.successDetail || '提醒状态已保存到后端。',
      errorDetail: options.errorDetail || '提醒状态远程同步失败，本地变更已保留。',
    }
  )
);

export const createLocalId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
