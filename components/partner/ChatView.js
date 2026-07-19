import React, { useRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, borderRadius, shadows, spacing, typography } from '../../constants/theme';
import { Avatar, StatusBadge } from './shared/Avatar';

const ChatView = ({
  route, onBackToHub,
  partnerState, isWide,
  messagesByConversation, taskById, usersById, currentUser,
  messageText, onMessageTextChange,
  onSendMessage, onPickDocument, onPickImage,
  onOpenTaskWorkspace, onOpenConversationSettings,
  mentionQuery, showMentionList, mentionCursor,
  sortedColleagues,
  setShowMentionList, setMentionQuery, setMentionCursor,
  getConversationTitle, getConversationAvatarUser, formatTime,
  getTaskNextAction, getToneStyle, getRequiredSubtaskProgress,
  presenceMeta, CURRENT_PARTNER_USER_ID,
  notify,
}) => {
  const insets = useSafeAreaInsets();
  const messageScrollRef = useRef(null);
  const conversation = partnerState.conversations.find((c) => c.id === route.conversationId);
  if (!conversation) { onBackToHub(); return null; }

  const messages = messagesByConversation[conversation.id] || [];
  const task = conversation.taskId ? taskById[conversation.taskId] : null;
  const canAccessConversation = !task || conversation.memberIds.includes(CURRENT_PARTNER_USER_ID);
  const directUser = getConversationAvatarUser(conversation);
  const conversationMembers = (conversation.memberIds || []).map((id) => usersById[id]).filter(Boolean);

  const insertMention = (user) => {
    if (mentionCursor !== null) {
      const before = messageText.slice(0, mentionCursor);
      const after = messageText.slice(mentionCursor + 1 + mentionQuery.length);
      const newText = before + '@' + user.name + ' ' + after;
      onMessageTextChange(newText);
    }
    setShowMentionList(false);
    setMentionQuery('');
    setMentionCursor(null);
  };

  const filteredMentionUsers = conversationMembers.filter(
    (u) => u && u.id !== CURRENT_PARTNER_USER_ID &&
      (!mentionQuery || u.name.toLowerCase().includes(mentionQuery.toLowerCase()))
  ).slice(0, 5);

  const renderCompactTaskSummary = () => {
    if (!task) return null;
    const { completed, total, ratio } = getRequiredSubtaskProgress(task);
    const nextAction = getTaskNextAction(task);
    const tone = getToneStyle(nextAction.tone);
    return (
      <TouchableOpacity style={styles.compactTaskSummary} onPress={() => onOpenTaskWorkspace(task.id)} activeOpacity={0.76}>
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

  const renderMessage = (message) => {
    if (message.type === 'system') {
      const actionable = task && /(邀请|验收|逾期|延期|申请|成果|子任务|协作)/.test(message.body);
      if (actionable) {
        return (
          <TouchableOpacity key={message.id} style={styles.taskEventMessage} onPress={() => onOpenTaskWorkspace(task.id)} activeOpacity={0.74}>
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
    return (
      <View key={message.id} style={[styles.messageRow, mine && styles.messageRowMine]}>
        {!mine && <Avatar user={sender} size={34} />}
        <View style={styles.messageColumn}>
          {!mine && <Text style={styles.messageSender}>{sender?.name}</Text>}
          <View style={[styles.messageBubble, mine ? styles.messageBubbleMine : styles.messageBubbleOther]}>
            {message.type === 'document' && <View style={styles.attachmentIcon}><MaterialCommunityIcons name="file-document-outline" size={25} color={colors.primary} /></View>}
            {message.type === 'image' && <View style={styles.imagePlaceholder}><MaterialCommunityIcons name="image-outline" size={30} color={colors.primary} /></View>}
            {message.type === 'task' && <MaterialCommunityIcons name="clipboard-check-outline" size={24} color={mine ? colors.white : colors.warning} />}
            <View style={styles.messageTextWrap}>
              <Text style={[styles.messageText, mine && styles.messageTextMine]}>{message.body}</Text>
              {message.meta ? <Text style={[styles.messageMeta, mine && styles.messageMetaMine]}>{message.meta}</Text> : null}
            </View>
          </View>
          <Text style={[styles.messageTimestamp, mine && styles.messageTimestampMine]}>
            {formatTime(message.createdAt)}{mine ? ` · ${message.readBy.length > 1 ? '已读' : '已送达'}` : ''}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={styles.chatPage} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.chatHeader, { paddingTop: Math.max(insets.top, 18) + 5 }]}>
        <TouchableOpacity style={styles.chatHeaderButton} onPress={onBackToHub} activeOpacity={0.72}>
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.chatHeaderIdentity}>
          <Text style={styles.chatHeaderTitle} numberOfLines={1}>{getConversationTitle(conversation)}</Text>
          <Text style={styles.chatHeaderMeta} numberOfLines={1}>
            {directUser ? `${presenceMeta[directUser.presence]?.label || '离线'} · ${directUser.role}` : `${conversation.memberIds.length} 位成员${task ? ' · 工作协助' : ''}`}
          </Text>
        </View>
        <TouchableOpacity style={styles.chatHeaderButton} onPress={() => onOpenConversationSettings(conversation.id)} activeOpacity={0.72}>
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
        {renderCompactTaskSummary()}
        {canAccessConversation && <Text style={styles.timelineLabel}>今天</Text>}
        {canAccessConversation && messages.map(renderMessage)}
        {!canAccessConversation && (
          <View style={styles.lockedConversation}>
            <MaterialCommunityIcons name="shield-lock-outline" size={20} color={colors.textSecondary} />
            <Text style={styles.lockedConversationText}>接受邀请后将加入协作会话并获得完整资料权限。</Text>
          </View>
        )}
      </ScrollView>

      {showMentionList && filteredMentionUsers.length > 0 && (
        <View style={styles.mentionOverlay}>
          {filteredMentionUsers.map((user) => (
            <TouchableOpacity key={user.id} style={styles.mentionRow} onPress={() => insertMention(user)} activeOpacity={0.74}>
              <Avatar user={user} size={32} showPresence />
              <Text style={styles.mentionName}>{user.name}</Text>
              <Text style={styles.mentionRole}>{user.role}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {canAccessConversation && (!task || task.status !== 'completed') && (
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <View style={styles.composerTools}>
            <TouchableOpacity style={styles.composerTool} onPress={() => notify('语音通话', '入口已保留，真实通话能力待接入。')}><MaterialCommunityIcons name="phone-outline" size={21} color={colors.textSecondary} /></TouchableOpacity>
            <TouchableOpacity style={styles.composerTool} onPress={() => notify('视频通话', '入口已保留，真实视频能力待接入。')}><MaterialCommunityIcons name="video-outline" size={22} color={colors.textSecondary} /></TouchableOpacity>
            <TouchableOpacity style={styles.composerTool} onPress={onPickImage}><MaterialCommunityIcons name="image-outline" size={22} color={colors.textSecondary} /></TouchableOpacity>
            <TouchableOpacity style={styles.composerTool} onPress={onPickDocument}><MaterialCommunityIcons name="paperclip" size={22} color={colors.textSecondary} /></TouchableOpacity>
          </View>
          <View style={styles.composerInputRow}>
            <TextInput
              value={messageText}
              onChangeText={onMessageTextChange}
              placeholder="输入消息或补充工作进展"
              placeholderTextColor={colors.textTertiary}
              multiline
              style={styles.composerInput}
              onSubmitEditing={() => onSendMessage()}
            />
            <TouchableOpacity style={[styles.sendButton, !messageText.trim() && styles.sendButtonDisabled]} onPress={() => onSendMessage()} disabled={!messageText.trim()} activeOpacity={0.8}>
              <MaterialCommunityIcons name="send" size={19} color={colors.white} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  chatPage: { flex: 1, backgroundColor: colors.surfaceSoft },
  chatHeader: { minHeight: 78, paddingHorizontal: 10, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  chatHeaderButton: { width: 42, height: 42, borderRadius: borderRadius.input, alignItems: 'center', justifyContent: 'center' },
  chatHeaderIdentity: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 6 },
  chatHeaderTitle: { maxWidth: '100%', fontSize: 16, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  chatHeaderMeta: { maxWidth: '100%', marginTop: 3, fontSize: 10, color: colors.textSecondary },
  messageScroll: { flex: 1 },
  messageContent: { padding: 14, paddingBottom: spacing.lg },
  messageContentWide: { width: '100%', maxWidth: 760, alignSelf: 'center' },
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
  progressFill: { height: '100%', borderRadius: 2, backgroundColor: colors.primary },
  timelineLabel: { alignSelf: 'center', marginBottom: 14, paddingHorizontal: 9, paddingVertical: 2, borderRadius: borderRadius.input, overflow: 'hidden', backgroundColor: colors.borderSoft, color: colors.textSecondary, fontSize: 10 },
  systemMessage: { alignSelf: 'center', maxWidth: '86%', marginBottom: 14, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7, overflow: 'hidden', backgroundColor: colors.borderSoft, color: colors.textSecondary, fontSize: 10, lineHeight: 15, textAlign: 'center' },
  taskEventMessage: { alignSelf: 'center', width: '94%', maxWidth: 520, minHeight: 62, marginBottom: 14, paddingHorizontal: 11, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderSoft },
  taskEventIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.primarySoft },
  taskEventBody: { flex: 1, minWidth: 0, marginHorizontal: 9 },
  taskEventLabel: { fontSize: 9, fontWeight: typography.fontWeight.black, color: colors.primary },
  taskEventText: { marginTop: 3, fontSize: typography.fontSize.tiny, lineHeight: 16, color: colors.text },
  messageRow: { marginBottom: 14, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  messageRowMine: { justifyContent: 'flex-end' },
  messageColumn: { maxWidth: '78%' },
  messageSender: { marginBottom: 2, fontSize: 10, color: colors.textSecondary },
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
  messageTimestamp: { marginTop: 2, fontSize: 9, color: colors.textTertiary },
  messageTimestampMine: { textAlign: 'right' },
  composer: { paddingHorizontal: 10, paddingTop: spacing.sm, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  composerTools: { flexDirection: 'row', alignItems: 'center', paddingBottom: 7 },
  composerTool: { width: 40, height: 32, alignItems: 'center', justifyContent: 'center' },
  composerInputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  composerInput: { flex: 1, minHeight: 42, maxHeight: 92, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 9, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: typography.fontSize.small, outlineStyle: 'none' },
  sendButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: colors.primary },
  sendButtonDisabled: { backgroundColor: colors.disabled },
  lockedConversation: { marginTop: 14, padding: 12, flexDirection: 'row', alignItems: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft },
  lockedConversationText: { flex: 1, minWidth: 0, marginLeft: spacing.sm, fontSize: 9, lineHeight: 15, color: colors.textSecondary },
  mentionOverlay: { position: 'absolute', bottom: 100, left: 10, right: 10, maxHeight: 200, backgroundColor: colors.surface, borderRadius: 9, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', ...shadows.medium },
  mentionRow: { minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  mentionName: { flex: 1, marginLeft: 8, fontSize: 13, fontWeight: typography.fontWeight.extrabold, color: colors.text },
  mentionRole: { fontSize: 10, color: colors.textSecondary },
});

export default ChatView;
