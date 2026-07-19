import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, borderRadius, shadows, spacing, typography, statusColors } from '../../constants/theme';

const taskStatusMeta = statusColors.task;
const priorityMeta = statusColors.priority;

const KANBAN_COLUMNS = [
  { key: 'matching', label: '待匹配', icon: 'account-search-outline' },
  { key: 'pending', label: '待响应', icon: 'account-clock-outline' },
  { key: 'in_progress', label: '进行中', icon: 'progress-check' },
  { key: 'awaiting_confirmation', label: '待确认', icon: 'clipboard-check-outline' },
  { key: 'completed', label: '已完成', icon: 'archive-check-outline' },
];

const KanbanCard = ({ task, usersById, onOpen, progress }) => (
  <TouchableOpacity style={styles.card} onPress={() => onOpen(task.id)} activeOpacity={0.74}>
    <View style={styles.cardPriorityBar}>
      <View style={[styles.priorityDot, { backgroundColor: priorityMeta[task.priority]?.color || priorityMeta.normal.color }]} />
    </View>
    <View style={styles.cardBody}>
      <Text style={styles.cardTitle} numberOfLines={2}>{task.title}</Text>
      <View style={styles.cardMetaRow}>
        <View style={[styles.statusBadge, { backgroundColor: taskStatusMeta[task.status]?.background }]}>
          <Text style={[styles.statusText, { color: taskStatusMeta[task.status]?.color }]}>{taskStatusMeta[task.status]?.label}</Text>
        </View>
        <Text style={styles.deadline} numberOfLines={1}><MaterialCommunityIcons name="clock-outline" size={10} color={colors.textSecondary} /> {task.deadline}</Text>
      </View>
      {progress.total > 0 && (
        <View style={styles.progressWrap}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress.ratio * 100}%` }]} />
          </View>
          <Text style={styles.progressLabel}>{progress.completed}/{progress.total}</Text>
        </View>
      )}
      <View style={styles.avatarStack}>
        {(task.participants || []).filter((p) => p.active).slice(0, 3).map((p, i) => (
          <View key={p.userId} style={[styles.stackedAvatar, { marginLeft: i > 0 ? -6 : 0 }]}>
            <View style={[styles.avatarCircle, { width: 26, height: 26, borderRadius: 13, backgroundColor: usersById[p.userId]?.color || colors.primary }]}>
              <Text style={styles.avatarText}>{usersById[p.userId]?.name?.slice(-1) || '?'}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  </TouchableOpacity>
);

const KanbanView = ({ tasks = [], usersById = {}, onOpenTask, getRequiredSubtaskProgress }) => {
  const { width } = useWindowDimensions();
  const columnWidth = Math.max(220, Math.min(280, (width - spacing.md * 2) / 2.5));

  const tasksByStatus = {};
  KANBAN_COLUMNS.forEach((col) => { tasksByStatus[col.key] = []; });
  tasks.forEach((task) => {
    if (tasksByStatus[task.status]) tasksByStatus[task.status].push(task);
  });

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.board}>
      {KANBAN_COLUMNS.map((col) => {
        const colTasks = tasksByStatus[col.key] || [];
        const meta = taskStatusMeta[col.key] || {};
        return (
          <View key={col.key} style={[styles.column, { width: columnWidth }]}>
            <View style={styles.columnHeader}>
              <View style={[styles.columnIcon, { backgroundColor: meta.background || colors.surfaceMuted }]}>
                <MaterialCommunityIcons name={col.icon} size={16} color={meta.color || colors.textSecondary} />
              </View>
              <Text style={styles.columnTitle}>{col.label}</Text>
              <View style={styles.columnCount}>
                <Text style={styles.columnCountText}>{colTasks.length}</Text>
              </View>
            </View>
            {colTasks.length === 0 ? (
              <View style={styles.emptyColumn}>
                <MaterialCommunityIcons name="tray" size={28} color={colors.textTertiary} />
                <Text style={styles.emptyText}>暂无任务</Text>
              </View>
            ) : (
              colTasks.map((task) => (
                <KanbanCard
                  key={task.id}
                  task={task}
                  usersById={usersById}
                  onOpen={onOpenTask}
                  progress={getRequiredSubtaskProgress?.(task) || { completed: 0, total: 0, ratio: 0 }}
                />
              ))
            )}
          </View>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  board: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: 10 },
  column: { backgroundColor: colors.surfaceSoft, borderRadius: borderRadius.card, borderWidth: 1, borderColor: colors.borderSoft, overflow: 'hidden' },
  columnHeader: { minHeight: 46, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft, backgroundColor: colors.surface },
  columnIcon: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center', marginRight: 7 },
  columnTitle: { flex: 1, fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.black, color: colors.text },
  columnCount: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
  columnCountText: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.textSecondary },
  emptyColumn: { minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: 4 },
  emptyText: { fontSize: 10, color: colors.textTertiary },
  card: {
    margin: 8, marginBottom: 0, flexDirection: 'row',
    backgroundColor: colors.surface, borderRadius: borderRadius.small,
    borderWidth: 1, borderColor: colors.borderSoft, ...shadows.subtle,
  },
  cardPriorityBar: { width: 3, alignSelf: 'stretch', borderTopLeftRadius: borderRadius.small, borderBottomLeftRadius: borderRadius.small },
  priorityDot: { width: '100%', height: '100%', borderTopLeftRadius: borderRadius.small, borderBottomLeftRadius: borderRadius.small },
  cardBody: { flex: 1, padding: 9 },
  cardTitle: { fontSize: 11, lineHeight: 15, fontWeight: typography.fontWeight.extrabold, color: colors.text, marginBottom: 5 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 5 },
  statusBadge: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5 },
  statusText: { fontSize: 8, fontWeight: typography.fontWeight.black },
  deadline: { fontSize: 9, color: colors.textSecondary },
  progressWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 },
  progressTrack: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.borderSoft },
  progressFill: { height: '100%', borderRadius: 2, backgroundColor: colors.primary },
  progressLabel: { fontSize: 8, color: colors.textSecondary },
  avatarStack: { flexDirection: 'row', alignItems: 'center' },
  stackedAvatar: { borderRadius: 13, borderWidth: 1.5, borderColor: colors.white },
  avatarCircle: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.white },
});

export default KanbanView;
