import React, { useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Dimensions, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// 模拟知识点数据
const mockKnowledgePoints = [
  { id: 1, name: '采煤工艺流程', description: '综采工作面作业规程', fileCount: 12, icon: 'book-open-variant' },
  { id: 2, name: '顶板管理措施', description: '顶板支护技术规范', fileCount: 8, icon: 'shield-check' },
  { id: 3, name: '通风系统图', description: '矿井通风网络图', fileCount: 5, icon: 'fan' },
  { id: 4, name: '防治水预案', description: '探放水技术措施', fileCount: 15, icon: 'water' },
  { id: 5, name: '机电设备维护', description: '综采设备检修规程', fileCount: 20, icon: 'cog' },
  { id: 6, name: '安全操作规程', description: '岗位操作注意事项', fileCount: 18, icon: 'alert-circle' },
];

const { width } = Dimensions.get('window');

// 风格1: 卡片堆叠式
const StackedCards = ({ professionColor }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  return (
    <View style={styles.previewContainer}>
      <Text style={styles.previewTitle}>风格1: 卡片堆叠式</Text>
      <View style={styles.stackContainer}>
        {mockKnowledgePoints.map((point, index) => {
          const isSelected = index === selectedIndex;
          const offset = index - selectedIndex;
          return (
            <TouchableOpacity
              key={point.id}
              style={[
                styles.stackedCard,
                {
                  backgroundColor: '#FFFFFF',
                  transform: [
                    { translateY: offset * 30 },
                    { scale: 1 - Math.abs(offset) * 0.05 },
                  ],
                  zIndex: 100 - index,
                  opacity: Math.abs(offset) > 2 ? 0 : 1,
                },
              ]}
              onPress={() => setSelectedIndex(index)}
              activeOpacity={0.9}
            >
              <View style={[styles.cardIcon, { backgroundColor: professionColor + '15' }]}>
                <MaterialCommunityIcons name={point.icon} size={32} color={professionColor} />
              </View>
              <Text style={styles.cardTitle} numberOfLines={2}>{point.name}</Text>
              <Text style={styles.cardDesc} numberOfLines={1}>{point.description}</Text>
              <View style={styles.cardFooter}>
                <MaterialCommunityIcons name="file-document-outline" size={14} color="#9CA3AF" />
                <Text style={styles.cardCount}>{point.fileCount} 个文件</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.pageIndicator}>
        {mockKnowledgePoints.map((_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              index === selectedIndex && { backgroundColor: professionColor, width: 20 },
            ]}
          />
        ))}
      </View>
    </View>
  );
};

// 风格2: 网格盒式
const GridBox = ({ professionColor }) => {
  return (
    <View style={styles.previewContainer}>
      <Text style={styles.previewTitle}>风格2: 网格盒式</Text>
      <View style={[styles.gridBoxContainer, { borderColor: professionColor + '30' }]}>
        <View style={[styles.gridBoxHeader, { backgroundColor: professionColor + '10' }]}>
          <MaterialCommunityIcons name="folder" size={20} color={professionColor} />
          <Text style={[styles.gridBoxTitle, { color: professionColor }]}>知识篮子</Text>
          <Text style={styles.gridBoxCount}>{mockKnowledgePoints.length} 项</Text>
        </View>
        <View style={styles.gridContent}>
          {mockKnowledgePoints.map((point) => (
            <TouchableOpacity
              key={point.id}
              style={[styles.gridItem, { borderColor: '#E5E7EB' }]}
              activeOpacity={0.7}
            >
              <View style={[styles.gridItemIcon, { backgroundColor: professionColor + '15' }]}>
                <MaterialCommunityIcons name={point.icon} size={24} color={professionColor} />
              </View>
              <Text style={styles.gridItemName} numberOfLines={1}>{point.name}</Text>
              <Text style={styles.gridItemCount}>{point.fileCount}文件</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

// 风格3: 标签袋式
const TagBag = ({ professionColor }) => {
  const [expandedId, setExpandedId] = useState(null);

  return (
    <View style={styles.previewContainer}>
      <Text style={styles.previewTitle}>风格3: 标签袋式</Text>
      <View style={styles.tagBagContainer}>
        {mockKnowledgePoints.map((point) => {
          const isExpanded = expandedId === point.id;
          return (
            <TouchableOpacity
              key={point.id}
              style={[
                styles.tagBag,
                { backgroundColor: isExpanded ? '#FFFFFF' : professionColor + '10' },
              ]}
              onPress={() => setExpandedId(isExpanded ? null : point.id)}
              activeOpacity={0.8}
            >
              <View style={styles.tagHeader}>
                <View style={[styles.tagIcon, { backgroundColor: professionColor + '20' }]}>
                  <MaterialCommunityIcons name={point.icon} size={18} color={professionColor} />
                </View>
                <Text style={[styles.tagName, { color: isExpanded ? '#1F2937' : professionColor }]} numberOfLines={1}>
                  {point.name}
                </Text>
                <MaterialCommunityIcons
                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={professionColor}
                />
              </View>
              {isExpanded && (
                <View style={styles.tagContent}>
                  <Text style={styles.tagDesc}>{point.description}</Text>
                  <View style={styles.tagFooter}>
                    <MaterialCommunityIcons name="file-document-outline" size={14} color="#6B7280" />
                    <Text style={styles.tagFileCount}>{point.fileCount} 个文件</Text>
                  </View>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

// 主页面组件
const KnowledgeBasketPreview = ({ profession = '生产技术', onBack }) => {
  const [activeTab, setActiveTab] = useState(0);

  const getProfessionColor = (name) => {
    const colorMap = {
      '生产技术': '#3B82F6',
      '应急指挥': '#EF4444',
      '机电设备': '#10B981',
      '一通三防': '#F59E0B',
      '地测防治水': '#8B5CF6',
      '安全监管': '#EC4899'
    };
    return colorMap[name] || '#3B82F6';
  };

  const professionColor = getProfessionColor(profession);

  return (
    <View style={styles.container}>
      {/* 顶部导航 */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>知识篮子设计预览</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Tab 切换 */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 0 && { backgroundColor: professionColor }]}
          onPress={() => setActiveTab(0)}
        >
          <Text style={[styles.tabText, activeTab === 0 && { color: '#FFFFFF' }]}>卡片堆叠</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 1 && { backgroundColor: professionColor }]}
          onPress={() => setActiveTab(1)}
        >
          <Text style={[styles.tabText, activeTab === 1 && { color: '#FFFFFF' }]}>网格盒式</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 2 && { backgroundColor: professionColor }]}
          onPress={() => setActiveTab(2)}
        >
          <Text style={[styles.tabText, activeTab === 2 && { color: '#FFFFFF' }]}>标签袋式</Text>
        </TouchableOpacity>
      </View>

      {/* 内容区域 */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 0 && <StackedCards professionColor={professionColor} />}
        {activeTab === 1 && <GridBox professionColor={professionColor} />}
        {activeTab === 2 && <TagBag professionColor={professionColor} />}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backBtn: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  placeholder: {
    width: 40,
  },
  tabContainer: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    backgroundColor: '#FFFFFF',
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  previewContainer: {
    marginBottom: 24,
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },

  // 风格1: 卡片堆叠式
  stackContainer: {
    height: 280,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  stackedCard: {
    position: 'absolute',
    width: width - 72,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  cardIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 6,
  },
  cardDesc: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardCount: {
    fontSize: 13,
    color: '#9CA3AF',
  },
  pageIndicator: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D1D5DB',
  },

  // 风格2: 网格盒式
  gridBoxContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  gridBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 10,
  },
  gridBoxTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  gridBoxCount: {
    fontSize: 13,
    color: '#6B7280',
  },
  gridContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 10,
  },
  gridItem: {
    width: '31%',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  gridItemIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  gridItemName: {
    fontSize: 11,
    fontWeight: '500',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 2,
  },
  gridItemCount: {
    fontSize: 10,
    color: '#9CA3AF',
  },

  // 风格3: 标签袋式
  tagBagContainer: {
    gap: 10,
  },
  tagBag: {
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  tagHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  tagIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagName: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  tagContent: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 0,
  },
  tagDesc: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 10,
    lineHeight: 20,
  },
  tagFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tagFileCount: {
    fontSize: 12,
    color: '#6B7280',
  },
});

export default KnowledgeBasketPreview;
