import React, { useState, useCallback, memo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius, shadows } from '../constants/theme';

// 验证邮箱格式的工具函数
const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

const defaultQuickAccounts = [
  { label: '管理员', email: 'admin@example.com', password: 'admin123', icon: 'shield-account-outline' },
  { label: '只读账号', email: 'readonly@example.com', password: 'readonly123', icon: 'eye-outline' },
];

const statusMeta = {
  online: { label: '后端已连接', icon: 'cloud-check-outline', color: colors.successText, soft: colors.successSoft },
  offline: { label: '后端离线', icon: 'cloud-alert-outline', color: colors.errorText, soft: colors.errorSoft },
  checking: { label: '正在检查后端', icon: 'cloud-sync-outline', color: colors.warningText, soft: colors.warningSoft },
  local: { label: '本地演示模式', icon: 'laptop', color: colors.textSecondary, soft: colors.surfaceMuted },
};

const AuthScreen = ({
  isLoginMode,
  onModeChange,
  onLogin,
  onRegister,
  loading = false,
  authError = '',
  apiStatus = 'local',
  apiMessage = '',
  onRetryConnection,
  quickAccounts = defaultQuickAccounts,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [nameError, setNameError] = useState('');

  const handleAuth = useCallback(() => {
    if (loading) return;
    setEmailError('');
    setPasswordError('');
    setNameError('');

    if (!email.trim()) {
      setEmailError('请输入邮箱');
      return;
    }
    if (!validateEmail(email)) {
      setEmailError('请输入有效的邮箱地址');
      return;
    }
    if (!password.trim()) {
      setPasswordError('请输入密码');
      return;
    }
    if (password.length < 6) {
      setPasswordError('密码长度不能少于6位');
      return;
    }

    if (isLoginMode) {
      onLogin(email, password);
    } else {
      if (!name.trim()) {
        setNameError('请输入用户名');
        return;
      }
      onRegister(name, email, password);
    }
  }, [email, password, name, isLoginMode, loading, onLogin, onRegister]);

  const handleModeChange = useCallback(() => {
    if (loading) return;
    onModeChange();
    setEmail('');
    setPassword('');
    setName('');
    setShowPassword(false);
    setEmailError('');
    setPasswordError('');
    setNameError('');
  }, [loading, onModeChange]);

  const handleQuickLogin = useCallback((account) => {
    if (loading) return;
    setEmail(account.email);
    setPassword(account.password);
    setName('');
    setEmailError('');
    setPasswordError('');
    setNameError('');
    onLogin(account.email, account.password);
  }, [loading, onLogin]);

  const connection = statusMeta[apiStatus] || statusMeta.local;

  return (
    <View style={styles.authContainer}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.authContent}>
          {/* Logo 区域 */}
          <View style={styles.logoSection}>
            <View style={styles.logoMark}>
              <MaterialCommunityIcons name="folder-key-outline" size={32} color={colors.primary} />
            </View>
            <Text style={styles.appName}>煤矿规程智能知识库</Text>
            <Text style={styles.appSubtitle}>Coal Mine Regulation Knowledge Base</Text>
            <View style={[styles.connectionBadge, { backgroundColor: connection.soft }]}>
              <MaterialCommunityIcons name={connection.icon} size={16} color={connection.color} />
              <Text style={[styles.connectionText, { color: connection.color }]}>{apiMessage || connection.label}</Text>
              {onRetryConnection ? (
                <TouchableOpacity style={styles.connectionRetry} onPress={onRetryConnection} disabled={loading} activeOpacity={0.72}>
                  <MaterialCommunityIcons name="refresh" size={15} color={connection.color} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* 表单区域 */}
          <View style={styles.formSection}>
            {!!authError && (
              <View style={styles.authErrorBox}>
                <MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.errorText} />
                <Text style={styles.authErrorText}>{authError}</Text>
              </View>
            )}

            {!isLoginMode && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>用户名</Text>
                <TextInput
                  style={[styles.input, nameError && styles.inputError]}
                  placeholder="请输入用户名"
                  placeholderTextColor={colors.textSecondary}
                  value={name}
                  onChangeText={setName}
                  autoComplete="name"
                  editable={!loading}
                />
                {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>邮箱</Text>
              <TextInput
                style={[styles.input, emailError && styles.inputError]}
                placeholder="请输入邮箱"
                placeholderTextColor={colors.textSecondary}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                editable={!loading}
              />
              {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>密码</Text>
              <View style={[styles.passwordContainer, passwordError && styles.inputError]}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="请输入密码"
                  placeholderTextColor={colors.textSecondary}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                  editable={!loading}
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowPassword(!showPassword)}
                  disabled={loading}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
              {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
            </View>

            <TouchableOpacity style={[styles.submitButton, loading && styles.disabledButton]} onPress={handleAuth} disabled={loading} activeOpacity={0.8}>
              {loading ? <ActivityIndicator size="small" color={colors.white} /> : null}
              <Text style={[styles.submitButtonText, !loading && styles.submitButtonTextSolo]}>
                {loading ? '请稍候' : isLoginMode ? '登录' : '注册'}
              </Text>
            </TouchableOpacity>

            {isLoginMode && quickAccounts.length > 0 ? (
              <View style={styles.quickLoginBlock}>
                <Text style={styles.quickLoginLabel}>测试账号</Text>
                <View style={styles.quickLoginRow}>
                  {quickAccounts.map((account) => (
                    <TouchableOpacity
                      key={account.email}
                      style={[styles.quickLoginButton, loading && styles.disabledButton]}
                      onPress={() => handleQuickLogin(account)}
                      disabled={loading}
                      activeOpacity={0.76}
                    >
                      <MaterialCommunityIcons name={account.icon} size={17} color={colors.primary} />
                      <Text style={styles.quickLoginText}>{account.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : null}

            <TouchableOpacity style={styles.modeSwitch} onPress={handleModeChange} disabled={loading} activeOpacity={0.7}>
              <Text style={styles.modeSwitchText}>
                {isLoginMode ? '还没有账户？' : '已有账户？'}
                <Text style={styles.modeSwitchLink}>{isLoginMode ? '立即注册' : '立即登录'}</Text>
              </Text>
            </TouchableOpacity>
          </View>

          {/* 底部版权 */}
          <View style={styles.footerSection}>
            <Text style={styles.footerText}>中国煤炭科工集团</Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  authContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  authContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 32,
  },

  // Logo 区域
  logoSection: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logoMark: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    ...shadows.light,
  },
  appName: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  appSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    letterSpacing: 0.3,
  },
  connectionBadge: {
    minHeight: 34,
    maxWidth: 320,
    marginTop: 14,
    paddingLeft: 11,
    paddingRight: 6,
    borderRadius: borderRadius.chip,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  connectionText: {
    flex: 1,
    marginLeft: 6,
    fontSize: 11,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 16,
  },
  connectionRetry: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.small,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 表单区域
  formSection: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    padding: 24,
    ...shadows.light,
  },
  authErrorBox: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 11,
    borderRadius: borderRadius.small,
    backgroundColor: colors.errorSoft,
  },
  authErrorText: {
    flex: 1,
    marginLeft: 7,
    color: colors.errorText,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: typography.fontWeight.semibold,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  input: {
    height: 52,
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.input,
    paddingHorizontal: 16,
    fontSize: 16,
    color: colors.text,
  },
  inputError: {
    borderColor: colors.error,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.input,
  },
  passwordInput: {
    flex: 1,
    height: 52,
    paddingHorizontal: 16,
    fontSize: 16,
    color: colors.text,
  },
  eyeButton: {
    width: 48,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 12,
    color: colors.error,
    marginTop: 6,
    marginLeft: 4,
  },
  submitButton: {
    height: 52,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    ...shadows.medium,
  },
  disabledButton: {
    opacity: 0.58,
  },
  submitButtonText: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.white,
    letterSpacing: 0.5,
    marginLeft: 7,
  },
  submitButtonTextSolo: {
    marginLeft: 0,
  },
  quickLoginBlock: {
    marginTop: 18,
  },
  quickLoginLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: typography.fontWeight.bold,
    marginBottom: 8,
  },
  quickLoginRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickLoginButton: {
    flex: 1,
    minHeight: 40,
    borderRadius: borderRadius.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLoginText: {
    marginLeft: 6,
    color: colors.primary,
    fontSize: 13,
    fontWeight: typography.fontWeight.extrabold,
  },
  modeSwitch: {
    alignItems: 'center',
    marginTop: 20,
  },
  modeSwitchText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  modeSwitchLink: {
    color: colors.primary,
    fontWeight: '600',
  },

  // 底部版权
  footerSection: {
    alignItems: 'center',
    marginTop: 40,
  },
  footerText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
});

export default memo(AuthScreen);
