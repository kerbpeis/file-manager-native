import React, { memo } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from 'react-native';

const DepartmentFilter = ({ selectedDepartment, onDepartmentChange }) => {
  const departments = ['全部部门', '财务部', '市场部', '人力资源部', '技术部', '运营部', '系统管理员'];

  return (
    <View style={styles.container}>
      <Text style={styles.title}>部门筛选</Text>
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
      >
        <View style={styles.filterContainer}>
          {departments.map((department) => (
            <TouchableOpacity
              key={department}
              style={[
                styles.filterButton,
                selectedDepartment === department && styles.filterButtonActive
              ]}
              onPress={() => onDepartmentChange(department)}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  selectedDepartment === department && styles.filterButtonTextActive
                ]}
              >
                {department}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  filterScroll: {
    paddingHorizontal: 12,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingVertical: 4,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterButtonActive: {
    backgroundColor: '#1E40AF',
    borderColor: '#1E40AF',
  },
  filterButtonText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
});

export default memo(DepartmentFilter);