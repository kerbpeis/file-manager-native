import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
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

  return (
    <TouchableOpacity 
      style={styles.professionCard} 
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.iconContainer}>
        <MaterialCommunityIcons 
          name={getIconForProfession(profession.name)} 
          size={48} 
          color="#3B82F6" 
        />
      </View>
      <Text style={styles.professionCardTitle}>{profession.name}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  professionCard: {
    width: '31%',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    alignItems: 'center',
    justifyContent: 'center',
    aspectRatio: 1,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  professionCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
});

export default ProfessionCard;