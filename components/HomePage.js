import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, borderRadius, shadows, spacing, typography } from '../constants/theme';
import usePartnerHub from '../hooks/usePartnerHub';
import {
  DOCUMENT_COLLABORATION_TYPES,
  DOCUMENT_ROLE_BLUEPRINT,
  getDocumentCollaborationType,
} from '../data/documentCollaboration';
import { SkeletonHub, SkeletonChat, SkeletonTaskWorkspace } from './partner/shared/SkeletonPartner';
import ActionInbox from './partner/ActionInbox';
import KanbanView from './partner/KanbanView';
import ChatView from './partner/ChatView';
import FilterChips from './partner/shared/FilterChips';
import { Avatar, StatusBadge } from './partner/shared/Avatar';
import ProfileSheet from './partner/shared/ProfileSheet';

const DATE_PICKER_DAY_COUNT = 45;
const HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => hour);
const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, minute) => minute);
const REMINDER_DAY_OPTIONS = Array.from({ length: 8 }, (_, day) => day);
const REMINDER_HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => hour);
const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const applicationStatusMeta = {
  pending: { label: '待审批' },
  approved: { label: '已通过' },
  rejected: { label: '未通过' },
};

const padTime = (value) => String(value).padStart(2, '0');

const getLocalDateKey = (date) => (
  `${date.getFullYear()}-${padTime(date.getMonth() + 1)}-${padTime(date.getDate())}`
);

const buildDateFromKey = (dateKey, hour = 0, minute = 0) => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0);
};

const formatDeadlineInput = (date) => `${getLocalDateKey(date)} ${padTime(date.getHours())}:${padTime(date.getMinutes())}`;

const formatWheelDateLabel = (date, now = new Date()) => {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  const dayDelta = Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  if (dayDelta === 0) return '今天';
  if (dayDelta === 1) return '明天';
  if (dayDelta === 2) return '后天';
  return `${date.getMonth() + 1}月${date.getDate()}日`;
};

const buildDeadlineDateOptions = (now = new Date()) => {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return Array.from({ length: DATE_PICKER_DAY_COUNT }, (_, index) => {
    const value = new Date(start);
    value.setDate(start.getDate() + index);
    return {
      key: getLocalDateKey(value),
      label: formatWheelDateLabel(value, now),
      meta: WEEKDAY_LABELS[value.getDay()],
    };
  });
};

const getInitialDeadlineDate = (value, parseDeadline) => {
  const parsed = parseDeadline?.(value);
  if (parsed && !Number.isNaN(parsed.getTime())) return parsed;
  const fallback = new Date();
  fallback.setDate(fallback.getDate() + 1);
  fallback.setHours(18, 0, 0, 0);
  return fallback;
};

const splitReminderOffset = (offsetMinutes) => {
  const safeOffset = Math.max(0, Number(offsetMinutes) || 0);
  const days = Math.floor(safeOffset / (24 * 60));
  const hours = Math.floor((safeOffset % (24 * 60)) / 60);
  const minutes = safeOffset % 60;
  return { days, hours, minutes };
};

const buildReminderOffset = ({ days = 0, hours = 0, minutes = 0 }) => (
  (Number(days) || 0) * 24 * 60 + (Number(hours) || 0) * 60 + (Number(minutes) || 0)
);

const HomePage = ({
  userDepartment = '生产技术',
  userSection = '采煤管理室',
  onImmersiveChange,
  launchIntent,
  onLaunchIntentConsumed,
}) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWide = width >= 760;
  // ---------------------------------------------------------------------------
  // State & Logic — delegated to usePartnerHub hook
  // ---------------------------------------------------------------------------
  const hook = usePartnerHub({
    userDepartment,
    userSection,
    onImmersiveChange,
    launchIntent,
    onLaunchIntentConsumed,
  });

  // Destructure all state, computed values, and actions from hook
  // Names match original local variables so render functions work unchanged
  const {
    // State
    partnerState, partnerSyncStatus, manualRefreshing, route, hubMode, messageFilter, collaborationSection, taskFilter,
    showAllActions, searchText, messageText, selectedUser, selectedConversationId,
    modal, selectedMembers, selectedMemberRoles, peoplePickerPurpose, peopleSearchText,
    peoplePath, selectedReminderUsers, notificationPreviewIds, reminderTaskId,
    openedNotificationId, clockTick, groupName, taskAction, pendingLinkedDocuments,
    focusedFormField, assistForm, taskViewMode, mentionQuery, showMentionList, mentionCursor,
    // Setters
    setRoute, setHubMode, setMessageFilter, setCollaborationSection, setTaskFilter,
    setShowAllActions, setSearchText, setMessageText, setSelectedUser,
    setSelectedConversationId, setModal, setSelectedMembers, setSelectedMemberRoles,
    setPeoplePickerPurpose, setPeopleSearchText, setPeoplePath,
    setSelectedReminderUsers, setNotificationPreviewIds, setReminderTaskId,
    setOpenedNotificationId, setGroupName, setTaskAction, setPendingLinkedDocuments,
    setFocusedFormField, setAssistForm, setTaskViewMode,
    setMentionQuery, setShowMentionList, setMentionCursor,
    // Refs
    hubScrollRef, taskPageScrollRef, formScrollRef, messageScrollRef,
    formInputRefs, formFieldLayouts,
    // Computed
    currentUser, usersById, messagesByConversation, taskById,
    outgoingMessageSyncStats,
    draftSyncStats,
    preferenceSyncStats,
    conversationSyncStats,
    readSyncStats,
    taskSyncStats,
    notificationSyncStats,
    sortedColleagues, offlineColleagues, peopleOrganization,
    currentPeopleProfession, currentPeopleSection, peopleSearchResults,
    userProfessionNode, peopleQuickStats,
    accessibleConversations, visibleConversations, recentContacts, filteredConversations,
    userTasks, activeTasks, actionInbox, actionTaskIds, filteredTasks,
    poolTasks, myApplicationTasks, searchResults,
    // Actions
    retryPartnerSync, refreshPartnerNow, switchHubMode, openConversation, openTaskWorkspace, openTaskDiscussion,
    openConversationSettings, updateConversationPreference, retryFailedDrafts, retryFailedConversationPreferences, retryFailedConversationSyncs, retryFailedReadSyncs, retryFailedTaskSyncs, retryFailedNotificationSyncs, handleMessageTextChange,
    startDirectConversation, sendMessage, retryMessageSync, retryFailedMessages, pickDocument, pickImage, updateSelfPresence,
    confirmCancelTask, confirmArchiveConversation, updateTaskStatus,
    respondToTask, recordParticipantResponse, setParticipantRole, waiveParticipantSlot,
    updateSubtaskStatus, uploadDeliverable, submitForAcceptance, returnTaskForRework,
    applyToPool, receivePoolApplication, resolvePoolApplication,
    expandMatchScope, publishToAssistancePool,
    openReminderModal, toggleReminderSelection, sendReminderNotifications,
    openNotificationTaskPreview, markReminderRecipientOnline, inviteCandidate,
    createGroup, createAssistance, openMemberModal, closePeopleFlow,
    togglePersonSelection, toggleSelectedMemberRole, continueFromPeoplePicker,
    openReplacementPicker, openTaskAction, submitTaskAction, resolveChangeRequest,
    dismissFormKeyboard, getFormFieldOrder, handleFormFieldFocus, focusFormField,
    moveFormFocus, registerFormFieldLayout,
    toggleDeadlineReminderOffset, toggleDeadlineReminders,
    // Utilities (used by render functions)
    getConversationTitle, getConversationAvatarUser, formatTime,
    getTaskNextAction, getToneStyle, getMatchReason, getProfessionIcon,
    // Meta
    presenceMeta, taskStatusMeta, priorityMeta, matchScopeMeta,
    notificationStateMeta, actionInboxMeta,
    participantResponseMeta, participantRoleMeta, subtaskStatusMeta,
    CURRENT_PARTNER_USER_ID, DEFAULT_DEADLINE_REMINDER_OFFSETS,
    formatCooldown, formatDeadlineDate, formatDeadlineReminderOffset,
    getReminderCooldown, isTaskOverdue, canSubmitForAcceptance,
    getRequiredSubtaskProgress, parseTaskDeadline,
    notify,
  } = hook;

  const [activeTimeWheel, setActiveTimeWheel] = React.useState(null);
  const [deadlineDraft, setDeadlineDraft] = React.useState(null);
  const [reminderDraft, setReminderDraft] = React.useState({ days: 0, hours: 2, minutes: 0, editingOffset: null });
  const deadlineDateOptions = React.useMemo(() => buildDeadlineDateOptions(new Date(clockTick)), [clockTick]);

  React.useEffect(() => {
    if (modal !== 'assistance') setActiveTimeWheel(null);
  }, [modal]);

  const openDeadlineWheel = () => {
    dismissFormKeyboard();
    const baseDate = getInitialDeadlineDate(assistForm.deadline, parseTaskDeadline);
    setDeadlineDraft({
      dateKey: getLocalDateKey(baseDate),
      hour: baseDate.getHours(),
      minute: baseDate.getMinutes(),
    });
    setActiveTimeWheel('deadline');
  };

  const confirmDeadlineWheel = () => {
    if (!deadlineDraft) return;
    const selectedDate = deadlineDateOptions.find((option) => option.key === deadlineDraft.dateKey) || deadlineDateOptions[0];
    const nextDate = buildDateFromKey(selectedDate.key, deadlineDraft.hour, deadlineDraft.minute);
    setAssistForm((current) => ({ ...current, deadline: formatDeadlineInput(nextDate) }));
    setActiveTimeWheel(null);
  };

  const openReminderWheel = (offset) => {
    dismissFormKeyboard();
    const initialOffset = Number.isFinite(offset)
      ? offset
      : assistForm.deadlineReminderOffsets[0] || DEFAULT_DEADLINE_REMINDER_OFFSETS[0] || 2 * 60;
    setReminderDraft({ ...splitReminderOffset(initialOffset), editingOffset: Number.isFinite(offset) ? offset : null });
    setActiveTimeWheel('reminder');
  };

  const confirmReminderWheel = () => {
    const nextOffset = buildReminderOffset(reminderDraft);
    if (nextOffset <= 0) {
      notify('提醒时间无效', '请至少选择截止前 1 分钟。');
      return;
    }
    setAssistForm((current) => {
      const offsets = current.deadlineReminderOffsets
        .filter((offset) => offset !== reminderDraft.editingOffset)
        .concat(nextOffset);
      return {
        ...current,
        deadlineReminderOffsets: [...new Set(offsets)].sort((a, b) => b - a),
      };
    });
    setActiveTimeWheel(null);
  };

  // Check if partner state is loaded
  if (!partnerState) {
    if (route.name === 'chat') return <SkeletonChat />;
    if (route.name === 'task') return <SkeletonTaskWorkspace />;
    return <SkeletonHub />;
  }

  const renderSelectedPeople = (compact = false) => {
    const selectedUsers = selectedMembers.map((id) => usersById[id]).filter(Boolean);
    if (selectedUsers.length === 0) {
      return (
        <View style={styles.selectedPeopleEmpty}>
          <MaterialCommunityIcons name="account-search-outline" size={18} color={colors.textSecondary} />
          <Text style={styles.selectedPeopleEmptyText}>尚未选择人员</Text>
        </View>
      );
    }
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectedPeopleRow}>
        {selectedUsers.map((user) => (
          <View key={user.id} style={[styles.selectedPersonChip, compact && styles.selectedPersonChipCompact]}>
            <Avatar user={user} size={compact ? 24 : 30} />
            <Text style={styles.selectedPersonName}>{user.name}</Text>
            {peoplePickerPurpose !== 'chat' && (
              <TouchableOpacity style={styles.selectedPersonRole} onPress={() => toggleSelectedMemberRole(user.id)}>
                <Text style={styles.selectedPersonRoleText}>{selectedMemberRoles[user.id] === 'optional' ? '候选' : '必需'}</Text>
              </TouchableOpacity>
            )}
            {!compact && (
              <TouchableOpacity style={styles.selectedPersonRemove} onPress={() => togglePersonSelection(user.id)}>
                <MaterialCommunityIcons name="close" size={14} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>
    );
  };

  const renderPeopleRows = (users, showOrganization = false) => (
    <View style={styles.peopleGroupList}>
      {users.map((user) => {
        const selected = selectedMembers.includes(user.id);
        return (
          <TouchableOpacity
            key={user.id}
            style={[styles.peopleRow, selected && styles.peopleRowSelected]}
            onPress={() => togglePersonSelection(user.id)}
            activeOpacity={0.74}
          >
            <Avatar user={user} size={42} showPresence />
            <View style={styles.peopleRowBody}>
              <View style={styles.peopleNameRow}>
                <Text style={styles.peopleName}>{user.name}</Text>
                <StatusBadge status={user.presence} compact />
              </View>
              <Text style={styles.peopleRole}>{showOrganization ? `${user.profession} / ${user.section}` : user.role}</Text>
              <View style={styles.peopleSkillRow}>
                {(user.skills || []).slice(0, 2).map((skill) => <Text key={skill} style={styles.peopleSkill}>{skill}</Text>)}
              </View>
            </View>
            <MaterialCommunityIcons
              name={selected ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
              size={23}
              color={selected ? colors.primary : colors.textTertiary}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderPeopleDirectory = () => {
    if (peopleSearchText.trim()) {
      return peopleSearchResults.length ? (
        <View style={styles.peopleGroupSection}>
          <View style={styles.peopleLevelHeading}>
            <View>
              <Text style={styles.peopleLevelTitle}>搜索结果</Text>
              <Text style={styles.peopleLevelMeta}>跨专业、科室查找 · {peopleSearchResults.length} 人</Text>
            </View>
          </View>
          {renderPeopleRows(peopleSearchResults, true)}
        </View>
      ) : (
        <View style={styles.peopleEmptyState}>
          <MaterialCommunityIcons name="account-search-outline" size={30} color={colors.textTertiary} />
          <Text style={styles.peopleEmptyTitle}>没有找到相关人员</Text>
          <Text style={styles.peopleEmptyText}>可搜索姓名、岗位、技能、专业或科室。</Text>
        </View>
      );
    }

    if (peoplePath.level === 'recent') {
      return recentContacts.length ? (
        <View style={styles.peopleGroupSection}>
          <View style={styles.peopleLevelHeading}>
            <View><Text style={styles.peopleLevelTitle}>最近联系人</Text><Text style={styles.peopleLevelMeta}>根据近期聊天与协作排序</Text></View>
            <Text style={styles.peopleGroupCount}>{recentContacts.length} 人</Text>
          </View>
          {renderPeopleRows(recentContacts, true)}
        </View>
      ) : (
        <View style={styles.peopleEmptyState}><MaterialCommunityIcons name="account-clock-outline" size={30} color={colors.textTertiary} /><Text style={styles.peopleEmptyTitle}>还没有最近联系人</Text><Text style={styles.peopleEmptyText}>发起聊天或协作后，常用搭子会出现在这里。</Text></View>
      );
    }

    if (peoplePath.level === 'company') {
      return (
        <View style={styles.peopleHierarchyList}>
          <View style={styles.peopleLevelHeading}>
            <View><Text style={styles.peopleLevelTitle}>全部专业</Text><Text style={styles.peopleLevelMeta}>选择专业后查看所属科室</Text></View>
            <Text style={styles.peopleGroupCount}>{peopleOrganization.length} 个专业</Text>
          </View>
          {peopleOrganization.map((profession) => {
            const users = profession.sections.flatMap((section) => section.users);
            const onlineCount = users.filter((user) => user.presence !== 'offline').length;
            return (
              <TouchableOpacity
                key={profession.name}
                style={styles.organizationRow}
                onPress={() => setPeoplePath({ level: 'profession', profession: profession.name, section: null })}
                activeOpacity={0.74}
              >
                <View style={styles.organizationIcon}><MaterialCommunityIcons name={getProfessionIcon(profession.name)} size={21} color={colors.primary} /></View>
                <View style={styles.organizationBody}>
                  <Text style={styles.organizationName}>{profession.name}</Text>
                  <Text style={styles.organizationMeta}>{profession.sections.length} 个科室 · {users.length} 人{onlineCount ? ` · ${onlineCount} 人在线` : ''}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textTertiary} />
              </TouchableOpacity>
            );
          })}
        </View>
      );
    }

    if (peoplePath.level === 'profession') {
      const profession = currentPeopleProfession;
      return profession ? (
        <View style={styles.peopleHierarchyList}>
          <View style={styles.peopleLevelHeading}>
            <View><Text style={styles.peopleLevelTitle}>{profession.name}</Text><Text style={styles.peopleLevelMeta}>选择科室后查看人员</Text></View>
            <Text style={styles.peopleGroupCount}>{profession.sections.length} 个科室</Text>
          </View>
          {profession.sections.map((section) => {
            const onlineCount = section.users.filter((user) => user.presence !== 'offline').length;
            return (
              <TouchableOpacity
                key={section.name}
                style={styles.organizationRow}
                onPress={() => setPeoplePath({ level: 'section', profession: profession.name, section: section.name })}
                activeOpacity={0.74}
              >
                <View style={[styles.organizationIcon, styles.sectionOrganizationIcon]}><MaterialCommunityIcons name="office-building-outline" size={20} color={colors.primaryDark} /></View>
                <View style={styles.organizationBody}>
                  <Text style={styles.organizationName}>{section.name}</Text>
                  <Text style={styles.organizationMeta}>{section.users.length ? `${section.users.length} 人${onlineCount ? ` · ${onlineCount} 人在线` : ''}` : '暂无可选人员'}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textTertiary} />
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null;
    }

    return (
      <View style={styles.peopleGroupSection}>
        <View style={styles.peopleLevelHeading}>
          <View><Text style={styles.peopleLevelTitle}>{currentPeopleSection?.name || peoplePath.section}</Text><Text style={styles.peopleLevelMeta}>{peoplePath.profession}</Text></View>
          <Text style={styles.peopleGroupCount}>{currentPeopleSection?.users.length || 0} 人</Text>
        </View>
        {currentPeopleSection?.users.length ? renderPeopleRows(currentPeopleSection.users) : (
          <View style={styles.peopleEmptyState}>
            <MaterialCommunityIcons name="account-clock-outline" size={30} color={colors.textTertiary} />
            <Text style={styles.peopleEmptyTitle}>该科室暂无可选人员</Text>
            <Text style={styles.peopleEmptyText}>科室仍保留在组织目录中，可返回上级选择其他科室。</Text>
          </View>
        )}
      </View>
    );
  };

  const renderHubHeader = () => {
    const selfPresence = presenceMeta[partnerState.selfPresence] || presenceMeta.available;
    const unreadCount = partnerState.conversations.reduce((sum, item) => sum + item.unreadCount, 0);
    return (
      <View style={[styles.hubHeader, { paddingTop: Math.max(insets.top, 18) + 8 }] }>
        <View style={styles.hubTitleRow}>
          <View style={styles.hubBrand}>
            <View style={styles.hubMark}>
              <MaterialCommunityIcons name="handshake" size={22} color={colors.white} />
            </View>
            <View>
              <Text style={styles.hubTitle}>搭子</Text>
              <Text style={styles.hubSubtitle}>{userSection} · {actionInbox.length ? `${actionInbox.length} 项待处理` : unreadCount ? `${unreadCount} 条未读` : '工作已同步'}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.selfStatusButton} onPress={() => setModal('presence')} activeOpacity={0.75}>
            <View style={[styles.selfStatusDot, { backgroundColor: selfPresence.color }]} />
            <Text style={styles.selfStatusText}>{selfPresence.label}</Text>
            <MaterialCommunityIcons name="chevron-down" size={17} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <MaterialCommunityIcons name="magnify" size={20} color={colors.textSecondary} />
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder="搜索人员、消息、协作或协助池"
              placeholderTextColor={colors.textTertiary}
              style={styles.searchInput}
            />
            {searchText ? (
              <TouchableOpacity onPress={() => setSearchText('')} style={styles.searchClear}>
                <MaterialCommunityIcons name="close-circle" size={18} color={colors.textTertiary} />
              </TouchableOpacity>
            ) : null}
          </View>
          <TouchableOpacity
            style={[styles.headerIconButton, manualRefreshing && styles.headerIconButtonDisabled]}
            onPress={refreshPartnerNow}
            disabled={manualRefreshing}
            activeOpacity={0.75}
            accessibilityLabel="刷新协作数据"
          >
            {manualRefreshing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <MaterialCommunityIcons name="refresh" size={22} color={colors.primary} />
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIconButton} onPress={() => openMemberModal(hubMode === 'messages' ? 'chat' : 'assistance')} activeOpacity={0.75}>
            <MaterialCommunityIcons name={hubMode === 'messages' ? 'message-plus-outline' : 'handshake-outline'} size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const getPartnerSyncDisplay = () => {
    const phase = partnerSyncStatus?.phase || 'loading';
    if (outgoingMessageSyncStats?.failedCount > 0) {
      return {
        icon: 'message-alert-outline',
        iconColor: colors.errorText,
        backgroundColor: colors.errorSoft,
        borderColor: `${colors.error}24`,
        textColor: colors.errorText,
      };
    }
    if (draftSyncStats?.failedCount > 0) {
      return {
        icon: 'text-box-alert-outline',
        iconColor: colors.warningText,
        backgroundColor: colors.warningSoft,
        borderColor: `${colors.warning}26`,
        textColor: colors.warningText,
      };
    }
    if (conversationSyncStats?.failedCount > 0) {
      return {
        icon: 'account-group-outline',
        iconColor: colors.warningText,
        backgroundColor: colors.warningSoft,
        borderColor: `${colors.warning}26`,
        textColor: colors.warningText,
      };
    }
    if (readSyncStats?.failedCount > 0) {
      return {
        icon: 'eye-off-outline',
        iconColor: colors.warningText,
        backgroundColor: colors.warningSoft,
        borderColor: `${colors.warning}26`,
        textColor: colors.warningText,
      };
    }
    if (preferenceSyncStats?.failedCount > 0) {
      return {
        icon: 'cog-alert-outline',
        iconColor: colors.warningText,
        backgroundColor: colors.warningSoft,
        borderColor: `${colors.warning}26`,
        textColor: colors.warningText,
      };
    }
    if (taskSyncStats?.failedCount > 0) {
      return {
        icon: 'clipboard-alert-outline',
        iconColor: colors.warningText,
        backgroundColor: colors.warningSoft,
        borderColor: `${colors.warning}26`,
        textColor: colors.warningText,
      };
    }
    if (notificationSyncStats?.failedCount > 0) {
      return {
        icon: 'bell-alert-outline',
        iconColor: colors.warningText,
        backgroundColor: colors.warningSoft,
        borderColor: `${colors.warning}26`,
        textColor: colors.warningText,
      };
    }
    if (outgoingMessageSyncStats?.pendingCount > 0) {
      return {
        icon: 'message-processing-outline',
        iconColor: colors.infoText,
        backgroundColor: colors.infoSoft,
        borderColor: `${colors.info}24`,
        textColor: colors.infoText,
      };
    }
    if (draftSyncStats?.pendingCount > 0) {
      return {
        icon: 'text-box-sync-outline',
        iconColor: colors.infoText,
        backgroundColor: colors.infoSoft,
        borderColor: `${colors.info}24`,
        textColor: colors.infoText,
      };
    }
    if (conversationSyncStats?.pendingCount > 0) {
      return {
        icon: 'account-clock-outline',
        iconColor: colors.infoText,
        backgroundColor: colors.infoSoft,
        borderColor: `${colors.info}24`,
        textColor: colors.infoText,
      };
    }
    if (readSyncStats?.pendingCount > 0) {
      return {
        icon: 'eye-outline',
        iconColor: colors.infoText,
        backgroundColor: colors.infoSoft,
        borderColor: `${colors.info}24`,
        textColor: colors.infoText,
      };
    }
    if (preferenceSyncStats?.pendingCount > 0) {
      return {
        icon: 'cog-sync-outline',
        iconColor: colors.infoText,
        backgroundColor: colors.infoSoft,
        borderColor: `${colors.info}24`,
        textColor: colors.infoText,
      };
    }
    if (taskSyncStats?.pendingCount > 0) {
      return {
        icon: 'clipboard-clock-outline',
        iconColor: colors.infoText,
        backgroundColor: colors.infoSoft,
        borderColor: `${colors.info}24`,
        textColor: colors.infoText,
      };
    }
    if (notificationSyncStats?.pendingCount > 0) {
      return {
        icon: 'bell-ring-outline',
        iconColor: colors.infoText,
        backgroundColor: colors.infoSoft,
        borderColor: `${colors.info}24`,
        textColor: colors.infoText,
      };
    }
    if (phase === 'error') {
      return {
        icon: 'cloud-alert-outline',
        iconColor: colors.errorText,
        backgroundColor: colors.errorSoft,
        borderColor: `${colors.error}24`,
        textColor: colors.errorText,
      };
    }
    if (phase === 'local') {
      return {
        icon: 'content-save-outline',
        iconColor: colors.warningText,
        backgroundColor: colors.warningSoft,
        borderColor: `${colors.warning}26`,
        textColor: colors.warningText,
      };
    }
    if (phase === 'syncing' || phase === 'loading') {
      return {
        icon: 'cloud-sync-outline',
        iconColor: colors.infoText,
        backgroundColor: colors.infoSoft,
        borderColor: `${colors.info}24`,
        textColor: colors.infoText,
      };
    }
    return {
      icon: 'cloud-check-outline',
      iconColor: colors.successText,
      backgroundColor: colors.successSoft,
      borderColor: `${colors.success}24`,
      textColor: colors.successText,
    };
  };

  const renderPartnerSyncStatus = () => {
    const phase = partnerSyncStatus?.phase || 'loading';
    const display = getPartnerSyncDisplay();
    const failedMessageCount = outgoingMessageSyncStats?.failedCount || 0;
    const pendingMessageCount = outgoingMessageSyncStats?.pendingCount || 0;
    const failedDraftCount = draftSyncStats?.failedCount || 0;
    const pendingDraftCount = draftSyncStats?.pendingCount || 0;
    const failedConversationCount = conversationSyncStats?.failedCount || 0;
    const pendingConversationCount = conversationSyncStats?.pendingCount || 0;
    const failedReadCount = readSyncStats?.failedCount || 0;
    const pendingReadCount = readSyncStats?.pendingCount || 0;
    const failedPreferenceCount = preferenceSyncStats?.failedCount || 0;
    const pendingPreferenceCount = preferenceSyncStats?.pendingCount || 0;
    const failedTaskCount = taskSyncStats?.failedCount || 0;
    const pendingTaskCount = taskSyncStats?.pendingCount || 0;
    const failedNotificationCount = notificationSyncStats?.failedCount || 0;
    const pendingNotificationCount = notificationSyncStats?.pendingCount || 0;
    const isWorking = phase === 'loading' || phase === 'syncing' || pendingMessageCount > 0 || pendingDraftCount > 0 || pendingConversationCount > 0 || pendingReadCount > 0 || pendingPreferenceCount > 0 || pendingTaskCount > 0 || pendingNotificationCount > 0;
    const timeValue = partnerSyncStatus?.lastSyncedAt || partnerSyncStatus?.lastSavedAt;
    const timeText = timeValue ? `${partnerSyncStatus?.lastSyncedAt ? '最近同步' : '本地保存'} ${formatTime(timeValue)}` : '';
    const errorText = partnerSyncStatus?.error && phase === 'error' ? partnerSyncStatus.error : '';
    const messageSyncText = failedMessageCount
      ? `${failedMessageCount} 条消息发送失败`
      : pendingMessageCount
        ? `${pendingMessageCount} 条消息正在发送`
        : '';
    const draftSyncText = failedDraftCount
      ? `${failedDraftCount} 个草稿同步失败`
      : pendingDraftCount
        ? `${pendingDraftCount} 个草稿正在同步`
        : '';
    const conversationSyncText = failedConversationCount
      ? `${failedConversationCount} 个新会话同步失败`
      : pendingConversationCount
        ? `${pendingConversationCount} 个新会话正在同步`
        : '';
    const readSyncText = failedReadCount
      ? `${failedReadCount} 个会话已读同步失败`
      : pendingReadCount
        ? `${pendingReadCount} 个会话已读正在同步`
        : '';
    const preferenceSyncText = failedPreferenceCount
      ? `${failedPreferenceCount} 个会话设置同步失败`
      : pendingPreferenceCount
        ? `${pendingPreferenceCount} 个会话设置正在同步`
        : '';
    const taskSyncText = failedTaskCount
      ? `${failedTaskCount} 个任务同步失败`
      : pendingTaskCount
        ? `${pendingTaskCount} 个任务正在同步`
        : '';
    const notificationSyncText = failedNotificationCount
      ? `${failedNotificationCount} 条提醒同步失败`
      : pendingNotificationCount
        ? `${pendingNotificationCount} 条提醒正在同步`
        : '';
    const detail = [messageSyncText, draftSyncText, conversationSyncText, readSyncText, preferenceSyncText, taskSyncText, notificationSyncText, partnerSyncStatus?.detail, timeText, errorText].filter(Boolean).join(' · ');

    return (
      <View style={[styles.partnerSyncBanner, { backgroundColor: display.backgroundColor, borderColor: display.borderColor }]}>
        <View style={styles.partnerSyncIcon}>
          {isWorking ? (
            <ActivityIndicator size="small" color={display.iconColor} />
          ) : (
            <MaterialCommunityIcons name={display.icon} size={18} color={display.iconColor} />
          )}
        </View>
        <View style={styles.partnerSyncBody}>
          <Text style={[styles.partnerSyncTitle, { color: display.textColor }]} numberOfLines={1}>
            {partnerSyncStatus?.label || '正在同步'}
          </Text>
          <Text style={styles.partnerSyncDetail} numberOfLines={2}>{detail || '搭子数据会自动保存。'}</Text>
        </View>
        {failedMessageCount > 0 ? (
          <TouchableOpacity style={styles.partnerSyncRetry} onPress={retryFailedMessages} activeOpacity={0.74}>
            <MaterialCommunityIcons name="refresh" size={14} color={colors.errorText} />
            <Text style={styles.partnerSyncRetryText}>重发</Text>
          </TouchableOpacity>
        ) : failedDraftCount > 0 ? (
          <TouchableOpacity style={styles.partnerSyncRetry} onPress={retryFailedDrafts} activeOpacity={0.74}>
            <MaterialCommunityIcons name="refresh" size={14} color={colors.warningText} />
            <Text style={[styles.partnerSyncRetryText, styles.partnerSyncRetryTextWarning]}>重试</Text>
          </TouchableOpacity>
        ) : failedConversationCount > 0 ? (
          <TouchableOpacity style={styles.partnerSyncRetry} onPress={retryFailedConversationSyncs} activeOpacity={0.74}>
            <MaterialCommunityIcons name="refresh" size={14} color={colors.warningText} />
            <Text style={[styles.partnerSyncRetryText, styles.partnerSyncRetryTextWarning]}>重试</Text>
          </TouchableOpacity>
        ) : failedReadCount > 0 ? (
          <TouchableOpacity style={styles.partnerSyncRetry} onPress={retryFailedReadSyncs} activeOpacity={0.74}>
            <MaterialCommunityIcons name="refresh" size={14} color={colors.warningText} />
            <Text style={[styles.partnerSyncRetryText, styles.partnerSyncRetryTextWarning]}>重试</Text>
          </TouchableOpacity>
        ) : failedPreferenceCount > 0 ? (
          <TouchableOpacity style={styles.partnerSyncRetry} onPress={retryFailedConversationPreferences} activeOpacity={0.74}>
            <MaterialCommunityIcons name="refresh" size={14} color={colors.warningText} />
            <Text style={[styles.partnerSyncRetryText, styles.partnerSyncRetryTextWarning]}>重试</Text>
          </TouchableOpacity>
        ) : failedTaskCount > 0 ? (
          <TouchableOpacity style={styles.partnerSyncRetry} onPress={retryFailedTaskSyncs} activeOpacity={0.74}>
            <MaterialCommunityIcons name="refresh" size={14} color={colors.warningText} />
            <Text style={[styles.partnerSyncRetryText, styles.partnerSyncRetryTextWarning]}>重试</Text>
          </TouchableOpacity>
        ) : failedNotificationCount > 0 ? (
          <TouchableOpacity style={styles.partnerSyncRetry} onPress={retryFailedNotificationSyncs} activeOpacity={0.74}>
            <MaterialCommunityIcons name="refresh" size={14} color={colors.warningText} />
            <Text style={[styles.partnerSyncRetryText, styles.partnerSyncRetryTextWarning]}>重试</Text>
          </TouchableOpacity>
        ) : partnerSyncStatus?.retryable ? (
          <TouchableOpacity style={styles.partnerSyncRetry} onPress={retryPartnerSync} activeOpacity={0.74}>
            <MaterialCommunityIcons name="refresh" size={14} color={colors.errorText} />
            <Text style={styles.partnerSyncRetryText}>重试</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const renderOnlineColleagues = () => {
    const online = sortedColleagues.filter((user) => user.presence !== 'offline');
    return (
      <View style={styles.colleagueSection}>
        <View style={styles.sectionHeadingRow}>
          <View>
            <Text style={styles.sectionEyebrow}>优先协作</Text>
            <Text style={styles.sectionHeading}>本科室与本专业在线</Text>
          </View>
          <Text style={styles.sectionCount}>{online.length} 人</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.colleagueRail}>
          {online.map((user) => (
            <TouchableOpacity
              key={user.id}
              style={styles.colleagueCard}
              onPress={() => setSelectedUser(user)}
              activeOpacity={0.76}
            >
              <Avatar user={user} size={50} showPresence />
              <Text style={styles.colleagueName}>{user.name}</Text>
              <Text style={styles.colleagueRole} numberOfLines={1}>
                {user.cameOnlineAt && clockTick - new Date(user.cameOnlineAt).getTime() < 10 * 60 * 1000
                  ? '刚刚上线'
                  : user.section === userSection ? '本科室' : user.profession}
              </Text>
              <View style={[styles.miniPresence, { backgroundColor: presenceMeta[user.presence].background }] }>
                <Text style={[styles.miniPresenceText, { color: presenceMeta[user.presence].color }]}>{presenceMeta[user.presence].label}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderConversationRow = (conversation) => {
    const messages = messagesByConversation[conversation.id] || [];
    const lastMessage = messages[messages.length - 1];
    const hasFailedOutgoing = outgoingMessageSyncStats?.failedConversationIds?.has(conversation.id);
    const hasPendingOutgoing = outgoingMessageSyncStats?.pendingConversationIds?.has(conversation.id);
    const hasFailedDraft = draftSyncStats?.failedConversationIds?.has(conversation.id);
    const hasPendingDraft = draftSyncStats?.pendingConversationIds?.has(conversation.id);
    const hasFailedConversation = conversationSyncStats?.failedConversationIds?.has(conversation.id);
    const hasPendingConversation = conversationSyncStats?.pendingConversationIds?.has(conversation.id);
    const hasFailedRead = readSyncStats?.failedConversationIds?.has(conversation.id);
    const hasPendingRead = readSyncStats?.pendingConversationIds?.has(conversation.id);
    const hasFailedPreference = preferenceSyncStats?.failedConversationIds?.has(conversation.id);
    const hasPendingPreference = preferenceSyncStats?.pendingConversationIds?.has(conversation.id);
    const directUser = getConversationAvatarUser(conversation);
    const task = conversation.taskId ? taskById[conversation.taskId] : null;
    const preview = conversation.draft?.trim()
      ? conversation.draft.trim()
      : lastMessage?.type === 'document'
      ? `[文件] ${lastMessage.body}`
      : lastMessage?.type === 'image'
        ? '[图片] 现场图片'
        : lastMessage?.body || '开始新的会话';
    return (
      <TouchableOpacity
        key={conversation.id}
        style={[styles.conversationRow, conversation.pinned && styles.conversationRowPinned]}
        onPress={() => openConversation(conversation.id)}
        onLongPress={() => openConversationSettings(conversation.id)}
        activeOpacity={0.72}
      >
        {directUser ? (
          <Avatar user={directUser} size={52} showPresence />
        ) : (
          <View style={[styles.conversationIcon, conversation.type === 'assistance' && styles.assistanceIcon]}>
            <MaterialCommunityIcons
              name={conversation.type === 'assistance' ? 'handshake-outline' : 'account-group-outline'}
              size={24}
              color={conversation.type === 'assistance' ? colors.warning : colors.primary}
            />
          </View>
        )}
        <View style={styles.conversationBody}>
          <View style={styles.conversationTitleRow}>
            {conversation.pinned && <MaterialCommunityIcons name="pin" size={13} color={colors.primary} style={styles.conversationStateIcon} />}
            <Text style={styles.conversationTitle} numberOfLines={1}>{getConversationTitle(conversation)}</Text>
            {conversation.muted && <MaterialCommunityIcons name="bell-off-outline" size={14} color={colors.textSecondary} style={styles.conversationStateIcon} />}
            <Text style={styles.conversationTime}>{formatTime(conversation.updatedAt)}</Text>
            <TouchableOpacity style={styles.rowMoreButton} onPress={() => openConversationSettings(conversation.id)}>
              <MaterialCommunityIcons name="dots-horizontal" size={19} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <View style={styles.conversationPreviewRow}>
            <Text
              style={[
                styles.conversationPreview,
                conversation.unreadCount > 0 && styles.conversationPreviewUnread,
                (hasFailedOutgoing || hasFailedDraft || hasFailedConversation || hasFailedRead || hasFailedPreference) && styles.conversationPreviewFailed,
              ]}
              numberOfLines={1}
            >
              {conversation.draft?.trim() ? <Text style={[styles.draftPrefix, hasFailedDraft && styles.failedPrefix]}>{hasFailedDraft ? '[草稿同步失败] ' : hasPendingDraft ? '[草稿同步中] ' : '[草稿] '}</Text> : null}
              {!conversation.draft?.trim() && hasFailedOutgoing ? <Text style={styles.failedPrefix}>[发送失败] </Text> : null}
              {!conversation.draft?.trim() && !hasFailedOutgoing && hasFailedConversation ? <Text style={styles.failedPrefix}>[会话同步失败] </Text> : null}
              {!conversation.draft?.trim() && !hasFailedOutgoing && !hasFailedConversation && hasPendingConversation ? <Text style={styles.pendingPrefix}>[会话同步中] </Text> : null}
              {!conversation.draft?.trim() && !hasFailedOutgoing && !hasFailedConversation && !hasPendingConversation && hasPendingOutgoing ? <Text style={styles.pendingPrefix}>[发送中] </Text> : null}
              {!conversation.draft?.trim() && !hasFailedOutgoing && !hasFailedConversation && !hasPendingConversation && !hasPendingOutgoing && hasFailedRead ? <Text style={styles.failedPrefix}>[已读同步失败] </Text> : null}
              {!conversation.draft?.trim() && !hasFailedOutgoing && !hasFailedConversation && !hasPendingConversation && !hasPendingOutgoing && !hasFailedRead && hasPendingRead ? <Text style={styles.pendingPrefix}>[已读同步中] </Text> : null}
              {!conversation.draft?.trim() && !hasFailedOutgoing && !hasFailedConversation && !hasPendingConversation && !hasPendingOutgoing && !hasFailedRead && !hasPendingRead && hasFailedPreference ? <Text style={styles.failedPrefix}>[设置同步失败] </Text> : null}
              {!conversation.draft?.trim() && !hasFailedOutgoing && !hasFailedConversation && !hasPendingConversation && !hasPendingOutgoing && !hasFailedRead && !hasPendingRead && !hasFailedPreference && hasPendingPreference ? <Text style={styles.pendingPrefix}>[设置同步中] </Text> : null}
              {preview}
            </Text>
            {conversation.mentioned && <Text style={styles.mentionBadge}>@我</Text>}
            {hasFailedOutgoing && <Text style={styles.failedBadge}>失败</Text>}
            {!hasFailedOutgoing && hasFailedDraft && <Text style={styles.failedBadge}>草稿</Text>}
            {!hasFailedOutgoing && !hasFailedDraft && hasFailedConversation && <Text style={styles.failedBadge}>会话</Text>}
            {!hasFailedOutgoing && !hasFailedDraft && !hasFailedConversation && hasFailedRead && <Text style={styles.failedBadge}>已读</Text>}
            {!hasFailedOutgoing && !hasFailedDraft && !hasFailedConversation && !hasFailedRead && hasFailedPreference && <Text style={styles.failedBadge}>设置</Text>}
            {!hasFailedOutgoing && !hasFailedDraft && !hasFailedConversation && !hasFailedRead && !hasFailedPreference && hasPendingConversation && <Text style={styles.pendingBadge}>会话</Text>}
            {!hasFailedOutgoing && !hasFailedDraft && !hasFailedConversation && !hasFailedRead && !hasFailedPreference && !hasPendingConversation && hasPendingOutgoing && <Text style={styles.pendingBadge}>发送中</Text>}
            {!hasFailedOutgoing && !hasFailedDraft && !hasFailedConversation && !hasFailedRead && !hasFailedPreference && !hasPendingConversation && !hasPendingOutgoing && hasPendingDraft && <Text style={styles.pendingBadge}>草稿</Text>}
            {!hasFailedOutgoing && !hasFailedDraft && !hasFailedConversation && !hasFailedRead && !hasFailedPreference && !hasPendingConversation && !hasPendingOutgoing && !hasPendingDraft && hasPendingRead && <Text style={styles.pendingBadge}>已读</Text>}
            {!hasFailedOutgoing && !hasFailedDraft && !hasFailedConversation && !hasFailedRead && !hasFailedPreference && !hasPendingConversation && !hasPendingOutgoing && !hasPendingDraft && !hasPendingRead && hasPendingPreference && <Text style={styles.pendingBadge}>设置</Text>}
            {conversation.unreadCount > 0 && (
              <View style={[styles.unreadBadge, conversation.muted && styles.unreadBadgeMuted]}><Text style={styles.unreadText}>{conversation.unreadCount}</Text></View>
            )}
          </View>
          {task && (
            <View style={styles.inlineTaskMeta}>
              <StatusBadge status={task.status} compact />
              <Text style={styles.inlineTaskDeadline}>{task.deadline}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderTaskRow = (task) => {
    const { completed, total, ratio: progress } = getRequiredSubtaskProgress(task);
    const participantIds = (task.participants || []).filter((item) => item.active).map((item) => item.userId);
    const overdue = isTaskOverdue(task, clockTick);
    const nextAction = getTaskNextAction(task);
    const nextTone = getToneStyle(nextAction.tone);
    const hasFailedTaskSync = taskSyncStats?.failedTaskIds?.has(task.id);
    const hasPendingTaskSync = taskSyncStats?.pendingTaskIds?.has(task.id);
    return (
      <TouchableOpacity key={task.id} style={styles.taskListCard} onPress={() => openTaskWorkspace(task.id)} activeOpacity={0.74}>
        <View style={styles.taskListTop}>
          <View style={[styles.priorityBar, { backgroundColor: priorityMeta[task.priority]?.color || priorityMeta.normal.color }]} />
          <View style={styles.taskListBody}>
            <View style={styles.taskListTitleRow}>
              <Text style={styles.taskListTitle} numberOfLines={2}>{task.title}</Text>
              <View style={styles.taskStatusStack}>
                {overdue && <Text style={styles.overdueBadge}>逾期</Text>}
                {hasFailedTaskSync && <Text style={styles.taskSyncBadgeFailed}>同步失败</Text>}
                {!hasFailedTaskSync && hasPendingTaskSync && <Text style={styles.taskSyncBadgePending}>同步中</Text>}
                <StatusBadge status={task.status} compact />
              </View>
            </View>
            <View style={[styles.taskNextAction, { backgroundColor: nextTone.background }] }>
              <MaterialCommunityIcons name={nextAction.icon} size={16} color={nextTone.color} />
              <Text style={[styles.taskNextActionText, { color: nextTone.color }]} numberOfLines={1}>{nextAction.label}</Text>
            </View>
            <Text style={[styles.taskListDescription, hasFailedTaskSync && styles.taskListDescriptionFailed]} numberOfLines={1}>
              {hasFailedTaskSync ? '[同步失败] ' : hasPendingTaskSync ? '[同步中] ' : ''}
              {task.description}
            </Text>
            <View style={styles.taskMembersRow}>
              <View style={styles.stackedAvatars}>
                {participantIds.slice(0, 3).map((id, index) => (
                  <View key={id} style={[styles.stackedAvatar, { marginLeft: index ? -8 : 0, zIndex: 4 - index }] }>
                    <Avatar user={usersById[id]} size={28} />
                  </View>
                ))}
              </View>
              <Text style={styles.taskDeadline}><MaterialCommunityIcons name="clock-outline" size={13} /> {task.deadline}</Text>
            </View>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress * 100}%` }]} /></View>
            <View style={styles.taskProgressFooter}>
              <Text style={styles.progressLabel}>{completed}/{total} 项必需工作已完成</Text>
              <TouchableOpacity style={styles.taskDiscussionLink} onPress={() => openTaskDiscussion(task)}>
                <MaterialCommunityIcons name="message-text-outline" size={15} color={colors.primary} />
                <Text style={styles.taskDiscussionText}>讨论</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderPoolTask = (task) => {
    const isRequester = task.requesterId === CURRENT_PARTNER_USER_ID;
    const myApplication = task.poolApplications?.find((item) => item.userId === CURRENT_PARTNER_USER_ID);
    const pendingApplications = (task.poolApplications || []).filter((item) => item.status === 'pending');
    return (
      <View key={`pool-${task.id}`} style={styles.poolTaskCard}>
        <View style={styles.poolTaskHeader}>
          <View style={styles.poolTaskIcon}><MaterialCommunityIcons name="account-search-outline" size={19} color={colors.primary} /></View>
          <View style={styles.poolTaskBody}>
            <Text style={styles.poolTaskTitle} numberOfLines={2}>{task.title}</Text>
            <Text style={styles.poolTaskMeta}>{usersById[task.requesterId]?.section} · 截止 {task.deadline}</Text>
          </View>
          <StatusBadge status={task.status} compact />
        </View>
        <Text style={styles.poolTaskSummary} numberOfLines={2}>{task.description}</Text>
        <View style={styles.poolSkillRow}>{(task.skillTags || []).map((skill) => <Text key={skill} style={styles.poolSkill}>{skill}</Text>)}</View>
        {isRequester ? (
          <View>
            <View style={styles.poolOwnerRow}>
              <Text style={styles.poolOwnerText}>{pendingApplications.length ? `${pendingApplications.length} 份待审批申请` : '正在等待同事申请'}</Text>
              <TouchableOpacity onPress={() => receivePoolApplication(task.id)}><Text style={styles.poolOwnerActionText}>登记申请</Text></TouchableOpacity>
            </View>
            {pendingApplications.slice(0, 2).map((application) => (
              <View key={application.id} style={styles.poolApplicantRow}>
                <Avatar user={usersById[application.userId]} size={34} />
                <View style={styles.poolApplicantBody}><Text style={styles.poolApplicantName}>{usersById[application.userId]?.name}</Text><Text style={styles.poolApplicantNote} numberOfLines={1}>{application.note}</Text></View>
                <TouchableOpacity style={styles.poolRejectButton} onPress={() => resolvePoolApplication(task.id, application.id, 'rejected')}><MaterialCommunityIcons name="close" size={17} color={colors.error} /></TouchableOpacity>
                <TouchableOpacity style={styles.poolApproveButton} onPress={() => resolvePoolApplication(task.id, application.id, 'approved', 'required')}><Text style={styles.poolApproveText}>批准</Text></TouchableOpacity>
              </View>
            ))}
          </View>
        ) : (
          <TouchableOpacity style={[styles.poolApplyButton, myApplication && styles.poolApplyButtonDone]} disabled={Boolean(myApplication)} onPress={() => applyToPool(task.id)}>
            <Text style={[styles.poolApplyText, myApplication && styles.poolApplyTextDone]}>{myApplication ? `申请${applicationStatusMeta[myApplication.status]?.label || '已提交'}` : '申请加入协作'}</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderActionInbox = () => {
    if (!actionInbox.length) return null;
    const visibleItems = showAllActions ? actionInbox : actionInbox.slice(0, 3);
    return (
      <View style={styles.actionInboxPanel}>
        <View style={styles.actionInboxHeader}>
          <View>
            <Text style={styles.actionInboxEyebrow}>工作处理中心</Text>
            <Text style={styles.actionInboxTitle}>待我处理 <Text style={styles.actionInboxCount}>{actionInbox.length}</Text></Text>
          </View>
          {actionInbox.length > 3 && (
            <TouchableOpacity style={styles.actionInboxMore} onPress={() => setShowAllActions((current) => !current)}>
              <Text style={styles.actionInboxMoreText}>{showAllActions ? '收起' : '查看全部'}</Text>
              <MaterialCommunityIcons name={showAllActions ? 'chevron-up' : 'chevron-right'} size={17} color={colors.primary} />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.actionInboxList}>
          {visibleItems.map((item) => {
            const meta = actionInboxMeta[item.type] || actionInboxMeta.recruiting;
            const tone = getToneStyle(meta.tone);
            return (
              <TouchableOpacity key={item.id} style={styles.actionInboxRow} onPress={() => openActionInboxItem(item)} activeOpacity={0.74}>
                <View style={[styles.actionInboxIcon, { backgroundColor: tone.background }]}>
                  <MaterialCommunityIcons name={meta.icon} size={20} color={tone.color} />
                </View>
                <View style={styles.actionInboxBody}>
                  <Text style={styles.actionInboxItemTitle}>{item.title}</Text>
                  <Text style={styles.actionInboxSummary} numberOfLines={1}>{item.summary}</Text>
                </View>
                <View style={styles.actionInboxButton}>
                  <Text style={styles.actionInboxButtonText}>{item.actionLabel}</Text>
                  <MaterialCommunityIcons name="chevron-right" size={16} color={colors.primary} />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  const renderFilterChips = (items, value, onChange) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipRow}>
      {items.map((item) => (
        <TouchableOpacity key={item.key} style={[styles.filterChip, value === item.key && styles.filterChipActive]} onPress={() => onChange(item.key)}>
          <Text style={[styles.filterChipText, value === item.key && styles.filterChipTextActive]}>{item.label}</Text>
          {typeof item.count === 'number' && item.count > 0 && <Text style={[styles.filterChipCount, value === item.key && styles.filterChipCountActive]}>{item.count}</Text>}
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  const renderSearchResults = () => {
    const total = searchResults.people.length + searchResults.conversations.length + searchResults.tasks.length + searchResults.pool.length;
    const renderHeading = (title, count) => <View style={styles.searchResultHeading}><Text style={styles.searchResultTitle}>{title}</Text><Text style={styles.searchResultCount}>{count}</Text></View>;
    return (
      <View style={styles.searchResults}>
        <View style={styles.searchSummaryRow}>
          <Text style={styles.searchSummaryTitle}>搜索结果</Text>
          <Text style={styles.searchSummaryMeta}>找到 {total} 项</Text>
        </View>
        {searchResults.people.length > 0 && <View style={styles.searchResultSection}>
          {renderHeading('人员', searchResults.people.length)}
          {searchResults.people.slice(0, 5).map((user) => (
            <TouchableOpacity key={user.id} style={styles.searchPersonRow} onPress={() => setSelectedUser(user)}>
              <Avatar user={user} size={40} showPresence />
              <View style={styles.searchPersonBody}><Text style={styles.searchPersonName}>{user.name}</Text><Text style={styles.searchPersonMeta}>{user.role} · {user.section}</Text></View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          ))}
        </View>}
        {searchResults.conversations.length > 0 && <View style={styles.searchResultSection}>{renderHeading('消息', searchResults.conversations.length)}{searchResults.conversations.map(renderConversationRow)}</View>}
        {searchResults.tasks.length > 0 && <View style={styles.searchResultSection}>{renderHeading('协作任务', searchResults.tasks.length)}{searchResults.tasks.map(renderTaskRow)}</View>}
        {searchResults.pool.length > 0 && <View style={styles.searchResultSection}>{renderHeading('协助池', searchResults.pool.length)}{searchResults.pool.map(renderPoolTask)}</View>}
        {total === 0 && <View style={styles.emptyState}><MaterialCommunityIcons name="magnify-close" size={34} color={colors.textSecondary} /><Text style={styles.emptyTitle}>没有找到相关内容</Text><Text style={styles.emptyCaption}>可以尝试姓名、科室、技能或任务名称。</Text></View>}
      </View>
    );
  };

  const renderMessagesHome = () => {
    const filters = [
      { key: 'all', label: '全部' },
      { key: 'unread', label: '未读', count: visibleConversations.filter((item) => item.unreadCount || item.mentioned).length },
      { key: 'direct', label: '单聊' },
      { key: 'group', label: '群聊' },
      { key: 'assistance', label: '任务群' },
      { key: 'archived', label: '已归档', count: accessibleConversations.filter((item) => item.archived).length },
    ];
    return (
      <>
        <View style={styles.modeToolbar}>
          <View><Text style={styles.modeToolbarTitle}>消息</Text><Text style={styles.modeToolbarMeta}>沟通、群聊与任务动态</Text></View>
          <TouchableOpacity style={styles.modeCreateButton} onPress={() => openMemberModal('chat')}><MaterialCommunityIcons name="message-plus-outline" size={18} color={colors.white} /><Text style={styles.modeCreateText}>发起聊天</Text></TouchableOpacity>
        </View>
        {renderFilterChips(filters, messageFilter, setMessageFilter)}
        <View style={styles.listPanel}>
          <View style={styles.listPanelHeader}><Text style={styles.listPanelTitle}>{filters.find((item) => item.key === messageFilter)?.label}消息</Text><Text style={styles.listPanelMeta}>{filteredConversations.length} 个会话</Text></View>
          {filteredConversations.map(renderConversationRow)}
          {filteredConversations.length === 0 && <View style={styles.emptyState}><MaterialCommunityIcons name="message-text-clock-outline" size={34} color={colors.textSecondary} /><Text style={styles.emptyTitle}>当前分类没有消息</Text><Text style={styles.emptyCaption}>切换分类，或从人员目录发起一段新对话。</Text></View>}
        </View>
      </>
    );
  };

  const renderDocumentCollaborationRail = () => {
    const documentTasks = activeTasks.filter((task) => task.documentCollaboration?.enabled);
    const missingRoleCount = documentTasks.reduce((sum, task) => (
      sum + (task.documentCollaboration?.roles || []).filter((role) => !role.assigneeId).length
    ), 0);
    const primaryTask = documentTasks[0];
    return (
      <View style={styles.documentRail}>
        <View style={styles.documentRailHeader}>
          <View style={styles.documentRailTitleRow}>
            <View style={styles.documentRailIcon}><MaterialCommunityIcons name="file-document-multiple-outline" size={20} color={colors.primary} /></View>
            <View style={styles.documentRailCopy}>
              <Text style={styles.documentRailTitle}>文档共创台</Text>
              <Text style={styles.documentRailMeta}>{documentTasks.length ? `${documentTasks.length} 份文档协作中 · ${missingRoleCount} 个角色待补齐` : '跨科室共写、会签和归档集中处理'}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.documentRailAction}
            onPress={() => {
              setAssistForm((current) => ({
                ...current,
                collaborationKind: 'document',
                documentType: 'regulation',
                documentTitle: current.documentTitle || '',
                title: current.title || '跨科室文档共创',
                description: current.description || '请按章节分工完成起草、专业复核、风险会签和归档确认。',
                skills: current.skills || '规程编制、专业复核、会审组织',
                matchScope: 'company',
              }));
              openMemberModal('assistance');
            }}
            activeOpacity={0.76}
          >
            <MaterialCommunityIcons name="plus" size={17} color={colors.white} />
            <Text style={styles.documentRailActionText}>新建文档</Text>
          </TouchableOpacity>
        </View>
        {primaryTask ? (
          <TouchableOpacity style={styles.documentRailCard} onPress={() => openTaskWorkspace(primaryTask.id)} activeOpacity={0.76}>
            <View style={styles.documentRailCardTop}>
              <Text style={styles.documentRailKicker}>{primaryTask.documentCollaboration.typeLabel} · {primaryTask.documentCollaboration.versionLabel}</Text>
              <MaterialCommunityIcons name="chevron-right" size={18} color={colors.primary} />
            </View>
            <Text style={styles.documentRailCardTitle} numberOfLines={2}>{primaryTask.documentCollaboration.documentTitle}</Text>
            <Text style={styles.documentRailCardText} numberOfLines={2}>{primaryTask.documentCollaboration.nextCheckpoint}</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.documentRailEmpty}>
            <Text style={styles.documentRailEmptyText}>适合规程修订、专项措施、会审纪要、联合检查报告。</Text>
          </View>
        )}
      </View>
    );
  };

  const renderCollaborationHome = () => {
    const sectionItems = [
      { key: 'mine', label: '我的协作', count: activeTasks.length },
      { key: 'pool', label: '协助池', count: poolTasks.length },
      { key: 'applications', label: '我的申请', count: myApplicationTasks.length },
    ];
    const taskFilters = [
      { key: 'action', label: '待我处理', count: actionTaskIds.size },
      { key: 'in_progress', label: '进行中' },
      { key: 'created', label: '我发起' },
      { key: 'joined', label: '我参与' },
      { key: 'ended', label: '已结束' },
    ];
    const currentSection = sectionItems.find((item) => item.key === collaborationSection);
    const sectionTasks = collaborationSection === 'pool' ? poolTasks : myApplicationTasks;
    return (
      <>
        <View style={styles.modeToolbar}>
          <View><Text style={styles.modeToolbarTitle}>协作任务</Text><Text style={styles.modeToolbarMeta}>招募、执行、验收与归档</Text></View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {collaborationSection === 'mine' && (
              <TouchableOpacity style={styles.kanbanToggle} onPress={() => setTaskViewMode(taskViewMode === 'list' ? 'kanban' : 'list')} activeOpacity={0.74}>
                <MaterialCommunityIcons name={taskViewMode === 'list' ? 'view-dashboard-outline' : 'view-list-outline'} size={18} color={colors.primary} />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.modeCreateButton} onPress={() => openMemberModal('assistance')}><MaterialCommunityIcons name="handshake-outline" size={18} color={colors.white} /><Text style={styles.modeCreateText}>发起协作</Text></TouchableOpacity>
          </View>
        </View>
        <View style={styles.collaborationTabs}>
          {sectionItems.map((item) => <TouchableOpacity key={item.key} style={[styles.collaborationTab, collaborationSection === item.key && styles.collaborationTabActive]} onPress={() => setCollaborationSection(item.key)}><Text style={[styles.collaborationTabText, collaborationSection === item.key && styles.collaborationTabTextActive]}>{item.label}</Text>{item.count > 0 && <Text style={[styles.collaborationTabCount, collaborationSection === item.key && styles.collaborationTabCountActive]}>{item.count}</Text>}</TouchableOpacity>)}
        </View>
        {collaborationSection === 'mine' ? <>
          {renderDocumentCollaborationRail()}
          {renderFilterChips(taskFilters, taskFilter, setTaskFilter)}
          {taskViewMode === 'kanban' ? (
            <KanbanView tasks={activeTasks} usersById={usersById} onOpenTask={openTaskWorkspace} getRequiredSubtaskProgress={getRequiredSubtaskProgress} />
          ) : (
          <View style={styles.listPanel}>
            <View style={styles.listPanelHeader}><Text style={styles.listPanelTitle}>{taskFilters.find((item) => item.key === taskFilter)?.label}</Text><Text style={styles.listPanelMeta}>{filteredTasks.length} 项工作</Text></View>
            {filteredTasks.map(renderTaskRow)}
            {filteredTasks.length === 0 && <View style={styles.emptyState}><MaterialCommunityIcons name="clipboard-check-outline" size={34} color={colors.textSecondary} /><Text style={styles.emptyTitle}>当前分类没有协作</Text><Text style={styles.emptyCaption}>新建协作，或到协助池看看需要支援的工作。</Text></View>}
          </View>
          )}
        </> : <View style={styles.listPanel}>
          <View style={styles.listPanelHeader}><Text style={styles.listPanelTitle}>{currentSection.label}</Text><Text style={styles.listPanelMeta}>{sectionTasks.length} 项</Text></View>
          {sectionTasks.map(renderPoolTask)}
          {sectionTasks.length === 0 && <View style={styles.emptyState}><MaterialCommunityIcons name="account-search-outline" size={34} color={colors.textSecondary} /><Text style={styles.emptyTitle}>{collaborationSection === 'pool' ? '协助池暂时为空' : '还没有申请记录'}</Text><Text style={styles.emptyCaption}>{collaborationSection === 'pool' ? '公开招募的协作会显示在这里。' : '申请加入协助池任务后，可在这里跟踪审批状态。'}</Text></View>}
        </View>}
      </>
    );
  };

  const renderHub = () => (
    <View style={styles.container}>
      {renderHubHeader()}
      <ScrollView
        ref={hubScrollRef}
        style={styles.hubScroll}
        contentContainerStyle={[styles.hubContent, isWide && styles.hubContentWide, { paddingBottom: 118 }]}
        showsVerticalScrollIndicator={false}
      >
        {searchText.trim() ? renderSearchResults() : <>
          {renderPartnerSyncStatus()}
          {renderActionInbox()}
          <View style={styles.segmentedControl}>
            <TouchableOpacity style={[styles.segment, hubMode === 'messages' && styles.segmentActive]} onPress={() => switchHubMode('messages')}>
              <Text style={[styles.segmentText, hubMode === 'messages' && styles.segmentTextActive]}>消息</Text>
              {partnerState.conversations.some((item) => item.unreadCount) && <View style={styles.segmentAlert} />}
            </TouchableOpacity>
            <TouchableOpacity style={[styles.segment, hubMode === 'tasks' && styles.segmentActive]} onPress={() => switchHubMode('tasks')}>
              <Text style={[styles.segmentText, hubMode === 'tasks' && styles.segmentTextActive]}>协作</Text>
              <Text style={[styles.segmentNumber, hubMode === 'tasks' && styles.segmentNumberActive]}>{activeTasks.length}</Text>
            </TouchableOpacity>
          </View>
          {hubMode === 'messages' ? renderMessagesHome() : renderCollaborationHome()}
        </>}
      </ScrollView>
    </View>
  );

  const renderDocumentCollaborationWorkspace = (task) => {
    const document = task.documentCollaboration;
    if (!document?.enabled) return null;
    const typeMeta = getDocumentCollaborationType(document.typeId);
    const completedSections = (document.sections || []).filter((section) => ['done', 'approved'].includes(section.status)).length;
    return (
      <View style={styles.documentWorkspace}>
        <View style={styles.documentWorkspaceHeader}>
          <View style={styles.documentWorkspaceIcon}><MaterialCommunityIcons name={typeMeta.icon} size={20} color={colors.primary} /></View>
          <View style={styles.documentWorkspaceCopy}>
            <Text style={styles.documentWorkspaceTitle}>{document.documentTitle}</Text>
            <Text style={styles.documentWorkspaceMeta}>{document.typeLabel} · {document.versionLabel} · {document.currentStage}</Text>
          </View>
        </View>
        <View style={styles.documentCheckpoint}>
          <MaterialCommunityIcons name="flag-checkered" size={16} color={colors.primary} />
          <Text style={styles.documentCheckpointText}>{document.nextCheckpoint}</Text>
        </View>
        <View style={styles.documentSectionTrack}>
          {(document.sections || []).map((section, index) => {
            const role = (document.roles || []).find((item) => item.key === section.roleKey);
            const active = index <= completedSections;
            return (
              <View key={section.key} style={styles.documentSectionItem}>
                <View style={[styles.documentSectionDot, active && styles.documentSectionDotActive]} />
                <Text style={styles.documentSectionTitle} numberOfLines={2}>{section.title}</Text>
                <Text style={styles.documentSectionRole} numberOfLines={1}>{role?.label || '待分工'}</Text>
              </View>
            );
          })}
        </View>
        <View style={styles.documentRoleGrid}>
          {(document.roles || []).map((role) => {
            const user = role.assigneeId ? usersById[role.assigneeId] : null;
            return (
              <View key={role.key} style={[styles.documentRoleCard, !role.assigneeId && styles.documentRoleCardWaiting]}>
                <Text style={styles.documentRoleLabel}>{role.label}</Text>
                <Text style={styles.documentRoleName}>{user?.name || '待匹配'}</Text>
                <Text style={styles.documentRoleScope} numberOfLines={1}>{role.section}</Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderMessage = (message, linkedTask = null) => {
    if (message.type === 'system') {
      const actionable = linkedTask && /(邀请|验收|逾期|延期|申请|成果|子任务|协作)/.test(message.body);
      if (actionable) {
        return (
          <TouchableOpacity key={message.id} style={styles.taskEventMessage} onPress={() => openTaskWorkspace(linkedTask.id)} activeOpacity={0.74}>
            <View style={styles.taskEventIcon}><MaterialCommunityIcons name="clipboard-text-clock-outline" size={18} color={colors.primary} /></View>
            <View style={styles.taskEventBody}><Text style={styles.taskEventLabel}>任务动态</Text><Text style={styles.taskEventText}>{message.body}</Text></View>
            <MaterialCommunityIcons name="chevron-right" size={19} color={colors.primary} />
          </TouchableOpacity>
        );
      }
      return <Text key={message.id} style={styles.systemMessage}>{message.body}</Text>;
    }
    const mine = message.senderId === CURRENT_PARTNER_USER_ID;
    const sender = usersById[message.senderId];
    const readCount = (message.readBy || []).length;
    const conversationSyncStatus = partnerState.conversations.find((item) => item.id === message.conversationId)?.conversationSyncStatus;
    const deliveryText = mine
      ? message.syncStatus === 'pending'
        ? conversationSyncStatus === 'failed'
          ? '等待会话重试'
          : conversationSyncStatus === 'pending'
            ? '等待会话同步'
            : '同步中'
        : message.syncStatus === 'failed'
          ? '发送失败，点按重试'
          : message.syncStatus === 'local'
            ? '本地保存'
            : readCount > 1 ? '已读' : '已送达'
      : '';
    return (
      <View key={message.id} style={[styles.messageRow, mine && styles.messageRowMine]}>
        {!mine && <Avatar user={sender} size={34} />}
        <View style={styles.messageColumn}>
          {!mine && <Text style={styles.messageSender}>{sender?.name}</Text>}
          <View style={[styles.messageBubble, mine ? styles.messageBubbleMine : styles.messageBubbleOther]}>
            {message.type === 'document' && (
              <View style={styles.attachmentIcon}><MaterialCommunityIcons name="file-document-outline" size={25} color={colors.primary} /></View>
            )}
            {message.type === 'image' && (
              <View style={styles.imagePlaceholder}><MaterialCommunityIcons name="image-outline" size={30} color={colors.primary} /></View>
            )}
            {message.type === 'task' && (
              <MaterialCommunityIcons name="clipboard-check-outline" size={24} color={mine ? colors.white : colors.warning} />
            )}
            <View style={styles.messageTextWrap}>
              <Text style={[styles.messageText, mine && styles.messageTextMine]}>{message.body}</Text>
              {message.meta ? <Text style={[styles.messageMeta, mine && styles.messageMetaMine]}>{message.meta}</Text> : null}
            </View>
          </View>
          {message.syncStatus === 'failed' && mine ? (
            <TouchableOpacity onPress={() => retryMessageSync(message.id)} activeOpacity={0.74}>
              <Text style={[styles.messageTimestamp, styles.messageTimestampMine, styles.messageTimestampFailed]}>
                {formatTime(message.createdAt)} · {deliveryText}
              </Text>
            </TouchableOpacity>
          ) : (
            <Text style={[styles.messageTimestamp, mine && styles.messageTimestampMine, message.syncStatus === 'pending' && styles.messageTimestampPending]}>
              {formatTime(message.createdAt)}{deliveryText ? ` · ${deliveryText}` : ''}
            </Text>
          )}
        </View>
      </View>
    );
  };

  const renderCompactTaskSummary = (task) => {
    const { completed, total, ratio } = getRequiredSubtaskProgress(task);
    const nextAction = getTaskNextAction(task);
    const tone = getToneStyle(nextAction.tone);
    return (
      <TouchableOpacity style={styles.compactTaskSummary} onPress={() => openTaskWorkspace(task.id)} activeOpacity={0.76}>
        <View style={styles.compactTaskTop}>
          <View style={styles.compactTaskIdentity}><MaterialCommunityIcons name="clipboard-check-outline" size={18} color={colors.primary} /><Text style={styles.compactTaskLabel}>关联协作</Text></View>
          <StatusBadge status={task.status} compact />
        </View>
        <Text style={styles.compactTaskTitle} numberOfLines={1}>{task.title}</Text>
        <View style={[styles.compactTaskAction, { backgroundColor: tone.background }]}>
          <MaterialCommunityIcons name={nextAction.icon} size={15} color={tone.color} />
          <Text style={[styles.compactTaskActionText, { color: tone.color }]} numberOfLines={1}>{nextAction.label}</Text>
        </View>
        <View style={styles.compactTaskFooter}>
          <Text style={styles.compactTaskMeta}>{completed}/{total} 项完成 · 截止 {task.deadline}</Text>
          <View style={styles.compactTaskLink}><Text style={styles.compactTaskLinkText}>打开工作台</Text><MaterialCommunityIcons name="arrow-right" size={15} color={colors.primary} /></View>
        </View>
        <View style={styles.compactProgressTrack}><View style={[styles.progressFill, { width: `${ratio * 100}%` }]} /></View>
      </TouchableOpacity>
    );
  };

  const renderTaskWorkspace = (task) => {
    const { completed, total, ratio: progress } = getRequiredSubtaskProgress(task);
    const isRequester = task.requesterId === CURRENT_PARTNER_USER_ID;
    const currentParticipant = task.participants?.find((item) => item.userId === CURRENT_PARTNER_USER_ID && item.active);
    const hasFullAccess = isRequester || currentParticipant?.responseStatus === 'accepted';
    const overdue = isTaskOverdue(task, clockTick);
    const onlineReminderNotifications = (partnerState.notifications || []).filter((item) => (
      item.type === 'partner_online_reminder' && item.taskId === task.id
    ));
    const deadlineReminderNotifications = (partnerState.notifications || []).filter((item) => (
      item.type === 'task_deadline_reminder' && item.taskId === task.id
    ));
    const deadlineReminderOffsets = task.deadlineReminderOffsets || [];
    const candidates = (task.candidateIds || []).map((id) => usersById[id]).filter(Boolean);
    return (
      <View style={styles.workspaceCard}>
        <View style={styles.workspaceHeader}>
          <View style={styles.workspaceLabelRow}>
            <MaterialCommunityIcons name="clipboard-check-outline" size={17} color={colors.warning} />
            <Text style={styles.workspaceLabel}>协作工作台</Text>
          </View>
          <StatusBadge status={task.status} compact />
        </View>
        <Text style={styles.workspaceTitle}>{task.title}</Text>
        <Text style={styles.workspaceDescription}>{hasFullAccess ? task.description : '你收到了一项协作邀请。接受后可查看完整工作说明、资料和协作会话。'}</Text>
        <View style={styles.workspaceMetaRow}>
          <View style={styles.workspaceMetaItem}><MaterialCommunityIcons name="flag-outline" size={15} color={priorityMeta[task.priority]?.color} /><Text style={styles.workspaceMetaText}>{priorityMeta[task.priority]?.label}</Text></View>
          <View style={styles.workspaceMetaItem}><MaterialCommunityIcons name="clock-outline" size={15} color={colors.textSecondary} /><Text style={styles.workspaceMetaText}>{task.deadline}</Text></View>
          {overdue && <View style={styles.workspaceMetaItem}><MaterialCommunityIcons name="alert-circle-outline" size={15} color={colors.error} /><Text style={[styles.workspaceMetaText, { color: colors.error }]}>已逾期</Text></View>}
        </View>
        {hasFullAccess && task.linkedDocuments?.length > 0 && (
          <View style={styles.workspaceLinkedDocuments}>
            <View style={styles.workspaceLinkedHeader}><MaterialCommunityIcons name="file-link-outline" size={18} color={colors.primary} /><Text style={styles.workspaceLinkedLabel}>关联资料</Text></View>
            {task.linkedDocuments.map((document) => (
              <View key={`${task.id}-${document.id}`} style={styles.workspaceLinkedRow}>
                <View style={styles.workspaceLinkedCopy}><Text style={styles.workspaceLinkedTitle} numberOfLines={2}>{document.title}</Text><Text style={styles.workspaceLinkedMeta}>{document.version} · {document.profession} / {document.section}</Text></View>
                <MaterialCommunityIcons name="link-variant" size={18} color={colors.textSecondary} />
              </View>
            ))}
          </View>
        )}
        {hasFullAccess && renderDocumentCollaborationWorkspace(task)}
        <View style={[styles.deadlineReminderStatus, deadlineReminderOffsets.length === 0 && styles.deadlineReminderStatusDisabled]}>
          <View style={styles.deadlineReminderStatusIcon}>
            <MaterialCommunityIcons name={deadlineReminderOffsets.length ? 'bell-check-outline' : 'bell-off-outline'} size={18} color={deadlineReminderOffsets.length ? colors.primary : colors.textSecondary} />
          </View>
          <View style={styles.deadlineReminderStatusBody}>
            <Text style={styles.deadlineReminderStatusTitle}>截止提醒</Text>
            <Text style={styles.deadlineReminderStatusText}>
              {deadlineReminderOffsets.length
                ? `${deadlineReminderOffsets.map(formatDeadlineReminderOffset).join('、')} · ${deadlineReminderNotifications.length ? `已发送 ${deadlineReminderNotifications.length} 次` : '等待发送'}`
                : '未开启自动提醒'}
            </Text>
          </View>
        </View>
        {task.status === 'matching' && isRequester && (
          <View style={styles.matchingPanel}>
            <View style={styles.matchingHeader}>
              <View style={styles.matchingIcon}><MaterialCommunityIcons name="radar" size={21} color={colors.warningText} /></View>
              <View style={styles.matchingHeaderBody}>
                <Text style={styles.matchingTitle}>还没有找到合适的搭子</Text>
                <Text style={styles.matchingCaption}>当前范围：{matchScopeMeta[task.matchScope || 'section'].label} · 所需技能：{task.skillTags.join('、')}</Text>
              </View>
            </View>
            <View style={styles.matchingActions}>
              <TouchableOpacity style={styles.matchingAction} onPress={() => expandMatchScope(task.id)} activeOpacity={0.74}>
                <MaterialCommunityIcons name="arrow-expand-all" size={18} color={colors.primary} />
                <Text style={styles.matchingActionText}>扩大范围</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.matchingAction, task.publishedToPool && styles.matchingActionDone]} onPress={() => !task.publishedToPool && publishToAssistancePool(task.id)} activeOpacity={0.74}>
                <MaterialCommunityIcons name={task.publishedToPool ? 'check-circle-outline' : 'account-search-outline'} size={18} color={task.publishedToPool ? colors.success : colors.primary} />
                <Text style={[styles.matchingActionText, task.publishedToPool && styles.matchingActionTextDone]}>{task.publishedToPool ? '已发协助池' : '发布协助池'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.matchingActionPrimary} onPress={() => openReminderModal(task.id)} activeOpacity={0.78}>
                <MaterialCommunityIcons name="bell-ring-outline" size={18} color={colors.white} />
                <Text style={styles.matchingActionPrimaryText}>提醒上线</Text>
              </TouchableOpacity>
            </View>

            {candidates.length > 0 && (
              <View style={styles.candidateSection}>
                <Text style={styles.candidateSectionTitle}>已上线候选人</Text>
                {candidates.map((user) => {
                  const invited = task.participants?.some((participant) => participant.userId === user.id && participant.active);
                  return (
                    <View key={user.id} style={styles.candidateRow}>
                      <Avatar user={user} size={38} showPresence />
                      <View style={styles.candidateBody}>
                        <Text style={styles.candidateName}>{user.name}</Text>
                        <Text style={styles.candidateMeta}>{getMatchReason(user, task.skillTags)}</Text>
                      </View>
                      <TouchableOpacity style={[styles.inviteButton, invited && styles.inviteButtonDone]} disabled={invited} onPress={() => inviteCandidate(task.id, user.id)}>
                        <Text style={[styles.inviteButtonText, invited && styles.inviteButtonTextDone]}>{invited ? '已邀请' : '邀请加入'}</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            )}

            {onlineReminderNotifications.length > 0 && (
              <View style={styles.reminderSummary}>
                <View style={styles.reminderSummaryHeader}>
                  <Text style={styles.reminderSummaryTitle}>已发送提醒</Text>
                  <Text style={styles.reminderSummaryCount}>{onlineReminderNotifications.length} 人次</Text>
                </View>
                {onlineReminderNotifications.slice(0, 3).map((notification) => {
                  const user = usersById[notification.recipientId];
                  return (
                    <View key={notification.id} style={styles.reminderSummaryRow}>
                      <Text style={styles.reminderSummaryName}>{user?.name}</Text>
                      <Text style={styles.reminderSummaryStatus}>{notification.status === 'came_online' ? '已上线' : notification.status === 'opened' ? '已查看' : formatTime(notification.sentAt)}</Text>
                    </View>
                  );
                })}
              </View>
            )}

            {(task.activityLog || task.matchingActivities || []).length > 0 && (
              <View style={styles.matchingTimeline}>
                <Text style={styles.matchingTimelineTitle}>匹配动态</Text>
                {(task.activityLog || task.matchingActivities).slice(0, 4).map((activity) => (
                  <View key={activity.id} style={styles.matchingTimelineRow}>
                    <View style={styles.matchingTimelineDot} />
                    <View style={styles.matchingTimelineBody}>
                      <Text style={styles.matchingTimelineText}>{activity.text}</Text>
                      <Text style={styles.matchingTimelineTime}>{formatTime(activity.createdAt)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
        <View style={styles.workflowSection}>
          <View style={styles.workflowSectionHeader}>
            <Text style={styles.workflowSectionTitle}>成员响应</Text>
            <Text style={styles.workflowSectionMeta}>{task.participants.filter((item) => item.active && item.responseStatus === 'accepted').length}/{task.participants.filter((item) => item.active).length} 已接受</Text>
          </View>
          {task.participants.filter((item) => item.active).map((participant) => {
            const user = usersById[participant.userId];
            const responseMeta = participantResponseMeta[participant.responseStatus];
            return (
              <View key={`${task.id}-${participant.userId}`} style={styles.participantRow}>
                <Avatar user={user} size={34} />
                <View style={styles.participantBody}>
                  <Text style={styles.participantName}>{user?.name}</Text>
                  <Text style={styles.participantRole}>{participantRoleMeta[participant.role]?.label}{participant.replacementForUserId ? ' · 替补' : ''}</Text>
                </View>
                <View style={[styles.participantStatus, { backgroundColor: responseMeta?.background || colors.surfaceMuted }]}><Text style={[styles.participantStatusText, { color: responseMeta?.color || colors.textSecondary }]}>{responseMeta?.label}</Text></View>
                {isRequester && participant.userId !== CURRENT_PARTNER_USER_ID && participant.responseStatus === 'pending' && (
                  <View style={styles.participantRecoveryActions}>
                    <TouchableOpacity onPress={() => recordParticipantResponse(task.id, participant.userId, 'accepted')}><Text style={styles.participantRecoveryText}>标记接受</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => recordParticipantResponse(task.id, participant.userId, 'declined')}><Text style={[styles.participantRecoveryText, { color: colors.error }]}>标记拒绝</Text></TouchableOpacity>
                  </View>
                )}
                {isRequester && participant.role === 'required' && participant.responseStatus === 'declined' && (
                  <View style={styles.participantRecoveryActions}>
                    <TouchableOpacity onPress={() => openReplacementPicker(task.id, participant.userId)}><Text style={styles.participantRecoveryText}>替补</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => setParticipantRole(task.id, participant.userId, 'optional')}><Text style={styles.participantRecoveryText}>转候选</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => waiveParticipantSlot(task.id, participant.userId)}><Text style={[styles.participantRecoveryText, { color: colors.error }]}>放弃</Text></TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {currentParticipant?.responseStatus === 'pending' && !isRequester && (
          <View style={styles.workspaceActions}>
            <TouchableOpacity style={styles.secondaryTaskButton} onPress={() => respondToTask(task.id, 'declined')}><Text style={styles.secondaryTaskButtonText}>暂不参与</Text></TouchableOpacity>
            <TouchableOpacity style={styles.primaryTaskButton} onPress={() => respondToTask(task.id, 'accepted')}><Text style={styles.primaryTaskButtonText}>接受协作</Text></TouchableOpacity>
          </View>
        )}

        {hasFullAccess && (
          <View style={styles.workflowSection}>
            <View style={styles.workflowSectionHeader}>
              <Text style={styles.workflowSectionTitle}>子任务与分工</Text>
              {isRequester && task.status !== 'completed' && <TouchableOpacity onPress={() => openTaskAction('subtask', task)}><Text style={styles.workflowAddText}>新增子任务</Text></TouchableOpacity>}
            </View>
            <View style={styles.workspaceProgressRow}>
              <Text style={styles.workspaceProgressText}>必需工作进度</Text>
              <Text style={styles.workspaceProgressText}>{completed}/{total}</Text>
            </View>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress * 100}%` }]} /></View>
            <View style={styles.subtaskList}>
              {task.subtasks.map((subtask) => {
                const canUpdate = task.status === 'in_progress' && (isRequester || subtask.assigneeId === CURRENT_PARTNER_USER_ID);
                const deliverableCount = subtask.deliverableIds?.length || 0;
                return (
                  <View key={subtask.id} style={styles.subtaskRow}>
                    <TouchableOpacity style={styles.subtaskStatusButton} disabled={!canUpdate} onPress={() => updateSubtaskStatus(task.id, subtask.id)}>
                      <MaterialCommunityIcons name={subtask.status === 'completed' ? 'checkbox-marked-circle' : subtask.status === 'rework' ? 'alert-circle-outline' : 'checkbox-blank-circle-outline'} size={22} color={subtask.status === 'completed' ? colors.success : subtask.status === 'rework' ? colors.error : colors.textTertiary} />
                    </TouchableOpacity>
                    <View style={styles.subtaskBody}>
                      <View style={styles.subtaskTitleRow}><Text style={[styles.subtaskTitle, subtask.status === 'completed' && styles.checkTextDone]}>{subtask.title}</Text>{subtask.required !== false && <Text style={styles.requiredTag}>必需</Text>}</View>
                      <Text style={styles.subtaskMeta}>{usersById[subtask.assigneeId]?.name || '待分工'} · {subtaskStatusMeta[subtask.status]?.label} · {deliverableCount} 项成果</Text>
                    </View>
                    {task.status !== 'completed' && <TouchableOpacity style={styles.subtaskUpload} onPress={() => uploadDeliverable(task.id, subtask.id)}><MaterialCommunityIcons name="upload-outline" size={18} color={colors.primary} /></TouchableOpacity>}
                  </View>
                );
              })}
            </View>
            <View style={styles.deliverableHeader}><Text style={styles.deliverableTitle}>成果 {task.deliverables.length}</Text>{task.status !== 'completed' && <TouchableOpacity onPress={() => uploadDeliverable(task.id)}><Text style={styles.workflowAddText}>上传成果</Text></TouchableOpacity>}</View>
            {task.deliverables.length === 0 ? <Text style={styles.emptyInlineText}>尚未上传成果，至少上传一项后才能发起验收。</Text> : task.deliverables.slice(-3).map((deliverable) => (
              <View key={deliverable.id} style={styles.deliverableRow}><MaterialCommunityIcons name="file-check-outline" size={18} color={colors.primary} /><Text style={styles.deliverableName} numberOfLines={1}>{deliverable.name}</Text><Text style={styles.deliverableUploader}>{usersById[deliverable.uploadedBy]?.name}</Text></View>
            ))}
          </View>
        )}

        {hasFullAccess && task.changeRequests?.length > 0 && (
          <View style={styles.workflowSection}>
            <View style={styles.workflowSectionHeader}><Text style={styles.workflowSectionTitle}>变更记录</Text><Text style={styles.workflowSectionMeta}>{task.changeRequests.length} 条</Text></View>
            {task.changeRequests.slice(0, 4).map((change) => (
              <View key={change.id} style={styles.changeRow}>
                <View style={styles.changeBody}><Text style={styles.changeTitle}>{change.type === 'deadline_extension' ? '延期申请' : '任务变更'} · {change.proposedValue}</Text><Text style={styles.changeReason}>{change.reason}</Text></View>
                {isRequester && change.status === 'pending' ? <View style={styles.changeActions}><TouchableOpacity onPress={() => resolveChangeRequest(task.id, change.id, 'rejected')}><Text style={styles.changeReject}>拒绝</Text></TouchableOpacity><TouchableOpacity onPress={() => resolveChangeRequest(task.id, change.id, 'approved')}><Text style={styles.changeApprove}>批准</Text></TouchableOpacity></View> : <Text style={styles.changeStatus}>{change.status === 'approved' ? '已批准' : change.status === 'rejected' ? '已拒绝' : change.status === 'applied' ? '已生效' : '待审批'}</Text>}
              </View>
            ))}
          </View>
        )}

        {hasFullAccess && !['completed', 'cancelled'].includes(task.status) && (
          <TouchableOpacity style={styles.extensionButton} onPress={() => openTaskAction('extension', task)}><MaterialCommunityIcons name="calendar-clock-outline" size={17} color={colors.primary} /><Text style={styles.extensionButtonText}>申请延期</Text></TouchableOpacity>
        )}
        {['pending', 'matching'].includes(task.status) && isRequester && (
          <TouchableOpacity style={styles.cancelTaskButton} onPress={() => confirmCancelTask(task.id)}>
            <Text style={styles.cancelTaskButtonText}>取消协助邀请</Text>
          </TouchableOpacity>
        )}
        {task.status === 'in_progress' && currentParticipant?.role === 'required' && currentParticipant.responseStatus === 'accepted' && (
          <TouchableOpacity style={[styles.primaryTaskButtonFull, !canSubmitForAcceptance(task, CURRENT_PARTNER_USER_ID) && styles.formSubmitDisabled]} onPress={() => submitForAcceptance(task.id)}>
            <Text style={styles.primaryTaskButtonText}>发起成果验收</Text>
          </TouchableOpacity>
        )}
        {task.status === 'awaiting_confirmation' && isRequester && (
          <View style={styles.workspaceActions}>
            <TouchableOpacity style={styles.secondaryTaskButton} onPress={() => returnTaskForRework(task.id)}><Text style={styles.secondaryTaskButtonText}>退回完善</Text></TouchableOpacity>
            <TouchableOpacity style={styles.primaryTaskButton} onPress={() => updateTaskStatus(task.id, 'completed', `${currentUser.name}确认协作完成。`)}><Text style={styles.primaryTaskButtonText}>确认完成</Text></TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const renderChat = () => {
    const conversation = partnerState.conversations.find((item) => item.id === route.conversationId);
    if (!conversation) return renderHub();
    const messages = messagesByConversation[conversation.id] || [];
    const task = conversation.taskId ? taskById[conversation.taskId] : null;
    const canAccessConversation = !task || conversation.memberIds.includes(CURRENT_PARTNER_USER_ID);
    const directUser = getConversationAvatarUser(conversation);
    return (
      <KeyboardAvoidingView style={styles.chatPage} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.chatHeader, { paddingTop: Math.max(insets.top, 18) + 5 }] }>
          <TouchableOpacity style={styles.chatHeaderButton} onPress={() => setRoute({ name: 'hub' })} activeOpacity={0.72}>
            <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.chatHeaderIdentity}>
            <Text style={styles.chatHeaderTitle} numberOfLines={1}>{getConversationTitle(conversation)}</Text>
            <Text style={styles.chatHeaderMeta} numberOfLines={1}>
              {directUser ? `${presenceMeta[directUser.presence].label} · ${directUser.role}` : `${conversation.memberIds.length} 位成员${task ? ' · 工作协助' : ''}`}
            </Text>
          </View>
          <TouchableOpacity style={styles.chatHeaderButton} onPress={() => openConversationSettings(conversation.id)} activeOpacity={0.72}>
            <MaterialCommunityIcons name="dots-horizontal" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={messageScrollRef}
          style={styles.messageScroll}
          contentContainerStyle={[styles.messageContent, isWide && styles.messageContentWide]}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => messageScrollRef.current?.scrollToEnd?.({ animated: false })}
        >
          {task && renderCompactTaskSummary(task)}
          {canAccessConversation && <Text style={styles.timelineLabel}>今天</Text>}
          {canAccessConversation && messages.map((message) => renderMessage(message, task))}
          {!canAccessConversation && <View style={styles.lockedConversation}><MaterialCommunityIcons name="shield-lock-outline" size={20} color={colors.textSecondary} /><Text style={styles.lockedConversationText}>接受邀请后将加入协作会话并获得完整资料权限。</Text></View>}
        </ScrollView>

        {canAccessConversation && task?.status !== 'completed' && <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }] }>
          <View style={styles.composerTools}>
            <TouchableOpacity style={styles.composerTool} onPress={() => notify('语音通话', '入口已保留，真实通话能力待接入。')}><MaterialCommunityIcons name="phone-outline" size={21} color={colors.textSecondary} /></TouchableOpacity>
            <TouchableOpacity style={styles.composerTool} onPress={() => notify('视频通话', '入口已保留，真实视频能力待接入。')}><MaterialCommunityIcons name="video-outline" size={22} color={colors.textSecondary} /></TouchableOpacity>
            <TouchableOpacity style={styles.composerTool} onPress={pickImage}><MaterialCommunityIcons name="image-outline" size={22} color={colors.textSecondary} /></TouchableOpacity>
            <TouchableOpacity style={styles.composerTool} onPress={pickDocument}><MaterialCommunityIcons name="paperclip" size={22} color={colors.textSecondary} /></TouchableOpacity>
          </View>
          <View style={styles.composerInputRow}>
            <TextInput
              value={messageText}
              onChangeText={handleMessageTextChange}
              placeholder="输入消息或补充工作进展"
              placeholderTextColor={colors.textTertiary}
              multiline
              style={styles.composerInput}
              onSubmitEditing={() => sendMessage()}
            />
            <TouchableOpacity style={[styles.sendButton, !messageText.trim() && styles.sendButtonDisabled]} onPress={() => sendMessage()} disabled={!messageText.trim()} activeOpacity={0.8}>
              <MaterialCommunityIcons name="send" size={19} color={colors.white} />
            </TouchableOpacity>
          </View>
        </View>}
      </KeyboardAvoidingView>
    );
  };

  const renderTaskPage = () => {
    const task = taskById[route.taskId];
    if (!task) return renderHub();
    return (
      <View style={styles.taskPage}>
        <View style={[styles.taskPageHeader, { paddingTop: Math.max(insets.top, 18) + 5 }] }>
          <TouchableOpacity style={styles.chatHeaderButton} onPress={() => setRoute({ name: 'hub' })} activeOpacity={0.72}>
            <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.taskPageHeaderBody}><Text style={styles.taskPageHeaderTitle} numberOfLines={1}>协作工作台</Text><Text style={styles.taskPageHeaderMeta} numberOfLines={1}>{task.title}</Text></View>
          <TouchableOpacity style={styles.taskDiscussionButton} onPress={() => openTaskDiscussion(task)} activeOpacity={0.72}>
            <MaterialCommunityIcons name="message-text-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>
        <ScrollView key={`task-${task.id}`} ref={taskPageScrollRef} style={styles.taskPageScroll} contentContainerStyle={[styles.taskPageContent, isWide && styles.messageContentWide, { paddingBottom: Math.max(insets.bottom, 20) + 22 }]} showsVerticalScrollIndicator={false}>
          {route.target && route.target !== 'overview' && (
            <View style={styles.taskPageContext}><MaterialCommunityIcons name="navigation-variant-outline" size={16} color={colors.primary} /><Text style={styles.taskPageContextText}>已从待办进入，相关处理项已在工作台中展开显示。</Text></View>
          )}
          {renderTaskWorkspace(task)}
          <TouchableOpacity style={styles.openDiscussionFull} onPress={() => openTaskDiscussion(task)}><MaterialCommunityIcons name="message-text-outline" size={19} color={colors.primary} /><Text style={styles.openDiscussionFullText}>进入协作讨论</Text></TouchableOpacity>
        </ScrollView>
      </View>
    );
  };

  const renderSheet = () => {
    if (selectedUser) {
      const meta = presenceMeta[selectedUser.presence];
      return (
        <Modal transparent visible animationType="fade" onRequestClose={() => setSelectedUser(null)}>
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setSelectedUser(null)}>
            <TouchableOpacity style={styles.profileSheet} activeOpacity={1} onPress={() => {}}>
              <View style={styles.sheetHandle} />
              <View style={styles.profileTop}>
                <Avatar user={selectedUser} size={66} showPresence />
                <View style={styles.profileIdentity}>
                  <Text style={styles.profileName}>{selectedUser.name}</Text>
                  <Text style={styles.profileRole}>{selectedUser.role}</Text>
                  <View style={[styles.profilePresence, { backgroundColor: meta.background }] }><Text style={[styles.profilePresenceText, { color: meta.color }]}>{meta.label}</Text></View>
                </View>
              </View>
              <Text style={styles.profileOrg}>{selectedUser.profession} · {selectedUser.section}</Text>
              <View style={styles.skillWrap}>{selectedUser.skills.map((skill) => <View key={skill} style={styles.skillChip}><Text style={styles.skillText}>{skill}</Text></View>)}</View>
              <View style={styles.profileActions}>
                <TouchableOpacity style={styles.profileSecondaryAction} onPress={() => openMemberModal('assistance', selectedUser.id)}><MaterialCommunityIcons name="handshake-outline" size={20} color={colors.primary} /><Text style={styles.profileSecondaryText}>请TA协助</Text></TouchableOpacity>
                <TouchableOpacity style={styles.profilePrimaryAction} onPress={() => startDirectConversation(selectedUser.id)}><MaterialCommunityIcons name="message-text-outline" size={20} color={colors.white} /><Text style={styles.profilePrimaryText}>发起聊天</Text></TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      );
    }

    if (modal === 'conversationSettings') {
      const conversation = partnerState.conversations.find((item) => item.id === selectedConversationId);
      if (!conversation) return null;
      const closeSettings = () => { setModal(null); setSelectedConversationId(null); };
      const preferenceItems = [
        { key: 'pinned', icon: conversation.pinned ? 'pin-off-outline' : 'pin-outline', title: conversation.pinned ? '取消置顶' : '置顶会话', caption: '置顶会话始终排在消息列表前面' },
        { key: 'muted', icon: conversation.muted ? 'bell-outline' : 'bell-off-outline', title: conversation.muted ? '恢复消息提醒' : '消息免打扰', caption: '保留未读状态，但不突出提醒' },
      ];
      return (
        <Modal transparent visible animationType="slide" onRequestClose={closeSettings}>
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={closeSettings}>
            <TouchableOpacity style={[styles.conversationSettingsSheet, { paddingBottom: Math.max(insets.bottom, 14) }]} activeOpacity={1} onPress={() => {}}>
              <View style={styles.sheetHandle} />
              <View style={styles.conversationSettingsHeader}><View><Text style={styles.formTitle}>会话设置</Text><Text style={styles.formCaption} numberOfLines={1}>{getConversationTitle(conversation)}</Text></View><TouchableOpacity style={styles.formClose} onPress={closeSettings}><MaterialCommunityIcons name="close" size={21} color={colors.textSecondary} /></TouchableOpacity></View>
              <View style={styles.conversationSettingsList}>
                {preferenceItems.map((item) => (
                  <TouchableOpacity key={item.key} style={styles.conversationSettingRow} onPress={() => updateConversationPreference(conversation.id, { [item.key]: !conversation[item.key] })}>
                    <View style={styles.conversationSettingIcon}><MaterialCommunityIcons name={item.icon} size={21} color={colors.primary} /></View>
                    <View style={styles.conversationSettingBody}><Text style={styles.conversationSettingTitle}>{item.title}</Text><Text style={styles.conversationSettingCaption}>{item.caption}</Text></View>
                    <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
                  </TouchableOpacity>
                ))}
                {conversation.draft?.trim() ? <TouchableOpacity style={styles.conversationSettingRow} onPress={() => { updateConversationPreference(conversation.id, { draft: '' }); if (route.conversationId === conversation.id) setMessageText(''); }}><View style={styles.conversationSettingIcon}><MaterialCommunityIcons name="text-box-remove-outline" size={21} color={colors.primary} /></View><View style={styles.conversationSettingBody}><Text style={styles.conversationSettingTitle}>清除草稿</Text><Text style={styles.conversationSettingCaption} numberOfLines={1}>{conversation.draft}</Text></View><MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} /></TouchableOpacity> : null}
                <TouchableOpacity style={styles.conversationSettingRow} onPress={() => { if (conversation.archived) { updateConversationPreference(conversation.id, { archived: false }); closeSettings(); } else { confirmArchiveConversation(conversation.id); } }}>
                  <View style={[styles.conversationSettingIcon, styles.conversationSettingArchive]}><MaterialCommunityIcons name="archive-outline" size={21} color={colors.textSecondary} /></View>
                  <View style={styles.conversationSettingBody}><Text style={styles.conversationSettingTitle}>{conversation.archived ? '移出归档' : '归档会话'}</Text><Text style={styles.conversationSettingCaption}>{conversation.archived ? '恢复到消息首页' : '从首页隐藏，历史消息仍然保留'}</Text></View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      );
    }

    if (modal === 'peoplePicker') {
      const chatPurpose = peoplePickerPurpose === 'chat';
      const replacementPurpose = peoplePickerPurpose === 'replacement';
      const selectedNames = selectedMembers.map((id) => usersById[id]?.name).filter(Boolean);
      const actionLabel = replacementPurpose
        ? selectedMembers.length ? `邀请${selectedNames[0]}作为替补` : '请选择一位替补成员'
        : chatPurpose
        ? selectedMembers.length === 0
          ? '选择人员后发起聊天'
          : selectedMembers.length === 1
            ? `与${selectedNames[0]}发起聊天`
            : `下一步：设置群聊 (${selectedMembers.length}人)`
        : selectedMembers.length
          ? `下一步：填写协作 (${selectedMembers.length}人)`
          : '未选人员，继续填写任务';
      return (
        <Modal transparent visible animationType="slide" onRequestClose={closePeopleFlow}>
          <View style={styles.formModalBackdrop}>
            <TouchableOpacity style={styles.formModalDismiss} activeOpacity={1} onPress={closePeopleFlow} />
            <View style={[styles.peopleSheet, { paddingBottom: Math.max(insets.bottom, 12) }] }>
              <View style={styles.sheetHandle} />
              <View style={styles.formHeader}>
                <View style={styles.peopleHeaderCopy}>
                  <View style={styles.peoplePurposeRow}>
                    <View style={styles.peoplePurposeIcon}>
                      <MaterialCommunityIcons name={chatPurpose ? 'message-text-outline' : 'handshake-outline'} size={18} color={colors.primary} />
                    </View>
                    <Text style={styles.peopleStep}>第 1 步，共 2 步</Text>
                  </View>
                  <Text style={styles.formTitle}>{replacementPurpose ? '邀请替补成员' : chatPurpose ? '选择聊天对象' : '选择协作搭子'}</Text>
                  <Text style={styles.formCaption}>{replacementPurpose ? '替补将作为必需成员重新等待响应' : '按组织层级查找，也可直接搜索人员'}</Text>
                </View>
                <TouchableOpacity style={styles.formClose} onPress={closePeopleFlow}><MaterialCommunityIcons name="close" size={21} color={colors.textSecondary} /></TouchableOpacity>
              </View>

              <View style={styles.peopleSearchBox}>
                <MaterialCommunityIcons name="magnify" size={20} color={colors.textSecondary} />
                <TextInput
                  value={peopleSearchText}
                  onChangeText={setPeopleSearchText}
                  placeholder="搜索姓名、岗位、技能或科室"
                  placeholderTextColor={colors.textTertiary}
                  style={styles.peopleSearchInput}
                />
                {peopleSearchText ? (
                  <TouchableOpacity onPress={() => setPeopleSearchText('')}>
                    <MaterialCommunityIcons name="close-circle" size={18} color={colors.textTertiary} />
                  </TouchableOpacity>
                ) : null}
              </View>

              <View style={styles.peopleQuickEntries}>
                <TouchableOpacity
                  style={[styles.peopleQuickEntry, peoplePath.level === 'recent' && styles.peopleQuickEntryActive]}
                  onPress={() => { setPeopleSearchText(''); setPeoplePath({ level: 'recent', profession: null, section: null }); }}
                >
                  <MaterialCommunityIcons name="history" size={17} color={colors.primary} />
                  <View><Text style={styles.peopleQuickLabel}>最近</Text><Text style={styles.peopleQuickMeta}>{recentContacts.length} 人</Text></View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.peopleQuickEntry, peoplePath.level === 'section' && peoplePath.profession === userDepartment && peoplePath.section === userSection && styles.peopleQuickEntryActive]}
                  onPress={() => { setPeopleSearchText(''); setPeoplePath({ level: 'section', profession: userDepartment, section: userSection }); }}
                >
                  <MaterialCommunityIcons name="account-group-outline" size={17} color={colors.primary} />
                  <View><Text style={styles.peopleQuickLabel}>本科室</Text><Text style={styles.peopleQuickMeta}>{peopleQuickStats.section} 人</Text></View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.peopleQuickEntry, peoplePath.level === 'profession' && peoplePath.profession === userDepartment && styles.peopleQuickEntryActive]}
                  onPress={() => { setPeopleSearchText(''); setPeoplePath({ level: 'profession', profession: userDepartment, section: null }); }}
                >
                  <MaterialCommunityIcons name="office-building-outline" size={17} color={colors.primary} />
                  <View><Text style={styles.peopleQuickLabel}>本专业</Text><Text style={styles.peopleQuickMeta}>{peopleQuickStats.profession} 科室</Text></View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.peopleQuickEntry, peoplePath.level === 'company' && styles.peopleQuickEntryActive]}
                  onPress={() => { setPeopleSearchText(''); setPeoplePath({ level: 'company', profession: null, section: null }); }}
                >
                  <MaterialCommunityIcons name="domain" size={17} color={colors.primary} />
                  <View><Text style={styles.peopleQuickLabel}>全公司</Text><Text style={styles.peopleQuickMeta}>{peopleQuickStats.company} 专业</Text></View>
                </TouchableOpacity>
              </View>

              {!peopleSearchText.trim() && (
                <View style={styles.peopleBreadcrumb}>
                  {peoplePath.level === 'recent' ? <Text style={styles.peopleBreadcrumbCurrent}>最近联系人</Text> : <TouchableOpacity onPress={() => setPeoplePath({ level: 'company', profession: null, section: null })}><Text style={styles.peopleBreadcrumbLink}>全公司</Text></TouchableOpacity>}
                  {peoplePath.profession && (
                    <><MaterialCommunityIcons name="chevron-right" size={16} color={colors.textTertiary} /><TouchableOpacity onPress={() => setPeoplePath({ level: 'profession', profession: peoplePath.profession, section: null })}><Text style={styles.peopleBreadcrumbLink}>{peoplePath.profession}</Text></TouchableOpacity></>
                  )}
                  {peoplePath.level === 'section' && peoplePath.section && (
                    <><MaterialCommunityIcons name="chevron-right" size={16} color={colors.textTertiary} /><Text style={styles.peopleBreadcrumbCurrent} numberOfLines={1}>{peoplePath.section}</Text></>
                  )}
                </View>
              )}

              <ScrollView style={styles.peopleDirectoryScroll} contentContainerStyle={styles.peopleDirectoryContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {renderPeopleDirectory()}
              </ScrollView>

              <View style={styles.peopleSelectionBar}>
                <View style={styles.peopleSelectionHeader}>
                  <Text style={styles.peopleSelectionTitle}>{selectedMembers.length ? `已选 ${selectedMembers.length} 人` : '选择结果'}</Text>
                  {selectedMembers.length > 0 && <TouchableOpacity onPress={() => { setSelectedMembers([]); setSelectedMemberRoles({}); }}><Text style={styles.peopleClearText}>清空</Text></TouchableOpacity>}
                </View>
                {renderSelectedPeople(true)}
                {!chatPurpose && !replacementPurpose && selectedMembers.length === 0 && (
                  <Text style={styles.peopleNoMatchHint}>没有合适人选也可以继续，任务将以“待匹配”状态创建。</Text>
                )}
                <TouchableOpacity
                  style={[styles.formSubmit, (chatPurpose || replacementPurpose) && selectedMembers.length === 0 && styles.formSubmitDisabled]}
                  disabled={(chatPurpose || replacementPurpose) && selectedMembers.length === 0}
                  onPress={continueFromPeoplePicker}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name={chatPurpose ? 'message-arrow-right-outline' : 'arrow-right'} size={20} color={colors.white} />
                  <Text style={styles.formSubmitText}>{actionLabel}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      );
    }

    if (modal === 'reminder') {
      const task = taskById[reminderTaskId];
      const rankedOffline = [...offlineColleagues].sort((a, b) => {
        const score = (user) => {
          const skillScore = task?.skillTags.some((skill) => user.skills?.some((item) => item.includes(skill) || skill.includes(item))) ? 4 : 0;
          const sectionScore = user.section === userSection ? 2 : user.profession === userDepartment ? 1 : 0;
          return skillScore + sectionScore;
        };
        return score(b) - score(a);
      });
      return (
        <Modal transparent visible animationType="slide" onRequestClose={() => setModal(null)}>
          <View style={styles.formModalBackdrop}>
            <TouchableOpacity style={styles.formModalDismiss} activeOpacity={1} onPress={() => setModal(null)} />
            <View style={[styles.formSheet, { paddingBottom: Math.max(insets.bottom, 16) }] }>
              <View style={styles.sheetHandle} />
              <View style={styles.formHeader}>
                <View>
                  <Text style={styles.formTitle}>提醒离线搭子</Text>
                  <Text style={styles.formCaption}>按技能与组织关系推荐，最多选择 3 人</Text>
                </View>
                <TouchableOpacity style={styles.formClose} onPress={() => setModal(null)}><MaterialCommunityIcons name="close" size={21} color={colors.textSecondary} /></TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.notificationDraft}>
                  <View style={styles.notificationDraftTop}>
                    <View style={styles.notificationAppIcon}><MaterialCommunityIcons name="handshake" size={18} color={colors.white} /></View>
                    <Text style={styles.notificationAppName}>搭子 · 通知预览</Text>
                    <Text style={styles.notificationNow}>现在</Text>
                  </View>
                  <Text style={styles.notificationDraftTitle}>有人正在寻找工作搭子</Text>
                  <Text style={styles.notificationDraftBody}>{currentUser.name}正在寻找“{task?.skillTags?.[0] || '相关专业'}”搭子，邀请你上线查看「{task?.title}」。</Text>
                  <Text style={styles.notificationDraftMeta}>截止：{task?.deadline}</Text>
                </View>

                <View style={styles.reminderPickerHeader}>
                  <Text style={styles.formLabel}>推荐离线同事</Text>
                  <Text style={styles.formSelectionCount}>已选 {selectedReminderUsers.length}/3</Text>
                </View>
                <View style={styles.memberPicker}>
                  {rankedOffline.map((user) => {
                    const selected = selectedReminderUsers.includes(user.id);
                    const cooldown = getReminderCooldown(partnerState.notifications, task.id, user.id, clockTick);
                    return (
                      <TouchableOpacity
                        key={user.id}
                        style={[styles.reminderCandidate, selected && styles.memberChoiceSelected, cooldown.coolingDown && styles.reminderCandidateDisabled]}
                        disabled={cooldown.coolingDown}
                        onPress={() => toggleReminderSelection(user.id)}
                        activeOpacity={0.74}
                      >
                        <Avatar user={user} size={42} showPresence />
                        <View style={styles.memberChoiceBody}>
                          <View style={styles.reminderCandidateNameRow}>
                            <Text style={styles.memberChoiceName}>{user.name}</Text>
                            <Text style={styles.matchReason}>{getMatchReason(user, task.skillTags)}</Text>
                          </View>
                          <Text style={styles.memberChoiceMeta} numberOfLines={1}>{user.section} · {user.role}</Text>
                          {cooldown.coolingDown && <Text style={styles.cooldownText}>{formatCooldown(cooldown.remainingMs)}</Text>}
                        </View>
                        <MaterialCommunityIcons name={cooldown.coolingDown ? 'timer-sand' : selected ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'} size={22} color={cooldown.coolingDown ? colors.textTertiary : selected ? colors.primary : colors.textTertiary} />
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TouchableOpacity style={[styles.formSubmit, selectedReminderUsers.length === 0 && styles.formSubmitDisabled]} disabled={selectedReminderUsers.length === 0} onPress={sendReminderNotifications} activeOpacity={0.8}>
                  <MaterialCommunityIcons name="bell-ring-outline" size={20} color={colors.white} />
                  <Text style={styles.formSubmitText}>发送提醒</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </Modal>
      );
    }

    if (modal === 'notificationPreview') {
      const records = notificationPreviewIds.map((id) => partnerState.notifications.find((item) => item.id === id)).filter(Boolean);
      return (
        <Modal transparent visible animationType="fade" onRequestClose={() => setModal(null)}>
          <View style={styles.notificationPreviewBackdrop}>
            <View style={styles.notificationPreviewSheet}>
              <View style={styles.notificationPreviewHeader}>
                <View>
                  <Text style={styles.formTitle}>提醒已发送</Text>
                  <Text style={styles.formCaption}>可在这里查看收件人通知状态并登记上线</Text>
                </View>
                <TouchableOpacity style={styles.formClose} onPress={() => setModal(null)}><MaterialCommunityIcons name="close" size={21} color={colors.textSecondary} /></TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false}>
                {records.map((notification) => {
                  const user = usersById[notification.recipientId];
                  const hasFailedNotificationSync = notificationSyncStats?.failedNotificationIds?.has(notification.id);
                  const hasPendingNotificationSync = notificationSyncStats?.pendingNotificationIds?.has(notification.id);
                  return (
                    <View key={notification.id} style={styles.phoneNotificationCard}>
                      <View style={styles.notificationDraftTop}>
                        <View style={styles.notificationAppIcon}><MaterialCommunityIcons name="handshake" size={18} color={colors.white} /></View>
                        <Text style={styles.notificationAppName}>搭子</Text>
                        <Text style={styles.notificationNow}>现在</Text>
                      </View>
                      <Text style={styles.notificationRecipient}>发送给 {user?.name}</Text>
                      <Text style={styles.notificationDraftTitle}>{notification.title}</Text>
                      <Text style={styles.notificationDraftBody}>{notification.summary}</Text>
                      <View style={styles.notificationStatusRow}>
                        <View style={[styles.notificationStateBadge, { backgroundColor: notificationStateMeta[notification.status].background }] }>
                          <View style={[styles.notificationStateDot, { backgroundColor: notificationStateMeta[notification.status].color }]} />
                          <Text style={[styles.notificationStateText, { color: notificationStateMeta[notification.status].color }]}>{notificationStateMeta[notification.status].label}</Text>
                        </View>
                        <Text style={[styles.notificationStatusText, hasFailedNotificationSync && styles.notificationStatusTextFailed]}>
                          {hasFailedNotificationSync
                            ? '提醒同步失败，可在顶部重试'
                            : hasPendingNotificationSync
                              ? '提醒正在同步'
                              : notification.status === 'came_online' ? '对方已上线' : notification.status === 'opened' ? '对方已查看通知' : '等待对方查看'}
                        </Text>
                        {hasFailedNotificationSync && <Text style={styles.notificationSyncBadgeFailed}>失败</Text>}
                        {!hasFailedNotificationSync && hasPendingNotificationSync && <Text style={styles.notificationSyncBadgePending}>同步中</Text>}
                      </View>
                      <View style={styles.notificationPreviewActions}>
                        <TouchableOpacity style={styles.notificationPreviewSecondary} onPress={() => openNotificationTaskPreview(notification.id)}>
                          <Text style={styles.notificationPreviewSecondaryText}>{notification.status === 'sent' ? '打开通知' : '查看任务预览'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.notificationPreviewPrimary, notification.status === 'came_online' && styles.notificationPreviewPrimaryDone]} disabled={notification.status === 'came_online'} onPress={() => markReminderRecipientOnline(notification.id)}>
                          <Text style={styles.notificationPreviewPrimaryText}>{notification.status === 'came_online' ? '已上线' : '标记上线'}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
              <TouchableOpacity style={styles.previewDoneButton} onPress={() => setModal(null)}><Text style={styles.previewDoneButtonText}>返回协作工作台</Text></TouchableOpacity>
            </View>
          </View>
        </Modal>
      );
    }

    if (modal === 'recipientTaskPreview') {
      const notification = partnerState.notifications.find((item) => item.id === openedNotificationId);
      const task = taskById[notification?.taskId];
      const recipient = usersById[notification?.recipientId];
      if (!notification || !task || !recipient) return null;
      return (
        <Modal transparent visible animationType="slide" onRequestClose={() => setModal('notificationPreview')}>
          <View style={styles.recipientPreviewBackdrop}>
            <View style={[styles.recipientPreviewSheet, { paddingBottom: Math.max(insets.bottom, 18) }] }>
              <View style={styles.sheetHandle} />
              <View style={styles.recipientDeviceBar}>
                <View style={styles.recipientDeviceIdentity}>
                  <Avatar user={recipient} size={38} />
                  <View style={styles.recipientDeviceBody}>
                    <Text style={styles.recipientDeviceName}>{recipient.name}的手机</Text>
                    <Text style={styles.recipientDeviceMeta}>由通知进入 · 任务预览</Text>
                  </View>
                </View>
                <TouchableOpacity style={styles.formClose} onPress={() => setModal('notificationPreview')}><MaterialCommunityIcons name="close" size={21} color={colors.textSecondary} /></TouchableOpacity>
              </View>

              <View style={styles.recipientTaskCard}>
                <View style={styles.recipientTaskKicker}>
                  <MaterialCommunityIcons name="handshake-outline" size={17} color={colors.primary} />
                  <Text style={styles.recipientTaskKickerText}>工作协助邀请</Text>
                  <StatusBadge status={task.status} compact />
                </View>
                <Text style={styles.recipientTaskTitle}>{task.title}</Text>
                <Text style={styles.recipientTaskSummary}>发起人希望寻找一位合适的工作搭子。上线后可以查看完整说明，再决定是否参与。</Text>

                <View style={styles.recipientTaskFacts}>
                  <View style={styles.recipientTaskFact}>
                    <MaterialCommunityIcons name="account-outline" size={17} color={colors.textSecondary} />
                    <View><Text style={styles.recipientTaskFactLabel}>发起人</Text><Text style={styles.recipientTaskFactValue}>{currentUser.name} · {currentUser.section}</Text></View>
                  </View>
                  <View style={styles.recipientTaskFact}>
                    <MaterialCommunityIcons name="tools" size={17} color={colors.textSecondary} />
                    <View><Text style={styles.recipientTaskFactLabel}>所需技能</Text><Text style={styles.recipientTaskFactValue}>{task.skillTags.join('、')}</Text></View>
                  </View>
                  <View style={styles.recipientTaskFact}>
                    <MaterialCommunityIcons name="clock-outline" size={17} color={colors.textSecondary} />
                    <View><Text style={styles.recipientTaskFactLabel}>截止时间</Text><Text style={styles.recipientTaskFactValue}>{task.deadline}</Text></View>
                  </View>
                </View>

                <View style={styles.privacyNote}>
                  <MaterialCommunityIcons name="shield-lock-outline" size={17} color={colors.warningText} />
                  <Text style={styles.privacyNoteText}>通知预览不会显示附件和完整工作说明。上线并获得权限后才能查看详细资料。</Text>
                </View>
              </View>

              <View style={styles.recipientPreviewActions}>
                <TouchableOpacity style={styles.recipientLaterButton} onPress={() => setModal('notificationPreview')}>
                  <Text style={styles.recipientLaterText}>稍后处理</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.recipientOnlineButton, notification.status === 'came_online' && styles.recipientOnlineButtonDone]}
                  disabled={notification.status === 'came_online'}
                  onPress={() => markReminderRecipientOnline(notification.id)}
                >
                  <MaterialCommunityIcons name={notification.status === 'came_online' ? 'check' : 'login'} size={19} color={colors.white} />
                  <Text style={styles.recipientOnlineText}>{notification.status === 'came_online' ? '已上线' : '上线查看'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      );
    }

    if (modal === 'taskAction') {
      const task = taskById[taskAction?.taskId];
      if (!task || !taskAction) return null;
      const creatingSubtask = taskAction.type === 'subtask';
      const acceptedParticipants = task.participants.filter((participant) => participant.active && participant.responseStatus === 'accepted');
      return (
        <Modal transparent visible animationType="slide" onRequestClose={() => { setTaskAction(null); setModal(null); }}>
          <View style={styles.formModalBackdrop}>
            <TouchableOpacity style={styles.formModalDismiss} activeOpacity={1} onPress={() => { setTaskAction(null); setModal(null); }} />
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <View style={[styles.formSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                <View style={styles.sheetHandle} />
                <View style={styles.formHeader}>
                  <View><Text style={styles.formTitle}>{creatingSubtask ? '新增子任务' : '申请延期'}</Text><Text style={styles.formCaption}>{creatingSubtask ? '明确负责人、必要性与完成时间' : '提交后由协作负责人审批'}</Text></View>
                  <TouchableOpacity style={styles.formClose} onPress={() => { setTaskAction(null); setModal(null); }}><MaterialCommunityIcons name="close" size={21} color={colors.textSecondary} /></TouchableOpacity>
                </View>
                <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                  {creatingSubtask && <View style={styles.formField}><Text style={styles.formLabel}>工作内容</Text><TextInput value={taskAction.title} onChangeText={(title) => setTaskAction((current) => ({ ...current, title }))} placeholder="例如：完成通风调整图复核" placeholderTextColor={colors.textTertiary} style={styles.formInput} /></View>}
                  {creatingSubtask && <View style={styles.formField}><Text style={styles.formLabel}>负责人</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actionAssigneeRow}>{acceptedParticipants.map((participant) => <TouchableOpacity key={participant.userId} style={[styles.actionAssignee, taskAction.assigneeId === participant.userId && styles.actionAssigneeActive]} onPress={() => setTaskAction((current) => ({ ...current, assigneeId: participant.userId }))}><Avatar user={usersById[participant.userId]} size={27} /><Text style={[styles.actionAssigneeText, taskAction.assigneeId === participant.userId && styles.actionAssigneeTextActive]}>{usersById[participant.userId]?.name}</Text></TouchableOpacity>)}</ScrollView></View>}
                  {creatingSubtask && <View style={styles.formField}><Text style={styles.formLabel}>任务性质</Text><View style={styles.scopeOptions}><TouchableOpacity style={[styles.scopeOption, taskAction.required && styles.scopeOptionActive]} onPress={() => setTaskAction((current) => ({ ...current, required: true }))}><Text style={[styles.scopeOptionText, taskAction.required && styles.scopeOptionTextActive]}>必需工作</Text></TouchableOpacity><TouchableOpacity style={[styles.scopeOption, !taskAction.required && styles.scopeOptionActive]} onPress={() => setTaskAction((current) => ({ ...current, required: false }))}><Text style={[styles.scopeOptionText, !taskAction.required && styles.scopeOptionTextActive]}>补充工作</Text></TouchableOpacity></View></View>}
                  <View style={styles.formField}><Text style={styles.formLabel}>{creatingSubtask ? '子任务截止时间' : '建议新截止时间'}</Text><TextInput value={taskAction.deadline} onChangeText={(deadline) => setTaskAction((current) => ({ ...current, deadline }))} placeholder="明天 18:00" placeholderTextColor={colors.textTertiary} style={styles.formInput} /></View>
                  {!creatingSubtask && <View style={styles.formField}><Text style={styles.formLabel}>延期原因</Text><TextInput value={taskAction.reason} onChangeText={(reason) => setTaskAction((current) => ({ ...current, reason }))} multiline placeholder="说明当前阻碍和预计完成安排" placeholderTextColor={colors.textTertiary} style={[styles.formInput, styles.formTextArea]} /></View>}
                  <TouchableOpacity style={styles.formSubmit} onPress={submitTaskAction}><MaterialCommunityIcons name={creatingSubtask ? 'plus' : 'calendar-arrow-right'} size={20} color={colors.white} /><Text style={styles.formSubmitText}>{creatingSubtask ? '添加子任务' : '提交延期申请'}</Text></TouchableOpacity>
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </View>
        </Modal>
      );
    }

    if (!modal) return null;
    const formFieldOrder = getFormFieldOrder();
    const focusedFormIndex = formFieldOrder.indexOf(focusedFormField);
    const showKeyboardToolbar = ['assistance', 'groupDetails'].includes(modal) && focusedFormIndex >= 0;
    const parsedFormDeadline = modal === 'assistance' ? parseTaskDeadline(assistForm.deadline) : null;
    const selectedReminderOffsets = assistForm.deadlineReminderOffsets || [];
    const selectedDocumentType = getDocumentCollaborationType(assistForm.documentType);
    const reminderPreviewText = selectedReminderOffsets.length === 0
      ? '自动提醒已关闭，截止时间仍会显示在任务中。'
      : parsedFormDeadline
        ? `${selectedReminderOffsets.map(formatDeadlineReminderOffset).join('、')}提醒参与人。`
        : '请先选择截止时间。';
    return (
      <Modal transparent visible animationType="slide" onRequestClose={() => modal === 'presence' ? setModal(null) : closePeopleFlow()}>
        <View style={styles.formModalBackdrop}>
          <KeyboardAvoidingView
            style={styles.formKeyboardAvoider}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <TouchableOpacity style={styles.formModalDismiss} activeOpacity={1} onPress={() => modal === 'presence' ? setModal(null) : closePeopleFlow()} />
            <View style={[styles.formSheet, { paddingBottom: focusedFormField ? 0 : Math.max(insets.bottom, 16) }] }>
              <View style={styles.sheetHandle} />
              {modal === 'presence' ? (
                <>
                  <View style={styles.formHeader}>
                    <View><Text style={styles.formTitle}>我的工作状态</Text><Text style={styles.formCaption}>让同事知道何时适合联系你</Text></View>
                    <TouchableOpacity style={styles.formClose} onPress={() => setModal(null)}><MaterialCommunityIcons name="close" size={21} color={colors.textSecondary} /></TouchableOpacity>
                  </View>
                  <View style={styles.presenceOptions}>
                    {Object.entries(presenceMeta).map(([key, item]) => (
                      <TouchableOpacity
                        key={key}
                        style={[styles.presenceOption, partnerState.selfPresence === key && styles.presenceOptionActive]}
                        onPress={() => {
                          updateSelfPresence(key);
                          setModal(null);
                        }}
                      >
                        <View style={[styles.presenceOptionIcon, { backgroundColor: item.background }]}><View style={[styles.presenceOptionDot, { backgroundColor: item.color }]} /></View>
                        <Text style={styles.presenceOptionText}>{item.label}</Text>
                        {partnerState.selfPresence === key && <MaterialCommunityIcons name="check" size={21} color={colors.primary} />}
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              ) : (
                <ScrollView
                  ref={formScrollRef}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.formScrollContent}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                  onScrollBeginDrag={dismissFormKeyboard}
                >
                  <View>
                <View style={styles.formHeader}>
                  <View style={styles.peopleHeaderCopy}>
                    <Text style={styles.peopleStep}>第 2 步，共 2 步</Text>
                    <Text style={styles.formTitle}>{modal === 'groupDetails' ? '设置群聊' : '填写协作任务'}</Text>
                    <Text style={styles.formCaption}>{modal === 'groupDetails' ? '确认成员并为群聊命名' : selectedMembers.length ? '人员已选好，现在补充目标与交付要求' : '暂未选择人员，补充任务信息后继续匹配'}</Text>
                  </View>
                  <TouchableOpacity style={styles.formClose} onPress={closePeopleFlow}><MaterialCommunityIcons name="close" size={21} color={colors.textSecondary} /></TouchableOpacity>
                </View>

                <View style={styles.selectedSummaryBlock}>
                  <View style={styles.formLabelRow}>
                    <Text style={styles.formLabel}>{selectedMembers.length ? `已选人员 · ${selectedMembers.length} 人` : '暂未选择人员'}</Text>
                    <TouchableOpacity onPress={() => { dismissFormKeyboard(); setModal('peoplePicker'); }}><Text style={styles.editPeopleText}>重新选择</Text></TouchableOpacity>
                  </View>
                  {renderSelectedPeople(true)}
                  {modal === 'assistance' && selectedMembers.length === 0 && (
                    <View style={styles.noPartnerHint}>
                      <MaterialCommunityIcons name="radar" size={19} color={colors.warningText} />
                      <Text style={styles.noPartnerHintText}>任务将以待匹配状态创建，之后可扩大范围、发布协助池或提醒离线搭子上线。</Text>
                    </View>
                  )}
                </View>

                {modal === 'assistance' && pendingLinkedDocuments.length > 0 && (
                  <View style={styles.linkedDocumentBlock}>
                    <View style={styles.linkedDocumentIcon}><MaterialCommunityIcons name="file-link-outline" size={21} color={colors.primary} /></View>
                    <View style={styles.linkedDocumentCopy}>
                      <Text style={styles.linkedDocumentLabel}>关联资料</Text>
                      <Text style={styles.linkedDocumentTitle} numberOfLines={2}>{pendingLinkedDocuments[0].title}</Text>
                      <Text style={styles.linkedDocumentMeta}>{pendingLinkedDocuments[0].version} · {pendingLinkedDocuments[0].profession} / {pendingLinkedDocuments[0].section}</Text>
                    </View>
                  </View>
                )}

                {modal === 'groupDetails' ? (
                  <View style={styles.formField} onLayout={(event) => registerFormFieldLayout('groupName', event)}>
                    <Text style={styles.formLabel}>群聊名称</Text>
                    <TextInput
                      ref={(node) => { formInputRefs.current.groupName = node; }}
                      value={groupName}
                      onChangeText={setGroupName}
                      onFocus={() => handleFormFieldFocus('groupName')}
                      onSubmitEditing={dismissFormKeyboard}
                      returnKeyType="done"
                      blurOnSubmit
                      placeholder="例如：302 工作面现场组"
                      placeholderTextColor={colors.textTertiary}
                      style={styles.formInput}
                    />
                  </View>
                ) : (
                  <>
                    <View style={styles.collaborationKindField}>
                      <Text style={styles.formLabel}>协作场景</Text>
                      <View style={styles.collaborationKindOptions}>
                        {[
                          { key: 'general', label: '普通协作', icon: 'handshake-outline' },
                          { key: 'document', label: '文档共创', icon: 'file-document-multiple-outline' },
                        ].map((item) => {
                          const active = (assistForm.collaborationKind || 'general') === item.key;
                          return (
                            <TouchableOpacity
                              key={item.key}
                              style={[styles.collaborationKindOption, active && styles.collaborationKindOptionActive]}
                              onPress={() => {
                                const nextType = getDocumentCollaborationType(assistForm.documentType);
                                setAssistForm((current) => ({
                                  ...current,
                                  collaborationKind: item.key,
                                  title: item.key === 'document' && !current.title ? nextType.title : current.title,
                                  description: item.key === 'document' && !current.description ? nextType.description : current.description,
                                  skills: item.key === 'document' ? nextType.defaultSkills : current.skills,
                                  matchScope: item.key === 'document' ? 'company' : current.matchScope,
                                }));
                              }}
                              activeOpacity={0.76}
                            >
                              <MaterialCommunityIcons name={item.icon} size={17} color={active ? colors.white : colors.primary} />
                              <Text style={[styles.collaborationKindText, active && styles.collaborationKindTextActive]}>{item.label}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                    {(assistForm.collaborationKind || 'general') === 'document' && (
                      <View style={styles.documentFormBlock}>
                        <View style={styles.documentFormHeader}>
                          <View style={styles.documentFormIcon}><MaterialCommunityIcons name={selectedDocumentType.icon} size={20} color={colors.primary} /></View>
                          <View style={styles.documentFormCopy}>
                            <Text style={styles.documentFormTitle}>跨科室文档共创</Text>
                            <Text style={styles.documentFormCaption}>按角色和章节拆分，不再只靠群聊催稿。</Text>
                          </View>
                        </View>
                        <Text style={styles.formLabel}>文档类型</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.documentTypeRow}>
                          {DOCUMENT_COLLABORATION_TYPES.map((item) => {
                            const active = assistForm.documentType === item.id;
                            return (
                              <TouchableOpacity
                                key={item.id}
                                style={[styles.documentTypeChip, active && styles.documentTypeChipActive]}
                                onPress={() => setAssistForm((current) => ({
                                  ...current,
                                  documentType: item.id,
                                  title: !current.title || current.title === selectedDocumentType.title ? item.title : current.title,
                                  description: !current.description || current.description === selectedDocumentType.description ? item.description : current.description,
                                  skills: item.defaultSkills,
                                }))}
                                activeOpacity={0.76}
                              >
                                <MaterialCommunityIcons name={item.icon} size={15} color={active ? colors.white : colors.primary} />
                                <Text style={[styles.documentTypeText, active && styles.documentTypeTextActive]}>{item.label}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                        <View style={styles.formField}>
                          <Text style={styles.formLabel}>文档名称</Text>
                          <TextInput
                            value={assistForm.documentTitle}
                            onChangeText={(documentTitle) => setAssistForm((current) => ({ ...current, documentTitle }))}
                            placeholder="例如：302 工作面过断层专项措施"
                            placeholderTextColor={colors.textTertiary}
                            style={styles.formInput}
                          />
                        </View>
                        <View style={styles.documentRolePreview}>
                          {DOCUMENT_ROLE_BLUEPRINT.map((role) => (
                            <View key={role.key} style={styles.documentRolePreviewItem}>
                              <Text style={styles.documentRolePreviewLabel}>{role.label}</Text>
                              <Text style={styles.documentRolePreviewText}>{role.scope}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}
                    <View style={styles.formField} onLayout={(event) => registerFormFieldLayout('title', event)}>
                      <Text style={styles.formLabel}>协助目标</Text>
                      <TextInput
                        ref={(node) => { formInputRefs.current.title = node; }}
                        value={assistForm.title}
                        onChangeText={(title) => setAssistForm((current) => ({ ...current, title }))}
                        onFocus={() => handleFormFieldFocus('title')}
                        onSubmitEditing={() => focusFormField('description')}
                        returnKeyType="next"
                        blurOnSubmit={false}
                        placeholder="用一句话说明要完成什么"
                        placeholderTextColor={colors.textTertiary}
                        style={styles.formInput}
                      />
                    </View>
                    <View style={styles.formField} onLayout={(event) => registerFormFieldLayout('description', event)}>
                      <Text style={styles.formLabel}>工作说明</Text>
                      <TextInput
                        ref={(node) => { formInputRefs.current.description = node; }}
                        value={assistForm.description}
                        onChangeText={(description) => setAssistForm((current) => ({ ...current, description }))}
                        onFocus={() => handleFormFieldFocus('description')}
                        returnKeyType="default"
                        blurOnSubmit={false}
                        placeholder="补充背景、交付标准和注意事项"
                        placeholderTextColor={colors.textTertiary}
                        style={[styles.formInput, styles.formTextArea]}
                        multiline
                      />
                    </View>
                    <View style={styles.formField} onLayout={(event) => registerFormFieldLayout('skills', event)}>
                      <Text style={styles.formLabel}>所需技能</Text>
                      <TextInput
                        ref={(node) => { formInputRefs.current.skills = node; }}
                        value={assistForm.skills}
                        onChangeText={(skills) => setAssistForm((current) => ({ ...current, skills }))}
                        onFocus={() => handleFormFieldFocus('skills')}
                        onSubmitEditing={openDeadlineWheel}
                        returnKeyType="done"
                        blurOnSubmit
                        placeholder="例如：规程编制、通风系统"
                        placeholderTextColor={colors.textTertiary}
                        style={styles.formInput}
                      />
                    </View>
                    {selectedMembers.length === 0 && (
                      <View style={styles.formField}>
                        <Text style={styles.formLabel}>初始匹配范围</Text>
                        <View style={styles.scopeOptions}>
                          {Object.entries(matchScopeMeta).map(([key, item]) => (
                            <TouchableOpacity key={key} style={[styles.scopeOption, assistForm.matchScope === key && styles.scopeOptionActive]} onPress={() => setAssistForm((current) => ({ ...current, matchScope: key }))}>
                              <Text style={[styles.scopeOptionText, assistForm.matchScope === key && styles.scopeOptionTextActive]}>{item.label}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        <Text style={styles.formHelper}>仅用于暂未选定搭子时，决定系统从哪个组织范围开始寻找。</Text>
                      </View>
                    )}
                    <View style={styles.formPair}>
                      <View style={styles.formPairItem} onLayout={(event) => registerFormFieldLayout('deadline', event)}>
                        <Text style={styles.formLabel}>截止时间</Text>
                        <TouchableOpacity
                          style={styles.formSelect}
                          onPress={(event) => {
                            event?.stopPropagation?.();
                            openDeadlineWheel();
                          }}
                          activeOpacity={0.76}
                          accessibilityRole="button"
                          accessibilityLabel="选择截止时间"
                        >
                          <MaterialCommunityIcons name="clock-outline" size={17} color={colors.textSecondary} />
                          <Text style={[styles.formSelectText, !assistForm.deadline && styles.formSelectPlaceholder]} numberOfLines={1}>
                            {parsedFormDeadline ? formatDeadlineDate(parsedFormDeadline) : assistForm.deadline || '选择时间'}
                          </Text>
                          <MaterialCommunityIcons name="chevron-down" size={18} color={colors.textTertiary} />
                        </TouchableOpacity>
                      </View>
                      <View style={styles.formPairItem}>
                        <Text style={styles.formLabel}>优先级</Text>
                        <View style={styles.priorityOptions}>
                          {['normal', 'medium', 'high'].map((key) => <TouchableOpacity key={key} style={[styles.priorityOption, assistForm.priority === key && styles.priorityOptionActive]} onPress={() => setAssistForm((current) => ({ ...current, priority: key }))}><Text style={[styles.priorityOptionText, assistForm.priority === key && styles.priorityOptionTextActive]}>{priorityMeta[key].label}</Text></TouchableOpacity>)}
                        </View>
                      </View>
                    </View>
                    <View style={styles.deadlineReminderField}>
                      <View style={styles.deadlineReminderHeader}>
                        <View style={styles.deadlineReminderHeading}>
                          <View style={styles.deadlineReminderIcon}>
                            <MaterialCommunityIcons name="bell-outline" size={18} color={colors.primary} />
                          </View>
                          <View>
                            <Text style={styles.deadlineReminderTitle}>截止提醒</Text>
                            <Text style={styles.deadlineReminderCaption}>到点后提醒任务内全部参与人</Text>
                          </View>
                        </View>
                        <TouchableOpacity onPress={toggleDeadlineReminders} activeOpacity={0.72}>
                          <Text style={styles.deadlineReminderToggle}>{selectedReminderOffsets.length ? '全部关闭' : '恢复默认'}</Text>
                        </TouchableOpacity>
                      </View>
                      <View style={styles.deadlineReminderOptions}>
                        <TouchableOpacity
                          style={styles.deadlineReminderWheelButton}
                          onPress={(event) => {
                            event?.stopPropagation?.();
                            openReminderWheel();
                          }}
                          activeOpacity={0.76}
                          accessibilityRole="button"
                          accessibilityLabel="选择截止提醒"
                        >
                          <MaterialCommunityIcons name="bell-outline" size={17} color={colors.primary} />
                          <Text style={styles.deadlineReminderWheelButtonText}>{selectedReminderOffsets.length ? '添加提醒' : '选择提醒'}</Text>
                          <MaterialCommunityIcons name="chevron-down" size={18} color={colors.textTertiary} />
                        </TouchableOpacity>
                      </View>
                      {selectedReminderOffsets.length > 0 && (
                        <View style={styles.deadlineReminderChipRow}>
                          {selectedReminderOffsets.map((offset) => (
                            <View key={offset} style={styles.deadlineReminderChip}>
                              <TouchableOpacity
                                style={styles.deadlineReminderChipBody}
                                onPress={(event) => {
                                  event?.stopPropagation?.();
                                  openReminderWheel(offset);
                                }}
                                activeOpacity={0.76}
                              >
                                <Text style={styles.deadlineReminderChipText}>{formatDeadlineReminderOffset(offset)}</Text>
                              </TouchableOpacity>
                              <TouchableOpacity style={styles.deadlineReminderChipRemove} onPress={() => toggleDeadlineReminderOffset(offset)} activeOpacity={0.72}>
                                <MaterialCommunityIcons name="close" size={13} color={colors.textSecondary} />
                              </TouchableOpacity>
                            </View>
                          ))}
                        </View>
                      )}
                      <Text style={[styles.deadlineReminderPreview, !parsedFormDeadline && selectedReminderOffsets.length > 0 && styles.deadlineReminderPreviewError]}>
                        {reminderPreviewText}
                      </Text>
                    </View>
                  </>
                )}
                <TouchableOpacity
                  style={styles.formSubmit}
                  onPress={() => {
                    setActiveTimeWheel(null);
                    (modal === 'groupDetails' ? createGroup : createAssistance)();
                  }}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name={modal === 'groupDetails' ? 'account-group-outline' : 'handshake-outline'} size={20} color={colors.white} />
                  <Text style={styles.formSubmitText}>{modal === 'groupDetails' ? '创建群聊' : selectedMembers.length ? '发出协助邀请' : '创建待匹配协作'}</Text>
                </TouchableOpacity>
                  </View>
                </ScrollView>
              )}
              {showKeyboardToolbar && (
                <View style={[styles.keyboardToolbar, { paddingBottom: Math.max(insets.bottom, 6) }] }>
                  <TouchableOpacity
                    style={[styles.keyboardToolbarButton, focusedFormIndex <= 0 && styles.keyboardToolbarButtonDisabled]}
                    disabled={focusedFormIndex <= 0}
                    onPress={() => moveFormFocus(-1)}
                  >
                    <MaterialCommunityIcons name="chevron-up" size={18} color={colors.textSecondary} />
                    <Text style={styles.keyboardToolbarButtonText}>上一项</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.keyboardToolbarButton, focusedFormIndex >= formFieldOrder.length - 1 && styles.keyboardToolbarButtonDisabled]}
                    disabled={focusedFormIndex >= formFieldOrder.length - 1}
                    onPress={() => moveFormFocus(1)}
                  >
                    <MaterialCommunityIcons name="chevron-down" size={18} color={colors.textSecondary} />
                    <Text style={styles.keyboardToolbarButtonText}>下一项</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.keyboardToolbarButton, styles.keyboardToolbarDone]} onPress={dismissFormKeyboard}>
                    <MaterialCommunityIcons name="keyboard-close" size={18} color={colors.white} />
                    <Text style={[styles.keyboardToolbarButtonText, styles.keyboardToolbarDoneText]}>完成</Text>
                  </TouchableOpacity>
                </View>
              )}
              {modal === 'assistance' && activeTimeWheel ? renderTimeWheelPanel() : null}
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    );
  };

  const renderWheelColumn = ({ label, options, selectedValue, onSelect, renderLabel, renderMeta, flex = 1 }) => (
    <View style={[styles.timeWheelColumn, { flex }]}>
      <Text style={styles.timeWheelColumnLabel}>{label}</Text>
      <ScrollView
        style={styles.timeWheelScroll}
        contentContainerStyle={styles.timeWheelOptionList}
        showsVerticalScrollIndicator={false}
      >
        {options.map((option) => {
          const value = typeof option === 'object' ? option.key ?? option.value : option;
          const active = value === selectedValue;
          return (
            <TouchableOpacity
              key={value}
              style={[styles.timeWheelOption, active && styles.timeWheelOptionActive]}
              onPress={() => onSelect(option)}
              activeOpacity={0.72}
            >
              <Text style={[styles.timeWheelOptionText, active && styles.timeWheelOptionTextActive]}>{renderLabel(option)}</Text>
              {renderMeta?.(option) ? <Text style={[styles.timeWheelOptionMeta, active && styles.timeWheelOptionTextActive]}>{renderMeta(option)}</Text> : null}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderTimeWheelPanel = () => {
    if (!activeTimeWheel) return null;
    const isDeadlineWheel = activeTimeWheel === 'deadline';
    const selectedDateKey = deadlineDraft?.dateKey || deadlineDateOptions[0]?.key;
    const selectedHour = deadlineDraft?.hour ?? 18;
    const selectedMinute = deadlineDraft?.minute ?? 0;
    const selectedDays = reminderDraft.days ?? 0;
    const selectedReminderHours = reminderDraft.hours ?? 2;
    const selectedReminderMinutes = reminderDraft.minutes ?? 0;

    return (
      <View style={styles.timeWheelPanelHost} pointerEvents="box-none">
        <TouchableOpacity style={styles.timeWheelPanelBackdrop} activeOpacity={1} onPress={() => setActiveTimeWheel(null)} />
        <View style={[styles.timeWheelSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.timeWheelHeader}>
            <View>
              <Text style={styles.timeWheelTitle}>{isDeadlineWheel ? '选择截止时间' : '选择截止提醒'}</Text>
              <Text style={styles.timeWheelCaption}>{isDeadlineWheel ? '日期和时间' : '截止前提醒参与人'}</Text>
            </View>
            <TouchableOpacity style={styles.formClose} onPress={() => setActiveTimeWheel(null)}>
              <MaterialCommunityIcons name="close" size={21} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {isDeadlineWheel ? (
            <View style={styles.timeWheelColumns}>
              {renderWheelColumn({
                label: '日期',
                options: deadlineDateOptions,
                selectedValue: selectedDateKey,
                flex: 1.22,
                onSelect: (option) => setDeadlineDraft((current) => ({ ...(current || {}), dateKey: option.key })),
                renderLabel: (option) => option.label,
                renderMeta: (option) => option.meta,
              })}
              {renderWheelColumn({
                label: '小时',
                options: HOUR_OPTIONS,
                selectedValue: selectedHour,
                onSelect: (hour) => setDeadlineDraft((current) => ({ ...(current || {}), hour })),
                renderLabel: (hour) => `${padTime(hour)}时`,
              })}
              {renderWheelColumn({
                label: '分钟',
                options: MINUTE_OPTIONS,
                selectedValue: selectedMinute,
                onSelect: (minute) => setDeadlineDraft((current) => ({ ...(current || {}), minute })),
                renderLabel: (minute) => `${padTime(minute)}分`,
              })}
            </View>
          ) : (
            <View style={styles.timeWheelColumns}>
              {renderWheelColumn({
                label: '天',
                options: REMINDER_DAY_OPTIONS,
                selectedValue: selectedDays,
                onSelect: (days) => setReminderDraft((current) => ({ ...current, days })),
                renderLabel: (days) => `${days}天`,
              })}
              {renderWheelColumn({
                label: '小时',
                options: REMINDER_HOUR_OPTIONS,
                selectedValue: selectedReminderHours,
                onSelect: (hours) => setReminderDraft((current) => ({ ...current, hours })),
                renderLabel: (hours) => `${hours}小时`,
              })}
              {renderWheelColumn({
                label: '分钟',
                options: MINUTE_OPTIONS,
                selectedValue: selectedReminderMinutes,
                onSelect: (minutes) => setReminderDraft((current) => ({ ...current, minutes })),
                renderLabel: (minutes) => `${minutes}分钟`,
              })}
            </View>
          )}

          <View style={styles.timeWheelActions}>
            <TouchableOpacity style={styles.timeWheelSecondaryAction} onPress={() => setActiveTimeWheel(null)} activeOpacity={0.75}>
              <Text style={styles.timeWheelSecondaryText}>取消</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.timeWheelPrimaryAction} onPress={isDeadlineWheel ? confirmDeadlineWheel : confirmReminderWheel} activeOpacity={0.82}>
              <Text style={styles.timeWheelPrimaryText}>确定</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {route.name === 'hub' ? renderHub() : route.name === 'task' ? renderTaskPage() : renderChat()}
      {renderSheet()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceSoft },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSoft },
  loadingText: { marginTop: 10, color: colors.textSecondary, fontSize: typography.fontSize.small },
  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' },
  avatarText: { color: colors.white, fontWeight: typography.fontWeight.extrabold },
  presenceDot: { position: 'absolute', right: 0, bottom: 1, width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: colors.white },
  hubHeader: { paddingHorizontal: spacing.md, paddingBottom: 14, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  hubTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hubBrand: { flexDirection: 'row', alignItems: 'center' },
  hubMark: { width: 42, height: 42, borderRadius: borderRadius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, marginRight: 11 },
  hubTitle: { fontSize: 23, lineHeight: 27, fontWeight: typography.fontWeight.black, color: colors.text },
  hubSubtitle: { marginTop: 2, fontSize: typography.fontSize.caption, color: colors.textSecondary, fontWeight: typography.fontWeight.medium },
  selfStatusButton: { minHeight: 38, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  selfStatusDot: { width: 8, height: 8, borderRadius: borderRadius.xtiny, marginRight: 6 },
  selfStatusText: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.bold, color: colors.text, marginRight: 2 },
  searchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 9 },
  searchBox: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, borderRadius: 9, backgroundColor: colors.inputBackground, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, minWidth: 0, paddingHorizontal: 9, paddingVertical: 10, fontSize: 14, color: colors.text, outlineStyle: 'none' },
  searchClear: { padding: spacing.xs },
  headerIconButton: { width: 46, height: 46, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.border },
  headerIconButtonDisabled: { opacity: 0.72 },
  hubScroll: { flex: 1 },
  hubContent: { paddingTop: spacing.md },
  hubContentWide: { width: '100%', maxWidth: 780, alignSelf: 'center' },
  partnerSyncBanner: { minHeight: 50, marginHorizontal: spacing.md, marginBottom: 12, paddingHorizontal: 11, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', borderRadius: 9, borderWidth: 1 },
  partnerSyncIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.surface },
  partnerSyncBody: { flex: 1, minWidth: 0, marginLeft: 9 },
  partnerSyncTitle: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.black },
  partnerSyncDetail: { marginTop: 2, fontSize: 10, lineHeight: 15, color: colors.textSecondary },
  partnerSyncRetry: { minHeight: 32, marginLeft: 8, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: `${colors.error}22` },
  partnerSyncRetryText: { marginLeft: 3, fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.errorText },
  partnerSyncRetryTextWarning: { color: colors.warningText },
  actionInboxPanel: { marginHorizontal: spacing.md, marginBottom: 14, overflow: 'hidden', borderRadius: borderRadius.button, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft, ...shadows.light },
  actionInboxHeader: { minHeight: 66, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  actionInboxEyebrow: { marginBottom: 3, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  actionInboxTitle: { fontSize: 17, fontWeight: typography.fontWeight.black, color: colors.text },
  actionInboxCount: { color: colors.error },
  actionInboxMore: { minHeight: 36, paddingLeft: 10, flexDirection: 'row', alignItems: 'center' },
  actionInboxMoreText: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  actionInboxList: { backgroundColor: colors.surface },
  actionInboxRow: { minHeight: 72, paddingHorizontal: 13, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  actionInboxIcon: { width: 40, height: 40, borderRadius: borderRadius.input, alignItems: 'center', justifyContent: 'center' },
  actionInboxBody: { flex: 1, minWidth: 0, marginLeft: 10 },
  actionInboxItemTitle: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  actionInboxSummary: { marginTop: 3, fontSize: typography.fontSize.tiny, color: colors.textSecondary },
  actionInboxButton: { minHeight: 34, marginLeft: spacing.sm, paddingLeft: 9, flexDirection: 'row', alignItems: 'center', borderLeftWidth: 1, borderLeftColor: colors.borderSoft },
  actionInboxButtonText: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  modeToolbar: { minHeight: 58, marginHorizontal: spacing.md, paddingHorizontal: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modeToolbarTitle: { fontSize: typography.fontSize.subtitle, fontWeight: typography.fontWeight.black, color: colors.text },
  modeToolbarMeta: { marginTop: 3, fontSize: typography.fontSize.tiny, color: colors.textSecondary },
  modeCreateButton: { minHeight: 38, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primary },
  modeCreateText: { marginLeft: 6, fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  kanbanToggle: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.borderSoft },
  filterChipRow: { paddingHorizontal: spacing.md, paddingTop: 5, paddingBottom: 12, gap: 7 },
  filterChip: { minHeight: 34, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.borderSoft },
  filterChipActive: { backgroundColor: colors.text, borderColor: colors.text },
  filterChipText: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  filterChipTextActive: { color: colors.white },
  filterChipCount: { minWidth: 18, marginLeft: 5, paddingHorizontal: spacing.xs, paddingVertical: 1, borderRadius: 9, overflow: 'hidden', textAlign: 'center', fontSize: 9, fontWeight: typography.fontWeight.black, color: colors.textSecondary, backgroundColor: colors.surface },
  filterChipCountActive: { color: colors.text, backgroundColor: colors.surfaceMuted },
  collaborationTabs: { minHeight: 43, marginHorizontal: spacing.md, marginTop: spacing.xs, marginBottom: 5, padding: 3, flexDirection: 'row', borderRadius: borderRadius.input, backgroundColor: colors.borderSoft },
  collaborationTab: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.small },
  collaborationTabActive: { backgroundColor: colors.surface, ...shadows.subtle },
  collaborationTabText: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  collaborationTabTextActive: { color: colors.text },
  collaborationTabCount: { minWidth: 18, marginLeft: spacing.xs, paddingHorizontal: spacing.xs, paddingVertical: 1, borderRadius: 9, overflow: 'hidden', textAlign: 'center', fontSize: 8, fontWeight: typography.fontWeight.black, color: colors.textSecondary, backgroundColor: colors.borderSoft },
  collaborationTabCountActive: { color: colors.primaryDark, backgroundColor: colors.primarySoft },
  searchResults: { marginHorizontal: spacing.md, gap: 12 },
  searchSummaryRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  searchSummaryTitle: { fontSize: typography.fontSize.subtitle, fontWeight: typography.fontWeight.black, color: colors.text },
  searchSummaryMeta: { fontSize: typography.fontSize.tiny, color: colors.textSecondary },
  searchResultSection: { overflow: 'hidden', borderRadius: 9, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  searchResultHeading: { minHeight: 42, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surfaceSoft, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  searchResultTitle: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  searchResultCount: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  searchPersonRow: { minHeight: 66, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  searchPersonBody: { flex: 1, minWidth: 0, marginLeft: 10 },
  searchPersonName: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  searchPersonMeta: { marginTop: 3, fontSize: typography.fontSize.tiny, color: colors.textSecondary },
  colleagueSection: { paddingBottom: spacing.md },
  sectionHeadingRow: { paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 12 },
  sectionEyebrow: { fontSize: typography.fontSize.tiny, color: colors.primary, fontWeight: typography.fontWeight.extrabold, marginBottom: 3 },
  sectionHeading: { fontSize: 17, color: colors.text, fontWeight: typography.fontWeight.extrabold },
  sectionCount: { fontSize: typography.fontSize.caption, color: colors.textSecondary },
  colleagueRail: { paddingHorizontal: spacing.md, gap: 9 },
  colleagueCard: { width: 92, minHeight: 128, paddingVertical: 11, paddingHorizontal: spacing.sm, alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft, borderRadius: borderRadius.button, ...shadows.subtle },
  colleagueName: { marginTop: spacing.sm, color: colors.text, fontSize: 14, fontWeight: typography.fontWeight.extrabold },
  colleagueRole: { maxWidth: 76, marginTop: 2, color: colors.textSecondary, fontSize: 10, textAlign: 'center' },
  miniPresence: { marginTop: 6, paddingHorizontal: 7, paddingVertical: 3, borderRadius: borderRadius.button },
  miniPresenceText: { fontSize: 10, fontWeight: typography.fontWeight.bold },
  quickActionBand: { marginHorizontal: spacing.md, marginBottom: spacing.md, gap: spacing.sm },
  quickActionPrimary: { minHeight: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderRadius: 11, backgroundColor: colors.primary, ...shadows.medium },
  quickActionIcon: { width: 38, height: 38, borderRadius: borderRadius.input, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)', marginRight: 11 },
  quickActionBody: { flex: 1, minWidth: 0 },
  quickActionTitle: { fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  quickActionCaption: { marginTop: 3, fontSize: typography.fontSize.tiny, color: 'rgba(255,255,255,0.78)' },
  quickActionSecondary: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  quickActionSecondaryText: { marginLeft: 7, color: colors.primaryDark, fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.bold },
  segmentedControl: { marginHorizontal: spacing.md, marginBottom: 10, padding: spacing.xs, flexDirection: 'row', backgroundColor: colors.borderSoft, borderRadius: 9 },
  segment: { flex: 1, height: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 7 },
  segmentActive: { backgroundColor: colors.surface, ...shadows.subtle },
  segmentText: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.bold, color: colors.textSecondary },
  segmentTextActive: { color: colors.text },
  segmentAlert: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.error, marginLeft: 6 },
  segmentNumber: { minWidth: 20, marginLeft: 6, paddingHorizontal: 5, paddingVertical: 2, textAlign: 'center', borderRadius: borderRadius.button, overflow: 'hidden', backgroundColor: colors.borderSoft, color: colors.textSecondary, fontSize: 10, fontWeight: typography.fontWeight.extrabold },
  segmentNumberActive: { backgroundColor: colors.primarySoft, color: colors.primary },
  documentRail: { marginHorizontal: spacing.md, marginBottom: 12, padding: 12, borderRadius: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft, ...shadows.light },
  documentRailHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  documentRailTitleRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  documentRailIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primarySoft },
  documentRailCopy: { flex: 1, minWidth: 0, marginLeft: 10 },
  documentRailTitle: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  documentRailMeta: { marginTop: 3, fontSize: 10, color: colors.textSecondary },
  documentRailAction: { minHeight: 36, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.primary },
  documentRailActionText: { marginLeft: 4, fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.white },
  documentRailCard: { marginTop: 10, padding: 10, borderRadius: 9, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderSoft },
  documentRailCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  documentRailKicker: { fontSize: 9, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  documentRailCardTitle: { marginTop: 5, fontSize: typography.fontSize.caption, lineHeight: 17, fontWeight: typography.fontWeight.black, color: colors.text },
  documentRailCardText: { marginTop: 3, fontSize: 10, lineHeight: 15, color: colors.textSecondary },
  documentRailEmpty: { marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: colors.surfaceSoft },
  documentRailEmptyText: { fontSize: 10, lineHeight: 15, color: colors.textSecondary },
  listPanel: { marginHorizontal: spacing.md, backgroundColor: colors.surface, borderRadius: 11, borderWidth: 1, borderColor: colors.borderSoft, overflow: 'hidden', ...shadows.light },
  listPanelHeader: { minHeight: 48, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  listPanelTitle: { fontSize: 14, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  listPanelMeta: { fontSize: typography.fontSize.tiny, color: colors.textSecondary },
  conversationRow: { minHeight: 82, paddingHorizontal: 13, paddingVertical: 12, flexDirection: 'row', alignItems: 'flex-start', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  conversationRowPinned: { backgroundColor: colors.surfaceSoft },
  conversationIcon: { width: 52, height: 52, borderRadius: borderRadius.card, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.border },
  assistanceIcon: { backgroundColor: colors.warningSoft, borderColor: colors.warningSoft },
  conversationBody: { flex: 1, minWidth: 0, marginLeft: 11 },
  conversationTitleRow: { flexDirection: 'row', alignItems: 'center' },
  conversationStateIcon: { marginRight: 5 },
  conversationTitle: { flex: 1, minWidth: 0, fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.extrabold, color: colors.text, marginRight: spacing.sm },
  conversationTime: { fontSize: 10, color: colors.textTertiary },
  rowMoreButton: { width: 28, height: 28, marginLeft: 2, marginRight: -6, alignItems: 'center', justifyContent: 'center' },
  conversationPreviewRow: { marginTop: 5, flexDirection: 'row', alignItems: 'center' },
  conversationPreview: { flex: 1, minWidth: 0, fontSize: typography.fontSize.caption, lineHeight: 17, color: colors.textSecondary },
  conversationPreviewUnread: { color: colors.text, fontWeight: typography.fontWeight.semibold },
  conversationPreviewFailed: { color: colors.errorText, fontWeight: typography.fontWeight.semibold },
  draftPrefix: { color: colors.error, fontWeight: typography.fontWeight.extrabold },
  failedPrefix: { color: colors.error, fontWeight: typography.fontWeight.extrabold },
  pendingPrefix: { color: colors.infoText, fontWeight: typography.fontWeight.extrabold },
  mentionBadge: { marginLeft: 6, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.infoSoft, color: colors.infoText, fontSize: 9, fontWeight: typography.fontWeight.black },
  failedBadge: { marginLeft: 6, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.errorSoft, color: colors.errorText, fontSize: 9, fontWeight: typography.fontWeight.black },
  pendingBadge: { marginLeft: 6, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.infoSoft, color: colors.infoText, fontSize: 9, fontWeight: typography.fontWeight.black },
  unreadBadge: { minWidth: 19, height: 19, marginLeft: 7, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.button, backgroundColor: colors.error },
  unreadBadgeMuted: { backgroundColor: colors.textTertiary },
  unreadText: { fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  inlineTaskMeta: { marginTop: 7, flexDirection: 'row', alignItems: 'center' },
  inlineTaskDeadline: { marginLeft: 7, fontSize: 10, color: colors.textSecondary },
  statusBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: borderRadius.card },
  statusBadgeCompact: { paddingHorizontal: 7, paddingVertical: 3 },
  statusBadgeDot: { width: 6, height: 6, borderRadius: 3, marginRight: 5 },
  statusBadgeText: { fontSize: 10, fontWeight: typography.fontWeight.extrabold },
  taskListCard: { padding: 13, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  taskListTop: { flexDirection: 'row' },
  priorityBar: { width: 3, borderRadius: 2, marginRight: 10 },
  taskListBody: { flex: 1, minWidth: 0 },
  taskListTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  taskListTitle: { flex: 1, minWidth: 0, fontSize: typography.fontSize.body, lineHeight: 20, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  taskListDescription: { marginTop: 6, fontSize: typography.fontSize.caption, lineHeight: 18, color: colors.textSecondary },
  taskListDescriptionFailed: { color: colors.errorText, fontWeight: typography.fontWeight.semibold },
  taskNextAction: { alignSelf: 'stretch', minHeight: 34, marginTop: spacing.sm, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', borderRadius: 7 },
  taskNextActionText: { flex: 1, minWidth: 0, marginLeft: 6, fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold },
  taskMembersRow: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stackedAvatars: { flexDirection: 'row', alignItems: 'center' },
  stackedAvatar: { borderRadius: borderRadius.large, borderWidth: 1, borderColor: colors.white },
  taskDeadline: { fontSize: 10, color: colors.textSecondary },
  progressTrack: { height: 5, marginTop: 10, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.borderSoft },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: colors.primary },
  progressLabel: { fontSize: 10, color: colors.textSecondary },
  taskProgressFooter: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  taskDiscussionLink: { minHeight: 30, paddingLeft: 10, flexDirection: 'row', alignItems: 'center' },
  taskDiscussionText: { marginLeft: spacing.xs, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  emptyState: { minHeight: 190, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  emptyTitle: { marginTop: 10, fontSize: 14, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  emptyCaption: { marginTop: spacing.xs, fontSize: typography.fontSize.caption, lineHeight: 18, textAlign: 'center', color: colors.textSecondary },
  chatPage: { flex: 1, backgroundColor: colors.surfaceSoft },
  chatHeader: { minHeight: 78, paddingHorizontal: 10, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  chatHeaderButton: { width: 42, height: 42, borderRadius: borderRadius.input, alignItems: 'center', justifyContent: 'center' },
  chatHeaderIdentity: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 6 },
  chatHeaderTitle: { maxWidth: '100%', fontSize: 16, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  chatHeaderMeta: { maxWidth: '100%', marginTop: 3, fontSize: 10, color: colors.textSecondary },
  messageScroll: { flex: 1 },
  messageContent: { padding: 14, paddingBottom: spacing.lg },
  messageContentWide: { width: '100%', maxWidth: 760, alignSelf: 'center' },
  workspaceCard: { marginBottom: 20, padding: 14, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.warningSoft, borderRadius: 11, ...shadows.light },
  workspaceHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  workspaceLabelRow: { flexDirection: 'row', alignItems: 'center' },
  workspaceLabel: { marginLeft: 6, fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.warningText },
  workspaceTitle: { marginTop: 11, fontSize: 17, lineHeight: 22, fontWeight: typography.fontWeight.black, color: colors.text },
  workspaceDescription: { marginTop: 5, fontSize: typography.fontSize.caption, lineHeight: 18, color: colors.textSecondary },
  workspaceMetaRow: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  workspaceMetaItem: { flexDirection: 'row', alignItems: 'center' },
  workspaceMetaText: { marginLeft: 5, fontSize: 10, fontWeight: typography.fontWeight.semibold, color: colors.textSecondary },
  workspaceLinkedDocuments: { marginTop: 12, paddingVertical: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.borderSoft },
  workspaceLinkedHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 7 },
  workspaceLinkedLabel: { marginLeft: 6, fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.black, color: colors.primaryDark },
  workspaceLinkedRow: { minHeight: 45, flexDirection: 'row', alignItems: 'center' },
  workspaceLinkedCopy: { flex: 1, minWidth: 0 },
  workspaceLinkedTitle: { fontSize: typography.fontSize.tiny, lineHeight: 16, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  workspaceLinkedMeta: { marginTop: 2, fontSize: 9, color: colors.textSecondary },
  documentWorkspace: { marginTop: 12, padding: 11, borderRadius: 9, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  documentWorkspaceHeader: { flexDirection: 'row', alignItems: 'center' },
  documentWorkspaceIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primarySoft },
  documentWorkspaceCopy: { flex: 1, minWidth: 0, marginLeft: 9 },
  documentWorkspaceTitle: { fontSize: typography.fontSize.small, lineHeight: 18, fontWeight: typography.fontWeight.black, color: colors.text },
  documentWorkspaceMeta: { marginTop: 3, fontSize: 9, color: colors.textSecondary },
  documentCheckpoint: { marginTop: 10, padding: 9, flexDirection: 'row', alignItems: 'center', borderRadius: 8, backgroundColor: colors.primarySoft },
  documentCheckpointText: { flex: 1, minWidth: 0, marginLeft: 7, fontSize: 10, lineHeight: 15, fontWeight: typography.fontWeight.extrabold, color: colors.primaryDark },
  documentSectionTrack: { marginTop: 10, flexDirection: 'row', gap: 6 },
  documentSectionItem: { flex: 1, minWidth: 0, minHeight: 64, padding: 7, borderRadius: 8, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderSoft },
  documentSectionDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.textTertiary },
  documentSectionDotActive: { backgroundColor: colors.primary },
  documentSectionTitle: { marginTop: 5, fontSize: 9, lineHeight: 13, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  documentSectionRole: { marginTop: 3, fontSize: 8, color: colors.textSecondary },
  documentRoleGrid: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  documentRoleCard: { width: '48%', minHeight: 62, padding: 8, borderRadius: 8, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.borderSoft },
  documentRoleCardWaiting: { backgroundColor: colors.warningSoft, borderColor: colors.warningSoft },
  documentRoleLabel: { fontSize: 9, fontWeight: typography.fontWeight.black, color: colors.primary },
  documentRoleName: { marginTop: 4, fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.black, color: colors.text },
  documentRoleScope: { marginTop: 2, fontSize: 8, color: colors.textSecondary },
  compactTaskSummary: { marginBottom: 17, padding: 13, borderRadius: 9, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft, ...shadows.light },
  compactTaskTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  compactTaskIdentity: { flexDirection: 'row', alignItems: 'center' },
  compactTaskLabel: { marginLeft: 6, fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.black, color: colors.primary },
  compactTaskTitle: { marginTop: 10, fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.black, color: colors.text },
  compactTaskAction: { minHeight: 33, marginTop: spacing.sm, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', borderRadius: 7 },
  compactTaskActionText: { flex: 1, minWidth: 0, marginLeft: 6, fontSize: 10, fontWeight: typography.fontWeight.extrabold },
  compactTaskFooter: { minHeight: 31, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  compactTaskMeta: { flex: 1, minWidth: 0, fontSize: 9, color: colors.textSecondary },
  compactTaskLink: { marginLeft: spacing.sm, flexDirection: 'row', alignItems: 'center' },
  compactTaskLinkText: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.primary },
  compactProgressTrack: { height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.borderSoft },
  deadlineReminderStatus: { marginTop: 11, padding: 9, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.borderSoft },
  deadlineReminderStatusDisabled: { backgroundColor: colors.surfaceSoft, borderColor: colors.borderSoft },
  deadlineReminderStatusIcon: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.surface },
  deadlineReminderStatusBody: { flex: 1, minWidth: 0, marginLeft: spacing.sm },
  deadlineReminderStatusTitle: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.text },
  deadlineReminderStatusText: { marginTop: 2, fontSize: 9, lineHeight: 14, color: colors.textSecondary },
  matchingPanel: { marginTop: 14, padding: 12, borderRadius: 9, backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.warningSoft },
  matchingHeader: { flexDirection: 'row', alignItems: 'center' },
  matchingIcon: { width: 38, height: 38, borderRadius: borderRadius.input, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.warningSoft, marginRight: 9 },
  matchingHeaderBody: { flex: 1, minWidth: 0 },
  matchingTitle: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  matchingCaption: { marginTop: 3, fontSize: 10, lineHeight: 15, color: colors.textSecondary },
  matchingActions: { marginTop: 11, flexDirection: 'row', gap: 6 },
  matchingAction: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.warningSoft },
  matchingActionDone: { backgroundColor: colors.surfaceMuted, borderColor: colors.borderSoft },
  matchingActionText: { marginTop: 3, fontSize: 9, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  matchingActionTextDone: { color: colors.success },
  matchingActionPrimary: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primary },
  matchingActionPrimaryText: { marginTop: 3, fontSize: 9, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  candidateSection: { marginTop: 13, paddingTop: 11, borderTopWidth: 1, borderTopColor: colors.warningSoft },
  candidateSectionTitle: { marginBottom: 5, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.warningText },
  candidateRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center' },
  candidateBody: { flex: 1, minWidth: 0, marginLeft: 9 },
  candidateName: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  candidateMeta: { marginTop: 2, fontSize: 9, color: colors.textSecondary },
  inviteButton: { minWidth: 70, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primary },
  inviteButtonDone: { backgroundColor: colors.borderSoft },
  inviteButtonText: { fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  inviteButtonTextDone: { color: colors.textSecondary },
  reminderSummary: { marginTop: 11, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.warningSoft },
  reminderSummaryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  reminderSummaryTitle: { fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.warningText },
  reminderSummaryCount: { fontSize: 9, color: colors.textSecondary },
  reminderSummaryRow: { minHeight: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reminderSummaryName: { fontSize: 10, fontWeight: typography.fontWeight.bold, color: colors.text },
  reminderSummaryStatus: { fontSize: 9, color: colors.textSecondary },
  matchingTimeline: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.warningSoft },
  matchingTimelineTitle: { marginBottom: 5, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.warningText },
  matchingTimelineRow: { flexDirection: 'row', paddingVertical: spacing.xs },
  matchingTimelineDot: { width: 6, height: 6, marginTop: 5, marginRight: 7, borderRadius: 3, backgroundColor: colors.warning },
  matchingTimelineBody: { flex: 1, minWidth: 0 },
  matchingTimelineText: { fontSize: 9, lineHeight: 14, color: colors.textSecondary },
  matchingTimelineTime: { marginTop: 1, fontSize: 8, color: colors.warningText },
  workspaceProgressRow: { marginTop: 13, flexDirection: 'row', justifyContent: 'space-between' },
  workspaceProgressText: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.bold, color: colors.textSecondary },
  checklist: { marginTop: spacing.sm },
  checkRow: { minHeight: 38, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.warningSoft },
  checkText: { flex: 1, minWidth: 0, marginLeft: spacing.sm, fontSize: typography.fontSize.caption, lineHeight: 17, color: colors.text },
  checkTextDone: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  workspaceActions: { marginTop: 13, flexDirection: 'row', gap: spacing.sm },
  secondaryTaskButton: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  secondaryTaskButtonText: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  primaryTaskButton: { flex: 1.4, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primary },
  primaryTaskButtonFull: { marginTop: 13, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primary },
  primaryTaskButtonText: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  cancelTaskButton: { marginTop: 12, alignSelf: 'flex-start', paddingVertical: 7 },
  cancelTaskButtonText: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.bold, color: colors.error },
  timelineLabel: { alignSelf: 'center', marginBottom: 14, paddingHorizontal: 9, paddingVertical: spacing.xs, borderRadius: borderRadius.input, overflow: 'hidden', backgroundColor: colors.borderSoft, color: colors.textSecondary, fontSize: 10 },
  systemMessage: { alignSelf: 'center', maxWidth: '86%', marginBottom: 14, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7, overflow: 'hidden', backgroundColor: colors.borderSoft, color: colors.textSecondary, fontSize: 10, lineHeight: 15, textAlign: 'center' },
  taskEventMessage: { alignSelf: 'center', width: '94%', maxWidth: 520, minHeight: 62, marginBottom: 14, paddingHorizontal: 11, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderSoft },
  taskEventIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primarySoft },
  taskEventBody: { flex: 1, minWidth: 0, marginHorizontal: 9 },
  taskEventLabel: { fontSize: 9, fontWeight: typography.fontWeight.black, color: colors.primary },
  taskEventText: { marginTop: 3, fontSize: typography.fontSize.tiny, lineHeight: 16, color: colors.text },
  messageRow: { marginBottom: 14, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  messageRowMine: { justifyContent: 'flex-end' },
  messageColumn: { maxWidth: '78%' },
  messageSender: { marginBottom: spacing.xs, fontSize: 10, color: colors.textSecondary },
  messageBubble: { minHeight: 39, paddingHorizontal: 12, paddingVertical: 10, borderRadius: borderRadius.button, flexDirection: 'row', alignItems: 'center' },
  messageBubbleOther: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft, borderTopLeftRadius: 3 },
  messageBubbleMine: { backgroundColor: colors.primary, borderTopRightRadius: 3 },
  attachmentIcon: { width: 38, height: 38, marginRight: 9, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primarySoft },
  imagePlaceholder: { width: 54, height: 48, marginRight: 9, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primarySoft },
  messageTextWrap: { flexShrink: 1 },
  messageText: { fontSize: typography.fontSize.small, lineHeight: 19, color: colors.text },
  messageTextMine: { color: colors.white },
  messageMeta: { marginTop: 3, fontSize: 9, color: colors.textSecondary },
  messageMetaMine: { color: 'rgba(255,255,255,0.7)' },
  messageTimestamp: { marginTop: spacing.xs, fontSize: 9, color: colors.textTertiary },
  messageTimestampMine: { textAlign: 'right' },
  messageTimestampPending: { color: colors.textSecondary },
  messageTimestampFailed: { color: colors.error, fontWeight: typography.fontWeight.bold },
  composer: { paddingHorizontal: 10, paddingTop: spacing.sm, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  composerTools: { flexDirection: 'row', alignItems: 'center', paddingBottom: 7 },
  composerTool: { width: 40, height: 32, alignItems: 'center', justifyContent: 'center' },
  composerInputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  composerInput: { flex: 1, minHeight: 42, maxHeight: 92, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 9, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: typography.fontSize.small, outlineStyle: 'none' },
  sendButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: colors.primary },
  sendButtonDisabled: { backgroundColor: colors.disabled },
  taskPage: { flex: 1, backgroundColor: colors.surfaceSoft },
  taskPageHeader: { minHeight: 78, paddingHorizontal: 10, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  taskPageHeaderBody: { flex: 1, minWidth: 0, paddingHorizontal: 6 },
  taskPageHeaderTitle: { fontSize: 16, fontWeight: typography.fontWeight.black, color: colors.text },
  taskPageHeaderMeta: { marginTop: 3, fontSize: 10, color: colors.textSecondary },
  taskDiscussionButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.border },
  taskPageScroll: { flex: 1 },
  taskPageContent: { padding: 14 },
  taskPageContext: { minHeight: 42, marginBottom: 10, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.infoSoft, borderWidth: 1, borderColor: colors.infoSoft },
  taskPageContextText: { flex: 1, minWidth: 0, marginLeft: 7, fontSize: 10, lineHeight: 15, color: colors.infoText },
  openDiscussionFull: { minHeight: 44, marginTop: -8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  openDiscussionFullText: { marginLeft: 6, fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.black, color: colors.primary },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(18,31,34,0.42)' },
  profileSheet: { padding: 18, paddingBottom: 26, backgroundColor: colors.surface, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  conversationSettingsSheet: { paddingHorizontal: spacing.md, paddingTop: 9, backgroundColor: colors.surface, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  conversationSettingsHeader: { marginBottom: 12, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  conversationSettingsList: { overflow: 'hidden', borderRadius: 9, borderWidth: 1, borderColor: colors.borderSoft },
  conversationSettingRow: { minHeight: 64, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  conversationSettingIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primarySoft },
  conversationSettingArchive: { backgroundColor: colors.surfaceMuted },
  conversationSettingBody: { flex: 1, minWidth: 0, marginHorizontal: 10 },
  conversationSettingTitle: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  conversationSettingCaption: { marginTop: 3, fontSize: 10, color: colors.textSecondary },
  sheetHandle: { width: 38, height: 4, alignSelf: 'center', marginBottom: spacing.md, borderRadius: 2, backgroundColor: colors.borderSoft },
  profileTop: { flexDirection: 'row', alignItems: 'center' },
  profileIdentity: { flex: 1, marginLeft: 13 },
  profileName: { fontSize: 21, fontWeight: typography.fontWeight.black, color: colors.text },
  profileRole: { marginTop: 3, fontSize: typography.fontSize.small, color: colors.textSecondary },
  profilePresence: { alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: borderRadius.button },
  profilePresenceText: { fontSize: 10, fontWeight: typography.fontWeight.extrabold },
  profileOrg: { marginTop: 15, paddingTop: 13, borderTopWidth: 1, borderTopColor: colors.borderSoft, fontSize: typography.fontSize.caption, color: colors.textSecondary },
  skillWrap: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  skillChip: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: borderRadius.card, backgroundColor: colors.primarySoft },
  skillText: { fontSize: 10, fontWeight: typography.fontWeight.bold, color: colors.primaryDark },
  profileActions: { marginTop: 18, flexDirection: 'row', gap: 9 },
  profileSecondaryAction: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  profileSecondaryText: { marginLeft: 6, fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  profilePrimaryAction: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: colors.primary },
  profilePrimaryText: { marginLeft: 6, fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  formModalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(18,31,34,0.42)' },
  formKeyboardAvoider: { flex: 1, justifyContent: 'flex-end' },
  formModalDismiss: { flex: 1 },
  formSheet: { position: 'relative', maxHeight: '90%', paddingHorizontal: spacing.md, paddingTop: 9, backgroundColor: colors.surface, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  formScrollContent: { paddingBottom: spacing.xs },
  timeWheelPanelHost: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', zIndex: 40, elevation: 40 },
  timeWheelPanelBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18,31,34,0.18)', borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  timeWheelSheet: { marginHorizontal: -spacing.md, paddingHorizontal: spacing.md, paddingTop: 9, backgroundColor: colors.surface, borderTopLeftRadius: 16, borderTopRightRadius: 16, borderWidth: 1, borderColor: colors.borderSoft, ...shadows.light },
  timeWheelHeader: { minHeight: 52, marginBottom: 11, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  timeWheelTitle: { fontSize: typography.fontSize.smallTitle, fontWeight: typography.fontWeight.black, color: colors.text },
  timeWheelCaption: { marginTop: 4, fontSize: typography.fontSize.tiny, color: colors.textSecondary },
  timeWheelColumns: { flexDirection: 'row', gap: 8 },
  timeWheelColumn: { minWidth: 0 },
  timeWheelColumnLabel: { marginBottom: 6, fontSize: 9, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  timeWheelScroll: { height: 188, borderRadius: 9, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderSoft },
  timeWheelOptionList: { padding: 5, gap: 5 },
  timeWheelOption: { minHeight: 38, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', borderRadius: 7 },
  timeWheelOptionActive: { backgroundColor: colors.primary, ...shadows.subtle },
  timeWheelOptionText: { fontSize: 11, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  timeWheelOptionTextActive: { color: colors.white },
  timeWheelOptionMeta: { marginTop: 2, fontSize: 8, color: colors.textTertiary },
  timeWheelActions: { marginTop: 13, flexDirection: 'row', gap: 8 },
  timeWheelSecondaryAction: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  timeWheelPrimaryAction: { flex: 1.35, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primary },
  timeWheelSecondaryText: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  timeWheelPrimaryText: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  keyboardToolbar: { minHeight: 51, marginHorizontal: -16, marginTop: spacing.xs, paddingHorizontal: spacing.sm, paddingTop: 7, flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, borderTopColor: colors.borderSoft, backgroundColor: colors.inputBackground },
  keyboardToolbarButton: { flex: 1, minHeight: 36, paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  keyboardToolbarButtonDisabled: { opacity: 0.38 },
  keyboardToolbarButtonText: { marginLeft: 3, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  keyboardToolbarDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  keyboardToolbarDoneText: { color: colors.white },
  peopleSheet: { height: '91%', paddingHorizontal: spacing.md, paddingTop: 9, backgroundColor: colors.surface, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  formHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 17 },
  peopleHeaderCopy: { flex: 1, minWidth: 0, paddingRight: 12 },
  peoplePurposeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  peoplePurposeIcon: { width: 28, height: 28, marginRight: spacing.sm, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primarySoft },
  peopleStep: { fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  formTitle: { fontSize: typography.fontSize.smallTitle, fontWeight: typography.fontWeight.black, color: colors.text },
  formCaption: { marginTop: spacing.xs, fontSize: typography.fontSize.tiny, color: colors.textSecondary },
  formClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft },
  formField: { marginBottom: 15 },
  formLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  formLabel: { marginBottom: 7, fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  formHelper: { marginTop: 6, fontSize: 9, lineHeight: 14, color: colors.textSecondary },
  formSelectionCount: { marginBottom: 7, fontSize: 10, fontWeight: typography.fontWeight.bold, color: colors.primary },
  collaborationKindField: { marginBottom: 15 },
  collaborationKindOptions: { minHeight: 44, padding: 3, flexDirection: 'row', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  collaborationKindOption: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.small },
  collaborationKindOptionActive: { backgroundColor: colors.primary },
  collaborationKindText: { fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  collaborationKindTextActive: { color: colors.white },
  documentFormBlock: { marginBottom: 15, padding: 11, borderRadius: 9, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderSoft },
  documentFormHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  documentFormIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primarySoft },
  documentFormCopy: { flex: 1, minWidth: 0, marginLeft: 9 },
  documentFormTitle: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.black, color: colors.text },
  documentFormCaption: { marginTop: 2, fontSize: 9, lineHeight: 13, color: colors.textSecondary },
  documentTypeRow: { paddingRight: 2, gap: 7 },
  documentTypeChip: { minHeight: 34, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  documentTypeChipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  documentTypeText: { marginLeft: 5, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  documentTypeTextActive: { color: colors.primaryDark },
  documentRolePreview: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  documentRolePreviewItem: { width: '48%', minHeight: 48, padding: 8, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  documentRolePreviewLabel: { fontSize: 9, fontWeight: typography.fontWeight.black, color: colors.primary },
  documentRolePreviewText: { marginTop: 3, fontSize: 8, lineHeight: 12, color: colors.textSecondary },
  formInput: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: typography.fontSize.small, outlineStyle: 'none' },
  formSelect: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  formSelectText: { flex: 1, minWidth: 0, marginLeft: 7, marginRight: 6, fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.bold, color: colors.text },
  formSelectPlaceholder: { color: colors.textTertiary, fontWeight: typography.fontWeight.medium },
  formTextArea: { minHeight: 82, textAlignVertical: 'top' },
  formPair: { flexDirection: 'row', gap: 9 },
  formPairItem: { flex: 1, minWidth: 0, marginBottom: 15 },
  priorityOptions: { minHeight: 44, padding: 3, flexDirection: 'row', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  priorityOption: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.small },
  priorityOptionActive: { backgroundColor: colors.primary },
  priorityOptionText: { fontSize: 10, fontWeight: typography.fontWeight.bold, color: colors.textSecondary },
  priorityOptionTextActive: { color: colors.white },
  scopeOptions: { minHeight: 44, padding: 3, flexDirection: 'row', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  scopeOption: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.small },
  scopeOptionActive: { backgroundColor: colors.primarySoft },
  scopeOptionText: { fontSize: 10, fontWeight: typography.fontWeight.bold, color: colors.textSecondary },
  scopeOptionTextActive: { color: colors.primaryDark },
  deadlineReminderField: { marginBottom: 15, padding: 11, borderRadius: 9, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderSoft },
  deadlineReminderHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  deadlineReminderHeading: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  deadlineReminderIcon: { width: 34, height: 34, marginRight: spacing.sm, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primarySoft },
  deadlineReminderTitle: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.black, color: colors.text },
  deadlineReminderCaption: { marginTop: 2, fontSize: 9, color: colors.textSecondary },
  deadlineReminderToggle: { paddingVertical: 7, paddingLeft: 10, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  deadlineReminderOptions: { marginTop: 10, flexDirection: 'row', gap: 6 },
  deadlineReminderWheelButton: { flex: 1, minHeight: 42, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  deadlineReminderWheelButtonText: { flex: 1, minWidth: 0, marginLeft: 6, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primaryDark },
  deadlineReminderChipRow: { marginTop: 9, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  deadlineReminderChip: { minHeight: 30, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderRadius: 7, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.borderSoft },
  deadlineReminderChipBody: { minHeight: 30, paddingLeft: 9, paddingRight: 6, justifyContent: 'center' },
  deadlineReminderChipText: { fontSize: 9, fontWeight: typography.fontWeight.extrabold, color: colors.primaryDark },
  deadlineReminderChipRemove: { width: 28, minHeight: 30, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: colors.borderSoft },
  deadlineReminderOption: { flex: 1, minWidth: 0, minHeight: 40, paddingHorizontal: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  deadlineReminderOptionActive: { backgroundColor: colors.surfaceMuted, borderColor: colors.borderSoft },
  deadlineReminderOptionText: { marginLeft: spacing.xs, fontSize: 9, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  deadlineReminderOptionTextActive: { color: colors.primaryDark },
  deadlineReminderPreview: { marginTop: spacing.sm, fontSize: 9, lineHeight: 14, color: colors.textSecondary },
  deadlineReminderPreviewError: { color: colors.error },
  peopleSearchBox: { minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  peopleSearchInput: { flex: 1, minWidth: 0, marginLeft: spacing.sm, color: colors.text, fontSize: typography.fontSize.small, outlineStyle: 'none' },
  peopleQuickEntries: { marginTop: 10, flexDirection: 'row', gap: 7 },
  peopleQuickEntry: { flex: 1, minWidth: 0, minHeight: 50, paddingHorizontal: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderSoft },
  peopleQuickEntryActive: { backgroundColor: colors.primarySoft, borderColor: colors.borderSoft },
  peopleQuickLabel: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.text },
  peopleQuickMeta: { marginTop: 2, fontSize: 8, color: colors.textSecondary },
  peopleBreadcrumb: { minHeight: 34, marginTop: spacing.sm, paddingHorizontal: 3, flexDirection: 'row', alignItems: 'center' },
  peopleBreadcrumbLink: { maxWidth: 105, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  peopleBreadcrumbCurrent: { flexShrink: 1, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  peopleDirectoryScroll: { flex: 1, marginTop: 2 },
  peopleDirectoryContent: { paddingBottom: 12 },
  peopleHierarchyList: { overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSoft, borderRadius: 9, backgroundColor: colors.surface },
  peopleLevelHeading: { minHeight: 48, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.borderSoft, backgroundColor: colors.inputBackground },
  peopleLevelTitle: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  peopleLevelMeta: { marginTop: 3, fontSize: 9, color: colors.textSecondary },
  organizationRow: { minHeight: 64, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft, backgroundColor: colors.surface },
  organizationIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primarySoft },
  sectionOrganizationIcon: { backgroundColor: colors.surfaceMuted },
  organizationBody: { flex: 1, minWidth: 0, marginLeft: 10 },
  organizationName: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  organizationMeta: { marginTop: spacing.xs, fontSize: 9, color: colors.textSecondary },
  peopleGroupSection: { marginBottom: 15 },
  peopleGroupHeader: { minHeight: 34, paddingHorizontal: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  peopleGroupTitle: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  peopleGroupMeta: { marginTop: 2, fontSize: 9, color: colors.textSecondary },
  peopleGroupCount: { fontSize: 10, fontWeight: typography.fontWeight.bold, color: colors.textSecondary },
  peopleGroupList: { marginTop: 7, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSoft, borderRadius: 9 },
  peopleRow: { minHeight: 76, paddingHorizontal: 11, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft, backgroundColor: colors.surface },
  peopleRowSelected: { backgroundColor: colors.surfaceMuted },
  peopleRowBody: { flex: 1, minWidth: 0, marginLeft: 11 },
  peopleNameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  peopleName: { fontSize: 14, fontWeight: typography.fontWeight.black, color: colors.text },
  peopleRole: { marginTop: 3, fontSize: 10, color: colors.textSecondary },
  peopleSkillRow: { marginTop: 6, flexDirection: 'row', gap: 5 },
  peopleSkill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: borderRadius.small, overflow: 'hidden', backgroundColor: colors.surfaceMuted, color: colors.textSecondary, fontSize: 8, fontWeight: typography.fontWeight.bold },
  peopleEmptyState: { minHeight: 210, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  peopleEmptyTitle: { marginTop: 10, fontSize: 14, fontWeight: typography.fontWeight.black, color: colors.text },
  peopleEmptyText: { marginTop: 5, fontSize: 10, lineHeight: 16, color: colors.textSecondary, textAlign: 'center' },
  peopleSelectionBar: { paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.borderSoft, backgroundColor: colors.surface },
  peopleSelectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 },
  peopleSelectionTitle: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.black, color: colors.text },
  peopleClearText: { fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  selectedPeopleRow: { gap: 7, paddingRight: spacing.xs },
  selectedPersonChip: { minHeight: 36, paddingHorizontal: spacing.xs, paddingRight: spacing.sm, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.borderSoft },
  selectedPersonChipCompact: { minHeight: 32 },
  selectedPersonName: { marginLeft: 5, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  selectedPersonRole: { marginLeft: 6, paddingHorizontal: 6, paddingVertical: 3, borderRadius: borderRadius.small, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  selectedPersonRoleText: { fontSize: 8, fontWeight: typography.fontWeight.black, color: colors.primary },
  selectedPersonRemove: { width: 22, height: 22, marginLeft: 3, alignItems: 'center', justifyContent: 'center' },
  selectedPeopleEmpty: { minHeight: 32, flexDirection: 'row', alignItems: 'center' },
  selectedPeopleEmptyText: { marginLeft: 6, fontSize: 10, color: colors.textSecondary },
  peopleNoMatchHint: { marginTop: 7, fontSize: 9, lineHeight: 14, color: colors.warningText },
  selectedSummaryBlock: { marginBottom: spacing.md, padding: 11, borderRadius: 9, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderSoft },
  editPeopleText: { marginBottom: 7, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  memberSectionLabel: { marginTop: spacing.xs, marginBottom: 7, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  offlineSectionHeader: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  offlineSectionCaption: { maxWidth: '70%', fontSize: 9, color: colors.textSecondary, textAlign: 'right' },
  memberPicker: { borderWidth: 1, borderColor: colors.borderSoft, borderRadius: 9, overflow: 'hidden' },
  memberChoice: { minHeight: 59, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft, backgroundColor: colors.surface },
  memberChoiceSelected: { backgroundColor: colors.surfaceSoft },
  memberChoiceBody: { flex: 1, minWidth: 0, marginLeft: 10 },
  memberChoiceName: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  memberChoiceMeta: { marginTop: 3, fontSize: 10, color: colors.textSecondary },
  offlineHint: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, paddingVertical: spacing.xs, borderRadius: borderRadius.button, backgroundColor: colors.surfaceMuted },
  offlineHintText: { marginLeft: 3, fontSize: 9, fontWeight: typography.fontWeight.bold, color: colors.textSecondary },
  noPartnerHint: { marginTop: 10, padding: 10, flexDirection: 'row', alignItems: 'flex-start', borderRadius: borderRadius.input, backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.warningSoft },
  noPartnerHintText: { flex: 1, minWidth: 0, marginLeft: spacing.sm, fontSize: 10, lineHeight: 16, color: colors.warningText },
  linkedDocumentBlock: { minHeight: 72, marginBottom: spacing.md, padding: 11, borderRadius: 9, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center' },
  linkedDocumentIcon: { width: 42, height: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  linkedDocumentCopy: { flex: 1, marginLeft: 10 },
  linkedDocumentLabel: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.primary },
  linkedDocumentTitle: { marginTop: 2, fontSize: typography.fontSize.caption, lineHeight: 17, fontWeight: typography.fontWeight.black, color: colors.text },
  linkedDocumentMeta: { marginTop: 3, fontSize: 9, color: colors.textSecondary },
  formSubmit: { minHeight: 49, marginTop: 3, marginBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: colors.primary },
  formSubmitDisabled: { backgroundColor: colors.disabled },
  formSubmitText: { marginLeft: 7, fontSize: 14, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  notificationDraft: { marginBottom: spacing.md, padding: 13, borderRadius: borderRadius.card, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, ...shadows.light },
  notificationDraftTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 9 },
  notificationAppIcon: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, marginRight: spacing.sm },
  notificationAppName: { flex: 1, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  notificationNow: { fontSize: 9, color: colors.textTertiary },
  notificationDraftTitle: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  notificationDraftBody: { marginTop: spacing.xs, fontSize: typography.fontSize.tiny, lineHeight: 17, color: colors.textSecondary },
  notificationDraftMeta: { marginTop: 7, fontSize: 9, fontWeight: typography.fontWeight.bold, color: colors.primary },
  reminderPickerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reminderCandidate: { minHeight: 67, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft, backgroundColor: colors.surface },
  reminderCandidateDisabled: { opacity: 0.62, backgroundColor: colors.surfaceSoft },
  reminderCandidateNameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  matchReason: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: borderRadius.input, overflow: 'hidden', backgroundColor: colors.primarySoft, color: colors.primaryDark, fontSize: 8, fontWeight: typography.fontWeight.bold },
  cooldownText: { marginTop: 3, fontSize: 9, color: colors.warningText },
  notificationPreviewBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.md, backgroundColor: 'rgba(18,31,34,0.48)' },
  notificationPreviewSheet: { width: '100%', maxWidth: 430, maxHeight: '88%', padding: spacing.md, borderRadius: 14, backgroundColor: colors.surface, ...shadows.elevated },
  notificationPreviewHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 },
  phoneNotificationCard: { marginBottom: 10, padding: 13, borderRadius: borderRadius.card, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderSoft },
  notificationRecipient: { marginBottom: 5, fontSize: 9, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  notificationStatusRow: { marginTop: 10, flexDirection: 'row', alignItems: 'center' },
  notificationStateBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, paddingVertical: spacing.xs, borderRadius: borderRadius.button },
  notificationStateDot: { width: 6, height: 6, borderRadius: 3, marginRight: spacing.xs },
  notificationStateText: { fontSize: 9, fontWeight: typography.fontWeight.extrabold },
  notificationStatusText: { flex: 1, minWidth: 0, marginLeft: 7, fontSize: 9, color: colors.textSecondary },
  notificationStatusTextFailed: { color: colors.errorText, fontWeight: typography.fontWeight.extrabold },
  notificationSyncBadgeFailed: { marginLeft: 6, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.errorSoft, color: colors.errorText, fontSize: 8, fontWeight: typography.fontWeight.black },
  notificationSyncBadgePending: { marginLeft: 6, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.infoSoft, color: colors.infoText, fontSize: 8, fontWeight: typography.fontWeight.black },
  notificationPreviewActions: { marginTop: 11, flexDirection: 'row', gap: 7 },
  notificationPreviewSecondary: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  notificationPreviewSecondaryText: { fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  notificationPreviewPrimary: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primary },
  notificationPreviewPrimaryDone: { backgroundColor: colors.success },
  notificationPreviewPrimaryText: { fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  previewDoneButton: { minHeight: 44, marginTop: spacing.xs, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.text },
  previewDoneButtonText: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  recipientPreviewBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(18,31,34,0.48)' },
  recipientPreviewSheet: { paddingHorizontal: spacing.md, paddingTop: 9, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.surface },
  recipientDeviceBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  recipientDeviceIdentity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  recipientDeviceBody: { flex: 1, minWidth: 0, marginLeft: 10 },
  recipientDeviceName: { fontSize: 14, fontWeight: typography.fontWeight.black, color: colors.text },
  recipientDeviceMeta: { marginTop: 2, fontSize: 10, color: colors.textSecondary },
  recipientTaskCard: { padding: 15, borderRadius: 11, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  recipientTaskKicker: { flexDirection: 'row', alignItems: 'center' },
  recipientTaskKickerText: { flex: 1, marginLeft: 6, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  recipientTaskTitle: { marginTop: 14, fontSize: 19, lineHeight: 25, fontWeight: typography.fontWeight.black, color: colors.text },
  recipientTaskSummary: { marginTop: 6, fontSize: typography.fontSize.tiny, lineHeight: 18, color: colors.textSecondary },
  recipientTaskFacts: { marginTop: 15, paddingTop: 5, borderTopWidth: 1, borderTopColor: colors.borderSoft },
  recipientTaskFact: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  recipientTaskFactLabel: { fontSize: 9, color: colors.textSecondary },
  recipientTaskFactValue: { marginTop: 2, fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  privacyNote: { marginTop: 13, padding: 10, flexDirection: 'row', alignItems: 'flex-start', borderRadius: borderRadius.input, backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.warningSoft },
  privacyNoteText: { flex: 1, minWidth: 0, marginLeft: 7, fontSize: 9, lineHeight: 15, color: colors.warningText },
  recipientPreviewActions: { marginTop: 12, flexDirection: 'row', gap: spacing.sm },
  recipientLaterButton: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  recipientLaterText: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  recipientOnlineButton: { flex: 1.5, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primary },
  recipientOnlineButtonDone: { backgroundColor: colors.success },
  recipientOnlineText: { marginLeft: 6, fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.extrabold, color: colors.white },
  taskStatusStack: { alignItems: 'flex-end', gap: spacing.xs },
  overdueBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: borderRadius.small, overflow: 'hidden', backgroundColor: colors.professionsSoft['应急指挥'], color: colors.error, fontSize: 8, fontWeight: typography.fontWeight.black },
  taskSyncBadgeFailed: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: borderRadius.small, overflow: 'hidden', backgroundColor: colors.errorSoft, color: colors.errorText, fontSize: 8, fontWeight: typography.fontWeight.black },
  taskSyncBadgePending: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: borderRadius.small, overflow: 'hidden', backgroundColor: colors.infoSoft, color: colors.infoText, fontSize: 8, fontWeight: typography.fontWeight.black },
  poolPanel: { marginTop: 14, marginHorizontal: spacing.md, overflow: 'hidden', borderRadius: borderRadius.button, borderWidth: 1, borderColor: colors.borderSoft, backgroundColor: colors.surface },
  poolTaskCard: { padding: 13, borderTopWidth: 1, borderTopColor: colors.borderSoft },
  poolTaskHeader: { flexDirection: 'row', alignItems: 'center' },
  poolTaskIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.primarySoft },
  poolTaskBody: { flex: 1, minWidth: 0, marginHorizontal: 10 },
  poolTaskTitle: { fontSize: typography.fontSize.small, lineHeight: 18, fontWeight: typography.fontWeight.black, color: colors.text },
  poolTaskMeta: { marginTop: 3, fontSize: 9, color: colors.textSecondary },
  poolTaskSummary: { marginTop: 10, fontSize: 10, lineHeight: 16, color: colors.textSecondary },
  poolSkillRow: { marginTop: spacing.sm, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  poolSkill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: borderRadius.small, overflow: 'hidden', backgroundColor: colors.surfaceMuted, color: colors.primaryDark, fontSize: 8, fontWeight: typography.fontWeight.extrabold },
  poolOwnerRow: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  poolOwnerText: { fontSize: 9, color: colors.textSecondary },
  poolOwnerActionText: { fontSize: 9, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  poolApplicantRow: { minHeight: 54, marginTop: spacing.sm, paddingTop: spacing.sm, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.borderSoft },
  poolApplicantBody: { flex: 1, minWidth: 0, marginLeft: spacing.sm },
  poolApplicantName: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.black, color: colors.text },
  poolApplicantNote: { marginTop: 2, fontSize: 8, color: colors.textSecondary },
  poolRejectButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  poolApproveButton: { minHeight: 32, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primary },
  poolApproveText: { fontSize: 9, fontWeight: typography.fontWeight.black, color: colors.white },
  poolApplyButton: { minHeight: 38, marginTop: 11, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primary },
  poolApplyButtonDone: { backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border },
  poolApplyText: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.white },
  poolApplyTextDone: { color: colors.textSecondary },
  workflowSection: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.borderSoft },
  workflowSectionHeader: { minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  workflowSectionTitle: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.black, color: colors.text },
  workflowSectionMeta: { fontSize: 9, color: colors.textSecondary },
  workflowAddText: { fontSize: 9, fontWeight: typography.fontWeight.black, color: colors.primary },
  participantRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  participantBody: { flex: 1, minWidth: 0, marginLeft: 9 },
  participantName: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.black, color: colors.text },
  participantRole: { marginTop: 2, fontSize: 8, color: colors.textSecondary },
  participantStatus: { paddingHorizontal: 7, paddingVertical: spacing.xs, borderRadius: 7 },
  participantStatusText: { fontSize: 8, fontWeight: typography.fontWeight.black },
  participantRecoveryActions: { marginLeft: 7, alignItems: 'flex-end', gap: 3 },
  participantRecoveryText: { fontSize: 8, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  subtaskList: { marginTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.borderSoft },
  subtaskRow: { minHeight: 63, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  subtaskStatusButton: { width: 34, alignItems: 'flex-start', justifyContent: 'center' },
  subtaskBody: { flex: 1, minWidth: 0 },
  subtaskTitleRow: { flexDirection: 'row', alignItems: 'center' },
  subtaskTitle: { flexShrink: 1, fontSize: typography.fontSize.tiny, lineHeight: 16, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  requiredTag: { marginLeft: 6, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.warningSoft, color: colors.warningText, fontSize: 7, fontWeight: typography.fontWeight.black },
  subtaskMeta: { marginTop: spacing.xs, fontSize: 8, color: colors.textSecondary },
  subtaskUpload: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primarySoft },
  deliverableHeader: { marginTop: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  deliverableTitle: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.text },
  deliverableRow: { minHeight: 38, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  deliverableName: { flex: 1, minWidth: 0, marginLeft: 7, fontSize: 9, fontWeight: typography.fontWeight.bold, color: colors.text },
  deliverableUploader: { marginLeft: spacing.sm, fontSize: 8, color: colors.textSecondary },
  emptyInlineText: { marginTop: 7, fontSize: 9, lineHeight: 14, color: colors.textSecondary },
  changeRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  changeBody: { flex: 1, minWidth: 0 },
  changeTitle: { fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  changeReason: { marginTop: 3, fontSize: 8, color: colors.textSecondary },
  changeActions: { marginLeft: spacing.sm, flexDirection: 'row', gap: spacing.sm },
  changeReject: { fontSize: 9, fontWeight: typography.fontWeight.extrabold, color: colors.error },
  changeApprove: { fontSize: 9, fontWeight: typography.fontWeight.black, color: colors.primary },
  changeStatus: { marginLeft: spacing.sm, fontSize: 8, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  extensionButton: { minHeight: 39, marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.borderSoft },
  extensionButtonText: { marginLeft: 6, fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.primary },
  lockedConversation: { marginTop: 14, padding: 12, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft },
  lockedConversationText: { flex: 1, minWidth: 0, marginLeft: spacing.sm, fontSize: 9, lineHeight: 15, color: colors.textSecondary },
  actionAssigneeRow: { gap: 7, paddingRight: spacing.xs },
  actionAssignee: { minHeight: 38, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  actionAssigneeActive: { backgroundColor: colors.primarySoft, borderColor: colors.borderSoft },
  actionAssigneeText: { marginLeft: 5, fontSize: 9, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  actionAssigneeTextActive: { color: colors.primaryDark },
  presenceOptions: { gap: spacing.sm, paddingBottom: spacing.sm },
  presenceOption: { minHeight: 54, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', borderRadius: 9, borderWidth: 1, borderColor: colors.borderSoft },
  presenceOptionActive: { backgroundColor: colors.surfaceSoft, borderColor: colors.border },
  presenceOptionIcon: { width: 34, height: 34, borderRadius: borderRadius.input, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  presenceOptionDot: { width: 10, height: 10, borderRadius: 5 },
  presenceOptionText: { flex: 1, fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.extrabold, color: colors.text },
});

export default HomePage;
