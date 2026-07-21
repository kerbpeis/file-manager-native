import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, borderRadius, shadows, spacing, typography } from '../constants/theme';
import { UserAPI, isApiConfigured } from '../services/api';

const SETTINGS_KEY = 'appSettings:v1';
const CACHE_KEYS = [
  'readingHistory:v1',
  'readingHistory',
  'recentVisits',
  'searchHistory',
];

const statusMeta = {
  online: { label: '后端已连接', icon: 'cloud-check-outline', color: colors.successText, bg: colors.successSoft },
  offline: { label: '后端不可用', icon: 'cloud-alert-outline', color: colors.errorText, bg: colors.errorSoft },
  checking: { label: '检查连接中', icon: 'cloud-sync-outline', color: colors.infoText, bg: colors.infoSoft },
  local: { label: '本地演示模式', icon: 'laptop', color: colors.textSecondary, bg: colors.surfaceMuted },
};

const FALLBACK_PERMISSIONS = [
  { name: 'folder:read', label: '查看文件夹' },
  { name: 'folder:create', label: '新建文件夹' },
  { name: 'folder:update', label: '编辑文件夹' },
  { name: 'folder:delete', label: '删除文件夹' },
  { name: 'file:read', label: '查看文件' },
  { name: 'file:create', label: '上传文件' },
  { name: 'file:update', label: '编辑文件' },
  { name: 'file:delete', label: '删除文件' },
];

const READONLY_PERMISSION_NAMES = ['folder:read', 'file:read'];

const makeEmptyUserForm = (userInfo = {}) => ({
  id: '',
  name: '',
  email: '',
  password: '',
  department: userInfo.department || '生产技术',
  section: userInfo.section || '采煤管理室',
  isAdmin: false,
  disabled: false,
  permissionNames: READONLY_PERMISSION_NAMES,
});

const extractPermissionNames = (user = {}) => {
  if (Array.isArray(user.permissionNames)) return user.permissionNames;
  const names = new Set();
  (user.roles || []).forEach((role) => {
    (role.permissions || []).forEach((permission) => {
      if (permission?.name) names.add(permission.name);
    });
  });
  return Array.from(names);
};

const settingsSections = [
  {
    title: '个人信息',
    items: [
      { key: 'name', label: '姓名', icon: 'account-outline', type: 'text' },
      { key: 'department', label: '部门', icon: 'office-building-outline', type: 'readonly' },
      { key: 'section', label: '科室', icon: 'domain', type: 'readonly' },
    ],
  },
  {
    title: '偏好设置',
    items: [
      { key: 'notification', label: '通知提醒', icon: 'bell-outline', type: 'toggle' },
      { key: 'downloadWifi', label: '仅 Wi-Fi 下载', icon: 'wifi', type: 'toggle' },
      { key: 'fontSize', label: '阅读字号', icon: 'format-size', type: 'option', options: ['小', '中', '大'] },
    ],
  },
  {
    title: '存储与缓存',
    items: [
      { key: 'clearCache', label: '清除缓存', icon: 'delete-sweep-outline', type: 'action' },
      { key: 'storageInfo', label: '存储空间', icon: 'database-outline', type: 'info' },
    ],
  },
  {
    title: '关于',
    items: [
      { key: 'version', label: '版本', icon: 'information-outline', type: 'info' },
      { key: 'feedback', label: '意见反馈', icon: 'message-text-outline', type: 'action' },
    ],
  },
];

const SettingsPage = ({
  visible,
  userInfo,
  apiStatus = 'local',
  apiMessage = '',
  onClose,
  onUpdateUser,
  onLogout,
  onRetryConnection,
}) => {
  const [editName, setEditName] = useState(userInfo?.name || '');
  const [showEditName, setShowEditName] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [downloadWifi, setDownloadWifi] = useState(true);
  const [fontSizeIndex, setFontSizeIndex] = useState(1);
  const [savingName, setSavingName] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [showUserAdmin, setShowUserAdmin] = useState(false);
  const [managedUsers, setManagedUsers] = useState([]);
  const [permissionOptions, setPermissionOptions] = useState(FALLBACK_PERMISSIONS);
  const [userAdminLoading, setUserAdminLoading] = useState(false);
  const [userAdminSaving, setUserAdminSaving] = useState(false);
  const [userAdminError, setUserAdminError] = useState('');
  const [userFormVisible, setUserFormVisible] = useState(false);
  const [userFormMode, setUserFormMode] = useState('create');
  const [userForm, setUserForm] = useState(() => makeEmptyUserForm(userInfo));

  useEffect(() => {
    if (!visible) return;
    setEditName(userInfo?.name || '');
    let active = true;
    const loadSettings = async () => {
      try {
        const raw = await AsyncStorage.getItem(SETTINGS_KEY);
        if (!active || !raw) return;
        const saved = JSON.parse(raw);
        if (typeof saved.notifications === 'boolean') setNotifications(saved.notifications);
        if (typeof saved.downloadWifi === 'boolean') setDownloadWifi(saved.downloadWifi);
        if (Number.isFinite(saved.fontSizeIndex)) setFontSizeIndex(Math.max(0, Math.min(saved.fontSizeIndex, 2)));
      } catch {
        // 偏好读取失败不影响设置页打开。
      }
    };
    loadSettings();
    return () => { active = false; };
  }, [userInfo?.name, visible]);

  const showFeedback = (message) => {
    setFeedback(message);
    setTimeout(() => setFeedback(''), 2200);
  };

  const savePreferences = async (patch) => {
    const next = {
      notifications,
      downloadWifi,
      fontSizeIndex,
      ...patch,
    };
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      showFeedback('设置已保存');
    } catch {
      showFeedback('设置已更新，但本地保存失败');
    }
  };

  const handleSaveName = async () => {
    const trimmed = editName.trim();
    if (!trimmed) {
      Alert.alert('提示', '姓名不能为空');
      return;
    }
    setSavingName(true);
    try {
      await Promise.resolve(onUpdateUser?.({ ...userInfo, name: trimmed }));
      setShowEditName(false);
      showFeedback('姓名已更新');
    } catch (error) {
      Alert.alert('保存失败', error?.message || '姓名保存失败，请稍后重试。');
    } finally {
      setSavingName(false);
    }
  };

  const handleClearCache = () => {
    Alert.alert('清除缓存', '确定要清除本地缓存数据吗？阅读进度和搜索记录将被清除。', [
      { text: '取消', style: 'cancel' },
      {
        text: '清除',
        style: 'destructive',
        onPress: async () => {
          try {
            if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
              CACHE_KEYS.forEach((key) => localStorage.removeItem(key));
            } else {
              await AsyncStorage.multiRemove(CACHE_KEYS);
            }
            Alert.alert('完成', '阅读历史和临时缓存已清除');
          } catch {
            Alert.alert('清除失败', '本地缓存清理失败，请稍后重试。');
          }
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert('退出登录', '确定退出当前账户吗？', [
      { text: '取消', style: 'cancel' },
      { text: '退出', style: 'destructive', onPress: onLogout || onClose },
    ]);
  };

  const connection = statusMeta[apiStatus] || statusMeta.local;
  const canManageUsers = Boolean(userInfo?.isAdmin && isApiConfigured());
  const sortedManagedUsers = useMemo(() => (
    [...managedUsers].sort((a, b) => {
      if (a.disabledAt && !b.disabledAt) return 1;
      if (!a.disabledAt && b.disabledAt) return -1;
      if (a.isAdmin && !b.isAdmin) return -1;
      if (!a.isAdmin && b.isAdmin) return 1;
      return String(a.name || '').localeCompare(String(b.name || ''), 'zh-Hans-CN');
    })
  ), [managedUsers]);

  const loadUserAdmin = async () => {
    if (!canManageUsers) {
      setUserAdminError('账号管理需要管理员登录并连接后端。');
      return;
    }
    setUserAdminLoading(true);
    setUserAdminError('');
    try {
      const [permissionData, userData] = await Promise.all([
        UserAPI.getPermissions(),
        UserAPI.getUsers({ limit: 200 }),
      ]);
      setPermissionOptions(Array.isArray(permissionData?.permissions) && permissionData.permissions.length
        ? permissionData.permissions
        : FALLBACK_PERMISSIONS);
      setManagedUsers(Array.isArray(userData?.users) ? userData.users : []);
    } catch (error) {
      setUserAdminError(error?.message || '账号读取失败');
    } finally {
      setUserAdminLoading(false);
    }
  };

  useEffect(() => {
    if (!showUserAdmin) return;
    loadUserAdmin();
  }, [showUserAdmin]);

  const openUserAdmin = () => {
    setShowUserAdmin(true);
  };

  const openCreateUser = () => {
    setUserFormMode('create');
    setUserForm(makeEmptyUserForm(userInfo));
    setUserFormVisible(true);
  };

  const openEditUser = (targetUser) => {
    setUserFormMode('edit');
    setUserForm({
      id: targetUser.id,
      name: targetUser.name || '',
      email: targetUser.email || '',
      password: '',
      department: targetUser.department || userInfo.department || '生产技术',
      section: targetUser.section || userInfo.section || '采煤管理室',
      isAdmin: Boolean(targetUser.isAdmin),
      disabled: Boolean(targetUser.disabledAt),
      permissionNames: extractPermissionNames(targetUser).length ? extractPermissionNames(targetUser) : READONLY_PERMISSION_NAMES,
    });
    setUserFormVisible(true);
  };

  const updateUserForm = (field, value) => {
    setUserForm((prev) => ({ ...prev, [field]: value }));
  };

  const toggleUserFormPermission = (permissionName) => {
    setUserForm((prev) => {
      const current = new Set(prev.permissionNames || []);
      if (current.has(permissionName)) current.delete(permissionName);
      else current.add(permissionName);
      return { ...prev, permissionNames: Array.from(current) };
    });
  };

  const saveManagedUser = async () => {
    const name = userForm.name.trim();
    const email = userForm.email.trim().toLowerCase();
    const password = userForm.password.trim();
    if (!name || !email) {
      Alert.alert('提示', '请填写姓名和邮箱');
      return;
    }
    if (userFormMode === 'create' && !password) {
      Alert.alert('提示', '请设置初始密码');
      return;
    }
    setUserAdminSaving(true);
    try {
      const payload = {
        name,
        email,
        department: userForm.department.trim() || userInfo.department || '生产技术',
        section: userForm.section.trim() || userInfo.section || '采煤管理室',
        isAdmin: Boolean(userForm.isAdmin),
        disabled: Boolean(userForm.disabled),
        permissionNames: userForm.isAdmin ? permissionOptions.map((item) => item.name) : userForm.permissionNames,
        ...(password ? { password } : {}),
      };
      if (userFormMode === 'create') {
        await UserAPI.createUser(payload);
        showFeedback('用户已创建');
      } else {
        await UserAPI.updateUser(userForm.id, payload);
        showFeedback('用户已更新');
      }
      setUserFormVisible(false);
      await loadUserAdmin();
    } catch (error) {
      Alert.alert(userFormMode === 'create' ? '创建失败' : '保存失败', error?.message || '请稍后重试。');
    } finally {
      setUserAdminSaving(false);
    }
  };

  const toggleManagedUserDisabled = async (targetUser) => {
    if (!targetUser?.id) return;
    setUserAdminSaving(true);
    try {
      await UserAPI.updateUser(targetUser.id, { disabled: !targetUser.disabledAt });
      showFeedback(targetUser.disabledAt ? '账号已启用' : '账号已停用');
      await loadUserAdmin();
    } catch (error) {
      Alert.alert('操作失败', error?.message || '请稍后重试。');
    } finally {
      setUserAdminSaving(false);
    }
  };

  const deleteManagedUser = (targetUser) => {
    if (!targetUser?.id) return;
    Alert.alert('删除用户', `确定删除“${targetUser.name || targetUser.email}”？该用户将无法继续登录。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          setUserAdminSaving(true);
          try {
            await UserAPI.deleteUser(targetUser.id);
            showFeedback('用户已删除');
            await loadUserAdmin();
          } catch (error) {
            Alert.alert('删除失败', error?.message || '请稍后重试。');
          } finally {
            setUserAdminSaving(false);
          }
        },
      },
    ]);
  };

  const renderItem = (item, sectionTitle) => {
    if (item.type === 'text' && item.key === 'name') {
      return (
        <TouchableOpacity
          key={item.key}
          style={styles.row}
          activeOpacity={0.72}
          onPress={() => {
            setEditName(userInfo?.name || '');
            setShowEditName(true);
          }}
        >
          <MaterialCommunityIcons name={item.icon} size={22} color={colors.textSecondary} />
          <Text style={styles.rowLabel}>{item.label}</Text>
          <Text style={styles.rowValue}>{userInfo?.name || '未设置'}</Text>
          <MaterialCommunityIcons name="chevron-right" size={20} color={colors.border} />
        </TouchableOpacity>
      );
    }

    if (item.type === 'readonly') {
      return (
        <View key={item.key} style={styles.row}>
          <MaterialCommunityIcons name={item.icon} size={22} color={colors.textSecondary} />
          <Text style={styles.rowLabel}>{item.label}</Text>
          <Text style={styles.rowValue}>{userInfo?.[item.key] || '-'}</Text>
        </View>
      );
    }

    if (item.type === 'toggle') {
      const value = item.key === 'notification' ? notifications : downloadWifi;
      const setValue = item.key === 'notification' ? setNotifications : setDownloadWifi;
      return (
        <TouchableOpacity key={item.key} style={styles.row} activeOpacity={0.72} onPress={() => {
          const nextValue = !value;
          setValue(nextValue);
          savePreferences({ [item.key === 'notification' ? 'notifications' : 'downloadWifi']: nextValue });
        }}>
          <MaterialCommunityIcons name={item.icon} size={22} color={colors.textSecondary} />
          <Text style={styles.rowLabel}>{item.label}</Text>
          <View style={[styles.toggleTrack, value && styles.toggleTrackOn]}>
            <View style={[styles.toggleThumb, value && styles.toggleThumbOn]} />
          </View>
        </TouchableOpacity>
      );
    }

    if (item.type === 'option') {
      return (
        <TouchableOpacity key={item.key} style={styles.row} activeOpacity={0.72} onPress={() => {
          setFontSizeIndex((prev) => {
            const nextIndex = (prev + 1) % item.options.length;
            savePreferences({ fontSizeIndex: nextIndex });
            return nextIndex;
          });
        }}>
          <MaterialCommunityIcons name={item.icon} size={22} color={colors.textSecondary} />
          <Text style={styles.rowLabel}>{item.label}</Text>
          <Text style={styles.rowValue}>{item.options[fontSizeIndex]}</Text>
        </TouchableOpacity>
      );
    }

    if (item.type === 'action') {
      return (
        <TouchableOpacity
          key={item.key}
          style={[styles.row, item.key === 'clearCache' && styles.rowDanger]}
          activeOpacity={0.72}
          onPress={() => {
            if (item.key === 'clearCache') handleClearCache();
            else if (item.key === 'feedback') Alert.alert('意见反馈', '感谢您的反馈！请联系管理员提交建议。');
          }}
        >
          <MaterialCommunityIcons
            name={item.icon}
            size={22}
            color={item.key === 'clearCache' ? colors.rose : colors.textSecondary}
          />
          <Text style={[styles.rowLabel, item.key === 'clearCache' && styles.rowLabelDanger]}>{item.label}</Text>
          <MaterialCommunityIcons name="chevron-right" size={20} color={colors.border} />
        </TouchableOpacity>
      );
    }

    if (item.type === 'info') {
      const infoText = item.key === 'version' ? 'v1.0.0' : '阅读历史与偏好';
      return (
        <View key={item.key} style={styles.row}>
          <MaterialCommunityIcons name={item.icon} size={22} color={colors.textSecondary} />
          <Text style={styles.rowLabel}>{item.label}</Text>
          <Text style={styles.rowHint}>{infoText}</Text>
        </View>
      );
    }

    return null;
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeButton} activeOpacity={0.72} onPress={onClose}>
            <MaterialCommunityIcons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>设置与账户</Text>
          <View style={styles.closeButton} />
        </View>
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.accountCard}>
            <View style={styles.accountAvatar}>
              <Text style={styles.accountAvatarText}>{String(userInfo?.name || '用').slice(0, 1)}</Text>
            </View>
            <View style={styles.accountCopy}>
              <Text style={styles.accountName} numberOfLines={1}>{userInfo?.name || '未登录用户'}</Text>
              <Text style={styles.accountMeta} numberOfLines={2}>{userInfo?.email || '未绑定邮箱'} · {userInfo?.department || '-'} / {userInfo?.section || '-'}</Text>
            </View>
          </View>
          <View style={[styles.connectionCard, { backgroundColor: connection.bg }]}>
            <MaterialCommunityIcons name={connection.icon} size={22} color={connection.color} />
            <View style={styles.connectionCopy}>
              <Text style={[styles.connectionTitle, { color: connection.color }]}>{connection.label}</Text>
              <Text style={styles.connectionText}>{apiMessage || '当前使用本地资料与缓存能力。'}</Text>
            </View>
            {onRetryConnection ? (
              <TouchableOpacity style={styles.connectionRetry} activeOpacity={0.72} onPress={onRetryConnection}>
                <Text style={styles.connectionRetryText}>检查</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {!!feedback && (
            <View style={styles.feedbackBar}>
              <MaterialCommunityIcons name="check-circle-outline" size={16} color={colors.successText} />
              <Text style={styles.feedbackText}>{feedback}</Text>
            </View>
          )}
          {userInfo?.isAdmin && (
            <TouchableOpacity style={styles.adminEntryCard} activeOpacity={0.76} onPress={openUserAdmin}>
              <View style={styles.adminEntryIcon}>
                <MaterialCommunityIcons name="account-key-outline" size={23} color={colors.primary} />
              </View>
              <View style={styles.adminEntryCopy}>
                <Text style={styles.adminEntryTitle}>账号与权限</Text>
                <Text style={styles.adminEntryText}>维护用户、科室归属和资料库操作权限</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
          {settingsSections.map((section) => (
            <View key={section.title} style={styles.section}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <View style={styles.sectionBody}>
                {section.items.map((item) => renderItem(item, section.title))}
              </View>
            </View>
          ))}
          <View style={styles.logoutSection}>
            <TouchableOpacity
              style={styles.logoutButton}
              activeOpacity={0.72}
              onPress={handleLogout}
            >
              <MaterialCommunityIcons name="logout" size={22} color={colors.rose} />
              <Text style={styles.logoutText}>退出登录</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
        <Modal visible={showEditName} transparent animationType="fade" onRequestClose={() => setShowEditName(false)}>
          <View style={styles.editOverlay}>
            <TouchableOpacity style={styles.editBackdrop} activeOpacity={1} onPress={() => setShowEditName(false)} />
            <View style={styles.editSheet}>
              <Text style={styles.editTitle}>修改姓名</Text>
              <TextInput
                style={styles.editInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="请输入姓名"
                placeholderTextColor={colors.textSecondary}
                autoFocus
                editable={!savingName}
                returnKeyType="done"
                onSubmitEditing={handleSaveName}
              />
              <View style={styles.editActions}>
                <TouchableOpacity style={styles.editCancel} activeOpacity={0.72} onPress={() => setShowEditName(false)}>
                  <Text style={styles.editCancelText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.editConfirm, savingName && styles.disabled]} activeOpacity={0.82} onPress={handleSaveName} disabled={savingName}>
                  {savingName ? <ActivityIndicator color={colors.white} /> : <Text style={styles.editConfirmText}>保存</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
        <Modal visible={showUserAdmin} animationType="slide" onRequestClose={() => setShowUserAdmin(false)}>
          <View style={styles.adminContainer}>
            <View style={styles.adminHeader}>
              <TouchableOpacity style={styles.closeButton} activeOpacity={0.72} onPress={() => setShowUserAdmin(false)}>
                <MaterialCommunityIcons name="chevron-left" size={25} color={colors.text} />
              </TouchableOpacity>
              <View style={styles.adminHeaderCopy}>
                <Text style={styles.adminHeaderTitle}>账号与权限</Text>
                <Text style={styles.adminHeaderText}>管理员维护后端账号</Text>
              </View>
              <TouchableOpacity style={styles.adminHeaderAction} activeOpacity={0.72} onPress={loadUserAdmin} disabled={userAdminLoading}>
                <MaterialCommunityIcons name={userAdminLoading ? 'loading' : 'refresh'} size={19} color={colors.primary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.adminContent} contentContainerStyle={styles.adminContentInner} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <TouchableOpacity style={styles.createUserButton} activeOpacity={0.78} onPress={openCreateUser} disabled={!canManageUsers}>
                <MaterialCommunityIcons name="account-plus-outline" size={20} color={colors.white} />
                <Text style={styles.createUserButtonText}>新建用户</Text>
              </TouchableOpacity>
              {!canManageUsers ? (
                <View style={styles.adminState}>
                  <MaterialCommunityIcons name="shield-lock-outline" size={28} color={colors.textSecondary} />
                  <Text style={styles.adminStateText}>账号管理需要管理员身份和后端连接。</Text>
                </View>
              ) : userAdminLoading ? (
                <View style={styles.adminState}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={styles.adminStateText}>正在读取用户列表</Text>
                </View>
              ) : userAdminError ? (
                <View style={styles.adminState}>
                  <MaterialCommunityIcons name="cloud-alert-outline" size={28} color={colors.error} />
                  <Text style={styles.adminStateText}>{userAdminError}</Text>
                </View>
              ) : (
                <View style={styles.userList}>
                  {sortedManagedUsers.map((targetUser) => {
                    const permissionNames = extractPermissionNames(targetUser);
                    const disabled = Boolean(targetUser.disabledAt);
                    const isSelf = targetUser.id === userInfo?.id;
                    return (
                      <View key={targetUser.id || targetUser.email} style={[styles.userCard, disabled && styles.userCardDisabled]}>
                        <View style={styles.userCardTop}>
                          <View style={[styles.userAvatar, targetUser.isAdmin && styles.userAvatarAdmin]}>
                            <Text style={styles.userAvatarText}>{String(targetUser.name || targetUser.email || '用').slice(0, 1)}</Text>
                          </View>
                          <View style={styles.userCardCopy}>
                            <View style={styles.userNameRow}>
                              <Text style={styles.userName} numberOfLines={1}>{targetUser.name || '未命名用户'}</Text>
                              {targetUser.isAdmin && <Text style={styles.userBadge}>管理员</Text>}
                              {disabled && <Text style={[styles.userBadge, styles.userBadgeDisabled]}>停用</Text>}
                            </View>
                            <Text style={styles.userEmail} numberOfLines={1}>{targetUser.email}</Text>
                            <Text style={styles.userMeta} numberOfLines={1}>{targetUser.department || '-'} / {targetUser.section || '-'} · {targetUser.isAdmin ? '全部权限' : `${permissionNames.length} 项权限`}</Text>
                          </View>
                        </View>
                        <View style={styles.userActions}>
                          <TouchableOpacity style={styles.userActionButton} activeOpacity={0.72} onPress={() => openEditUser(targetUser)}>
                            <Text style={styles.userActionText}>编辑</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.userActionButton, disabled ? styles.userActionEnable : styles.userActionDisable, isSelf && styles.userActionDisabled]}
                            activeOpacity={0.72}
                            onPress={() => toggleManagedUserDisabled(targetUser)}
                            disabled={isSelf || userAdminSaving}
                          >
                            <Text style={[styles.userActionText, disabled ? styles.userActionEnableText : styles.userActionDisableText]}>{disabled ? '启用' : '停用'}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.userActionButton, styles.userActionDelete, isSelf && styles.userActionDisabled]}
                            activeOpacity={0.72}
                            onPress={() => deleteManagedUser(targetUser)}
                            disabled={isSelf || userAdminSaving}
                          >
                            <Text style={styles.userActionDeleteText}>删除</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                  {sortedManagedUsers.length === 0 && (
                    <View style={styles.adminState}>
                      <MaterialCommunityIcons name="account-search-outline" size={28} color={colors.textSecondary} />
                      <Text style={styles.adminStateText}>暂无用户</Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>
            <Modal visible={userFormVisible} transparent animationType="fade" onRequestClose={() => setUserFormVisible(false)}>
              <View style={styles.editOverlay}>
                <TouchableOpacity style={styles.editBackdrop} activeOpacity={1} onPress={() => setUserFormVisible(false)} />
                <KeyboardAvoidingView style={styles.userFormWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                  <View style={styles.userFormSheet}>
                    <View style={styles.userFormHeader}>
                      <View>
                        <Text style={styles.editTitle}>{userFormMode === 'create' ? '新建用户' : '编辑用户'}</Text>
                        <Text style={styles.userFormHint}>设置组织归属和资料库权限</Text>
                      </View>
                      <TouchableOpacity style={styles.closeButton} onPress={() => setUserFormVisible(false)}>
                        <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
                      </TouchableOpacity>
                    </View>
                    <ScrollView style={styles.userFormScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                      <Text style={styles.formLabel}>姓名</Text>
                      <TextInput style={styles.editInput} value={userForm.name} onChangeText={(value) => updateUserForm('name', value)} placeholder="如：李四" placeholderTextColor={colors.textSecondary} />
                      <Text style={styles.formLabel}>邮箱</Text>
                      <TextInput style={styles.editInput} value={userForm.email} onChangeText={(value) => updateUserForm('email', value)} placeholder="user@example.com" placeholderTextColor={colors.textSecondary} autoCapitalize="none" keyboardType="email-address" />
                      <Text style={styles.formLabel}>{userFormMode === 'create' ? '初始密码' : '重置密码'}</Text>
                      <TextInput style={styles.editInput} value={userForm.password} onChangeText={(value) => updateUserForm('password', value)} placeholder={userFormMode === 'create' ? '必填' : '留空则不修改'} placeholderTextColor={colors.textSecondary} secureTextEntry />
                      <Text style={styles.formLabel}>专业</Text>
                      <TextInput style={styles.editInput} value={userForm.department} onChangeText={(value) => updateUserForm('department', value)} placeholder="生产技术" placeholderTextColor={colors.textSecondary} />
                      <Text style={styles.formLabel}>科室</Text>
                      <TextInput style={styles.editInput} value={userForm.section} onChangeText={(value) => updateUserForm('section', value)} placeholder="采煤管理室" placeholderTextColor={colors.textSecondary} />
                      <TouchableOpacity style={styles.formSwitchRow} activeOpacity={0.72} onPress={() => updateUserForm('isAdmin', !userForm.isAdmin)}>
                        <View>
                          <Text style={styles.formSwitchTitle}>管理员</Text>
                          <Text style={styles.formSwitchText}>管理员默认拥有全部资料权限</Text>
                        </View>
                        <View style={[styles.toggleTrack, userForm.isAdmin && styles.toggleTrackOn]}>
                          <View style={[styles.toggleThumb, userForm.isAdmin && styles.toggleThumbOn]} />
                        </View>
                      </TouchableOpacity>
                      {userFormMode === 'edit' && (
                        <TouchableOpacity style={styles.formSwitchRow} activeOpacity={0.72} onPress={() => updateUserForm('disabled', !userForm.disabled)}>
                          <View>
                            <Text style={styles.formSwitchTitle}>停用账号</Text>
                            <Text style={styles.formSwitchText}>停用后该用户不能登录</Text>
                          </View>
                          <View style={[styles.toggleTrack, userForm.disabled && styles.toggleTrackOn]}>
                            <View style={[styles.toggleThumb, userForm.disabled && styles.toggleThumbOn]} />
                          </View>
                        </TouchableOpacity>
                      )}
                      <Text style={styles.formLabel}>资料权限</Text>
                      <View style={[styles.permissionGrid, userForm.isAdmin && styles.permissionGridDisabled]}>
                        {permissionOptions.map((permission) => {
                          const selected = userForm.isAdmin || (userForm.permissionNames || []).includes(permission.name);
                          return (
                            <TouchableOpacity
                              key={permission.name}
                              style={[styles.permissionChip, selected && styles.permissionChipActive]}
                              activeOpacity={0.72}
                              onPress={() => !userForm.isAdmin && toggleUserFormPermission(permission.name)}
                              disabled={userForm.isAdmin}
                            >
                              <MaterialCommunityIcons name={selected ? 'check-circle' : 'circle-outline'} size={15} color={selected ? colors.primary : colors.textSecondary} />
                              <Text style={[styles.permissionChipText, selected && styles.permissionChipTextActive]}>{permission.label || permission.name}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </ScrollView>
                    <View style={styles.editActions}>
                      <TouchableOpacity style={styles.editCancel} activeOpacity={0.72} onPress={() => setUserFormVisible(false)}>
                        <Text style={styles.editCancelText}>取消</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.editConfirm, userAdminSaving && styles.disabled]} activeOpacity={0.82} onPress={saveManagedUser} disabled={userAdminSaving}>
                        {userAdminSaving ? <ActivityIndicator color={colors.white} /> : <Text style={styles.editConfirmText}>{userFormMode === 'create' ? '创建' : '保存'}</Text>}
                      </TouchableOpacity>
                    </View>
                  </View>
                </KeyboardAvoidingView>
              </View>
            </Modal>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  disabled: {
    opacity: 0.55,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: Platform.OS === 'ios' ? 56 : 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerTitle: {
    fontSize: typography.fontSize.subtitle,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 40,
  },
  accountCard: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginBottom: 12,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    ...shadows.light,
  },
  accountAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    marginRight: 12,
  },
  accountAvatarText: {
    fontSize: 20,
    fontWeight: typography.fontWeight.black,
    color: colors.primaryDark,
  },
  accountCopy: {
    flex: 1,
    minWidth: 0,
  },
  accountName: {
    fontSize: 17,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
  },
  accountMeta: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textSecondary,
  },
  connectionCard: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 12,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  connectionCopy: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
  },
  connectionTitle: {
    fontSize: 13,
    fontWeight: typography.fontWeight.black,
  },
  connectionText: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 16,
    color: colors.textSecondary,
  },
  connectionRetry: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: borderRadius.small,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginLeft: 8,
  },
  connectionRetryText: {
    fontSize: 12,
    fontWeight: typography.fontWeight.black,
    color: colors.primary,
  },
  feedbackBar: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    marginBottom: 12,
    borderRadius: borderRadius.small,
    backgroundColor: colors.successSoft,
  },
  feedbackText: {
    marginLeft: 6,
    fontSize: 12,
    fontWeight: typography.fontWeight.bold,
    color: colors.successText,
  },
  adminEntryCard: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    marginBottom: 18,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    backgroundColor: colors.primary + '0D',
  },
  adminEntryIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    marginRight: 12,
  },
  adminEntryCopy: {
    flex: 1,
    minWidth: 0,
  },
  adminEntryTitle: {
    fontSize: 15,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
  },
  adminEntryText: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textSecondary,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.bold,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  sectionBody: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLabel: {
    flex: 1,
    fontSize: typography.fontSize.body,
    color: colors.text,
    marginLeft: 12,
  },
  rowValue: {
    fontSize: 14,
    color: colors.textSecondary,
    marginRight: spacing.xs,
  },
  rowHint: {
    fontSize: typography.fontSize.small,
    color: colors.border,
    marginRight: spacing.xs,
  },
  rowDanger: {
    borderBottomColor: colors.roseSoft,
  },
  rowLabelDanger: {
    color: colors.rose,
  },
  toggleTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.border,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleTrackOn: {
    backgroundColor: colors.secondary,
  },
  toggleThumb: {
    width: 24,
    height: 24,
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 1,
  },
  toggleThumbOn: {
    alignSelf: 'flex-end',
  },
  logoutSection: {
    marginTop: spacing.sm,
    marginBottom: 20,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.roseSoft,
  },
  logoutText: {
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.semibold,
    color: colors.rose,
    marginLeft: spacing.sm,
  },
  editOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.overlay,
  },
  editBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  editSheet: {
    width: '85%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.large,
    padding: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  editTitle: {
    fontSize: 17,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
    marginBottom: spacing.md,
  },
  editInput: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.button,
    paddingHorizontal: 14,
    fontSize: typography.fontSize.body,
    color: colors.text,
    backgroundColor: colors.background,
    marginBottom: 20,
  },
  editActions: {
    flexDirection: 'row',
    gap: 12,
  },
  editCancel: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.border,
  },
  editCancelText: {
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textSecondary,
  },
  editConfirm: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.button,
    backgroundColor: colors.secondary,
  },
  editConfirmText: {
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.semibold,
    color: colors.white,
  },
  adminContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  adminHeader: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 52 : 14,
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  adminHeaderCopy: {
    flex: 1,
    minWidth: 0,
  },
  adminHeaderTitle: {
    fontSize: 18,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
  },
  adminHeaderText: {
    marginTop: 2,
    fontSize: 12,
    color: colors.textSecondary,
  },
  adminHeaderAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoft,
  },
  adminContent: {
    flex: 1,
  },
  adminContentInner: {
    padding: spacing.md,
    paddingBottom: 36,
  },
  createUserButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: borderRadius.button,
    backgroundColor: colors.primary,
    marginBottom: 14,
  },
  createUserButtonText: {
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    color: colors.white,
  },
  adminState: {
    minHeight: 170,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
  },
  adminStateText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  userList: {
    gap: 10,
  },
  userCard: {
    padding: 13,
    borderRadius: borderRadius.card,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    ...shadows.light,
  },
  userCardDisabled: {
    opacity: 0.72,
  },
  userCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
    marginRight: 11,
  },
  userAvatarAdmin: {
    backgroundColor: colors.primarySoft,
  },
  userAvatarText: {
    fontSize: 17,
    fontWeight: typography.fontWeight.black,
    color: colors.primaryDark,
  },
  userCardCopy: {
    flex: 1,
    minWidth: 0,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userName: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
  },
  userBadge: {
    overflow: 'hidden',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: colors.primarySoft,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
    color: colors.primary,
  },
  userBadgeDisabled: {
    backgroundColor: colors.errorSoft,
    color: colors.error,
  },
  userEmail: {
    marginTop: 3,
    fontSize: 12,
    color: colors.textSecondary,
  },
  userMeta: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textSecondary,
  },
  userActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  userActionButton: {
    flex: 1,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.small,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surfaceSoft,
  },
  userActionText: {
    fontSize: 12,
    fontWeight: typography.fontWeight.black,
    color: colors.textSecondary,
  },
  userActionDisable: {
    backgroundColor: colors.warningSoft,
  },
  userActionDisableText: {
    color: colors.warningText,
  },
  userActionEnable: {
    backgroundColor: colors.successSoft,
  },
  userActionEnableText: {
    color: colors.successText,
  },
  userActionDelete: {
    backgroundColor: colors.errorSoft,
    borderColor: colors.errorSoft,
  },
  userActionDeleteText: {
    fontSize: 12,
    fontWeight: typography.fontWeight.black,
    color: colors.error,
  },
  userActionDisabled: {
    opacity: 0.45,
  },
  userFormWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  userFormSheet: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '88%',
    padding: spacing.lg,
    borderRadius: borderRadius.large,
    backgroundColor: colors.surface,
    ...shadows.strong,
  },
  userFormHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  userFormHint: {
    marginTop: 2,
    fontSize: 12,
    color: colors.textSecondary,
  },
  userFormScroll: {
    maxHeight: 500,
  },
  formLabel: {
    marginBottom: 7,
    fontSize: 12,
    fontWeight: typography.fontWeight.black,
    color: colors.textSecondary,
  },
  formSwitchRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    marginBottom: 12,
  },
  formSwitchTitle: {
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
    color: colors.text,
  },
  formSwitchText: {
    marginTop: 3,
    fontSize: 11,
    color: colors.textSecondary,
  },
  permissionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  permissionGridDisabled: {
    opacity: 0.78,
  },
  permissionChip: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surfaceSoft,
  },
  permissionChipActive: {
    borderColor: colors.primarySoft,
    backgroundColor: colors.primary + '10',
  },
  permissionChipText: {
    fontSize: 12,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textSecondary,
  },
  permissionChipTextActive: {
    color: colors.primary,
    fontWeight: typography.fontWeight.black,
  },
});

export default SettingsPage;
