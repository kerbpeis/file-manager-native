// 知识点可视化测试页面
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius, shadows } from '../constants/theme';
import InfoGraphicView from './InfoGraphicView';

// 模拟数据
const mockKnowledgePoints = [
  { id: 1, name: '瓦斯治理要点', profession: '生产技术', department: '生产技术部' },
  { id: 2, name: '通风系统管理', profession: '一通三防', department: '生产技术部' },
  { id: 3, name: '设备维护规程', profession: '机电设备', department: '机电管理部' },
  { id: 4, name: '安全生产标准', profession: '安全监管', department: '安全监察部' },
  { id: 5, name: '应急指挥流程', profession: '应急指挥', department: '调度指挥中心' },
  { id: 6, name: '地质勘探技术', profession: '地测防治水', department: '地质测量部' },
  { id: 7, name: '采煤工艺技术', profession: '生产技术', department: '生产技术部' },
  { id: 8, name: '火灾应急预案', profession: '一通三防', department: '生产技术部' },
  { id: 9, name: '电气设备检修', profession: '机电设备', department: '机电管理部' },
  { id: 10, name: '安全检查细则', profession: '安全监管', department: '安全监察部' },
  { id: 11, name: '瓦斯监测技术', profession: '生产技术', department: '生产技术部' },
  { id: 12, name: '防尘措施管理', profession: '一通三防', department: '生产技术部' },
];

const VisualizationTestPage = () => {
  const [showVisualization, setShowVisualization] = useState(false);

 return(
    <View style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => setShowVisualization(false)}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>资料室 - 可视化测试</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* 工具栏 */}
      <View style={styles.toolbar}>
        {!showVisualization ? (
          <TouchableOpacity
           style={styles.toolButton}
            onPress={() => setShowVisualization(true)}
          >
            <MaterialCommunityIcons name="chart-bell-curve" size={20} color={colors.text} />
            <Text style={styles.toolButtonText}>图表</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
           style={styles.toolButtonActive}
            onPress={() => setShowVisualization(false)}
          >
            <MaterialCommunityIcons name="format-list-bulleted" size={20} color={colors.white} />
            <Text style={[styles.toolButtonText, styles.toolButtonTextActive]}>列表</Text>
          </TouchableOpacity>
        )}
        
        <TouchableOpacity style={styles.toolButton}>
          <MaterialCommunityIcons name="magnify" size={20} color={colors.text} />
          <Text style={styles.toolButtonText}>搜索</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.toolButton}>
          <MaterialCommunityIcons name="plus" size={20} color={colors.text} />
          <Text style={styles.toolButtonText}>添加</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.toolButton}>
          <MaterialCommunityIcons name="folder-upload" size={20} color={colors.text} />
          <Text style={styles.toolButtonText}>导入</Text>
        </TouchableOpacity>
      </View>

      {/* 内容区域 */}
      {showVisualization ? (
        <View style={styles.content}>
          <InfoGraphicView items={mockKnowledgePoints} />
        </View>
      ) : (
        /* 列表视图 */
        <View style={styles.listContent}>
          <Text style={styles.sectionTitle}>知识篮子（共 {mockKnowledgePoints.length} 个）</Text>
          
          {mockKnowledgePoints.map((item) => (
            <View key={item.id} style={styles.card}>
              <View 
               style={[
                 styles.colorBar, 
                  { backgroundColor: getColorForProfession(item.profession) }
                ]} 
              />
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardSubtitle}>{item.profession} · {item.department}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

// 根据专业获取颜色
const getColorForProfession= (profession) => {
  const colorMap = {
    '生产技术': '#3498DB',
    '应急指挥': '#EF4444',
    '机电设备': '#2ECC71',
    '一通三防': '#F59E0B',
    '地测防治水': '#8B5CF6',
    '安全监管': '#EC4899',
  };
 return colorMap[profession] || '#3498DB';
};

const styles = StyleSheet.create({
  container: {
   flex: 1,
  backgroundColor: colors.background,
  },
  header: {
   flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.medium,
    paddingVertical: spacing.medium,
    paddingTop: Platform.OS === 'ios' ? 56 : 48,
  backgroundColor: colors.white,
   borderBottomWidth: 1,
   borderBottomColor: colors.border,
  },
  headerTitle: {
   fontSize: typography.fontSize.subtitle,
   fontWeight: typography.fontWeight.bold,
  color: colors.text,
  },
  toolbar: {
   flexDirection: 'row',
    padding: spacing.medium,
    gap: spacing.small,
  backgroundColor: colors.white,
   borderBottomWidth: 1,
   borderBottomColor: colors.border,
  },
  toolButton: {
   flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.small,
    paddingHorizontal: spacing.medium,
  borderRadius: borderRadius.button,
  backgroundColor: colors.inputBackground,
    gap: spacing.tiny,
  },
  toolButtonActive: {
   flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.small,
    paddingHorizontal: spacing.medium,
  borderRadius: borderRadius.button,
  backgroundColor: colors.primary,
    gap: spacing.tiny,
  },
  toolButtonText: {
   fontSize: typography.fontSize.small,
   fontWeight: typography.fontWeight.medium,
  color: colors.text,
  },
  toolButtonTextActive: {
  color: colors.white,
   fontWeight: typography.fontWeight.semibold,
  },
  content: {
   flex: 1,
  },
  listContent: {
   flex: 1,
    padding: spacing.medium,
  },
  sectionTitle: {
   fontSize: typography.fontSize.smallTitle,
   fontWeight: typography.fontWeight.bold,
  color: colors.text,
   marginBottom: spacing.medium,
  },
  card: {
   flexDirection: 'row',
  backgroundColor: colors.white,
   borderRadius: borderRadius.card,
    marginBottom: spacing.small,
    ...shadows.light,
  },
  colorBar: {
    width: 6,
   borderTopLeftRadius: borderRadius.card,
   borderBottomLeftRadius: borderRadius.card,
  },
  cardContent: {
   flex: 1,
    padding: spacing.medium,
  },
  cardTitle: {
   fontSize: typography.fontSize.body,
   fontWeight: typography.fontWeight.semibold,
  color: colors.text,
   marginBottom: spacing.tiny,
  },
  cardSubtitle: {
   fontSize: typography.fontSize.small,
  color: colors.textSecondary,
  },
});

export default VisualizationTestPage;
