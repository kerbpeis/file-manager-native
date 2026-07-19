import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, borderRadius, shadows, spacing, typography, statusColors } from '../../constants/theme';

const priorityMeta = statusColors.priority;

const CollaborationTemplates = ({ templates = [], onSelect, onClose }) => {
  if (!templates.length) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>选择协作模板</Text>
          <Text style={styles.subtitle}>煤矿常用协作场景，自动填充任务信息</Text>
        </View>
        {onClose && (
          <TouchableOpacity style={styles.closeButton} onPress={onClose} activeOpacity={0.72}>
            <MaterialCommunityIcons name="close" size={21} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {templates.map((template) => (
          <TouchableOpacity
            key={template.id}
            style={styles.card}
            onPress={() => onSelect?.(template)}
            activeOpacity={0.74}
          >
            <View style={styles.cardIcon}>
              <MaterialCommunityIcons name={template.icon || 'clipboard-check-outline'} size={24} color={colors.primary} />
            </View>
            <View style={[styles.priorityBadge, { backgroundColor: priorityMeta[template.priority]?.color || priorityMeta.normal.color }]}>
              <Text style={styles.priorityText}>{priorityMeta[template.priority]?.label || '常规'}</Text>
            </View>
            <Text style={styles.cardTitle} numberOfLines={2}>{template.title}</Text>
            <Text style={styles.cardDesc} numberOfLines={2}>{template.description}</Text>
            <View style={styles.cardMeta}>
              <MaterialCommunityIcons name="format-list-checks" size={14} color={colors.textSecondary} />
              <Text style={styles.cardMetaText}>{template.subtaskTemplates?.length || 0} 项子任务</Text>
            </View>
            <View style={styles.skillRow}>
              {template.skills.split(/[、,，]/).slice(0, 3).map((skill) => (
                <Text key={skill.trim()} style={styles.skillTag} numberOfLines={1}>{skill.trim()}</Text>
              ))}
            </View>
            <View style={styles.applyHint}>
              <MaterialCommunityIcons name="arrow-right-circle-outline" size={18} color={colors.primary} />
              <Text style={styles.applyHintText}>使用此模板</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md, paddingTop: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: spacing.sm, paddingHorizontal: 2 },
  title: { fontSize: typography.fontSize.small, fontWeight: typography.fontWeight.black, color: colors.text },
  subtitle: { marginTop: 3, fontSize: typography.fontSize.tiny, color: colors.textSecondary },
  closeButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.input, backgroundColor: colors.surfaceSoft },
  scroll: { gap: 10, paddingRight: spacing.md },
  card: {
    width: 200, minHeight: 250, padding: 14,
    backgroundColor: colors.surface, borderRadius: borderRadius.card,
    borderWidth: 1, borderColor: colors.borderSoft,
    ...shadows.light,
  },
  cardIcon: {
    width: 44, height: 44, borderRadius: borderRadius.input,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.primarySoft, marginBottom: 10,
  },
  priorityBadge: {
    alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 2,
    borderRadius: borderRadius.small, marginBottom: spacing.sm,
  },
  priorityText: { fontSize: 9, fontWeight: typography.fontWeight.black, color: colors.white },
  cardTitle: { fontSize: typography.fontSize.small, lineHeight: 18, fontWeight: typography.fontWeight.black, color: colors.text, marginBottom: 5 },
  cardDesc: { fontSize: 10, lineHeight: 15, color: colors.textSecondary, marginBottom: spacing.sm },
  cardMeta: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  cardMetaText: { marginLeft: 5, fontSize: 10, color: colors.textSecondary },
  skillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginBottom: 10 },
  skillTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: borderRadius.small, backgroundColor: colors.surfaceMuted, fontSize: 8, fontWeight: typography.fontWeight.bold, color: colors.primaryDark },
  applyHint: { flexDirection: 'row', alignItems: 'center', marginTop: 'auto' },
  applyHintText: { marginLeft: 5, fontSize: 11, fontWeight: typography.fontWeight.extrabold, color: colors.primary },
});

export default CollaborationTemplates;
