import React, { useState, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Dimensions, Platform } from 'react-native';
import Svg, { Path, G } from 'react-native-svg';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// 专业数据 - 按照Fabula风格分类
const PROFESSIONS = [
  // 右侧组
  { id: 1, name: '生产技术', color: '#9CCCE6', position: 'right', index: 0 },
  { id: 2, name: '应急指挥', color: '#ebc090', position: 'right', index: 2 },
  { id: 3, name: '安全监管', color: '#CB9A9F', position: 'right', index: 4 },
  // 中间组
  { id: 4, name: '机电设备', color: '#BDB2CE', position: 'center', index: 1 },
  { id: 5, name: '一通三防', color: '#295A76', position: 'center', index: 3 },
  { id: 6, name: '地测防治水', color: '#DE8B91', position: 'center', index: 5 }
];

// 知识点数据
const KNOWLEDGE = [
  { id: 1, name: '采煤工艺', rightProf: 1, centerProf: 4 },
  { id: 2, name: '巷道支护', rightProf: 1, centerProf: 4 },
  { id: 3, name: '防治水', rightProf: 1, centerProf: 6 },
  { id: 4, name: '通风系统', rightProf: 1, centerProf: 5 },
  { id: 5, name: '顶板管理', rightProf: 1, centerProf: 4 },
  { id: 6, name: '矿山压力', rightProf: 1, centerProf: 4 },
  { id: 7, name: '防尘措施', rightProf: 1, centerProf: 5 },
  { id: 8, name: '防火系统', rightProf: 1, centerProf: 5 },
  { id: 9, name: '通风网络', rightProf: 2, centerProf: 5 },
  { id: 10, name: '灾害防治', rightProf: 2, centerProf: 6 },
  { id: 11, name: '安全管理', rightProf: 2, centerProf: 3 },
  { id: 12, name: '应急演练', rightProf: 2, centerProf: 3 },
  { id: 13, name: '调度指挥', rightProf: 2, centerProf: 3 },
  { id: 14, name: '通信保障', rightProf: 2, centerProf: 4 },
  { id: 15, name: '救援系统', rightProf: 2, centerProf: 3 },
  { id: 16, name: '设备维护', rightProf: 3, centerProf: 4 },
  { id: 17, name: '供电系统', rightProf: 3, centerProf: 4 },
  { id: 18, name: '电气安全', rightProf: 3, centerProf: 4 },
  { id: 19, name: '机械维护', rightProf: 3, centerProf: 4 },
  { id: 20, name: '自动化控制', rightProf: 3, centerProf: 4 },
  { id: 21, name: '故障诊断', rightProf: 3, centerProf: 4 },
  { id: 22, name: '预防性维护', rightProf: 3, centerProf: 4 },
  { id: 23, name: '设备管理', rightProf: 3, centerProf: 4 },
  { id: 24, name: '标准化管理', rightProf: 4, centerProf: 3 },
  { id: 25, name: '事故调查', rightProf: 4, centerProf: 3 },
  { id: 26, name: '安全评价', rightProf: 4, centerProf: 3 },
  { id: 27, name: '安全培训', rightProf: 4, centerProf: 3 },
  { id: 28, name: '安全文化', rightProf: 4, centerProf: 3 },
  { id: 29, name: '水文监测', rightProf: 4, centerProf: 6 },
  { id: 30, name: '防治水技术', rightProf: 4, centerProf: 6 },
  { id: 31, name: '地质勘探', rightProf: 5, centerProf: 6 },
  { id: 32, name: '矿井通风', rightProf: 5, centerProf: 5 },
  { id: 33, name: '瓦斯防治', rightProf: 5, centerProf: 5 },
  { id: 34, name: '煤尘防治', rightProf: 5, centerProf: 5 },
  { id: 35, name: '防灭火', rightProf: 5, centerProf: 5 },
  { id: 36, name: '通风设施', rightProf: 5, centerProf: 5 },
  { id: 37, name: '通风系统优化', rightProf: 5, centerProf: 5 },
  { id: 38, name: '通风管理', rightProf: 5, centerProf: 5 },
  { id: 39, name: '水文地质', rightProf: 6, centerProf: 6 },
  { id: 40, name: '矿井物探', rightProf: 6, centerProf: 6 },
  { id: 41, name: '防治水工程', rightProf: 6, centerProf: 6 },
  { id: 42, name: '水害预警', rightProf: 6, centerProf: 6 },
  { id: 43, name: '排水系统', rightProf: 6, centerProf: 6 },
  { id: 44, name: '探放水作业', rightProf: 6, centerProf: 6 },
  { id: 45, name: '地质构造', rightProf: 6, centerProf: 6 },
  { id: 46, name: '地质测量', rightProf: 6, centerProf: 6 },
  { id: 47, name: '矿山压力监测', rightProf: 1, centerProf: 4 },
  { id: 48, name: '冲击地压防治', rightProf: 1, centerProf: 6 }
];

// 计算各专业的知识点数量
const getProfessionCount = (profId, isRight = true) => {
  return KNOWLEDGE.filter(kp => isRight ? kp.rightProf === profId : kp.centerProf === profId).length;
};

// 生成贝塞尔曲线路径 - 更流畅的曲线
const getBezierPath = (startX, startY, endX, endY) => {
  const control1X = startX + (endX - startX) * 0.4;
  const control1Y = startY - 20;
  const control2X = startX + (endX - startX) * 0.6;
  const control2Y = endY + 20;
  
  return `M ${startX} ${startY} C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${endX} ${endY}`;
};

export default function KnowledgeUniverseV3({ onBack, onNodePress }) {
  const [selected, setSelected] = useState(null);
  const [hover, setHover] = useState(null);
  const scrollViewRef = useRef(null);

  const totalItems = KNOWLEDGE.length;
  const trailingPadding = Platform.OS === 'ios' ? 70 : 120;
  const delta = (totalItems * 0.3) / (2 * totalItems);

  // 右侧面板宽度 - 确保至少有200的宽度来显示卡片
  const leftPanelWidth = Math.min(280, screenWidth - 200);
  const rightPanelWidth = screenWidth - leftPanelWidth;
  
  // 卡片配置 - 适配不同屏幕尺寸
  const rightMargin = Math.min(20, rightPanelWidth * 0.05);
  const cardWidth = Math.min(150, rightPanelWidth * 0.6);
  
  // 卡片位置配置 - 按照Fabula的Z形布局
  const getCardPositions = () => {
    // 计算更精确的Z形布局
    return {
      right: [
        { x: rightPanelWidth - cardWidth - rightMargin, y: 100 },  // 生产技术
        { x: rightPanelWidth - cardWidth - rightMargin, y: 220 },  // 应急指挥
        { x: rightPanelWidth - cardWidth - rightMargin, y: 340 }   // 安全监管
      ],
      center: [
        { x: (rightPanelWidth - cardWidth) / 2, y: 160 },      // 机电设备
        { x: (rightPanelWidth - cardWidth) / 2, y: 280 },      // 一通三防
        { x: (rightPanelWidth - cardWidth) / 2, y: 400 }       // 地测防治水
      ]
    };
  };

  const cardPositions = getCardPositions();

  return (
    <View style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>煤矿知识宇宙</Text>
        <View style={styles.headerRight} />
      </View>

      <View style={styles.content}>
        {/* 左侧知识点列表 */}
        <ScrollView 
          style={[styles.leftPanel, { width: leftPanelWidth }]}
          showsVerticalScrollIndicator={false}
          ref={scrollViewRef}
        >
          {KNOWLEDGE.map((kp, index) => {
            const rightProf = PROFESSIONS.find(p => p.id === kp.rightProf);
            const isActive = selected === kp.rightProf;
            const isHover = hover === index;

            return (
              <TouchableOpacity
                key={kp.id}
                style={[
                  styles.knowledgeItem,
                  isActive && styles.knowledgeItemActive,
                  isHover && styles.knowledgeItemHover
                ]}
                onPress={() => {
                  setSelected(selected === kp.rightProf ? null : kp.rightProf);
                  if (onNodePress) {
                    onNodePress({ id: kp.id, name: kp.name, type: 'knowledge' });
                  }
                }}
                onPressIn={() => setHover(index)}
                onPressOut={() => setHover(null)}
              >
                <View style={[styles.colorBar, { backgroundColor: rightProf.color }]} />
                <Text style={styles.knowledgeText}> - {kp.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* 右侧可视化区域 */}
        <View style={styles.rightPanel}>
          <Svg width={rightPanelWidth} height={screenHeight - 120} style={styles.svg}>
            {/* 绘制连线 */}
            {KNOWLEDGE.map((kp, index) => {
              const rightProf = PROFESSIONS.find(p => p.id === kp.rightProf);
              const centerProf = PROFESSIONS.find(p => p.id === kp.centerProf);
              // 获取右侧组卡片位置 - 使用直接索引
              const rightCardIndex = PROFESSIONS.filter(p => p.position === 'right').findIndex(p => p.id === rightProf?.id);
              const rightCard = rightCardIndex >= 0 ? cardPositions.right[rightCardIndex] : cardPositions.right[0];
              // 获取中间组卡片位置 - 使用直接索引
              const centerCardIndex = PROFESSIONS.filter(p => p.position === 'center').findIndex(p => p.id === centerProf?.id);
              const centerCard = centerCardIndex >= 0 ? cardPositions.center[centerCardIndex] : cardPositions.center[0];
              
              const startX = 0;
              const startY = 6 + index * 12;
              
              // 右侧组连线
              const rightPath = getBezierPath(startX, startY, rightCard?.x ?? 0, (rightCard?.y ?? 0) + 25);
              
              // 中间组连线
              const centerPath = getBezierPath(startX, startY, centerCard?.x ?? 0, (centerCard?.y ?? 0) + 25);

              return (
                <G key={kp.id}>
                  {/* 右侧组连线 */}
                  <Path
                    d={rightPath}
                    stroke={rightProf.color}
                    strokeWidth={0.5}
                    fill="none"
                    strokeOpacity={0.3}
                  />
                  {/* 中间组连线 */}
                  <Path
                    d={centerPath}
                    stroke={centerProf.color}
                    strokeWidth={0.5}
                    fill="none"
                    strokeOpacity={0.3}
                  />
                </G>
              );
            })}
          </Svg>

          {/* 右侧组卡片 */}
          {PROFESSIONS.filter(p => p.position === 'right').map((prof, index) => {
            const position = cardPositions.right[index] || { x: 0, y: 0 };
            const count = getProfessionCount(prof.id, true);
            const isSelected = selected === prof.id;

            return (
              <TouchableOpacity
                key={prof.id}
                style={[
                  styles.profCard,
                  { left: position.x, top: position.y, width: cardWidth },
                  isSelected && styles.profCardSelected,
                  { borderLeftColor: prof.color }
                ]}
                onPress={() => {
                  setSelected(isSelected ? null : prof.id);
                  if (onNodePress) {
                    onNodePress({ id: prof.id, name: prof.name, type: 'department' });
                  }
                }}
              >
                <Text style={styles.profCardTitle}>{prof.name}</Text>
                <Text style={[styles.profCardCount, { color: prof.color }]}>{count}</Text>
              </TouchableOpacity>
            );
          })}

          {/* 中间组卡片 */}
          {PROFESSIONS.filter(p => p.position === 'center').map((prof, index) => {
            const position = cardPositions.center[index] || { x: 0, y: 0 };
            const count = getProfessionCount(prof.id, false);
            const isSelected = selected === prof.id;

            return (
              <TouchableOpacity
                key={prof.id}
                style={[
                  styles.profCard,
                  { left: position.x, top: position.y, width: cardWidth },
                  isSelected && styles.profCardSelected,
                  { borderLeftColor: prof.color }
                ]}
                onPress={() => {
                  setSelected(isSelected ? null : prof.id);
                  if (onNodePress) {
                    onNodePress({ id: prof.id, name: prof.name, type: 'department' });
                  }
                }}
              >
                <Text style={styles.profCardTitle}>{prof.name}</Text>
                <Text style={[styles.profCardCount, { color: prof.color }]}>{count}</Text>
              </TouchableOpacity>
            );
          })}

          {/* 底部总计信息 */}
          <View style={styles.footer}>
            <Text style={styles.footerTitle}>煤矿知识宇宙</Text>
            <Text style={styles.footerSubtitle}>Total {totalItems} items</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = {
  container: {
    flex: 1,
    backgroundColor: '#1E1E1E', // 深色背景，与Fabula一致
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#1E1E1E',
  },
  backButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonText: {
    fontSize: 20,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  headerRight: {
    width: 32,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
  },
  leftPanel: {
    backgroundColor: '#1E1E1E',
  },
  rightPanel: {
    flex: 1,
    backgroundColor: '#1E1E1E',
    position: 'relative',
  },
  svg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  knowledgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 12,
    paddingRight: 16,
  },
  colorBar: {
    width: 5,
    height: 12,
  },
  knowledgeText: {
    fontSize: 11,
    color: '#FFFFFF', // 白色文本，与Fabula一致
    marginLeft: 4,
    flex: 1,
  },
  knowledgeItemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  knowledgeItemHover: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  profCard: {
    position: 'absolute',
    width: 150,
    height: 60,
    backgroundColor: 'rgba(75, 85, 99, 0.9)', // 更明显的背景色
    borderRadius: 8,
    borderLeftWidth: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  profCardSelected: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    shadowOpacity: 0.3,
  },
  profCardTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF', // 白色文本，与Fabula一致
  },
  profCardCount: {
    fontSize: 13,
    fontWeight: 'bold',
    position: 'absolute',
    top: 8,
    right: 12,
  },
  footer: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    alignItems: 'flex-end',
  },
  footerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF', // 白色文本，与Fabula一致
  },
  footerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.7)', // 半透明白色，与Fabula一致
  },
};