// 数据可视化信息图表组件 - React Native 版本
// 灵感来自 SwiftUI P246_FabulaItemsInfographic

import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, Dimensions } from 'react-native';
import Svg, { Path, Rect, Line } from 'react-native-svg';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// 颜色配置 - 使用设计规范中的颜色
const COLORS = {
  category: ['#3498DB', '#EF4444', '#2ECC71', '#F59E0B', '#8B5CF6', '#EC4899'],
  platform: ['#3498DB', '#2ECC71', '#F59E0B'],
  background: '#F5F7FA',
  card: '#FFFFFF',
  border: '#E1E8ED',
  text: '#2C3E50',
  primary: '#3498DB',
};

const InfoGraphicView = ({ items = [] }) => {
  // 计算统计数据
  const stats = useMemo(() => {
   const byCategory = {};
   const byPlatform = {};
    
    items.forEach(item => {
      // 按专业分类统计
      if (!byCategory[item.profession]) {
        byCategory[item.profession] = 0;
      }
      byCategory[item.profession]++;
      
      // 按部门统计
      if (!byPlatform[item.department]) {
        byPlatform[item.department] = 0;
      }
      byPlatform[item.department]++;
    });
    
   return { byCategory, byPlatform };
  }, [items]);

  // 生成曲线路径
  const generateCurvePath = (startX, startY, endX, endY) => {
   const controlPoint1X = startX + (endX - startX) / 2;
   const controlPoint1Y = startY;
   const controlPoint2X = endX - (endX - startX) / 2;
   const controlPoint2Y = endY;
    
   return `M ${startX} ${startY} C ${controlPoint1X} ${controlPoint1Y}, ${controlPoint2X} ${controlPoint2Y}, ${endX} ${endY}`;
  };

 return(
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* 左侧知识点列表 */}
      <View style={styles.listContainer}>
        {items.map((item, index) => (
          <View key={item.id} style={styles.listItem}>
            <View style={[styles.colorBar, { backgroundColor: getColorForProfession(item.profession) }]} />
            <Text style={styles.itemTitle}>{item.name}</Text>
          </View>
        ))}
      </View>

      {/* 右侧统计卡片 */}
      <View style={styles.statsContainer}>
        {/* 按专业分类统计 */}
        {Object.entries(stats.byCategory).map(([profession, count], index) => (
          <StatCard
            key={profession}
           color={COLORS.category[index % COLORS.category.length]}
            title={profession}
           count={count}
            position={{ x: SCREEN_WIDTH * 0.7, y: index * 120 }}
          />
        ))}

        {/* 按部门统计 */}
        {Object.entries(stats.byPlatform).map(([department, count], index) => (
          <StatCard
            key={department}
           color={COLORS.platform[index % COLORS.platform.length]}
            title={department}
           count={count}
            position={{ x: SCREEN_WIDTH * 0.35, y: index * 120 + 50 }}
          />
        ))}
      </View>

      {/* SVG 曲线层 */}
      <Svg style={styles.curveLayer}>
        {items.map((item, index) => {
         const startX = 20;
         const startY = index * 40 +20;
          
          // 连接到专业分类
         const categoryIndex = Object.keys(stats.byCategory).indexOf(item.profession);
         const endX = SCREEN_WIDTH * 0.7;
         const endY = categoryIndex * 120 + 60;
          
         return(
            <Path
              key={`curve-${item.id}`}
              d={generateCurvePath(startX, startY, endX, endY)}
             stroke={getColorForProfession(item.profession)}
             strokeWidth="1"
             fill="none"
              opacity={0.3}
            />
          );
        })}
      </Svg>

      {/* 总计显示 */}
      <View style={styles.totalContainer}>
        <Text style={styles.totalLabel}>Total </Text>
        <Text style={[styles.totalCount, { color: COLORS.primary }]}>{items.length} </Text>
        <Text style={styles.totalLabel}>items</Text>
      </View>
    </ScrollView>
  );
};

// 统计卡片组件
const StatCard = ({ color, title, count, position }) => (
  <View
   style={[
     styles.statCard,
      {
        left: position.x,
        top: position.y,
        borderColor: color,
      },
    ]}
  >
    <View style={[styles.colorIndicator, { backgroundColor: color }]} />
    <View style={styles.cardContent}>
      <Text style={[styles.cardTitle, { color }]}>{title}</Text>
      <Text style={[styles.cardCount, { color: COLORS.primary }]}>{count}</Text>
    </View>
    <View style={[styles.cardBackground, { backgroundColor: color, opacity: 0.2 }]} />
  </View>
);

// 根据专业获取颜色
const getColorForProfession= (profession) => {
  const colorMap = {
    '生产技术': '#3498DB',
    '应急指挥': '#EF4444',
    '机电设备': '#2ECC71',
    '一通三防': '#F59E0B',
    '地测防治水': '#8B5CF6',
    '安全监管': '#EC4899',
  };
 return colorMap[profession] || COLORS.primary;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
   backgroundColor: COLORS.background,
    padding: 16,
  },
  listContainer: {
    marginTop: 40,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    marginBottom: 4,
  },
  colorBar: {
    width: 5,
    height: '100%',
    borderRadius: 2,
  },
  itemTitle: {
    fontSize: 14,
   color: COLORS.text,
    marginLeft: 8,
    flex: 1,
  },
  statsContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  statCard: {
    position: 'absolute',
    width: 120,
    height: 80,
   backgroundColor: COLORS.card,
    borderRadius: 8,
    borderWidth:1,
    borderColor: COLORS.border,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  colorIndicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
  },
  cardContent: {
    marginLeft: 12,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  cardCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardBackground: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 8,
    opacity: 0.5,
  },
  curveLayer: {
    ...StyleSheet.absoluteFillObject,
    top: 40,
  },
  totalContainer: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  totalLabel: {
    fontSize: 16,
   color: COLORS.text,
  },
  totalCount: {
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default InfoGraphicView;
