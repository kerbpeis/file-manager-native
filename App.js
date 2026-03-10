import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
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
  ActivityIndicator,
  Dimensions
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius, shadows } from './constants/theme';

// 导入自定义组件
import AuthScreen from './components/AuthScreen';
import TabContent from './components/TabContent';
import BottomNav from './components/BottomNav';
import DepartmentPage from './components/DepartmentPage';
import AttendancePage from './components/AttendancePage';
import SectionRoomPage from './components/SectionRoomPage';
import KnowledgePointDetailPage from './components/KnowledgePointDetailPage';
import SocialPage from './components/SocialPage';
import PostDetailPage from './components/PostDetailPage';
import VisualizationTestPage from './components/VisualizationTestPage'; // 可视化测试页面

// 导入模拟数据
import { professions } from './data/mockData';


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
    userDepartment: '生产技术部',
    userSection: '采煤管理室',
    userPermissions: {
      departments: {
        '生产技术部': ['view', 'upload', 'download', 'modify', 'delete'],
        '技术部': ['view', 'download'],
        '产品部': ['view', 'download'],
        '市场部': ['view', 'download'],
        '设计部': ['view', 'download']
      }
    }
  });
  
  // 应用界面状态
  const [uiState, setUiState] = useState({
    showBottomSheet: false,
    selectedFile: null,
    showNavigationMenu: false,
    selectedTab: 'community',
    searchText: '',
    showDepartmentPage: false,
    selectedProfession: null,
    showAttendancePage: false,
    showSectionRoomPage: false,
    selectedDepartment: null,
    showKnowledgePointDetail: false,
    selectedKnowledgePoint: null,
    showSocialPage: false,
    showPostDetail: false,
    selectedPostId: null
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
    userDepartment,
    userSection,
    userPermissions
  } = authState;
  
  const {
    showBottomSheet,
    selectedFile,
    showNavigationMenu,
    selectedTab,
    searchText,
    showDepartmentPage,
    selectedProfession,
    showAttendancePage,
    showSectionRoomPage,
    selectedDepartment,
    showKnowledgePointDetail,
    selectedKnowledgePoint,
    showSocialPage,
    showPostDetail,
    selectedPostId
  } = uiState;
  // 使用导入的专业分类数据
  // 动画值
  const tabOpacity = useRef(new Animated.Value(1)).current;
  const tabScale = useRef(new Animated.Value(1)).current;
  
  // 页面切换动画值
  const departmentPageOpacity = useRef(new Animated.Value(0)).current;
  const departmentPageTranslateX = useRef(new Animated.Value(100)).current;
  const sectionRoomPageOpacity = useRef(new Animated.Value(0)).current;
  const sectionRoomPageTranslateX = useRef(new Animated.Value(100)).current;
  const knowledgePointDetailOpacity = useRef(new Animated.Value(0)).current;
  const knowledgePointDetailTranslateX = useRef(new Animated.Value(100)).current;
  
  // 优化的tab切换动画
  const handleTabChange = useCallback((tab) => {
    if (tab === selectedTab) return;
    
    // 立即更新状态以确保页面切换
    setUiState(prev => ({ 
      ...prev, 
      selectedTab: tab,
      showDepartmentPage: false,
      showAttendancePage: false,
      showSectionRoomPage: false,
      selectedDepartment: null
    }));
    
    const animationConfig = {
      duration: 150,
      useNativeDriver: false,
    };

    // 执行淡入动画
    Animated.parallel([
      Animated.timing(tabOpacity, { toValue: 1, ...animationConfig }),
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
  const menuOpacity = useRef(new Animated.Value(0)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  
  // 切换导航菜单 (使用 useCallback 优化)
  const toggleNavigationMenu = useCallback(() => {
    setUiState(prev => {
      const newState = !prev.showNavigationMenu;
      // 优化导航栏宽度，更适合移动设备
      const screenWidth = Dimensions.get('window').width;
      const menuWidth = Math.min(260, screenWidth * 0.75);
      
      // 动画效果 - 平移动画 + 透明度动画
      Animated.parallel([
        Animated.timing(contentTranslateX, {
          toValue: newState ? menuWidth : 0,
          duration: 250,
          useNativeDriver: false,
        }),
        Animated.timing(menuOpacity, {
          toValue: newState ? 1 : 0,
          duration: 200,
          useNativeDriver: false,
        }),
        Animated.timing(overlayOpacity, {
          toValue: newState ? 1 : 0,
          duration: 200,
          useNativeDriver: false,
        })
      ]).start();
      
      return {
        ...prev,
        showNavigationMenu: newState
      };
    });
  }, [contentTranslateX, menuOpacity, overlayOpacity]);



  // 文件过滤功能已移除

  // 处理文件操作已移除
  
  // 处理专业点击
  const handleProfessionPress = useCallback((profession) => {
    console.log('=== 点击了专业 ===');
    console.log('专业信息:', profession);
    setUiState(prev => ({
      ...prev,
      showDepartmentPage: true,
      selectedProfession: profession
    }));
    console.log('已设置 showDepartmentPage 为 true');
    
    // 重置动画值
    departmentPageOpacity.setValue(0);
    departmentPageTranslateX.setValue(100);
    
    // 执行进入动画
    Animated.parallel([
      Animated.timing(departmentPageOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(departmentPageTranslateX, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [departmentPageOpacity, departmentPageTranslateX]);

  // 返回社区页面
  const handleBackToCommunity = useCallback(() => {
    // 执行退出动画
    Animated.parallel([
      Animated.timing(departmentPageOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(departmentPageTranslateX, {
        toValue: -100,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // 动画完成后更新状态
      setUiState(prev => ({
        ...prev,
        showDepartmentPage: false,
        selectedProfession: null
      }));
    });
  }, [departmentPageOpacity, departmentPageTranslateX]);

  // 处理考勤页面显示
  const handleShowAttendance = useCallback(() => {
    setUiState(prev => ({
      ...prev,
      showAttendancePage: true,
      showNavigationMenu: false
    }));
    
    // 重置导航菜单动画值
    Animated.parallel([
      Animated.timing(contentTranslateX, {
        toValue: 0,
        duration: 250,
        useNativeDriver: false,
      }),
      Animated.timing(menuOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }),
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      })
    ]).start(() => {
      // 动画完成后确保状态正确更新
      contentTranslateX.setValue(0);
      menuOpacity.setValue(0);
      overlayOpacity.setValue(0);
    });
  }, [contentTranslateX, menuOpacity, overlayOpacity]);

  // 处理考勤页面返回
  const handleBackFromAttendance = useCallback(() => {
    setUiState(prev => ({
      ...prev,
      showAttendancePage: false
    }));
  }, []);
  
  // 处理科室点击事件，导航到资料室页面
  const handleDepartmentPress = useCallback((department) => {
    setUiState(prev => ({
      ...prev,
      showSectionRoomPage: true,
      selectedDepartment: department
    }));
    
    // 重置动画值
    sectionRoomPageOpacity.setValue(0);
    sectionRoomPageTranslateX.setValue(100);
    
    // 执行进入动画
    Animated.parallel([
      Animated.timing(sectionRoomPageOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(sectionRoomPageTranslateX, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [sectionRoomPageOpacity, sectionRoomPageTranslateX]);
  
  // 处理资料室页面返回
  const handleBackFromSectionRoom = useCallback(() => {
    // 执行退出动画
    Animated.parallel([
      Animated.timing(sectionRoomPageOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(sectionRoomPageTranslateX, {
        toValue: -100,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // 动画完成后更新状态
      setUiState(prev => ({
        ...prev,
        showSectionRoomPage: false,
        selectedDepartment: null
      }));
    });
  }, [sectionRoomPageOpacity, sectionRoomPageTranslateX]);
  
  // 处理知识点点击事件，导航到知识点详情页面
  const handleKnowledgePointPress = useCallback((knowledgePoint, onUpdateKnowledgePoint, sectionInfo = null) => {
    setUiState(prev => ({
      ...prev,
      showKnowledgePointDetail: true,
      selectedKnowledgePoint: knowledgePoint,
      onUpdateKnowledgePoint: onUpdateKnowledgePoint,
      knowledgePointSectionInfo: sectionInfo
    }));
    
    // 重置动画值
    knowledgePointDetailOpacity.setValue(0);
    knowledgePointDetailTranslateX.setValue(100);
    
    // 执行进入动画
    Animated.parallel([
      Animated.timing(knowledgePointDetailOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(knowledgePointDetailTranslateX, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [knowledgePointDetailOpacity, knowledgePointDetailTranslateX]);
  
  // 处理知识点详情页面返回
  const handleBackFromKnowledgePoint = useCallback(() => {
    // 执行退出动画
    Animated.parallel([
      Animated.timing(knowledgePointDetailOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(knowledgePointDetailTranslateX, {
        toValue: -100,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // 动画完成后更新状态
      setUiState(prev => ({
        ...prev,
        showKnowledgePointDetail: false,
        selectedKnowledgePoint: null
      }));
    });
  }, [knowledgePointDetailOpacity, knowledgePointDetailTranslateX]);
  
  // 处理社交页面显示
  const handleShowSocial = useCallback(() => {
    setUiState(prev => ({
      ...prev,
      showSocialPage: true,
      showNavigationMenu: false
    }));
  }, []);
  
  // 处理社交页面返回
  const handleBackFromSocial = useCallback(() => {
    setUiState(prev => ({
      ...prev,
      showSocialPage: false
    }));
  }, []);
  
  // 处理帖子详情页面显示
  const handleShowPostDetail = useCallback((postId) => {
    setUiState(prev => ({
      ...prev,
      showPostDetail: true,
      selectedPostId: postId
    }));
  }, []);
  
  // 处理帖子详情页面返回
  const handleBackFromPostDetail = useCallback(() => {
    setUiState(prev => ({
      ...prev,
      showPostDetail: false,
      selectedPostId: null
    }));
  }, []);
  
  // 处理登录/注册 (使用 useCallback 优化)
  const handleAuth = useCallback((email, password) => {
    // 模拟登录/注册，移除部门分配功能
    setAuthState(prev => ({
      ...prev,
      isLoggedIn: true
    }));
  }, []);
  
  // 切换认证模式 (使用 useCallback 优化)
  const toggleAuthMode = useCallback(() => {
    setAuthState(prev => ({
      ...prev,
      isLoginMode: !prev.isLoginMode
    }));
  }, []);
  
  // 文件权限检查功能
  const checkFilePermission = useCallback((department, action) => {
    if (!userPermissions || !userPermissions.departments) {
      return false;
    }
    const departmentPermissions = userPermissions.departments[department];
    return departmentPermissions ? departmentPermissions.includes(action) : false;
  }, [userPermissions]);
  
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

  // 文件项渲染功能已移除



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
      <View style={styles.container}>
        {/* 导航菜单遮罩层 */}
        {showNavigationMenu && (
          <TouchableOpacity 
            style={styles.navigationOverlay}
            onPress={() => {
              // 确保在点击遮罩层时，动画能够正确重置主内容区域
              setUiState(prev => ({
                ...prev,
                showNavigationMenu: false
              }));
              // 手动触发动画重置，确保主内容区域完全恢复
              const screenWidth = Dimensions.get('window').width;
              const menuWidth = Math.min(260, screenWidth * 0.75);
              Animated.parallel([
                Animated.timing(contentTranslateX, {
                  toValue: 0,
                  duration: 250,
                  useNativeDriver: false,
                }),
                Animated.timing(menuOpacity, {
                  toValue: 0,
                  duration: 200,
                  useNativeDriver: false,
                }),
                Animated.timing(overlayOpacity, {
                  toValue: 0,
                  duration: 200,
                  useNativeDriver: false,
                })
              ]).start(() => {
                // 动画完成后确保状态正确更新
                contentTranslateX.setValue(0);
                menuOpacity.setValue(0);
                overlayOpacity.setValue(0);
              });
            }}
            activeOpacity={1}
          >
            <Animated.View style={[
              styles.navigationOverlayInner,
              { opacity: overlayOpacity }
            ]} />
          </TouchableOpacity>
        )}
        
        {/* 导航菜单 */}
        {showNavigationMenu && (
          <Animated.View style={[
            styles.navigationMenu,
            { 
              opacity: menuOpacity,
              width: Math.min(260, Dimensions.get('window').width * 0.75)
            }
          ]}>
            {/* 使用TouchableOpacity包裹整个导航菜单内容，实现点击任意地方关闭菜单 */}
            <TouchableOpacity 
              activeOpacity={1} 
              onPress={() => {
                // 确保在点击导航菜单内部时，动画能够正确重置主内容区域
                setUiState(prev => ({
                  ...prev,
                  showNavigationMenu: false
                }));
                // 手动触发动画重置，确保主内容区域完全恢复
                Animated.parallel([
                  Animated.timing(contentTranslateX, {
                    toValue: 0,
                    duration: 250,
                    useNativeDriver: false,
                  }),
                  Animated.timing(menuOpacity, {
                    toValue: 0,
                    duration: 200,
                    useNativeDriver: false,
                  }),
                  Animated.timing(overlayOpacity, {
                    toValue: 0,
                    duration: 200,
                    useNativeDriver: false,
                  })
                ]).start(() => {
                  // 动画完成后确保状态正确更新
                  contentTranslateX.setValue(0);
                  menuOpacity.setValue(0);
                  overlayOpacity.setValue(0);
                });
              }}
              style={styles.navigationTouchWrapper}
            >
              <ScrollView 
                style={styles.navigationContent} 
                showsVerticalScrollIndicator={false}
              >
              <View style={styles.navigationHeader}>
                <TouchableOpacity 
                  onPress={() => {
                    // 确保在点击关闭按钮时，动画能够正确重置主内容区域
                    setUiState(prev => ({
                      ...prev,
                      showNavigationMenu: false
                    }));
                    // 手动触发动画重置，确保主内容区域完全恢复
                    Animated.parallel([
                      Animated.timing(contentTranslateX, {
                        toValue: 0,
                        duration: 250,
                        useNativeDriver: false,
                      }),
                      Animated.timing(menuOpacity, {
                        toValue: 0,
                        duration: 200,
                        useNativeDriver: false,
                      }),
                      Animated.timing(overlayOpacity, {
                        toValue: 0,
                        duration: 200,
                        useNativeDriver: false,
                      })
                    ]).start(() => {
                      // 动画完成后确保状态正确更新
                      contentTranslateX.setValue(0);
                      menuOpacity.setValue(0);
                      overlayOpacity.setValue(0);
                    });
                  }} 
                  style={styles.navigationButton}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons name="close" size={24} color="#111827" />
                </TouchableOpacity>
                <Text style={styles.navigationHeaderTitle}>Gemini</Text>
              </View>
              
              {/* 用户信息 */}
              <View style={styles.navigationUserInfo}>
                <View style={styles.navigationAvatar}>
                  <Text style={styles.navigationAvatarText}>张</Text>
                </View>
                <View style={styles.navigationUserDetails}>
                  <Text style={styles.navigationUserName}>张三</Text>
                  <Text style={styles.navigationUserEmail}>zhangsan@example.com</Text>
                </View>
              </View>
              
              {/* 社交功能 */}
              <TouchableOpacity 
                style={styles.navigationItem} 
                onPress={(event) => {
                  // 阻止事件冒泡，确保导航项点击事件正常工作
                  event.stopPropagation();
                  handleShowSocial();
                }}
                activeOpacity={0.7}
              >
                <View style={styles.navigationItemIconContainer}>
                  <MaterialCommunityIcons name="forum-outline" size={24} color="#3B82F6" style={styles.navigationItemIcon} />
                </View>
                <Text style={[styles.navigationItemText, { color: '#3B82F6', fontWeight: '600' }]}>社区论坛</Text>
              </TouchableOpacity>
              
              {/* 考勤功能 */}
              <TouchableOpacity 
                style={styles.navigationItem} 
                onPress={(event) => {
                  // 阻止事件冒泡，确保导航项点击事件正常工作
                  event.stopPropagation();
                  handleShowAttendance();
                }}
                activeOpacity={0.7}
              >
                <View style={styles.navigationItemIconContainer}>
                  <MaterialCommunityIcons name="account-circle-outline" size={24} color="#3B82F6" style={styles.navigationItemIcon} />
                </View>
                <Text style={[styles.navigationItemText, { color: '#3B82F6', fontWeight: '600' }]}>考勤管理</Text>
              </TouchableOpacity>
              
              {/* 快捷功能 */}
              <View style={styles.navigationSection}>
                <Text style={styles.navigationSectionTitle}>快捷功能</Text>
                <TouchableOpacity 
                  style={styles.navigationItem} 
                  activeOpacity={0.7}
                  onPress={(event) => {
                    event.stopPropagation();
                    // 这里可以添加发起新对话的逻辑
                  }}
                >
                  <View style={styles.navigationItemIconContainer}>
                    <MaterialCommunityIcons name="message-text-outline" size={24} color="#6B7280" style={styles.navigationItemIcon} />
                  </View>
                  <Text style={styles.navigationItemText}>发起新对话</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.navigationItem} 
                  activeOpacity={0.7}
                  onPress={(event) => {
                    event.stopPropagation();
                    // 这里可以添加工作日志的逻辑
                  }}
                >
                  <View style={styles.navigationItemIconContainer}>
                    <MaterialCommunityIcons name="calendar-outline" size={24} color="#6B7280" style={styles.navigationItemIcon} />
                  </View>
                  <Text style={styles.navigationItemText}>工作日志</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.navigationItem} 
                  activeOpacity={0.7}
                  onPress={(event) => {
                    event.stopPropagation();
                    // 这里可以添加统计分析的逻辑
                  }}
                >
                  <View style={styles.navigationItemIconContainer}>
                    <MaterialCommunityIcons name="chart-bar" size={24} color="#6B7280" style={styles.navigationItemIcon} />
                  </View>
                  <Text style={styles.navigationItemText}>统计分析</Text>
                </TouchableOpacity>
              </View>
              
              <View style={styles.navigationSection}>
                <Text style={styles.navigationSectionTitle}>设置</Text>
                <TouchableOpacity 
                  style={styles.navigationItem} 
                  activeOpacity={0.7}
                  onPress={(event) => {
                    event.stopPropagation();
                    // 这里可以添加账户设置的逻辑
                  }}
                >
                  <View style={styles.navigationItemIconContainer}>
                    <MaterialCommunityIcons name="cog-outline" size={24} color="#6B7280" style={styles.navigationItemIcon} />
                  </View>
                  <Text style={styles.navigationItemText}>账户设置</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.navigationItem} 
                  activeOpacity={0.7}
                  onPress={(event) => {
                    event.stopPropagation();
                    // 这里可以添加帮助中心的逻辑
                  }}
                >
                  <View style={styles.navigationItemIconContainer}>
                    <MaterialCommunityIcons name="help-circle-outline" size={24} color="#6B7280" style={styles.navigationItemIcon} />
                  </View>
                  <Text style={styles.navigationItemText}>帮助中心</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.navigationItem} 
                  onPress={(event) => {
                    event.stopPropagation();
                    handleLogout();
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.navigationItemIconContainer, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}>
                    <MaterialCommunityIcons name="logout" size={24} color="#EF4444" style={styles.navigationItemIcon} />
                  </View>
                  <Text style={[styles.navigationItemText, { color: '#EF4444' }]}>退出登录</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
            </TouchableOpacity>
          </Animated.View>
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
            {/* 顶部导航栏 - 仅在非DepartmentPage时显示 */}
            {!showDepartmentPage && (
              <View style={styles.topNavBar}>
                <TouchableOpacity 
                  style={styles.menuButton} 
                  onPress={() => {
                    // 确保在点击菜单按钮时，动画能够正确执行
                    setUiState(prev => {
                      const newState = !prev.showNavigationMenu;
                      // 优化导航栏宽度，更适合移动设备
                      const menuWidth = Math.min(260, Dimensions.get('window').width * 0.75);
                      
                      // 动画效果 - 平移动画 + 透明度动画
                      Animated.parallel([
                        Animated.timing(contentTranslateX, {
                          toValue: newState ? menuWidth : 0,
                          duration: 250,
                          useNativeDriver: false,
                        }),
                        Animated.timing(menuOpacity, {
                          toValue: newState ? 1 : 0,
                          duration: 200,
                          useNativeDriver: false,
                        }),
                        Animated.timing(overlayOpacity, {
                          toValue: newState ? 1 : 0,
                          duration: 200,
                          useNativeDriver: false,
                        })
                      ]).start();
                      
                      return {
                        ...prev,
                        showNavigationMenu: newState
                      };
                    });
                  }}
                >
                  <MaterialCommunityIcons name="menu" size={24} color="#1F2937" />
                </TouchableOpacity>
                <Text style={styles.topNavTitle}>
                  {showSectionRoomPage ? selectedDepartment : selectedTab === 'community' ? '社区' : selectedTab === 'private' ? '我的' : 'Gemini'}
                </Text>
                <View style={styles.topNavRight}>
                  <MaterialCommunityIcons name="bell-outline" size={24} color="#6B7280" />
                </View>
              </View>
            )}
            
            {/* 主内容区域 */}
            <View style={styles.contentArea}>
              {showAttendancePage ? (
                <AttendancePage 
                  onBack={handleBackFromAttendance} 
                  onMenuPress={toggleNavigationMenu}
                />
              ) : showKnowledgePointDetail ? (
                <KnowledgePointDetailPage 
                  knowledgePoint={selectedKnowledgePoint}
                  onBack={handleBackFromKnowledgePoint}
                  userSection={uiState.knowledgePointSectionInfo || { department: userSection, profession: selectedProfession || userSection }}
                  onUpdateKnowledgePoint={uiState.onUpdateKnowledgePoint}
                />
              ) : showSectionRoomPage ? (
                <SectionRoomPage 
                 profession={selectedProfession}
                  department={selectedDepartment}
                  onBack={handleBackFromSectionRoom}
                  userDepartment={userDepartment}
                  userSection={userSection}
                  onKnowledgePointPress={handleKnowledgePointPress}
                  onUpdateKnowledgePoint={(updatedKnowledgePoint) => {
                   console.log('收到知识点更新:', updatedKnowledgePoint);
                  }}
                />
              ) : uiState.showVisualizationTest ? (
                <VisualizationTestPage />
              ) : showDepartmentPage ? (
                <DepartmentPage 
                 profession={selectedProfession}
                  onBack={handleBackToCommunity}
                  onDepartmentPress={handleDepartmentPress}
                  userDepartment={userDepartment}
                  userSection={userSection}
                  checkFilePermission={checkFilePermission}
                />
              ) : showSocialPage ? (
                <SocialPage 
                  onBack={handleBackFromSocial}
                  onPostPress={handleShowPostDetail}
                />
              ) : showPostDetail ? (
                <PostDetailPage 
                 postId={selectedPostId}
                  onBack={handleBackFromPostDetail}
                />
              ) : (
                /* 使用TabContent组件替代原有的tab内容实现 */
                <TabContent 
                  selectedTab={selectedTab}
                  searchText={searchText}
                  setSearchText={(text) => setUiState(prev => ({ ...prev, searchText: text }))}
                  onProfessionPress={handleProfessionPress}
                />
              )}
            </View>

            {/* 底部导航栏 */}
            <BottomNav 
              selectedTab={selectedTab}
              onTabChange={handleTabChange}
            />
          </Animated.View>
        )}
        <StatusBar style="dark" />
      </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  // 登录/注册界面样式
  authContainer: {
    flex: 1,
  },
  gradientBackground: {
   ...StyleSheet.absoluteFillObject,
   backgroundColor: colors.primary,
  },
  gradientOverlay: {
   ...StyleSheet.absoluteFillObject,
   backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  authCard: {
    margin: 24,
    padding: 32,
    marginTop: '20%',
    backgroundColor: colors.white,
    borderRadius: borderRadius.card * 1.5,
    ...shadows.strong,
  },
  authTitle: {
   fontSize: typography.fontSize.title,
   fontWeight: typography.fontWeight.bold,
  color: colors.text,
   marginBottom: spacing.small,
   textAlign: 'center',
   letterSpacing: -0.5,
  },
  authSubtitle: {
   fontSize: typography.fontSize.body,
  color: '#6B7280',
   marginBottom: spacing.large,
   textAlign: 'center',
   lineHeight: 24,
  },
  inputContainer: {
    marginBottom: spacing.medium,
  },
  input: {
    width: '100%',
    padding: 16,
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.input,
   fontSize: typography.fontSize.body,
  color: colors.text,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.input,
  },
  passwordInput: {
    flex: 1,
    padding: 16,
   fontSize: typography.fontSize.body,
  color: colors.text,
  },
  eyeIcon: {
    padding: 16,
  },
  eyeIconText: {
   fontSize: 20,
  },
  errorText: {
  color: colors.error,
   fontSize: typography.fontSize.caption,
   marginTop: spacing.tiny,
   marginLeft: spacing.tiny,
  },
  authButton: {
   backgroundColor: colors.primary,
   padding: 18,
   borderRadius: borderRadius.button,
   alignItems: 'center',
   marginBottom: spacing.small,
   shadowColor: colors.primary,
   shadowOffset: { width: 0, height: 4 },
   shadowOpacity: 0.3,
   shadowRadius: 8,
   elevation: 5,
  },
  authButtonText: {
  color: colors.white,
   fontSize: typography.fontSize.body,
   fontWeight: typography.fontWeight.semibold,
  },
  modeSwitch: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.large,
  },
  modeSwitchText: {
   fontSize: typography.fontSize.small,
  color: '#6B7280',
  },
  modeSwitchLink: {
  color: colors.primary,
   fontSize: typography.fontSize.small,
   fontWeight: typography.fontWeight.semibold,
   marginLeft: spacing.tiny,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.large,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    marginHorizontal: 16,
  color: '#6B7280',
   fontSize: typography.fontSize.small,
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
    padding: 14,
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.input,
    marginHorizontal: spacing.tiny,
  },
  socialIcon: {
   fontSize: 20,
    marginRight: spacing.tiny,
  },
  socialText: {
   fontSize: typography.fontSize.small,
   fontWeight: typography.fontWeight.medium,
  color: colors.text,
  },
  // 用户信息栏
  userHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingHorizontal: 24,
    backgroundColor: colors.white,
    borderBottomWidth:1,
    borderBottomColor: '#F0F0F0',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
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
   fontSize: 24,
  color: 'white',
   fontWeight: '700',
  },
  userName: {
   fontSize: 18,
   fontWeight: '600',
  color: colors.text,
   marginBottom: spacing.tiny,
  },
  userEmail: {
   fontSize: typography.fontSize.caption,
  color: '#6B7280',
  },
  userDepartmentText: {
   fontSize: typography.fontSize.caption,
  color: colors.primary,
   fontWeight: typography.fontWeight.medium,
  },
  logoutButton: {
    paddingVertical: spacing.small,
    paddingHorizontal: 16,
    borderRadius: borderRadius.small,
    backgroundColor: '#FEF2F2',
  },
  logoutText: {
   fontSize: typography.fontSize.small,
  color: colors.error,
   fontWeight: typography.fontWeight.semibold,
  },
  // 主内容区域
  mainContent: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
    zIndex: 1,
  },
    
  // 导航菜单
  navigationMenu: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 260,
    height: Dimensions.get('window').height,
    backgroundColor: colors.white,
   ...shadows.medium,
    paddingTop: Platform.OS === 'ios' ? 56 : 48,
  },
    
  navigationContent: {
    flex: 1,
  },

  navigationTouchWrapper: {
    flex: 1,
  },

  navigationHeader: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  navigationButton: {
    padding: spacing.small,
  },

  navigationIcon: {
   fontSize: 24,
  color: colors.text,
  },

  navigationHeaderTitle: {
   fontSize: typography.fontSize.subtitle,
   fontWeight: typography.fontWeight.bold,
  color: colors.text,
  },

  // 用户信息
  navigationUserInfo: {
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },

  navigationAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },

  navigationAvatarText: {
   fontSize: 24,
   fontWeight: typography.fontWeight.bold,
  color: colors.white,
  },

  navigationUserDetails: {
    flex: 1,
  },

  navigationUserName: {
   fontSize: typography.fontSize.smallTitle,
   fontWeight: typography.fontWeight.semibold,
  color: colors.text,
   marginBottom: spacing.tiny,
  },

  navigationUserEmail: {
   fontSize: typography.fontSize.small,
  color: '#6B7280',
  },

  // 导航分组
  navigationSection: {
    marginBottom: spacing.large,
  },

  navigationSectionTitle: {
   fontSize: typography.fontSize.caption,
   fontWeight: typography.fontWeight.bold,
  color: '#6B7280',
   textTransform: 'uppercase',
   paddingHorizontal: 24,
   paddingTop: 24,
   paddingBottom: spacing.small,
   letterSpacing: 0.5,
  },

  // 导航项
  navigationItem: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    marginHorizontal: 12,
    marginVertical: spacing.tiny,
  },

  navigationItemIcon: {
    width: 24,
    textAlign: 'center',
  },
  
  navigationItemIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },

  navigationItemText: {
    flex: 1,
   fontSize: typography.fontSize.body,
  color: colors.text,
  },

  // 打卡徽章
  navigationBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.error,
    justifyContent: 'center',
    alignItems: 'center',
  },

  navigationBadgeText: {
   fontSize: typography.fontSize.caption,
   fontWeight: typography.fontWeight.bold,
  color: colors.white,
  },
  navigationFileItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.inputBackground,
    borderRadius: borderRadius.input,
    marginBottom: spacing.tiny,
  },

  navigationFileName: {
   fontSize: typography.fontSize.small,
  color: '#374151',
    flex: 1,
  },

  navigationFileDate: {
   fontSize: typography.fontSize.caption,
  color: '#6B7280',
  },
  
  // 导航菜单遮罩层
  navigationOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  
  navigationOverlayInner: {
    flex: 1,
    backgroundColor: colors.overlay,
  },
    
  // 内容区域
  contentArea: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },
  
  // 底部导航
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 16,
    backgroundColor: colors.white,
    borderTopWidth:1,
    borderTopColor: colors.border,
   ...shadows.light,
  },
  
  // 顶部导航栏
  topNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: Platform.OS === 'ios' ? 56 : 48,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
   ...shadows.light,
    width: '100%',
    // 确保导航栏在最上层
    zIndex: 100,
  },

  menuButton: {
    padding: 12,
    borderRadius: borderRadius.button,
    zIndex: 10,
    // 确保按钮在最上层
    position: 'relative',
    backgroundColor: '#F3F4F6',
  },

  topNavTitle: {
   fontSize: typography.fontSize.subtitle,
   fontWeight: typography.fontWeight.bold,
  color: colors.text,
  },

  topNavRight: {
    padding: 16,
    borderRadius: borderRadius.button,
  },
  navItem: {
    alignItems: 'center',
    padding: spacing.small,
    borderRadius: borderRadius.small,
  },
  navItemActive: {
    backgroundColor: colors.inputBackground,
  },
  navItemIcon: {
   fontSize: 24,
    marginBottom: spacing.tiny,
  },
  navItemLabel: {
   fontSize: typography.fontSize.small,
   fontWeight: typography.fontWeight.medium,
  color: '#6B7280',
  },
  navItemLabelActive: {
  color: colors.primary,
  },
  // 底部弹窗
  bottomSheetOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  sheetHandleContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  sheetHandle: {
    width: 48,
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 9999,
  },
  sheetAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderRadius: borderRadius.button,
    marginBottom: spacing.tiny,
  },
  sheetActionIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.small,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetActionIconText: {
   fontSize: 20,
  },
  sheetActionText: {
    flex: 1,
   fontSize: typography.fontSize.body,
   fontWeight: typography.fontWeight.medium,
  color: colors.text,
  },
  sheetActionDangerText: {
  color: colors.error,
  },
});