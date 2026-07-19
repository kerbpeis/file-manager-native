import React from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming } from 'react-native-reanimated';
import { colors } from '../constants/theme';

const Skeleton = ({ width, height, borderRadius = 8, style }) => {
  const opacity = useSharedValue(0.3);

  React.useEffect(() => {
    opacity.value = withRepeat(
      withTiming(1, { duration: 1000 }),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.skeleton,
        {
          width,
          height,
          borderRadius,
        },
        animatedStyle,
        style,
      ]}
    />
  );
};

// 骨架屏卡片组件
const SkeletonCard = ({ style }) => (
  <View style={[styles.skeletonCard, style]}>
    <View style={styles.skeletonCardHeader}>
      <Skeleton width={40} height={40} borderRadius={20} />
      <View style={styles.skeletonHeaderText}>
        <Skeleton width={120} height={16} />
        <Skeleton width={80} height={12} style={{ marginTop: 4 }} />
      </View>
    </View>
    <View style={styles.skeletonCardBody}>
      <Skeleton width="100%" height={12} />
      <Skeleton width="80%" height={12} style={{ marginTop: 8 }} />
      <Skeleton width="60%" height={12} style={{ marginTop: 8 }} />
    </View>
    <View style={styles.skeletonCardFooter}>
      <Skeleton width={60} height={20} borderRadius={10} />
    </View>
  </View>
);

// 骨架屏列表组件
const SkeletonList = ({ count = 3, style }) => (
  <View style={style}>
    {Array.from({ length: count }).map((_, index) => (
      <View key={index} style={styles.skeletonListItem}>
        <Skeleton width={44} height={44} borderRadius={8} />
        <View style={styles.skeletonListItemContent}>
          <Skeleton width="60%" height={16} />
          <Skeleton width="40%" height={12} style={{ marginTop: 6 }} />
        </View>
      </View>
    ))}
  </View>
);

// 骨架屏科室卡片组件（用于部门页面）
const SkeletonDepartmentCard = ({ style }) => (
  <View style={[styles.skeletonDepartmentCard, style]}>
    <Skeleton width={56} height={56} borderRadius={28} />
    <View style={styles.skeletonDepartmentContent}>
      <Skeleton width="70%" height={18} />
      <View style={styles.skeletonDepartmentMeta}>
        <View style={styles.skeletonDepartmentMetaItem}>
          <Skeleton width={16} height={14} />
          <Skeleton width={30} height={12} />
        </View>
        <View style={styles.skeletonDepartmentMetaItem}>
          <Skeleton width={16} height={14} />
          <Skeleton width={30} height={12} />
        </View>
      </View>
    </View>
    <Skeleton width={24} height={24} borderRadius={12} />
  </View>
);

// 骨架屏文件项组件（用于知识点详情页）
const SkeletonFileItem = ({ style }) => (
  <View style={[styles.skeletonFileItem, style]}>
    <View style={styles.skeletonFileIcon}>
      <Skeleton width={40} height={40} borderRadius={8} />
    </View>
    <View style={styles.skeletonFileContent}>
      <Skeleton width="70%" height={16} />
      <Skeleton width="50%" height={12} style={{ marginTop: 6 }} />
      <View style={styles.skeletonFileMeta}>
        <Skeleton width={40} height={12} />
        <Skeleton width={30} height={12} style={{ marginLeft: 8 }} />
      </View>
    </View>
    <View style={styles.skeletonFileActions}>
      <Skeleton width={32} height={32} borderRadius={16} />
      <Skeleton width={32} height={32} borderRadius={16} style={{ marginLeft: 8 }} />
      <Skeleton width={32} height={32} borderRadius={16} style={{ marginLeft: 8 }} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: colors.borderSoft,
  },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  skeletonCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  skeletonHeaderText: {
    marginLeft: 14,
    flex: 1,
  },
  skeletonCardBody: {
    marginBottom: 14,
  },
  skeletonCardFooter: {
    alignItems: 'flex-start',
  },
  skeletonListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: colors.glass,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  skeletonListItemContent: {
    marginLeft: 14,
    flex: 1,
  },
  skeletonDepartmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.glass,
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  skeletonDepartmentContent: {
    marginLeft: 14,
    flex: 1,
  },
  skeletonDepartmentMeta: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 10,
  },
  skeletonDepartmentMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  skeletonFileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  skeletonFileIcon: {
    marginRight: 14,
  },
  skeletonFileContent: {
    flex: 1,
  },
  skeletonFileMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  skeletonFileActions: {
    flexDirection: 'row',
  },
});

export {
  Skeleton,
  SkeletonCard,
  SkeletonList,
  SkeletonDepartmentCard,
  SkeletonFileItem,
};