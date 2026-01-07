import React, { useCallback, memo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// 定义底部导航标签数据 (移到组件外部避免重复创建)
const tabs = [
  { id: 'community', name: '社区', icon: 'home-outline' },
  { id: 'agent', name: '智能体', icon: 'robot-love-outline' },
  { id: 'private', name: '我的', icon: 'account-outline' },
];

const BottomNav = ({ selectedTab, onTabChange }) => {

  return (
    <View style={styles.bottomNav}>
      {/* 左侧：社区 */}
      <TouchableOpacity 
        style={[
          styles.navItem, 
          styles.navItemLeft,
          selectedTab === 'community' && styles.navItemActive
        ]} 
        onPress={useCallback(() => onTabChange('community'), [onTabChange])}
        activeOpacity={0.7}
      >
        <View style={[
          styles.navItemIconContainer,
          selectedTab === 'community' && styles.navItemIconContainerActive
        ]}>
          <MaterialCommunityIcons 
            name="home-outline" 
            size={28} 
            color={selectedTab === 'community' ? '#3B82F6' : '#6B7280'} 
          />
        </View>
        <Text style={[
          styles.navItemLabel, 
          selectedTab === 'community' && styles.navItemLabelActive
        ]}>
          社区
        </Text>
      </TouchableOpacity>
      
      {/* 中间：智能体（突出显示） */}
      <TouchableOpacity 
        style={styles.agentButtonContainer}
        onPress={useCallback(() => onTabChange('agent'), [onTabChange])}
        activeOpacity={0.8}
      >
        <View style={styles.agentButtonShadow} />
        <View style={[
          styles.agentButton,
          selectedTab === 'agent' && styles.agentButtonActive
        ]}>
          <MaterialCommunityIcons 
            name="robot-love-outline" 
            size={36} 
            color="#FFFFFF" 
          />
        </View>
      </TouchableOpacity>
      
      {/* 右侧：我的 */}
      <TouchableOpacity 
        style={[
          styles.navItem, 
          styles.navItemRight,
          selectedTab === 'private' && styles.navItemActive
        ]} 
        onPress={useCallback(() => onTabChange('private'), [onTabChange])}
        activeOpacity={0.7}
      >
        <View style={[
          styles.navItemIconContainer,
          selectedTab === 'private' && styles.navItemIconContainerActive
        ]}>
          <MaterialCommunityIcons 
            name="account-outline" 
            size={28} 
            color={selectedTab === 'private' ? '#3B82F6' : '#6B7280'} 
          />
        </View>
        <Text style={[
          styles.navItemLabel, 
          selectedTab === 'private' && styles.navItemLabelActive
        ]}>
          我的
        </Text>
      </TouchableOpacity>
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
    paddingVertical: 12,
    paddingBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 10,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    flex: 1,
    borderRadius: 16,
    marginHorizontal: 8,
  },
  navItemLeft: {
    paddingLeft: 16,
  },
  navItemRight: {
    paddingRight: 16,
  },
  navItemActive: {
    backgroundColor: '#F3F4F6',
    transform: [{ scale: 1.05 }],
  },
  navItemIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  navItemIconContainerActive: {
    backgroundColor: '#EFF6FF',
  },
  navItemLabel: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  navItemLabelActive: {
    color: '#3B82F6',
    fontWeight: '700',
  },
  agentButtonContainer: {
    position: 'absolute',
    top: -28,
    left: '50%',
    marginLeft: -48,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  agentButtonShadow: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#3B82F6',
    opacity: 0.3,
    transform: [{ scale: 1.2 }],
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 20,
  },
  agentButton: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 30,
  },
  agentButtonActive: {
    backgroundColor: '#4F46E5',
    transform: [{ scale: 1.05 }],
  },
});

export default memo(BottomNav);