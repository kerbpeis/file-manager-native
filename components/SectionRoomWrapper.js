// 资料室可视化包装器组件
import React, { useState } from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../constants/theme';
import InfoGraphicView from './InfoGraphicView';

const SectionRoomWrapper = ({ children, knowledgePoints }) => {
  const [showVisualization, setShowVisualization] = useState(false);

 return(
    <View style={styles.container}>
      {/* 视图切换按钮 */}
      <View style={styles.switchBar}>
        <TouchableOpacity
        style={[styles.switchButton, !showVisualization && styles.switchButtonActive]}
          onPress={() => setShowVisualization(false)}
        >
          <MaterialCommunityIcons 
            name="format-list-bulleted" 
           size={20} 
          color={!showVisualization ? colors.white: colors.text} 
          />
          <Text 
          style={[
            styles.switchButtonText,
             !showVisualization && styles.switchButtonTextActive
            ]}
          >
           列表
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
        style={[styles.switchButton, showVisualization && styles.switchButtonActive]}
          onPress={() => setShowVisualization(true)}
        >
          <MaterialCommunityIcons 
            name="chart-bell-curve" 
           size={20} 
          color={showVisualization ? colors.white: colors.text} 
          />
          <Text 
          style={[
            styles.switchButtonText,
             showVisualization && styles.switchButtonTextActive
            ]}
          >
           图表
          </Text>
        </TouchableOpacity>
      </View>

      {/* 内容区域 */}
      {showVisualization ? (
        <InfoGraphicView items={knowledgePoints} />
      ) : (
       children
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  backgroundColor: colors.background,
  },
  switchBar: {
    flexDirection: 'row',
    padding: spacing.medium,
   backgroundColor: colors.white,
   borderBottomWidth:1,
   borderBottomColor: colors.border,
    gap: spacing.small,
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.small,
    paddingHorizontal: spacing.medium,
   borderRadius: borderRadius.button,
   backgroundColor: colors.inputBackground,
    gap: spacing.tiny,
  },
  switchButtonActive: {
  backgroundColor: colors.primary,
  },
  switchButtonText: {
   fontSize: typography.fontSize.small,
   fontWeight: typography.fontWeight.medium,
  color: colors.text,
  },
  switchButtonTextActive: {
  color: colors.white,
   fontWeight: typography.fontWeight.semibold,
  },
});

export default SectionRoomWrapper;
