import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../../constants/theme';

// Simple pulsing skeleton block using React Native's built-in opacity animation
const SkeletonBlock = ({ width, height, borderRadius = 8, style }) => (
  <View style={[{ width, height, borderRadius, backgroundColor: colors.borderSoft }, style]} />
);

// Full hub loading skeleton
export const SkeletonHub = () => (
  <View style={styles.container}>
    {/* Header */}
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        <SkeletonBlock width={42} height={42} borderRadius={21} />
        <View style={{ marginLeft: 11 }}>
          <SkeletonBlock width={60} height={22} borderRadius={6} />
          <SkeletonBlock width={100} height={14} borderRadius={4} style={{ marginTop: 6 }} />
        </View>
      </View>
      <SkeletonBlock width={75} height={32} borderRadius={8} />
    </View>

    {/* Search bar */}
    <View style={styles.searchRow}>
      <View style={{ flex: 1 }}>
        <SkeletonBlock width="100%" height={46} borderRadius={9} />
      </View>
      <SkeletonBlock width={46} height={46} borderRadius={9} />
    </View>

    {/* Action inbox */}
    <View style={styles.card}>
      <SkeletonBlock width="100%" height={66} borderRadius={0} />
      <SkeletonBlock width="100%" height={72} borderRadius={0} style={{ marginTop: 1 }} />
    </View>

    {/* Segmented control */}
    <View style={styles.segmentRow}>
      <SkeletonBlock width={80} height={38} borderRadius={7} />
      <SkeletonBlock width={80} height={38} borderRadius={7} />
    </View>

    {/* Section heading */}
    <SkeletonBlock width={80} height={20} borderRadius={5} style={{ marginTop: 14 }} />
    <SkeletonBlock width={55} height={14} borderRadius={4} style={{ marginTop: 8 }} />

    {/* Filter chips */}
    <View style={styles.chipRow}>
      <SkeletonBlock width={50} height={33} borderRadius={7} />
      <SkeletonBlock width={60} height={33} borderRadius={7} />
      <SkeletonBlock width={50} height={33} borderRadius={7} />
      <SkeletonBlock width={70} height={33} borderRadius={7} />
    </View>

    {/* List items */}
    <View style={styles.card}>
      {[...Array(5)].map((_, i) => (
        <View key={i} style={styles.listRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <SkeletonBlock width={52} height={52} borderRadius={26} />
            <View style={{ flex: 1, marginLeft: 11 }}>
              <SkeletonBlock width="65%" height={16} borderRadius={4} />
              <SkeletonBlock width="85%" height={13} borderRadius={4} style={{ marginTop: 7 }} />
              <SkeletonBlock width="40%" height={11} borderRadius={4} style={{ marginTop: 6 }} />
            </View>
          </View>
        </View>
      ))}
    </View>
  </View>
);

// Chat loading skeleton
export const SkeletonChat = () => (
  <View style={styles.container}>
    {/* Chat header */}
    <View style={styles.chatHeader}>
      <SkeletonBlock width={42} height={42} borderRadius={8} />
      <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 10 }}>
        <SkeletonBlock width={100} height={16} borderRadius={5} />
        <SkeletonBlock width={70} height={12} borderRadius={4} style={{ marginTop: 5 }} />
      </View>
      <SkeletonBlock width={42} height={42} borderRadius={8} />
    </View>

    {/* Messages */}
    <View style={{ flex: 1, padding: 14 }}>
      {/* Task summary card */}
      <SkeletonBlock width="100%" height={100} borderRadius={10} style={{ marginBottom: 17 }} />

      {/* Timeline label */}
      <SkeletonBlock width={40} height={20} borderRadius={5} style={{ alignSelf: 'center', marginBottom: 14 }} />

      {/* Messages */}
      <View style={{ alignItems: 'flex-start', gap: 14 }}>
        <SkeletonBlock width="72%" height={52} borderRadius={10} />
        <SkeletonBlock width="55%" height={40} borderRadius={10} style={{ alignSelf: 'flex-end' }} />
        <View style={{ alignSelf: 'center' }}>
          <SkeletonBlock width={200} height={36} borderRadius={7} />
        </View>
        <SkeletonBlock width="65%" height={52} borderRadius={10} />
        <SkeletonBlock width="48%" height={40} borderRadius={10} style={{ alignSelf: 'flex-end' }} />
      </View>
    </View>

    {/* Composer */}
    <View style={styles.composer}>
      <View style={{ flexDirection: 'row', gap: 14, marginBottom: 8 }}>
        <SkeletonBlock width={32} height={32} borderRadius={16} />
        <SkeletonBlock width={32} height={32} borderRadius={16} />
        <SkeletonBlock width={32} height={32} borderRadius={16} />
        <SkeletonBlock width={32} height={32} borderRadius={16} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <SkeletonBlock width="82%" height={42} borderRadius={9} />
        <SkeletonBlock width={42} height={42} borderRadius={9} />
      </View>
    </View>
  </View>
);

// Task workspace loading skeleton
export const SkeletonTaskWorkspace = () => (
  <View style={styles.container}>
    {/* Header */}
    <View style={styles.chatHeader}>
      <SkeletonBlock width={42} height={42} borderRadius={8} />
      <View style={{ flex: 1, paddingHorizontal: 10 }}>
        <SkeletonBlock width={80} height={16} borderRadius={5} />
        <SkeletonBlock width={140} height={12} borderRadius={4} style={{ marginTop: 5 }} />
      </View>
      <SkeletonBlock width={42} height={42} borderRadius={8} />
    </View>

    <View style={{ flex: 1, padding: 14 }}>
      {/* Workspace card */}
      <View style={[styles.card, { padding: 14, marginBottom: 20 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <SkeletonBlock width={100} height={16} borderRadius={4} />
          <SkeletonBlock width={50} height={20} borderRadius={5} />
        </View>
        <SkeletonBlock width="90%" height={20} borderRadius={5} style={{ marginTop: 12 }} />
        <SkeletonBlock width="100%" height={40} borderRadius={5} style={{ marginTop: 8 }} />
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
          <SkeletonBlock width={50} height={16} borderRadius={4} />
          <SkeletonBlock width={80} height={16} borderRadius={4} />
        </View>

        {/* Participants section */}
        <SkeletonBlock width={100} height={14} borderRadius={4} style={{ marginTop: 18 }} />
        {[...Array(3)].map((_, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
            <SkeletonBlock width={34} height={34} borderRadius={17} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <SkeletonBlock width={60} height={14} borderRadius={4} />
              <SkeletonBlock width={40} height={11} borderRadius={4} style={{ marginTop: 4 }} />
            </View>
            <SkeletonBlock width={50} height={22} borderRadius={5} />
          </View>
        ))}

        {/* Subtasks section */}
        <SkeletonBlock width={100} height={14} borderRadius={4} style={{ marginTop: 18 }} />
        <SkeletonBlock width="100%" height={5} borderRadius={3} style={{ marginTop: 10 }} />
        <SkeletonBlock width="50%" height={12} borderRadius={4} style={{ marginTop: 6 }} />
        {[...Array(3)].map((_, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
            <SkeletonBlock width={22} height={22} borderRadius={11} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <SkeletonBlock width="70%" height={14} borderRadius={4} />
              <SkeletonBlock width="40%" height={11} borderRadius={4} style={{ marginTop: 4 }} />
            </View>
          </View>
        ))}
      </View>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceSoft },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingBottom: 14, paddingTop: 32,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.borderSoft,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', marginTop: 14,
    paddingHorizontal: spacing.md, gap: 9,
  },
  card: {
    marginHorizontal: spacing.md, marginTop: 14, overflow: 'hidden',
    borderRadius: 11, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.borderSoft,
  },
  segmentRow: {
    flexDirection: 'row', gap: 8, marginTop: 14,
    marginHorizontal: spacing.md, paddingHorizontal: 2,
  },
  chipRow: {
    flexDirection: 'row', gap: 7, marginTop: 10,
    paddingHorizontal: spacing.md,
  },
  listRow: {
    minHeight: 82, paddingHorizontal: 13, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: colors.borderSoft,
  },
  chatHeader: {
    minHeight: 78, paddingHorizontal: 10, paddingBottom: 10, paddingTop: 28,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  composer: {
    paddingHorizontal: 10, paddingTop: 10, paddingBottom: 20,
    backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
  },
});
