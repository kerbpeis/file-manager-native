import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  Alert,
  Animated,
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius, shadows } from './constants/theme';

import AuthScreen from './components/AuthScreen';
import BottomNav from './components/BottomNav';
import DepartmentPage from './components/DepartmentPage';
import KnowledgePointDetailPage from './components/KnowledgePointDetailPage';
import KnowledgeUniverseV4 from './components/KnowledgeUniverseV4';
import SectionRoomPage from './components/SectionRoomPage';
import SettingsPage from './components/SettingsPage';
import TabContent from './components/TabContent';
import { AuthAPI, getAuthToken, isApiConfigured, KnowledgePointAPI, restoreAuthToken, setAuthToken, subscribeAuthExpired } from './services/api';

const MENU_WIDTH = Math.min(286, Dimensions.get('window').width * 0.78);

const getPermissionNames = (user = {}) => {
  if (Array.isArray(user.permissionNames)) return user.permissionNames;
  const names = new Set();
  for (const role of user.roles || []) {
    for (const permission of role.permissions || []) {
      if (permission?.name) names.add(permission.name);
    }
  }
  return Array.from(names);
};

const getDisplayName = (user = {}, fallback = '张三') => (
  user.name || user.email?.split('@')[0] || fallback
);

const getAvatarText = (name = '') => (
  String(name).trim().slice(0, 1).toUpperCase() || '用'
);

const ACTION_PERMISSION_REQUIREMENTS = {
  view: { any: ['file:read', 'folder:read'] },
  download: { all: ['file:read'] },
  createGroup: { all: ['folder:create'] },
  manageSection: { any: ['folder:create', 'folder:update', 'folder:delete', 'file:create', 'file:update', 'file:delete'] },
  upload: { all: ['file:create'] },
  editFile: { all: ['file:update'] },
  uploadVersion: { all: ['file:update'] },
  deleteFile: { all: ['file:delete'] },
  editGroup: { all: ['folder:update'] },
  deleteGroup: { all: ['folder:delete'] },
  modify: { any: ['folder:create', 'folder:update', 'file:create', 'file:update'] },
  delete: { any: ['folder:delete', 'file:delete'] },
};

const normalizeRemoteKnowledgePoint = (point, fallback = {}) => ({
  ...point,
  id: String(point?.id || point?._id || fallback.id || ''),
  name: point?.name || fallback.name || '未命名文件夹',
  description: point?.description || fallback.description || '',
  profession: point?.profession?.name || point?.profession || fallback.profession || '',
  department: point?.department?.name || point?.department || fallback.department || fallback.section || '',
  section: point?.department?.name || point?.section || fallback.section || fallback.department || '',
  category: point?.category || fallback.category || '资料',
  tags: Array.isArray(point?.tags) ? point.tags : [],
  fileCount: Number(point?.fileCount ?? point?.files?.length ?? fallback.fileCount ?? 0),
  files: Array.isArray(point?.files) ? point.files : fallback.files || [],
  color: point?.color || fallback.color || colors.primary,
  icon: point?.icon || fallback.icon || 'folder-outline',
  remote: true,
  isFavorited: Boolean(point?.isFavorited ?? fallback.isFavorited),
});

export default function App() {
  const [partnerImmersive, setPartnerImmersive] = useState(false);
  const [authState, setAuthState] = useState(() => ({
    authChecking: isApiConfigured(),
    authSubmitting: false,
    authError: '',
    apiStatus: isApiConfigured() ? 'checking' : 'local',
    apiMessage: isApiConfigured() ? '正在检查后端连接' : '后端 API 未配置，当前为本地演示模式',
    isLoggedIn: false,
    isLoginMode: true,
    currentUser: null,
    userName: '张三',
    userEmail: '',
    userPermissionNames: [],
    userDepartment: '生产技术',
    userSection: '采煤管理室',
    userPermissions: {
      departments: {
        生产技术: ['view', 'upload', 'download', 'modify', 'delete'],
        应急指挥: ['view', 'download'],
        一通三防: ['view', 'download'],
        机电设备: ['view', 'download'],
        地测防治水: ['view', 'download'],
        安全监管: ['view', 'download'],
      },
    },
  }));

  const [uiState, setUiState] = useState({
    selectedTab: 'community',
    searchText: '',
    showNavigationMenu: false,
    showActionMenu: false,
    showDepartmentPage: false,
    selectedProfession: null,
    showSectionRoomPage: false,
    selectedDepartment: null,
    showKnowledgePointDetail: false,
    selectedKnowledgePoint: null,
    showKnowledgeUniverse: false,
    showSettings: false,
    sectionRoomIntent: null,
    launchIntent: null,
  });

  const menuOpacity = useRef(new Animated.Value(0)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const menuTranslateX = useRef(new Animated.Value(-MENU_WIDTH)).current;
  const sectionRoomPageOpacity = useRef(new Animated.Value(0)).current;
  const sectionRoomPageTranslateX = useRef(new Animated.Value(80)).current;
  const knowledgePointDetailOpacity = useRef(new Animated.Value(0)).current;
  const knowledgePointDetailTranslateX = useRef(new Animated.Value(80)).current;

  const {
    authChecking,
    authSubmitting,
    authError,
    apiStatus,
    apiMessage,
    isLoggedIn,
    isLoginMode,
    currentUser,
    userName,
    userEmail,
    userPermissionNames,
    userDepartment,
    userSection,
    userPermissions,
  } = authState;

  const {
    selectedTab,
    searchText,
    showNavigationMenu,
    showActionMenu,
    showDepartmentPage,
    selectedProfession,
    showSectionRoomPage,
    selectedDepartment,
    showKnowledgePointDetail,
    selectedKnowledgePoint,
    showKnowledgeUniverse,
    showSettings,
    sectionRoomIntent,
    launchIntent,
  } = uiState;

  const animateMenu = useCallback((open) => {
    Animated.parallel([
      Animated.timing(menuOpacity, {
        toValue: open ? 1 : 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(overlayOpacity, {
        toValue: open ? 1 : 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(menuTranslateX, {
        toValue: open ? 0 : -MENU_WIDTH,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [menuOpacity, menuTranslateX, overlayOpacity]);

  const setNavigationMenu = useCallback((open) => {
    setUiState((prev) => ({ ...prev, showNavigationMenu: open }));
    animateMenu(open);
  }, [animateMenu]);

  const closeNavigationMenu = useCallback(() => {
    setNavigationMenu(false);
  }, [setNavigationMenu]);

  const closeActionMenu = useCallback(() => {
    setUiState((prev) => ({ ...prev, showActionMenu: false }));
  }, []);

  const toggleActionMenu = useCallback(() => {
    setUiState((prev) => ({ ...prev, showActionMenu: !prev.showActionMenu }));
  }, []);

  const checkFilePermission = useCallback((profession, section, action) => {
    const requirement = ACTION_PERMISSION_REQUIREMENTS[action];
    const shouldUseBackendPermissions = Boolean(currentUser || isApiConfigured());
    if (shouldUseBackendPermissions) {
      if (currentUser?.isAdmin) return Boolean(requirement);
      if (!profession || !section || profession !== userDepartment || section !== userSection) {
        return false;
      }
      const names = Array.isArray(userPermissionNames) ? userPermissionNames : [];
      if (!requirement) return false;
      if (requirement.all) return requirement.all.every((name) => names.includes(name));
      if (requirement.any) return requirement.any.some((name) => names.includes(name));
      return false;
    }

    if (!profession || !section || profession !== userDepartment || section !== userSection) {
      return false;
    }

    const departmentPermissions = userPermissions?.departments?.[profession];
    if (!Array.isArray(departmentPermissions)) return false;
    if (departmentPermissions.includes(action)) return true;

    const localPermissionAliases = {
      createGroup: ['upload', 'modify'],
      manageSection: ['upload', 'modify', 'delete'],
      upload: ['upload'],
      editFile: ['modify'],
      uploadVersion: ['modify'],
      deleteFile: ['delete'],
      editGroup: ['modify'],
      deleteGroup: ['delete'],
    };
    return (localPermissionAliases[action] || []).some((name) => departmentPermissions.includes(name));
  }, [currentUser, userDepartment, userPermissionNames, userPermissions, userSection]);

  const primaryActions = [
    {
      id: 'upload',
      label: '上传资料',
      caption: '导入 PDF、Word、Excel 或图片',
      icon: 'cloud-upload-outline',
    },
    {
      id: 'knowledge',
      label: '新建知识点',
      caption: '进入本科室文件夹管理',
      icon: 'plus-box-outline',
    },
    {
      id: 'ask',
      label: '向智能体提问',
      caption: '带着权限和出处检索资料',
      icon: 'robot-outline',
    },
  ];

  const handleTabChange = useCallback((tab, intent = null) => {
    if (tab === selectedTab && !intent) return;
    setPartnerImmersive(false);
    setUiState((prev) => ({
      ...prev,
      selectedTab: tab,
      launchIntent: intent ? { ...intent, id: `${intent.type}-${Date.now()}` } : null,
      showActionMenu: false,
      showDepartmentPage: false,
      showSectionRoomPage: false,
      showKnowledgePointDetail: false,
      selectedProfession: null,
      selectedDepartment: null,
      selectedKnowledgePoint: null,
      sectionRoomIntent: null,
    }));
  }, [selectedTab]);

  const handlePrimaryAction = useCallback((action) => {
    closeActionMenu();
    if (action.id === 'upload') {
      if (!userDepartment || !userSection) {
        Alert.alert('无法定位科室', '当前账号缺少部门或科室信息，暂时不能上传资料。');
        return;
      }
      if (!checkFilePermission(userDepartment, userSection, 'upload')) {
        Alert.alert('权限不足', '当前账号没有在本科室上传资料的权限。');
        return;
      }
      sectionRoomPageOpacity.setValue(1);
      sectionRoomPageTranslateX.setValue(0);
      setPartnerImmersive(false);
      setUiState((prev) => ({
        ...prev,
        selectedTab: 'library',
        showActionMenu: false,
        showDepartmentPage: false,
        showSectionRoomPage: true,
        showKnowledgePointDetail: false,
        showKnowledgeUniverse: false,
        selectedProfession: { name: userDepartment, subcategories: [userSection].filter(Boolean) },
        selectedDepartment: userSection,
        selectedKnowledgePoint: null,
        sectionRoomIntent: { type: 'import-files', id: `import-files-${Date.now()}` },
        launchIntent: null,
      }));
      return;
    }
    if (action.id === 'ask') {
      handleTabChange('agent');
      return;
    }
    if (action.id === 'knowledge') {
      if (!userDepartment || !userSection) {
        Alert.alert('无法定位科室', '当前账号缺少部门或科室信息，暂时不能新建文件夹。');
        return;
      }
      if (!checkFilePermission(userDepartment, userSection, 'createGroup')) {
        Alert.alert('权限不足', '当前账号没有在本科室新建文件夹的权限。');
        return;
      }
      sectionRoomPageOpacity.setValue(1);
      sectionRoomPageTranslateX.setValue(0);
      setPartnerImmersive(false);
      setUiState((prev) => ({
        ...prev,
        selectedTab: 'library',
        showActionMenu: false,
        showDepartmentPage: false,
        showSectionRoomPage: true,
        showKnowledgePointDetail: false,
        showKnowledgeUniverse: false,
        selectedProfession: { name: userDepartment, subcategories: [userSection].filter(Boolean) },
        selectedDepartment: userSection,
        selectedKnowledgePoint: null,
        sectionRoomIntent: { type: 'create-group', id: `create-group-${Date.now()}` },
        launchIntent: null,
      }));
      return;
    }
  }, [checkFilePermission, closeActionMenu, handleTabChange, sectionRoomPageOpacity, sectionRoomPageTranslateX, userDepartment, userSection]);

  const handleLaunchIntentConsumed = useCallback((intentId) => {
    setUiState((prev) => prev.launchIntent?.id === intentId ? { ...prev, launchIntent: null } : prev);
  }, []);

  const enterPage = (opacity, translateX) => {
    opacity.setValue(0);
    translateX.setValue(80);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  };

  const exitPage = (opacity, translateX, onFinish) => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: -48, duration: 180, useNativeDriver: true }),
    ]).start(onFinish);
  };

  const handleProfessionPress = useCallback((profession) => {
    setUiState((prev) => ({
      ...prev,
      showDepartmentPage: true,
      selectedProfession: profession,
    }));
  }, []);

  const handleBackToCommunity = useCallback(() => {
    setUiState((prev) => ({
      ...prev,
      showDepartmentPage: false,
      selectedProfession: null,
    }));
  }, []);

  const handleDepartmentPress = useCallback((department) => {
    setUiState((prev) => ({
      ...prev,
      showDepartmentPage: false,
      showSectionRoomPage: true,
      selectedDepartment: department,
      sectionRoomIntent: null,
    }));
    enterPage(sectionRoomPageOpacity, sectionRoomPageTranslateX);
  }, [sectionRoomPageOpacity, sectionRoomPageTranslateX]);

  const handleBackFromSectionRoom = useCallback(() => {
    exitPage(sectionRoomPageOpacity, sectionRoomPageTranslateX, () => {
      setUiState((prev) => ({
        ...prev,
        showDepartmentPage: Boolean(prev.selectedProfession),
        showSectionRoomPage: false,
        selectedDepartment: null,
        sectionRoomIntent: null,
      }));
    });
  }, [sectionRoomPageOpacity, sectionRoomPageTranslateX]);

  const handleKnowledgePointPress = useCallback((knowledgePoint, onUpdateKnowledgePoint, sectionInfo = null) => {
    setUiState((prev) => ({
      ...prev,
      showKnowledgePointDetail: true,
      selectedKnowledgePoint: knowledgePoint,
      onUpdateKnowledgePoint,
      knowledgePointSectionInfo: sectionInfo,
    }));
    enterPage(knowledgePointDetailOpacity, knowledgePointDetailTranslateX);
  }, [knowledgePointDetailOpacity, knowledgePointDetailTranslateX]);

  const handleOpenKnowledgeReference = useCallback(async (reference) => {
    if (!reference?.groupId) return;

    const fallbackPoint = {
      id: String(reference.groupId),
      name: reference.groupName || reference.title || '资料库引用',
      description: reference.summary || '',
      profession: reference.profession || userDepartment,
      department: reference.section || userSection,
      section: reference.section || userSection,
      category: reference.category || '资料',
      remote: Boolean(reference.remoteFavoriteId || reference.remoteFavoriteType),
    };

    let point = fallbackPoint;
    if (isApiConfigured() && getAuthToken() && reference.groupId) {
      try {
        point = normalizeRemoteKnowledgePoint(
          await KnowledgePointAPI.getKnowledgePoint(reference.groupId),
          fallbackPoint
        );
      } catch (error) {
        console.warn('打开资料库引用失败，使用本地引用摘要。', error);
      }
    }

    setPartnerImmersive(false);
    setUiState((prev) => ({
      ...prev,
      selectedTab: 'library',
      showActionMenu: false,
      showDepartmentPage: false,
      showSectionRoomPage: false,
      showKnowledgePointDetail: true,
      selectedProfession: point.profession ? { name: point.profession, subcategories: [] } : prev.selectedProfession,
      selectedDepartment: point.department || reference.section || prev.selectedDepartment,
      selectedKnowledgePoint: {
        ...point,
        focusFileId: reference.referenceKind === 'sectionFile' ? String(reference.fileId || '') : null,
      },
      knowledgePointSectionInfo: {
        profession: { name: point.profession || reference.profession || userDepartment },
        department: point.department || reference.section || userSection,
      },
      onUpdateKnowledgePoint: null,
    }));
    enterPage(knowledgePointDetailOpacity, knowledgePointDetailTranslateX);
  }, [knowledgePointDetailOpacity, knowledgePointDetailTranslateX, userDepartment, userSection]);

  const handleBackFromKnowledgePoint = useCallback(() => {
    setUiState((prev) => ({
      ...prev,
      showKnowledgePointDetail: false,
      selectedKnowledgePoint: null,
    }));
  }, []);

  const applyAuthenticatedUser = useCallback((user = {}) => {
    setAuthState((prev) => ({
      ...prev,
      authChecking: false,
      authSubmitting: false,
      authError: '',
      isLoggedIn: true,
      currentUser: Object.keys(user || {}).length ? user : prev.currentUser,
      userName: getDisplayName(user, prev.userName),
      userEmail: user.email || prev.userEmail,
      userPermissionNames: getPermissionNames(user),
      userDepartment: user.department || prev.userDepartment,
      userSection: user.section || prev.userSection,
    }));
  }, []);

  const refreshApiHealth = useCallback(async () => {
    if (!isApiConfigured()) {
      setAuthState((prev) => ({
        ...prev,
        apiStatus: 'local',
        apiMessage: '后端 API 未配置，当前为本地演示模式',
      }));
      return { ok: false, status: 'local' };
    }

    setAuthState((prev) => ({
      ...prev,
      apiStatus: 'checking',
      apiMessage: '正在检查后端连接',
    }));

    const health = await AuthAPI.health();
    setAuthState((prev) => ({
      ...prev,
      apiStatus: health.ok ? 'online' : 'offline',
      apiMessage: health.ok
        ? `后端已连接${health.database ? ` · 数据库 ${health.database}` : ''}`
        : health.message || '无法连接后端服务',
    }));
    return health;
  }, []);

  const restoreUserSession = useCallback(async () => {
    if (!isApiConfigured()) {
      setAuthState((prev) => ({ ...prev, authChecking: false }));
      return;
    }

    const health = await refreshApiHealth();
    if (!health.ok) {
      setAuthState((prev) => ({ ...prev, authChecking: false }));
      return;
    }

    const token = await restoreAuthToken();
    if (!token) {
      setAuthState((prev) => ({ ...prev, authChecking: false }));
      return;
    }

    try {
      const result = await AuthAPI.getCurrentUser();
      applyAuthenticatedUser(result.user);
    } catch (error) {
      console.warn('恢复登录态失败。', error);
      if (error?.status === 401 || error?.code === 'UNAUTHORIZED') {
        setAuthToken(null);
        setAuthState((prev) => ({
          ...prev,
          authChecking: false,
          isLoggedIn: false,
          currentUser: null,
          userEmail: '',
          userPermissionNames: [],
          authError: '登录已过期，请重新登录。',
        }));
        return;
      }
      setAuthState((prev) => ({
        ...prev,
        authChecking: false,
        isLoggedIn: false,
        authError: error?.isNetworkError ? '后端暂时连接不上，恢复登录失败。' : error?.message || '恢复登录失败',
      }));
    }
  }, [applyAuthenticatedUser, refreshApiHealth]);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      await restoreUserSession();
    };

    restoreSession().catch((error) => {
      console.warn('启动认证检查失败。', error);
      if (active) setAuthState((prev) => ({ ...prev, authChecking: false, authError: error?.message || '启动认证检查失败' }));
    });
    return () => { active = false; };
  }, [restoreUserSession]);

  useEffect(() => subscribeAuthExpired((error) => {
    setAuthToken(null);
    setPartnerImmersive(false);
    setUiState((prev) => ({
      ...prev,
      showNavigationMenu: false,
      showActionMenu: false,
      showDepartmentPage: false,
      showSectionRoomPage: false,
      showKnowledgePointDetail: false,
      showKnowledgeUniverse: false,
      showSettings: false,
      selectedProfession: null,
      selectedDepartment: null,
      selectedKnowledgePoint: null,
      launchIntent: null,
      sectionRoomIntent: null,
    }));
    animateMenu(false);
    setAuthState((prev) => ({
      ...prev,
      authChecking: false,
      authSubmitting: false,
      isLoggedIn: false,
      isLoginMode: true,
      currentUser: null,
      userEmail: '',
      userPermissionNames: [],
      authError: error?.message || '登录已过期，请重新登录。',
    }));
  }), [animateMenu]);

  const handleLogin = useCallback(async (email, password) => {
    if (!isApiConfigured()) {
      applyAuthenticatedUser();
      return;
    }

    setAuthState((prev) => ({ ...prev, authSubmitting: true, authError: '' }));
    try {
      const health = await refreshApiHealth();
      if (!health.ok) {
        setAuthState((prev) => ({
          ...prev,
          authSubmitting: false,
          authError: health.message || '后端暂不可用，请确认服务已启动。',
        }));
        return;
      }
      const result = await AuthAPI.login(email, password);
      setAuthToken(result.token);
      applyAuthenticatedUser(result.user);
    } catch (error) {
      setAuthState((prev) => ({
        ...prev,
        authSubmitting: false,
        authError: error.message || '登录失败，请稍后重试',
      }));
    }
  }, [applyAuthenticatedUser, refreshApiHealth]);

  const handleRegister = useCallback(async (name, email, password) => {
    if (!isApiConfigured()) {
      applyAuthenticatedUser({ name });
      return;
    }

    setAuthState((prev) => ({ ...prev, authSubmitting: true, authError: '' }));
    try {
      const health = await refreshApiHealth();
      if (!health.ok) {
        setAuthState((prev) => ({
          ...prev,
          authSubmitting: false,
          authError: health.message || '后端暂不可用，请确认服务已启动。',
        }));
        return;
      }
      const result = await AuthAPI.register({
        name,
        email,
        password,
        department: userDepartment,
        section: userSection,
      });
      setAuthToken(result.token);
      applyAuthenticatedUser(result.user);
    } catch (error) {
      setAuthState((prev) => ({
        ...prev,
        authSubmitting: false,
        authError: error.message || '注册失败，请稍后重试',
      }));
    }
  }, [applyAuthenticatedUser, refreshApiHealth, userDepartment, userSection]);

  const toggleAuthMode = useCallback(() => {
    setAuthState((prev) => ({ ...prev, isLoginMode: !prev.isLoginMode, authError: '' }));
  }, []);

  const handleLogout = useCallback(async () => {
    closeNavigationMenu();
    setUiState((prev) => ({ ...prev, showSettings: false, sectionRoomIntent: null, launchIntent: null }));
    try {
      if (isApiConfigured() && getAuthToken()) {
        await AuthAPI.logout();
      }
    } catch (error) {
      console.warn('后端退出登录失败，仍会清除本地登录态。', error);
    } finally {
      setAuthToken(null);
      setAuthState((prev) => ({
        ...prev,
        isLoggedIn: false,
        isLoginMode: true,
        currentUser: null,
        userEmail: '',
        userPermissionNames: [],
        authError: '',
      }));
    }
  }, [closeNavigationMenu]);

  const handleUpdateUser = useCallback((updatedUser = {}) => {
    setAuthState((prev) => {
      const nextUser = {
        ...(prev.currentUser || {}),
        ...updatedUser,
      };
      return {
        ...prev,
        currentUser: nextUser,
        userName: updatedUser.name || prev.userName,
        userEmail: updatedUser.email || prev.userEmail,
        userDepartment: updatedUser.department || prev.userDepartment,
        userSection: updatedUser.section || prev.userSection,
      };
    });
  }, []);

  const openSidePage = useCallback((key) => {
    closeNavigationMenu();
    setUiState((prev) => ({ ...prev, [key]: true }));
  }, [closeNavigationMenu]);

  const openGlobalSettings = useCallback(() => {
    closeNavigationMenu();
    setUiState((prev) => ({ ...prev, showSettings: true }));
  }, [closeNavigationMenu]);

  const closeGlobalSettings = useCallback(() => {
    setUiState((prev) => ({ ...prev, showSettings: false }));
  }, []);

  const openHelpCenter = useCallback(() => {
    closeNavigationMenu();
    Alert.alert(
      '帮助中心',
      [
        '本地前端：http://localhost:19006',
        '后端服务：http://localhost:3001',
        '默认管理员：admin@example.com / admin123',
        '只读账号：readonly@example.com / readonly123',
      ].join('\n')
    );
  }, [closeNavigationMenu]);

  const handleKnowledgeNodePress = useCallback((node) => {
    if (node.type === 'department') {
      setUiState((prev) => ({
        ...prev,
        showKnowledgeUniverse: false,
        showDepartmentPage: true,
        selectedProfession: { name: node.name, subcategories: [] },
      }));
      return;
    }

    if (node.type === 'knowledge') {
      setUiState((prev) => ({
        ...prev,
        showKnowledgeUniverse: false,
        showKnowledgePointDetail: true,
        selectedKnowledgePoint: { id: node.id, name: node.name },
      }));
      enterPage(knowledgePointDetailOpacity, knowledgePointDetailTranslateX);
    }
  }, [knowledgePointDetailOpacity, knowledgePointDetailTranslateX]);

  const userInfo = {
    id: currentUser?.id,
    name: userName,
    email: userEmail,
    department: userDepartment,
    section: userSection,
    isAdmin: Boolean(currentUser?.isAdmin),
    permissionNames: userPermissionNames,
  };

  const renderAuthLoading = () => (
    <View style={styles.authLoading}>
      <View style={styles.authLoadingMark}>
        <MaterialCommunityIcons name="shield-sync-outline" size={28} color={colors.primary} />
      </View>
      <Text style={styles.authLoadingTitle}>正在恢复登录态</Text>
      <Text style={styles.authLoadingText}>请稍候，正在校验本地凭证和后端用户信息。</Text>
    </View>
  );

  const renderAuthScreen = () => (
    <AuthScreen
      isLoginMode={isLoginMode}
      onModeChange={toggleAuthMode}
      onLogin={handleLogin}
      onRegister={handleRegister}
      loading={authSubmitting}
      authError={authError}
      apiStatus={apiStatus}
      apiMessage={apiMessage}
      onRetryConnection={restoreUserSession}
    />
  );

  const renderMenu = () => (
    <>
      {showNavigationMenu && (
        <TouchableOpacity
          style={styles.navigationOverlay}
          onPress={closeNavigationMenu}
          activeOpacity={1}
        >
          <Animated.View style={[styles.navigationOverlayInner, { opacity: overlayOpacity }]} />
        </TouchableOpacity>
      )}
      {showNavigationMenu && (
        <Animated.View
          style={[
            styles.navigationMenu,
            {
              opacity: menuOpacity,
              transform: [{ translateX: menuTranslateX }],
            },
          ]}
        >
          <ScrollView style={styles.navigationContent} showsVerticalScrollIndicator={false}>
            <View style={styles.navigationHeader}>
              <TouchableOpacity onPress={closeNavigationMenu} style={styles.navigationCloseButton} activeOpacity={0.72}>
                <MaterialCommunityIcons name="close" size={23} color="#172033" />
              </TouchableOpacity>
              <Text style={styles.navigationHeaderTitle}>规程资料库</Text>
            </View>

            <View style={styles.navigationUserInfo}>
              <View style={styles.navigationAvatar}>
                <Text style={styles.navigationAvatarText}>{getAvatarText(userName)}</Text>
              </View>
              <View style={styles.navigationUserDetails}>
                <Text style={styles.navigationUserName} numberOfLines={1}>{userName}</Text>
                <Text style={styles.navigationUserEmail} numberOfLines={2}>
                  {userEmail ? `${userEmail}\n` : ''}{userDepartment} · {userSection}
                </Text>
              </View>
            </View>

            <View style={styles.navigationSection}>
              <Text style={styles.navigationSectionTitle}>资料工具</Text>
              <TouchableOpacity style={styles.navigationItem} onPress={() => openSidePage('showKnowledgeUniverse')} activeOpacity={0.72}>
                <View style={styles.navigationItemIconContainer}>
                  <MaterialCommunityIcons name="graph-outline" size={23} color={colors.primary} />
                </View>
                <Text style={styles.navigationItemText}>知识图谱</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.navigationSection}>
              <Text style={styles.navigationSectionTitle}>账户</Text>
              <TouchableOpacity style={styles.navigationItem} onPress={openGlobalSettings} activeOpacity={0.72}>
                <View style={styles.navigationItemIconContainer}>
                  <MaterialCommunityIcons name="cog-outline" size={23} color="#687386" />
                </View>
                <Text style={styles.navigationItemText}>账户设置</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.navigationItem} onPress={openHelpCenter} activeOpacity={0.72}>
                <View style={styles.navigationItemIconContainer}>
                  <MaterialCommunityIcons name="help-circle-outline" size={23} color="#687386" />
                </View>
                <Text style={styles.navigationItemText}>帮助中心</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.navigationItem} onPress={handleLogout} activeOpacity={0.72}>
                <View style={[styles.navigationItemIconContainer, styles.logoutIconContainer]}>
                  <MaterialCommunityIcons name="logout" size={23} color="#DC2626" />
                </View>
                <Text style={[styles.navigationItemText, styles.logoutText]}>退出登录</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Animated.View>
      )}
    </>
  );

  const renderFullscreenPage = () => {
    if (showKnowledgeUniverse) {
      return (
        <View style={styles.fullscreenPage}>
          <KnowledgeUniverseV4
            onNodePress={handleKnowledgeNodePress}
            onBack={() => setUiState((prev) => ({ ...prev, showKnowledgeUniverse: false }))}
          />
        </View>
      );
    }

    return null;
  };

  const renderKnowledgePointDetailOverlay = () => {
    if (!showKnowledgePointDetail) return null;
    const sectionInfo = uiState.knowledgePointSectionInfo;
    const professionName = sectionInfo?.profession?.name || selectedProfession?.name;
    const sectionName = sectionInfo?.department || selectedKnowledgePoint?.department;
    const fileCapabilities = {
      canUpload: checkFilePermission(professionName, sectionName, 'upload'),
      canEdit: checkFilePermission(professionName, sectionName, 'editFile'),
      canDelete: checkFilePermission(professionName, sectionName, 'deleteFile'),
      canUploadVersion: checkFilePermission(professionName, sectionName, 'uploadVersion'),
      canEditGroup: checkFilePermission(professionName, sectionName, 'editGroup'),
    };
    const canManageFiles = Object.values(fileCapabilities).some(Boolean);

    return (
      <KnowledgePointDetailPage
        visible={showKnowledgePointDetail}
        knowledgePoint={selectedKnowledgePoint}
        onClose={handleBackFromKnowledgePoint}
        userDepartment={userDepartment}
        userSection={userSection}
        sectionInfo={sectionInfo}
        canManageFiles={canManageFiles}
        fileCapabilities={fileCapabilities}
        onUpdateKnowledgePoint={uiState.onUpdateKnowledgePoint}
        onTabChange={handleTabChange}
        onImmersiveChange={setPartnerImmersive}
      />
    );
  };

  const renderMainContent = () => {
    if (showSectionRoomPage) {
      const sectionCapabilities = {
        canCreateGroup: checkFilePermission(selectedProfession?.name, selectedDepartment, 'createGroup'),
        canEditGroup: checkFilePermission(selectedProfession?.name, selectedDepartment, 'editGroup'),
        canDeleteGroup: checkFilePermission(selectedProfession?.name, selectedDepartment, 'deleteGroup'),
        canUploadFiles: checkFilePermission(selectedProfession?.name, selectedDepartment, 'upload'),
      };
      return (
        <Animated.View style={styles.animatedContent(sectionRoomPageOpacity, sectionRoomPageTranslateX)}>
          <SectionRoomPage
            profession={selectedProfession}
            department={selectedDepartment}
            onBack={handleBackFromSectionRoom}
            userDepartment={userDepartment}
            userSection={userSection}
            canManageFiles={Object.values(sectionCapabilities).some(Boolean)}
            sectionCapabilities={sectionCapabilities}
            launchIntent={sectionRoomIntent}
            onKnowledgePointPress={handleKnowledgePointPress}
          />
        </Animated.View>
      );
    }

    return (
      <TabContent
        selectedTab={selectedTab}
        searchText={searchText}
        setSearchText={(text) => setUiState((prev) => ({ ...prev, searchText: text }))}
        onProfessionPress={handleProfessionPress}
        onPartnerImmersiveChange={setPartnerImmersive}
        onTabChange={handleTabChange}
        onOpenKnowledgeReference={handleOpenKnowledgeReference}
        launchIntent={launchIntent}
        onLaunchIntentConsumed={handleLaunchIntentConsumed}
        userInfo={userInfo}
        checkFilePermission={checkFilePermission}
        apiStatus={apiStatus}
        apiMessage={apiMessage}
        onRetryConnection={refreshApiHealth}
        onUpdateUser={handleUpdateUser}
        onLogout={handleLogout}
      />
    );
  };

  const tabMeta = {
    community: { title: '搭子', icon: 'handshake-outline' },
    library: { title: '资料库', icon: 'folder-multiple-outline' },
    agent: { title: '智能体', icon: 'robot-outline' },
    private: { title: '我的', icon: 'account-circle-outline' },
  };
  const currentTabMeta = tabMeta[selectedTab] || tabMeta.community;
  const pageTitle = showSectionRoomPage ? selectedDepartment : currentTabMeta.title;
  const pageIcon = currentTabMeta.icon;
  const showPrimaryChrome = !showSectionRoomPage && !showKnowledgePointDetail;

  return (
    <View style={styles.container}>
      {renderMenu()}
      {authChecking ? (
        renderAuthLoading()
      ) : !isLoggedIn ? (
        renderAuthScreen()
      ) : (
        <>
          {renderFullscreenPage() || (
            <>
              {renderKnowledgePointDetailOverlay()}
              {showPrimaryChrome && selectedTab !== 'community' && selectedTab !== 'private' && selectedTab !== 'agent' && (
                <View style={styles.topNavFrame}>
                  <View style={styles.topNavBar}>
                    <TouchableOpacity style={styles.menuButton} onPress={() => setNavigationMenu(true)} activeOpacity={0.72}>
                      <MaterialCommunityIcons name="menu" size={22} color={colors.text} />
                    </TouchableOpacity>
                    <View style={styles.topNavBrand}>
                      <View style={styles.topNavBrandMark}>
                        <MaterialCommunityIcons name={pageIcon} size={18} color={colors.white} />
                      </View>
                      <Text style={styles.topNavTitle}>{pageTitle}</Text>
                    </View>
                    <TouchableOpacity style={styles.notificationButton} activeOpacity={0.72}>
                      <MaterialCommunityIcons name="magnify" size={22} color={colors.text} />
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <View style={styles.contentArea}>{renderMainContent()}</View>

              {showPrimaryChrome && !partnerImmersive && (
                <BottomNav selectedTab={selectedTab} onTabChange={handleTabChange} />
              )}
              {showPrimaryChrome && selectedTab !== 'community' && selectedTab !== 'agent' && selectedTab !== 'private' && (
                <View pointerEvents="box-none" style={styles.primaryActionLayer}>
                  {showActionMenu && (
                    <TouchableOpacity
                      style={styles.primaryActionBackdrop}
                      activeOpacity={1}
                      onPress={closeActionMenu}
                    />
                  )}
                  {showActionMenu && (
                    <View style={styles.primaryActionMenu}>
                      {primaryActions.map((action) => (
                        <TouchableOpacity
                          key={action.id}
                          style={styles.primaryActionItem}
                          activeOpacity={0.78}
                          onPress={() => handlePrimaryAction(action)}
                        >
                          <View style={styles.primaryActionIcon}>
                            <MaterialCommunityIcons name={action.icon} size={22} color={colors.primary} />
                          </View>
                          <View style={styles.primaryActionTextWrap}>
                            <Text style={styles.primaryActionTitle}>{action.label}</Text>
                            <Text style={styles.primaryActionCaption} numberOfLines={1}>{action.caption}</Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                  <TouchableOpacity
                    style={[styles.primaryActionFab, showActionMenu && styles.primaryActionFabOpen]}
                    activeOpacity={0.86}
                    onPress={toggleActionMenu}
                    accessibilityRole="button"
                    accessibilityLabel="打开快捷操作"
                  >
                    <MaterialCommunityIcons name={showActionMenu ? 'close' : 'plus'} size={28} color={colors.white} />
                  </TouchableOpacity>
                </View>
              )}
              {showDepartmentPage && !showSectionRoomPage && !showKnowledgePointDetail && (
                <DepartmentPage
                  profession={selectedProfession}
                  onBack={handleBackToCommunity}
                  onDepartmentPress={handleDepartmentPress}
                  userDepartment={userDepartment}
                  userSection={userSection}
                  checkFilePermission={checkFilePermission}
                />
              )}
            </>
          )}
        </>
      )}
      {isLoggedIn && (
        <SettingsPage
          visible={showSettings}
          userInfo={userInfo}
          apiStatus={apiStatus}
          apiMessage={apiMessage}
          onRetryConnection={refreshApiHealth}
          onClose={closeGlobalSettings}
          onUpdateUser={handleUpdateUser}
          onLogout={handleLogout}
        />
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
  authLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  authLoadingMark: {
    width: 68,
    height: 68,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    backgroundColor: colors.primarySoft,
  },
  authLoadingTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  authLoadingText: {
    maxWidth: 280,
    marginTop: 8,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 20,
    color: colors.subtext,
  },
  navigationMenu: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: MENU_WIDTH,
    height: Dimensions.get('window').height,
    backgroundColor: colors.glass,
    paddingTop: Platform.OS === 'ios' ? 54 : 42,
    zIndex: 1001,
    borderRightWidth: 1,
    borderRightColor: colors.borderSoft,
    ...shadows.strong,
  },
  navigationContent: {
    flex: 1,
  },
  navigationHeader: {
    minHeight: 62,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  navigationCloseButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 10,
  },
  navigationHeaderTitle: {
    fontSize: typography.fontSize.smallTitle,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  navigationUserInfo: {
    padding: 16,
    margin: 14,
    borderRadius: borderRadius.card,
    backgroundColor: colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
  },
  navigationAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primaryDark,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  navigationAvatarText: {
    fontSize: 20,
    fontWeight: typography.fontWeight.bold,
    color: colors.white,
  },
  navigationUserDetails: {
    flex: 1,
  },
  navigationUserName: {
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.semibold,
    color: colors.text,
    marginBottom: 4,
  },
  navigationUserEmail: {
    fontSize: typography.fontSize.caption,
    color: colors.subtext,
    lineHeight: 17,
  },
  navigationSection: {
    paddingTop: 18,
  },
  navigationSectionTitle: {
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    color: colors.subtext,
    paddingHorizontal: 20,
    paddingBottom: 8,
    letterSpacing: 0,
  },
  navigationItem: {
    minHeight: 54,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    marginHorizontal: 10,
    marginBottom: 6,
    backgroundColor: 'rgba(255,255,255,0.52)',
  },
  navigationItemIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  navigationItemText: {
    flex: 1,
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.medium,
    color: colors.text,
  },
  logoutIconContainer: {
    backgroundColor: colors.errorSoft,
  },
  logoutText: {
    color: colors.error,
  },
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
  fullscreenPage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background,
    zIndex: 100,
  },
  topNavFrame: {
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 48 : 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  topNavBar: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  topNavBrand: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topNavBrandMark: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.small,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  topNavTitle: {
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  notificationButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  contentArea: {
    flex: 1,
    backgroundColor: colors.background,
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
  },
  animatedContent: (opacity, translateX) => ({
    flex: 1,
    opacity,
    transform: [{ translateX }],
  }),
  primaryActionLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 900,
  },
  primaryActionBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  primaryActionMenu: {
    position: 'absolute',
    right: 16,
    bottom: Platform.OS === 'ios' ? 128 : 116,
    width: 252,
    padding: 8,
    borderRadius: borderRadius.large,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.elevated,
  },
  primaryActionItem: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: borderRadius.button,
    outlineStyle: 'none',
  },
  primaryActionIcon: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    marginRight: 10,
  },
  primaryActionTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  primaryActionTitle: {
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  primaryActionCaption: {
    marginTop: 3,
    fontSize: typography.fontSize.caption,
    color: colors.subtext,
  },
  primaryActionFab: {
    position: 'absolute',
    right: 18,
    bottom: Platform.OS === 'ios' ? 72 : 66,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.surface,
    outlineStyle: 'none',
    ...shadows.strong,
  },
  primaryActionFabOpen: {
    backgroundColor: colors.text,
  },
});
