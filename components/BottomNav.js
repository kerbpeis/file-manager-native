import React, { memo, useRef, useEffect } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View, Vibration, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, borderRadius, shadows, spacing, typography } from '../constants/theme';

// 触觉反馈函数
const triggerHapticFeedback = () => {
  if (Platform.OS === 'android') {
    Vibration.vibrate(10);
  }
};

const tabs = [
  {
    id: 'community',
    name: '搭子',
    icon: 'handshake-outline',
    activeIcon: 'handshake',
  },
  {
    id: 'library',
    name: '资料库',
    icon: 'folder-multiple-outline',
    activeIcon: 'folder-multiple',
  },
  {
    id: 'agent',
    name: '智能体',
    icon: 'robot-outline',
    activeIcon: 'robot',
  },
  {
    id: 'private',
    name: '我的',
    icon: 'account-circle-outline',
    activeIcon: 'account-circle',
    hasNotification: true,
  },
];

const TabItem = ({ tab, active, onPress }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (active) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [active]);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.92,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  return (
    <TouchableOpacity
      style={[styles.navItem, active && styles.navItemActive]}
      onPress={() => onPress(tab.id)}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={1}
      accessibilityLabel={tab.name}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
    >
      <Animated.View
        style={[
          styles.iconContainer,
          active && styles.iconContainerActive,
          { transform: [{ scale: Animated.multiply(pulseAnim, scaleAnim) }] },
        ]}
      >
        <MaterialCommunityIcons
          name={active ? tab.activeIcon : tab.icon}
          size={24}
          color={active ? colors.primary : colors.textSecondary}
        />
        {tab.hasNotification && (
          <View style={[styles.notificationDot, active && styles.notificationDotActive]} />
        )}
      </Animated.View>
      <Text style={[styles.navLabel, active && styles.navLabelActive]} numberOfLines={1}>
        {tab.name}
      </Text>
      {active && <View style={styles.indicatorLine} />}
    </TouchableOpacity>
  );
};

const BottomNav = ({ selectedTab, onTabChange }) => {
  const insets = useSafeAreaInsets();

  const handleTabPress = (tabId) => {
    triggerHapticFeedback();
    onTabChange(tabId);
  };

  return (
    <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, Platform.OS === 'web' ? 10 : 7) }]}>
      {tabs.map((tab) => (
        <TabItem
          key={tab.id}
          tab={tab}
          active={selectedTab === tab.id}
          onPress={handleTabPress}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  bottomNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    paddingBottom: Platform.OS === 'web' ? spacing.sm : spacing.sm,
    paddingHorizontal: spacing.sm,
    ...shadows.light,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    position: 'relative',
    outlineStyle: 'none',
  },
  navItemActive: {
    // 激活状态由 indicatorLine 和颜色变化表示
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    outlineStyle: 'none',
  },
  iconContainerActive: {
    backgroundColor: colors.primarySoft,
  },
  navLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 4,
    fontWeight: typography.fontWeight.medium,
  },
  navLabelActive: {
    color: colors.primary,
    fontWeight: typography.fontWeight.semibold,
  },
  indicatorLine: {
    position: 'absolute',
    bottom: 0,
    width: 24,
    height: 3,
    backgroundColor: colors.primary,
    borderRadius: 1.5,
  },
  notificationDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.error,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  notificationDotActive: {
    right: 8,
  },
});

export default memo(BottomNav);
