import React, { memo } from 'react';
import { StyleSheet, View, Text, ScrollView, TextInput, TouchableOpacity } from 'react-native';
import ProfessionCard from './ProfessionCard';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// 导入专业分类数据
import { professions } from '../data/mockData';

const TabContent = ({ 
  selectedTab, 
  searchText, 
  setSearchText, 
  onProfessionPress
}) => {

  // 渲染社区标签内容
  const renderCommunityContent = () => (
    <View style={styles.communityContainer}>
      <View style={styles.headerSection}>
        <Text style={styles.tabTitle}>社区</Text>
        <Text style={styles.tabDescription}>用户可以搜索、查看、下载公司各部门创建的文件</Text>
      </View>
      
      {/* 搜索栏 */}
      <View style={styles.searchContainer}>
        <MaterialCommunityIcons name="magnify" size={20} color="#9CA3AF" style={styles.searchIcon} />
        <TextInput
          style={styles.searchBar}
          placeholder="搜索文件"
          placeholderTextColor="#9CA3AF"
          value={searchText}
          onChangeText={setSearchText}
          clearButtonMode="while-editing"
        />
        <TouchableOpacity style={styles.searchButton}>
          <MaterialCommunityIcons name="filter-variant" size={20} color="#6B7280" />
        </TouchableOpacity>
      </View>
      
      {/* 专业分类 */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>专业分类</Text>
        <TouchableOpacity style={styles.viewAllButton}>
          <Text style={styles.viewAllText}>查看全部</Text>
          <MaterialCommunityIcons name="chevron-right" size={16} color="#3B82F6" />
        </TouchableOpacity>
      </View>
      <View style={styles.professionGrid}>
        {professions.map((profession) => (
          <ProfessionCard 
            key={profession.id} 
            profession={profession} 
            onPress={() => onProfessionPress(profession)} 
          />
        ))}
      </View>
    </View>
  );

  // 渲染代理标签内容
  const renderAgentContent = () => (
    <View style={styles.placeholderContainer}>
      <Text style={styles.placeholderTitle}>代理功能</Text>
      <Text style={styles.placeholderDescription}>代理功能正在开发中，敬请期待！</Text>
    </View>
  );

  // 渲染私有标签内容
  const renderPrivateContent = () => (
    <View style={styles.placeholderContainer}>
      <Text style={styles.placeholderTitle}>私有空间</Text>
      <Text style={styles.placeholderDescription}>私有空间功能正在开发中，敬请期待！</Text>
    </View>
  );

  return (
    <ScrollView style={styles.container}>
      {selectedTab === 'community' && renderCommunityContent()}
      {selectedTab === 'agent' && renderAgentContent()}
      {selectedTab === 'private' && renderPrivateContent()}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    paddingBottom: 20,
  },
  communityContainer: {
    flex: 1,
    padding: 16,
  },
  headerSection: {
    marginBottom: 20,
    paddingTop: 8,
  },
  tabTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  tabDescription: {
    fontSize: 16,
    color: '#6B7280',
    lineHeight: 24,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchBar: {
    flex: 1,
    height: 52,
    fontSize: 16,
    color: '#1F2937',
  },
  searchButton: {
    padding: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#3B82F6',
    marginRight: 4,
  },
  professionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  /* 文件列表样式已移除 */
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  placeholderTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
  },
  placeholderDescription: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 300,
  },
});

export default memo(TabContent);