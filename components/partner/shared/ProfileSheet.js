import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, borderRadius, spacing, typography } from '../../../constants/theme';
import { Avatar } from './Avatar';

const ProfileSheet = ({ user, onClose, onStartChat, onRequestAssist, presenceMeta }) => {
  if (!user) return null;
  const meta = presenceMeta[user.presence] || presenceMeta.offline;
  return (
    <View style={styles.profileSheet}>
      <View style={styles.sheetHandle} />
      <View style={styles.profileTop}>
        <Avatar user={user} size={66} showPresence />
        <View style={styles.profileIdentity}>
          <Text style={styles.profileName}>{user.name}</Text>
          <Text style={styles.profileRole}>{user.role}</Text>
          <View style={[styles.profilePresence, { backgroundColor: meta.background }]}>
            <Text style={[styles.profilePresenceText, { color: meta.color }]}>{meta.label}</Text>
          </View>
        </View>
      </View>
      <Text style={styles.profileOrg}>{user.profession} · {user.section}</Text>
      <View style={styles.skillWrap}>
        {(user.skills || []).map((skill) => (
          <View key={skill} style={styles.skillChip}>
            <Text style={styles.skillText}>{skill}</Text>
          </View>
        ))}
      </View>
      <View style={styles.profileActions}>
        <TouchableOpacity style={styles.profileSecondaryAction} onPress={() => { onRequestAssist?.(user.id); onClose?.(); }} activeOpacity={0.76}>
          <MaterialCommunityIcons name="handshake-outline" size={20} color={colors.primary} />
          <Text style={styles.profileSecondaryText}>请TA协助</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.profilePrimaryAction} onPress={() => { onStartChat?.(user.id); onClose?.(); }} activeOpacity={0.76}>
          <MaterialCommunityIcons name="message-text-outline" size={20} color={colors.white} />
          <Text style={styles.profilePrimaryText}>发起聊天</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  profileSheet: { padding: 18, paddingBottom: 26, backgroundColor: colors.surface, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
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
});

export default ProfileSheet;
