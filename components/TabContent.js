import React, { memo, useState, useEffect, useRef, useCallback } from 'react';
import { StyleSheet, View, Text, ScrollView, TextInput, TouchableOpacity, Alert, Image, Animated, Dimensions, ActivityIndicator, FlatList, Modal } from 'react-native';
import ProfessionCard from './ProfessionCard';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import FilePreview from './FilePreview';
import CommentSection from './CommentSection';

// 导入专业分类数据
import { professions as defaultProfessions } from '../data/mockData';

// 导入API服务
import { KnowledgePointAPI, FileAPI, DepartmentAPI } from '../services/api';

const TabContent = ({
  selectedTab,
  searchText,
  setSearchText,
  onProfessionPress,
  userInfo = { department: '生产技术', section: '采煤管理室' }
}) => {
  // 社区数据状态
  const [communityData, setCommunityData] = useState({
    professions: defaultProfessions,
    recentFiles: [],
    stats: { professionCount: 0, fileCount: 0, userCount: 0 }
  });
  
  // 设计系统颜色 - 适合男性用户的专业配色
  const colors = {
    primary: '#3B82F6', // 深蓝色 - 专业、稳重
    secondary: '#10B981', // 深绿色 - 可靠、专业
    cta: '#F59E0B', // 橙色 - 活力、醒目
    background: '#F3F4F6', // 浅灰色 - 专业、干净
    text: '#1F2937', // 深灰色 - 清晰、专业
    lightText: '#6B7280',
    border: '#E5E7EB',
    card: '#FFFFFF'
  };
  const [loading, setLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [showCommentModal, setShowCommentModal] = useState(false);
  const [commentTarget, setCommentTarget] = useState(null);
  // 模拟我的文件数据
  const [myFiles, setMyFiles] = useState([
    { id: 1, name: '个人简历.docx', type: 'document', size: '2.5MB', date: '2023-12-20' },
    { id: 2, name: '项目计划.xlsx', type: 'spreadsheet', size: '1.8MB', date: '2023-12-18' },
    { id: 3, name: '会议记录.pdf', type: 'pdf', size: '3.2MB', date: '2023-12-15' },
  ]);



  // 动画值
  const userCardOpacity = useRef(new Animated.Value(0)).current;
  const userCardTranslateY = useRef(new Animated.Value(20)).current;
  
  const actionButtonsOpacity = useRef(new Animated.Value(0)).current;
  const actionButtonsTranslateY = useRef(new Animated.Value(20)).current;
  
  const statsContainerOpacity = useRef(new Animated.Value(0)).current;
  const statsContainerTranslateY = useRef(new Animated.Value(20)).current;
  
  const quickActionsOpacity = useRef(new Animated.Value(0)).current;
  const quickActionsTranslateY = useRef(new Animated.Value(20)).current;
  
  const filesSectionOpacity = useRef(new Animated.Value(0)).current;
  const filesSectionTranslateY = useRef(new Animated.Value(20)).current;
  
  // 社区页面动画值
  const communityOpacity = useRef(new Animated.Value(1)).current;
  const communityTranslateY = useRef(new Animated.Value(0)).current;
  const searchScale = useRef(new Animated.Value(1)).current;
  const professionScale = useRef(new Animated.Value(1)).current;

  // 搜索框 focus 状态
  const [searchFocused, setSearchFocused] = useState(false);

  // 加载社区数据
  const loadCommunityData = useCallback(async () => {
    setLoading(true);
    try {
      // 并行获取专业分类和文件数据
      const [professionsData, filesData] = await Promise.allSettled([
        DepartmentAPI.getProfessions(),
        KnowledgePointAPI.getKnowledgePoints({ limit: 10 })
      ]);

      // 处理专业分类数据
      let professions = defaultProfessions; // 默认使用模拟数据
      
      if (professionsData.status === 'fulfilled' && professionsData.value) {
        const apiProfessions = professionsData.value.professions || professionsData.value;
        // 确保是数组
        if (Array.isArray(apiProfessions) && apiProfessions.length > 0) {
          professions = apiProfessions;
          console.log('成功从 API 加载专业分类:', professions.length);
        }
      }

      // 处理文件数据
      const recentFiles = filesData.status === 'fulfilled'
        ? (filesData.value.knowledgePoints || []).slice(0, 5)
        : [];

      // 计算统计数据
      const fileCount = filesData.status === 'fulfilled'
        ? (filesData.value.pagination?.total || recentFiles.length * 10)
        : 128;

      setCommunityData({
        professions,
        recentFiles,
        stats: {
          professionCount: professions.length,
          fileCount,
          userCount: 42
        }
      });
    } catch (error) {
      console.error('加载社区数据失败:', error);
      // 使用默认数据
      setCommunityData({
        professions: defaultProfessions,
        recentFiles: [],
        stats: { professionCount: defaultProfessions.length, fileCount: 128, userCount: 42 }
      });
    } finally {
      setLoading(false);
    }
  }, []);

  // 当选中社区标签时加载数据
  useEffect(() => {
    if (selectedTab === 'community') {
      loadCommunityData();
    }
  }, [selectedTab, loadCommunityData]);
  


  // 当selectedTab变为'private'时，启动动画
  useEffect(() => {
    if (selectedTab === 'private') {
      // 序列动画
      Animated.sequence([
        // 用户卡片动画
        Animated.parallel([
          Animated.timing(userCardOpacity, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(userCardTranslateY, {
            toValue: 0,
            duration: 600,
            useNativeDriver: true,
          }),
        ]),
        // 操作按钮动画
        Animated.parallel([
          Animated.timing(actionButtonsOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(actionButtonsTranslateY, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ]),
        // 统计信息动画
        Animated.parallel([
          Animated.timing(statsContainerOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(statsContainerTranslateY, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ]),
        // 快捷功能动画
        Animated.parallel([
          Animated.timing(quickActionsOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(quickActionsTranslateY, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ]),
        // 文件列表动画
        Animated.parallel([
          Animated.timing(filesSectionOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(filesSectionTranslateY, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    }
  }, [selectedTab]);

  // 渲染社区标签内容
  const renderCommunityContent = () => (
    <Animated.View
      style={[
        styles.communityContainer,
        {
          opacity: communityOpacity,
          transform: [{ translateY: communityTranslateY }]
        }
      ]}
    >
      {/* 搜索栏 - 优化设计 */}
      <Animated.View
        style={[
          styles.searchContainer,
          {
            transform: [{ scale: searchScale }],
            borderColor: searchFocused ? colors.cta : colors.border,
            backgroundColor: colors.card,
          }
        ]}
      >
        <MaterialCommunityIcons
          name="magnify"
          size={22}
          color={searchFocused ? colors.cta : colors.lightText}
          style={styles.searchIcon}
        />
        <TextInput
          style={[styles.searchBar, { color: colors.text }]}
          placeholder="搜索专业、文件..."
          placeholderTextColor={colors.lightText}
          value={searchText}
          onChangeText={setSearchText}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          clearButtonMode="while-editing"
        />
        <TouchableOpacity
          style={[styles.searchButton, searchFocused && styles.searchButtonFocused]}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="filter-variant" size={20} color={searchFocused ? colors.cta : colors.lightText} />
        </TouchableOpacity>
      </Animated.View>

      {/* 加载状态 - 优化设计 */}
      {loading && (
        <View style={styles.loadingContainer}>
          <View style={styles.skeletonContainer}>
            <View style={styles.skeletonCard}>
              <View style={styles.skeletonRow}>
                <View style={[styles.skeletonBox, { width: 60, height: 60, borderRadius: 14 }]} />
                <View style={styles.skeletonTextContainer}>
                  <View style={[styles.skeletonText, { width: '60%' }]} />
                  <View style={[styles.skeletonText, { width: '40%', marginTop: 8 }]} />
                </View>
              </View>
            </View>
            <View style={styles.skeletonCard}>
              <View style={styles.skeletonRow}>
                <View style={[styles.skeletonBox, { width: 60, height: 60, borderRadius: 14 }]} />
                <View style={styles.skeletonTextContainer}>
                  <View style={[styles.skeletonText, { width: '50%' }]} />
                  <View style={[styles.skeletonText, { width: '35%', marginTop: 8 }]} />
                </View>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* 统计卡片 - 优化设计 */}
      <View style={[styles.statsCard, { backgroundColor: colors.card }]}>
        <View style={styles.statsCardInner}>
          <View style={styles.statItem}>
            <View style={[styles.statIconWrapper, { backgroundColor: '#FFF0F0' }]}>
              <MaterialCommunityIcons name="folder-multiple-outline" size={22} color={colors.primary} />
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>{communityData.stats.professionCount}</Text>
            <Text style={[styles.statLabel, { color: colors.lightText }]}>专业分类</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <View style={[styles.statIconWrapper, { backgroundColor: '#F0FFF4' }]}>
              <MaterialCommunityIcons name="file-document-outline" size={22} color={colors.secondary} />
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>{communityData.stats.fileCount}</Text>
            <Text style={[styles.statLabel, { color: colors.lightText }]}>共享文件</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <View style={[styles.statIconWrapper, { backgroundColor: '#FFF8E1' }]}>
              <MaterialCommunityIcons name="account-group-outline" size={22} color={colors.cta} />
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>{communityData.stats.userCount}</Text>
            <Text style={[styles.statLabel, { color: colors.lightText }]}>活跃用户</Text>
          </View>
        </View>
      </View>

      {/* 专业分类 */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>专业分类</Text>
        <TouchableOpacity style={styles.viewAllButton} activeOpacity={0.7}>
          <Text style={[styles.viewAllText, { color: colors.cta }]}>查看全部</Text>
          <MaterialCommunityIcons name="chevron-right" size={16} color={colors.cta} />
        </TouchableOpacity>
      </View>
      <Animated.View
        style={[
          styles.professionGrid,
          {
            transform: [{ scale: professionScale }]
          }
        ]}
      >
        {Array.isArray(communityData.professions) && communityData.professions.map((profession, index) => (
          <ProfessionCard
            key={profession.id || index}
            profession={profession}
            onPress={() => onProfessionPress(profession)}
          />
        ))}
      </Animated.View>

      {/* 最近更新 */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>最近更新</Text>
        <TouchableOpacity style={styles.viewAllButton} activeOpacity={0.7}>
          <Text style={[styles.viewAllText, { color: colors.cta }]}>查看全部</Text>
          <MaterialCommunityIcons name="chevron-right" size={16} color={colors.cta} />
        </TouchableOpacity>
      </View>
      <View style={[styles.recentUpdates, { backgroundColor: colors.card }]}>
        {communityData.recentFiles.length > 0 ? (
          communityData.recentFiles.map((file, index) => (
            <TouchableOpacity
              key={file._id || file.id}
              style={[styles.updateItem, index !== communityData.recentFiles.length - 1 && styles.updateItemBorder]}
              onPress={() => {
                setSelectedFile(file);
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.updateIcon, { backgroundColor: '#FFF0F0' }]}>
                <MaterialCommunityIcons name="file-document" size={22} color={colors.primary} />
              </View>
              <View style={styles.updateInfo}>
                <Text style={[styles.updateTitle, { color: colors.text }]} numberOfLines={1}>{file.name}</Text>
                <Text style={[styles.updateMeta, { color: colors.lightText }]} numberOfLines={1}>
                  {file.department?.name || file.department} · {formatTimeAgo(file.updatedAt)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.updateAction}
                onPress={() => {
                  setSelectedFile(file);
                }}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.lightText} />
              </TouchableOpacity>
            </TouchableOpacity>
          ))
        ) : (
          <>
            <View style={[styles.updateItem, styles.updateItemBorder]}>
              <View style={[styles.updateIcon, { backgroundColor: '#FFF0F0' }]}>
                <MaterialCommunityIcons name="file-document" size={22} color={colors.primary} />
              </View>
              <View style={styles.updateInfo}>
                <Text style={[styles.updateTitle, { color: colors.text }]} numberOfLines={1}>2026年度财务预算</Text>
                <Text style={[styles.updateMeta, { color: colors.lightText }]} numberOfLines={1}>财务部 · 2小时前</Text>
              </View>
              <TouchableOpacity style={styles.updateAction} activeOpacity={0.7}>
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.lightText} />
              </TouchableOpacity>
            </View>
            <View style={[styles.updateItem, styles.updateItemBorder]}>
              <View style={[styles.updateIcon, { backgroundColor: '#F0FFF4' }]}>
                <MaterialCommunityIcons name="chart-line" size={22} color={colors.secondary} />
              </View>
              <View style={styles.updateInfo}>
                <Text style={[styles.updateTitle, { color: colors.text }]} numberOfLines={1}>Q1销售业绩分析</Text>
                <Text style={[styles.updateMeta, { color: colors.lightText }]} numberOfLines={1}>销售部 · 5小时前</Text>
              </View>
              <TouchableOpacity style={styles.updateAction} activeOpacity={0.7}>
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.lightText} />
              </TouchableOpacity>
            </View>
            <View style={styles.updateItem}>
              <View style={[styles.updateIcon, { backgroundColor: '#FFF8E1' }]}>
                <MaterialCommunityIcons name="calendar-check" size={22} color={colors.cta} />
              </View>
              <View style={styles.updateInfo}>
                <Text style={[styles.updateTitle, { color: colors.text }]} numberOfLines={1}>安全生产例会纪要</Text>
                <Text style={[styles.updateMeta, { color: colors.lightText }]} numberOfLines={1}>安监部 · 1天前</Text>
              </View>
              <TouchableOpacity style={styles.updateAction} activeOpacity={0.7}>
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.lightText} />
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* 文件预览弹窗 */}
      {selectedFile && (
        <FilePreview
          visible={!!selectedFile}
          file={selectedFile}
          onClose={() => setSelectedFile(null)}
          onCommentPress={(file) => {
            setCommentTarget(file);
            setShowCommentModal(true);
          }}
          professionColor="#3B82F6"
        />
      )}

      {/* 评论弹窗 */}
      <Modal
        visible={showCommentModal}
        animationType="slide"
        onRequestClose={() => setShowCommentModal(false)}
      >
        <CommentSection
          knowledgePointId={commentTarget?._id || commentTarget?.id}
          fileId={commentTarget?._id || commentTarget?.id}
          onClose={() => setShowCommentModal(false)}
          professionColor="#3B82F6"
        />
      </Modal>

    </Animated.View>
  );

  // 格式化时间显示
  const formatTimeAgo = (dateString) => {
    if (!dateString) return '未知';
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString('zh-CN');
  };

  // 渲染代理标签内容
  const renderAgentContent = () => (
    <View style={styles.placeholderContainer}>
      <Text style={styles.placeholderTitle}>代理功能</Text>
      <Text style={styles.placeholderDescription}>代理功能正在开发中，敬请期待！</Text>
    </View>
  );

  // 渲染我的标签内容
  const renderPrivateContent = () => (
    <ScrollView style={styles.privateContainer} showsVerticalScrollIndicator={false}>
      {/* 用户信息卡片 */}
      <Animated.View 
        style={[
          styles.userCard,
          {
            opacity: userCardOpacity,
            transform: [{ translateY: userCardTranslateY }]
          }
        ]}
      >
        <View style={styles.userInfo}>
          <View style={styles.avatar}>
            <MaterialCommunityIcons name="account-circle" size={60} color="#FFFFFF" />
          </View>
          <View style={styles.userDetails}>
            <Text style={styles.userName}>张三</Text>
            <Text style={styles.userEmail}>zhangsan@example.com</Text>
            <View style={styles.userBadge}>
              <MaterialCommunityIcons name="briefcase" size={14} color="#3B82F6" />
              <Text style={styles.userBadgeText}>生产技术部</Text>
            </View>
          </View>
        </View>
        <TouchableOpacity 
          style={styles.editProfileButton}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="pencil" size={18} color="#3B82F6" />
        </TouchableOpacity>
      </Animated.View>

      {/* 核心操作按钮 */}
      <Animated.View 
        style={[
          styles.actionButtons,
          {
            opacity: actionButtonsOpacity,
            transform: [{ translateY: actionButtonsTranslateY }]
          }
        ]}
      >
        <TouchableOpacity 
          style={styles.newButton} 
          onPress={() => handleNewFile()}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
          <Text style={styles.newButtonText}>新建</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.uploadButton} 
          onPress={() => handleUpload()}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="upload" size={20} color="#3B82F6" />
          <Text style={styles.uploadButtonText}>上传</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* 文件统计 */}
      <Animated.View 
        style={[
          styles.statsContainer,
          {
            opacity: statsContainerOpacity,
            transform: [{ translateY: statsContainerTranslateY }]
          }
        ]}
      >
        <View style={styles.statItem}>
          <MaterialCommunityIcons name="file-document-outline" size={24} color="#3B82F6" style={styles.statIcon} />
          <Text style={styles.statNumber}>{myFiles.length}</Text>
          <Text style={styles.statLabel}>文件</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <MaterialCommunityIcons name="harddisk" size={24} color="#3B82F6" style={styles.statIcon} />
          <Text style={styles.statNumber}>8.5MB</Text>
          <Text style={styles.statLabel}>已用</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <MaterialCommunityIcons name="clock-outline" size={24} color="#3B82F6" style={styles.statIcon} />
          <Text style={styles.statNumber}>3</Text>
          <Text style={styles.statLabel}>最近</Text>
        </View>
      </Animated.View>

      {/* 快捷功能 */}
      <Animated.View 
        style={[
          styles.quickActionsSection,
          {
            opacity: quickActionsOpacity,
            transform: [{ translateY: quickActionsTranslateY }]
          }
        ]}
      >
        <Text style={styles.sectionTitle}>快捷功能</Text>
        <View style={styles.quickActionsGrid}>
          <TouchableOpacity 
            style={styles.quickActionItem}
            activeOpacity={0.7}
          >
            <View style={styles.quickActionIconContainer}>
              <MaterialCommunityIcons name="star-outline" size={24} color="#3B82F6" />
            </View>
            <Text style={styles.quickActionText}>收藏</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.quickActionItem}
            activeOpacity={0.7}
          >
            <View style={styles.quickActionIconContainer}>
              <MaterialCommunityIcons name="clock-outline" size={24} color="#3B82F6" />
            </View>
            <Text style={styles.quickActionText}>最近</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.quickActionItem}
            activeOpacity={0.7}
          >
            <View style={styles.quickActionIconContainer}>
              <MaterialCommunityIcons name="share-outline" size={24} color="#3B82F6" />
            </View>
            <Text style={styles.quickActionText}>共享</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.quickActionItem}
            activeOpacity={0.7}
          >
            <View style={styles.quickActionIconContainer}>
              <MaterialCommunityIcons name="folder-outline" size={24} color="#3B82F6" />
            </View>
            <Text style={styles.quickActionText}>文件夹</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* 我的文件列表 */}
      <Animated.View 
        style={[
          styles.filesSection,
          {
            opacity: filesSectionOpacity,
            transform: [{ translateY: filesSectionTranslateY }]
          }
        ]}
      >
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>我的文件</Text>
          <TouchableOpacity style={styles.viewAllButton} activeOpacity={0.7}>
            <Text style={styles.viewAllText}>查看全部</Text>
            <MaterialCommunityIcons name="chevron-right" size={16} color="#3B82F6" />
          </TouchableOpacity>
        </View>
        <View style={styles.filesList}>
          {myFiles.map((file, index) => (
            <Animated.View 
              key={file.id}
              style={[
                styles.fileItemWrapper,
                {
                  opacity: filesSectionOpacity,
                  transform: [
                    {
                      translateY: filesSectionTranslateY.interpolate({
                        inputRange: [0, 1],
                        outputRange: [20, 0]
                      })
                    }
                  ]
                }
              ]}
            >
              <TouchableOpacity 
                style={styles.fileItem}
                activeOpacity={0.7}
              >
                <View style={styles.fileIconContainer}>
                  <MaterialCommunityIcons 
                    name={getFileIcon(file.type)} 
                    size={24} 
                    color="#3B82F6" 
                  />
                </View>
                <View style={styles.fileInfo}>
                  <Text style={styles.fileName}>{file.name}</Text>
                  <Text style={styles.fileMeta}>{file.size} · {file.date}</Text>
                </View>
                <TouchableOpacity style={styles.fileAction} activeOpacity={0.7}>
                  <MaterialCommunityIcons name="dots-vertical" size={20} color="#6B7280" />
                </TouchableOpacity>
              </TouchableOpacity>
            </Animated.View>
          ))}
        </View>
      </Animated.View>


    </ScrollView>
  );

  // 获取文件图标
  const getFileIcon = (type) => {
    switch (type) {
      case 'document':
        return 'file-word';
      case 'spreadsheet':
        return 'file-excel';
      case 'pdf':
        return 'file-pdf-box';
      default:
        return 'file';
    }
  };

  // 处理新建文件
  const handleNewFile = () => {
    Alert.alert(
      '新建文件',
      '选择文件类型',
      [
        { text: '文档', onPress: () => console.log('新建文档') },
        { text: '表格', onPress: () => console.log('新建表格') },
        { text: '演示文稿', onPress: () => console.log('新建演示文稿') },
        { text: '取消', style: 'cancel' }
      ]
    );
  };

  // 处理上传文件
  const handleUpload = () => {
    Alert.alert('上传文件', '请选择要上传的文件');
  };



  return (
    <ScrollView style={styles.container}>
      {selectedTab === 'community' && renderCommunityContent()}
      {selectedTab === 'agent' && renderAgentContent()}
      {selectedTab === 'private' && renderPrivateContent()}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingBottom: 20,
  },
  communityContainer: {
    flex: 1,
    padding: 16,
    paddingBottom: 80,
    backgroundColor: '#F3F4F6',
  },
  privateContainer: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingBottom: 40,
  },
  headerSection: {
    marginBottom: 20,
    paddingTop: 8,
  },
  tabTitle: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  tabDescription: {
    fontSize: 16,
    color: '#6B7280',
    lineHeight: 24,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchBar: {
    flex: 1,
    height: 56,
    fontSize: 16,
    color: '#111827',
  },
  searchButton: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'transparent',
  },
  searchButtonFocused: {
    backgroundColor: '#EFF6FF',
  },
  // 加载状态样式
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#6B7280',
  },
  skeletonContainer: {
    width: '100%',
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  skeletonBox: {
    backgroundColor: '#E5E7EB',
  },
  skeletonTextContainer: {
    flex: 1,
    marginLeft: 14,
  },
  skeletonText: {
    height: 14,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#3B82F6',
    marginRight: 4,
  },
  professionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  // 统计卡片
  statsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  statsCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    marginVertical: 8,
  },
  statLabel: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 20,
  },
  // 最近更新
  recentUpdates: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  updateItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
  },
  updateItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  updateIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  updateInfo: {
    flex: 1,
  },
  updateTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  updateMeta: {
    fontSize: 14,
    color: '#6B7280',
  },
  updateAction: {
    padding: 8,
    borderRadius: 8,
  },
  // 最近文件
  recentFilesContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  recentFileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  fileIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  fileMeta: {
    fontSize: 14,
    color: '#6B7280',
  },
  fileActions: {
    padding: 8,
    borderRadius: 8,
  },
  /* 文件列表样式已移除 */
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  placeholderTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  placeholderDescription: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 300,
  },
  // 用户信息卡片
  userCard: {
    backgroundColor: '#3B82F6',
    margin: 16,
    marginBottom: 0,
    padding: 28,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 20,
    shadowColor: 'rgba(255, 255, 255, 0.3)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 8,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userBadgeText: {
    fontSize: 12,
    color: '#3B82F6',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    fontWeight: '500',
  },
  editProfileButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 操作按钮
  actionButtons: {
    flexDirection: 'row',
    gap: 16,
    padding: 16,
    paddingBottom: 0,
  },
  newButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    gap: 10,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  newButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  uploadButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#3B82F6',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  uploadButtonText: {
    color: '#3B82F6',
    fontSize: 16,
    fontWeight: '600',
  },
  // 统计信息
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    margin: 16,
    marginBottom: 0,
    padding: 24,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statIcon: {
    marginBottom: 12,
  },
  statNumber: {
    fontSize: 32,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 20,
  },
  // 快捷功能
  quickActionsSection: {
    padding: 16,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickActionItem: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: Dimensions.get('window').width > 400 ? 24 : 20,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },

  quickActionIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  quickActionText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
  },
  // 文件部分
  filesSection: {
    padding: 16,
  },
  filesList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  fileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Dimensions.get('window').width > 400 ? 20 : 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  fileIconContainer: {
    width: Dimensions.get('window').width > 400 ? 56 : 48,
    height: Dimensions.get('window').width > 400 ? 56 : 48,
    borderRadius: Dimensions.get('window').width > 400 ? 16 : 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Dimensions.get('window').width > 400 ? 16 : 12,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 6,
  },
  fileMeta: {
    fontSize: 14,
    color: '#6B7280',
  },
  fileAction: {
    padding: 12,
    borderRadius: 8,
  },
  fileItemWrapper: {
    width: '100%',
  },
  fileNameHighlight: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  fileDepartment: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  fileDepartmentHighlight: {
    color: '#3B82F6',
    fontWeight: '500',
  },
  fileActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fileActionButton: {
    padding: 8,
    borderRadius: 8,
    marginLeft: 4,
  },
  // 设置部分
  settingsSection: {
    padding: 16,
  },
  settingsList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  settingIcon: {
    marginRight: 16,
  },
  settingText: {
    flex: 1,
    fontSize: 16,
    color: '#111827',
  },
});

export default memo(TabContent);