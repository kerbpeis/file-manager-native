import React, { useState, useRef, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Animated, Alert, Platform, TextInput } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius, shadows } from '../constants/theme';
import Mammoth from 'mammoth'; // Word 解析库
import XLSX from 'xlsx'; // Excel 解析库
import StorageManager from '../utils/StorageManager';
import InfoGraphicView from './InfoGraphicView'; // ← 添加这行

// 条件导入 AsyncStorage，只在非 web 平台使用
let AsyncStorage;
if (Platform.OS !== 'web') {
  try {
    // 尝试导入AsyncStorage（不使用.default，因为在React Native中可能不是默认导出）
    const AsyncStorageModule = require('@react-native-async-storage/async-storage');
    AsyncStorage = AsyncStorageModule.default || AsyncStorageModule;
  } catch (error) {
    console.warn('AsyncStorage 未安装，仅在 web 平台运行');
  }
}

const SectionRoomPage = ({ profession, department, userDepartment, userSection, onBack, onKnowledgePointPress, onUpdateKnowledgePoint }) => {
  // 动画值
  const headerOpacity = useRef(new Animated.Value(0)).current;
  const headerTranslateY = useRef(new Animated.Value(20)).current;
  const actionsOpacity = useRef(new Animated.Value(0)).current;
  const actionsTranslateY = useRef(new Animated.Value(20)).current;
  const filesOpacity = useRef(new Animated.Value(1)).current; // 临时改为 1，测试是否能显示
  const filesTranslateY = useRef(new Animated.Value(20)).current;
  const activityOpacity = useRef(new Animated.Value(0)).current;
  const activityTranslateY = useRef(new Animated.Value(20)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  


  // 搜索框 focus 状态
  const [searchFocused, setSearchFocused] = useState(false);
  // 搜索框展开状态
  const [searchExpanded, setSearchExpanded] = useState(false);

  // 搜索状态
  const [searchQuery, setSearchQuery] = useState('');
  const [searchKeyword, setSearchKeyword] = useState(''); // 实际用于过滤的关键词
  
  // 排序状态
  const [sortBy, setSortBy] = useState('name'); // name, files, recent
  const [sortOrder, setSortOrder] = useState('asc'); // asc, desc
  // 选中的工具按钮
const [selectedTool, setSelectedTool] = useState(null);

// 可视化模式状态 ← 添加这行
const [showVisualization, setShowVisualization] = useState(false);
  
  //批量选择状态
  const [selectedPoints, setSelectedPoints] = useState([]);
  const [isBatchMode, setIsBatchMode] = useState(false);
  
  // 显示删除悬浮按钮
  const [showDeleteButton, setShowDeleteButton] = useState(false);
  
  // 单个知识点选择状态（用于重命名）
  const [selectedKnowledgePoint, setSelectedKnowledgePoint] = useState(null);
  
  // 标签编辑模态框状态
  const [showTagModal, setShowTagModal] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState([]);
  
  // 标签筛选状态
  const [showTagFilter, setShowTagFilter] = useState(false);
  const [selectedTags, setSelectedTags] = useState([]);
  const [allTags, setAllTags] = useState([]);
  

  
  // 加载状态
  const [isLoading, setIsLoading] = useState(false);
  const loadingAnimation = useRef(new Animated.Value(0)).current;
  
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
  
  //切换批模式
  const toggleBatchMode = () => {
    const newBatchMode = !isBatchMode;
    console.log('=== toggleBatchMode 被调用 ===');
    console.log('当前 isBatchMode:', isBatchMode);
    console.log('新的 isBatchMode:', newBatchMode);
    
    setIsBatchMode(newBatchMode);
    setShowDeleteButton(newBatchMode); // 显示/隐藏删除按钮
    if (!newBatchMode) {
      setSelectedPoints([]); // 退出批量模式时清空选择
    }
    console.log('状态已更新，showDeleteButton:', newBatchMode);
    console.log('===========================');
    
    // 强制刷新
    setTimeout(() => {
      console.log('延迟检查 - isBatchMode 应该已经是:', newBatchMode);
    }, 100);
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
    if (selectedPoints.length === knowledgePoints.length) {
      setSelectedPoints([]);
    } else {
      setSelectedPoints(knowledgePoints.map(point => point.id));
    }
  };
  
  // 批量删除
  const batchDelete = () => {
    if (selectedPoints.length === 0) {
      console.log('没有选中的知识点，跳过删除');
      if (Platform.OS === 'web') {
        alert('请先选择要删除的知识点');
      } else {
        Alert.alert('提示', '请先选择要删除的知识点');
      }
      return;
    }
    
    console.log('=== 开始批量删除知识点 ===');
    console.log('选中的知识点 ID:', selectedPoints);
    console.log('当前知识点总数:', knowledgePoints.length);
    
    // 执行删除操作
    const performDelete = async () => {
      try {
        console.log('执行删除操作...');
        
        // 从知识点中删除选中的知识点
        const newPoints = knowledgePoints.filter(p => !selectedPoints.includes(p.id));
        console.log('删除后知识点数量:', newPoints.length);
        
        // 检查是否有知识点被删除
        if (newPoints.length === knowledgePoints.length) {
          console.log('没有知识点被删除');
          if (Platform.OS === 'web') {
            alert('没有知识点被删除，请检查选择的知识点是否存在');
          } else {
            Alert.alert('提示', '没有知识点被删除，请检查选择的知识点是否存在');
          }
          return;
        }
        
        // 先更新状态
        setKnowledgePoints(newPoints);
        
        // 然后保存数据到存储
        await saveKnowledgePoints(newPoints);
        console.log('数据已保存到存储');
        
        // 重置选择状态和批量模式
        setSelectedPoints([]);
        setIsBatchMode(false);
        
        console.log('删除成功，已成功删除', selectedPoints.length, '个知识点');
        
        // 显示成功提示
        if (Platform.OS === 'web') {
          alert(`成功删除 ${knowledgePoints.length - newPoints.length} 个知识点`);
        } else {
          Alert.alert('成功', `已成功删除 ${knowledgePoints.length - newPoints.length} 个知识点`);
        }
      } catch (error) {
        console.error('批量删除知识点失败:', error);
        if (Platform.OS === 'web') {
          alert(`删除知识点失败，请重试。\n${error.message || '未知错误'}`);
        } else {
          Alert.alert('错误', `删除知识点失败，请重试。\n${error.message || '未知错误'}`);
        }
      }
    };
    
    // 显示确认对话框 - Web 端使用 confirm，移动端使用 Alert
    if (Platform.OS === 'web') {
      const confirmed = window.confirm(
        `确认批量删除\n\n数量：${selectedPoints.length} 个知识点\n操作：永久删除\n提示：此操作不可恢复，请谨慎操作。`
      );
      if (confirmed) {
        performDelete();
      }
    } else {
      // 移动端使用 Alert
      Alert.alert(
        '确认批量删除',
        `数量：${selectedPoints.length} 个知识点\n操作：永久删除\n提示：此操作不可恢复，请谨慎操作。`,
        [
          {
            text: '取消',
            style: 'cancel'
          },
          {
            text: '删除',
            style: 'destructive',
            onPress: performDelete
          }
        ]
      );
    }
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
  
  // Web 端处理导入文件
  const handleImportFile = () => {
    // 创建隐藏的文件输入元素 - 支持文件夹选择
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.multiple = true; // 支持多选
    // 支持选择文件夹
    fileInput.webkitdirectory = true;
    fileInput.directory = true;
    
    // 文件选择后的处理
    fileInput.onchange = async (e) => {
      const files = Array.from(e.target.files);
      if (files.length === 0) return;
      
      console.log('选择的文件数量:', files.length);
      setImportStatus('uploading');
      setImportProgress(10);
      
      try {
        // 按文件夹分组文件
        const folderMap = new Map();
        
        // 处理所有选中的文件
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          console.log(`处理文件 ${i + 1}/${files.length}:`, file.name);
          console.log(`文件路径:`, file.webkitRelativePath);
          
          // 获取文件夹名（webkitRelativePath 格式: "文件夹名/文件名"）
          const relativePath = file.webkitRelativePath;
          const folderName = relativePath.split('/')[0];
          
          if (!folderMap.has(folderName)) {
            folderMap.set(folderName, []);
          }
          folderMap.get(folderName).push(file);
          
          // 更新进度
          setImportProgress(10 + Math.round((i + 1) / files.length * 40));
        }
        
        if (folderMap.size === 0) {
          Alert.alert('提示', '未找到有效的文件夹');
          setImportStatus(null);
          return;
        }
        
        setImportProgress(60);
        
        // 显示确认对话框
        const confirmed = window.confirm(
          `确认导入\n\n文件夹数量：${folderMap.size} 个\n总文件数：${files.length} 个\n导入模式：${importMode === 'incremental' ? '增量导入' : '全量导入（将覆盖现有数据）'}\n\n是否继续？`
        );
        
        if (!confirmed) {
          setImportStatus(null);
          return;
        }
        
        // 执行导入
        performFolderImport(folderMap);
        
      } catch (error) {
        console.error('导入失败:', error);
        setImportStatus('error');
        Alert.alert('错误', `导入失败：${error.message}`);
        setImportStatus(null);
      }
    };
    
    // 触发文件选择
    fileInput.click();
  };
  
  // 辅助函数：读取文件为文本
  const readFileAsText = (file, isBinary = false) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => resolve(event.target.result);
      reader.onerror = () => reject(new Error('文件读取失败'));
      
      if (isBinary) {
        // 读取为 ArrayBuffer（用于 Word 和 Excel）
        reader.readAsArrayBuffer(file);
      } else {
        // 读取为文本（用于 JSON 和 CSV）
        reader.readAsText(file, 'UTF-8');
      }
    });
  };
  
  // 解析 Word 文档 (.docx)
  const parseWordDocument = async (arrayBuffer) => {
    try {
      // 使用 mammoth 解析 Word 文档
      const result = await Mammoth.extractRawText({ arrayBuffer: arrayBuffer });
      const text = result.value;
      
      console.log('Word 文档内容预览:', text.substring(0, 500));
      
      // 尝试从文本中提取知识点
      // 假设每行是一个知识点
      const lines = text.split('\n').filter(line => line.trim().length > 0);
      const knowledgePoints = [];
      
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.length > 2 && line.length < 200) { // 过滤太短或太长的行
          knowledgePoints.push({
            name: line,
            description: '',
            category: '导入知识',
          });
        }
      }
      
      console.log('从 Word 提取了', knowledgePoints.length, '个知识点');
      return knowledgePoints;
      
    } catch (error) {
      console.error('Word 解析失败:', error);
      throw new Error(`Word 文件解析失败：${error.message}`);
    }
  };
  
  // 解析 Excel 文件 (.xlsx, .xls)
  const parseExcelFile = (arrayBuffer) => {
    try {
      // 使用 xlsx 解析 Excel
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      
      // 获取第一个工作表
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      
      // 转换为 JSON
      const jsonData = XLSX.utils.sheet_to_json(worksheet);
      
      console.log('Excel 数据预览:', jsonData.slice(0, 3));
      
      // 映射为标准格式
      const knowledgePoints = jsonData.map(row => ({
        name: row['名称'] || row['name'] || row['标题'] || row['title'] || row['A'] || '未命名知识点',
        description: row['描述'] || row['description'] || row['说明'] || row['desc'] || row['B'] || '',
        category: row['分类'] || row['category'] || row['类别'] || row['C'] || '默认分类',
        department: row['部门'] || row['department'] || row['D'] || '',
        profession: row['专业'] || row['profession'] || row['E'] || '',
        section: row['章节'] || row['section'] || row['F'] || '',
      }));
      
      console.log('从 Excel 提取了', knowledgePoints.length, '个知识点');
      return knowledgePoints;
      
    } catch (error) {
      console.error('Excel 解析失败:', error);
      throw new Error(`Excel 文件解析失败：${error.message}`);
    }
  };
  
  // CSV 解析函数（简化版）
  const parseCSV = (csvText) => {
    const lines = csvText.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];
    
    // 假设第一行是表头
    const headers = lines[0].split(',').map(h => h.trim());
    const data = [];
    
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim());
      if (values.length !== headers.length) continue;
      
      const item = {};
      headers.forEach((header, index) => {
        item[header] = values[index];
      });
      data.push(item);
    }
    
    return data;
  };
  
  // 执行导入操作
  const performImport = async (importedData) => {
    try {
      console.log('=== 开始执行导入 ===');
      console.log('原始导入数据:', importedData);
      
      setImportProgress(90);
      
      // 使用函数式更新确保获取最新的状态
      setKnowledgePoints(prevPoints => {
        console.log('当前知识点数量:', prevPoints.length);
        
        let newPoints;
        if (importMode === 'full') {
          // 全量导入：覆盖所有数据
          newPoints = importedData.map((item, index) => ({
            id: Date.now() + index,
            name: item.name || item.title || item.名称 || `导入知识点${index + 1}`,
                    description: item.description || item.desc || '',
                    category: item.category || item.分类 || '默认分类', // 添加 category 字段
                    tags: item.tags || item.标签 || [], // 添加 tags 字段
                    files: [],
                    department: item.department || department,
                    profession: item.profession || profession,
                    section: item.section || '',
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
          }));
          console.log('全量导入模式，新知识点数量:', newPoints.length);
        } else {
          // 增量导入：合并数据
          newPoints = [
            ...prevPoints,
            ...importedData.map((item, index) => ({
              id: Date.now() + index,
              name: item.name || item.title || item.名称 || `导入知识点${index + 1}`,
              description: item.description || item.desc || '',
              category: item.category || item.分类 || '默认分类', // 添加 category 字段
              tags: item.tags || item.标签 || [], // 添加 tags 字段
              files: [],
              department: item.department || department,
              profession: item.profession || profession,
              section: item.section || '',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }))
          ];
          console.log('增量导入模式，合并后知识点数量:', newPoints.length);
        }
        
        console.log('准备更新状态...');
        console.log('新知识点列表:', newPoints.slice(0, 3)); // 只显示前 3 个
        
        // 异步保存数据
        saveKnowledgePoints(newPoints).then(() => {
          console.log('数据已保存到存储');
        });
        
        console.log('状态已更新');
        return newPoints;
      });
      
      setImportProgress(100);
      setImportStatus('completed');
      
      // 显示成功提示
      setTimeout(() => {
        Alert.alert('成功', `成功导入 ${importedData.length} 个知识点！`);
        setImportStatus(null);
        setImportProgress(0);
      }, 500);
      
    } catch (error) {
      console.error('导入失败:', error);
      setImportStatus('error');
      Alert.alert('错误', `导入失败：${error.message}`);
      setImportStatus(null);
    }
  };
  
  // 执行文件夹导入操作
  const performFolderImport = async (folderMap) => {
    try {
      console.log('=== 开始执行文件夹导入 ===');
      console.log('文件夹数量:', folderMap.size);
      
      setImportProgress(90);
      
      // 使用函数式更新确保获取最新的状态
      setKnowledgePoints(prevPoints => {
        console.log('当前知识点数量:', prevPoints.length);
        
        let newPoints;
        const folderKnowledgePoints = [];
        let index = 0;
        
        // 为每个文件夹创建一个知识点
        folderMap.forEach((files, folderName) => {
          folderKnowledgePoints.push({
            id: Date.now() + index,
            name: folderName,
            description: `从文件夹 ${folderName} 导入的知识点`,
            category: '导入知识',
            tags: ['导入', '文件夹'],
            fileCount: files.length,
            icon: files.length > 1 ? 'folder' : 'file-document',
            department: department,
            profession: profession,
            section: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            files: files.map((file, fileIndex) => ({
              id: Date.now() + index * 1000 + fileIndex,
              name: file.name,
              type: file.type.split('/')[1] || 'file',
              size: formatFileSize(file.size),
              date: today
            }))
          });
          index++;
        });
        
        if (importMode === 'full') {
          // 全量导入：覆盖所有数据
          newPoints = folderKnowledgePoints;
          console.log('全量导入模式，新知识点数量:', newPoints.length);
        } else {
          // 增量导入：合并数据
          newPoints = [...prevPoints, ...folderKnowledgePoints];
          console.log('增量导入模式，合并后知识点数量:', newPoints.length);
        }
        
        console.log('准备更新状态...');
        console.log('新知识点列表:', newPoints.slice(-folderKnowledgePoints.length)); // 只显示新添加的
        
        // 异步保存数据
        saveKnowledgePoints(newPoints).then(() => {
          console.log('数据已保存到存储');
          
          // 保存每个知识点的文件到存储
          folderKnowledgePoints.forEach(point => {
            if (point.files && point.files.length > 0) {
              StorageManager.saveFilesForKnowledgePoint(point.id, point.files).then(() => {
                console.log(`知识点 ${point.name} 的文件已保存到存储`);
              });
            }
          });
        });
        
        console.log('状态已更新');
        return newPoints;
      });
      
      setImportProgress(100);
      setImportStatus('completed');
      
      // 显示成功提示
      setTimeout(() => {
        Alert.alert('成功', `成功导入 ${folderMap.size} 个知识点！`);
        setImportStatus(null);
        setImportProgress(0);
      }, 500);
      
    } catch (error) {
      console.error('导入失败:', error);
      setImportStatus('error');
      Alert.alert('错误', `导入失败：${error.message}`);
      setImportStatus(null);
    }
  };
  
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
  
  // 标签相关函数
  const addTag = () => {
    if (tagInput.trim()) {
      setTags(prev => [...prev, tagInput.trim()]);
      setTagInput('');
    }
  };
  
  const removeTag = (tag) => {
    setTags(prev => prev.filter(t => t !== tag));
  };
  
  const saveTags = () => {
    // 保存标签逻辑
    setShowTagModal(false);
  };
  
  const toggleTagSelection = (tag) => {
    setSelectedTags(prev => {
      if (prev.includes(tag)) {
        return prev.filter(t => t !== tag);
      } else {
        return [...prev, tag];
      }
    });
  };
  
  const clearTagFilter = () => {
    setSelectedTags([]);
  };
  
  const applyTagFilter = () => {
    // 应用标签筛选逻辑
    setShowTagFilter(false);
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
            category: '导入知识',
            tags: ['导入', '文件'],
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
          updateKnowledgePoints(prevPoints => [...prevPoints, newKnowledgePoint]);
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
  
  // 生成当前日期
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  
  // 处理批量导出
  const handleExport = () => {
    // 确保导出的数据包含标签字段
    const exportData = selectedExportKnowledgePoints.map(id => {
      const point = knowledgePoints.find(p => p.id === id);
      return {
        ...point,
        tags: point.tags || []
      };
    });
    Alert.alert('批量导出', `已准备导出 ${exportData.length} 个知识点，包含标签信息`);
  };
  
  // 获取知识点状态
  const getPointStatus = (point) => {
    if (point.createdAt === today) {
      return 'new';
    } else if (point.updatedAt === today && point.createdAt !== today) {
      return 'updated';
    }
    return null;
  };
  
  // 知识点数据
  const [knowledgePoints, setKnowledgePoints] = useState([]);

  // 保存知识点数据到存储
  const saveKnowledgePoints = React.useCallback(async (points) => {
    try {
      console.log('开始保存知识点数据:', points);
      const jsonValue = JSON.stringify(points);
      // 使用 department 的 name 属性作为存储键的一部分
      const departmentName = typeof department === 'string' ? department : department.name;
      console.log('使用存储键:', `knowledgePoints_${departmentName}`);
      if (Platform.OS === 'web') {
        // Web平台使用localStorage
        try {
          localStorage.setItem(`knowledgePoints_${departmentName}`, jsonValue);
          console.log('localStorage保存成功', `knowledgePoints_${departmentName}`);
        } catch (localStorageError) {
          console.error('localStorage操作失败:', localStorageError);
        }
      } else {
        // 移动平台使用AsyncStorage
        if (AsyncStorage) {
          try {
            await AsyncStorage.setItem(`knowledgePoints_${departmentName}`, jsonValue);
            console.log('AsyncStorage保存成功', `knowledgePoints_${departmentName}`);
          } catch (asyncStorageError) {
            console.log('AsyncStorage操作失败');
          }
        } else {
          console.warn('AsyncStorage 未可用，无法保存数据');
        }
      }
      console.log('知识点数据保存操作完成', `knowledgePoints_${departmentName}`);
    } catch (e) {
      console.error('保存知识点数据失败:', e);
    }
  }, [department]);

  // 从存储加载知识点数据
  const loadKnowledgePoints = React.useCallback(async () => {
    // 开始加载动画
    setIsLoading(true);
    Animated.loop(
      Animated.sequence([
        Animated.timing(loadingAnimation, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(loadingAnimation, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
    
    try {
      let jsonValue;
      // 使用 department 的 name 属性作为存储键的一部分
      const departmentName = typeof department === 'string' ? department : department.name;
      if (Platform.OS === 'web') {
        // Web平台使用localStorage
        try {
          jsonValue = localStorage.getItem(`knowledgePoints_${departmentName}`);
        } catch (localStorageError) {
          console.error('localStorage操作失败，使用默认数据:', localStorageError);
          jsonValue = null;
        }
      } else {
        // 移动平台使用AsyncStorage
        if (AsyncStorage) {
          try {
            jsonValue = await AsyncStorage.getItem(`knowledgePoints_${departmentName}`);
          } catch (asyncStorageError) {
            console.log('AsyncStorage操作失败，使用默认数据');
            jsonValue = null;
          }
        } else {
          console.warn('AsyncStorage 未可用，使用默认数据');
          jsonValue = null;
        }
      }
      
      if (jsonValue !== null) {
        const parsedData = JSON.parse(jsonValue);
        setKnowledgePoints(parsedData);
        const departmentName = typeof department === 'string' ? department : department.name;
        console.log('知识点数据已加载', `knowledgePoints_${departmentName}`);
      } else {
        // 初始默认数据
        const defaultPoints = [
          { id: 1, name: '设备维护', description: '设备日常维护和故障处理', fileCount: 8, icon: 'wrench', department: department, category: '设备', tags: ['维护', '故障'], createdAt: today, updatedAt: today, files: [
            { id: 1, name: '设备维护手册.pdf', type: 'pdf', size: '4.2MB', date: '2024-01-12' },
            { id: 2, name: '常见故障处理方法.docx', type: 'document', size: '2.8MB', date: '2024-01-10' },
            { id: 3, name: '定期维护计划.md', type: 'markdown', size: '0.8MB', date: '2024-01-08' }
          ]},
          { id: 2, name: '工艺流程', description: '详细的生产工艺流程说明', fileCount: 3, icon: 'flow-chart', department: department, category: '工艺', tags: ['流程', '工艺'], createdAt: yesterday, updatedAt: today, files: [
            { id: 1, name: '工艺流程说明.pdf', type: 'pdf', size: '3.5MB', date: '2024-01-15' },
            { id: 2, name: '工艺流程图表.docx', type: 'document', size: '2.2MB', date: '2024-01-12' },
            { id: 3, name: '流程优化建议.md', type: 'markdown', size: '0.9MB', date: '2024-01-10' }
          ]},
          { id: 3, name: '质量标准', description: '产品质量检验标准和方法', fileCount: 6, icon: 'check-circle', department: department, category: '质量', tags: ['质量', '标准'], createdAt: yesterday, updatedAt: yesterday, files: [] },
          { id: 4, name: '应急处理', description: '突发事件的应急处理方案', fileCount: 4, icon: 'alert-circle', department: department, category: '应急', tags: ['应急', '安全'], createdAt: today, updatedAt: today, files: [] },
          { id: 5, name: '技术参数', description: '各类设备和工艺的技术参数', fileCount: 7, icon: 'cog', department: department, category: '设备', tags: ['技术', '参数'], createdAt: yesterday, updatedAt: yesterday, files: [] },
        ];
        setKnowledgePoints(defaultPoints);
        saveKnowledgePoints(defaultPoints);
      }
    } catch (e) {
      console.error('加载知识点数据失败:', e);
    } finally {
      // 停止加载动画
      setIsLoading(false);
      loadingAnimation.stopAnimation();
    }
  }, [department, saveKnowledgePoints, loadingAnimation]);

  // 包装setKnowledgePoints以自动保存
  const updateKnowledgePoints = (newPoints) => {
    // 计算新的知识点数据
    let newPointsArray;
    if (typeof newPoints === 'function') {
      // 如果 newPoints 是函数，先计算出结果
      newPointsArray = newPoints(knowledgePoints);
    } else {
      // 如果 newPoints 是数组，直接使用
      newPointsArray = newPoints;
    }
    
    // 先更新状态
    setKnowledgePoints(newPointsArray);
    // 然后保存数据
    saveKnowledgePoints(newPointsArray);
  };
  
  // 更新单个知识点
  const handleUpdateKnowledgePoint = (updatedKnowledgePoint) => {
    updateKnowledgePoints(prevPoints => 
      prevPoints.map(point => 
        point.id === updatedKnowledgePoint.id ? updatedKnowledgePoint : point
      )
    );
  };

  // 组件挂载时和 department 变化时加载数据
  useEffect(() => {
    loadKnowledgePoints();
  }, [department, loadKnowledgePoints]);

  // 检查用户权限
  const isUserSection = userSection === department;
  
  // 过滤知识点
  const filteredKnowledgePoints = knowledgePoints.filter(point => {
    // 搜索关键词过滤
    const matchesSearch = !searchKeyword.trim() || (
      () => {
        const query = searchKeyword.toLowerCase();
        return (
          point.name.toLowerCase().includes(query) ||
          point.description.toLowerCase().includes(query) ||
          point.category.toLowerCase().includes(query)
        );
      }
    )();
    
    return matchesSearch;
  }).sort((a, b) => {
    // 新创建的知识点优先显示在顶部
    const aIsNew = a.name === '新知识点' && a.description === '请编辑知识点描述';
    const bIsNew = b.name === '新知识点' && b.description === '请编辑知识点描述';
    
    if (aIsNew && !bIsNew) return -1;
    if (!aIsNew && bIsNew) return 1;
    
    //然后按原有排序规则
    if (sortBy === 'name') {
      return sortOrder === 'asc' 
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name);
    } else if (sortBy === 'files') {
      return sortOrder === 'asc' 
        ? a.fileCount - b.fileCount
        : b.fileCount - a.fileCount;
    } else if (sortBy === 'recent') {
      return sortOrder === 'asc' 
        ? new Date(a.updatedAt) - new Date(b.updatedAt)
        : new Date(b.updatedAt) - new Date(a.updatedAt);
    }
    return 0;
  });


  // 获取专业对应的颜色
  const getColorForProfession = (name) => {
    const colorMap = {
      '生产技术': '#3498DB',
      '应急指挥': '#EF4444',
      '机电设备': '#2ECC71',
      '一通三防': '#F59E0B',
      '地测防治水': '#8B5CF6',
      '安全监管': '#EC4899'
    };
    return colorMap[name] || '#3498DB';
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
          {/* 移除铃铛图标 */}
        </View>
      </View>
      {showVisualization ? (
  /* 可视化视图 */
  <View style={{ flex: 1, padding: 16 }}>
    <InfoGraphicView items={knowledgePoints} />
    <TouchableOpacity 
    style={{ 
        marginTop: 16, 
        padding: 16, 
      backgroundColor: '#3498DB', 
      borderRadius: 12,
        alignItems: 'center' 
      }}
      onPress={() => setShowVisualization(false)}
    >
      <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>
        返回列表
      </Text>
    </TouchableOpacity>
  </View>
) : (
      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
      >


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

          {/* 搜索图标按钮 - 点击展开搜索框 */}
          <TouchableOpacity
            style={[styles.searchToggleButton, { borderColor: searchExpanded ? professionColor : '#E5E7EB' }]}
            onPress={() => setSearchExpanded(!searchExpanded)}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons
              name="magnify"
              size={22}
              color={searchExpanded ? professionColor : '#6B7280'}
            />
          </TouchableOpacity>
          


          {/* 可展开的搜索框 */}
          {searchExpanded && (
            <Animated.View
              style={[styles.searchExpandContainer, { borderColor: searchFocused ? professionColor : '#E5E7EB' }]}
            >
              <TextInput
                style={[styles.searchInput, { color: '#111827' }]}
                placeholder="搜索知识点..."
                placeholderTextColor="#9CA3AF"
                value={searchQuery}
                onChangeText={(text) => {
                  setSearchQuery(text);
                  setSearchKeyword(text);
                }}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => {
                  setSearchFocused(false);
                  if (!searchQuery) setSearchExpanded(false);
                }}
                autoFocus
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  style={styles.clearSearchButton}
                  onPress={() => {
                    setSearchQuery('');
                    setSearchKeyword('');
                  }}
                >
                  <MaterialCommunityIcons name="close-circle" size={18} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </Animated.View>
          )}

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
                style={[styles.actionButton, selectedTool === 'add' && styles.actionButtonActive]}
                onPress={() => {
                  setSelectedTool('add');
                  const newKnowledgePoint = {
                    id: Date.now(),
                    name: '新知识点',
                    description: '请编辑知识点描述',
                    fileCount: 0,
                    icon: 'star',
                    department: department,
                    category: '未分类',
                    tags: [],
                    createdAt: today,
                    updatedAt: today,
                    files: []
                  };
                  updateKnowledgePoints(prevPoints => [newKnowledgePoint, ...prevPoints]);
                  Alert.alert('添加成功', '新知识点已创建并置于列表顶部');
                  // 3秒后重置选中状态
                  setTimeout(() => setSelectedTool(null), 3000);
                }}
                activeOpacity={0.9}
                onPressIn={() => {
                  // 按下时的缩放动画
                  Animated.spring(scaleAnim, {
                    toValue: 0.95,
                    useNativeDriver: true,
                  }).start();
                }}
                onPressOut={() => {
                  // 松开时的恢复动画
                  Animated.spring(scaleAnim, {
                    toValue: 1,
                    friction: 4,
                    tension: 40,
                    useNativeDriver: true,
                  }).start();
                }}
              >
                <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
                  <MaterialCommunityIcons 
                    name="plus" 
                    size={20} 
                    color={selectedTool === 'add' ? '#FFFFFF' : '#6B7280'} 
                  />
                  <Text style={[styles.actionButtonText, selectedTool === 'add' && styles.actionButtonTextActive]}>添加</Text>
                </Animated.View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, selectedTool === 'delete' && styles.actionButtonActive]}
                activeOpacity={0.9}
                onPress={() => {
                  setSelectedTool('delete');
                  // 切换批量模式：第一次点击开启，第二次点击关闭
                  toggleBatchMode();
                  // 3 秒后重置选中状态
                  setTimeout(() => setSelectedTool(null), 3000);
                }}
                onPressIn={() => {
                  Animated.spring(scaleAnim, {
                    toValue: 0.95,
                    useNativeDriver: true,
                  }).start();
                }}
                onPressOut={() => {
                  Animated.spring(scaleAnim, {
                    toValue: 1,
                    friction: 4,
                    tension: 40,
                    useNativeDriver: true,
                  }).start();
                }}
              >
                <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
                  <MaterialCommunityIcons
                    name={isBatchMode ? "close" : "delete-outline"}
                    size={20}
                    color={selectedTool === 'delete' ? '#FFFFFF' : '#6B7280'}
                  />
                  <Text style={[styles.actionButtonText, selectedTool === 'delete' && styles.actionButtonTextActive]}>
                    {isBatchMode ? '取消' : '删除'}
                  </Text>
                </Animated.View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, selectedTool === 'import' && styles.actionButtonActive]}
                activeOpacity={0.9}
                onPress={() => {
                  if (Platform.OS === 'web') {
                    // Web 端：触发文件选择
                    handleImportFile();
                  } else {
                    setSelectedTool('import');
                    Alert.alert('提示', '此功能仅在电脑端可用');
                    // 3 秒后重置选中状态
                    setTimeout(() => setSelectedTool(null), 3000);
                  }
                }}
                onPressIn={() => {
                  Animated.spring(scaleAnim, {
                    toValue: 0.95,
                    useNativeDriver: true,
                  }).start();
                }}
                onPressOut={() => {
                  Animated.spring(scaleAnim, {
                    toValue: 1,
                    friction: 4,
                    tension: 40,
                    useNativeDriver: true,
                  }).start();
                }}
              >
                <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
                  <MaterialCommunityIcons 
                    name="folder-upload" 
                    size={20} 
                    color={selectedTool === 'import' ? '#FFFFFF' : '#6B7280'} 
                  />
                  <Text style={[styles.actionButtonText, selectedTool === 'import' && styles.actionButtonTextActive]}>导入</Text>
                </Animated.View>
              </TouchableOpacity>
            
            {/* 图表可视化按钮 - 新增 */}
            <TouchableOpacity
           style={styles.actionButton}
              activeOpacity={0.9}
              onPress={() => setShowVisualization(true)}
            >
              <Animated.View>
                <MaterialCommunityIcons 
                  name="chart-bell-curve" 
                  size={20} 
               color="#6B7280" 
                />
                <Text style={styles.actionButtonText}>图表</Text>
              </Animated.View>
            </TouchableOpacity>
            </>
            )}
          </Animated.View>

        {/* 加载动效 */}
        {isLoading && (
          <View style={styles.loadingContainer}>
            <Animated.View
              style={[
                styles.loadingIndicator,
                {
                  transform: [
                    {
                      rotate: loadingAnimation.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '360deg'],
                      }),
                    },
                  ],
                },
              ]}
            >
              <MaterialCommunityIcons name="cog" size={40} color={professionColor} />
            </Animated.View>
            <Text style={styles.loadingText}>加载中...</Text>
          </View>
        )}
        
        {/* 知识点列表 */}
        {!isLoading && (
        <Animated.View
         style={[
           styles.filesSection,
           {
             opacity: filesOpacity,
             transform: [{ translateY: filesTranslateY }]
           }
         ]}
       >
         <View style={styles.basketHeader}>
           <View style={styles.basketTitleContainer}>
             <View style={styles.basketTitleDot} />
             <Text style={styles.basketTitle}>知识篮子</Text>
           </View>
                     
           {/* 删除按钮 - 与知识篮子同一水平 */}
           {showDeleteButton && (
             <TouchableOpacity
               style={[styles.containerDeleteButton, { marginLeft: 'auto', marginRight: 12 }]}
               activeOpacity={0.8}
               onPress={() => {
                 console.log('=== 点击容器右上角删除按钮 ===');
                 if (selectedPoints.length === 0) {
                   // 如果没有选中任何知识点，退出批量模式
                   console.log('未选中任何知识点，退出批量模式');
                   toggleBatchMode();
                 } else {
                   // 有选中的知识点，执行删除
                   console.log('删除选中的知识点数量:', selectedPoints.length);
                   batchDelete();
                 }
               }}
             >
               <MaterialCommunityIcons name="delete" size={24} color="#FFFFFF" />
               {selectedPoints.length > 0 && (
                 <View style={styles.deleteBadge}>
                   <Text style={styles.deleteBadgeText}>{selectedPoints.length}</Text>
                 </View>
               )}
             </TouchableOpacity>
           )}
                     
           <TouchableOpacity 
            style={styles.basketDropdown} 
            activeOpacity={0.7}
            onPress={() => {
              // 切换排序方式
              if (sortBy === 'name') {
                setSortBy('recent');
              } else if (sortBy === 'recent') {
                setSortBy('files');
              } else {
                setSortBy('name');
              }
              // 切换排序顺序
              setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
            }}
          >
            <Text style={styles.basketDropdownText}>排序</Text>
            <MaterialCommunityIcons name="chevron-down" size={16} color="#6B7280" />
          </TouchableOpacity>
         </View>
       
         {/* 知识篮子容器 */}
         <View style={styles.knowledgeBasketContainer}>
           {/* 知识点列表 */}
           {filteredKnowledgePoints.length > 0 ? (
              <ScrollView 
                style={styles.knowledgeList}
                showsVerticalScrollIndicator={true}
                contentContainerStyle={styles.knowledgeListContent}
              >
                {filteredKnowledgePoints.map((point, index) => {
                  return (
                    <TouchableOpacity
                      key={point.id}
                      style={[styles.knowledgeCard, index === filteredKnowledgePoints.length - 1 && styles.knowledgeCardLast]}
                      onPress={() => {
                        if (isBatchMode) {
                          togglePointSelection(point.id);
                        } else if (onKnowledgePointPress) {
                          onKnowledgePointPress(point, handleUpdateKnowledgePoint, { department, profession });
                        }
                      }}
                      onLongPress={() => {
                        if (!isBatchMode) {
                          toggleBatchMode();
                          togglePointSelection(point.id);
                        }
                      }}
                      activeOpacity={0.9}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%', position: 'relative' }}>
                        {/* 知识点内容 */}
                        <View style={styles.knowledgeContent}>
                          <Text style={styles.knowledgeName} numberOfLines={2}>{point.name}</Text>
                        </View>
                        
                        {/* 箭头 */}
                        <MaterialCommunityIcons name="chevron-right" size={20} color="#9CA3AF" />
                        
                        {/* 圆形勾选框 - 绝对定位在右侧 */}
                        {isBatchMode && (
                          <TouchableOpacity
                            style={{
                              position: 'absolute',
                              top: '50%',
                              right: 16,
                              marginTop: -10,
                              width: 20,
                              height: 20,
                              borderRadius: 10,
                              borderWidth: 2,
                              borderColor: isPointSelected(point.id) ? professionColor : '#9CA3AF', // 选中时蓝色，未选中灰色
                              backgroundColor: isPointSelected(point.id) ? professionColor : '#FFFFFF', // 选中时蓝色填充
                              alignItems: 'center',
                              justifyContent: 'center',
                              zIndex: 9999, // 提高层级
                              shadowColor: '#000',
                              shadowOffset: { width: 0, height: 2 },
                              shadowOpacity: isPointSelected(point.id) ? 0.8 : 0.3, // 选中时阴影更深
                              shadowRadius: 4,
                              elevation: isPointSelected(point.id) ? 5 : 3,
                            }}
                            onPress={(e) => {
                              e.stopPropagation(); // 阻止事件冒泡
                              console.log('=== 勾选框被点击 ===');
                              console.log('知识点 ID:', point.id);
                              console.log('当前是否已选中:', isPointSelected(point.id));
                              togglePointSelection(point.id);
                              console.log('=====================');
                            }}
                            activeOpacity={0.7}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} // 扩大点击区域
                          >
                            {isPointSelected(point.id) && (
                              <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" />
                            )}
                          </TouchableOpacity>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={styles.emptyContainer}>
                <MaterialCommunityIcons name="folder-open-outline" size={48} color="#D1D5DB" />
                <Text style={styles.emptyText}>
                  {searchKeyword ? '未找到匹配的知识点' : '暂无知识点'}
                </Text>
                <Text style={styles.emptySubtext}>
                  {searchKeyword
                    ? '尝试使用不同的关键词搜索'
                    : '点击上方添加按钮创建知识点'}
                </Text>
              </View>
            )}
          </View>
        </Animated.View>
        )}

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
        
        {/* 标签编辑模态框 */}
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
        
        {/* 标签编辑模态框 */}
        {showTagModal && (
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { borderColor: professionColor }]}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>编辑标签</Text>
                <TouchableOpacity onPress={() => setShowTagModal(false)}>
                  <MaterialCommunityIcons name="close" size={24} color="#6B7280" />
                </TouchableOpacity>
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.modalSubtitle}>为知识点添加标签，多个标签用空格分隔</Text>
                <View style={styles.tagInputContainer}>
                  <TextInput
                    style={styles.tagInput}
                    placeholder="输入标签..."
                    placeholderTextColor="#9CA3AF"
                    value={tagInput}
                    onChangeText={setTagInput}
                    onSubmitEditing={addTag}
                    returnKeyType="done"
                  />
                  <TouchableOpacity style={[styles.addTagButton, { backgroundColor: professionColor }]} onPress={addTag}>
                    <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
                <View style={styles.tagsList}>
                  {tags.map((tag, index) => (
                    <View key={index} style={[styles.tagItem, { backgroundColor: professionColor + '10' }]}>
                      <Text style={[styles.tagItemText, { color: professionColor }]}>{tag}</Text>
                      <TouchableOpacity onPress={() => removeTag(tag)}>
                        <MaterialCommunityIcons name="close-circle" size={16} color={professionColor} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </View>
              <View style={styles.modalFooter}>
                <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setShowTagModal(false)}>
                  <Text style={styles.cancelButtonText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalButton, styles.saveButton, { backgroundColor: professionColor }]} onPress={saveTags}>
                  <Text style={styles.saveButtonText}>保存</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        
        {/* 标签筛选模态框 */}
        {showTagFilter && (
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { borderColor: professionColor }]}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>标签筛选</Text>
                <TouchableOpacity onPress={() => setShowTagFilter(false)}>
                  <MaterialCommunityIcons name="close" size={24} color="#6B7280" />
                </TouchableOpacity>
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.modalSubtitle}>选择要筛选的标签（可多选）</Text>
                <ScrollView style={styles.tagFilterList} showsVerticalScrollIndicator={false}>
                  {allTags.length > 0 ? (
                    allTags.map((tag, index) => (
                      <TouchableOpacity
                        key={index}
                        style={[
                          styles.tagFilterItem,
                          selectedTags.includes(tag) && { backgroundColor: professionColor + '10' }
                        ]}
                        onPress={() => toggleTagSelection(tag)}
                      >
                        <View style={[
                          styles.tagFilterCheckbox,
                          selectedTags.includes(tag) && { borderColor: professionColor, backgroundColor: professionColor }
                        ]}>
                          {selectedTags.includes(tag) && (
                            <MaterialCommunityIcons name="check" size={16} color="#FFFFFF" />
                          )}
                        </View>
                        <Text style={[
                          styles.tagFilterText,
                          selectedTags.includes(tag) && { color: professionColor, fontWeight: '600' }
                        ]}>
                          {tag}
                        </Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    <View style={styles.emptyTagsContainer}>
                      <MaterialCommunityIcons name="tag-outline" size={48} color="#D1D5DB" />
                      <Text style={styles.emptyTagsText}>暂无标签</Text>
                      <Text style={styles.emptyTagsSubtext}>为知识点添加标签后即可使用标签筛选功能</Text>
                    </View>
                  )}
                </ScrollView>
              </View>
              <View style={styles.modalFooter}>
                <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={clearTagFilter}>
                  <Text style={styles.cancelButtonText}>清除</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalButton, styles.saveButton, { backgroundColor: professionColor }]} onPress={applyTagFilter}>
                  <Text style={styles.saveButtonText}>应用筛选</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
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
    borderBottomColor: '#E1E8ED',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    width: '100%',
    zIndex: 100,
  },
  // 标签相关样式
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 8,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#E5E7EB',
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
  },
  tagEditButton: {
    padding: 8,
    marginRight: 8,
  },
  // 标签编辑模态框样式
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    width: '80%',
    maxWidth: 400,
    borderWidth: 2,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  modalBody: {
    marginBottom: 24,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  tagInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  tagInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginRight: 8,
  },
  addTagButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  tagItemText: {
    fontSize: 14,
    fontWeight: '500',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  modalButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  cancelButton: {
    backgroundColor: '#F3F4F6',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  saveButton: {
    backgroundColor: '#3B82F6',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // 标签筛选相关样式
  tagBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  tagFilterList: {
    maxHeight: 300,
  },
  tagFilterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  tagFilterCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  tagFilterText: {
    fontSize: 16,
    color: '#1F2937',
  },
  emptyTagsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  emptyTagsText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyTagsSubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 20,
  },
  // 加载动效样式
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingIndicator: {
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  backButton: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  topNavTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2C3E50',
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
    borderRadius: 16,
    paddingHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 12,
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
  // 可展开搜索样式
  searchToggleButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  searchExpandContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    height: 44,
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

  // 知识点网格
  knowledgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  // 知识篮子容器
  knowledgeBasketContainer: {
    backgroundColor: '#E1E8ED',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
  },
  // 知识点列表
  knowledgeList: {
    flexDirection: 'column',
    maxHeight: 400,
  },
  // 知识点列表内容
  knowledgeListContent: {
    paddingBottom: 16,
  },
  // 知识点卡片
  knowledgeCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E1E8ED',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  // 最后一个卡片
  knowledgeCardLast: {
    borderBottomWidth: 1,
  },
  // 标签
  knowledgeTag: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  // 标签文本
  knowledgeTagText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // 知识点内容
  knowledgeContent: {
    flex: 1,
  },
  knowledgeName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#2C3E50',
    lineHeight: 24,
  },
  knowledgeMeta: {
    fontSize: 12,
    color: '#6B7280',
  },
  checkbox: {
    position: 'absolute',
    top: '50%',
    right: 16,
    marginTop: -12, // 向上偏移一半高度，实现垂直居中
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#9CA3AF', // 灰色边框
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 100,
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
    gap: 10,
    marginBottom: 20,
    flexWrap: 'wrap',
  },

  searchContainer: {
    flex: 1,
    minWidth: 200,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 14,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
    minHeight: 52,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  actionButtonActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  actionButtonTextActive: {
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
    justifyContent: 'flex-end',
    gap: 12,
    padding: 8,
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
  clearSearchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 12,
  },
  clearSearchText: {
    fontSize: 14,
    fontWeight: '500',
  },
  // 批量操作
  selectAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
  },
  //圆形全选框样式
  circularSelectAll: {
    padding: 4,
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
  //圆删除按钮样式
  circularDeleteButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  checkbox: {
    padding: 4,
  },
  //圆形勾选框样式 - 参考文件详情页设计
  circularCheckbox: {
    padding: 4,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#374151', // 深灰色，更专业
    letterSpacing: -0.5,
  },
  // 知识篮子标题
  basketHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  basketTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  basketTitleDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
    marginRight: 8,
  },
  basketTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  basketDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  basketDropdownText: {
    fontSize: 14,
    color: '#6B7280',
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
    flex: 1,
    marginTop: 16,
  },
  knowledgeGridContent: {
    paddingBottom: 100,
    gap: 16,
    flexDirection: 'column',
  },
  knowledgeCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 20,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    transition: 'all 0.2s ease-in-out',
  },
  knowledgeCardContent: {
    flex: 1,
  },
  knowledgeInfo: {
    flex: 1,
  },
  knowledgeName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.1,
    lineHeight: 26,
    marginBottom: 4,
  },
  knowledgeDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 8,
  },
  knowledgeMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#9CA3AF',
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
  // 容器右上角删除按钮
  containerDeleteButton: {
    width: 40, // 稍小一些的尺寸
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EF4444', // 红色
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 1000,
  },
  // 删除悬浮按钮（保留，但不再使用）
  deleteFloatingButton: {
    position: 'absolute',
    right: 20,
    bottom: 100,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EF4444', // 红色
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 1000,
  },
  // 数量徽章
  deleteBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#DC2626', // 深红色
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  deleteBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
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
  // 搜索栏样式
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1F2937',
  },
  searchButton: {
    padding: 10,
    borderRadius: 8,
    marginLeft: 8,
  },
  clearButton: {
    padding: 8,
    marginLeft: 8,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    flex: 1,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 16,
    color: '#1F2937',
  },
  searchIcon: {
    marginRight: 8,
    color: '#9CA3AF',
  },
  clearSearchButton: {
    padding: 6,
    marginLeft: 8,
  },
  searchSubmitButton: {
    padding: 10,
    borderRadius: 8,
    marginLeft: 8,
  },
});

export default SectionRoomPage;