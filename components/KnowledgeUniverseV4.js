import React, { useState, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Dimensions, Platform } from 'react-native';
import Svg, { Path, G } from 'react-native-svg';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// 专业数据 - 按照Fabula设计风格分类
const PROFESSIONS = [
  // 第一层级（右侧组）- 类似UIUX/PLAY/STUDY
  { id: 1, name: '生产技术', color: '#9CCCE6', position: 'right', tier: 1, index: 0 },
  { id: 2, name: '应急指挥', color: '#ebc090', position: 'right', tier: 1, index: 1 },
  { id: 3, name: '安全监管', color: '#CB9A9F', position: 'right', tier: 1, index: 2 },
  // 第二层级（中间组）- 类似iOS/macOS/both
  { id: 4, name: '机电设备', color: '#BDB2CE', position: 'center', tier: 2, index: 0 },
  { id: 5, name: '一通三防', color: '#295A76', position: 'center', tier: 2, index: 1 },
  { id: 6, name: '地测防治水', color: '#DE8B91', position: 'center', tier: 2, index: 2 }
];

// 知识点数据
const KNOWLEDGE = [
  // 生产技术（右侧组1）
  { id: 1, name: '采煤工艺', rightProf: 1, centerProf: 4 },
  { id: 2, name: '巷道支护', rightProf: 1, centerProf: 4 },
  { id: 3, name: '顶板管理', rightProf: 1, centerProf: 4 },
  { id: 4, name: '矿山压力', rightProf: 1, centerProf: 4 },
  { id: 5, name: '矿山压力监测', rightProf: 1, centerProf: 4 },
  
  // 应急指挥（右侧组2）
  { id: 6, name: '灾害防治', rightProf: 2, centerProf: 6 },
  { id: 7, name: '应急演练', rightProf: 2, centerProf: 3 },
  { id: 8, name: '调度指挥', rightProf: 2, centerProf: 3 },
  { id: 9, name: '通信保障', rightProf: 2, centerProf: 4 },
  { id: 10, name: '救援系统', rightProf: 2, centerProf: 3 },
  
  // 安全监管（右侧组3）
  { id: 11, name: '安全管理', rightProf: 3, centerProf: 3 },
  { id: 12, name: '标准化管理', rightProf: 3, centerProf: 3 },
  { id: 13, name: '事故调查', rightProf: 3, centerProf: 3 },
  { id: 14, name: '安全评价', rightProf: 3, centerProf: 3 },
  { id: 15, name: '安全培训', rightProf: 3, centerProf: 3 },
  { id: 16, name: '安全文化', rightProf: 3, centerProf: 3 },
  
  // 机电设备（中间组1）
  { id: 17, name: '设备维护', rightProf: 1, centerProf: 4 },
  { id: 18, name: '供电系统', rightProf: 1, centerProf: 4 },
  { id: 19, name: '电气安全', rightProf: 1, centerProf: 4 },
  { id: 20, name: '机械维护', rightProf: 1, centerProf: 4 },
  { id: 21, name: '自动化控制', rightProf: 1, centerProf: 4 },
  { id: 22, name: '故障诊断', rightProf: 1, centerProf: 4 },
  { id: 23, name: '预防性维护', rightProf: 1, centerProf: 4 },
  { id: 24, name: '设备管理', rightProf: 1, centerProf: 4 },
  
  // 一通三防（中间组2）
  { id: 25, name: '通风系统', rightProf: 1, centerProf: 5 },
  { id: 26, name: '通风网络', rightProf: 1, centerProf: 5 },
  { id: 27, name: '防尘措施', rightProf: 1, centerProf: 5 },
  { id: 28, name: '防火系统', rightProf: 1, centerProf: 5 },
  { id: 29, name: '矿井通风', rightProf: 1, centerProf: 5 },
  { id: 30, name: '瓦斯防治', rightProf: 1, centerProf: 5 },
  { id: 31, name: '煤尘防治', rightProf: 1, centerProf: 5 },
  { id: 32, name: '防灭火', rightProf: 1, centerProf: 5 },
  { id: 33, name: '通风设施', rightProf: 1, centerProf: 5 },
  { id: 34, name: '通风系统优化', rightProf: 1, centerProf: 5 },
  { id: 35, name: '通风管理', rightProf: 1, centerProf: 5 },
  
  // 地测防治水（中间组3）
  { id: 36, name: '防治水', rightProf: 1, centerProf: 6 },
  { id: 37, name: '水文监测', rightProf: 1, centerProf: 6 },
  { id: 38, name: '防治水技术', rightProf: 1, centerProf: 6 },
  { id: 39, name: '地质勘探', rightProf: 1, centerProf: 6 },
  { id: 40, name: '水文地质', rightProf: 1, centerProf: 6 },
  { id: 41, name: '矿井物探', rightProf: 1, centerProf: 6 },
  { id: 42, name: '防治水工程', rightProf: 1, centerProf: 6 },
  { id: 43, name: '水害预警', rightProf: 1, centerProf: 6 },
  { id: 44, name: '排水系统', rightProf: 1, centerProf: 6 },
  { id: 45, name: '探放水作业', rightProf: 1, centerProf: 6 },
  { id: 46, name: '地质构造', rightProf: 1, centerProf: 6 },
  { id: 47, name: '地质测量', rightProf: 1, centerProf: 6 },
  { id: 48, name: '冲击地压防治', rightProf: 1, centerProf: 6 }
];

// 计算各专业的知识点数量
const getProfessionCount = (profId, isRight = true) => {
  return KNOWLEDGE.filter(kp => isRight ? kp.rightProf === profId : kp.centerProf === profId).length;
};

// 生成更优雅的贝塞尔曲线路径 - 参考Fabula设计
const getBezierPath = (startX, startY, endX, endY, tier = 1) => {
  // 控制点1：水平中间位置，垂直保持在起点
  const control1X = (startX + endX) / 2;
  const control1Y = startY;
  
  // 控制点2：水平中间位置，垂直保持在终点
  const control2X = (startX + endX) / 2;
  const control2Y = endY;
  
  return `M ${startX} ${startY} C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${endX} ${endY}`;
};

export default function KnowledgeUniverseV4({ onBack, onNodePress }) {
  const [selected, setSelected] = useState(null);
  const [hover, setHover] = useState(null);
  const scrollViewRef = useRef(null);

  const totalItems = KNOWLEDGE.length;
  
  // 右侧面板宽度 - 确保有足够的空间显示所有卡片，适配电脑和手机屏幕
  const leftPanelWidth = Math.min(220, screenWidth * 0.3); // 左侧面板占30%屏幕宽度，最大220
  const rightPanelWidth = screenWidth - leftPanelWidth; // 右侧可视化区域占70%
  
  // 卡片配置 - 根据右侧面板宽度动态调整，确保文字完整显示
  const cardWidth = Math.max(150, Math.min(200, rightPanelWidth * 0.35)); // 卡片宽度150-200px
  
  // 卡片位置配置 - 按照Fabula的设计风格，适配不同屏幕尺寸
  const getCardPositions = () => {
    const rightCards = PROFESSIONS.filter(p => p.position === 'right');
    const centerCards = PROFESSIONS.filter(p => p.position === 'center');
    
    // 计算基础Y坐标 - 使用SVG容器的实际高度
    const svgHeight = screenHeight - 120;
    const availableHeight = svgHeight - 80; // 减去header和footer
    const verticalSpacing = availableHeight / 7; // 7个位置（6个卡片+1个额外空间）
    
    // 重新计算X坐标 - 确保两组卡片都在可见区域内
    // 左侧组（中间组）：放在左侧 30% 位置
    const centerX = rightPanelWidth * 0.15; // 15% 位置
    
    // 右侧组：放在右侧 30% 位置
    const rightX = rightPanelWidth * 0.55; // 55% 位置
    
    // 第一层级（右侧）：靠右排列
    const rightPositions = rightCards.map((prof, i) => ({
      x: rightX,
      y: 30 + i * verticalSpacing  // 从顶部30px开始，均匀分布
    }));
    
    // 第二层级（中间）：居中排列，与右侧组交错显示
    const centerPositions = centerCards.map((prof, i) => ({
      x: centerX,
      y: 30 + (verticalSpacing / 2) + i * verticalSpacing  // 偏移半个间距，形成交错效果
    }));
    
    return { right: rightPositions, center: centerPositions };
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
          {/* SVG 层 - 放在最底层 */}
          <Svg width={rightPanelWidth} height={screenHeight - 120} style={[styles.svg, { zIndex: 1 }]}>
            {/* 绘制连线 */}
            {KNOWLEDGE.map((kp, index) => {
              const rightProf = PROFESSIONS.find(p => p.id === kp.rightProf);
              const centerProf = PROFESSIONS.find(p => p.id === kp.centerProf);
              // 获取右侧组卡片位置
              const rightCardIndex = PROFESSIONS.filter(p => p.position === 'right').findIndex(p => p.id === rightProf?.id);
              const rightCard = rightCardIndex >= 0 ? cardPositions.right[rightCardIndex] : cardPositions.right[0];
              // 获取中间组卡片位置
              const centerCardIndex = PROFESSIONS.filter(p => p.position === 'center').findIndex(p => p.id === centerProf?.id);
              const centerCard = centerCardIndex >= 0 ? cardPositions.center[centerCardIndex] : cardPositions.center[0];
              
              const startX = 0;
              const startY = 6 + index * 12;
              
            // 根据专业层级获取不同的连线逻辑
            const isRightTier = rightProf && rightProf.position === 'right';
            const isCenterTier = centerProf && centerProf.position === 'center';
            
            // 第一层级连线（左侧到第一层）
            const rightPath = isRightTier ? getBezierPath(
              startX, startY, 
              rightCard?.x ?? 0, 
              (rightCard?.y ?? 0) + 30,
              1  // tier 1
            ) : null;
            
            // 第二层级连线（第一层到第二层，或者左侧直接到第二层）
            let centerPath = null;
            if (isCenterTier) {
              if (isRightTier) {
                // 如果有第一层连接，从第一层连接到第二层
                const fromX = rightCard?.x ?? 0;
                const fromY = (rightCard?.y ?? 0) + 30;
                centerPath = getBezierPath(
                  fromX, fromY,
                  centerCard?.x ?? 0,
                  (centerCard?.y ?? 0) + 30,
                  2  // tier 2
                );
              } else {
                // 直接从左侧到第二层
                centerPath = getBezierPath(
                  startX, startY,
                  centerCard?.x ?? 0,
                  (centerCard?.y ?? 0) + 30,
                  2  // tier 2
                );
              }
            }

              return (
                <G key={kp.id}>
                  {/* 第一层级连线 */}
                  {rightPath && (
                    <Path
                      d={rightPath}
                      stroke={rightProf.color}
                      strokeWidth={0.8}
                      fill="none"
                      strokeOpacity={0.4}
                    />
                  )}
                  {/* 第二层级连线 */}
                  {centerPath && (
                    <Path
                      d={centerPath}
                      stroke={centerProf.color}
                      strokeWidth={0.6}
                      fill="none"
                      strokeOpacity={0.35}
                    />
                  )}
                </G>
              );
            })}
          </Svg>

          {/* 卡片容器 - 使用绝对定位但简化结构 */}
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: rightPanelWidth,
            height: screenHeight - 120,
            zIndex: 10,
          }}>
            {/* 所有卡片 */}
            {PROFESSIONS.map((prof) => {
              const isRight = prof.position === 'right';
              const index = isRight 
                ? PROFESSIONS.filter(p => p.position === 'right').findIndex(p => p.id === prof.id)
                : PROFESSIONS.filter(p => p.position === 'center').findIndex(p => p.id === prof.id);
              
              const positions = isRight ? cardPositions.right : cardPositions.center;
              const position = positions[index] || { x: 0, y: 0 };
              const count = isRight 
                ? getProfessionCount(prof.id, true) 
                : getProfessionCount(prof.id, false);
              const isSelected = selected === prof.id;
              
              return (
                <TouchableOpacity
                  key={prof.id}
                  style={[
                    styles.profCard,
                    { 
                      position: 'absolute',
                      left: position.x, 
                      top: position.y, 
                      width: cardWidth, 
                      borderLeftColor: prof.color,
                      zIndex: isSelected ? 20 : 10,
                    },
                    isSelected && styles.profCardSelected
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
          </View>

          {/* 底部总计信息 - 模仿图2的Fabula风格 */}
          <View style={styles.footer}>
            <Text style={styles.footerTitle}>Fabula</Text>
            <View style={styles.footerCountContainer}>
              <Text style={styles.footerCountText}>Total </Text>
              <Text style={styles.footerCountNumber}>{totalItems}</Text>
              <Text style={styles.footerCountText}> items</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = {
  container: {
    flex: 1,
    backgroundColor: '#1E1E1E',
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
    overflow: 'visible',  // 确保卡片不被裁剪
  },
  svg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  knowledgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 28,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  colorBar: {
    width: 4,
    height: 20,
    borderRadius: 2,
  },
  knowledgeText: {
    fontSize: 13,
    color: '#FFFFFF',
    marginLeft: 8,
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
    backgroundColor: 'rgba(75, 85, 99, 0.9)',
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
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  profCardSelected: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    shadowOpacity: 0.3,
  },
  profCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  profCardCount: {
    fontSize: 15,
    fontWeight: 'bold',
    position: 'absolute',
    top: 10,
    right: 12,
    opacity: 0.9,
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
    color: '#9CCCE6',
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  footerCountContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  footerCountText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  footerCountNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#9CCCE6',
    marginHorizontal: 2,
  },
  footerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
  },
};
