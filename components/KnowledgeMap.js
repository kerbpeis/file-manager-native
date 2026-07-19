import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Animated,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

// 启用 LayoutAnimation
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// 专业颜色映射
const professionColors = {
  '生产技术': { primary: '#3B82F6', light: '#DBEAFE', dark: '#1D4ED8' },
  '应急指挥': { primary: '#EF4444', light: '#FEE2E2', dark: '#B91C1C' },
  '机电设备': { primary: '#10B981', light: '#D1FAE5', dark: '#047857' },
  '一通三防': { primary: '#F59E0B', light: '#FEF3C7', dark: '#B45309' },
  '地测防治水': { primary: '#8B5CF6', light: '#EDE9FE', dark: '#6D28D9' },
  '安全监管': { primary: '#EC4899', light: '#FCE7F3', dark: '#BE185D' },
};

// 模拟知识点数据
const knowledgeMapData = [
  {
    id: 1,
    profession: '生产技术',
    subcategories: [
      { id: 101, name: '采煤管理室', points: [
        { id: 1001, name: '综采工艺流程', files: 12 },
        { id: 1002, name: '顶板管理措施', files: 8 },
        { id: 1003, name: '工作面作业规程', files: 15 },
      ]},
      { id: 102, name: '开掘管理室', points: [
        { id: 1004, name: '掘进施工方案', files: 10 },
        { id: 1005, name: '巷道支护设计', files: 6 },
      ]},
      { id: 103, name: '洗选技术室', points: [
        { id: 1006, name: '选煤工艺标准', files: 9 },
      ]},
      { id: 104, name: '技术管理室', points: [
        { id: 1007, name: '技术档案管理', files: 20 },
        { id: 1008, name: '标准化建设', files: 5 },
      ]},
    ],
  },
  {
    id: 2,
    profession: '应急指挥',
    subcategories: [
      { id: 201, name: '调度管理室', points: [
        { id: 2001, name: '调度值班制度', files: 8 },
        { id: 2002, name: '应急响应流程', files: 12 },
      ]},
      { id: 202, name: '应急管理室', points: [
        { id: 2003, name: '应急预案汇编', files: 25 },
        { id: 2004, name: '演练记录档案', files: 15 },
      ]},
    ],
  },
  {
    id: 3,
    profession: '机电设备',
    subcategories: [
      { id: 301, name: '设备管理室', points: [
        { id: 3001, name: '设备台账管理', files: 30 },
        { id: 3002, name: '检修维护记录', files: 18 },
      ]},
      { id: 302, name: '供电管理室', points: [
        { id: 3003, name: '供电系统图纸', files: 8 },
        { id: 3004, name: '电力安全规程', files: 12 },
      ]},
      { id: 303, name: '智能化管理室', points: [
        { id: 3005, name: '智能化改造方案', files: 10 },
        { id: 3006, name: '系统运维手册', files: 15 },
      ]},
    ],
  },
  {
    id: 4,
    profession: '一通三防',
    subcategories: [
      { id: 401, name: '通风', points: [
        { id: 4001, name: '通风系统设计', files: 20 },
        { id: 4002, name: '风量计算书', files: 8 },
      ]},
      { id: 402, name: '瓦斯', points: [
        { id: 4003, name: '瓦斯治理方案', files: 25 },
        { id: 4004, name: '瓦斯检查记录', files: 50 },
      ]},
      { id: 403, name: '防突', points: [
        { id: 4005, name: '防突措施设计', files: 15 },
      ]},
    ],
  },
  {
    id: 5,
    profession: '地测防治水',
    subcategories: [
      { id: 501, name: '地质管理室', points: [
        { id: 5001, name: '地质勘查报告', files: 12 },
        { id: 5002, name: '地质预报资料', files: 20 },
      ]},
      { id: 502, name: '测量管理室', points: [
        { id: 5003, name: '测量技术档案', files: 15 },
        { id: 5004, name: '贯通测量方案', files: 8 },
      ]},
    ],
  },
  {
    id: 6,
    profession: '安全监管',
    subcategories: [
      { id: 601, name: '安全监察', points: [
        { id: 6001, name: '安全检查标准', files: 30 },
        { id: 6002, name: '隐患整改台账', files: 45 },
        { id: 6003, name: '事故案例分析', files: 20 },
      ]},
    ],
  },
];

// 树节点组件
const TreeNode = ({ item, level = 0, colors, onPointPress }) => {
  const [expanded, setExpanded] = useState(level === 0);
  const hasChildren = item.subcategories && item.subcategories.length > 0;
  const hasPoints = item.points && item.points.length > 0;

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  const renderPoints = () => {
    if (!hasPoints) return null;
    return item.points.map((point) => (
      <TouchableOpacity
        key={point.id}
        style={[styles.pointItem, { marginLeft: (level + 2) * 20 }]}
        onPress={() => onPointPress && onPointPress(point)}
        activeOpacity={0.7}
      >
        <View style={[styles.pointIcon, { backgroundColor: colors.light }]}>
          <MaterialCommunityIcons name="file-document-outline" size={14} color={colors.primary} />
        </View>
        <View style={styles.pointContent}>
          <Text style={styles.pointName}>{point.name}</Text>
          <View style={[styles.fileCountBadge, { backgroundColor: colors.light }]}>
            <Text style={[styles.fileCountText, { color: colors.dark }]}>{point.files}</Text>
          </View>
        </View>
      </TouchableOpacity>
    ));
  };

  return (
    <View>
      {/* 节点标题行 */}
      <TouchableOpacity
        style={[styles.treeNode, { paddingLeft: level * 20 + 16 }]}
        onPress={hasChildren || hasPoints ? toggleExpand : () => onPointPress && onPointPress(item)}
        activeOpacity={0.7}
      >
        {/* 展开/收起图标 */}
        {((hasChildren && item.subcategories.length > 0) || (hasPoints && level > 0)) && (
          <MaterialCommunityIcons
            name={expanded ? 'chevron-down' : 'chevron-right'}
            size={18}
            color="#6B7280"
          />
        )}
        
        {/* 节点图标 */}
        {level === 0 ? (
          <View style={[styles.professionIcon, { backgroundColor: colors.primary }]}>
            <MaterialCommunityIcons name="city" size={16} color="#FFFFFF" />
          </View>
        ) : hasPoints ? (
          <View style={[styles.subcategoryIcon, { backgroundColor: colors.light }]}>
            <MaterialCommunityIcons name="folder" size={14} color={colors.primary} />
          </View>
        ) : null}

        {/* 节点名称 */}
        <Text style={[styles.nodeName, level === 0 && styles.professionName]}>
          {item.name}
        </Text>

        {/* 数量-badge */}
        {level === 0 && (
          <View style={[styles.countBadge, { backgroundColor: colors.light }]}>
            <Text style={[styles.countBadgeText, { color: colors.dark }]}>
              {item.subcategories?.reduce((sum, s) => sum + (s.points?.length || 0), 0) || 0}
            </Text>
          </View>
        )}
        {level > 0 && hasPoints && (
          <View style={[styles.countBadge, { backgroundColor: colors.light }]}>
            <Text style={[styles.countBadgeText, { color: colors.dark }]}>{item.points.length}</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* 子节点 */}
      {expanded && hasChildren && (
        <View>
          {item.subcategories.map((subcategory) => (
            <TreeNode
              key={subcategory.id}
              item={subcategory}
              level={level + 1}
              colors={colors}
              onPointPress={onPointPress}
            />
          ))}
          {renderPoints()}
        </View>
      )}

      {/* 知识点（如果直接有points） */}
      {expanded && !hasChildren && hasPoints && renderPoints()}
    </View>
  );
};

// 搜索组件
const SearchBar = ({ value, onChange, onClear, placeholder = "搜索知识点..." }) => {
  return (
    <View style={styles.searchBar}>
      <MaterialCommunityIcons name="magnify" size={20} color="#9CA3AF" />
      <TextInput
        style={styles.searchInput}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        value={value}
        onChangeText={onChange}
      />
      {value.length > 0 && (
        <TouchableOpacity onPress={onClear}>
          <MaterialCommunityIcons name="close-circle" size={18} color="#9CA3AF" />
        </TouchableOpacity>
      )}
    </View>
  );
};

// 统计头部
const StatsHeader = ({ data }) => {
  const totalPoints = data.reduce(
    (sum, p) => sum + p.subcategories.reduce((s, sub) => s + (sub.points?.length || 0), 0),
    0
  );
  const totalFiles = data.reduce(
    (sum, p) =>
      sum +
      p.subcategories.reduce(
        (s, sub) => s + sub.points.reduce((fs, pt) => fs + (pt.files || 0), 0),
        0
      ),
    0
  );
  const totalSubcategories = data.reduce((sum, p) => sum + p.subcategories.length, 0);

  return (
    <View style={styles.statsHeader}>
      <View style={styles.statBox}>
        <MaterialCommunityIcons name="folder-multiple" size={22} color="#3B82F6" />
        <Text style={styles.statNumber}>{data.length}</Text>
        <Text style={styles.statLabel}>专业</Text>
      </View>
      <View style={styles.statBox}>
        <MaterialCommunityIcons name="office-building" size={22} color="#10B981" />
        <Text style={styles.statNumber}>{totalSubcategories}</Text>
        <Text style={styles.statLabel}>科室</Text>
      </View>
      <View style={styles.statBox}>
        <MaterialCommunityIcons name="book-open-variant" size={22} color="#F59E0B" />
        <Text style={styles.statNumber}>{totalPoints}</Text>
        <Text style={styles.statLabel}>知识点</Text>
      </View>
      <View style={styles.statBox}>
        <MaterialCommunityIcons name="file-document-multiple" size={22} color="#EF4444" />
        <Text style={styles.statNumber}>{totalFiles}</Text>
        <Text style={styles.statLabel}>文件</Text>
      </View>
    </View>
  );
};

// 主组件
const KnowledgeMap = ({ onPointPress }) => {
  const [searchText, setSearchText] = useState('');
  const [selectedProfession, setSelectedProfession] = useState(null);
  const [expandedProfessions, setExpandedProfessions] = useState({});

  // 过滤数据
  const filteredData = React.useMemo(() => {
    if (!searchText.trim()) return knowledgeMapData;
    
    const search = searchText.toLowerCase();
    return knowledgeMapData
      .map((profession) => ({
        ...profession,
        subcategories: profession.subcategories
          .map((sub) => ({
            ...sub,
            points: sub.points.filter(
              (p) =>
                p.name.toLowerCase().includes(search) ||
                sub.name.toLowerCase().includes(search) ||
                profession.profession.toLowerCase().includes(search)
            ),
          }))
          .filter((sub) => sub.points.length > 0),
      }))
      .filter((profession) => profession.subcategories.length > 0);
  }, [searchText]);

  // 切换专业展开状态
  const toggleProfession = (professionId) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedProfessions((prev) => ({
      ...prev,
      [professionId]: !prev[professionId],
    }));
  };

  // 全部展开/收起
  const expandAll = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const allExpanded = {};
    knowledgeMapData.forEach((p) => {
      allExpanded[p.id] = true;
    });
    setExpandedProfessions(allExpanded);
  };

  const collapseAll = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedProfessions({});
  };

  return (
    <View style={styles.container}>
      {/* 搜索栏 */}
      <View style={styles.searchContainer}>
        <SearchBar
          value={searchText}
          onChange={setSearchText}
          onClear={() => setSearchText('')}
        />
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.actionButton} onPress={expandAll}>
            <MaterialCommunityIcons name="unfold-more-horizontal" size={20} color="#6B7280" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={collapseAll}>
            <MaterialCommunityIcons name="unfold-less-horizontal" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>
      </View>

      {/* 统计头部 */}
      <StatsHeader data={filteredData} />

      {/* 专业筛选标签 */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterTabs}
        contentContainerStyle={styles.filterTabsContent}
      >
        <TouchableOpacity
          style={[
            styles.filterTab,
            !selectedProfession && styles.filterTabActive,
          ]}
          onPress={() => setSelectedProfession(null)}
        >
          <Text style={[styles.filterTabText, !selectedProfession && styles.filterTabTextActive]}>
            全部
          </Text>
        </TouchableOpacity>
        {knowledgeMapData.map((p) => {
          const colors = professionColors[p.profession] || professionColors['生产技术'];
          return (
            <TouchableOpacity
              key={p.id}
              style={[
                styles.filterTab,
                selectedProfession === p.profession && {
                  backgroundColor: colors.primary,
                  borderColor: colors.primary,
                },
              ]}
              onPress={() => setSelectedProfession(p.profession)}
            >
              <Text
                style={[
                  styles.filterTabText,
                  selectedProfession === p.profession && { color: '#FFFFFF' },
                ]}
              >
                {p.profession}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* 树状结构内容 */}
      <ScrollView style={styles.treeContainer} showsVerticalScrollIndicator={false}>
        {(selectedProfession ? filteredData.filter(p => p.profession === selectedProfession) : filteredData).map((profession) => {
          const colors = professionColors[profession.profession] || professionColors['生产技术'];
          const isExpanded = expandedProfessions[profession.id] !== false;
          
          return (
            <View key={profession.id} style={styles.professionBlock}>
              {/* 专业标题 */}
              <TouchableOpacity
                style={[styles.professionHeader, { backgroundColor: colors.primary }]}
                onPress={() => toggleProfession(profession.id)}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons
                  name={isExpanded ? 'chevron-down' : 'chevron-right'}
                  size={20}
                  color="#FFFFFF"
                />
                <MaterialCommunityIcons name="city" size={20} color="#FFFFFF" />
                <Text style={styles.professionTitle}>{profession.profession}</Text>
                <View style={[styles.professionBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                  <Text style={styles.professionBadgeText}>
                    {profession.subcategories.reduce((sum, s) => sum + (s.points?.length || 0), 0)}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* 科室列表 */}
              {isExpanded && (
                <View style={styles.subcategoriesContainer}>
                  {profession.subcategories.map((subcategory) => (
                    <TreeNode
                      key={subcategory.id}
                      item={subcategory}
                      level={1}
                      colors={colors}
                      onPointPress={onPointPress}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}

        {filteredData.length === 0 && (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="folder-search-outline" size={48} color="#D1D5DB" />
            <Text style={styles.emptyText}>未找到匹配的知识点</Text>
            <Text style={styles.emptySubText}>请尝试其他搜索词</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    gap: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#1F2937',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsHeader: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  filterTabs: {
    maxHeight: 50,
    marginTop: 12,
  },
  filterTabsContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginRight: 8,
  },
  filterTabActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  filterTabText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
  },
  treeContainer: {
    flex: 1,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  professionBlock: {
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  professionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  professionTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  professionBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  professionBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  subcategoriesContainer: {
    paddingVertical: 8,
  },
  treeNode: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingRight: 16,
    gap: 8,
  },
  professionIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subcategoryIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  professionName: {
    fontSize: 15,
    fontWeight: '600',
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  pointItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingRight: 16,
    gap: 8,
  },
  pointIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pointName: {
    flex: 1,
    fontSize: 13,
    color: '#4B5563',
  },
  fileCountBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  fileCountText: {
    fontSize: 10,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 12,
  },
  emptySubText: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
  },
});

export default KnowledgeMap;
