import React, { useEffect, useState } from 'react';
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
});

export default SettingsPage;
