import React from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const DepartmentPage = ({ profession, onBack }) => {
  if (!profession) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <MaterialCommunityIcons name="alert-circle" size={48} color="#EF4444" />
          <Text style={styles.errorText}>专业信息不存在</Text>
          <TouchableOpacity 
            style={[styles.backButton, { backgroundColor: '#3B82F6', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }]} 
            onPress={onBack}
          >
            <Text style={[styles.backButtonText, { color: '#FFFFFF' }]}>返回社区</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{profession.name}</Text>
        <View style={styles.placeholder} />
      </View>

      {/* 科室列表 */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* 专业信息卡片 */}
        <View style={styles.professionCard}>
          <View style={styles.professionHeader}>
            <View style={styles.professionInfo}>
              <Text style={styles.professionName}>{profession.name}</Text>
            </View>
          </View>
          
          {/* 统计信息 */}
          <View style={styles.statistics}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{profession.subcategories?.length || 0}</Text>
              <Text style={styles.statLabel}>下属科室</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>0</Text>
              <Text style={styles.statLabel}>活跃成员</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>0</Text>
              <Text style={styles.statLabel}>共享文件</Text>
            </View>
          </View>
        </View>

        {/* 下属科室 */}
        <View style={styles.departmentsSection}>
          <Text style={styles.sectionTitle}>下属科室</Text>
          {profession.subcategories && profession.subcategories.length > 0 ? (
            <View style={styles.departmentGrid}>
              {profession.subcategories.map((department, index) => (
                <TouchableOpacity 
                  key={index} 
                  style={styles.departmentCard}
                  activeOpacity={0.7}
                >
                  <View style={styles.departmentCardHeader}>
                  <TouchableOpacity style={styles.departmentActions}>
                    <MaterialCommunityIcons name="dots-vertical" size={20} color="#6B7280" />
                  </TouchableOpacity>
                </View>
                  <Text style={styles.departmentName}>{department}</Text>
                  <Text style={styles.departmentMembers}>10 名成员</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="office-building-off" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>暂无下属科室</Text>
              <Text style={styles.emptySubtext}>该专业分类下目前没有创建科室</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: -0.25,
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  professionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  professionHeader: {
    marginBottom: 20,
  },
  professionInfo: {
    flex: 1,
  },
  professionName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.5,
  },
  statistics: {
    flexDirection: 'row',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  statItem: {
    marginRight: 32,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#3B82F6',
  },
  statLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  departmentsSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 20,
    letterSpacing: -0.5,
  },
  departmentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  departmentCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  departmentCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 12,
  },
  departmentActions: {
    padding: 8,
  },
  departmentName: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  departmentMembers: {
    fontSize: 14,
    color: '#6B7280',
  },
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    padding: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6B7280',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 18,
    color: '#EF4444',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  backButtonText: {
    fontSize: 16,
    color: '#3B82F6',
    fontWeight: '600',
  },
});

export default DepartmentPage;