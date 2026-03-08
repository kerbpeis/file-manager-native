import React, { useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Dimensions, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const ProfessionCard = ({ profession, onPress }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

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

  // 处理按压缩放动画
  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.95,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const iconColor = getColorForProfession(profession.name);

  return (
    <View style={styles.professionCardWrapper}>
      <Animated.View style={{ transform: [{ scale: scaleAnim }], width: '100%' }}>
        <TouchableOpacity
          style={styles.professionCard}
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          activeOpacity={1}
        >
          <View style={[styles.iconContainer, { backgroundColor: iconColor + '15' }]}>
            <MaterialCommunityIcons
              name={getIconForProfession(profession.name)}
              size={44}
              color={iconColor}
            />
          </View>
          <Text style={[styles.professionName, { color: '#374151' }]} numberOfLines={1}>
            {profession.name}
          </Text>
          <Text style={styles.professionCount} numberOfLines={1}>
            {profession.subcategories?.length || 0} 个科室
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  professionCardWrapper: {
    width: '31%',
    marginBottom: 14,
  },
  professionCard: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    alignItems: 'center',
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  professionName: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 4,
  },
  professionCount: {
    fontSize: 11,
    color: '#9CA3AF',
    textAlign: 'center',
  },
});

export default ProfessionCard;