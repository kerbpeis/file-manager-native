import React, { useState, useRef, useCallback, useMemo } from 'react';
import { StatusBar } from 'expo-status-bar';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput,
  TouchableOpacity, 
  ScrollView,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// 导入自定义组件
import AuthScreen from './components/AuthScreen';
import FileCard from './components/FileCard';
import DepartmentFilter from './components/DepartmentFilter';
import TabContent from './components/TabContent';
import BottomNav from './components/BottomNav';

// 导入模拟数据
import { mockFiles, departments } from './data/mockData';


export default function App() {
  // 认证相关状态
  const [authState, setAuthState] = useState({
    isLoggedIn: false,
    isLoginMode: true,
    email: '',
    password: '',
    name: '',
    showPassword: false,
    emailError: '',
    passwordError: '',
    userDepartment: '技术部'
  });
  
  // 应用界面状态
  const [uiState, setUiState] = useState({
    showBottomSheet: false,
    selectedFile: null,
    showNavigationMenu: false,
    selectedTab: 'community',
    searchText: '',
    selectedDepartment: '全部部门'
  });
  
  // 解构状态以便使用
  const {
    isLoggedIn,
    isLoginMode,
    email,
    password,
    name,
    showPassword,
    emailError,
    passwordError,
    userDepartment
  } = authState;
  
  const {
    showBottomSheet,
    selectedFile,
    showNavigationMenu,
    selectedTab,
    searchText,
    selectedDepartment
  } = uiState;
  // 定义专业分类数据 (使用 useMemo 缓存静态数据)
  const professions = useMemo(() => [
    {
      id: 1,
      name: '采煤',
      description: '采煤工艺与技术交流',
      discussions: '2.3k',
      followers: '5.8k',
      iconName: 'rock',
      iconBgColor: '#1E293B',
      iconTextColor: '#FFFFFF'
    },
    {
      id: 2,
      name: '掘进',
      description: '掘进技术与装备分享',
      discussions: '1.8k',
      followers: '4.2k',
      iconName: 'hammer',
      iconBgColor: '#EF4444',
      iconTextColor: '#FFFFFF'
    },
    {
      id: 3,
      name: '机电',
      description: '机电设备维护与管理',
      discussions: '1.5k',
      followers: '3.9k',
      iconName: 'cog',
      iconBgColor: '#6366F1',
      iconTextColor: '#FFFFFF'
    },
    {
      id: 4,
      name: '运输',
      description: '运输系统优化与安全',
      discussions: '1.2k',
      followers: '3.1k',
      iconName: 'truck',
      iconBgColor: '#10B981',
      iconTextColor: '#FFFFFF'
    },
    {
      id: 5,
      name: '通风',
      description: '通风系统监测与管理',
      discussions: '980',
      followers: '2.7k',
      iconName: 'weather-windy',
      iconBgColor: '#06B6D4',
      iconTextColor: '#FFFFFF'
    },
    {
      id: 6,
      name: '安监',
      description: '安全监控与应急处理',
      discussions: '1.6k',
      followers: '4.5k',
      iconName: 'security',
      iconBgColor: '#F59E0B',
      iconTextColor: '#FFFFFF'
    }
  ], []);
  // 动画值
  const tabOpacity = useRef(new Animated.Value(1)).current;
  const tabScale = useRef(new Animated.Value(1)).current;
  
  // 优化的tab切换动画
  const handleTabChange = useCallback((tab) => {
    if (tab === selectedTab) return;
    
    const animationConfig = {
      duration: 150,
      useNativeDriver: true,
    };

    // 同时执行淡出淡入动画
    Animated.sequence([
      // 淡出
      Animated.parallel([
        Animated.timing(tabOpacity, { toValue: 0, ...animationConfig }),
        Animated.timing(tabScale, { toValue: 0.95, ...animationConfig }),
      ]),
      // 切换tab
      Animated.timing(tabOpacity, { toValue: 1, ...animationConfig }).start(() => {
        setUiState(prev => ({ ...prev, selectedTab: tab }));
      }),
      Animated.timing(tabScale, { toValue: 1, ...animationConfig }),
    ]).start();
  }, [selectedTab, tabOpacity, tabScale]);

  // 模拟用户最近的文件操作数据
  const recentFiles = [
    { id: 1, name: '2023年度财务报表.xlsx', type: 'excel', action: '阅览', date: '2023-12-15' },
    { id: 2, name: '产品需求文档.pdf', type: 'pdf', action: '阅览', date: '2023-12-14' },
  ];
  
  const uploadedFiles = [
    { id: 1, name: '项目进度报告.docx', type: 'word', date: '2023-12-10' },
    { id: 2, name: '会议记录.txt', type: 'text', date: '2023-12-08' },
  ];
  
  const favoriteFiles = [
    { id: 1, name: '公司规章制度.pdf', type: 'pdf', date: '2023-11-20' },
    { id: 2, name: '季度销售数据.xlsx', type: 'excel', date: '2023-11-15' },
  ];
  
  // 导航菜单动画
  const contentTranslateX = useRef(new Animated.Value(0)).current;
  
  // 切换导航菜单 (使用 useCallback 优化)
  const toggleNavigationMenu = useCallback(() => {
    setUiState(prev => {
      const newState = !prev.showNavigationMenu;
      
      // 动画效果 - 只保留平移动画
      Animated.timing(contentTranslateX, {
        toValue: newState ? 200 : 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
      
      return {
        ...prev,
        showNavigationMenu: newState
      };
    });
  }, [contentTranslateX]);

  // 过滤文件 (使用 useMemo 优化，只有依赖项变化时才重新计算)
  const filteredFiles = useMemo(() => {
    return mockFiles.filter(file => {
      // 按部门筛选
      const matchesDepartment = selectedDepartment === '全部部门' || file.department === selectedDepartment;
      
      // 按搜索关键词筛选
      const matchesSearch = searchText === '' || file.name.toLowerCase().includes(searchText.toLowerCase());
      
      return matchesDepartment && matchesSearch;
    });
  }, [selectedDepartment, searchText, mockFiles]);

  // 处理文件操作 (使用 useCallback 优化)
  const handleFileAction = useCallback((file) => {
    setUiState(prev => ({
      ...prev,
      showBottomSheet: true,
      selectedFile: file
    }));
  }, []);
  
  // 处理登录/注册 (使用 useCallback 优化)
  const handleAuth = useCallback((email, password) => {
    // 模拟登录/注册
    // 随机分配部门（实际应用中应从服务器获取）
    const randomDepartment = departments[Math.floor(Math.random() * departments.length)];
    
    // 更新状态
    setAuthState(prev => ({
      ...prev,
      isLoggedIn: true,
      userDepartment: randomDepartment
    }));
    
    setUiState(prev => ({
      ...prev,
      selectedDepartment: randomDepartment
    }));
  }, [departments]);
  
  // 切换认证模式 (使用 useCallback 优化)
  const toggleAuthMode = useCallback(() => {
    setAuthState(prev => ({
      ...prev,
      isLoginMode: !prev.isLoginMode
    }));
  }, []);
  
  // 检查用户是否对文件有操作权限 (使用 useCallback 优化)
  const hasPermission = useCallback((file) => {
    // 同一部门用户有完全权限，不同部门用户只能阅览
    return file.department === authState.userDepartment;
  }, [authState.userDepartment]);
  
  // 处理退出登录 (使用 useCallback 优化)
  const handleLogout = useCallback(() => {
    setAuthState(prev => ({
      ...prev,
      isLoggedIn: false,
      isLoginMode: true
    }));
  }, []);

  // 关闭底部弹窗 (使用 useCallback 优化)
  const closeBottomSheet = useCallback(() => {
    setUiState(prev => ({
      ...prev,
      showBottomSheet: false,
      selectedFile: null
    }));
  }, []);

  // 渲染文件项
  const renderFileItem = ({ item }) => (
    <TouchableOpacity style={styles.fileItem}>
      <View 
        style={[
          styles.fileIcon, 
          { backgroundColor: `${item.color}20` }
        ]}
      >
        <Text style={styles.fileIconText}>{item.icon}</Text>
      </View>
      <View style={styles.fileInfo}>
        <Text style={styles.fileName} numberOfLines={1}>{item.name}</Text>
        <View style={styles.fileMeta}>
          <Text style={styles.fileMetaText}>{item.modified}</Text>
          <Text style={styles.fileMetaText}>•</Text>
          <Text style={styles.fileMetaText}>{item.size}</Text>
          <Text style={styles.fileMetaText}>•</Text>
          <Text style={styles.fileMetaText}>{item.department}</Text>
        </View>
      </View>
      {hasPermission(item) && (
        <TouchableOpacity 
          style={styles.fileActions} 
          onPress={() => handleFileAction(item)}
        >
          <Text style={styles.fileActionsText}>⋮</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );



  // 使用组件化的登录/注册屏幕
  const renderAuthScreen = useCallback(() => {
    return (
      <AuthScreen
        isLoginMode={authState.isLoginMode}
        onModeChange={toggleAuthMode}
        onLogin={handleAuth}
        onRegister={handleAuth}
      />
    );
  }, [authState.isLoginMode, toggleAuthMode, handleAuth]);
  
  return (
      <SafeAreaView style={styles.container}>
        {/* 导航菜单 */}
        {showNavigationMenu && (
          <View style={styles.navigationMenu}>
            <ScrollView style={styles.navigationContent}>
              <View style={styles.navigationHeader}>
                <TouchableOpacity onPress={toggleNavigationMenu} style={styles.navigationButton}>
                  <Text style={styles.navigationIcon}>☰</Text>
                </TouchableOpacity>
                <Text style={styles.navigationHeaderTitle}>Gemini</Text>
              </View>
              <TouchableOpacity style={styles.navigationItem}>
                <Text style={styles.navigationItemIcon}>📝</Text>
                <Text style={styles.navigationItemText}>发起新对话</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}
        
        {!isLoggedIn ? (
          renderAuthScreen()
        ) : (
          <Animated.View style={[
            styles.mainContent,
            {
              transform: [{ translateX: contentTranslateX }],
            }
          ]}>
            {/* 头部区域 */}
            <View style={styles.header}>
              {/* 导航菜单按钮 */}
              {!showNavigationMenu && (
                <TouchableOpacity onPress={toggleNavigationMenu} style={styles.navigationButton}>
                  <Text style={styles.navigationIcon}>☰</Text>
                </TouchableOpacity>
              )}
              
              <Text style={styles.headerTitle}>Gemini</Text>
              
              <View style={styles.userArea}>
                <TouchableOpacity style={styles.userButton}>
                  <Text style={styles.userButtonText}>{name || '用户'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 主内容区域 */}
            <View style={styles.contentArea}>
              {/* 使用TabContent组件替代原有的tab内容实现 */}
              <TabContent 
                selectedTab={uiState.selectedTab}
                searchText={uiState.searchText}
                setSearchText={(text) => setUiState(prev => ({ ...prev, searchText: text }))}
                selectedDepartment={uiState.selectedDepartment}
                onDepartmentChange={(department) => setUiState(prev => ({ ...prev, selectedDepartment: department }))}
                onFileAction={handleFileAction}
                filteredFiles={filteredFiles}
                userDepartment={authState.userDepartment}
              />
            </View>

            {/* 底部导航栏 */}
            <BottomNav 
              selectedTab={uiState.selectedTab}
              onTabChange={handleTabChange}
            />
          </Animated.View>
        )}
        <StatusBar style="dark" />
      </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  // 登录/注册界面样式
  authContainer: {
    flex: 1,
  },
  gradientBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#3B82F6',
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  authCard: {
    margin: 24,
    padding: 32,
    marginTop: '20%',
    backgroundColor: 'white',
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 15,
  },
  authTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
    textAlign: 'center',
  },
  authSubtitle: {
    fontSize: 16,
    color: '#9CA3AF',
    marginBottom: 32,
    textAlign: 'center',
  },
  inputContainer: {
    marginBottom: 20,
  },
  input: {
    width: '100%',
    padding: 16,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    fontSize: 16,
    color: '#1F2937',
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
  },
  passwordInput: {
    flex: 1,
    padding: 16,
    fontSize: 16,
    color: '#1F2937',
  },
  eyeIcon: {
    padding: 16,
  },
  eyeIconText: {
    fontSize: 20,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  authButton: {
    backgroundColor: '#3B82F6',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  authButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  modeSwitch: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  modeSwitchText: {
    color: '#9CA3AF',
    fontSize: 14,
  },
  modeSwitchLink: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  dividerText: {
    marginHorizontal: 16,
    color: '#9CA3AF',
    fontSize: 14,
  },
  socialButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  socialButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    marginHorizontal: 4,
  },
  socialIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  socialText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1F2937',
  },
  // 用户信息栏
  userHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#4F46E5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  avatarText: {
    fontSize: 22,
    color: 'white',
    fontWeight: '700',
  },
  userName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  userEmail: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  userDepartmentText: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '500',
  },
  logoutButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  logoutText: {
    fontSize: 14,
    color: '#EF4444',
    fontWeight: '600',
  },
  // 头部区域
  header: {
    padding: 24,
    backgroundColor: '#F9FAFB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
    
  // 导航按钮
  navigationButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E5E7EB',
    borderRadius: 8,
  },
  
  navigationIcon: {
    fontSize: 20,
    color: '#1F2937',
  },
    
  // 主内容区域
  mainContent: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    zIndex: 1,
  },
    
  // 导航菜单
  navigationMenu: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 200,
    height: '100%',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
    zIndex: 1000,
  },
    
  navigationContent: {
    flex: 1,
  },
  
  navigationHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  
  navigationHeaderTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  
  navigationItem: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  
  navigationItemIcon: {
    fontSize: 20,
    color: '#1F2937',
  },
  
  navigationItemText: {
    fontSize: 16,
    color: '#1F2937',
  },
  navigationFileItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    marginBottom: 8,
  },
  
  navigationFileName: {
    fontSize: 14,
    color: '#374151',
    flex: 1,
  },
  
  navigationFileDate: {
    fontSize: 12,
    color: '#6B7280',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  
  // 用户区域
  userArea: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userButton: {
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  userButtonText: {
    color: '#1F2937',
    fontSize: 14,
  },
    
  // 主内容区域
  contentArea: {
    flex: 1,
    padding: 24,
  },
  welcomeSection: {
    marginBottom: 32,
  },
  welcomeText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  questionText: {
    fontSize: 16,
    color: '#6B7280',
  },
  quickActions: {
    flexDirection: 'column',
    gap: 16,
  },
  actionButton: {
    backgroundColor: '#F3F4F6',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  actionButtonIcon: {
    fontSize: 24,
  },
  actionButtonText: {
    fontSize: 16,
    color: '#1F2937',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  searchIcon: {
    fontSize: 16,
    color: '#9CA3AF',
    marginRight: 8,
  },
  searchBar: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 14,
    color: '#1F2937',
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  // 分类标签
  chipContainer: {
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  chipContainerContent: {
    paddingRight: 24,
  },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 24,
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  chipPrimary: {
    backgroundColor: '#4F46E5',
  },
  chipSecondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  chipPrimaryText: {
    color: '#FFFFFF',
  },
  chipSecondaryText: {
    color: '#6B7280',
  },

  // 文件列表
  fileListContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    marginHorizontal: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  fileList: {
    flex: 1,
  },
  fileListContent: {
    paddingVertical: 8,
  },
  fileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
  },
  fileItemSeparator: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginHorizontal: 20,
  },
  fileIcon: {
    width: 56,
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  fileIconText: {
    fontSize: 24,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  fileMetaText: {
    fontSize: 13,
    color: '#6B7280',
  },
  fileActions: {
    padding: 8,
  },
  fileActionsText: {
    fontSize: 20,
    color: '#6B7280',
  },
  // 悬浮按钮
  fab: {
    position: 'absolute',
    bottom: 100,
    right: 24,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#4F46E5',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  fabText: {
    fontSize: 32,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  // 底部导航
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  navItem: {
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
  },
  navItemActive: {
    backgroundColor: '#F9FAFB',
  },
  navItemIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  navItemLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#9CA3AF',
  },
  navItemLabelActive: {
    color: '#3B82F6',
  },
  // 底部弹窗
  bottomSheetOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 24,
  },
  sheetHandleContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  sheetHandle: {
    width: 48,
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 9999,
  },
  sheetAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  sheetActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetActionIconText: {
    fontSize: 20,
  },
  sheetActionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
  },
  sheetActionDangerText: {
    color: '#EF4444',
  },
  // Tab内容样式
  tabContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  tabTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  tabDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 20,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 15,
    alignSelf: 'flex-start',
  },
  professionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 10,
  },
  professionCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  professionIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  professionCardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  professionCardDescription: {
    fontSize: 14,
    color: '#6B7280',
  },
  // 搜索栏样式
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 20,
    width: '100%',
  },
  searchIcon: {
    fontSize: 20,
    color: '#9CA3AF',
    marginRight: 10,
  },
  professionIcon: {
    fontSize: 24,
    color: '#FFFFFF',
  },
  sheetAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  sheetActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetActionIconText: {
    fontSize: 20,
  },
  sheetActionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
  },
  sheetActionDangerText: {
    color: '#EF4444',
  },
  // Tab内容样式
  tabContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  tabTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  tabDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 20,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 15,
    alignSelf: 'flex-start',
  },
  professionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 10,
  },
  professionCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  professionIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  professionCardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  professionCardDescription: {
    fontSize: 14,
    color: '#6B7280',
  },
  // 搜索栏样式
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 20,
    width: '100%',
  },
  searchIcon: {
    fontSize: 20,
    color: '#9CA3AF',
    marginRight: 10,
  },
  professionIcon: {
    fontSize: 24,
    color: '#FFFFFF',
  },
});