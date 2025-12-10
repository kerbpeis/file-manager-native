import React, { useCallback, memo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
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
        <MaterialCommunityIcons 
          name="home-outline" 
          size={26} 
          color={selectedTab === 'community' ? '#3B82F6' : '#6B7280'} 
        />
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
        <View style={styles.agentButton}>
          <MaterialCommunityIcons 
            name="robot-love-outline" 
            size={32} 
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
        <MaterialCommunityIcons 
          name="account-outline" 
          size={26} 
          color={selectedTab === 'private' ? '#3B82F6' : '#6B7280'} 
        />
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
    paddingVertical: 10,
    paddingBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 8,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 20,
    flex: 1,
  },
  navItemLeft: {
    paddingLeft: 20,
  },
  navItemRight: {
    paddingRight: 20,
  },
  navItemActive: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    transform: [{ scale: 1.05 }],
  },
  navItemIcon: {
    fontSize: 28,
    marginBottom: 2,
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
    top: -24,
    left: '50%',
    marginLeft: -42,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  agentButtonShadow: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#3B82F6',
    opacity: 0.3,
    transform: [{ scale: 1.2 }],
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 16,
  },
  agentButton: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 24,
  },
});

export default memo(BottomNav);