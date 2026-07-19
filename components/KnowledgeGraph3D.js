// 3D 力导向知识图谱组件 - 移动端优化版
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, Dimensions, Platform } from 'react-native';
import ForceGraph2D from 'react-force-graph-2d';
import { colors, typography, spacing, shadows } from '../constants/theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const KnowledgeGraph3D = ({ onNodePress }) => {
 const [graphData, setGraphData] = useState({ nodes: [], links: [] });
 const [loading, setLoading] = useState(true);
 const fgRef = useRef();

  // 专业颜色配置
 const professionColors = {
    '生产技术': { primary: '#3B82F6', gradient: ['#60A5FA', '#3B82F6', '#2563EB'] },
    '应急指挥': { primary: '#EF4444', gradient: ['#F87171', '#EF4444', '#DC2626'] },
    '机电设备': { primary: '#10B981', gradient: ['#34D399', '#10B981', '#059669'] },
    '一通三防': { primary: '#F59E0B', gradient: ['#FBBF24', '#F59E0B', '#D97706'] },
    '地测防治水': { primary: '#8B5CF6', gradient: ['#A78BFA', '#8B5CF6', '#7C3AED'] },
    '安全监管': { primary: '#EC4899', gradient: ['#F472B6', '#EC4899', '#DB2777'] },
  };

  // 模拟数据 - 后续可替换为 API 数据
 useEffect(() => {
   const mockData = {
      nodes: [
        // 专业部门（大星球）
        { id: 'dept1', name: '生产技术', type: 'department', val: 60, color: professionColors['生产技术'].primary },
        { id: 'dept2', name: '应急指挥', type: 'department', val: 60, color: professionColors['应急指挥'].primary },
        { id: 'dept3', name: '机电设备', type: 'department', val: 60, color: professionColors['机电设备'].primary },
        { id: 'dept4', name: '一通三防', type: 'department', val: 60, color: professionColors['一通三防'].primary },
        { id: 'dept5', name: '地测防治水', type: 'department', val: 60, color: professionColors['地测防治水'].primary },
        { id: 'dept6', name: '安全监管', type: 'department', val: 60, color: professionColors['安全监管'].primary },
        
        // 科室（中星球）
        { id: 'sec1', name: '采煤', type: 'section', val: 35, color: '#60A5FA', dept: 'dept1' },
        { id: 'sec2', name: '开掘', type: 'section', val: 35, color: '#60A5FA', dept: 'dept1' },
        { id: 'sec3', name: '洗选', type: 'section', val: 35, color: '#60A5FA', dept: 'dept1' },
        { id: 'sec4', name: '调度', type: 'section', val: 35, color: '#F87171', dept: 'dept2' },
        { id: 'sec5', name: '应急', type: 'section', val: 35, color: '#F87171', dept: 'dept2' },
        { id: 'sec6', name: '设备', type: 'section', val: 35, color: '#34D399', dept: 'dept3' },
        { id: 'sec7', name: '供电', type: 'section', val: 35, color: '#34D399', dept: 'dept3' },
        { id: 'sec8', name: '通风', type: 'section', val: 35, color: '#FBBF24', dept: 'dept4' },
        { id: 'sec9', name: '瓦斯', type: 'section', val: 35, color: '#FBBF24', dept: 'dept4' },
        { id: 'sec10', name: '地质', type: 'section', val: 35, color: '#A78BFA', dept: 'dept5' },
        { id: 'sec11', name: '安检', type: 'section', val: 35, color: '#F472B6', dept: 'dept6' },
        
        // 知识点（小星球）
        { id: 'kp1', name: '瓦斯治理', type: 'knowledge', val: 15, color: '#93C5FD', section: 'sec1' },
        { id: 'kp2', name: '通风系统', type: 'knowledge', val: 15, color: '#93C5FD', section: 'sec1' },
        { id: 'kp3', name: '采煤工艺', type: 'knowledge', val: 15, color: '#93C5FD', section: 'sec1' },
        { id: 'kp4', name: '巷道支护', type: 'knowledge', val: 15, color: '#93C5FD', section: 'sec2' },
        { id: 'kp5', name: '施工方案', type: 'knowledge', val: 15, color: '#93C5FD', section: 'sec2' },
        { id: 'kp6', name: '煤炭洗选', type: 'knowledge', val: 15, color: '#93C5FD', section: 'sec3' },
        { id: 'kp7', name: '调度值班', type: 'knowledge', val: 15, color: '#FCA5A5', section: 'sec4' },
        { id: 'kp8', name: '应急预案', type: 'knowledge', val: 15, color: '#FCA5A5', section: 'sec5' },
        { id: 'kp9', name: '设备台账', type: 'knowledge', val: 15, color: '#6EE7B7', section: 'sec6' },
        { id: 'kp10', name: '供电系统', type: 'knowledge', val: 15, color: '#6EE7B7', section: 'sec7' },
        { id: 'kp11', name: '通风设计', type: 'knowledge', val: 15, color: '#FCD34D', section: 'sec8' },
        { id: 'kp12', name: '瓦斯检查', type: 'knowledge', val: 15, color: '#FCD34D', section: 'sec9' },
        { id: 'kp13', name: '地质勘查', type: 'knowledge', val: 15, color: '#C4B5FD', section: 'sec10' },
        { id: 'kp14', name: '安全检查', type: 'knowledge', val: 15, color: '#F9A8D4', section: 'sec11' },
      ],
      links: [
        // 部门 -> 科室
        { source: 'dept1', target: 'sec1' },
        { source: 'dept1', target: 'sec2' },
        { source: 'dept1', target: 'sec3' },
        { source: 'dept2', target: 'sec4' },
        { source: 'dept2', target: 'sec5' },
        { source: 'dept3', target: 'sec6' },
        { source: 'dept3', target: 'sec7' },
        { source: 'dept4', target: 'sec8' },
        { source: 'dept4', target: 'sec9' },
        { source: 'dept5', target: 'sec10' },
        { source: 'dept6', target: 'sec11' },
        
        // 科室 -> 知识点
        { source: 'sec1', target: 'kp1' },
        { source: 'sec1', target: 'kp2' },
        { source: 'sec1', target: 'kp3' },
        { source: 'sec2', target: 'kp4' },
        { source: 'sec2', target: 'kp5' },
        { source: 'sec3', target: 'kp6' },
        { source: 'sec4', target: 'kp7' },
        { source: 'sec5', target: 'kp8' },
        { source: 'sec6', target: 'kp9' },
        { source: 'sec7', target: 'kp10' },
        { source: 'sec8', target: 'kp11' },
        { source: 'sec9', target: 'kp12' },
        { source: 'sec10', target: 'kp13' },
        { source: 'sec11', target: 'kp14' },
      ]
    };
    
   setGraphData(mockData);
   setLoading(false);
  }, []);

  // 节点点击处理
 const handleNodeClick = useCallback((node) => {
    if (onNodePress) {
      onNodePress(node);
    }
  }, [onNodePress]);

  // 自定义节点绘制 - 带发光效果
 const paintNode = useCallback((node, ctx, globalScale) => {
   const label = node.name;
   const fontSize = Math.max(10, 12 / globalScale);
   const radius = (node.val || 20) / globalScale;
    
    // 创建发光渐变
   const gradient = ctx.createRadialGradient(
      node.x, node.y, 0,
      node.x, node.y, radius * 2.5
    );
    
    // 根据节点类型设置发光强度
    if (node.type === 'department') {
      gradient.addColorStop(0, node.color + '60'); // 40% opacity
      gradient.addColorStop(0.5, node.color + '30'); // 20% opacity
      gradient.addColorStop(1, 'transparent');
    } else if (node.type === 'section') {
      gradient.addColorStop(0, node.color + '40');
      gradient.addColorStop(1, 'transparent');
    } else {
      gradient.addColorStop(0, node.color + '20');
      gradient.addColorStop(1, 'transparent');
    }
    
    // 绘制光晕
   ctx.fillStyle = gradient;
   ctx.beginPath();
   ctx.arc(node.x, node.y, radius * 2.5, 0, 2 * Math.PI);
   ctx.fill();
    
    // 绘制节点本体（带渐变）
   const nodeGradient = ctx.createRadialGradient(
      node.x - radius/3, node.y - radius/3, 0,
      node.x, node.y, radius
    );
    nodeGradient.addColorStop(0, '#FFFFFF');
    nodeGradient.addColorStop(0.3, node.color);
    nodeGradient.addColorStop(1, node.color);
    
   ctx.fillStyle = nodeGradient;
   ctx.beginPath();
   ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
   ctx.fill();
    
    // 添加白色边框
   ctx.strokeStyle = '#FFFFFF';
   ctx.lineWidth = Math.max(1, 2 / globalScale);
   ctx.stroke();
    
    // 绘制标签文字
   ctx.font = `bold ${fontSize}px Arial`;
   ctx.textAlign = 'center';
   ctx.textBaseline = 'middle';
   ctx.fillStyle = '#FFFFFF';
   
    // 添加文字阴影
   ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
   ctx.shadowBlur = 4;
   ctx.shadowOffsetX = 1;
   ctx.shadowOffsetY = 1;
   
   ctx.fillText(label, node.x, node.y + radius + fontSize + 2);
   
    // 重置阴影
   ctx.shadowColor = 'transparent';
   ctx.shadowBlur = 0;
   ctx.shadowOffsetX = 0;
   ctx.shadowOffsetY = 0;
  }, []);

  // 自定义连线绘制 - 贝塞尔曲线
 const paintLink = useCallback((link, ctx, globalScale) => {
   const start = link.source;
   const end = link.target;
    
   ctx.strokeStyle = '#CBD5E1';
   ctx.lineWidth = Math.max(1, 1.5 / globalScale);
   ctx.globalAlpha = 0.4;
    
    // 使用二次贝塞尔曲线
   ctx.beginPath();
   ctx.moveTo(start.x, start.y);
   
    // 控制点在两点连线的中垂线上
   const midX = (start.x + end.x) / 2;
   const midY = (start.y + end.y) / 2;
   const offset = 30 / globalScale;
   
   ctx.quadraticCurveTo(midX + offset, midY + offset, end.x, end.y);
   ctx.stroke();
   
   ctx.globalAlpha = 1;
  }, []);

 if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>正在加载知识宇宙...</Text>
      </View>
    );
  }

 return (
    <View style={styles.container}>
      {/* 顶部标题 */}
      <View style={styles.header}>
        <Text style={styles.title}>🌌 煤矿知识宇宙</Text>
        <TouchableOpacity 
          style={styles.helpButton}
          onPress={() => alert('💡 使用提示\n\n• 单指拖拽：移动画布\n• 双指捏合：缩放视图\n• 点击节点：查看详情\n• 长按节点：拖动位置')}
        >
          <Text style={styles.helpButtonText}>?</Text>
        </TouchableOpacity>
      </View>

      {/* 图例 */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#3B82F6', width: 14, height: 14 }]} />
          <Text style={styles.legendText}>专业</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#60A5FA', width: 10, height: 10 }]} />
          <Text style={styles.legendText}>科室</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#93C5FD', width: 6, height: 6 }]} />
          <Text style={styles.legendText}>知识点</Text>
        </View>
        <View style={styles.legendItem}>
          <Text style={styles.legendCount}>{graphData.nodes.length} 个节点</Text>
        </View>
      </View>

      {/* 力导向图 */}
      <View style={styles.graphContainer}>
        <ForceGraph2D
          ref={fgRef}
          graphData={graphData}
          nodeLabel="name"
          nodeVal="val"
          nodeColor="color"
          linkColor={() => '#CBD5E1'}
          linkWidth={1.5}
          onNodeClick={handleNodeClick}
          nodeCanvasObject={paintNode}
          linkCanvasObject={paintLink}
          nodeCanvasObjectMode={() => 'after'}
         cooldownTicks={100}
          d3AlphaDecay={0.0228}
          d3VelocityDecay={0.3}
         warmupTicks={200}
         backgroundColor={colors.background}
          enableNodeDrag={true}
          showNavInfo={false}
         minZoom={0.5}
         maxZoom={3}
        />
      </View>

      {/* 底部统计信息 */}
      <View style={styles.footer}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{graphData.nodes.filter(n => n.type === 'department').length}</Text>
          <Text style={styles.statLabel}>专业</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{graphData.nodes.filter(n => n.type === 'section').length}</Text>
          <Text style={styles.statLabel}>科室</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{graphData.nodes.filter(n => n.type === 'knowledge').length}</Text>
          <Text style={styles.statLabel}>知识点</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
 container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: spacing.medium,
    fontSize: typography.fontSize.body,
    color: colors.text,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.medium,
    paddingVertical: spacing.medium,
    paddingTop: Platform.OS === 'ios' ? 56 : 48,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    ...shadows.light,
  },
  title: {
    fontSize: typography.fontSize.smallTitle,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  helpButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  helpButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: typography.fontWeight.bold,
  },
  legend: {
    flexDirection: 'row',
    paddingHorizontal: spacing.medium,
    paddingVertical: spacing.small,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.medium,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.tiny,
  },
  legendDot: {
    borderRadius: 3,
  },
  legendText: {
    fontSize: typography.fontSize.small,
    color: colors.text,
  },
  legendCount: {
    fontSize: typography.fontSize.small,
    color: colors.textSecondary,
    marginLeft: 'auto',
  },
  graphContainer: {
    flex: 1,
    overflow: 'hidden',
  },
  footer: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: spacing.medium,
    paddingHorizontal: spacing.large,
    ...shadows.strong,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: typography.fontWeight.bold,
    color: colors.primary,
  },
  statLabel: {
    fontSize: typography.fontSize.small,
    color: colors.text,
    marginTop: spacing.tiny,
  },
  statDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.small,
  },
});

export default KnowledgeGraph3D;
