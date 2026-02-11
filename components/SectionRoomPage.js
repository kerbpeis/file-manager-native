import React, { useState, useRef, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Animated, Alert, Platform, TextInput } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const SectionRoomPage = ({ profession, department, userDepartment, userSection, onBack, onKnowledgePointPress }) => {
  // 动画值
  const headerOpacity = useRef(new Animated.Value(0)).current;
  const headerTranslateY = useRef(new Animated.Value(20)).current;
  const actionsOpacity = useRef(new Animated.Value(0)).current;
  const actionsTranslateY = useRef(new Animated.Value(20)).current;
  const filesOpacity = useRef(new Animated.Value(0)).current;
  const filesTranslateY = useRef(new Animated.Value(20)).current;
  const activityOpacity = useRef(new Animated.Value(0)).current;
  const activityTranslateY = useRef(new Animated.Value(20)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  
  // 搜索状态
  const [searchQuery, setSearchQuery] = useState('');
  
  // 排序状态
  const [sortBy, setSortBy] = useState('name'); // name, files, recent
  const [sortOrder, setSortOrder] = useState('asc'); // asc, desc
  

  
  // 最近访问历史
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  
  // 收藏状态
  const [favorites, setFavorites] = useState([]);
  
  // 批量选择状态
  const [selectedPoints, setSelectedPoints] = useState([]);
  const [isBatchMode, setIsBatchMode] = useState(false);
  
  // 添加到最近访问
  const addToRecentlyViewed = (point) => {
    setRecentlyViewed(prev => {
      // 移除已存在的相同知识点
      const filtered = prev.filter(item => item.id !== point.id);
      // 添加到开头
      const updated = [point, ...filtered];
      // 限制最多5个
      return updated.slice(0, 5);
    });
  };
  
  // 切换收藏状态
  const toggleFavorite = (pointId) => {
    setFavorites(prev => {
      if (prev.includes(pointId)) {
        return prev.filter(id => id !== pointId);
      } else {
        return [...prev, pointId];
      }
    });
  };
  
  // 检查是否已收藏
  const isFavorite = (pointId) => {
    return favorites.includes(pointId);
  };
  
  // 切换批量模式
  const toggleBatchMode = () => {
    setIsBatchMode(!isBatchMode);
    setSelectedPoints([]);
  };
  
  // 切换知识点选择状态
  const togglePointSelection = (pointId) => {
    setSelectedPoints(prev => {
      if (prev.includes(pointId)) {
        return prev.filter(id => id !== pointId);
      } else {
        return [...prev, pointId];
      }
    });
  };
  
  // 全选/取消全选
  const toggleSelectAll = () => {
    if (selectedPoints.length === filteredKnowledgePoints.length) {
      setSelectedPoints([]);
    } else {
      setSelectedPoints(filteredKnowledgePoints.map(point => point.id));
    }
  };
  
  // 批量删除
  const batchDelete = () => {
    if (selectedPoints.length === 0) {
      Alert.alert('提示', '请先选择要删除的知识点');
      return;
    }
    Alert.alert(
      '批量删除',
      `确定要删除选中的 ${selectedPoints.length} 个知识点吗？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确定',
          style: 'destructive',
          onPress: () => {
            setKnowledgePoints(prevPoints => prevPoints.filter(p => !selectedPoints.includes(p.id)));
            setSelectedPoints([]);
            setIsBatchMode(false);
            Alert.alert('删除成功', `已删除 ${selectedPoints.length} 个知识点`);
          }
        }
      ]
    );
  };
  
  // 检查是否已选择
  const isPointSelected = (pointId) => {
    return selectedPoints.includes(pointId);
  };
  
  // 导入导出状态
  const [showImportExportModal, setShowImportExportModal] = useState(false);
  const [importExportMode, setImportExportMode] = useState('import'); // 'import' or 'export'
  const [importStatus, setImportStatus] = useState(null); // 'uploading', 'validating', 'processing', 'completed', 'error'
  const [exportStatus, setExportStatus] = useState(null); // 'processing', 'completed', 'error'
  const [importProgress, setImportProgress] = useState(0);
  const [exportProgress, setExportProgress] = useState(0);
  const [importErrors, setImportErrors] = useState([]);
  const [exportFormat, setExportFormat] = useState('csv'); // 'csv', 'excel'
  const [importMode, setImportMode] = useState('incremental'); // 'incremental', 'full'
  const [importData, setImportData] = useState([]);
  const [selectedExportKnowledgePoints, setSelectedExportKnowledgePoints] = useState([]);
  
  // 打开导入导出模态框
  const openImportExportModal = () => {
    setShowImportExportModal(true);
    setImportExportMode('import');
  };
  
  // 关闭导入导出模态框
  const closeImportExportModal = () => {
    setShowImportExportModal(false);
    // 重置状态
    setImportStatus(null);
    setExportStatus(null);
    setImportProgress(0);
    setExportProgress(0);
    setImportErrors([]);
    setSelectedExportKnowledgePoints([]);
  };
  
  // 切换知识点导出选择状态
  const toggleExportKnowledgePoint = (pointId) => {
    setSelectedExportKnowledgePoints(prev => {
      if (prev.includes(pointId)) {
        return prev.filter(id => id !== pointId);
      } else {
        return [...prev, pointId];
      }
    });
  };
  
  // 检查知识点是否被选择导出
  const isExportKnowledgePointSelected = (pointId) => {
    return selectedExportKnowledgePoints.includes(pointId);
  };
  
  // 处理文件上传
  const handleFileUpload = (file) => {
    // 这里将实现文件上传和处理逻辑
    Alert.alert('文件上传', '文件上传功能开发中');
  };
  
  // 检查文件格式兼容性
  const checkFileFormatCompatibility = (fileName) => {
    const supportedFormats = ['.pdf', '.docx', '.md', '.csv', '.xlsx'];
    const fileExtension = fileName.toLowerCase().substring(fileName.lastIndexOf('.'));
    return supportedFormats.includes(fileExtension);
  };
  
  // 验证导入数据完整性
  const validateImportData = (data) => {
    const errors = [];
    if (!data || data.length === 0) {
      errors.push('导入数据为空');
    }
    // 这里可以添加更多数据完整性校验逻辑
    return {
      isValid: errors.length === 0,
      errors
    };
  };
  
  // 打开文件选择器
  const openFileSelector = () => {
    console.log('=== Opening real file selector ===');
    
    // 首先测试基本的document操作
    console.log('Testing basic document operations...');
    console.log('document exists:', typeof document !== 'undefined');
    console.log('document.body exists:', typeof document.body !== 'undefined');
    console.log('document.createElement exists:', typeof document.createElement === 'function');
    console.log('document.body.appendChild exists:', typeof document.body.appendChild === 'function');
    
    try {
      // 简化的文件输入元素创建
      console.log('Creating minimal file input element...');
      const fileInput = document.createElement('input');
      console.log('File input created:', fileInput);
      
      // 设置基本属性
      fileInput.type = 'file';
      console.log('File input type set to:', fileInput.type);
      
      // 不要设置样式，让浏览器使用默认样式
      // 这样可以确保元素是可见的，便于调试
      console.log('File input created without hidden styles for debugging');
      
      // 添加到文档的可见位置
      console.log('Adding file input to document body...');
      document.body.appendChild(fileInput);
      console.log('File input added to document at:', fileInput.offsetLeft, fileInput.offsetTop);
      
      // 处理文件选择
      console.log('Setting up onchange event handler...');
      fileInput.onchange = function(event) {
        console.log('=== File input onchange event triggered ===');
        console.log('Event object:', event);
        console.log('Event target:', event.target);
        
        try {
          const files = event.target.files;
          console.log('Files property:', files);
          console.log('Number of files:', files ? files.length : 0);
          
          if (files && files.length > 0) {
            console.log('=== Processing selected files ===');
            console.log('Files array:', Array.from(files));
            processFiles(Array.from(files));
          } else {
            console.log('No files selected');
            Alert.alert('提示', '请选择至少一个文件');
          }
        } catch (processError) {
          console.error('Error processing files:', processError);
          Alert.alert('错误', '处理文件时发生错误');
        } finally {
          // 清理
          if (fileInput && fileInput.parentNode) {
            fileInput.parentNode.removeChild(fileInput);
            console.log('File input removed from document');
          }
        }
      };
      
      // 直接触发点击，不使用setTimeout
      console.log('Directly triggering click on file input...');
      try {
        console.log('Attempting to call fileInput.click()...');
        fileInput.click();
        console.log('fileInput.click() called successfully');
        console.log('File selector dialog should now be visible');
      } catch (clickError) {
        console.error('Error calling fileInput.click():', clickError);
        console.error('Click error stack:', clickError.stack);
        
        // 清理
        if (fileInput && fileInput.parentNode) {
          fileInput.parentNode.removeChild(fileInput);
        }
        
        // 显示错误信息
        Alert.alert('错误', '无法打开文件选择器。错误: ' + (clickError.message || 'Unknown error'));
      }
      
    } catch (error) {
      console.error('Error in openFileSelector:', error);
      console.error('Error stack:', error.stack);
      Alert.alert('错误', '无法打开文件选择器，请确保您在电脑端使用此功能。错误: ' + (error.message || 'Unknown error'));
    }
  };
  
  // 打开文件夹选择器
  const openFolderSelector = () => {
    console.log('=== Opening real folder selector ===');
    try {
      // 创建真实的文件夹输入元素
      const folderInput = document.createElement('input');
      folderInput.type = 'file';
      folderInput.webkitdirectory = 'true';
      folderInput.directory = 'true';
      folderInput.style.position = 'fixed';
      folderInput.style.top = '-100px';
      folderInput.style.left = '-100px';
      folderInput.style.opacity = '0';
      folderInput.style.pointerEvents = 'auto';
      
      console.log('Folder input created:', folderInput);
      console.log('Folder input configuration:', {
        type: folderInput.type,
        webkitdirectory: folderInput.webkitdirectory,
        directory: folderInput.directory
      });
      
      // 添加到文档
      document.body.appendChild(folderInput);
      console.log('Folder input added to document');
      
      // 处理文件夹选择
      folderInput.onchange = function(event) {
        console.log('=== Folder input onchange event ===');
        console.log('Event:', event);
        const files = event.target.files;
        console.log('Selected folder files:', files);
        console.log('Folder file count:', files ? files.length : 0);
        
        if (files && files.length > 0) {
          console.log('=== Processing folder files ===');
          console.log('Folder files array:', Array.from(files));
          processFiles(Array.from(files));
        } else {
          console.log('No folder selected');
          Alert.alert('提示', '请选择至少一个文件夹');
        }
        
        // 清理
        document.body.removeChild(folderInput);
        console.log('Folder input removed');
      };
      
      // 触发点击
      console.log('Triggering click on folder input...');
      setTimeout(() => {
        try {
          folderInput.click();
          console.log('Folder input click triggered successfully');
          console.log('Folder selector dialog should be open');
          console.log('This should allow selecting entire folders');
        } catch (clickError) {
          console.error('Error triggering folder input click:', clickError);
          Alert.alert('错误', '无法打开文件夹选择器，请确保您在电脑端使用此功能');
          document.body.removeChild(folderInput);
        }
      }, 100);
      
    } catch (error) {
      console.error('Error in openFolderSelector:', error);
      Alert.alert('错误', '无法打开文件夹选择器，请确保您在电脑端使用此功能');
    }
  };
  
  // 处理文件
  const processFiles = (files) => {
    // 检查文件格式兼容性
    const incompatibleFiles = files.filter(file => !checkFileFormatCompatibility(file.name));
    if (incompatibleFiles.length > 0) {
      setImportStatus('error');
      setImportErrors([`以下文件格式不支持: ${incompatibleFiles.map(f => f.name).join(', ')}`]);
      setTimeout(() => {
        closeImportExportModal();
      }, 2000);
      return;
    }
    
    // 开始导入过程
    setImportStatus('validating');
    setImportProgress(30);
    setTimeout(() => {
      setImportStatus('processing');
      setImportProgress(70);
      setTimeout(() => {
        setImportStatus('completed');
        setImportProgress(100);
        setTimeout(() => {
          // 自动创建新知识点
          const newKnowledgePoint = {
            id: Date.now(),
            name: '导入的知识点',
            description: '从文件导入创建的知识点',
            fileCount: files.length,
            icon: files.length > 1 ? 'folder' : 'file-document',
            department: department,
            createdAt: today,
            updatedAt: today,
            files: files.map((file, index) => ({
              id: Date.now() + index,
              name: file.name,
              type: file.type.split('/')[1] || 'file',
              size: formatFileSize(file.size),
              date: today
            }))
          };
          setKnowledgePoints(prevPoints => [...prevPoints, newKnowledgePoint]);
          Alert.alert('导入成功', `已成功导入 ${files.length} 个文件并创建了新知识点`);
          closeImportExportModal();
        }, 1000);
      }, 2000);
    }, 1500);
  };
  
  // 格式化文件大小
  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + 'B';
    else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + 'KB';
    else return (bytes / 1048576).toFixed(1) + 'MB';
  };
  
  // 处理批量导出
  const handleExport = () => {
    // 这里将实现批量导出逻辑
    Alert.alert('批量导出', '批量导出功能开发中');
  };
  
  // 生成当前日期
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  
  // 获取知识点状态
  const getPointStatus = (point) => {
    if (point.createdAt === today) {
      return 'new';
    } else if (point.updatedAt === today && point.createdAt !== today) {
      return 'updated';
    }
    return null;
  };
  
  // 模拟知识点数据
  const [knowledgePoints, setKnowledgePoints] = useState([
    { id: 1, name: '安全操作规程', description: '包含所有安全操作的详细规定', fileCount: 5, icon: 'shield-check', department: department, category: '安全', createdAt: yesterday, updatedAt: yesterday, files: [
      { id: 1, name: '安全操作规程.pdf', type: 'pdf', size: '2.5MB', date: '2024-01-15' },
      { id: 2, name: '紧急情况下的安全措施.docx', type: 'document', size: '1.8MB', date: '2024-01-10' },
      { id: 3, name: '安全检查清单.md', type: 'markdown', size: '0.5MB', date: '2024-01-08' },
      { id: 4, name: '安全培训资料.pdf', type: 'pdf', size: '3.2MB', date: '2024-01-07' },
      { id: 5, name: '安全事故案例分析.docx', type: 'document', size: '2.1MB', date: '2024-01-05' }
    ]},
    { id: 2, name: '设备维护', description: '设备日常维护和故障处理', fileCount: 8, icon: 'wrench', department: department, category: '设备', createdAt: today, updatedAt: today, files: [
      { id: 1, name: '设备维护手册.pdf', type: 'pdf', size: '4.2MB', date: '2024-01-12' },
      { id: 2, name: '常见故障处理方法.docx', type: 'document', size: '2.8MB', date: '2024-01-10' },
      { id: 3, name: '定期维护计划.md', type: 'markdown', size: '0.8MB', date: '2024-01-08' }
    ]},
    { id: 3, name: '工艺流程', description: '详细的生产工艺流程说明', fileCount: 3, icon: 'flow-chart', department: department, category: '工艺', createdAt: yesterday, updatedAt: today, files: [
      { id: 1, name: '工艺流程说明.pdf', type: 'pdf', size: '3.5MB', date: '2024-01-15' },
      { id: 2, name: '工艺流程图表.docx', type: 'document', size: '2.2MB', date: '2024-01-12' },
      { id: 3, name: '流程优化建议.md', type: 'markdown', size: '0.9MB', date: '2024-01-10' }
    ]},
    { id: 4, name: '质量标准', description: '产品质量检验标准和方法', fileCount: 6, icon: 'check-circle', department: department, category: '质量', createdAt: yesterday, updatedAt: yesterday, files: [] },
    { id: 5, name: '应急处理', description: '突发事件的应急处理方案', fileCount: 4, icon: 'alert-circle', department: department, category: '应急', createdAt: today, updatedAt: today, files: [] },
    { id: 6, name: '技术参数', description: '各类设备和工艺的技术参数', fileCount: 7, icon: 'cog', department: department, category: '设备', createdAt: yesterday, updatedAt: yesterday, files: [] },
  ]);

  // 检查用户权限
  const isUserSection = userSection === department;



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

  // 启动动画
  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(headerOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(headerTranslateY, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(actionsOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(actionsTranslateY, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(filesOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(filesTranslateY, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(activityOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(activityTranslateY, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [department]);

  const professionColor = getColorForProfession(profession?.name);

  // 过滤知识点
  const filteredKnowledgePoints = knowledgePoints.filter(point => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return point.name.toLowerCase().includes(query);
  }).sort((a, b) => {
    if (sortBy === 'name') {
      return a.name.localeCompare(b.name);
    } else if (sortBy === 'files') {
      return b.fileCount - a.fileCount;
    }
    return 0;
  });

  return (
    <View style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={styles.topNavBar}>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={onBack}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.topNavTitle}>{department} 资料室</Text>
        <View style={styles.topNavRight}>
          <MaterialCommunityIcons name="bell-outline" size={24} color="#6B7280" />
        </View>
      </View>
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>


        {/* 权限标识 */}
        <Animated.View 
          style={[
            styles.permissionSection, 
            {
              opacity: headerOpacity,
              transform: [{ translateY: headerTranslateY }]
            }
          ]}
        >
          <View style={[styles.permissionBadge, { backgroundColor: professionColor + '10' }]}>
            <Text style={[styles.permissionText, { color: professionColor }]}>
              {isUserSection ? '本科室成员' : '其他科室成员'}
            </Text>
          </View>
        </Animated.View>
        

        

        
        {/* 知识点操作按钮 */}
        <Animated.View 
          style={[
            styles.actionButtons, 
            {
              opacity: actionsOpacity,
              transform: [{ translateY: actionsTranslateY }]
            }
          ]}
        >
          {isUserSection && (
            <>
              <TouchableOpacity 
                style={[styles.actionButton, { backgroundColor: professionColor }]}
                onPress={() => {
                  // 直接创建空白知识点
                  const newKnowledgePoint = {
                    id: Date.now(),
                    name: '新知识点',
                    description: '请编辑知识点描述',
                    fileCount: 0,
                    icon: 'star',
                    department: department,
                    createdAt: today,
                    updatedAt: today,
                    files: []
                  };
                  setKnowledgePoints(prevPoints => [...prevPoints, newKnowledgePoint]);
                  Alert.alert(
                    '添加成功', 
                    '知识点已添加，请点击知识点进入详情页上传文件',
                    [
                      {
                        text: '确定',
                        onPress: () => {
                          // 自动进入知识点详情页
                          if (onKnowledgePointPress) {
                            onKnowledgePointPress(newKnowledgePoint);
                          }
                        }
                      }
                    ]
                  );
                }} 
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
                <Text style={styles.actionButtonText}>添加</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.actionButton, styles.secondaryActionButton]}
                activeOpacity={0.7}
                onPress={toggleBatchMode}
              >
                <MaterialCommunityIcons 
                  name={isBatchMode ? "close" : "checkbox-multiple-marked"} 
                  size={20} 
                  color={professionColor} 
                />
                <Text style={[styles.actionButtonText, { color: professionColor }]}>
                  {isBatchMode ? '取消' : '批量'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.actionButton, styles.secondaryActionButton]}
                activeOpacity={0.7}
                onPress={() => {
                  console.log('=== Import button pressed ===');
                  
                  // 检查是否在Web环境中
                  const isWeb = typeof document !== 'undefined';
                  
                  if (!isWeb) {
                    // 在移动设备上显示友好的提示
                    Alert.alert('提示', '此功能仅在电脑端可用，请使用电脑端导入文件夹');
                    return;
                  }
                  
                  // 直接打开文件夹选择对话框
                  console.log('Opening folder selector for import...');
                  
                  try {
                    // 创建文件夹输入元素
                    const folderInput = document.createElement('input');
                    folderInput.type = 'file';
                    folderInput.webkitdirectory = 'true';
                    folderInput.directory = 'true';
                    folderInput.style.position = 'fixed';
                    folderInput.style.top = '-100px';
                    folderInput.style.left = '-100px';
                    folderInput.style.opacity = '0';
                    
                    console.log('Folder input created:', folderInput);
                    
                    // 添加到文档
                    document.body.appendChild(folderInput);
                    console.log('Folder input added to document');
                    
                    // 处理文件夹选择
                    folderInput.onchange = function(event) {
                      console.log('=== Folder input onchange event ===');
                      const files = event.target.files;
                      console.log('Selected folder files:', files);
                      console.log('Number of files:', files ? files.length : 0);
                      
                      if (files && files.length > 0) {
                        console.log('=== Processing folder files ===');
                        
                        // 从文件路径中提取文件夹名称
                        let folderName = '导入的知识点';
                        if (files.length > 0) {
                          const firstFile = files[0];
                          if (firstFile.webkitRelativePath) {
                            // 从webkitRelativePath中提取文件夹名称
                            const pathParts = firstFile.webkitRelativePath.split('/');
                            if (pathParts.length > 0) {
                              folderName = pathParts[0];
                            }
                          }
                        }
                        
                        console.log('Extracted folder name:', folderName);
                        
                        // 开始导入过程
                        setImportStatus('validating');
                        setImportProgress(30);
                        setTimeout(() => {
                          setImportStatus('processing');
                          setImportProgress(70);
                          setTimeout(() => {
                            setImportStatus('completed');
                            setImportProgress(100);
                            setTimeout(() => {
                              // 自动创建新知识点
                              const newKnowledgePoint = {
                                id: Date.now(),
                                name: folderName,
                                description: `从文件夹 ${folderName} 导入创建的知识点`,
                                fileCount: files.length,
                                icon: 'folder',
                                department: department,
                                createdAt: today,
                                updatedAt: today,
                                files: Array.from(files).map((file, index) => ({
                                  id: Date.now() + index,
                                  name: file.name,
                                  type: file.type.split('/')[1] || 'file',
                                  size: formatFileSize(file.size),
                                  date: today
                                }))
                              };
                              
                              setKnowledgePoints(prevPoints => [...prevPoints, newKnowledgePoint]);
                              Alert.alert('导入成功', `已成功导入 ${files.length} 个文件并创建了知识点 "${folderName}"`);
                              
                              // 清理
                              document.body.removeChild(folderInput);
                            }, 1000);
                          }, 2000);
                        }, 1500);
                      } else {
                        console.log('No folder selected');
                        Alert.alert('提示', '请选择至少一个文件夹');
                        // 清理
                        document.body.removeChild(folderInput);
                      }
                    };
                    
                    // 触发点击
                    console.log('Triggering click on folder input...');
                    setTimeout(() => {
                      try {
                        folderInput.click();
                        console.log('Folder input click triggered successfully');
                      } catch (clickError) {
                        console.error('Error triggering folder input click:', clickError);
                        Alert.alert('提示', '请确保您在电脑端使用此功能');
                        document.body.removeChild(folderInput);
                      }
                    }, 100);
                    
                  } catch (error) {
                    console.error('Error in import button:', error);
                    Alert.alert('提示', '请确保您在电脑端使用此功能');
                  }
                }}
              >
                <MaterialCommunityIcons name="folder-upload" size={20} color={professionColor} />
                <Text style={[styles.actionButtonText, { color: professionColor }]}>导入</Text>
              </TouchableOpacity>
            </>
          )}
          <TouchableOpacity 
            style={[styles.actionButton, styles.secondaryActionButton]}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="lightbulb-on" size={20} color={professionColor} />
            <Text style={[styles.actionButtonText, { color: professionColor }]}>搜索</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* 最近访问 */}
        {recentlyViewed.length > 0 && (
          <Animated.View 
            style={[
              styles.recentSection, 
              {
                opacity: filesOpacity,
                transform: [{ translateY: filesTranslateY }]
              }
            ]}
          >
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>最近访问</Text>
              <TouchableOpacity
                onPress={() => setRecentlyViewed([])}
              >
                <Text style={[styles.viewAllText, { color: professionColor }]}>清空</Text>
              </TouchableOpacity>
            </View>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recentList}
            >
              {recentlyViewed.map((point, index) => (
                <TouchableOpacity
                  key={point.id}
                  style={styles.recentCard}
                  onPress={() => {
                    addToRecentlyViewed(point);
                    if (onKnowledgePointPress) {
                      onKnowledgePointPress(point);
                    }
                  }}
                >
                  <View style={[styles.recentCardContent, { borderLeftColor: professionColor }]}>
                    <Text style={styles.recentCardTitle}>{point.name}</Text>
                    <Text style={styles.recentCardMeta}>{point.fileCount} 个文件</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Animated.View>
        )}

        {/* 知识点列表 */}
        <Animated.View 
          style={[
            styles.filesSection, 
            {
              opacity: filesOpacity,
              transform: [{ translateY: filesTranslateY }]
            }
          ]}
        >
          <View style={styles.sectionHeader}>
            {isBatchMode ? (
              <>
                <TouchableOpacity
                  style={styles.selectAllButton}
                  onPress={toggleSelectAll}
                >
                  <MaterialCommunityIcons 
                    name={selectedPoints.length === filteredKnowledgePoints.length ? "checkbox-marked" : "checkbox-blank-outline"} 
                    size={20} 
                    color={professionColor} 
                  />
                  <Text style={styles.selectAllText}>
                    {selectedPoints.length === filteredKnowledgePoints.length ? '取消全选' : '全选'}
                  </Text>
                </TouchableOpacity>
                <View style={styles.sectionHeaderRight}>
                  <Text style={styles.selectedCountText}>
                    已选择 {selectedPoints.length} 个
                  </Text>
                  <TouchableOpacity
                    style={[
                    styles.batchDeleteButton, 
                    {
                      backgroundColor: '#EF4444',
                      shadowColor: '#EF4444',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.3,
                      shadowRadius: 4,
                      elevation: 4,
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                    }
                  ]}
                    onPress={batchDelete}
                  >
                    <MaterialCommunityIcons name="delete" size={16} color="#FFFFFF" />
                    <Text style={[styles.batchDeleteText, { color: '#FFFFFF' }]}>删除</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.sectionTitle}>知识点</Text>
                <View style={styles.sectionHeaderRight}>
                  <TouchableOpacity
                    style={styles.sortButton}
                    onPress={() => {
                      Alert.alert(
                        '排序方式',
                        '选择知识点排序方式',
                        [
                          {
                            text: '按名称排序',
                            onPress: () => setSortBy('name')
                          },
                          {
                            text: '按文件数量排序',
                            onPress: () => setSortBy('files')
                          },
                          {
                            text: '取消',
                            style: 'cancel'
                          }
                        ]
                      );
                    }}
                  >
                    <MaterialCommunityIcons name="sort" size={20} color="#6B7280" />
                    <Text style={styles.sortButtonText}>排序</Text>
                  </TouchableOpacity>
                  <Text style={styles.sectionSubtitle}>
                    {filteredKnowledgePoints.length} 个知识点
                  </Text>
                </View>
              </>
            )}
          </View>
          <ScrollView 
            showsVerticalScrollIndicator={false} 
            style={styles.knowledgeGrid}
            contentContainerStyle={styles.knowledgeGridContent}
          >
            {filteredKnowledgePoints.length > 0 ? (
              filteredKnowledgePoints.map((point, index) => (
                <TouchableOpacity 
                  key={point.id} 
                  style={[
                    styles.knowledgeCard,
                    {
                      borderLeftWidth: 4, 
                      borderLeftColor: professionColor,
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.12,
                      shadowRadius: 8,
                      elevation: 4,
                      opacity: isPointSelected(point.id) ? 0.9 : 1,
                      backgroundColor: isPointSelected(point.id) ? '#EFF6FF' : '#F9FAFB',
                      borderWidth: isPointSelected(point.id) ? 2 : 1,
                      borderColor: isPointSelected(point.id) ? professionColor : '#E5E7EB',
                    }
                  ]}
                  activeOpacity={0.9}
                  onPressIn={() => {
                    // 这里可以添加简单的样式变化作为触摸反馈
                  }}
                  onPressOut={() => {
                    // 恢复原始样式
                  }}
                  onPress={() => {
                    if (isBatchMode) {
                      togglePointSelection(point.id);
                    } else {
                      // 添加到最近访问
                      addToRecentlyViewed(point);
                      // 调用父组件传递的知识点点击处理函数
                      if (onKnowledgePointPress) {
                        onKnowledgePointPress(point);
                      }
                    }
                  }}
                >
                  <View style={styles.knowledgeCardContent}>
                    {isBatchMode && (
                      <TouchableOpacity 
                        style={styles.checkbox}
                        onPress={() => togglePointSelection(point.id)}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons 
                          name={isPointSelected(point.id) ? "checkbox-marked" : "checkbox-blank-outline"} 
                          size={20} 
                          color={isPointSelected(point.id) ? professionColor : "#6B7280"} 
                        />
                      </TouchableOpacity>
                    )}
                    <View style={[styles.knowledgeInfo, { paddingLeft: isBatchMode ? 12 : 0 }]}>
                      <View style={styles.knowledgeHeader}>
                        <Text style={[
                          styles.knowledgeName,
                          { fontWeight: '700', letterSpacing: -0.2 }
                        ]}>
                          {point.name}
                        </Text>
                        {!isBatchMode && (
                          <>
                            {getPointStatus(point) === 'new' && (
                              <View style={[styles.statusBadge, { backgroundColor: '#10B981' }]}>
                                <Text style={styles.statusBadgeText}>新添加</Text>
                              </View>
                            )}
                            {getPointStatus(point) === 'updated' && (
                              <View style={[styles.statusBadge, { backgroundColor: '#3B82F6' }]}>
                                <Text style={styles.statusBadgeText}>最近更新</Text>
                              </View>
                            )}
                          </>
                        )}
                      </View>

                    </View>
                  </View>
                  <View style={styles.knowledgeCardRight}>
                    {/* 收藏按钮 */}
                    <TouchableOpacity 
                      style={styles.favoriteButton}
                      onPress={() => toggleFavorite(point.id)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons 
                        name={isFavorite(point.id) ? "star" : "star-outline"} 
                        size={20} 
                        color={isFavorite(point.id) ? "#F59E0B" : "#6B7280"} 
                      />
                    </TouchableOpacity>
                    {isUserSection && (
                      <TouchableOpacity 
                        style={styles.manageButton}
                        onPress={() => Alert.alert(
                          '管理知识点',
                          `选择对 ${point.name} 的操作`,
                          [
                            { text: '重命名', onPress: () => {
                              // 实现交互式重命名功能
                              Alert.prompt(
                                '重命名知识点',
                                `请输入 ${point.name} 的新名称`,
                                [
                                  { text: '取消', style: 'cancel' },
                                  {
                                    text: '确定',
                                    onPress: (newName) => {
                                      if (newName && newName.trim()) {
                                        setKnowledgePoints(prevPoints => prevPoints.map(p => 
                                          p.id === point.id ? { ...p, name: newName.trim() } : p
                                        ));
                                        Alert.alert('重命名成功', `知识点已重命名为 ${newName.trim()}`);
                                      } else {
                                        Alert.alert('错误', '知识点名称不能为空');
                                      }
                                    }
                                  }
                                ],
                                'plain-text',
                                point.name
                              );
                            }},
                            { text: '导入文件', onPress: () => {
                              // 知识点内导入功能
                              Alert.alert(
                                '导入文件',
                                `选择要导入到 ${point.name} 的文件或文件夹`,
                                [
                                  { text: '取消', style: 'cancel' },
                                  {
                                    text: '选择单个文件',
                                    onPress: () => {
                                      // 模拟选择单个文件
                                      Alert.alert('选择文件', '请选择要导入的文件');
                                      // 模拟导入过程
                                      setTimeout(() => {
                                        const newFile = {
                                          id: Date.now(),
                                          name: '导入的文件.pdf',
                                          type: 'pdf',
                                          size: '3.2MB',
                                          date: new Date().toISOString().split('T')[0]
                                        };
                                        setKnowledgePoints(prevPoints => prevPoints.map(p => 
                                          p.id === point.id 
                                            ? { 
                                                ...p, 
                                                files: [...p.files, newFile],
                                                fileCount: p.fileCount + 1
                                              } 
                                            : p
                                        ));
                                        Alert.alert('导入成功', '文件已成功导入到知识点');
                                      }, 1000);
                                    }
                                  },
                                  {
                                    text: '选择文件夹',
                                    onPress: () => {
                                      // 模拟选择文件夹
                                      Alert.alert('选择文件夹', '请选择要导入的文件夹');
                                      // 模拟导入过程
                                      setTimeout(() => {
                                        const newFiles = [
                                          {
                                            id: Date.now(),
                                            name: '文件夹文件1.pdf',
                                            type: 'pdf',
                                            size: '2.1MB',
                                            date: new Date().toISOString().split('T')[0]
                                          },
                                          {
                                            id: Date.now() + 1,
                                            name: '文件夹文件2.docx',
                                            type: 'document',
                                            size: '1.8MB',
                                            date: new Date().toISOString().split('T')[0]
                                          }
                                        ];
                                        setKnowledgePoints(prevPoints => prevPoints.map(p => 
                                          p.id === point.id 
                                            ? { 
                                                ...p, 
                                                files: [...p.files, ...newFiles],
                                                fileCount: p.fileCount + newFiles.length
                                              } 
                                            : p
                                        ));
                                        Alert.alert('导入成功', `文件夹中的 ${newFiles.length} 个文件已成功导入到知识点`);
                                      }, 1500);
                                    }
                                  }
                                ]
                              );
                            }},
                            { text: '上传文件', onPress: () => {
                              // 实现文件上传功能
                              Alert.alert(
                                '上传文件',
                                `选择要上传到 ${point.name} 的文件`,
                                [
                                  { text: '取消', style: 'cancel' },
                                  {
                                    text: '选择PDF文件',
                                    onPress: () => {
                                      // 模拟上传PDF文件
                                      const newFile = {
                                        id: Date.now(),
                                        name: '新上传的文件.pdf',
                                        type: 'pdf',
                                        size: '2.5MB',
                                        date: new Date().toISOString().split('T')[0]
                                      };
                                      setKnowledgePoints(prevPoints => prevPoints.map(p => 
                                        p.id === point.id 
                                          ? { 
                                              ...p, 
                                              files: [...p.files, newFile],
                                              fileCount: p.fileCount + 1
                                            } 
                                          : p
                                      ));
                                      Alert.alert('上传成功', 'PDF文件已成功上传');
                                    }
                                  },
                                  {
                                    text: '选择Word文件',
                                    onPress: () => {
                                      // 模拟上传Word文件
                                      const newFile = {
                                        id: Date.now(),
                                        name: '新上传的文件.docx',
                                        type: 'document',
                                        size: '1.8MB',
                                        date: new Date().toISOString().split('T')[0]
                                      };
                                      setKnowledgePoints(prevPoints => prevPoints.map(p => 
                                        p.id === point.id 
                                          ? { 
                                              ...p, 
                                              files: [...p.files, newFile],
                                              fileCount: p.fileCount + 1
                                            } 
                                          : p
                                      ));
                                      Alert.alert('上传成功', 'Word文件已成功上传');
                                    }
                                  },
                                  {
                                    text: '选择Markdown文件',
                                    onPress: () => {
                                      // 模拟上传Markdown文件
                                      const newFile = {
                                        id: Date.now(),
                                        name: '新上传的文件.md',
                                        type: 'markdown',
                                        size: '0.5MB',
                                        date: new Date().toISOString().split('T')[0]
                                      };
                                      setKnowledgePoints(prevPoints => prevPoints.map(p => 
                                        p.id === point.id 
                                          ? { 
                                              ...p, 
                                              files: [...p.files, newFile],
                                              fileCount: p.fileCount + 1
                                            } 
                                          : p
                                      ));
                                      Alert.alert('上传成功', 'Markdown文件已成功上传');
                                    }
                                  }
                                ]
                              );
                            }},
                            { text: '删除', style: 'destructive', onPress: () => {
                              Alert.alert(
                                '删除知识点',
                                `确定要删除 ${point.name} 吗？`,
                                [
                                  { text: '取消', style: 'cancel' },
                                  {
                                    text: '确定',
                                    style: 'destructive',
                                    onPress: () => {
                                      setKnowledgePoints(prevPoints => prevPoints.filter(p => p.id !== point.id));
                                      Alert.alert('删除成功', `知识点 ${point.name} 已删除`);
                                    }
                                  }
                                ]
                              );
                            }},
                            { text: '取消', style: 'cancel' }
                          ]
                        )} 
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons name="dots-vertical" size={20} color="#6B7280" />
                      </TouchableOpacity>
                    )}
                    <MaterialCommunityIcons name="chevron-right" size={20} color="#9CA3AF" />
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyContainer}>
                <View style={[
                  styles.emptyIconContainer,
                  { 
                    backgroundColor: professionColor + '20', 
                    borderRadius: 32,
                    padding: 24,
                  }
                ]}>
                  <MaterialCommunityIcons 
                    name="book-open-variant" 
                    size={80} 
                    color={professionColor + '80'} 
                  />
                </View>
                <Text style={[
                  styles.emptyText,
                  { fontWeight: '700', fontSize: 20, color: '#1F2937' }
                ]}>
                  {searchQuery ? '未找到匹配的知识点' : '暂无知识点'}
                </Text>
                <Text style={[
                  styles.emptySubtext,
                  { color: '#6B7280', textAlign: 'center', lineHeight: 20 }
                ]}>
                  {searchQuery 
                    ? '尝试使用不同的关键词搜索，或者创建新的知识点' 
                    : '开始创建第一个知识点，整理你的专业资料'}
                </Text>
                {isUserSection && (
                  <TouchableOpacity
                    style={[styles.emptyButton, { backgroundColor: professionColor }]}
                    onPress={() => {
                      // 模拟添加知识点
                      const newKnowledgePoint = {
                        id: Date.now(),
                        name: '新知识点',
                        description: '请编辑知识点描述',
                        fileCount: 0,
                        icon: 'star',
                        department: department,
                        createdAt: today,
                        updatedAt: today,
                        files: []
                      };
                      setKnowledgePoints(prevPoints => [...prevPoints, newKnowledgePoint]);
                      Alert.alert('添加成功', '知识点已添加，请编辑详细信息');
                    }}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" />
                    <Text style={styles.emptyButtonText}>立即创建</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </ScrollView>
        </Animated.View>

        {/* 最近活动 */}
        <Animated.View 
          style={[
            styles.activitySection, 
            {
              opacity: activityOpacity,
              transform: [{ translateY: activityTranslateY }]
            }
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>最近活动</Text>
            <TouchableOpacity style={styles.viewAllButton} activeOpacity={0.7}>
              <Text style={[styles.viewAllText, { color: professionColor }]}>查看全部</Text>
              <MaterialCommunityIcons name="chevron-right" size={16} color={professionColor} />
            </TouchableOpacity>
          </View>
          <View style={styles.activityList}>
            <View style={styles.activityItem}>
              <View style={[styles.activityIcon, { backgroundColor: `${professionColor}20` }]}>
                <MaterialCommunityIcons name="upload" size={20} color={professionColor} />
              </View>
              <View style={styles.activityContent}>
                <View style={styles.activityHeader}>
                  <Text style={styles.activityText}>上传了文件</Text>
                  <Text style={styles.activityTime}>今天 10:30</Text>
                </View>
                <Text style={styles.activityFile}>{department}年度计划.docx</Text>
              </View>
            </View>
            <View style={styles.activityItem}>
              <View style={[styles.activityIcon, { backgroundColor: `${professionColor}20` }]}>
                <MaterialCommunityIcons name="file-edit" size={20} color={professionColor} />
              </View>
              <View style={styles.activityContent}>
                <View style={styles.activityHeader}>
                  <Text style={styles.activityText}>编辑了文件</Text>
                  <Text style={styles.activityTime}>昨天 16:45</Text>
                </View>
                <Text style={styles.activityFile}>{department}工艺手册.pdf</Text>
              </View>
            </View>
          </View>
        </Animated.View>
        
        {/* 导入导出模态框 */}
        {showImportExportModal && (
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              {/* 模态框头部 */}
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {importExportMode === 'import' ? '批量导入' : '批量导出'}
                </Text>
                <TouchableOpacity 
                  style={styles.modalCloseButton}
                  onPress={closeImportExportModal}
                >
                  <MaterialCommunityIcons name="close" size={24} color="#6B7280" />
                </TouchableOpacity>
              </View>
              
              {/* 选项卡 */}
              <View style={styles.tabContainer}>
                <TouchableOpacity
                  style={[
                    styles.tab,
                    importExportMode === 'import' && styles.tabActive
                  ]}
                  onPress={() => setImportExportMode('import')}
                >
                  <Text style={[
                    styles.tabText,
                    importExportMode === 'import' && styles.tabTextActive
                  ]}>导入</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.tab,
                    importExportMode === 'export' && styles.tabActive
                  ]}
                  onPress={() => setImportExportMode('export')}
                >
                  <Text style={[
                    styles.tabText,
                    importExportMode === 'export' && styles.tabTextActive
                  ]}>导出</Text>
                </TouchableOpacity>
              </View>
              
              {/* 导入内容 */}
              {importExportMode === 'import' && (
                <View style={styles.modalContent}>
                  {/* 导入模式选择 */}
                  <View style={styles.optionGroup}>
                    <Text style={styles.optionLabel}>导入模式</Text>
                    <View style={styles.radioGroup}>
                      <TouchableOpacity
                        style={[
                          styles.radioOption,
                          importMode === 'incremental' && styles.radioOptionActive
                        ]}
                        onPress={() => setImportMode('incremental')}
                      >
                        <View style={[
                          styles.radioButton,
                          importMode === 'incremental' && styles.radioButtonActive
                        ]}>
                          {importMode === 'incremental' && (
                            <View style={styles.radioButtonInner} />
                          )}
                        </View>
                        <Text style={[
                          styles.radioLabel,
                          importMode === 'incremental' && styles.radioLabelActive
                        ]}>增量导入</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.radioOption,
                          importMode === 'full' && styles.radioOptionActive
                        ]}
                        onPress={() => setImportMode('full')}
                      >
                        <View style={[
                          styles.radioButton,
                          importMode === 'full' && styles.radioButtonActive
                        ]}>
                          {importMode === 'full' && (
                            <View style={styles.radioButtonInner} />
                          )}
                        </View>
                        <Text style={[
                          styles.radioLabel,
                          importMode === 'full' && styles.radioLabelActive
                        ]}>全量导入</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  
                  {/* 文件上传 */}
                  <View style={styles.optionGroup}>
                    <Text style={styles.optionLabel}>上传文件</Text>
                    <TouchableOpacity
                      style={styles.fileUploadButton}
                      onPress={() => {
                        console.log('=== Upload button pressed ===');
                        
                        // 完全跳过Alert，直接打开文件选择器
                        console.log('Skipping Alert, directly opening file selector...');
                        
                        // 直接调用openFileSelector函数
                        try {
                          console.log('Calling openFileSelector()...');
                          openFileSelector();
                          console.log('openFileSelector() called successfully');
                        } catch (error) {
                          console.error('Error calling openFileSelector:', error);
                          Alert.alert('错误', '无法打开文件选择器，请确保您在电脑端使用此功能');
                        }
                      }}
                    >
                      <MaterialCommunityIcons name="file-upload" size={24} color={professionColor} />
                      <Text style={[styles.fileUploadText, { color: professionColor }]}>
                        点击或拖拽文件到此处上传
                      </Text>
                      <Text style={styles.fileUploadHint}>
                        支持单个文件或整个文件夹
                      </Text>
                    </TouchableOpacity>
                  </View>
                  
                  {/* 导入状态 */}
                  {importStatus && (
                    <View style={styles.statusSection}>
                      <View style={styles.statusHeader}>
                        <Text style={styles.statusTitle}>
                          {importStatus === 'uploading' && '上传中...'}
                          {importStatus === 'validating' && '验证中...'}
                          {importStatus === 'processing' && '处理中...'}
                          {importStatus === 'completed' && '导入完成'}
                          {importStatus === 'error' && '导入失败'}
                        </Text>
                        <MaterialCommunityIcons 
                          name={
                            importStatus === 'uploading' ? 'cloud-upload' :
                            importStatus === 'validating' ? 'check-circle' :
                            importStatus === 'processing' ? 'cog' :
                            importStatus === 'completed' ? 'check-circle' :
                            'alert-circle'
                          } 
                          size={20} 
                          color={
                            importStatus === 'completed' ? '#10B981' :
                            importStatus === 'error' ? '#EF4444' :
                            professionColor
                          } 
                        />
                      </View>
                      {importProgress > 0 && (
                        <View style={styles.progressContainer}>
                          <View style={styles.progressBar}>
                            <View 
                              style={[
                                styles.progressFill,
                                {
                                  width: `${importProgress}%`, 
                                  backgroundColor: importStatus === 'error' ? '#EF4444' : professionColor,
                                  transition: 'width 0.3s ease'
                                }
                              ]}
                            />
                          </View>
                          <Text style={[
                            styles.progressText,
                            importStatus === 'error' && { color: '#EF4444' }
                          ]}>
                            {importProgress}%
                          </Text>
                        </View>
                      )}
                      {importErrors.length > 0 && (
                        <View style={styles.errorSection}>
                          <View style={styles.errorHeader}>
                            <MaterialCommunityIcons name="alert-circle" size={16} color="#EF4444" />
                            <Text style={styles.errorTitle}>导入错误</Text>
                          </View>
                          {importErrors.map((error, index) => (
                            <Text key={index} style={styles.errorText}>
                              • {error}
                            </Text>
                          ))}
                        </View>
                      )}
                      {importStatus === 'completed' && (
                        <View style={[styles.successSection, { borderLeftColor: '#10B981' }]}>
                          <View style={styles.successHeader}>
                            <MaterialCommunityIcons name="check-circle" size={16} color="#10B981" />
                            <Text style={[styles.successTitle, { color: '#10B981' }]}>导入成功</Text>
                          </View>
                          <Text style={styles.successText}>
                            文件已成功导入并创建了新的知识点
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                  
                  {/* 操作按钮 */}
                  <View style={styles.modalActions}>
                    <TouchableOpacity
                      style={[
                        styles.modalButton,
                        styles.modalButtonSecondary
                      ]}
                      onPress={closeImportExportModal}
                    >
                      <Text style={styles.modalButtonSecondaryText}>取消</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.modalButton,
                        styles.modalButtonPrimary,
                        { backgroundColor: professionColor }
                      ]}
                      onPress={() => {
                        // 开始导入
                        setImportStatus('uploading');
                        setImportProgress(0);
                        // 模拟导入过程
                        setTimeout(() => {
                          setImportStatus('validating');
                          setImportProgress(30);
                          setTimeout(() => {
                            setImportStatus('processing');
                            setImportProgress(70);
                            setTimeout(() => {
                              setImportStatus('completed');
                              setImportProgress(100);
                              setTimeout(() => {
                                Alert.alert('导入成功', '知识点数据已成功导入');
                                closeImportExportModal();
                              }, 1000);
                            }, 2000);
                          }, 1500);
                        }, 1000);
                      }}
                    >
                      <Text style={styles.modalButtonPrimaryText}>开始导入</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              
              {/* 导出内容 */}
              {importExportMode === 'export' && (
                <View style={styles.modalContent}>
                  {/* 导出格式选择 */}
                  <View style={styles.optionGroup}>
                    <Text style={styles.optionLabel}>导出格式</Text>
                    <View style={styles.radioGroup}>
                      <TouchableOpacity
                        style={[
                          styles.radioOption,
                          exportFormat === 'csv' && styles.radioOptionActive
                        ]}
                        onPress={() => setExportFormat('csv')}
                      >
                        <View style={[
                          styles.radioButton,
                          exportFormat === 'csv' && styles.radioButtonActive
                        ]}>
                          {exportFormat === 'csv' && (
                            <View style={styles.radioButtonInner} />
                          )}
                        </View>
                        <Text style={[
                          styles.radioLabel,
                          exportFormat === 'csv' && styles.radioLabelActive
                        ]}>CSV</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.radioOption,
                          exportFormat === 'excel' && styles.radioOptionActive
                        ]}
                        onPress={() => setExportFormat('excel')}
                      >
                        <View style={[
                          styles.radioButton,
                          exportFormat === 'excel' && styles.radioButtonActive
                        ]}>
                          {exportFormat === 'excel' && (
                            <View style={styles.radioButtonInner} />
                          )}
                        </View>
                        <Text style={[
                          styles.radioLabel,
                          exportFormat === 'excel' && styles.radioLabelActive
                        ]}>Excel</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  
                  {/* 知识点选择 */}
                  <View style={styles.optionGroup}>
                    <Text style={styles.optionLabel}>选择知识点</Text>
                    <ScrollView 
                      style={styles.knowledgeSelectionList}
                      showsVerticalScrollIndicator={false}
                    >
                      {knowledgePoints.map((point) => (
                        <TouchableOpacity
                          key={point.id}
                          style={styles.knowledgeSelectionItem}
                          onPress={() => toggleExportKnowledgePoint(point.id)}
                        >
                          <MaterialCommunityIcons 
                            name={isExportKnowledgePointSelected(point.id) ? "checkbox-marked" : "checkbox-blank-outline"} 
                            size={20} 
                            color={isExportKnowledgePointSelected(point.id) ? "#3B82F6" : "#6B7280"} 
                          />
                          <Text style={[
                            styles.knowledgeSelectionText,
                            isExportKnowledgePointSelected(point.id) && styles.knowledgeSelectionTextSelected
                          ]}>{point.name}</Text>
                          <Text style={styles.knowledgeSelectionMeta}>{point.fileCount} 个文件</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                  
                  {/* 导出选项 */}
                  <View style={styles.optionGroup}>
                    <Text style={styles.optionLabel}>导出选项</Text>
                    <TouchableOpacity
                      style={styles.exportOption}
                    >
                      <MaterialCommunityIcons name="checkbox-marked" size={20} color="#3B82F6" />
                      <Text style={styles.exportOptionText}>包含所有字段</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.exportOption}
                    >
                      <MaterialCommunityIcons name="checkbox-marked" size={20} color="#3B82F6" />
                      <Text style={styles.exportOptionText}>包含文件信息</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.exportOption}
                    >
                      <MaterialCommunityIcons name="checkbox-marked" size={20} color="#3B82F6" />
                      <Text style={styles.exportOptionText}>包含创建/更新时间</Text>
                    </TouchableOpacity>
                  </View>
                  
                  {/* 导出状态 */}
                  {exportStatus && (
                    <View style={styles.statusSection}>
                      <View style={styles.statusHeader}>
                        <Text style={styles.statusTitle}>
                          {exportStatus === 'processing' && '导出中...'}
                          {exportStatus === 'completed' && '导出完成'}
                          {exportStatus === 'error' && '导出失败'}
                        </Text>
                        <MaterialCommunityIcons 
                          name={
                            exportStatus === 'processing' ? 'cog' :
                            exportStatus === 'completed' ? 'check-circle' :
                            'alert-circle'
                          } 
                          size={20} 
                          color={
                            exportStatus === 'completed' ? '#10B981' :
                            exportStatus === 'error' ? '#EF4444' :
                            professionColor
                          } 
                        />
                      </View>
                      {exportProgress > 0 && (
                        <View style={styles.progressContainer}>
                          <View style={styles.progressBar}>
                            <View 
                              style={[
                                styles.progressFill,
                                {
                                  width: `${exportProgress}%`, 
                                  backgroundColor: exportStatus === 'error' ? '#EF4444' : professionColor,
                                  transition: 'width 0.3s ease'
                                }
                              ]}
                            />
                          </View>
                          <Text style={[
                            styles.progressText,
                            exportStatus === 'error' && { color: '#EF4444' }
                          ]}>
                            {exportProgress}%
                          </Text>
                        </View>
                      )}
                      {exportStatus === 'completed' && (
                        <View style={[styles.successSection, { borderLeftColor: '#10B981' }]}>
                          <View style={styles.successHeader}>
                            <MaterialCommunityIcons name="check-circle" size={16} color="#10B981" />
                            <Text style={[styles.successTitle, { color: '#10B981' }]}>导出成功</Text>
                          </View>
                          <Text style={styles.successText}>
                            已成功导出 {selectedExportKnowledgePoints.length} 个知识点的数据
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                  
                  {/* 操作按钮 */}
                  <View style={styles.modalActions}>
                    <TouchableOpacity
                      style={[
                        styles.modalButton,
                        styles.modalButtonSecondary
                      ]}
                      onPress={closeImportExportModal}
                    >
                      <Text style={styles.modalButtonSecondaryText}>取消</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.modalButton,
                        styles.modalButtonPrimary,
                        { backgroundColor: professionColor }
                      ]}
                      onPress={() => {
                        // 检查是否选择了知识点
                        if (selectedExportKnowledgePoints.length === 0) {
                          Alert.alert('提示', '请至少选择一个知识点进行导出');
                          return;
                        }
                        // 开始导出
                        setExportStatus('processing');
                        setExportProgress(0);
                        // 模拟导出过程
                        setTimeout(() => {
                          setExportProgress(50);
                          setTimeout(() => {
                            setExportProgress(100);
                            setExportStatus('completed');
                            setTimeout(() => {
                              Alert.alert('导出成功', `已成功导出 ${selectedExportKnowledgePoints.length} 个知识点的数据`);
                              closeImportExportModal();
                            }, 1000);
                          }, 1500);
                        }, 1000);
                      }}
                    >
                      <Text style={styles.modalButtonPrimaryText}>开始导出</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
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
  // 顶部导航栏
  topNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: Platform.OS === 'ios' ? 56 : 48,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    width: '100%',
    zIndex: 100,
  },
  backButton: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  topNavTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },
  topNavRight: {
    padding: 16,
    borderRadius: 12,
  },
  content: {
    flex: 1,
    padding: 16,
    paddingBottom: 100,
  },
  // 搜索栏
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 16,
    color: '#9CA3AF',
  },
  searchButton: {
    padding: 8,
    borderRadius: 8,
  },
  // 权限标识
  permissionSection: {
    marginBottom: 16,
  },
  permissionBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  permissionText: {
    fontSize: 12,
    fontWeight: '500',
  },


  // 最近访问
  recentSection: {
    marginBottom: 24,
  },
  recentList: {
    paddingVertical: 8,
    gap: 12,
  },
  recentCard: {
    width: 200,
    marginRight: 12,
  },
  recentCardContent: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  recentCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  recentCardMeta: {
    fontSize: 12,
    color: '#6B7280',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 16,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    minHeight: 56,
  },
  secondaryActionButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  filesSection: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  sortButtonText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  // 批量操作
  selectAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
  },
  selectAllText: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
  },
  selectedCountText: {
    fontSize: 14,
    color: '#6B7280',
    marginRight: 12,
  },
  batchDeleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  batchDeleteText: {
    fontSize: 14,
    fontWeight: '500',
  },
  checkbox: {
    padding: 4,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: -0.5,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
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
    marginRight: 4,
  },
  knowledgeGrid: {
    marginBottom: 24,
    height: 400,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  knowledgeGridContent: {
    padding: 20,
    paddingBottom: 24,
  },
  knowledgeCard: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  knowledgeCardContent: {
    flex: 1,
  },
  knowledgeInfo: {
    flex: 1,
  },
  knowledgeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.1,
    lineHeight: 24,
  },
  knowledgeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  knowledgeCardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  favoriteButton: {
    padding: 8,
    borderRadius: 8,
  },
  manageButton: {
    padding: 8,
    borderRadius: 8,
  },
  emptyIconContainer: {
    width: 128,
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyContainer: {
    padding: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  emptyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  activitySection: {
    marginBottom: 24,
  },
  activityList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  activityItem: {
    flexDirection: 'row',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  activityIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  activityContent: {
    flex: 1,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  activityText: {
    fontSize: 14,
    color: '#374151',
  },
  activityFile: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
    marginBottom: 4,
  },
  activityTime: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  
  // 导入导出模态框
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    width: '90%',
    maxWidth: 500,
    maxHeight: '80%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  modalCloseButton: {
    padding: 4,
  },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#3B82F6',
  },
  tabText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  modalContent: {
    padding: 20,
    maxHeight: 400,
  },
  optionGroup: {
    marginBottom: 24,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  radioGroup: {
    flexDirection: 'row',
    gap: 20,
  },
  radioOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radioOptionActive: {
    // 激活状态样式
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioButtonActive: {
    borderColor: '#3B82F6',
  },
  radioButtonInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#3B82F6',
  },
  radioLabel: {
    fontSize: 14,
    color: '#4B5563',
  },
  radioLabelActive: {
    color: '#3B82F6',
    fontWeight: '500',
  },
  fileUploadButton: {
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F9FAFB',
  },
  fileUploadText: {
    fontSize: 16,
    fontWeight: '500',
  },
  fileUploadHint: {
    fontSize: 14,
    color: '#6B7280',
  },
  statusSection: {
    marginBottom: 20,
    padding: 16,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  progressContainer: {
    gap: 8,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'right',
  },
  errorSection: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#DC2626',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
    marginBottom: 4,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  successSection: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    borderLeftWidth: 4,
  },
  successHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  successTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  successText: {
    fontSize: 13,
    color: '#166534',
    lineHeight: 18,
  },

  exportOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  exportOptionText: {
    fontSize: 14,
    color: '#4B5563',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 24,
  },
  modalButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 100,
    alignItems: 'center',
  },
  modalButtonPrimary: {
    backgroundColor: '#3B82F6',
  },
  modalButtonSecondary: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  modalButtonPrimaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  modalButtonSecondaryText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#4B5563',
  },
});

export default SectionRoomPage;