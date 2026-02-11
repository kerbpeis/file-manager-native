import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Dimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const ProfessionCard = ({ profession, onPress }) => {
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
      '生产技术': '#3B82F6',
      '应急指挥': '#EF4444',
      '机电设备': '#10B981',
      '一通三防': '#F59E0B',
      '地测防治水': '#8B5CF6',
      '安全监管': '#EC4899'
    };
    return colorMap[name] || '#3B82F6';
  };

  const iconColor = getColorForProfession(profession.name);

  return (
    <View style={styles.professionCardWrapper}>
      <TouchableOpacity 
        style={styles.professionCard}
        onPress={onPress}
        activeOpacity={0.8}
      >
        <View style={[styles.iconContainer, { backgroundColor: iconColor + '20' }]}>
          <MaterialCommunityIcons 
            name={getIconForProfession(profession.name)} 
            size={48} 
            color={iconColor}
          />
        </View>
        <Text style={[styles.professionName, { color: iconColor }]}>{profession.name}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  professionCardWrapper: {
    width: '30%',
    marginBottom: 16,
  },
  professionCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    alignItems: 'center',
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  professionName: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default ProfessionCard;