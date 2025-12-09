import React, { useCallback, memo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';

// 定义底部导航标签数据 (移到组件外部避免重复创建)
const tabs = [
  { id: 'community', name: '社区', icon: '🏢' },
  { id: 'agent', name: '智能体', icon: '🔍' },
  { id: 'private', name: '我的', icon: '👤' },
];

const BottomNav = ({ selectedTab, onTabChange }) => {

  return (
    <View style={styles.bottomNav}>
      {tabs.map((tab) => (
        <TouchableOpacity 
          key={tab.id}
          style={[
            styles.navItem, 
            selectedTab === tab.id && styles.navItemActive
          ]} 
          onPress={useCallback(() => onTabChange(tab.id), [onTabChange, tab.id])}
          activeOpacity={0.7}
        >
          <Text style={styles.navItemIcon}>{tab.icon}</Text>
          <Text style={[
            styles.navItemLabel, 
            selectedTab === tab.id && styles.navItemLabelActive
          ]}>
            {tab.name}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingVertical: 10,
    paddingBottom: 20,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  navItemActive: {
    // Additional styles for active tab if needed
  },
  navItemIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  navItemLabel: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  navItemLabelActive: {
    color: '#3B82F6',
    fontWeight: '600',
  },
});

export default memo(BottomNav);