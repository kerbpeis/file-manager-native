import React, { memo } from 'react';
import { StyleSheet, View, Text, ScrollView, TextInput } from 'react-native';
import FileCard from './FileCard';
import DepartmentFilter from './DepartmentFilter';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// 定义专业分类数据 (移到组件外部避免重复创建)
const professions = [
  {
    id: 1,
    name: '采煤',
    description: '采煤工艺与技术交流',
    discussions: '2.3k',
    followers: '5.8k',
    iconName: 'rock',
    iconBgColor: '#1E293B',
    iconTextColor: '#FFFFFF'
  },
  {
    id: 2,
    name: '掘进',
    description: '掘进技术与装备分享',
    discussions: '1.8k',
    followers: '4.2k',
    iconName: 'excavator',
    iconBgColor: '#EF4444',
    iconTextColor: '#FFFFFF'
  },
  {
    id: 3,
    name: '机电',
    description: '机电设备维护与管理',
    discussions: '1.5k',
    followers: '3.9k',
    iconName: 'cog',
    iconBgColor: '#6366F1',
    iconTextColor: '#FFFFFF'
  },
  {
    id: 4,
    name: '运输',
    description: '运输系统优化与安全',
    discussions: '1.2k',
    followers: '3.1k',
    iconName: 'truck',
    iconBgColor: '#10B981',
    iconTextColor: '#FFFFFF'
  },
  {
    id: 5,
    name: '通风',
    description: '通风系统监测与管理',
    discussions: '980',
    followers: '2.7k',
    iconName: 'weather-windy',
    iconBgColor: '#06B6D4',
    iconTextColor: '#FFFFFF'
  },
  {
    id: 6,
    name: '安监',
    description: '安全监控与应急处理',
    discussions: '1.6k',
    followers: '4.5k',
    iconName: 'security',
    iconBgColor: '#F59E0B',
    iconTextColor: '#FFFFFF'
  }
];

const TabContent = ({ 
  selectedTab, 
  searchText, 
  setSearchText, 
  selectedDepartment, 
  onDepartmentChange,
  onFileAction,
  filteredFiles,
  userDepartment
}) => {

  // 渲染社区标签内容
  const renderCommunityContent = () => (
    <>
      <Text style={styles.tabTitle}>社区</Text>
      <Text style={styles.tabDescription}>用户可以搜索、查看、下载公司各部门创建的文件</Text>
      
      {/* 搜索栏 */}
      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchBar}
          placeholder="搜索文件"
          placeholderTextColor="#9CA3AF"
          value={searchText}
          onChangeText={setSearchText}
        />
      </View>
      
      {/* 专业分类 */}
      <Text style={styles.sectionTitle}>专业分类</Text>
      <View style={styles.professionGrid}>
        {professions.map((profession) => (
          <View key={profession.id} style={styles.professionCard}>
            <View style={[styles.professionIconCircle, { backgroundColor: profession.iconBgColor }]}>
              <MaterialCommunityIcons 
                name={profession.iconName} 
                size={28} 
                color={profession.iconTextColor} 
              />
            </View>
            <Text style={styles.professionCardTitle}>{profession.name}</Text>
            <Text style={styles.professionCardDescription}>{profession.description}</Text>
          </View>
        ))}
      </View>
      
      {/* 部门筛选 */}
      <DepartmentFilter 
        selectedDepartment={selectedDepartment} 
        onDepartmentChange={onDepartmentChange}
      />
      
      {/* 文件列表 */}
      <Text style={styles.sectionTitle}>文件列表</Text>
      <View style={styles.filesContainer}>
        {filteredFiles.map((file) => (
          <FileCard 
            key={file.id} 
            file={file} 
            onAction={onFileAction}
            userDepartment={userDepartment}
          />
        ))}
      </View>
    </>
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
    padding: 16,
  },
  tabTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  tabDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 24,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  searchIcon: {
    fontSize: 20,
    marginRight: 8,
    color: '#9CA3AF',
  },
  searchBar: {
    flex: 1,
    height: 48,
    fontSize: 16,
    color: '#1F2937',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  professionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  professionCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  professionIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  professionCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  professionCardDescription: {
    fontSize: 12,
    color: '#6B7280',
  },
  filesContainer: {
    marginBottom: 24,
  },
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  placeholderTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  placeholderDescription: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
  },
});

export default memo(TabContent);