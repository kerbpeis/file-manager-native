import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Keyboard, Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { colors, statusColors } from '../constants/theme';
import { CURRENT_PARTNER_USER_ID } from '../data/partnerData';
import { professions as organizationProfessions } from '../data/mockData';
import {
  DOCUMENT_ROLE_BLUEPRINT,
  getDocumentCollaborationType,
} from '../data/documentCollaboration';
import {
  appendRemotePartnerMessage,
  createRemotePartnerConversation,
  createRemotePartnerNotifications,
  createLocalId,
  getPartnerSyncStatus,
  loadPartnerState,
  markRemotePartnerConversationRead,
  refreshRemotePartnerState,
  retryPartnerStateSync,
  savePartnerStateLocal,
  savePartnerState,
  subscribePartnerSyncStatus,
  updateRemotePartnerConversation,
  updateRemotePartnerMemberPresence,
  updateRemotePartnerNotification,
  updateRemotePartnerTask,
} from '../utils/PartnerStore';
import { COLLABORATION_TEMPLATES } from '../data/collaborationTemplates';
import {
  createDeadlineReminderNotification,
  DEFAULT_DEADLINE_REMINDER_OFFSETS,
  formatCooldown,
  formatDeadlineDate,
  formatDeadlineReminderOffset,
  getDueDeadlineReminderOffset,
  getReminderCooldown,
  markPartnerNotificationOnline,
  markPartnerNotificationOpened,
  parseTaskDeadline,
  sendPartnerOnlineReminders,
} from '../services/PartnerNotificationService';
import {
  addTaskActivity,
  canSubmitForAcceptance,
  createParticipant,
  deriveRecruitmentStatus,
  getAcceptedParticipantIds,
  getRequiredSubtaskProgress,
  isTaskOverdue,
  participantResponseMeta,
  participantRoleMeta,
  subtaskStatusMeta,
  updateParticipantResponse,
} from '../services/AssistanceWorkflowService';
import { actionInboxMeta, buildActionInbox } from '../services/ActionInboxService';

const presenceMeta = statusColors.presence;

const taskStatusMeta = statusColors.task;

const priorityMeta = statusColors.priority;

const matchScopeMeta = {
  section: { label: '本科室', next: 'profession' },
  profession: { label: '本专业', next: 'company' },
  company: { label: '全公司', next: null },
};

const notificationStateMeta = statusColors.notification;

const notify = (title, message) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
};

const defaultConversationPreferences = {
  pinned: false,
  muted: false,
  archived: false,
  draft: '',
  mentioned: false,
  lastReadAt: null,
};

const PARTNER_REMOTE_REFRESH_INTERVAL_MS = 45000;
const PARTNER_FOREGROUND_REFRESH_THROTTLE_MS = 5000;
const CONVERSATION_PREFERENCE_FIELDS = new Set(['pinned', 'muted', 'archived']);

const hasUnreadInConversation = (state, conversationId) => {
  if (!state || !conversationId) return false;
  const conversation = state.conversations?.find((item) => item.id === conversationId);
  const hasUnreadMessages = (state.messages || []).some((message) => (
    message.conversationId === conversationId
    && !(message.readBy || []).includes(CURRENT_PARTNER_USER_ID)
  ));
  return Boolean(conversation?.unreadCount || conversation?.mentioned || hasUnreadMessages);
};

const markConversationReadInState = (state, conversationId, readAt) => ({
  ...state,
  conversations: state.conversations.map((item) => (
    item.id === conversationId
      ? {
        ...item,
        unreadCount: 0,
        mentioned: false,
        lastReadAt: readAt,
        readSyncStatus: 'pending',
        readSyncError: '',
      }
      : item
  )),
  messages: state.messages.map((message) => {
    const readBy = message.readBy || [];
    return message.conversationId === conversationId && !readBy.includes(CURRENT_PARTNER_USER_ID)
      ? { ...message, readBy: [...readBy, CURRENT_PARTNER_USER_ID] }
      : message;
  }),
});

const toRemoteMessagePayload = (message) => {
  const {
    syncStatus,
    syncError,
    remoteSyncedAt,
    ...payload
  } = message || {};
  return payload;
};

const toRemoteConversationPayload = (conversation) => {
  const {
    conversationSyncStatus,
    conversationSyncError,
    conversationSyncedAt,
    draftSyncStatus,
    draftSyncError,
    draftSyncedAt,
    preferenceSyncStatus,
    preferenceSyncError,
    preferenceSyncedAt,
    readSyncStatus,
    readSyncError,
    readSyncedAt,
    ...payload
  } = conversation || {};
  return payload;
};

const toRemoteTaskPayload = (task) => {
  const {
    taskSyncStatus,
    taskSyncError,
    taskSyncedAt,
    ...payload
  } = task || {};
  return payload;
};

const toRemoteNotificationPayload = (notification) => {
  const {
    notificationSyncStatus,
    notificationSyncError,
    notificationSyncedAt,
    ...payload
  } = notification || {};
  return payload;
};

const toRemoteNotificationStatusChanges = (notification) => ({
  status: notification.status,
  openedAt: notification.openedAt || null,
  cameOnlineAt: notification.cameOnlineAt || null,
});

const getPendingOutgoingMessages = (state) => (
  (state?.messages || []).filter((message) => (
    message.senderId === CURRENT_PARTNER_USER_ID
    && message.syncStatus === 'pending'
  ))
);

const isConversationCreateSyncBlocked = (state, conversationId) => {
  const conversation = (state?.conversations || []).find((item) => item.id === conversationId);
  return ['pending', 'failed'].includes(conversation?.conversationSyncStatus);
};

export default function usePartnerHub({
  userDepartment = '生产技术',
  userSection = '采煤管理室',
  onImmersiveChange,
  launchIntent,
  onLaunchIntentConsumed,
}) {
  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  const [partnerState, setPartnerState] = useState(null);
  const [partnerSyncStatus, setPartnerSyncStatus] = useState(() => getPartnerSyncStatus());
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [route, setRoute] = useState({ name: 'hub' });
  const [hubMode, setHubMode] = useState('messages');
  const [messageFilter, setMessageFilter] = useState('all');
  const [collaborationSection, setCollaborationSection] = useState('mine');
  const [taskFilter, setTaskFilter] = useState('action');
  const [showAllActions, setShowAllActions] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [messageText, setMessageText] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [modal, setModal] = useState(null);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [selectedMemberRoles, setSelectedMemberRoles] = useState({});
  const [peoplePickerPurpose, setPeoplePickerPurpose] = useState('chat');
  const [peopleSearchText, setPeopleSearchText] = useState('');
  const [peoplePath, setPeoplePath] = useState({ level: 'section', profession: userDepartment, section: userSection });
  const [selectedReminderUsers, setSelectedReminderUsers] = useState([]);
  const [notificationPreviewIds, setNotificationPreviewIds] = useState([]);
  const [reminderTaskId, setReminderTaskId] = useState(null);
  const [openedNotificationId, setOpenedNotificationId] = useState(null);
  const [clockTick, setClockTick] = useState(Date.now());
  const [groupName, setGroupName] = useState('');
  const [taskAction, setTaskAction] = useState(null);
  const [pendingLinkedDocuments, setPendingLinkedDocuments] = useState([]);
  const [focusedFormField, setFocusedFormField] = useState(null);
  const [taskViewMode, setTaskViewMode] = useState('list');
  const [mentionQuery, setMentionQuery] = useState('');
  const [showMentionList, setShowMentionList] = useState(false);
  const [mentionCursor, setMentionCursor] = useState(null);

  const [assistForm, setAssistForm] = useState({
    collaborationKind: 'general',
    documentType: 'regulation',
    documentTitle: '',
    title: '',
    description: '',
    deadline: '明天 18:00',
    priority: 'medium',
    skills: '规程编制',
    matchScope: 'section',
    deadlineReminderOffsets: DEFAULT_DEADLINE_REMINDER_OFFSETS,
  });

  // ---------------------------------------------------------------------------
  // Refs
  // ---------------------------------------------------------------------------
  const hubScrollRef = useRef(null);
  const taskPageScrollRef = useRef(null);
  const formScrollRef = useRef(null);
  const messageScrollRef = useRef(null);
  const formInputRefs = useRef({});
  const formFieldLayouts = useRef({});
  const consumedLaunchIntentRef = useRef(null);
  const conversationPatchTimersRef = useRef({});
  const partnerStateRef = useRef(null);
  const remoteRefreshInFlightRef = useRef(false);
  const messageSyncInFlightRef = useRef(new Set());
  const conversationSyncSequenceRef = useRef({});
  const conversationSyncInFlightRef = useRef({});
  const readSyncSequenceRef = useRef({});
  const readSyncInFlightRef = useRef({});
  const taskSyncSequenceRef = useRef({});
  const taskSyncInFlightRef = useRef({});
  const notificationSyncSequenceRef = useRef({});
  const notificationSyncInFlightRef = useRef({});
  const lastRemoteRefreshAtRef = useRef(0);
  const appStateRef = useRef(AppState.currentState);
  const mountedRef = useRef(true);

  const runRemotePartnerRefresh = async ({
    manual = false,
    silent = true,
    throttleMs = 0,
  } = {}) => {
    const now = Date.now();
    if (remoteRefreshInFlightRef.current || !partnerStateRef.current) {
      return { ok: false, skipped: true };
    }
    if (throttleMs > 0 && now - lastRemoteRefreshAtRef.current < throttleMs) {
      return { ok: false, skipped: true };
    }

    remoteRefreshInFlightRef.current = true;
    lastRemoteRefreshAtRef.current = now;
    if (manual) setManualRefreshing(true);

    try {
      const result = await refreshRemotePartnerState(partnerStateRef.current, {
        silent,
        preserveDrafts: true,
      });
      if (mountedRef.current && result.ok && result.changed && result.state) {
        partnerStateRef.current = result.state;
        setPartnerState(result.state);
      }
      return result;
    } finally {
      remoteRefreshInFlightRef.current = false;
      if (manual && mountedRef.current) setManualRefreshing(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Effects
  // ---------------------------------------------------------------------------

  useEffect(() => () => {
    mountedRef.current = false;
      messageSyncInFlightRef.current.clear();
      conversationSyncSequenceRef.current = {};
      conversationSyncInFlightRef.current = {};
    readSyncSequenceRef.current = {};
    readSyncInFlightRef.current = {};
    taskSyncSequenceRef.current = {};
    taskSyncInFlightRef.current = {};
    notificationSyncSequenceRef.current = {};
    notificationSyncInFlightRef.current = {};
  }, []);

  useEffect(() => subscribePartnerSyncStatus(setPartnerSyncStatus), []);

  useEffect(() => {
    partnerStateRef.current = partnerState;
  }, [partnerState]);

  useEffect(() => () => {
    Object.values(conversationPatchTimersRef.current).forEach((timer) => clearTimeout(timer));
  }, []);

  // 1. Load partner state on mount
  useEffect(() => {
    let active = true;
    loadPartnerState().then((data) => {
      if (active) setPartnerState(data);
    });
    return () => {
      active = false;
      onImmersiveChange?.(false);
    };
  }, [onImmersiveChange]);

  useEffect(() => {
    const warmupTimer = setTimeout(() => runRemotePartnerRefresh({ silent: true }), 8000);
    const intervalTimer = setInterval(() => runRemotePartnerRefresh({ silent: true }), PARTNER_REMOTE_REFRESH_INTERVAL_MS);
    return () => {
      clearTimeout(warmupTimer);
      clearInterval(intervalTimer);
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const wasInactive = /inactive|background/.test(appStateRef.current || '');
      appStateRef.current = nextState;
      if (wasInactive && nextState === 'active') {
        runRemotePartnerRefresh({
          silent: true,
          throttleMs: PARTNER_FOREGROUND_REFRESH_THROTTLE_MS,
        });
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const refreshOnFocus = () => runRemotePartnerRefresh({
      silent: true,
      throttleMs: PARTNER_FOREGROUND_REFRESH_THROTTLE_MS,
    });
    const refreshOnVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') refreshOnFocus();
    };
    window.addEventListener('focus', refreshOnFocus);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', refreshOnVisible);
    return () => {
      window.removeEventListener('focus', refreshOnFocus);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', refreshOnVisible);
    };
  }, []);

  useEffect(() => {
    if (route.name !== 'chat' || !partnerState || !hasUnreadInConversation(partnerState, route.conversationId)) return;
    const readAt = new Date().toISOString();
    setPartnerState((state) => {
      if (!hasUnreadInConversation(state, route.conversationId)) return state;
      const next = markConversationReadInState(state, route.conversationId, readAt);
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      return next;
    });
    syncRemoteConversationRead(route.conversationId, readAt);
  }, [partnerState, route.conversationId, route.name]);

  // 2. Notify immersive change
  useEffect(() => {
    onImmersiveChange?.(route.name !== 'hub');
  }, [onImmersiveChange, route.name]);

  // 3. Clock tick interval (30s)
  useEffect(() => {
    const timer = setInterval(() => setClockTick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // 4. Keyboard dismiss listener
  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidHide', () => setFocusedFormField(null));
    return () => subscription.remove();
  }, []);

  // 5. Scroll to top on task page
  useEffect(() => {
    if (route.name !== 'task') return;
    const timer = setTimeout(() => taskPageScrollRef.current?.scrollTo?.({ y: 0, animated: false }), 0);
    return () => clearTimeout(timer);
  }, [route.name, route.taskId]);

  // 6. Deadline reminder processing
  useEffect(() => {
    if (!partnerState) return;
    const now = new Date(clockTick);
    const hasDueReminder = partnerState.tasks.some((task) => (
      getDueDeadlineReminderOffset(task, partnerState.notifications, now) !== null
      || (isTaskOverdue(task, now.getTime()) && !task.overdueReminderSentAt)
    ));
    if (!hasDueReminder) return;

      setPartnerState((state) => {
        const notifications = [...(state.notifications || [])];
        const messages = [...state.messages];
        const touchedConversationIds = new Set();
        const touchedTaskIds = new Set();
        const createdNotifications = [];
        let changed = false;
  
        const tasks = state.tasks.map((task) => {
          const offsetMinutes = getDueDeadlineReminderOffset(task, notifications, now);
          if (offsetMinutes !== null) {
            const notification = {
              ...createDeadlineReminderNotification({ task, offsetMinutes, now }),
              notificationSyncStatus: 'pending',
              notificationSyncError: '',
            };
            const recipientCount = notification.recipientIds.length;
            notifications.unshift(notification);
            createdNotifications.push(notification);
            messages.push({
              id: createLocalId('message'),
              conversationId: task.conversationId,
              senderId: 'system',
              type: 'system',
              body: `截止提醒：距离"${task.title}"截止还有${formatDeadlineReminderOffset(offsetMinutes).replace(/^提前\s*/, '').replace(/\s+/g, '')}，已提醒${recipientCount}位参与人。`,
              createdAt: now.toISOString(),
              readBy: [CURRENT_PARTNER_USER_ID],
            });
            touchedConversationIds.add(task.conversationId);
            touchedTaskIds.add(task.id);
            changed = true;
          }
          if (isTaskOverdue(task, now.getTime()) && !task.overdueReminderSentAt) {
            const notification = {
              id: createLocalId('notification'),
              type: 'task_overdue',
              taskId: task.id,
              recipientIds: getAcceptedParticipantIds(task),
              title: '协作任务已逾期',
              summary: `"${task.title}"仍有必需子任务未完成。`,
              status: 'sent',
              sentAt: now.toISOString(),
              notificationSyncStatus: 'pending',
              notificationSyncError: '',
            };
            notifications.unshift(notification);
            createdNotifications.push(notification);
            messages.push({
              id: createLocalId('message'),
              conversationId: task.conversationId,
              senderId: 'system',
              type: 'system',
              body: `逾期提醒："${task.title}"已到截止时间，任务继续保留在当前阶段。`,
              createdAt: now.toISOString(),
              readBy: [CURRENT_PARTNER_USER_ID],
            });
            touchedConversationIds.add(task.conversationId);
            touchedTaskIds.add(task.id);
            changed = true;
            return { ...task, overdueReminderSentAt: now.toISOString() };
          }
          return task;
        });
  
        if (!changed) return state;
        const next = {
          ...state,
          tasks,
          notifications,
          messages,
          conversations: state.conversations.map((conversation) => (
            touchedConversationIds.has(conversation.id)
              ? { ...conversation, updatedAt: now.toISOString() }
              : conversation
          )),
        };
        partnerStateRef.current = next;
        savePartnerStateLocal(next);
        syncNotificationCreates(createdNotifications, {
          label: '正在同步自动提醒',
          detail: '正在保存截止与逾期提醒。',
          successDetail: '自动提醒已保存到后端。',
          errorDetail: '自动提醒远程同步失败，本地提醒已保留。',
        });
        touchedTaskIds.forEach((taskId) => {
          syncRemoteTaskSnapshot(taskId, state, next, {
            label: '正在同步任务提醒',
            detail: '正在保存任务提醒状态。',
            successDetail: '任务提醒状态已同步到后端。',
            errorDetail: '任务提醒状态远程同步失败，本地状态已保留。',
          });
        });
        return next;
      });
    }, [clockTick, partnerState]);

  // 7. Launch intent handling
  useEffect(() => {
    if (!partnerState || launchIntent?.type !== 'collaboration-document' || consumedLaunchIntentRef.current === launchIntent.id) return;
    const document = launchIntent.document;
    consumedLaunchIntentRef.current = launchIntent.id;
    setRoute({ name: 'hub' });
    setHubMode('tasks');
    setCollaborationSection('mine');
    setTaskFilter('created');
    setSelectedMembers([]);
    setSelectedMemberRoles({});
    setPeoplePickerPurpose('assistance');
    setPendingLinkedDocuments([{
      id: document.id,
      title: document.title,
      version: document.version,
      profession: document.profession,
      section: document.section,
    }]);
    setAssistForm({
      collaborationKind: 'document',
      documentType: document.category?.includes('报告') ? 'inspection' : document.category?.includes('措施') ? 'measure' : 'regulation',
      documentTitle: document.title,
      title: `围绕"${document.title}"开展协作`,
      description: `请结合《${document.title}》${document.version}，核对适用条件、关键要求和现场执行事项，并形成可归档的协作成果。`,
      deadline: '明天 18:00',
      priority: 'medium',
      skills: `${document.profession}、规程编制`,
      matchScope: 'section',
      deadlineReminderOffsets: DEFAULT_DEADLINE_REMINDER_OFFSETS,
    });
    setModal('assistance');
    onLaunchIntentConsumed?.(launchIntent.id);
  }, [launchIntent, onLaunchIntentConsumed, partnerState]);

  // ---------------------------------------------------------------------------
  // Computed values (useMemo)
  // ---------------------------------------------------------------------------

  const currentUser = useMemo(
    () => partnerState?.users.find((user) => user.id === CURRENT_PARTNER_USER_ID),
    [partnerState]
  );

  const usersById = useMemo(
    () => Object.fromEntries((partnerState?.users || []).map((user) => [user.id, user])),
    [partnerState]
  );

  const messagesByConversation = useMemo(() => {
    const grouped = {};
    (partnerState?.messages || []).forEach((message) => {
      if (!grouped[message.conversationId]) grouped[message.conversationId] = [];
      grouped[message.conversationId].push(message);
    });
    Object.values(grouped).forEach((messages) => messages.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
    return grouped;
  }, [partnerState]);

  const outgoingMessageSyncStats = useMemo(() => {
    const ownMessages = (partnerState?.messages || []).filter((message) => (
      message.senderId === CURRENT_PARTNER_USER_ID
    ));
    const failedMessages = ownMessages.filter((message) => message.syncStatus === 'failed');
    const pendingMessages = ownMessages.filter((message) => message.syncStatus === 'pending');
    return {
      failedCount: failedMessages.length,
      pendingCount: pendingMessages.length,
      failedConversationIds: new Set(failedMessages.map((message) => message.conversationId)),
      pendingConversationIds: new Set(pendingMessages.map((message) => message.conversationId)),
    };
  }, [partnerState]);

  const draftSyncStats = useMemo(() => {
    const conversations = partnerState?.conversations || [];
    const failedConversations = conversations.filter((conversation) => (
      conversation.draft?.trim() && conversation.draftSyncStatus === 'failed'
    ));
    const pendingConversations = conversations.filter((conversation) => (
      conversation.draft?.trim() && conversation.draftSyncStatus === 'pending'
    ));
    return {
      failedCount: failedConversations.length,
      pendingCount: pendingConversations.length,
      failedConversationIds: new Set(failedConversations.map((conversation) => conversation.id)),
      pendingConversationIds: new Set(pendingConversations.map((conversation) => conversation.id)),
    };
  }, [partnerState]);

  const preferenceSyncStats = useMemo(() => {
    const conversations = partnerState?.conversations || [];
    const failedConversations = conversations.filter((conversation) => conversation.preferenceSyncStatus === 'failed');
    const pendingConversations = conversations.filter((conversation) => conversation.preferenceSyncStatus === 'pending');
    return {
      failedCount: failedConversations.length,
      pendingCount: pendingConversations.length,
      failedConversationIds: new Set(failedConversations.map((conversation) => conversation.id)),
      pendingConversationIds: new Set(pendingConversations.map((conversation) => conversation.id)),
    };
  }, [partnerState]);

  const conversationSyncStats = useMemo(() => {
    const conversations = partnerState?.conversations || [];
    const failedConversations = conversations.filter((conversation) => conversation.conversationSyncStatus === 'failed');
    const pendingConversations = conversations.filter((conversation) => conversation.conversationSyncStatus === 'pending');
    return {
      failedCount: failedConversations.length,
      pendingCount: pendingConversations.length,
      failedConversationIds: new Set(failedConversations.map((conversation) => conversation.id)),
      pendingConversationIds: new Set(pendingConversations.map((conversation) => conversation.id)),
    };
  }, [partnerState]);

  const readSyncStats = useMemo(() => {
    const conversations = partnerState?.conversations || [];
    const failedConversations = conversations.filter((conversation) => conversation.readSyncStatus === 'failed');
    const pendingConversations = conversations.filter((conversation) => conversation.readSyncStatus === 'pending');
    return {
      failedCount: failedConversations.length,
      pendingCount: pendingConversations.length,
      failedConversationIds: new Set(failedConversations.map((conversation) => conversation.id)),
      pendingConversationIds: new Set(pendingConversations.map((conversation) => conversation.id)),
    };
  }, [partnerState]);

  const taskSyncStats = useMemo(() => {
    const tasks = partnerState?.tasks || [];
    const failedTasks = tasks.filter((task) => task.taskSyncStatus === 'failed');
    const pendingTasks = tasks.filter((task) => task.taskSyncStatus === 'pending');
    return {
      failedCount: failedTasks.length,
      pendingCount: pendingTasks.length,
      failedTaskIds: new Set(failedTasks.map((task) => task.id)),
      pendingTaskIds: new Set(pendingTasks.map((task) => task.id)),
    };
  }, [partnerState]);

  const notificationSyncStats = useMemo(() => {
    const notifications = partnerState?.notifications || [];
    const failedNotifications = notifications.filter((notification) => notification.notificationSyncStatus === 'failed');
    const pendingNotifications = notifications.filter((notification) => notification.notificationSyncStatus === 'pending');
    return {
      failedCount: failedNotifications.length,
      pendingCount: pendingNotifications.length,
      failedNotificationIds: new Set(failedNotifications.map((notification) => notification.id)),
      pendingNotificationIds: new Set(pendingNotifications.map((notification) => notification.id)),
    };
  }, [partnerState]);

  const taskById = useMemo(
    () => Object.fromEntries((partnerState?.tasks || []).map((task) => [task.id, task])),
    [partnerState]
  );

  const getConversationTitle = (conversation) => {
    if (conversation.type !== 'direct') return conversation.title;
    const otherId = conversation.memberIds.find((id) => id !== CURRENT_PARTNER_USER_ID);
    return usersById[otherId]?.name || '同事';
  };

  const getConversationAvatarUser = (conversation) => {
    if (conversation.type !== 'direct') return null;
    const otherId = conversation.memberIds.find((id) => id !== CURRENT_PARTNER_USER_ID);
    return usersById[otherId];
  };

  const sortedColleagues = useMemo(() => {
    if (!partnerState) return [];
    const rank = { available: 0, online: 1, busy: 2, offline: 3 };
    return partnerState.users
      .filter((user) => user.id !== CURRENT_PARTNER_USER_ID)
      .sort((a, b) => {
        const aRecent = a.cameOnlineAt && Date.now() - new Date(a.cameOnlineAt).getTime() < 10 * 60 * 1000 ? 0 : 1;
        const bRecent = b.cameOnlineAt && Date.now() - new Date(b.cameOnlineAt).getTime() < 10 * 60 * 1000 ? 0 : 1;
        const aSection = a.section === userSection ? 0 : a.profession === userDepartment ? 1 : 2;
        const bSection = b.section === userSection ? 0 : b.profession === userDepartment ? 1 : 2;
        return aRecent - bRecent || aSection - bSection || rank[a.presence] - rank[b.presence];
      });
  }, [partnerState, userDepartment, userSection]);

  const offlineColleagues = useMemo(
    () => sortedColleagues.filter((user) => user.presence === 'offline'),
    [sortedColleagues]
  );

  const peopleOrganization = useMemo(() => {
    const tree = organizationProfessions.map((profession) => ({
      name: profession.name,
      description: profession.description,
      sections: (profession.subcategories || []).map((section) => ({ name: section, users: [] })),
    }));
    const professionMap = Object.fromEntries(tree.map((profession) => [profession.name, profession]));

    sortedColleagues.forEach((user) => {
      if (!professionMap[user.profession]) {
        professionMap[user.profession] = { name: user.profession, description: '', sections: [] };
        tree.push(professionMap[user.profession]);
      }
      const profession = professionMap[user.profession];
      let section = profession.sections.find((item) => item.name === user.section);
      if (!section) {
        section = { name: user.section, users: [] };
        profession.sections.push(section);
      }
      section.users.push(user);
    });

    return tree;
  }, [sortedColleagues]);

  const currentPeopleProfession = useMemo(
    () => peopleOrganization.find((profession) => profession.name === peoplePath.profession),
    [peopleOrganization, peoplePath.profession]
  );

  const currentPeopleSection = useMemo(
    () => currentPeopleProfession?.sections.find((section) => section.name === peoplePath.section),
    [currentPeopleProfession, peoplePath.section]
  );

  const peopleSearchResults = useMemo(() => {
    const keyword = peopleSearchText.trim().toLowerCase();
    if (!keyword) return [];
    return sortedColleagues.filter((user) => (
      `${user.name} ${user.role} ${user.profession} ${user.section} ${(user.skills || []).join(' ')}`.toLowerCase().includes(keyword)
    ));
  }, [peopleSearchText, sortedColleagues]);

  const userProfessionNode = useMemo(
    () => peopleOrganization.find((profession) => profession.name === userDepartment),
    [peopleOrganization, userDepartment]
  );

  const peopleQuickStats = useMemo(() => ({
    section: sortedColleagues.filter((user) => user.section === userSection).length,
    profession: userProfessionNode?.sections.length || 0,
    company: peopleOrganization.length,
  }), [peopleOrganization.length, sortedColleagues, userProfessionNode, userSection]);

  const accessibleConversations = useMemo(() => [...(partnerState?.conversations || [])]
    .filter((conversation) => {
      const task = conversation.taskId ? taskById[conversation.taskId] : null;
      return conversation.type === 'assistance'
        ? task?.participants?.some((participant) => participant.userId === CURRENT_PARTNER_USER_ID && participant.active)
        : conversation.memberIds.includes(CURRENT_PARTNER_USER_ID);
    })
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || new Date(b.updatedAt) - new Date(a.updatedAt)), [partnerState, taskById]);

  const visibleConversations = useMemo(() => accessibleConversations.filter((conversation) => !conversation.archived), [accessibleConversations]);

  const recentContacts = useMemo(() => {
    const ids = [];
    accessibleConversations.forEach((conversation) => {
      conversation.memberIds.forEach((id) => {
        if (id !== CURRENT_PARTNER_USER_ID && !ids.includes(id)) ids.push(id);
      });
    });
    return ids.map((id) => usersById[id]).filter(Boolean).slice(0, 8);
  }, [accessibleConversations, usersById]);

  const filteredConversations = useMemo(() => accessibleConversations.filter((conversation) => {
    if (messageFilter === 'archived') return conversation.archived;
    if (conversation.archived) return false;
    if (messageFilter === 'unread') return conversation.unreadCount > 0 || conversation.mentioned;
    if (messageFilter === 'direct') return conversation.type === 'direct';
    if (messageFilter === 'group') return conversation.type === 'group';
    if (messageFilter === 'assistance') return conversation.type === 'assistance';
    return true;
  }), [accessibleConversations, messageFilter]);

  const userTasks = useMemo(() => (partnerState?.tasks || []).filter((task) => (
    task.requesterId === CURRENT_PARTNER_USER_ID
    || task.participants?.some((participant) => participant.userId === CURRENT_PARTNER_USER_ID && participant.active)
  )), [partnerState]);

  const activeTasks = useMemo(() => userTasks.filter((task) => (
    !['completed', 'declined', 'cancelled'].includes(task.status)
  )), [userTasks]);

  const actionInbox = useMemo(() => buildActionInbox({
    tasks: userTasks,
    currentUserId: CURRENT_PARTNER_USER_ID,
    now: new Date(clockTick),
  }), [clockTick, userTasks]);

  const actionTaskIds = useMemo(() => new Set(actionInbox.map((item) => item.taskId)), [actionInbox]);

  const filteredTasks = useMemo(() => userTasks.filter((task) => {
    if (taskFilter === 'action') return actionTaskIds.has(task.id);
    if (taskFilter === 'in_progress') return ['in_progress', 'awaiting_confirmation'].includes(task.status);
    if (taskFilter === 'created') return task.requesterId === CURRENT_PARTNER_USER_ID;
    if (taskFilter === 'joined') return task.requesterId !== CURRENT_PARTNER_USER_ID;
    if (taskFilter === 'ended') return ['completed', 'declined', 'cancelled'].includes(task.status);
    return true;
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)), [actionTaskIds, taskFilter, userTasks]);

  const poolTasks = useMemo(
    () => (partnerState?.tasks || []).filter((task) => (
      task.publishedToPool
      && !['completed', 'cancelled'].includes(task.status)
      && (task.requesterId === CURRENT_PARTNER_USER_ID || !task.participants?.some((participant) => participant.userId === CURRENT_PARTNER_USER_ID && participant.active))
    )),
    [partnerState]
  );

  const myApplicationTasks = useMemo(() => (partnerState?.tasks || []).filter((task) => (
    task.poolApplications?.some((application) => application.userId === CURRENT_PARTNER_USER_ID)
  )), [partnerState]);

  const searchResults = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return { people: [], conversations: [], tasks: [], pool: [] };
    const matches = (value) => String(value || '').toLowerCase().includes(keyword);
    const conversations = accessibleConversations.filter((conversation) => {
      const memberText = conversation.memberIds.map((id) => usersById[id]?.name).join(' ');
      return matches(`${getConversationTitle(conversation)} ${memberText}`);
    });
    const tasks = userTasks.filter((task) => matches(`${task.title} ${task.description} ${(task.skillTags || []).join(' ')}`));
    const pool = poolTasks.filter((task) => matches(`${task.title} ${task.description} ${(task.skillTags || []).join(' ')}`));
    return {
      people: sortedColleagues.filter((user) => matches(`${user.name} ${user.role} ${user.section} ${user.profession} ${(user.skills || []).join(' ')}`)),
      conversations,
      tasks,
      pool: pool.filter((task) => !tasks.some((item) => item.id === task.id)),
    };
  }, [accessibleConversations, poolTasks, searchText, sortedColleagues, userTasks, usersById]);

  // ---------------------------------------------------------------------------
  // Utility functions
  // ---------------------------------------------------------------------------

  const formatTime = (value) => {
    const date = new Date(value);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) {
      return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    return `${date.getMonth() + 1}/${date.getDate()}`;
  };

  const getTaskNextAction = (task) => {
    const participant = task.participants?.find((item) => item.userId === CURRENT_PARTNER_USER_ID && item.active);
    const isRequester = task.requesterId === CURRENT_PARTNER_USER_ID;
    const pendingApplications = (task.poolApplications || []).filter((item) => item.status === 'pending').length;
    const pendingChanges = (task.changeRequests || []).filter((item) => item.status === 'pending').length;
    const progress = getRequiredSubtaskProgress(task);
    if (participant?.responseStatus === 'pending' && !isRequester) return { label: '请确认是否接受邀请', icon: 'account-arrow-left-outline', tone: 'warning' };
    if (isRequester && task.status === 'awaiting_confirmation') return { label: '成果已提交，请完成验收', icon: 'clipboard-check-outline', tone: 'success' };
    if (isRequester && pendingApplications) return { label: `${pendingApplications} 份申请等待审批`, icon: 'account-check-outline', tone: 'info' };
    if (isRequester && pendingChanges) return { label: `${pendingChanges} 项变更等待审批`, icon: 'file-document-edit-outline', tone: 'info' };
    if (isTaskOverdue(task, clockTick)) return { label: '任务已逾期，请更新进展', icon: 'clock-alert-outline', tone: 'danger' };
    if (task.status === 'matching') return { label: '继续招募合适搭子', icon: 'account-search-outline', tone: 'warning' };
    if (task.status === 'pending') return { label: '等待必需成员响应', icon: 'account-clock-outline', tone: 'warning' };
    if (task.status === 'in_progress' && progress.total === 0) return { label: '先建立子任务并明确分工', icon: 'format-list-checks', tone: 'info' };
    if (task.status === 'in_progress') return { label: `继续完成必需工作 ${progress.completed}/${progress.total}`, icon: 'progress-check', tone: 'neutral' };
    if (task.status === 'completed') return { label: '协作已完成并归档', icon: 'archive-check-outline', tone: 'success' };
    if (task.status === 'cancelled') return { label: '协作已取消', icon: 'cancel', tone: 'neutral' };
    return { label: '查看协作详情', icon: 'clipboard-text-outline', tone: 'neutral' };
  };

  const getToneStyle = (tone) => ({
    danger: { color: colors.error, background: colors.errorSoft },
    warning: { color: colors.warningText, background: colors.warningSoft },
    info: { color: colors.infoText, background: colors.infoSoft },
    success: { color: colors.successText, background: colors.successSoft },
    neutral: { color: colors.textSecondary, background: colors.surfaceMuted },
  }[tone] || { color: colors.textSecondary, background: colors.surfaceMuted });

  const getMatchReason = (user, skillTags = []) => {
    const matchedSkill = skillTags.find((skill) => user.skills?.some((item) => item.includes(skill) || skill.includes(item)));
    if (matchedSkill) return `技能匹配：${matchedSkill}`;
    if (user.section === userSection) return '本科室协作经验';
    if (user.profession === userDepartment) return '本专业可支援';
    return `${user.profession}专业支援`;
  };

  const getProfessionIcon = (profession) => ({
    生产技术: 'pickaxe',
    应急指挥: 'alarm-light-outline',
    机电设备: 'cog-outline',
    一通三防: 'fan',
    地测防治水: 'map-marker-path',
    安全监管: 'shield-check-outline',
  }[profession] || 'domain');

  // ---------------------------------------------------------------------------
  // Action functions
  // ---------------------------------------------------------------------------

  const updateState = (updater) => {
    setPartnerState((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater;
      savePartnerState(next);
      return next;
    });
  };

  const updateSelfPresence = (presence) => {
    if (!presenceMeta[presence]) return;
    const changedAt = new Date().toISOString();
    const presenceFields = {
      presence,
      presenceUpdatedAt: changedAt,
      ...(presence === 'online' ? { cameOnlineAt: changedAt } : {}),
      ...(presence === 'offline' ? { cameOnlineAt: null } : {}),
    };

    setPartnerState((current) => {
      if (!current) return current;
      const next = {
        ...current,
        selfPresence: presence,
        users: current.users.map((user) => (
          user.id === CURRENT_PARTNER_USER_ID ? { ...user, ...presenceFields } : user
        )),
      };
      savePartnerState(next);
      syncRemoteMemberPresence(CURRENT_PARTNER_USER_ID, {
        ...presenceFields,
        self: true,
      });
      return next;
    });
  };

  const retryPartnerSync = () => {
    retryPartnerStateSync();
  };

  const refreshPartnerNow = async () => {
    runRemotePartnerRefresh({ manual: true, silent: false });
  };

  const switchHubMode = (mode) => {
    setHubMode(mode);
    setTimeout(() => hubScrollRef.current?.scrollTo?.({ y: 0, animated: true }), 0);
  };

  const syncRemoteConversationChange = (conversationId, changes, options = {}) => {
    if (!conversationId || !changes || Object.keys(changes).length === 0) return;
    const run = () => {
      updateRemotePartnerConversation(conversationId, changes, options).then((result) => {
        options.onResult?.(result);
        if (result.ok || result.skipped) return;
        console.warn('搭子会话远程同步失败，已保留本地变更。', result.error?.message || result.error);
      });
    };

    if (options.debounce) {
      clearTimeout(conversationPatchTimersRef.current[conversationId]);
      conversationPatchTimersRef.current[conversationId] = setTimeout(run, options.debounce);
      return;
    }

    clearTimeout(conversationPatchTimersRef.current[conversationId]);
    run();
  };

  const syncRemoteMemberPresence = (memberId, data, options = {}) => {
    if (!memberId || !data?.presence) return;
    updateRemotePartnerMemberPresence(memberId, data, options).then((result) => {
      if (result.ok || result.skipped) return;
      console.warn('搭子成员在线状态远程同步失败，已保留本地状态。', result.error?.message || result.error);
    });
  };

  const updateLocalTaskSyncStatus = (taskId, taskSyncStatus, taskSyncError = '') => {
    setPartnerState((state) => {
      if (!state) return state;
      let changed = false;
      const next = {
        ...state,
        tasks: state.tasks.map((task) => {
          if (task.id !== taskId) return task;
          changed = true;
          return {
            ...task,
            taskSyncStatus,
            taskSyncError,
            ...(taskSyncStatus === 'synced' ? { taskSyncedAt: new Date().toISOString() } : {}),
          };
        }),
      };
      if (!changed) return state;
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      return next;
    });
  };

  const syncRemoteTaskSnapshot = (taskId, previousState, nextState, options = {}) => {
    const task = nextState?.tasks?.find((item) => item.id === taskId);
    if (!task) return;
    const sequence = (taskSyncSequenceRef.current[taskId] || 0) + 1;
    const scheduledSyncStatus = task.taskSyncStatus;
    const scheduledSyncError = task.taskSyncError;
    const scheduledSyncedAt = task.taskSyncedAt;
    taskSyncSequenceRef.current[taskId] = sequence;
    taskSyncInFlightRef.current[taskId] = sequence;
    setTimeout(() => {
      if (!mountedRef.current || taskSyncSequenceRef.current[taskId] !== sequence) return;
      const currentTask = partnerStateRef.current?.tasks?.find((item) => item.id === taskId);
      if (
        currentTask?.taskSyncStatus !== scheduledSyncStatus
        || currentTask?.taskSyncError !== scheduledSyncError
        || currentTask?.taskSyncedAt !== scheduledSyncedAt
      ) {
        return;
      }
      updateLocalTaskSyncStatus(taskId, 'pending');
    }, 0);
    const conversation = nextState.conversations?.find((item) => item.id === task.conversationId);
    const previousMessageIds = options.includeAllMessages
      ? new Set()
      : new Set((previousState?.messages || []).map((message) => message.id));
    const messages = (nextState.messages || []).filter((message) => (
      !previousMessageIds.has(message.id)
      && (!task.conversationId || message.conversationId === task.conversationId)
    ));
    updateRemotePartnerTask(taskId, {
      task: toRemoteTaskPayload(task),
      ...(conversation ? { conversation } : {}),
      ...(messages.length ? { messages: messages.map(toRemoteMessagePayload) } : {}),
    }, options).then((result) => {
      options.onResult?.(result);
      if (taskSyncSequenceRef.current[taskId] !== sequence) return;
      if (result.ok) {
        updateLocalTaskSyncStatus(taskId, 'synced');
        return;
      }
      if (result.skipped) {
        updateLocalTaskSyncStatus(taskId, 'local');
        return;
      }
      updateLocalTaskSyncStatus(taskId, 'failed', result.error?.message || '任务远程同步失败');
      console.warn('搭子任务远程同步失败，已保留本地变更。', result.error?.message || result.error);
    }).finally(() => {
      if (taskSyncInFlightRef.current[taskId] === sequence) {
        delete taskSyncInFlightRef.current[taskId];
      }
    });
  };

  const retryTaskSync = (taskId) => {
    const state = partnerStateRef.current;
    const task = state?.tasks?.find((item) => item.id === taskId);
    if (
      !state
      || !task
      || !['failed', 'pending'].includes(task.taskSyncStatus)
      || taskSyncInFlightRef.current[taskId]
    ) return;
    updateLocalTaskSyncStatus(taskId, 'pending');
    syncRemoteTaskSnapshot(taskId, null, state, {
      includeAllMessages: true,
      label: '正在重试任务',
      detail: '正在重新保存任务状态。',
      successDetail: '任务状态已重新同步到后端。',
      errorDetail: '任务重试失败，本地状态已保留。',
    });
  };

  const retryFailedTaskSyncs = () => {
    (partnerStateRef.current?.tasks || [])
      .filter((task) => task.taskSyncStatus === 'failed')
      .forEach((task) => retryTaskSync(task.id));
  };

  const beginNotificationSync = (notificationIds) => {
    const ids = Array.isArray(notificationIds) ? notificationIds.filter(Boolean) : [notificationIds].filter(Boolean);
    const sequences = {};
    ids.forEach((id) => {
      const sequence = (notificationSyncSequenceRef.current[id] || 0) + 1;
      notificationSyncSequenceRef.current[id] = sequence;
      notificationSyncInFlightRef.current[id] = sequence;
      sequences[id] = sequence;
    });
    return sequences;
  };

  const finishNotificationSync = (notificationIds, sequences, result, fallbackError = '提醒远程同步失败') => {
    const ids = Array.isArray(notificationIds) ? notificationIds : [notificationIds];
    const activeIds = ids.filter((id) => notificationSyncSequenceRef.current[id] === sequences[id]);
    if (!activeIds.length) return;
    if (result.ok) {
      updateLocalNotificationSyncStatus(activeIds, 'synced');
      return;
    }
    if (result.skipped) {
      updateLocalNotificationSyncStatus(activeIds, 'local');
      return;
    }
    updateLocalNotificationSyncStatus(activeIds, 'failed', result.error?.message || fallbackError);
  };

  const endNotificationSync = (notificationIds, sequences) => {
    const ids = Array.isArray(notificationIds) ? notificationIds : [notificationIds];
    ids.forEach((id) => {
      if (notificationSyncInFlightRef.current[id] === sequences[id]) {
        delete notificationSyncInFlightRef.current[id];
      }
    });
  };

  const updateLocalNotificationSyncStatus = (notificationIds, notificationSyncStatus, notificationSyncError = '') => {
    const ids = new Set(Array.isArray(notificationIds) ? notificationIds : [notificationIds]);
    if (!ids.size) return;
    setPartnerState((state) => {
      if (!state) return state;
      let changed = false;
      const next = {
        ...state,
        notifications: (state.notifications || []).map((notification) => {
          if (!ids.has(notification.id)) return notification;
          changed = true;
          return {
            ...notification,
            notificationSyncStatus,
            notificationSyncError,
            ...(notificationSyncStatus === 'synced' ? { notificationSyncedAt: new Date().toISOString() } : {}),
          };
        }),
      };
      if (!changed) return state;
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      return next;
    });
  };

  const syncNotificationCreates = (notifications, options = {}) => {
    const records = (notifications || []).filter((notification) => notification?.id);
    if (!records.length) return;
    const ids = records.map((notification) => notification.id);
    const sequences = beginNotificationSync(ids);
    createRemotePartnerNotifications(records.map(toRemoteNotificationPayload), options).then((result) => {
      finishNotificationSync(ids, sequences, result, '提醒创建远程同步失败');
      if (result.ok || result.skipped) return;
      console.warn('搭子提醒远程同步失败，已保留本地提醒。', result.error?.message || result.error);
    }).finally(() => {
      endNotificationSync(ids, sequences);
    });
  };

  const syncNotificationStatus = (notificationId, changes, options = {}) => {
    if (!notificationId || !changes || Object.keys(changes).length === 0) return;
    const sequences = beginNotificationSync(notificationId);
    updateRemotePartnerNotification(notificationId, changes, options).then((result) => {
      finishNotificationSync(notificationId, sequences, result, '提醒状态远程同步失败');
      if (result.ok || result.skipped) return;
      console.warn('搭子提醒状态远程同步失败，已保留本地状态。', result.error?.message || result.error);
    }).finally(() => {
      endNotificationSync(notificationId, sequences);
    });
  };

  const retryNotificationSync = (notificationId) => {
    const notification = partnerStateRef.current?.notifications?.find((item) => item.id === notificationId);
    if (!notification || notificationSyncInFlightRef.current[notificationId]) return;
    updateLocalNotificationSyncStatus(notificationId, 'pending');
    const sequences = beginNotificationSync(notificationId);
    createRemotePartnerNotifications([toRemoteNotificationPayload(notification)], {
      label: '正在重试提醒',
      detail: '正在确保提醒记录已保存。',
      successDetail: '提醒记录已确认。',
      errorDetail: '提醒重试失败，本地状态已保留。',
    }).then((createResult) => {
      if (!createResult.ok && !createResult.skipped) return createResult;
      if (createResult.skipped) return createResult;
      return updateRemotePartnerNotification(notificationId, toRemoteNotificationStatusChanges(notification), {
        label: '正在重试提醒',
        detail: '正在同步提醒最新状态。',
        successDetail: '提醒状态已重新同步到后端。',
        errorDetail: '提醒状态重试失败，本地状态已保留。',
      });
    }).then((result) => {
      finishNotificationSync(notificationId, sequences, result || { ok: false }, '提醒重试失败');
    }).finally(() => {
      endNotificationSync(notificationId, sequences);
    });
  };

  const retryFailedNotificationSyncs = () => {
    (partnerStateRef.current?.notifications || [])
      .filter((notification) => notification.notificationSyncStatus === 'failed')
      .forEach((notification) => retryNotificationSync(notification.id));
  };

  const updateLocalConversationSyncStatus = (conversationId, conversationSyncStatus, conversationSyncError = '') => {
    setPartnerState((state) => {
      if (!state) return state;
      let changed = false;
      const next = {
        ...state,
        conversations: state.conversations.map((conversation) => {
          if (conversation.id !== conversationId) return conversation;
          changed = true;
          return {
            ...conversation,
            conversationSyncStatus,
            conversationSyncError,
            ...(conversationSyncStatus === 'synced' ? { conversationSyncedAt: new Date().toISOString() } : {}),
          };
        }),
      };
      if (!changed) return state;
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      return next;
    });
  };

  const updateLocalConversationMessagesSyncStatus = (conversationId, messageIds, syncStatus, syncError = '') => {
    const ids = new Set(messageIds || []);
    if (!conversationId || !ids.size) return;
    setPartnerState((state) => {
      if (!state) return state;
      let changed = false;
      const next = {
        ...state,
        messages: state.messages.map((message) => {
          if (message.conversationId !== conversationId || !ids.has(message.id)) return message;
          changed = true;
          return {
            ...message,
            syncStatus,
            syncError,
            ...(syncStatus === 'synced' ? { remoteSyncedAt: new Date().toISOString() } : {}),
          };
        }),
      };
      if (!changed) return state;
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      return next;
    });
  };

  const syncRemoteConversationSnapshot = (conversationId, previousState, nextState, options = {}) => {
    const conversation = nextState?.conversations?.find((item) => item.id === conversationId);
    if (!conversation) return;
    const sequence = (conversationSyncSequenceRef.current[conversationId] || 0) + 1;
    conversationSyncSequenceRef.current[conversationId] = sequence;
    conversationSyncInFlightRef.current[conversationId] = sequence;
    setTimeout(() => {
      if (!mountedRef.current || conversationSyncSequenceRef.current[conversationId] !== sequence) return;
      const currentConversation = partnerStateRef.current?.conversations?.find((item) => item.id === conversationId);
      if (currentConversation?.conversationSyncStatus && currentConversation.conversationSyncStatus !== 'pending') return;
      updateLocalConversationSyncStatus(conversationId, 'pending');
    }, 0);
    const previousMessageIds = options.includeAllMessages
      ? new Set()
      : new Set((previousState?.messages || []).map((message) => message.id));
    const messages = (nextState.messages || []).filter((message) => (
      message.conversationId === conversationId && !previousMessageIds.has(message.id)
    ));
    const includedOwnMessageIds = messages
      .filter((message) => (
        message.senderId === CURRENT_PARTNER_USER_ID
        && ['pending', 'failed'].includes(message.syncStatus)
      ))
      .map((message) => message.id);
    createRemotePartnerConversation(
      toRemoteConversationPayload(conversation),
      messages.map(toRemoteMessagePayload),
      options
    ).then((result) => {
      if (conversationSyncSequenceRef.current[conversationId] !== sequence) return;
      if (result.ok) {
        updateLocalConversationSyncStatus(conversationId, 'synced');
        updateLocalConversationMessagesSyncStatus(conversationId, includedOwnMessageIds, 'synced');
        return;
      }
      if (result.skipped) {
        updateLocalConversationSyncStatus(conversationId, 'local');
        updateLocalConversationMessagesSyncStatus(conversationId, includedOwnMessageIds, 'local');
        return;
      }
      updateLocalConversationSyncStatus(conversationId, 'failed', result.error?.message || '会话远程同步失败');
      console.warn('搭子会话创建远程同步失败，已保留本地变更。', result.error?.message || result.error);
    }).finally(() => {
      if (conversationSyncInFlightRef.current[conversationId] === sequence) {
        delete conversationSyncInFlightRef.current[conversationId];
      }
    });
  };

  const retryConversationSync = (conversationId) => {
    const state = partnerStateRef.current;
    const conversation = state?.conversations?.find((item) => item.id === conversationId);
    if (
      !state
      || !conversation
      || !['pending', 'failed'].includes(conversation.conversationSyncStatus)
      || conversationSyncInFlightRef.current[conversationId]
    ) {
      return;
    }
    updateLocalConversationSyncStatus(conversationId, 'pending');
    syncRemoteConversationSnapshot(conversationId, null, state, {
      includeAllMessages: true,
      label: '正在重试会话',
      detail: '正在重新创建协作会话。',
      successDetail: '协作会话已重新同步到后端。',
      errorDetail: '会话重试失败，本地会话已保留。',
    });
  };

  const retryFailedConversationSyncs = () => {
    (partnerStateRef.current?.conversations || [])
      .filter((conversation) => conversation.conversationSyncStatus === 'failed')
      .forEach((conversation) => retryConversationSync(conversation.id));
  };

  const updateLocalConversationReadSyncStatus = (conversationId, readSyncStatus, readSyncError = '') => {
    setPartnerState((state) => {
      if (!state) return state;
      let changed = false;
      const next = {
        ...state,
        conversations: state.conversations.map((conversation) => {
          if (conversation.id !== conversationId) return conversation;
          changed = true;
          return {
            ...conversation,
            readSyncStatus,
            readSyncError,
            ...(readSyncStatus === 'synced' ? { readSyncedAt: new Date().toISOString() } : {}),
          };
        }),
      };
      if (!changed) return state;
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      return next;
    });
  };

  const syncRemoteConversationRead = (conversationId, readAt, options = {}) => {
    if (!conversationId || !readAt) return;
    if (isConversationCreateSyncBlocked(partnerStateRef.current, conversationId)) return;
    const sequence = (readSyncSequenceRef.current[conversationId] || 0) + 1;
    readSyncSequenceRef.current[conversationId] = sequence;
    readSyncInFlightRef.current[conversationId] = sequence;
    markRemotePartnerConversationRead(conversationId, CURRENT_PARTNER_USER_ID, readAt, options).then((result) => {
      if (readSyncSequenceRef.current[conversationId] !== sequence) return;
      if (result.ok) {
        updateLocalConversationReadSyncStatus(conversationId, 'synced');
        return;
      }
      if (result.skipped) {
        updateLocalConversationReadSyncStatus(conversationId, 'local');
        return;
      }
      updateLocalConversationReadSyncStatus(conversationId, 'failed', result.error?.message || '已读远程同步失败');
      console.warn('搭子会话已读远程同步失败，已保留本地状态。', result.error?.message || result.error);
    }).finally(() => {
      if (readSyncInFlightRef.current[conversationId] === sequence) {
        delete readSyncInFlightRef.current[conversationId];
      }
    });
  };

  const retryConversationReadSync = (conversationId) => {
    const conversation = partnerStateRef.current?.conversations?.find((item) => item.id === conversationId);
    if (!conversation || !['pending', 'failed'].includes(conversation.readSyncStatus)) return;
    updateLocalConversationReadSyncStatus(conversationId, 'pending');
    syncRemoteConversationRead(conversationId, conversation.lastReadAt || new Date().toISOString(), {
      label: '正在同步已读',
      detail: '正在重新保存会话已读状态。',
      successDetail: '会话已读状态已重新同步到后端。',
      errorDetail: '已读重试失败，本地已读状态已保留。',
    });
  };

  const retryFailedReadSyncs = () => {
    (partnerStateRef.current?.conversations || [])
      .filter((conversation) => conversation.readSyncStatus === 'failed')
      .forEach((conversation) => retryConversationReadSync(conversation.id));
  };

  const openConversation = (conversationId) => {
    const conversation = partnerState.conversations.find((item) => item.id === conversationId);
    const now = new Date().toISOString();
    const shouldSyncRead = hasUnreadInConversation(partnerState, conversationId);
    if (shouldSyncRead) {
      setPartnerState((state) => {
        if (!hasUnreadInConversation(state, conversationId)) return state;
        const next = markConversationReadInState(state, conversationId, now);
        partnerStateRef.current = next;
        savePartnerStateLocal(next);
        return next;
      });
      syncRemoteConversationRead(conversationId, now);
    }
    setMessageText(conversation?.draft || '');
    setRoute({ name: 'chat', conversationId });
    setModal(null);
    setSelectedUser(null);
  };

  const openTaskWorkspace = (taskId, target = 'overview') => {
    setRoute({ name: 'task', taskId, target });
    setModal(null);
  };

  const openTaskDiscussion = (task) => {
    if (!task?.conversationId) return;
    openConversation(task.conversationId);
  };

  const openConversationSettings = (conversationId) => {
    setSelectedConversationId(conversationId);
    setModal('conversationSettings');
  };

  const updateLocalConversationDraftSyncStatus = (conversationId, draftSyncStatus, draftSyncError = '') => {
    setPartnerState((state) => {
      if (!state) return state;
      const next = {
        ...state,
        conversations: state.conversations.map((conversation) => (
          conversation.id === conversationId
            ? {
              ...conversation,
              draftSyncStatus,
              draftSyncError,
              ...(draftSyncStatus === 'synced' ? { draftSyncedAt: new Date().toISOString() } : {}),
            }
            : conversation
        )),
      };
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      return next;
    });
  };

  const updateLocalConversationPreferenceSyncStatus = (conversationId, preferenceSyncStatus, preferenceSyncError = '') => {
    setPartnerState((state) => {
      if (!state) return state;
      const next = {
        ...state,
        conversations: state.conversations.map((conversation) => (
          conversation.id === conversationId
            ? {
              ...conversation,
              preferenceSyncStatus,
              preferenceSyncError,
              ...(preferenceSyncStatus === 'synced' ? { preferenceSyncedAt: new Date().toISOString() } : {}),
            }
            : conversation
        )),
      };
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      return next;
    });
  };

  const updateConversationPreference = (conversationId, changes) => {
    const isDraftOnly = Object.keys(changes).every((key) => key === 'draft');
    const isPreferenceOnly = Object.keys(changes).every((key) => CONVERSATION_PREFERENCE_FIELDS.has(key));
    setPartnerState((state) => {
      const next = {
        ...state,
        conversations: state.conversations.map((conversation) => (
          conversation.id === conversationId
            ? {
              ...conversation,
              ...changes,
              ...(isDraftOnly ? {
                draftSyncStatus: changes.draft?.trim() ? 'pending' : 'synced',
                draftSyncError: '',
                ...(changes.draft?.trim() ? {} : { draftSyncedAt: new Date().toISOString() }),
              } : {}),
              ...(isPreferenceOnly ? {
                preferenceSyncStatus: 'pending',
                preferenceSyncError: '',
              } : {}),
            }
            : conversation
        )),
      };
      partnerStateRef.current = next;
      (isDraftOnly || isPreferenceOnly ? savePartnerStateLocal : savePartnerState)(next);
      return next;
    });
    syncRemoteConversationChange(conversationId, changes, {
      debounce: isDraftOnly ? 700 : 0,
      onResult: isDraftOnly ? (result) => {
        if (result.ok || result.skipped) {
          updateLocalConversationDraftSyncStatus(conversationId, 'synced');
          return;
        }
        updateLocalConversationDraftSyncStatus(conversationId, 'failed', result.error?.message || '草稿远程同步失败');
      } : isPreferenceOnly ? (result) => {
        if (result.ok || result.skipped) {
          updateLocalConversationPreferenceSyncStatus(conversationId, 'synced');
          return;
        }
        updateLocalConversationPreferenceSyncStatus(conversationId, 'failed', result.error?.message || '会话设置远程同步失败');
      } : undefined,
    });
  };

  const retryDraftSync = (conversationId) => {
    const conversation = partnerStateRef.current?.conversations?.find((item) => item.id === conversationId);
    if (!conversation?.draft?.trim()) return;
    updateLocalConversationDraftSyncStatus(conversationId, 'pending');
    syncRemoteConversationChange(conversationId, { draft: conversation.draft }, {
      onResult: (result) => {
        if (result.ok || result.skipped) {
          updateLocalConversationDraftSyncStatus(conversationId, 'synced');
          return;
        }
        updateLocalConversationDraftSyncStatus(conversationId, 'failed', result.error?.message || '草稿远程同步失败');
      },
    });
  };

  const retryFailedDrafts = () => {
    (partnerStateRef.current?.conversations || [])
      .filter((conversation) => conversation.draft?.trim() && conversation.draftSyncStatus === 'failed')
      .forEach((conversation) => retryDraftSync(conversation.id));
  };

  const retryConversationPreferenceSync = (conversationId) => {
    const conversation = partnerStateRef.current?.conversations?.find((item) => item.id === conversationId);
    if (!conversation) return;
    updateLocalConversationPreferenceSyncStatus(conversationId, 'pending');
    syncRemoteConversationChange(conversationId, {
      pinned: Boolean(conversation.pinned),
      muted: Boolean(conversation.muted),
      archived: Boolean(conversation.archived),
    }, {
      onResult: (result) => {
        if (result.ok || result.skipped) {
          updateLocalConversationPreferenceSyncStatus(conversationId, 'synced');
          return;
        }
        updateLocalConversationPreferenceSyncStatus(conversationId, 'failed', result.error?.message || '会话设置远程同步失败');
      },
    });
  };

  const retryFailedConversationPreferences = () => {
    (partnerStateRef.current?.conversations || [])
      .filter((conversation) => conversation.preferenceSyncStatus === 'failed')
      .forEach((conversation) => retryConversationPreferenceSync(conversation.id));
  };

  const updateLocalMessageSyncStatus = (conversationId, messageId, syncStatus, syncError = '') => {
    setPartnerState((state) => {
      if (!state) return state;
      const next = {
        ...state,
        messages: state.messages.map((message) => (
          message.id === messageId && message.conversationId === conversationId
            ? {
              ...message,
              syncStatus,
              syncError,
              ...(syncStatus === 'synced' ? { remoteSyncedAt: new Date().toISOString() } : {}),
            }
            : message
        )),
      };
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      return next;
    });
  };

  const syncMessageToRemote = (conversationId, message) => {
    if (!conversationId || !message?.id || messageSyncInFlightRef.current.has(message.id)) return;
    if (isConversationCreateSyncBlocked(partnerStateRef.current, conversationId)) {
      const conversation = partnerStateRef.current?.conversations?.find((item) => item.id === conversationId);
      if (conversation?.conversationSyncStatus === 'failed') retryConversationSync(conversationId);
      return;
    }
    messageSyncInFlightRef.current.add(message.id);
    appendRemotePartnerMessage(conversationId, toRemoteMessagePayload(message)).then((result) => {
      if (result.ok) {
        updateLocalMessageSyncStatus(conversationId, message.id, 'synced');
        return;
      }
      if (result.skipped) {
        updateLocalMessageSyncStatus(conversationId, message.id, 'local');
        return;
      }
      updateLocalMessageSyncStatus(conversationId, message.id, 'failed', result.error?.message || '远程同步失败');
      console.warn('搭子消息远程同步失败，已保留本地消息。', result.error?.message || result.error);
    }).finally(() => {
      messageSyncInFlightRef.current.delete(message.id);
    });
  };

  const retryMessageSync = (messageId) => {
    const state = partnerStateRef.current;
    const message = state?.messages?.find((item) => item.id === messageId);
    if (!message || message.senderId !== CURRENT_PARTNER_USER_ID || message.syncStatus !== 'failed') return;
    updateLocalMessageSyncStatus(message.conversationId, message.id, 'pending');
    if (isConversationCreateSyncBlocked(state, message.conversationId)) {
      const conversation = state?.conversations?.find((item) => item.id === message.conversationId);
      if (conversation?.conversationSyncStatus === 'failed') retryConversationSync(message.conversationId);
      return;
    }
    syncMessageToRemote(message.conversationId, {
      ...message,
      syncStatus: 'pending',
      syncError: '',
    });
  };

  const retryFailedMessages = () => {
    const failedMessages = (partnerStateRef.current?.messages || []).filter((message) => (
      message.senderId === CURRENT_PARTNER_USER_ID
      && message.syncStatus === 'failed'
    ));
    failedMessages.forEach((message) => retryMessageSync(message.id));
  };

  useEffect(() => {
    const pendingConversations = (partnerState?.conversations || []).filter((conversation) => (
      conversation.conversationSyncStatus === 'pending'
      && !conversationSyncInFlightRef.current[conversation.id]
    ));
    if (!pendingConversations.length) return undefined;

    const timer = setTimeout(() => {
      pendingConversations.forEach((conversation) => retryConversationSync(conversation.id));
    }, 700);
    return () => clearTimeout(timer);
  }, [partnerState?.conversations]);

  useEffect(() => {
    const pendingReadConversations = (partnerState?.conversations || []).filter((conversation) => (
      conversation.readSyncStatus === 'pending'
      && !isConversationCreateSyncBlocked(partnerState, conversation.id)
      && !readSyncInFlightRef.current[conversation.id]
    ));
    if (!pendingReadConversations.length) return undefined;

    const timer = setTimeout(() => {
      pendingReadConversations.forEach((conversation) => retryConversationReadSync(conversation.id));
    }, 900);
    return () => clearTimeout(timer);
  }, [partnerState?.conversations]);

  useEffect(() => {
    const pendingTasks = (partnerState?.tasks || []).filter((task) => (
      task.taskSyncStatus === 'pending'
      && !taskSyncInFlightRef.current[task.id]
    ));
    if (!pendingTasks.length) return undefined;

    const timer = setTimeout(() => {
      pendingTasks.forEach((task) => retryTaskSync(task.id));
    }, 900);
    return () => clearTimeout(timer);
  }, [partnerState?.tasks]);

  useEffect(() => {
    const pendingMessages = getPendingOutgoingMessages(partnerState)
      .filter((message) => (
        !messageSyncInFlightRef.current.has(message.id)
        && !isConversationCreateSyncBlocked(partnerState, message.conversationId)
      ));
    if (!pendingMessages.length) return undefined;

    const timer = setTimeout(() => {
      pendingMessages.forEach((message) => syncMessageToRemote(message.conversationId, message));
    }, 600);
    return () => clearTimeout(timer);
  }, [partnerState?.messages, partnerState?.conversations]);

  useEffect(() => {
    const pendingNotifications = (partnerState?.notifications || []).filter((notification) => (
      notification.notificationSyncStatus === 'pending'
      && !notificationSyncInFlightRef.current[notification.id]
    ));
    if (!pendingNotifications.length) return undefined;

    const timer = setTimeout(() => {
      pendingNotifications.forEach((notification) => retryNotificationSync(notification.id));
    }, 1000);
    return () => clearTimeout(timer);
  }, [partnerState?.notifications]);

  const handleMessageTextChange = (value) => {
    setMessageText(value);

    // Mention detection: when @ is typed followed by non-space characters
    const cursorPos = value.length;
    const atSignIndex = value.lastIndexOf('@');
    if (atSignIndex !== -1) {
      const textAfterAt = value.slice(atSignIndex + 1);
      const hasSpaceAfterAt = /\s/.test(textAfterAt);
      if (!hasSpaceAfterAt && textAfterAt.length >= 0) {
        setMentionQuery(textAfterAt);
        setShowMentionList(true);
        setMentionCursor(atSignIndex);
      } else {
        setShowMentionList(false);
      }
    } else {
      setShowMentionList(false);
    }

    // Always update draft
    if (route.name === 'chat') {
      updateConversationPreference(route.conversationId, { draft: value });
    }
  };

  const startDirectConversation = (userId) => {
    const existing = partnerState.conversations.find((conversation) => (
      conversation.type === 'direct' &&
      conversation.memberIds.length === 2 &&
      conversation.memberIds.includes(CURRENT_PARTNER_USER_ID) &&
      conversation.memberIds.includes(userId)
    ));
    if (existing) {
      openConversation(existing.id);
      setSelectedMembers([]);
      setSelectedMemberRoles({});
      setPeopleSearchText('');
      return;
    }

    const conversationId = createLocalId('conversation');
    const now = new Date().toISOString();
    setPartnerState((state) => {
      const next = {
        ...state,
        conversations: [{
          ...defaultConversationPreferences,
          id: conversationId,
          type: 'direct',
          title: '',
          memberIds: [CURRENT_PARTNER_USER_ID, userId],
          unreadCount: 0,
          updatedAt: now,
          conversationSyncStatus: 'pending',
          conversationSyncError: '',
        }, ...state.conversations],
        messages: [...state.messages, {
          id: createLocalId('message'),
          conversationId,
          senderId: 'system',
          type: 'system',
          body: '会话已建立，可以开始协作。',
          createdAt: now,
          readBy: [CURRENT_PARTNER_USER_ID],
        }],
      };
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      syncRemoteConversationSnapshot(conversationId, state, next);
      return next;
    });
    setRoute({ name: 'chat', conversationId });
    setModal(null);
    setSelectedUser(null);
    setSelectedMembers([]);
    setSelectedMemberRoles({});
    setPeopleSearchText('');
  };

  const sendMessage = (type = 'text', body = messageText.trim(), meta) => {
    if (!body || route.name !== 'chat') return;
    const conversationId = route.conversationId;
    const now = new Date().toISOString();
    const message = {
      id: createLocalId('message'),
      conversationId,
      senderId: CURRENT_PARTNER_USER_ID,
      type,
      body,
      meta,
      createdAt: now,
      readBy: [CURRENT_PARTNER_USER_ID],
      syncStatus: 'pending',
    };
    setPartnerState((state) => {
      const next = {
        ...state,
        messages: [...state.messages, message],
        conversations: state.conversations.map((conversation) => (
          conversation.id === conversationId ? { ...conversation, updatedAt: now, draft: '' } : conversation
        )),
      };
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      return next;
    });
    syncMessageToRemote(conversationId, message);
    setMessageText('');
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (!result.canceled && result.assets?.[0]) {
        const file = result.assets[0];
        const size = file.size ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : '本地文件';
        sendMessage('document', file.name, size);
      }
    } catch (error) {
      notify('无法选择文件', '请检查文件访问权限后重试。');
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled && result.assets?.[0]) {
        sendMessage('image', '现场图片', result.assets[0].fileName || '图片附件');
      }
    } catch (error) {
      notify('无法选择图片', '请检查相册访问权限后重试。');
    }
  };

  const appendSystemMessage = (state, conversationId, body) => ({
    ...state,
    messages: [...state.messages, {
      id: createLocalId('message'),
      conversationId,
      senderId: 'system',
      type: 'system',
      body,
      createdAt: new Date().toISOString(),
      readBy: [CURRENT_PARTNER_USER_ID],
    }],
  });

  const confirmCancelTask = (taskId) => {
    const task = taskById[taskId];
    if (!task) return;
    Alert.alert(
      '确认取消协作',
      `确定要取消"${task.title}"吗？已邀请的成员将收到取消通知，此操作不可撤销。`,
      [
        { text: '再想想', style: 'cancel' },
        { text: '取消协作', style: 'destructive', onPress: () => updateTaskStatus(taskId, 'cancelled', `${currentUser.name}取消了这项协作。`) },
      ]
    );
  };

  const confirmArchiveConversation = (conversationId) => {
    const conversation = partnerState.conversations.find((item) => item.id === conversationId);
    if (!conversation) return;
    const title = getConversationTitle(conversation);
    Alert.alert(
      '归档会话',
      `归档后"${title}"将从消息首页隐藏，历史消息仍然保留。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '归档',
          onPress: () => {
            updateConversationPreference(conversationId, { archived: true });
            if (route.name === 'chat' && route.conversationId === conversationId) setRoute({ name: 'hub' });
            setModal(null);
            setSelectedConversationId(null);
          },
        },
      ]
    );
  };

  const updateTaskStatus = (taskId, status, systemMessage) => {
    const task = taskById[taskId];
    if (!task) return;
    setPartnerState((state) => {
      const next = {
        ...state,
        tasks: state.tasks.map((item) => item.id === taskId ? { ...item, status } : item),
        conversations: state.conversations.map((item) => item.id === task.conversationId ? { ...item, updatedAt: new Date().toISOString() } : item),
      };
      const final = appendSystemMessage(next, task.conversationId, systemMessage);
      savePartnerState(final);
      syncRemoteTaskSnapshot(taskId, state, final);
      return final;
    });
  };

  const respondToTask = (taskId, responseStatus) => {
    const task = taskById[taskId];
    if (!task) return;
    const now = new Date().toISOString();
    const responseLabel = responseStatus === 'accepted' ? '接受了协作邀请' : '暂时无法参与协作';
    setPartnerState((state) => {
      let updatedTask = updateParticipantResponse(task, CURRENT_PARTNER_USER_ID, responseStatus, now);
      updatedTask = addTaskActivity(updatedTask, `${currentUser.name}${responseLabel}。`, responseStatus, CURRENT_PARTNER_USER_ID, now);
      const acceptedIds = getAcceptedParticipantIds(updatedTask);
      const next = {
        ...state,
        tasks: state.tasks.map((item) => item.id === taskId ? updatedTask : item),
        conversations: state.conversations.map((conversation) => conversation.id === task.conversationId
          ? { ...conversation, memberIds: acceptedIds, updatedAt: now }
          : conversation),
      };
      const final = appendSystemMessage(next, task.conversationId, `${currentUser.name}${responseLabel}。${updatedTask.status === 'in_progress' ? '所有必需成员已接受，任务进入进行中。' : ''}`);
      savePartnerState(final);
      syncRemoteTaskSnapshot(taskId, state, final);
      return final;
    });
  };

  const recordParticipantResponse = (taskId, userId, responseStatus) => {
    const task = taskById[taskId];
    const user = usersById[userId];
    if (!task || !user || task.requesterId !== CURRENT_PARTNER_USER_ID) return;
    const now = new Date().toISOString();
    setPartnerState((state) => {
      let updatedTask = updateParticipantResponse(task, userId, responseStatus, now);
      updatedTask = addTaskActivity(updatedTask, `${user.name}${responseStatus === 'accepted' ? '接受了协作邀请' : '拒绝了协作邀请'}。`, 'participant_response', userId, now);
      const next = {
        ...state,
        tasks: state.tasks.map((item) => item.id === taskId ? updatedTask : item),
        conversations: state.conversations.map((conversation) => conversation.id === task.conversationId
          ? { ...conversation, memberIds: getAcceptedParticipantIds(updatedTask), updatedAt: now }
          : conversation),
      };
      const final = appendSystemMessage(next, task.conversationId, `${user.name}${responseStatus === 'accepted' ? '接受' : '拒绝'}了协作邀请。${updatedTask.status === 'in_progress' ? '所有必需成员已接受，任务进入进行中。' : ''}`);
      savePartnerState(final);
      syncRemoteTaskSnapshot(taskId, state, final);
      return final;
    });
  };

  const setParticipantRole = (taskId, userId, role) => {
    const task = taskById[taskId];
    const user = usersById[userId];
    if (!task || !user) return;
    const now = new Date().toISOString();
    setPartnerState((state) => {
      let updatedTask = {
        ...task,
        participants: task.participants.map((participant) => participant.userId === userId
          ? { ...participant, role, effective: role === 'required' }
          : participant),
      };
      updatedTask.status = deriveRecruitmentStatus(updatedTask);
      updatedTask = addTaskActivity(updatedTask, `${user.name}已调整为${participantRoleMeta[role].label}。`, 'role_change', userId, now);
      if (['in_progress', 'awaiting_confirmation'].includes(task.status)) {
        updatedTask.changeRequests = [{
          id: createLocalId('change'),
          type: 'task_change',
          requesterId: CURRENT_PARTNER_USER_ID,
          reason: '调整协作成员角色',
          proposedValue: `${user.name}：${participantRoleMeta[role].label}`,
          status: 'applied',
          createdAt: now,
          resolvedAt: now,
        }, ...(updatedTask.changeRequests || [])];
      }
      const next = { ...state, tasks: state.tasks.map((item) => item.id === taskId ? updatedTask : item) };
      const final = appendSystemMessage(next, task.conversationId, `${user.name}已调整为${participantRoleMeta[role].label}。`);
      savePartnerState(final);
      syncRemoteTaskSnapshot(taskId, state, final);
      return final;
    });
  };

  const waiveParticipantSlot = (taskId, userId) => {
    const task = taskById[taskId];
    const user = usersById[userId];
    if (!task || !user) return;
    setPartnerState((state) => {
      let updatedTask = {
        ...task,
        participants: task.participants.map((participant) => participant.userId === userId
          ? { ...participant, active: false, effective: false }
          : participant),
      };
      updatedTask.status = deriveRecruitmentStatus(updatedTask);
      updatedTask = addTaskActivity(updatedTask, `已放弃${user.name}对应的必需席位。`, 'slot_waived', userId);
      const next = { ...state, tasks: state.tasks.map((item) => item.id === taskId ? updatedTask : item) };
      savePartnerState(next);
      syncRemoteTaskSnapshot(taskId, state, next);
      return next;
    });
  };

  const updateSubtaskStatus = (taskId, subtaskId) => {
    const task = taskById[taskId];
    const subtask = task?.subtasks.find((item) => item.id === subtaskId);
    const participant = task?.participants.find((item) => item.userId === CURRENT_PARTNER_USER_ID && item.responseStatus === 'accepted');
    if (!task || !subtask || task.status === 'completed') return;
    if (subtask.assigneeId !== CURRENT_PARTNER_USER_ID && task.requesterId !== CURRENT_PARTNER_USER_ID) {
      notify('仅负责人可更新', `这项工作由${usersById[subtask.assigneeId]?.name || '其他成员'}负责。`);
      return;
    }
    if (!participant && task.requesterId !== CURRENT_PARTNER_USER_ID) return;
    const nextStatus = subtask.status === 'todo' || subtask.status === 'rework'
      ? 'in_progress'
      : subtask.status === 'in_progress'
        ? 'completed'
        : task.requesterId === CURRENT_PARTNER_USER_ID ? 'rework' : 'completed';
    setPartnerState((state) => {
      const next = {
        ...state,
        tasks: state.tasks.map((item) => item.id === taskId
          ? addTaskActivity({
            ...item,
            subtasks: item.subtasks.map((work) => work.id === subtaskId
              ? { ...work, status: nextStatus, updatedAt: new Date().toISOString() }
              : work),
          }, `${subtask.title}更新为"${subtaskStatusMeta[nextStatus].label}"。`, 'subtask', CURRENT_PARTNER_USER_ID)
          : item),
      };
      savePartnerState(next);
      syncRemoteTaskSnapshot(taskId, state, next);
      return next;
    });
  };

  const uploadDeliverable = async (taskId, subtaskId = null) => {
    const task = taskById[taskId];
    if (!task || task.status === 'completed') return;
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.[0]) return;
      const file = result.assets[0];
      const deliverableId = createLocalId('deliverable');
      const now = new Date().toISOString();
      setPartnerState((state) => {
        const updatedTask = addTaskActivity({
          ...task,
          deliverables: [...(task.deliverables || []), {
            id: deliverableId,
            name: file.name,
            type: file.mimeType || 'document',
            uri: file.uri,
            uploadedBy: CURRENT_PARTNER_USER_ID,
            subtaskId,
            createdAt: now,
          }],
          subtasks: task.subtasks.map((subtask) => subtask.id === subtaskId
            ? { ...subtask, deliverableIds: [...(subtask.deliverableIds || []), deliverableId], updatedAt: now }
            : subtask),
        }, `${currentUser.name}上传了成果"${file.name}"。`, 'deliverable', CURRENT_PARTNER_USER_ID, now);
        const next = { ...state, tasks: state.tasks.map((item) => item.id === taskId ? updatedTask : item) };
        const final = appendSystemMessage(next, task.conversationId, `${currentUser.name}上传了协作成果：${file.name}`);
        savePartnerState(final);
        syncRemoteTaskSnapshot(taskId, state, final);
        return final;
      });
    } catch (error) {
      notify('无法上传成果', '请检查文件访问权限后重试。');
    }
  };

  const submitForAcceptance = (taskId) => {
    const task = taskById[taskId];
    if (!canSubmitForAcceptance(task, CURRENT_PARTNER_USER_ID)) {
      notify('暂不能发起验收', '请先完成全部必需子任务，并至少上传一项成果。');
      return;
    }
    updateTaskStatus(taskId, 'awaiting_confirmation', `${currentUser.name}发起了成果验收，等待协作负责人确认。`);
  };

  const returnTaskForRework = (taskId) => {
    const task = taskById[taskId];
    if (!task) return;
    const target = [...task.subtasks].reverse().find((subtask) => subtask.required !== false && subtask.status === 'completed');
    setPartnerState((state) => {
      let updatedTask = {
        ...task,
        status: 'in_progress',
        subtasks: task.subtasks.map((subtask) => subtask.id === target?.id ? { ...subtask, status: 'rework', updatedAt: new Date().toISOString() } : subtask),
      };
      updatedTask = addTaskActivity(updatedTask, target ? `验收退回，"${target.title}"需继续完善。` : '验收已退回，请继续完善。', 'rework', CURRENT_PARTNER_USER_ID);
      const next = { ...state, tasks: state.tasks.map((item) => item.id === taskId ? updatedTask : item) };
      const final = appendSystemMessage(next, task.conversationId, `${currentUser.name}退回了任务，请继续完善。`);
      savePartnerState(final);
      syncRemoteTaskSnapshot(taskId, state, final);
      return final;
    });
  };

  const applyToPool = (taskId) => {
    const task = taskById[taskId];
    if (!task || task.requesterId === CURRENT_PARTNER_USER_ID) return;
    if (task.poolApplications?.some((item) => item.userId === CURRENT_PARTNER_USER_ID)) return;
    if (task.participants?.some((item) => item.userId === CURRENT_PARTNER_USER_ID && item.active)) {
      notify('已是协作成员', '你已加入这项协作，无需重复申请。');
      return;
    }
    const now = new Date().toISOString();
    setPartnerState((state) => {
      const next = {
        ...state,
        tasks: state.tasks.map((item) => item.id === taskId ? addTaskActivity({
          ...item,
          poolApplications: [...(item.poolApplications || []), {
            id: createLocalId('application'),
            userId: CURRENT_PARTNER_USER_ID,
            note: `我具备${item.skillTags?.[0] || '相关'}经验，可以参与协作。`,
            status: 'pending',
            createdAt: now,
            resolvedAt: null,
          }],
        }, `${currentUser.name}申请加入协作。`, 'pool_application', CURRENT_PARTNER_USER_ID, now) : item),
      };
      savePartnerState(next);
      syncRemoteTaskSnapshot(taskId, state, next);
      return next;
    });
  };

  const receivePoolApplication = (taskId) => {
    const task = taskById[taskId];
    if (!task) return;
    const existingIds = new Set([task.requesterId, ...(task.participants || []).map((item) => item.userId), ...(task.poolApplications || []).map((item) => item.userId)]);
    const applicant = sortedColleagues.find((user) => !existingIds.has(user.id));
    if (!applicant) return;
    const now = new Date().toISOString();
    setPartnerState((state) => {
      const next = {
        ...state,
        tasks: state.tasks.map((item) => item.id === taskId ? addTaskActivity({
          ...item,
          poolApplications: [...(item.poolApplications || []), {
            id: createLocalId('application'), userId: applicant.id, note: `我熟悉${item.skillTags?.[0] || '相关工作'}，可以支援。`, status: 'pending', createdAt: now, resolvedAt: null,
          }],
        }, `${applicant.name}从协助池申请加入。`, 'pool_application', applicant.id, now) : item),
      };
      savePartnerState(next);
      syncRemoteTaskSnapshot(taskId, state, next);
      return next;
    });
  };

  const resolvePoolApplication = (taskId, applicationId, status, role = 'required') => {
    const task = taskById[taskId];
    const application = task?.poolApplications.find((item) => item.id === applicationId);
    if (!task || !application) return;
    const applicant = usersById[application.userId];
    const now = new Date().toISOString();
    setPartnerState((state) => {
      let updatedTask = {
        ...task,
        poolApplications: task.poolApplications.map((item) => item.id === applicationId
          ? { ...item, status, approvedRole: status === 'approved' ? role : null, resolvedAt: now }
          : item),
      };
      if (status === 'approved') {
        updatedTask.participants = [...updatedTask.participants, createParticipant({ userId: application.userId, role, responseStatus: 'accepted', invitedAt: now, respondedAt: now })];
        updatedTask.memberIds = getAcceptedParticipantIds(updatedTask);
        updatedTask.status = deriveRecruitmentStatus(updatedTask);
      }
      updatedTask = addTaskActivity(updatedTask, `${applicant?.name || '申请人'}的申请已${status === 'approved' ? `批准为${participantRoleMeta[role].label}` : '拒绝'}。`, 'pool_review', application.userId, now);
      const next = {
        ...state,
        tasks: state.tasks.map((item) => item.id === taskId ? updatedTask : item),
        conversations: state.conversations.map((conversation) => conversation.id === task.conversationId
          ? { ...conversation, memberIds: getAcceptedParticipantIds(updatedTask), updatedAt: now }
          : conversation),
      };
      const final = appendSystemMessage(next, task.conversationId, `${applicant?.name || '申请人'}的协助池申请已${status === 'approved' ? '通过' : '拒绝'}。`);
      savePartnerState(final);
      syncRemoteTaskSnapshot(taskId, state, final);
      return final;
    });
  };

  const appendMatchingActivity = (task, text, type = 'system', userId = null) => {
    const activity = {
      id: createLocalId('activity'),
      type,
      text,
      userId,
      createdAt: new Date().toISOString(),
    };
    return {
      ...task,
      activityLog: [activity, ...(task.activityLog || [])],
      matchingActivities: [activity, ...(task.matchingActivities || [])],
    };
  };

  const expandMatchScope = (taskId) => {
    const task = taskById[taskId];
    const nextScope = matchScopeMeta[task?.matchScope || 'section']?.next;
    if (!task || !nextScope) {
      notify('已扩大到全公司', '当前任务已经在最大范围内寻找搭子。');
      return;
    }
    setPartnerState((state) => {
      const next = {
        ...state,
        tasks: state.tasks.map((item) => item.id === taskId
          ? appendMatchingActivity(
            { ...item, matchScope: nextScope },
            `匹配范围已扩大到${matchScopeMeta[nextScope].label}。`
          )
          : item),
      };
      savePartnerState(next);
      syncRemoteTaskSnapshot(taskId, state, next);
      return next;
    });
  };

  const publishToAssistancePool = (taskId) => {
    setPartnerState((state) => {
      const next = {
        ...state,
        tasks: state.tasks.map((item) => item.id === taskId
          ? appendMatchingActivity(
            { ...item, publishedToPool: true },
            '协助需求已发布到协助池，符合条件的同事可以申请参与。'
          )
          : item),
      };
      savePartnerState(next);
      syncRemoteTaskSnapshot(taskId, state, next);
      return next;
    });
  };

  const openReminderModal = (taskId) => {
    setClockTick(Date.now());
    setReminderTaskId(taskId);
    setSelectedReminderUsers([]);
    setModal('reminder');
  };

  const toggleReminderSelection = (userId) => {
    setSelectedReminderUsers((current) => {
      if (current.includes(userId)) return current.filter((id) => id !== userId);
      if (current.length >= 3) {
        notify('最多选择 3 人', '请先取消一位已选搭子，再选择其他人。');
        return current;
      }
      return [...current, userId];
    });
  };

  const sendReminderNotifications = () => {
    const task = taskById[reminderTaskId];
    if (!task || selectedReminderUsers.length === 0) {
      notify('请选择提醒对象', '最多可以选择 3 位离线搭子。');
      return;
    }
    const recipients = selectedReminderUsers.map((id) => usersById[id]).filter(Boolean);
    const records = sendPartnerOnlineReminders({ sender: currentUser, recipients, task }).map((notification) => ({
      ...notification,
      notificationSyncStatus: 'pending',
      notificationSyncError: '',
    }));
    setPartnerState((state) => {
      const next = {
        ...state,
        notifications: [...records, ...(state.notifications || [])],
        tasks: state.tasks.map((item) => item.id === task.id
          ? appendMatchingActivity(
            item,
            `已向${recipients.map((user) => user.name).join('、')}发送上线提醒。`,
            'reminder'
          )
          : item),
      };
      savePartnerState(next);
      syncRemoteTaskSnapshot(task.id, state, next);
      syncNotificationCreates(records);
      return next;
    });
    setNotificationPreviewIds(records.map((item) => item.id));
    setClockTick(Date.now());
    setSelectedReminderUsers([]);
    setModal('notificationPreview');
  };

  const openNotificationTaskPreview = (notificationId) => {
    const notification = partnerState.notifications.find((item) => item.id === notificationId);
    if (!notification) return;
    const openedAt = notification.openedAt || new Date().toISOString();
    const status = notification.status === 'came_online' ? 'came_online' : 'opened';
    setPartnerState((state) => {
      const next = {
        ...state,
        notifications: state.notifications.map((item) => item.id === notificationId ? {
          ...markPartnerNotificationOpened(item, new Date(openedAt)),
          notificationSyncStatus: 'pending',
          notificationSyncError: '',
        } : item),
      };
      savePartnerState(next);
      return next;
    });
    syncNotificationStatus(notificationId, { status, openedAt });
    setOpenedNotificationId(notificationId);
    setModal('recipientTaskPreview');
  };

  const markReminderRecipientOnline = (notificationId) => {
    const notification = partnerState.notifications.find((item) => item.id === notificationId);
    if (!notification) return;
    const user = usersById[notification.recipientId];
    const now = new Date().toISOString();
    setPartnerState((state) => {
      const next = {
        ...state,
        notifications: state.notifications.map((item) => item.id === notificationId ? {
          ...markPartnerNotificationOnline(item, new Date(now)),
          notificationSyncStatus: 'pending',
          notificationSyncError: '',
        } : item),
        users: state.users.map((item) => item.id === notification.recipientId
          ? { ...item, presence: 'online', cameOnlineAt: now }
          : item),
        tasks: state.tasks.map((item) => item.id === notification.taskId
          ? appendMatchingActivity(
            { ...item, candidateIds: [...new Set([...(item.candidateIds || []), notification.recipientId])] },
            `${user.name}收到提醒后已上线，可以正式邀请加入协作。`,
            'online',
            user.id
          )
          : item),
      };
      savePartnerState(next);
      syncRemoteTaskSnapshot(notification.taskId, state, next);
      syncNotificationStatus(notificationId, {
        status: 'came_online',
        openedAt: notification.openedAt || now,
        cameOnlineAt: now,
      });
      syncRemoteMemberPresence(notification.recipientId, {
        presence: 'online',
        cameOnlineAt: now,
        presenceUpdatedAt: now,
      });
      return next;
    });
  };

  const inviteCandidate = (taskId, userId) => {
    const task = taskById[taskId];
    const user = usersById[userId];
    if (!task || !user || task.participants?.some((participant) => participant.userId === userId && participant.active)) return;
    setPartnerState((state) => {
      const now = new Date().toISOString();
      const next = {
        ...state,
        tasks: state.tasks.map((item) => item.id === taskId
          ? appendMatchingActivity((() => {
            const withParticipant = {
              ...item,
              participants: [...(item.participants || []), createParticipant({ userId, role: 'required', responseStatus: 'pending', invitedAt: now })],
            };
            return { ...withParticipant, status: deriveRecruitmentStatus(withParticipant) };
          })(), `已正式邀请${user.name}作为必需成员，等待对方响应。`, 'invite', userId)
          : item),
        conversations: state.conversations.map((item) => item.id === task.conversationId
          ? { ...item, updatedAt: now }
          : item),
      };
      const final = appendSystemMessage(next, task.conversationId, `${currentUser.name}邀请${user.name}加入协作，等待响应。`);
      savePartnerState(final);
      syncRemoteTaskSnapshot(taskId, state, final);
      return final;
    });
    setModal(null);
  };

  const createGroup = () => {
    Keyboard.dismiss();
    setFocusedFormField(null);
    if (!groupName.trim() || selectedMembers.length < 2) {
      notify('信息不完整', '请填写群聊名称，并至少选择两位同事。');
      return;
    }
    const id = createLocalId('conversation');
    const now = new Date().toISOString();
    setPartnerState((state) => {
      const next = {
        ...state,
        conversations: [{
          ...defaultConversationPreferences,
          id,
          type: 'group',
          title: groupName.trim(),
          memberIds: [CURRENT_PARTNER_USER_ID, ...selectedMembers],
          unreadCount: 0,
          updatedAt: now,
          conversationSyncStatus: 'pending',
          conversationSyncError: '',
        }, ...state.conversations],
        messages: [...state.messages, {
          id: createLocalId('message'),
          conversationId: id,
          senderId: 'system',
          type: 'system',
          body: `${currentUser.name}创建了群聊。`,
          createdAt: now,
          readBy: [CURRENT_PARTNER_USER_ID],
        }],
      };
      partnerStateRef.current = next;
      savePartnerStateLocal(next);
      syncRemoteConversationSnapshot(id, state, next);
      return next;
    });
    setGroupName('');
    setSelectedMembers([]);
    setSelectedMemberRoles({});
    setPeopleSearchText('');
    setModal(null);
    setRoute({ name: 'chat', conversationId: id });
  };

  const createAssistance = () => {
    Keyboard.dismiss();
    setFocusedFormField(null);
    if (!assistForm.title.trim() || !assistForm.description.trim()) {
      notify('信息不完整', '请填写协助目标和工作说明。找不到搭子时，可以先创建待匹配协作。');
      return;
    }
    const parsedDeadline = parseTaskDeadline(assistForm.deadline);
    if (assistForm.deadlineReminderOffsets.length > 0 && !parsedDeadline) {
      notify('请选择截止时间', '开启提醒时，需要先通过时间选择器确认截止时间。');
      return;
    }
    const taskId = createLocalId('task');
    const conversationId = createLocalId('conversation');
    const now = new Date().toISOString();
    const isDocumentCollaboration = assistForm.collaborationKind === 'document';
    const documentType = getDocumentCollaborationType(assistForm.documentType);
    const documentTitle = (assistForm.documentTitle || pendingLinkedDocuments[0]?.title || assistForm.title).trim();
    const skillTags = assistForm.skills.split(/[、,，\s]+/).map((item) => item.trim()).filter(Boolean).slice(0, 4);
    const participants = [
      createParticipant({ userId: CURRENT_PARTNER_USER_ID, role: 'requester', responseStatus: 'accepted', invitedAt: now, respondedAt: now }),
      ...selectedMembers.map((userId) => createParticipant({
        userId,
        role: selectedMemberRoles[userId] || 'required',
        responseStatus: 'pending',
        invitedAt: now,
      })),
    ];
    const roleAssignees = {
      owner: CURRENT_PARTNER_USER_ID,
      technical: selectedMembers[0] || null,
      safety: selectedMembers[1] || null,
      archive: CURRENT_PARTNER_USER_ID,
    };
    const documentRoles = DOCUMENT_ROLE_BLUEPRINT.map((role) => {
      const assigneeId = roleAssignees[role.key] || null;
      const user = assigneeId ? usersById[assigneeId] : null;
      return {
        ...role,
        assigneeId,
        section: user ? `${user.profession} / ${user.section}` : role.scope,
        status: assigneeId ? 'assigned' : 'waiting',
      };
    });
    const documentSections = [
      { key: 'basis', title: '依据与适用范围', roleKey: 'owner', status: 'drafting' },
      { key: 'technical', title: '技术参数与现场条件', roleKey: 'technical', status: selectedMembers[0] ? 'assigned' : 'waiting' },
      { key: 'risk', title: '风险控制与会签意见', roleKey: 'safety', status: selectedMembers[1] ? 'assigned' : 'waiting' },
      { key: 'archive', title: '版本确认与归档发布', roleKey: 'archive', status: 'queued' },
    ];
    const defaultSubtasks = isDocumentCollaboration
      ? [
        { id: createLocalId('subtask'), title: `搭建《${documentTitle}》目录与依据清单`, assigneeId: CURRENT_PARTNER_USER_ID, required: true, deadline: assistForm.deadline.trim() || '待协商', deadlineAt: parsedDeadline?.toISOString() || null, status: 'todo', deliverableIds: [], documentRoleKey: 'owner', createdAt: now, updatedAt: now },
        { id: createLocalId('subtask'), title: '完成技术参数与现场条件复核', assigneeId: selectedMembers[0] || CURRENT_PARTNER_USER_ID, required: true, deadline: assistForm.deadline.trim() || '待协商', deadlineAt: parsedDeadline?.toISOString() || null, status: 'todo', deliverableIds: [], documentRoleKey: 'technical', createdAt: now, updatedAt: now },
        { id: createLocalId('subtask'), title: '补充风险控制措施与会签意见', assigneeId: selectedMembers[1] || CURRENT_PARTNER_USER_ID, required: true, deadline: assistForm.deadline.trim() || '待协商', deadlineAt: parsedDeadline?.toISOString() || null, status: 'todo', deliverableIds: [], documentRoleKey: 'safety', createdAt: now, updatedAt: now },
        { id: createLocalId('subtask'), title: '确认终稿版本并提交归档', assigneeId: CURRENT_PARTNER_USER_ID, required: true, deadline: assistForm.deadline.trim() || '待协商', deadlineAt: parsedDeadline?.toISOString() || null, status: 'todo', deliverableIds: [], documentRoleKey: 'archive', createdAt: now, updatedAt: now },
      ]
      : [
        { id: createLocalId('subtask'), title: '明确分工与完成标准', assigneeId: CURRENT_PARTNER_USER_ID, required: true, deadline: assistForm.deadline.trim() || '待协商', deadlineAt: parsedDeadline?.toISOString() || null, status: 'todo', deliverableIds: [], createdAt: now, updatedAt: now },
        { id: createLocalId('subtask'), title: '提交协作成果', assigneeId: CURRENT_PARTNER_USER_ID, required: true, deadline: assistForm.deadline.trim() || '待协商', deadlineAt: parsedDeadline?.toISOString() || null, status: 'todo', deliverableIds: [], createdAt: now, updatedAt: now },
      ];
    const baseTask = {
      id: taskId,
      title: isDocumentCollaboration ? `${documentType.label}：${documentTitle}` : assistForm.title.trim(),
      description: isDocumentCollaboration
        ? `${assistForm.description.trim()}\n\n文档共创：${documentType.description}`
        : assistForm.description.trim(),
      requesterId: CURRENT_PARTNER_USER_ID,
      memberIds: [CURRENT_PARTNER_USER_ID],
      participants,
      status: 'pending',
      priority: assistForm.priority,
      deadline: assistForm.deadline.trim() || '待协商',
      deadlineAt: parsedDeadline?.toISOString() || null,
      deadlineReminderOffsets: [...assistForm.deadlineReminderOffsets].sort((a, b) => b - a),
      skillTags: skillTags.length ? skillTags : ['相关专业'],
      matchScope: selectedMembers.length === 0 ? assistForm.matchScope : null,
      candidateIds: [],
      publishedToPool: false,
      activityLog: selectedMembers.length === 0 ? [{
        id: createLocalId('activity'),
        type: 'created',
        text: `暂未邀请具体成员，正在${matchScopeMeta[assistForm.matchScope].label}寻找搭子。`,
        createdAt: now,
      }] : selectedMembers.map((userId) => ({
        id: createLocalId('activity'),
        type: 'invite',
        text: `已邀请${usersById[userId]?.name || '同事'}作为${selectedMemberRoles[userId] === 'optional' ? '候选成员' : '必需成员'}。`,
        userId,
        createdAt: now,
      })),
      linkedDocuments: pendingLinkedDocuments,
      documentCollaboration: isDocumentCollaboration ? {
        enabled: true,
        typeId: documentType.id,
        typeLabel: documentType.label,
        documentTitle,
        sourceDocument: pendingLinkedDocuments[0] || null,
        versionLabel: '草稿 v0.1',
        currentStage: selectedMembers.length ? '分工会签中' : '招募跨科室搭子',
        nextCheckpoint: selectedMembers.length ? '等待专业复核与风险会签意见' : '先补齐专业复核、风险会签角色',
        roles: documentRoles,
        sections: documentSections,
      } : null,
      conversationId,
      subtasks: defaultSubtasks,
      deliverables: [],
      poolApplications: [],
      changeRequests: [],
      overdueReminderSentAt: null,
      createdAt: now,
    };
    const task = {
      ...baseTask,
      status: deriveRecruitmentStatus(baseTask),
      matchingActivities: baseTask.activityLog,
    };
    const isMatching = task.status === 'matching';
    setPartnerState((state) => {
      const next = {
        ...state,
        tasks: [task, ...state.tasks],
        conversations: [{
          ...defaultConversationPreferences,
          id: conversationId,
          type: 'assistance',
          title: task.title,
          memberIds: [CURRENT_PARTNER_USER_ID],
          taskId,
          unreadCount: 0,
          updatedAt: now,
        }, ...state.conversations],
        messages: [...state.messages, {
          id: createLocalId('message'),
          conversationId,
          senderId: 'system',
          type: 'task',
          body: isMatching ? `待匹配协作已创建：${task.title}` : `工作协助已发起：${task.title}`,
          meta: `${priorityMeta[task.priority].label} · ${task.deadline}`,
          createdAt: now,
          readBy: [CURRENT_PARTNER_USER_ID],
        }],
      };
      savePartnerState(next);
      syncRemoteTaskSnapshot(taskId, state, next);
      return next;
    });
    setAssistForm({
      collaborationKind: 'general',
      documentType: 'regulation',
      documentTitle: '',
      title: '',
      description: '',
      deadline: '明天 18:00',
      priority: 'medium',
      skills: '规程编制',
      matchScope: 'section',
      deadlineReminderOffsets: DEFAULT_DEADLINE_REMINDER_OFFSETS,
    });
    setSelectedMembers([]);
    setSelectedMemberRoles({});
    setPendingLinkedDocuments([]);
    setPeopleSearchText('');
    setModal(null);
    setRoute({ name: 'chat', conversationId });
  };

  const openMemberModal = (type, preferredUserId) => {
    const purpose = type === 'group' ? 'chat' : type;
    const preferredUser = preferredUserId ? usersById[preferredUserId] : null;
    setPeoplePickerPurpose(purpose);
    setPeoplePath({
      level: 'section',
      profession: preferredUser?.profession || userDepartment,
      section: preferredUser?.section || userSection,
    });
    setPeopleSearchText('');
    setSelectedMembers(preferredUserId ? [preferredUserId] : []);
    setSelectedMemberRoles(preferredUserId ? { [preferredUserId]: 'required' } : {});
    setModal('peoplePicker');
    setSelectedUser(null);
  };

  const closePeopleFlow = () => {
    Keyboard.dismiss();
    setFocusedFormField(null);
    setModal(null);
    setSelectedMembers([]);
    setSelectedMemberRoles({});
    setPeopleSearchText('');
    setGroupName('');
    setPendingLinkedDocuments([]);
  };

  const togglePersonSelection = (userId) => {
    setSelectedMembers((current) => {
      if (peoplePickerPurpose === 'replacement') return current.includes(userId) ? [] : [userId];
      const removing = current.includes(userId);
      setSelectedMemberRoles((roles) => {
        if (!removing) return { ...roles, [userId]: roles[userId] || 'required' };
        const next = { ...roles };
        delete next[userId];
        return next;
      });
      return removing ? current.filter((id) => id !== userId) : [...current, userId];
    });
  };

  const toggleSelectedMemberRole = (userId) => {
    if (peoplePickerPurpose === 'chat') return;
    setSelectedMemberRoles((current) => ({
      ...current,
      [userId]: current[userId] === 'optional' ? 'required' : 'optional',
    }));
  };

  const continueFromPeoplePicker = () => {
    if (peoplePickerPurpose === 'chat') {
      if (selectedMembers.length === 0) return;
      if (selectedMembers.length === 1) {
        startDirectConversation(selectedMembers[0]);
        return;
      }
      setModal('groupDetails');
      return;
    }
    if (peoplePickerPurpose === 'replacement') {
      const userId = selectedMembers[0];
      const task = taskById[taskAction?.taskId];
      const replacement = usersById[userId];
      if (!task || !replacement) return;
      const now = new Date().toISOString();
      setPartnerState((state) => {
        let updatedTask = {
          ...task,
          participants: [
            ...task.participants.map((participant) => participant.userId === taskAction.replacedUserId
              ? { ...participant, active: false, effective: false, replacedByUserId: userId }
              : participant),
            createParticipant({ userId, role: 'required', responseStatus: 'pending', invitedAt: now, replacementForUserId: taskAction.replacedUserId }),
          ],
        };
        updatedTask.status = deriveRecruitmentStatus(updatedTask);
        updatedTask = addTaskActivity(updatedTask, `${replacement.name}已被邀请替补必需席位。`, 'replacement', userId, now);
        const next = { ...state, tasks: state.tasks.map((item) => item.id === task.id ? updatedTask : item) };
        const final = appendSystemMessage(next, task.conversationId, `${replacement.name}已被邀请替补必需席位，等待响应。`);
        savePartnerState(final);
        syncRemoteTaskSnapshot(task.id, state, final);
        return final;
      });
      setSelectedMembers([]);
      setSelectedMemberRoles({});
      setTaskAction(null);
      setModal(null);
      return;
    }
    setModal('assistance');
  };

  const openReplacementPicker = (taskId, replacedUserId) => {
    setTaskAction({ type: 'replacement', taskId, replacedUserId });
    setPeoplePickerPurpose('replacement');
    setPeoplePath({ level: 'company', profession: null, section: null });
    setPeopleSearchText('');
    setSelectedMembers([]);
    setSelectedMemberRoles({});
    setModal('peoplePicker');
  };

  const openTaskAction = (type, task, extra = {}) => {
    setTaskAction({
      type,
      taskId: task.id,
      title: '',
      deadline: task.deadline || '',
      assigneeId: CURRENT_PARTNER_USER_ID,
      required: true,
      reason: '',
      ...extra,
    });
    setModal('taskAction');
  };

  const submitTaskAction = () => {
    const task = taskById[taskAction?.taskId];
    if (!task || !taskAction) return;
    const now = new Date().toISOString();
    if (taskAction.type === 'subtask') {
      if (!taskAction.title.trim()) {
        notify('请填写子任务', '子任务需要明确的工作内容。');
        return;
      }
      const subtask = {
        id: createLocalId('subtask'),
        title: taskAction.title.trim(),
        assigneeId: taskAction.assigneeId,
        required: taskAction.required,
        deadline: taskAction.deadline.trim() || task.deadline,
        deadlineAt: parseTaskDeadline(taskAction.deadline)?.toISOString() || task.deadlineAt,
        status: 'todo',
        deliverableIds: [],
        createdAt: now,
        updatedAt: now,
      };
      setPartnerState((state) => {
        let updatedTask = { ...task, subtasks: [...task.subtasks, subtask] };
        if (['in_progress', 'awaiting_confirmation'].includes(task.status)) {
          updatedTask.changeRequests = [{
            id: createLocalId('change'), type: 'task_change', requesterId: CURRENT_PARTNER_USER_ID, reason: '新增执行分工', proposedValue: `${subtask.title} · ${usersById[subtask.assigneeId]?.name || '待定'}`, status: 'applied', createdAt: now, resolvedAt: now,
          }, ...(task.changeRequests || [])];
        }
        updatedTask = addTaskActivity(updatedTask, `新增子任务"${subtask.title}"，负责人：${usersById[subtask.assigneeId]?.name || '待定'}。`, 'subtask_created', subtask.assigneeId, now);
        const next = { ...state, tasks: state.tasks.map((item) => item.id === task.id ? updatedTask : item) };
        const final = appendSystemMessage(next, task.conversationId, `分工已更新：${subtask.title}，负责人${usersById[subtask.assigneeId]?.name || '待定'}。`);
        savePartnerState(final);
        syncRemoteTaskSnapshot(task.id, state, final);
        return final;
      });
    } else if (taskAction.type === 'extension') {
      if (!taskAction.reason.trim() || !parseTaskDeadline(taskAction.deadline)) {
        notify('延期信息不完整', '请填写可识别的新截止时间和延期原因。');
        return;
      }
      setPartnerState((state) => {
        const next = {
          ...state,
          tasks: state.tasks.map((item) => item.id === task.id
            ? addTaskActivity({
              ...item,
              changeRequests: [{
                id: createLocalId('change'), type: 'deadline_extension', requesterId: CURRENT_PARTNER_USER_ID, reason: taskAction.reason.trim(), proposedValue: taskAction.deadline.trim(), status: 'pending', createdAt: now, resolvedAt: null,
              }, ...(item.changeRequests || [])],
            }, `${currentUser.name}提交了延期申请。`, 'extension', CURRENT_PARTNER_USER_ID, now)
            : item),
        };
        savePartnerState(next);
        syncRemoteTaskSnapshot(task.id, state, next);
        return next;
      });
    }
    setTaskAction(null);
    setModal(null);
  };

  const resolveChangeRequest = (taskId, changeId, status) => {
    const task = taskById[taskId];
    const change = task?.changeRequests.find((item) => item.id === changeId);
    if (!task || !change) return;
    const now = new Date().toISOString();
    setPartnerState((state) => {
      let updatedTask = {
        ...task,
        changeRequests: task.changeRequests.map((item) => item.id === changeId ? { ...item, status, resolvedAt: now } : item),
      };
      if (status === 'approved' && change.type === 'deadline_extension') {
        updatedTask = {
          ...updatedTask,
          deadline: change.proposedValue,
          deadlineAt: parseTaskDeadline(change.proposedValue)?.toISOString() || task.deadlineAt,
          overdueReminderSentAt: null,
        };
      }
      updatedTask = addTaskActivity(updatedTask, `延期申请已${status === 'approved' ? '批准' : '拒绝'}。`, 'change_review', change.requesterId, now);
      const next = { ...state, tasks: state.tasks.map((item) => item.id === taskId ? updatedTask : item) };
      const final = appendSystemMessage(next, task.conversationId, `延期申请已${status === 'approved' ? `批准，新截止时间为${change.proposedValue}` : '拒绝'}。`);
      savePartnerState(final);
      syncRemoteTaskSnapshot(taskId, state, final);
      return final;
    });
  };

  const dismissFormKeyboard = () => {
    Keyboard.dismiss();
    setFocusedFormField(null);
  };

  const getFormFieldOrder = () => (
    modal === 'groupDetails'
      ? ['groupName']
      : ['title', 'description', 'skills']
  );

  const handleFormFieldFocus = (field) => {
    setFocusedFormField(field);
    if (Platform.OS === 'web') return;
    const fieldY = formFieldLayouts.current[field];
    if (typeof fieldY === 'number') {
      setTimeout(() => {
        formScrollRef.current?.scrollTo?.({ y: Math.max(0, fieldY - 72), animated: true });
      }, 80);
    }
  };

  const focusFormField = (field) => {
    const input = formInputRefs.current[field];
    if (!input) return;
    input.focus?.();
    handleFormFieldFocus(field);
  };

  const moveFormFocus = (direction) => {
    const order = getFormFieldOrder();
    const currentIndex = order.indexOf(focusedFormField);
    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= order.length) {
      if (direction > 0) dismissFormKeyboard();
      return;
    }
    focusFormField(order[nextIndex]);
  };

  const registerFormFieldLayout = (field, event) => {
    formFieldLayouts.current[field] = event.nativeEvent.layout.y;
  };

  const toggleDeadlineReminderOffset = (offset) => {
    setAssistForm((current) => ({
      ...current,
      deadlineReminderOffsets: current.deadlineReminderOffsets.includes(offset)
        ? current.deadlineReminderOffsets.filter((item) => item !== offset)
        : [...current.deadlineReminderOffsets, offset],
    }));
  };

  const toggleDeadlineReminders = () => {
    setAssistForm((current) => ({
      ...current,
      deadlineReminderOffsets: current.deadlineReminderOffsets.length
        ? []
        : [...DEFAULT_DEADLINE_REMINDER_OFFSETS],
    }));
  };

  const applyTemplate = (template) => {
    const isDocumentTemplate = template.id === 'template-regulation-review';
    setAssistForm({
      collaborationKind: isDocumentTemplate ? 'document' : 'general',
      documentType: isDocumentTemplate ? 'regulation' : 'regulation',
      documentTitle: isDocumentTemplate ? '规程会审稿' : '',
      title: template.title,
      description: template.description,
      deadline: '明天 18:00',
      priority: template.priority,
      skills: template.skills,
      matchScope: template.matchScope,
      deadlineReminderOffsets: DEFAULT_DEADLINE_REMINDER_OFFSETS,
    });
    setModal('assistance');
  };

  // ---------------------------------------------------------------------------
  // Return
  // ---------------------------------------------------------------------------

  return {
    // State
    partnerState,
    partnerSyncStatus,
    manualRefreshing,
    route,
    hubMode,
    messageFilter,
    collaborationSection,
    taskFilter,
    showAllActions,
    searchText,
    messageText,
    selectedUser,
    selectedConversationId,
    modal,
    selectedMembers,
    selectedMemberRoles,
    peoplePickerPurpose,
    peopleSearchText,
    peoplePath,
    selectedReminderUsers,
    notificationPreviewIds,
    reminderTaskId,
    openedNotificationId,
    clockTick,
    groupName,
    taskAction,
    pendingLinkedDocuments,
    focusedFormField,
    assistForm,
    taskViewMode,
    mentionQuery,
    showMentionList,
    mentionCursor,

    // Setters (only those needed by views)
    setRoute,
    setHubMode,
    setMessageFilter,
    setCollaborationSection,
    setTaskFilter,
    setShowAllActions,
    setSearchText,
    setMessageText,
    setSelectedUser,
    setSelectedConversationId,
    setModal,
    setSelectedMembers,
    setSelectedMemberRoles,
    setPeoplePickerPurpose,
    setPeopleSearchText,
    setPeoplePath,
    setSelectedReminderUsers,
    setNotificationPreviewIds,
    setReminderTaskId,
    setOpenedNotificationId,
    setGroupName,
    setTaskAction,
    setPendingLinkedDocuments,
    setFocusedFormField,
    setAssistForm,
    setTaskViewMode,
    setMentionQuery,
    setShowMentionList,
    setMentionCursor,

    // Refs
    hubScrollRef,
    taskPageScrollRef,
    formScrollRef,
    messageScrollRef,
    formInputRefs,
    formFieldLayouts,

    // Computed
    currentUser,
    usersById,
    messagesByConversation,
    outgoingMessageSyncStats,
    draftSyncStats,
    preferenceSyncStats,
    conversationSyncStats,
    readSyncStats,
    taskSyncStats,
    notificationSyncStats,
    taskById,
    sortedColleagues,
    offlineColleagues,
    peopleOrganization,
    currentPeopleProfession,
    currentPeopleSection,
    peopleSearchResults,
    userProfessionNode,
    peopleQuickStats,
    accessibleConversations,
    visibleConversations,
    recentContacts,
    filteredConversations,
    userTasks,
    activeTasks,
    actionInbox,
    actionTaskIds,
    filteredTasks,
    poolTasks,
    myApplicationTasks,
    searchResults,

    // Actions
    updateState,
    updateSelfPresence,
    retryPartnerSync,
    refreshPartnerNow,
    switchHubMode,
    openConversation,
    openTaskWorkspace,
    openTaskDiscussion,
    openConversationSettings,
    updateConversationPreference,
    retryFailedDrafts,
    retryFailedConversationPreferences,
    retryFailedConversationSyncs,
    retryFailedReadSyncs,
    retryFailedTaskSyncs,
    retryFailedNotificationSyncs,
    handleMessageTextChange,
    startDirectConversation,
    sendMessage,
    retryMessageSync,
    retryFailedMessages,
    pickDocument,
    pickImage,
    confirmCancelTask,
    confirmArchiveConversation,
    updateTaskStatus,
    respondToTask,
    recordParticipantResponse,
    setParticipantRole,
    waiveParticipantSlot,
    updateSubtaskStatus,
    uploadDeliverable,
    submitForAcceptance,
    returnTaskForRework,
    applyToPool,
    receivePoolApplication,
    resolvePoolApplication,
    expandMatchScope,
    publishToAssistancePool,
    openReminderModal,
    toggleReminderSelection,
    sendReminderNotifications,
    openNotificationTaskPreview,
    markReminderRecipientOnline,
    inviteCandidate,
    createGroup,
    createAssistance,
    openMemberModal,
    closePeopleFlow,
    togglePersonSelection,
    toggleSelectedMemberRole,
    continueFromPeoplePicker,
    openReplacementPicker,
    openTaskAction,
    submitTaskAction,
    resolveChangeRequest,
    dismissFormKeyboard,
    getFormFieldOrder,
    handleFormFieldFocus,
    focusFormField,
    moveFormFocus,
    registerFormFieldLayout,
    toggleDeadlineReminderOffset,
    toggleDeadlineReminders,
    applyTemplate,

    // Utilities
    getConversationTitle,
    getConversationAvatarUser,
    formatTime,
    getTaskNextAction,
    getToneStyle,
    getMatchReason,
    getProfessionIcon,

    // Meta
    presenceMeta,
    taskStatusMeta,
    priorityMeta,
    matchScopeMeta,
    notificationStateMeta,
    actionInboxMeta,
    participantResponseMeta,
    participantRoleMeta,
    subtaskStatusMeta,
    CURRENT_PARTNER_USER_ID,
    DEFAULT_DEADLINE_REMINDER_OFFSETS,
    formatCooldown,
    formatDeadlineDate,
    formatDeadlineReminderOffset,
    getReminderCooldown,
    isTaskOverdue,
    canSubmitForAcceptance,
    getRequiredSubtaskProgress,
    parseTaskDeadline,
    COLLABORATION_TEMPLATES,
    notify,
  };
}
