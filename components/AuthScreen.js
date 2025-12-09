import React, { useState, useCallback, memo } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity } from 'react-native';

// 验证邮箱格式的工具函数
const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

const AuthScreen = ({ isLoginMode, onModeChange, onLogin, onRegister }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [nameError, setNameError] = useState('');

  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // 使用useCallback优化事件处理函数，避免每次渲染都重新创建
  const handleAuth = useCallback(() => {
    // Reset errors
    setEmailError('');
    setPasswordError('');
    setNameError('');

    // Validate inputs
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

    // Call appropriate auth function
    if (isLoginMode) {
      onLogin(email, password);
    } else {
      if (!name.trim()) {
        setNameError('请输入用户名');
        return;
      }
      onRegister(name, email, password);
    }
  }, [email, password, name, isLoginMode, onLogin, onRegister]);

  // 使用useCallback优化模式切换函数
  const handleModeChange = useCallback(() => {
    onModeChange();
    // 切换模式时清空所有状态
    setEmail('');
    setPassword('');
    setName('');
    setShowPassword(false);
    setEmailError('');
    setPasswordError('');
    setNameError('');
  }, [onModeChange]);

  return (
    <View style={styles.authContainer}>
      <View style={styles.gradientBackground} />
      <View style={styles.gradientOverlay} />
      
      <View style={styles.authCard}>
        <Text style={styles.authTitle}>{isLoginMode ? '登录' : '注册'}</Text>
        <Text style={styles.authSubtitle}>
          {isLoginMode ? '欢迎回来，请登录您的账户' : '创建新账户，开始您的旅程'}
        </Text>

        {!isLoginMode && (
          <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="用户名"
            placeholderTextColor="#9CA3AF"
            value={name}
            onChangeText={setName}
          />
          {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
        </View>
        )}

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="邮箱"
            placeholderTextColor="#9CA3AF"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
        </View>

        <View style={styles.inputContainer}>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="密码"
              placeholderTextColor="#9CA3AF"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity 
              style={styles.eyeIcon} 
              onPress={() => setShowPassword(!showPassword)}
            >
              <Text style={styles.eyeIconText}>{showPassword ? '👁️' : '👁️‍🗨️'}</Text>
            </TouchableOpacity>
          </View>
          {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
        </View>

        <TouchableOpacity style={styles.authButton} onPress={handleAuth}>
          <Text style={styles.authButtonText}>
            {isLoginMode ? '登录' : '注册'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.modeSwitch} 
          onPress={handleModeChange}
        >
          <Text style={styles.modeSwitchText}>
            {isLoginMode ? '没有账户？立即注册' : '已有账户？立即登录'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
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
    alignItems: 'center',
  },
  modeSwitchText: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '500',
  },
});

export default memo(AuthScreen);