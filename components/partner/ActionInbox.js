import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, borderRadius, shadows, spacing, typography } from '../../constants/theme';
import { actionInboxMeta } from '../../services/ActionInboxService';

const getToneStyle = (tone) => ({
  danger: { color: colors.error, background: colors.errorSoft },
  warning: { color: colors.warningText, background: colors.warningSoft },
  info: { color: colors.infoText, background: colors.infoSoft },
  success: { color: colors.successText, background: colors.successSoft },
  neutral: { color: colors.textSecondary, background: colors.surfaceMuted },
}[tone] || { color: colors.textSecondary, background: colors.surfaceMuted });

const ActionInbox = ({ items = [], showAll, onToggleShowAll, onOpenItem }) => {
  if (!items.length) return null;
  const visibleItems = showAll ? items : items.slice(0, 3);
  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>工作处理中心</Text>
          <Text style={styles.title}>待我处理 <Text style={styles.count}>{items.length}</Text></Text>
        </View>
        {items.length > 3 && (
          <TouchableOpacity style={styles.more} onPress={() => onToggleShowAll(!showAll)} activeOpacity={0.74}>
            <Text style={styles.moreText}>{showAll ? '收起' : '查看全部'}</Text>
            <MaterialCommunityIcons name={showAll ? 'chevron-up' : 'chevron-right'} size={17} color={colors.primary} />
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.list}>
        {visibleItems.map((item) => {
          const meta = actionInboxMeta[item.type] || actionInboxMeta.recruiting;
          const tone = getToneStyle(meta.tone);
          return (
            <TouchableOpacity key={item.id} style={styles.row} onPress={() => onOpenItem(item)} activeOpacity={0.74}>
              <View style={[styles.icon, { backgroundColor: tone.background }]}>
                <MaterialCommunityIcons name={meta.icon} size={20} color={tone.color} />
              </View>
              <View style={styles.body}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.summary} numberOfLines={1}>{item.summary}</Text>
              </View>
              <View style={styles.button}>
                <Text style={styles.buttonText}>{item.actionLabel}</Text>
                <MaterialCommunityIcons name="chevron-right" size={16} color={colors.primary} />
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: { marginHorizontal: spacing.md, marginBottom: 14, overflow: 'hidden', borderRadius: borderRadius.button, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft, ...shadows.light },
  header: { minHeight: 66, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  eyebrow: { marginBottom: 3, fontSize: 10, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  title: { fontSize: 17, fontWeight: typography.fontWeight.black, color: colors.text },
  count: { color: colors.error },
  more: { minHeight: 36, paddingLeft: 10, flexDirection: 'row', alignItems: 'center' },
  moreText: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
  list: { backgroundColor: colors.surface },
  row: { minHeight: 72, paddingHorizontal: 13, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  icon: { width: 40, height: 40, borderRadius: borderRadius.input, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, marginLeft: 10 },
  itemTitle: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  summary: { marginTop: 3, fontSize: typography.fontSize.tiny, color: colors.textSecondary },
  button: { minHeight: 34, marginLeft: spacing.sm, paddingLeft: 9, flexDirection: 'row', alignItems: 'center', borderLeftWidth: 1, borderLeftColor: colors.borderSoft },
  buttonText: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
});

export default ActionInbox;
