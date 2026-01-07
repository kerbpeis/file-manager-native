import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
  Platform,
  TextInput
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';

const AttendancePage = ({ onBack, onMenuPress }) => {
  const [state, setState] = useState({
    isCheckingIn: false,
    location: null,
    photo: null,
    checkInTime: null,
    attendanceRecords: [],
    loading: false,
    locationLoading: false,
    locationError: null,
    manualLocation: ''
  });

  // 处理考勤签到
  const handleCheckIn = async () => {
    try {
      setState(prev => ({ ...prev, loading: true }));

      // 1. 请求定位权限
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限错误', '需要定位权限才能进行签到');
        setState(prev => ({ ...prev, loading: false }));
        return;
      }

      // 2. 获取当前位置
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      
      const { latitude, longitude } = location.coords;
      const locationName = await reverseGeocode(latitude, longitude);

      // 3. 请求相机权限
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      if (cameraStatus !== 'granted') {
        Alert.alert('权限错误', '需要相机权限才能进行现场拍照验证');
        setState(prev => ({ ...prev, loading: false }));
        return;
      }

      // 4. 打开相机
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        // 5. 生成考勤记录
        const checkInTime = new Date().toISOString();
        const newRecord = {
          id: Date.now().toString(),
          employeeId: 'EMP001',
          employeeName: '张三',
          checkInTime,
          location: {
            latitude,
            longitude,
            name: locationName
          },
          photo: result.assets[0].uri,
          status: '已签到'
        };

        // 6. 保存考勤记录（模拟数据库存储）
        setState(prev => ({
          ...prev,
          loading: false,
          isCheckingIn: true,
          location: newRecord.location,
          photo: newRecord.photo,
          checkInTime,
          attendanceRecords: [newRecord, ...prev.attendanceRecords]
        }));

        Alert.alert('签到成功', '考勤记录已生成并保存');
      } else {
        setState(prev => ({ ...prev, loading: false }));
      }
    } catch (error) {
      console.error('签到失败:', error);
      Alert.alert('签到失败', '请检查网络连接和权限设置');
      setState(prev => ({ ...prev, loading: false }));
    }
  };

  // 反向地理编码获取位置名称
  const reverseGeocode = async (latitude, longitude) => {
    try {
      const results = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });
      
      if (results.length > 0) {
        const result = results[0];
        return `${result.city || ''} ${result.street || ''} ${result.name || ''}`.trim();
      }
      return '未知位置';
    } catch (error) {
      console.error('地理编码失败:', error);
      return '未知位置';
    }
  };

  // 格式化时间
  const formatTime = (isoString) => {
    const date = new Date(isoString);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  // 自动获取当前位置
  const fetchCurrentLocation = async () => {
    try {
      setState(prev => ({ ...prev, locationLoading: true, locationError: null }));

      // 请求定位权限
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setState(prev => ({ 
          ...prev, 
          locationLoading: false, 
          locationError: '位置权限被拒绝，请在设置中开启定位权限' 
        }));
        return;
      }

      // 获取当前位置
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      
      const { latitude, longitude } = location.coords;
      const locationName = await reverseGeocode(latitude, longitude);

      setState(prev => ({
        ...prev,
        locationLoading: false,
        locationError: null,
        location: {
          latitude,
          longitude,
          name: locationName
        }
      }));
    } catch (error) {
      console.error('获取位置失败:', error);
      setState(prev => ({ 
        ...prev, 
        locationLoading: false, 
        locationError: '位置获取失败，请检查网络或位置权限' 
      }));
    }
  };

  // 处理手动输入位置
  const handleManualLocationChange = (text) => {
    setState(prev => ({ ...prev, manualLocation: text }));
  };

  const handleManualLocationSubmit = () => {
    if (state.manualLocation.trim()) {
      setState(prev => ({
        ...prev,
        location: {
          name: state.manualLocation.trim(),
          latitude: 0,
          longitude: 0
        },
        locationError: null
      }));
    }
  };

  // 页面加载时自动获取位置
  useEffect(() => {
    fetchCurrentLocation();
  }, []);

  return (
    <View style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={onBack}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>考勤管理</Text>
        <TouchableOpacity 
          style={styles.menuButton} 
          onPress={onMenuPress}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="menu" size={24} color="#111827" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* 签到区域 */}
        <View style={styles.checkInSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>现场签到</Text>
            <Text style={styles.currentDate}>{new Date().toLocaleDateString('zh-CN', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              weekday: 'long'
            })}</Text>
          </View>
          <Text style={styles.sectionDescription}>
            到达工作地点后，点击下方按钮进行定位签到和现场拍照验证
          </Text>
          
          {/* 地图显示区域 */}
          <View style={styles.mapContainer}>
            {state.locationLoading ? (
              <View style={[styles.mapPlaceholder, styles.mapPlaceholderLoading]}>
                <ActivityIndicator size="large" color="#3B82F6" />
                <Text style={styles.mapLoadingText}>正在获取位置...</Text>
              </View>
            ) : state.location ? (
              <View style={styles.mapContent}>
                {/* 模拟地图显示 */}
                <View style={styles.mapMainContainer}>
                  <View style={styles.mapBackground}>
                    {/* 地图网格背景 */}
                    <View style={styles.mapGrid} />
                    
                    {/* 模拟街道网络 */}
                    <View style={styles.mapStreet} />
                    <View style={styles.mapCrossStreet} />
                    <View style={[styles.mapStreet, { top: '70%' }]} />
                    <View style={[styles.mapCrossStreet, { left: '70%' }]} />
                    <View style={[styles.mapStreet, { top: '50%', transform: [{ rotate: '45deg' }] }]} />
                    
                    {/* 模拟建筑物 */}
                    <View style={[styles.mapBuilding, { top: '20%', left: '20%', width: 30, height: 30 }]} />
                    <View style={[styles.mapBuilding, { top: '60%', left: '30%', width: 40, height: 25 }]} />
                    <View style={[styles.mapBuilding, { top: '30%', left: '70%', width: 25, height: 35 }]} />
                    <View style={[styles.mapBuilding, { top: '70%', left: '60%', width: 35, height: 28 }]} />
                    
                    {/* 模拟公园/绿地 */}
                    <View style={styles.mapPark} />
                    
                    {/* 定位圆圈 */}
                    <View style={styles.mapCircle} />
                    <View style={styles.mapCircleInner} />
                    
                    {/* 位置标记 */}
                    <View style={styles.mapMarker}>
                      <View style={styles.mapMarkerInner}>
                        <View style={styles.mapMarkerDot} />
                      </View>
                    </View>
                    
                    {/* 地图标签 */}
                    <Text style={[styles.mapLabel, { top: '25%', left: '15%' }]}>前进路</Text>
                    <Text style={[styles.mapLabel, { top: '45%', right: '15%' }]}>太原大街</Text>
                    <Text style={[styles.mapLabel, { bottom: '20%', left: '20%' }]}>中心公园</Text>
                  </View>
                  
                  {/* 位置信息 */}
                  <View style={styles.mapInfo}>
                    <Text style={styles.mapLocationText}>{state.location.name}</Text>
                    {state.location.latitude && state.location.longitude && (
                      <Text style={styles.mapCoordinatesText}>
                        经纬度: {state.location.latitude.toFixed(4)}, {state.location.longitude.toFixed(4)}
                      </Text>
                    )}
                    <TouchableOpacity 
                      style={styles.refreshLocationButton}
                      onPress={fetchCurrentLocation}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="refresh" size={20} color="#3B82F6" />
                      <Text style={styles.refreshLocationText}>刷新位置</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : state.locationError ? (
              <View style={[styles.mapPlaceholder, styles.mapPlaceholderError]}>
                <MaterialCommunityIcons name="alert-circle" size={48} color="#EF4444" />
                <Text style={styles.mapErrorText}>{state.locationError}</Text>
                <TouchableOpacity 
                  style={styles.retryLocationButton}
                  onPress={fetchCurrentLocation}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons name="refresh" size={20} color="#3B82F6" />
                  <Text style={styles.retryLocationText}>重新获取</Text>
                </TouchableOpacity>
                <View style={styles.manualLocationContainer}>
                  <Text style={styles.manualLocationTitle}>手动输入位置:</Text>
                  <View style={styles.manualLocationInputContainer}>
                    <TextInput
                      style={styles.manualLocationInput}
                      placeholder="请输入当前位置"
                      value={state.manualLocation}
                      onChangeText={handleManualLocationChange}
                    />
                    <TouchableOpacity 
                      style={styles.manualLocationSubmit}
                      onPress={handleManualLocationSubmit}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.manualLocationSubmitText}>确定</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : (
              <View style={[styles.mapPlaceholder, styles.mapPlaceholderEmpty]}>
                <MaterialCommunityIcons name="map-search" size={48} color="#9CA3AF" />
                <Text style={styles.mapEmptyText}>正在获取当前位置...</Text>
              </View>
            )}
          </View>
          
          <TouchableOpacity 
            style={[styles.checkInButton, state.loading && styles.checkInButtonDisabled]}
            onPress={handleCheckIn}
            disabled={state.loading}
            activeOpacity={0.8}
          >
            {state.loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <MaterialCommunityIcons 
                  name={state.isCheckingIn ? "check-circle" : "account-check"} 
                  size={28} 
                  color="#FFFFFF" 
                />
                <Text style={styles.checkInButtonText}>
                  {state.isCheckingIn ? '今日已签到' : '开始签到'}
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* 签到状态显示 */}
          {state.isCheckingIn && (
            <View style={styles.checkInStatus}>
              <View style={styles.checkInStatusIconContainer}>
                <MaterialCommunityIcons name="check-circle" size={24} color="#10B981" />
              </View>
              <View style={styles.checkInStatusContent}>
                <Text style={styles.checkInStatusText}>
                  已签到于 {formatTime(state.checkInTime)}
                </Text>
                <Text style={styles.checkInStatusSubtext}>
                  签到地点: {state.location?.name || '未知位置'}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* 签到信息展示 */}
        {state.location && (
          <View style={styles.infoSection}>
            <Text style={styles.sectionTitle}>签到信息</Text>
            
            <View style={styles.infoCard}>
              <View style={styles.infoItem}>
                <View style={styles.infoIconContainer}>
                  <MaterialCommunityIcons name="map-marker" size={20} color="#3B82F6" />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>位置</Text>
                  <Text style={styles.infoValue}>{state.location.name}</Text>
                </View>
              </View>
              
              <View style={styles.infoItem}>
                <View style={styles.infoIconContainer}>
                  <MaterialCommunityIcons name="clock" size={20} color="#3B82F6" />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>时间</Text>
                  <Text style={styles.infoValue}>{formatTime(state.checkInTime)}</Text>
                </View>
              </View>
              
              <View style={styles.infoItem}>
                <View style={styles.infoIconContainer}>
                  <MaterialCommunityIcons name="account" size={20} color="#3B82F6" />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>员工</Text>
                  <Text style={styles.infoValue}>张三 (EMP001)</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* 现场照片展示 */}
        {state.photo && (
          <View style={styles.photoSection}>
            <Text style={styles.sectionTitle}>现场照片</Text>
            <View style={styles.photoContainer}>
              <Image source={{ uri: state.photo }} style={styles.photo} />
              <Text style={styles.photoLabel}>现场验证照片</Text>
              <Text style={styles.photoHint}>照片已用于考勤验证</Text>
            </View>
          </View>
        )}

        {/* 考勤记录 */}
        <View style={styles.recordsSection}>
          <Text style={styles.sectionTitle}>考勤记录</Text>
          {state.attendanceRecords.length > 0 ? (
            <View style={styles.recordsList}>
              {state.attendanceRecords.map((record, index) => (
                <TouchableOpacity 
                  key={record.id} 
                  style={styles.recordItem}
                  activeOpacity={0.7}
                >
                  <View style={styles.recordHeader}>
                    <Text style={styles.recordDate}>{formatTime(record.checkInTime)}</Text>
                    <View style={styles.recordStatus}>
                      <MaterialCommunityIcons name="check-circle" size={16} color="#10B981" />
                      <Text style={styles.recordStatusText}>{record.status}</Text>
                    </View>
                  </View>
                  <View style={styles.recordInfo}>
                    <Text style={styles.recordLocation}>{record.location.name}</Text>
                    {record.photo && (
                      <Image source={{ uri: record.photo }} style={styles.recordPhoto} />
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={styles.emptyRecords}>
              <View style={styles.emptyRecordsIconContainer}>
                <MaterialCommunityIcons name="calendar-blank" size={48} color="#9CA3AF" />
              </View>
              <Text style={styles.emptyRecordsText}>暂无考勤记录</Text>
              <Text style={styles.emptyRecordsSubtext}>点击"开始签到"按钮创建第一条考勤记录</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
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
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  backButton: {
    padding: 8,
    borderRadius: 8,
  },
  menuButton: {
    padding: 8,
    borderRadius: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  checkInSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },
  currentDate: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'right',
  },
  sectionDescription: {
    fontSize: 15,
    color: '#6B7280',
    lineHeight: 22,
    marginBottom: 20,
  },
  mapContainer: {
    marginBottom: 24,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  mapContent: {
    width: '100%',
  },
  mapPlaceholder: {
    height: 200,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    borderRadius: 16,
  },
  mapPlaceholderEmpty: {
    backgroundColor: '#F3F4F6',
  },
  mapLocationText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginTop: 12,
    marginBottom: 4,
    textAlign: 'center',
  },
  mapCoordinatesText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  mapEmptyText: {
    fontSize: 15,
    color: '#6B7280',
    marginTop: 12,
    textAlign: 'center',
  },
  mapMainContainer: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  mapBackground: {
    height: 200,
    backgroundColor: '#E0F2FE',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapGrid: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    backgroundImage: 'linear-gradient(to right, rgba(59, 130, 246, 0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(59, 130, 246, 0.2) 1px, transparent 1px)',
    backgroundSize: '20px 20px',
  },
  mapStreet: {
    position: 'absolute',
    top: '30%',
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: 2,
  },
  mapCrossStreet: {
    position: 'absolute',
    left: '40%',
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: 2,
  },
  mapMarker: {
    position: 'absolute',
    zIndex: 10,
    transform: [{ translateY: -20 }],
  },
  mapMarkerInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  mapMarkerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  mapCircle: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    backgroundColor: 'transparent',
  },
  mapCircleInner: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: 'rgba(59, 130, 246, 0.5)',
    backgroundColor: 'transparent',
  },
  mapBuilding: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  mapPark: {
    position: 'absolute',
    top: '40%',
    left: '10%',
    width: 80,
    height: 40,
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderRadius: 8,
  },
  mapLabel: {
    position: 'absolute',
    fontSize: 12,
    color: '#1F2937',
    fontWeight: '500',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1,
    elevation: 2,
  },
  mapInfo: {
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  mapPlaceholderLoading: {
    backgroundColor: '#F3F4F6',
  },
  mapLoadingText: {
    fontSize: 15,
    color: '#6B7280',
    marginTop: 12,
    textAlign: 'center',
  },
  mapPlaceholderError: {
    backgroundColor: '#FEF2F2',
  },
  mapErrorText: {
    fontSize: 15,
    color: '#EF4444',
    marginTop: 12,
    marginBottom: 16,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  refreshLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  refreshLocationText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '500',
    marginLeft: 6,
  },
  retryLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  retryLocationText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '500',
    marginLeft: 6,
  },
  manualLocationContainer: {
    width: '100%',
    paddingHorizontal: 20,
    marginTop: 16,
  },
  manualLocationTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
    marginBottom: 8,
    textAlign: 'left',
  },
  manualLocationInputContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  manualLocationInput: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    fontSize: 14,
    color: '#111827',
  },
  manualLocationSubmit: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  manualLocationSubmitText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderRadius: 16,
    gap: 12,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  checkInButtonDisabled: {
    opacity: 0.7,
  },
  checkInButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  checkInStatus: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 20,
    padding: 16,
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    gap: 12,
  },
  checkInStatusIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkInStatusContent: {
    flex: 1,
  },
  checkInStatusText: {
    fontSize: 16,
    color: '#059669',
    fontWeight: '600',
    marginBottom: 4,
  },
  checkInStatusSubtext: {
    fontSize: 14,
    color: '#10B981',
  },
  infoSection: {
    marginBottom: 24,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  infoIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoContent: {
    flex: 1,
    marginLeft: 16,
  },
  infoLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    color: '#111827',
    fontWeight: '500',
  },
  photoSection: {
    marginBottom: 24,
  },
  photoContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  photo: {
    width: 240,
    height: 240,
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  photoLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
    marginBottom: 4,
  },
  photoHint: {
    fontSize: 14,
    color: '#6B7280',
  },
  recordsSection: {
    marginBottom: 40,
  },
  recordsList: {
    gap: 16,
  },
  recordItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  recordDate: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  recordStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 12,
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
  },
  recordStatusText: {
    fontSize: 13,
    color: '#10B981',
    fontWeight: '600',
  },
  recordInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  recordLocation: {
    flex: 1,
    fontSize: 15,
    color: '#6B7280',
  },
  recordPhoto: {
    width: 56,
    height: 56,
    borderRadius: 12,
  },
  emptyRecords: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 48,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  emptyRecordsIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyRecordsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 8,
  },
  emptyRecordsSubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
});

export default AttendancePage;