import React, { useState, useRef, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Animated, Alert, Dimensions, Platform, TextInput } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const DepartmentPage = ({ profession, onBack, onDepartmentPress, userDepartment, userSection, checkFilePermission }) => {
  console.log('=== DepartmentPage 渲染 ===');
  console.log('接收到的 profession:', profession);
  console.log('profession.subcategories:', profession?.subcategories);
  // 动画值
  const professionCardOpacity = useRef(new Animated.Value(0)).current;
  const professionCardTranslateY = useRef(new Animated.Value(20)).current;
  const departmentsOpacity = useRef(new Animated.Value(0)).current;
  const departmentsTranslateY = useRef(new Animated.Value(20)).current;

  
  // 搜索功能
  const [searchText, setSearchText] = useState('');
  
  // 过滤科室列表
  const filteredDepartments = profession.subcategories && profession.subcategories.length > 0
    ? profession.subcategories.filter(department => 
        department.toLowerCase().includes(searchText.toLowerCase())
      )
    : [];
  
  // 根据专业名称映射图标
  const getIconForProfession = (name) => {
    const iconMap = {
      '生产技术': 'factory',
      '应急指挥': 'alert-circle',
      '机电设备': 'cog',
      '一通三防': 'fan',
      '地测防治水': 'map-marker-radius',
      '安全监管': 'shield-check'
    };
    return iconMap[name] || 'briefcase-variant';
  };

  // 获取专业对应的颜色
  const getColorForProfession = (name) => {
    const colorMap = {
      '生产技术': '#3498DB',
      '应急指挥': '#EF4444',
      '机电设备': '#2ECC71',
      '一通三防': '#F59E0B',
      '地测防治水': '#8B5CF6',
      '安全监管': '#EC4899'
    };
    return colorMap[name] || '#3498DB';
  };
  
  // 启动动画
  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(professionCardOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(professionCardTranslateY, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(departmentsOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(departmentsTranslateY, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [profession]);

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

  const professionColor = getColorForProfession(profession.name);
  const professionIcon = getIconForProfession(profession.name);

  return (
    <View style={styles.container}>
      {/* 科室列表 */}
      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
      >
        {/* 返回按钮 */}
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={onBack}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1F2937" />
        </TouchableOpacity>
        
        {/* 专业名称 */}
        <Text style={styles.professionTitle}>{profession.name}</Text>

        {/* 搜索框 */}
        <View style={styles.searchContainer}>
          <MaterialCommunityIcons name="magnify" size={20} color="#9CA3AF" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="搜索科室..."
            placeholderTextColor="#9CA3AF"
            value={searchText}
            onChangeText={setSearchText}
          />
          {searchText ? (
            <TouchableOpacity onPress={() => setSearchText('')} activeOpacity={0.7}>
              <MaterialCommunityIcons name="close-circle" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* 下属科室 */}
        <Animated.View 
          style={[
            styles.departmentsSection,
            {
              opacity: departmentsOpacity,
              transform: [{ translateY: departmentsTranslateY }]
            }
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>下属科室</Text>
            {profession.subcategories && profession.subcategories.length > 0 && (
              <Text style={styles.sectionSubtitle}>{filteredDepartments.length} 个科室</Text>
            )}
          </View>
          {filteredDepartments.length > 0 ? (
            <View style={styles.departmentGrid}>
              {filteredDepartments.map((department, index) => (
                <TouchableOpacity 
                  key={index} 
                  style={[
                    styles.departmentCard, 
                    { 
                      backgroundColor: '#FFFFFF',
                      borderLeftWidth: 4,
                      borderLeftColor: professionColor
                    }
                  ]}
                  activeOpacity={0.7}
                  onPress={() => onDepartmentPress(department)}
                >
                  <View style={styles.departmentCardContent}>
                    <Text style={styles.departmentName}>{department}</Text>
                    <View style={styles.departmentMetaInfo}>
                      <Text style={styles.departmentMetaText}>10 名成员 · 24 个知识点</Text>
                    </View>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color="#9CA3AF" />
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="office-building-off" size={64} color="#D1D5DB" />
              <Text style={styles.emptyText}>{searchText ? '未找到匹配的科室' : '暂无下属科室'}</Text>
              <Text style={styles.emptySubtext}>
                {searchText ? '请尝试其他搜索关键词' : '该专业分类下目前没有创建科室'}
              </Text>
              {!searchText && userSection === profession.name && (
                <TouchableOpacity 
                  style={[styles.createButton, { backgroundColor: professionColor }]}
                  onPress={() => Alert.alert('创建科室', '此功能暂未实现')}
                >
                  <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
                  <Text style={styles.createButtonText}>创建科室</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          
        </Animated.View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  backButton: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  professionTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#2C3E50',
    marginBottom: 20,
    letterSpacing: -0.5,
  },
  content: {
    flex: 1,
    padding: 16,
    paddingTop: Platform.OS === 'ios' ? 56 : 48,
    paddingBottom: 80,
    backgroundColor: '#F5F7FA',
  },
  // 搜索框
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E1E8ED',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#1F2937',
    paddingVertical: 12,
  },

  // 统计卡片
  statisticsCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 20,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    marginVertical: 8,
  },
  statLabel: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  departmentsSection: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: -0.5,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '500',
    marginRight: 4,
  },
  departmentGrid: {
    flexDirection: 'column',
    gap: 12,
  },
  departmentCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E1E8ED',
  },
  departmentCardContent: {
    flex: 1,
  },
  departmentIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  departmentName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 8,
    lineHeight: 20,
  },
  departmentStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  departmentMemberInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  departmentMembers: {
    fontSize: 14,
    color: '#6B7280',
  },
  departmentMetaInfo: {
    marginTop: 6,
  },
  departmentMetaText: {
    fontSize: 13,
    color: '#6B7280',
  },
  departmentActivity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activityText: {
    fontSize: 12,
    fontWeight: '500',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  createButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    padding: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 20,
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