import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, typography, statusColors } from '../../../constants/theme';

const presenceMeta = statusColors.presence;
const taskStatusMeta = statusColors.task;

export const Avatar = ({ user, size = 48, showPresence = false }) => {
  const meta = presenceMeta[user?.presence] || presenceMeta.offline;
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: user?.color || colors.primary }]}>
        <Text style={[styles.avatarText, { fontSize: Math.max(13, size * 0.36) }]}>{user?.name?.slice(-1) || '群'}</Text>
      </View>
      {showPresence && (
        <View style={[styles.presenceDot, { backgroundColor: meta.color }]} />
      )}
    </View>
  );
};

export const StatusBadge = ({ status, compact = false }) => {
  const meta = taskStatusMeta[status] || presenceMeta[status] || presenceMeta.offline;
  return (
    <View style={[styles.statusBadge, { backgroundColor: meta.background }, compact && styles.statusBadgeCompact]}>
      <View style={[styles.statusBadgeDot, { backgroundColor: meta.color }]} />
      <Text style={[styles.statusBadgeText, { color: meta.color }]}>{meta.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' },
  avatarText: { color: colors.white, fontWeight: typography.fontWeight.extrabold },
  presenceDot: { position: 'absolute', right: 0, bottom: 1, width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: colors.white },
  statusBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: 10 },
  statusBadgeCompact: { paddingHorizontal: 7, paddingVertical: 3 },
  statusBadgeDot: { width: 6, height: 6, borderRadius: 3, marginRight: 5 },
  statusBadgeText: { fontSize: 10, fontWeight: typography.fontWeight.extrabold },
});
