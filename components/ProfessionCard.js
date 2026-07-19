import React, { useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadius, shadows, spacing } from '../constants/theme';

const ProfessionCard = ({ profession, onPress, wrapperStyle, manageHint }) => {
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
    return colors.professions[name] || colors.primary;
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
    <View style={[styles.professionCardWrapper, wrapperStyle]}>
      <Animated.View style={{ transform: [{ scale: scaleAnim }], width: '100%' }}>
        <TouchableOpacity
          style={styles.professionCard}
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          activeOpacity={1}
          accessibilityRole="button"
          accessibilityLabel={`${profession.name}，${(profession.subcategories || []).length} 个科室${manageHint ? `，${manageHint}` : ''}`}
        >
          <View style={[styles.iconContainer, { backgroundColor: iconColor + '15' }]}>
            <MaterialCommunityIcons
              name={getIconForProfession(profession.name)}
              size={30}
              color={iconColor}
            />
          </View>
          <Text style={styles.professionName} numberOfLines={1}>
            {profession.name}
          </Text>
          <View style={styles.professionMetaRow}>
            <Text style={styles.professionMeta} numberOfLines={1}>
              {(profession.subcategories || []).length} 个科室
            </Text>
            <MaterialCommunityIcons name="arrow-right" size={14} color="#667085" />
          </View>
          {manageHint ? (
            <View style={styles.manageHint}>
              <MaterialCommunityIcons name="shield-edit-outline" size={12} color={colors.primary} />
              <Text style={styles.manageHintText} numberOfLines={1}>{manageHint}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  professionCardWrapper: {
    width: '48%',
    marginBottom: 12,
  },
  professionCard: {
    minHeight: 108,
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.light,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  professionName: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    color: colors.text,
  },
  professionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  professionMeta: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
    marginRight: 4,
  },
  manageHint: {
    minHeight: 24,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 8,
    borderRadius: borderRadius.small,
    backgroundColor: colors.primarySoft,
  },
  manageHintText: {
    marginLeft: 4,
    color: colors.primary,
    fontSize: typography.fontSize.tiny,
    fontWeight: typography.fontWeight.extrabold,
  },
});

export default ProfessionCard;
