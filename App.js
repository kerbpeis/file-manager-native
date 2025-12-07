import React, { useState, useRef, useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  ScrollView,
  FlatList,
  Animated,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

// 部门列表
const departments = ['技术部', '产品部', '市场部', '设计部'];

// 模拟文件数据
const mockFiles = [
  {
    id: 1,
    name: '项目文档.pdf',
    type: 'pdf',
    size: '3.5 MB',
    modified: '2分钟前',
    icon: '📄',
    color: '#F97316',
    department: '技术部'
  },
  {
    id: 2,
    name: '产品设计稿.fig',
    type: 'fig',
    size: '12.8 MB',
    modified: '1小时前',
    icon: '🎨',
    color: '#A855F7',
    department: '设计部'
  },
  {
    id: 3,
    name: '会议记录.docx',
    type: 'docx',
    size: '1.2 MB',
    modified: '昨天',
    icon: '📝',
    color: '#3B82F6',
    department: '产品部'
  },
  {
    id: 4,
    name: '照片.jpg',
    type: 'jpg',
    size: '5.6 MB',
    modified: '3天前',
    icon: '🖼️',
    color: '#10B981',
    department: '市场部'
  },
  {
    id: 5,
    name: '演示视频.mp4',
    type: 'mp4',
    size: '45.2 MB',
    modified: '1周前',
    icon: '🎬',
    color: '#EF4444',
    department: '市场部'
  },
  {
    id: 6,
    name: '技术文档.md',
    type: 'md',
    size: '8.9 MB',
    modified: '2周前',
    icon: '💻',
    color: '#3B82F6',
    department: '技术部'
  },
  {
    id: 7,
    name: '代码文件.js',
    type: 'js',
    size: '0.8 MB',
    modified: '1个月前',
    icon: '💻',
    color: '#3B82F6',
    department: '技术部'
  },
  {
    id: 8,
    name: '市场调研.xlsx',
    type: 'xlsx',
    size: '2.4 MB',
    modified: '1个月前',
    icon: '📊',
    color: '#10B981',
    department: '市场部'
  },
  {
    id: 9,
    name: '产品需求.docx',
    type: 'docx',
    size: '1.5 MB',
    modified: '1周前',
    icon: '📝',
    color: '#3B82F6',
    department: '产品部'
  },
  {
    id: 10,
    name: 'UI设计稿.fig',
    type: 'fig',
    size: '15.2 MB',
    modified: '3天前',
    icon: '🎨',
    color: '#A855F7',
    department: '设计部'
  }
];

export default function App() {
  // 登录/注册状态
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  
  // 用户部门信息
  const [userDepartment, setUserDepartment] = useState('财务部'); // 修改为财务部
  const [selectedDepartment, setSelectedDepartment] = useState('全部部门'); // 修改为全部部门
  
  // 应用状态
  const [showBottomSheet, setShowBottomSheet] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNavigationMenu, setShowNavigationMenu] = useState(false);
  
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
  
  // 动画值
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const contentScale = useRef(new Animated.Value(1)).current;
  const contentTranslateX = useRef(new Animated.Value(0)).current;
  
  // 切换导航菜单
  const toggleNavigationMenu = useCallback(() => {
    const newState = !showNavigationMenu;
    setShowNavigationMenu(newState);
    
    // 动画效果 - 只保留平移动画
    Animated.timing(contentTranslateX, {
      toValue: newState ? 200 : 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [showNavigationMenu, contentTranslateX]);

  // 过滤文件
  const filteredFiles = mockFiles.filter(file => {
    // 按部门筛选
    const matchesDepartment = selectedDepartment === '全部部门' || file.department === selectedDepartment;
    
    // 按搜索关键词筛选
    const matchesSearch = searchQuery === '' || file.name.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesDepartment && matchesSearch;
  });

  // 处理文件操作
  const handleFileAction = (file) => {
    setSelectedFile(file);
    setShowBottomSheet(true);
  };
  
  // 登录/注册功能
  const validateForm = () => {
    let isValid = true;
    
    // 验证邮箱
    if (!email || !email.includes('@')) {
      setEmailError('请输入有效的邮箱地址');
      isValid = false;
    } else {
      setEmailError('');
    }
    
    // 验证密码
    if (!password || password.length < 6) {
      setPasswordError('密码长度不能少于6位');
      isValid = false;
    } else {
      setPasswordError('');
    }
    
    return isValid;
  };
  
  const handleAuth = () => {
    if (validateForm()) {
      // 随机分配部门（实际应用中应从服务器获取）
      const randomDepartment = departments[Math.floor(Math.random() * departments.length)];
      setUserDepartment(randomDepartment);
      setSelectedDepartment(randomDepartment);
      
      // 执行登录/注册动画
      Animated.sequence([
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1.1,
            duration: 300,
            useNativeDriver: true,
          }),
        ]),
        Animated.delay(100),
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => {
        setIsLoggedIn(true);
      });
    }
  };
  
  const toggleAuthMode = () => {
    setIsLoginMode(!isLoginMode);
    setEmail('');
    setPassword('');
    setName('');
    setEmailError('');
    setPasswordError('');
  };
  
  // 检查用户是否对文件有操作权限
  const hasPermission = (file) => {
    // 同一部门用户有完全权限，不同部门用户只能阅览
    return file.department === userDepartment;
  };
  
  const handleLogout = () => {
    setIsLoggedIn(false);
    setIsLoginMode(true);
  };

  // 关闭底部弹窗
  const closeBottomSheet = () => {
    setShowBottomSheet(false);
    setSelectedFile(null);
  };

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



  // 渲染登录/注册界面
  const renderAuthScreen = () => (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.authContainer}
    >
      <StatusBar style="light" />
      
      {/* 渐变背景 */}
      <View style={styles.gradientBackground}>
        <View style={styles.gradientOverlay} />
      </View>
      
      {/* 登录/注册表单 */}
      <Animated.View 
        style={[
          styles.authCard,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <Text style={styles.authTitle}>
          {isLoginMode ? '欢迎回来' : '创建账户'}
        </Text>
        
        <Text style={styles.authSubtitle}>
          {isLoginMode ? '登录以访问您的文件' : '加入我们，开始管理您的文件'}
        </Text>
        
        {/* 姓名输入（仅注册） */}
        {!isLoginMode && (
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="姓名"
              placeholderTextColor="#9CA3AF"
              value={name}
              onChangeText={setName}
            />
          </View>
        )}
        
        {/* 邮箱输入 */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="邮箱"
            placeholderTextColor="#9CA3AF"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
          {emailError ? (
            <Text style={styles.errorText}>{emailError}</Text>
          ) : null}
        </View>
        
        {/* 密码输入 */}
        <View style={styles.inputContainer}>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="密码"
              placeholderTextColor="#9CA3AF"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeIcon}
            >
              <Text style={styles.eyeIconText}>
                {showPassword ? '👁️' : '👁️‍🗨️'}
              </Text>
            </TouchableOpacity>
          </View>
          {passwordError ? (
            <Text style={styles.errorText}>{passwordError}</Text>
          ) : null}
        </View>
        
        {/* 登录/注册按钮 */}
        <TouchableOpacity 
          style={styles.authButton}
          onPress={handleAuth}
        >
          <Text style={styles.authButtonText}>
            {isLoginMode ? '登录' : '注册'}
          </Text>
        </TouchableOpacity>
        
        {/* 切换模式 */}
        <View style={styles.modeSwitch}>
          <Text style={styles.modeSwitchText}>
            {isLoginMode ? '还没有账户？' : '已有账户？'}
          </Text>
          <TouchableOpacity onPress={toggleAuthMode}>
            <Text style={styles.modeSwitchLink}>
              {isLoginMode ? '立即注册' : '立即登录'}
            </Text>
          </TouchableOpacity>
        </View>
        
        {/* 分隔线 */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>或</Text>
          <View style={styles.dividerLine} />
        </View>
        
        {/* 社交媒体登录 */}
        <View style={styles.socialButtons}>
          <TouchableOpacity style={styles.socialButton}>
            <Text style={styles.socialIcon}>📱</Text>
            <Text style={styles.socialText}>Apple</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.socialButton}>
            <Text style={styles.socialIcon}>🔵</Text>
            <Text style={styles.socialText}>Facebook</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.socialButton}>
            <Text style={styles.socialIcon}>🟢</Text>
            <Text style={styles.socialText}>Google</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
  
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
              <View style={styles.welcomeSection}>
                <Text style={styles.welcomeText}>{name}，你好</Text>
                <Text style={styles.questionText}>需要我为你做些什么？</Text>
              </View>
              
              <View style={styles.quickActions}>
                <TouchableOpacity style={styles.actionButton}>
                  <Text style={styles.actionButtonIcon}>🍌</Text>
                  <Text style={styles.actionButtonText}>制作图片</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.actionButton}>
                  <Text style={styles.actionButtonText}>随便写点什么</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.actionButton}>
                  <Text style={styles.actionButtonText}>构思想法</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.actionButton}>
                  <Text style={styles.actionButtonText}>Deep Research</Text>
                </TouchableOpacity>
              </View>
            </View>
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
});