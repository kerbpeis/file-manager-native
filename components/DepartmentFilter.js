import React, { memo } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { colors, typography, borderRadius, spacing } from '../constants/theme';

const DepartmentFilter = ({ selectedDepartment, onDepartmentChange }) => {
  // 从专业分类中获取6个专业，加上"全部专业"选项
  const departments = ['全部专业', '生产技术', '应急指挥', '机电设备', '一通三防', '地测防治水', '安全监管'];

  return (
    <View style={styles.container}>
      <Text style={styles.title}>专业筛选</Text>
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
    marginBottom: spacing.medium,
  },
  title: {
    fontSize: typography.fontSize.subtitle,
    fontWeight: typography.fontWeight.semibold,
    color: colors.text,
    marginBottom: spacing.small,
    paddingHorizontal: spacing.medium,
  },
  filterScroll: {
    paddingHorizontal: spacing.small,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingVertical: spacing.xtiny,
  },
  filterButton: {
    paddingHorizontal: spacing.medium,
    paddingVertical: spacing.tiny,
    borderRadius: borderRadius.chip,
    backgroundColor: colors.inputBackground,
    marginHorizontal: spacing.xtiny,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterButtonText: {
    fontSize: typography.fontSize.small,
    color: colors.subtext,
    fontWeight: typography.fontWeight.medium,
  },
  filterButtonTextActive: {
    color: colors.white,
  },
});

export default memo(DepartmentFilter);