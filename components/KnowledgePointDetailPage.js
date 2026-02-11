import React, { useState, useRef, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Animated, Alert, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const KnowledgePointDetailPage = ({ knowledgePoint, onBack, userSection }) => {
  // 动画值
  const headerOpacity = useRef(new Animated.Value(0)).current;
  const headerTranslateY = useRef(new Animated.Value(20)).current;
  const filesOpacity = useRef(new Animated.Value(0)).current;
  const filesTranslateY = useRef(new Animated.Value(20)).current;
  const fileItemAnimations = useRef({}).current;
  
  // 检查用户权限
  const isUserSection = userSection === knowledgePoint.department;

  // 启动动画
  useEffect(() => {
    // 初始化文件项动画值
    if (knowledgePoint.files && knowledgePoint.files.length > 0) {
      knowledgePoint.files.forEach((file, index) => {
        fileItemAnimations[file.id] = {
          opacity: new Animated.Value(0),
          translateY: new Animated.Value(20)
        };
      });
    }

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
      // 启动文件项动画
      ...(knowledgePoint.files && knowledgePoint.files.length > 0 ? 
        knowledgePoint.files.map((file, index) => {
          return Animated.parallel([
            Animated.timing(fileItemAnimations[file.id].opacity, {
              toValue: 1,
              duration: 400,
              delay: index * 100,
              useNativeDriver: true,
            }),
            Animated.timing(fileItemAnimations[file.id].translateY, {
              toValue: 0,
              duration: 400,
              delay: index * 100,
              useNativeDriver: true,
            }),
          ]);
        }) : []
      )
    ]).start();
  }, [knowledgePoint]);

  // 获取文件图标
  const getFileIcon = (type) => {
    switch (type) {
      case 'pdf':
        return 'file-pdf-box';
      case 'document':
        return 'file-word';
      case 'markdown':
        return 'file-document';
      default:
        return 'file';
    }
  };

  // 获取文件图标颜色
  const getFileIconColor = (type) => {
    switch (type) {
      case 'pdf':
        return '#E53E3E'; // 红色
      case 'document':
        return '#3182CE'; // 蓝色
      case 'markdown':
        return '#805AD5'; // 紫色
      default:
        return '#3B82F6';
    }
  };

  // 获取文件图标背景色
  const getFileIconBackgroundColor = (type) => {
    switch (type) {
      case 'pdf':
        return '#FEF2F2'; // 浅红色
      case 'document':
        return '#EBF8FF'; // 浅蓝色
      case 'markdown':
        return '#F6E8FF'; // 浅紫色
      default:
        return '#EFF6FF';
    }
  };

  // 处理文件操作
  const handleFileAction = (file, action) => {
    if (!isUserSection) {
      Alert.alert('权限不足', '您没有执行此操作的权限，只有本科室成员才能操作文件');
      return;
    }

    switch (action) {
      case 'download':
        Alert.alert('下载文件', `正在下载 ${file.name}\n\n支持断点续传`, [
          { text: '取消', onPress: () => Alert.alert('下载取消', '文件下载已取消') },
          { text: '确定', onPress: () => Alert.alert('下载成功', `文件 ${file.name} 已成功下载`) }
        ]);
        break;
      case 'delete':
        Alert.alert(
          '删除文件',
          `确定要删除 ${file.name} 吗？`,
          [
            { text: '取消', style: 'cancel' },
            {
              text: '确定',
              style: 'destructive',
              onPress: () => {
                Alert.alert('删除成功', `文件 ${file.name} 已成功删除`);
              }
            }
          ]
        );
        break;
      default:
        break;
    }
  };

  // 处理上传文件
  const handleUploadFile = () => {
    if (!isUserSection) {
      Alert.alert('权限不足', '您没有执行此操作的权限，只有本科室成员才能操作文件');
      return;
    }
    
    console.log('=== Upload file button pressed ===');
    
    // 检查是否在Web环境中
    const isWeb = typeof document !== 'undefined';
    
    if (isWeb) {
      // Web环境下的文件选择逻辑
      console.log('Opening file selector for upload...');
      
      try {
        // 创建文件输入元素
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.pdf,.docx,.md,.csv,.xlsx';
        fileInput.multiple = true; // 允许选择多个文件
        fileInput.style.position = 'fixed';
        fileInput.style.top = '-100px';
        fileInput.style.left = '-100px';
        fileInput.style.opacity = '0';
        
        console.log('File input created:', fileInput);
        
        // 添加到文档
        document.body.appendChild(fileInput);
        console.log('File input added to document');
        
        // 处理文件选择
        fileInput.onchange = function(event) {
          console.log('=== File input onchange event ===');
          const files = event.target.files;
          console.log('Selected files:', files);
          console.log('Number of files:', files ? files.length : 0);
          
          if (files && files.length > 0) {
            console.log('=== Processing selected files ===');
            
            // 开始上传过程
            Alert.alert(
              '上传中', 
              `正在上传 ${files.length} 个文件...`,
              [{ text: '取消', style: 'cancel' }]
            );
            
            // 模拟上传进度
            setTimeout(() => {
              // 上传完成，显示成功提示
              Alert.alert(
                '上传成功', 
                `已成功上传 ${files.length} 个文件到 "${knowledgePoint.name}"`,
                [
                  {
                    text: '确定',
                    onPress: () => {
                      // 这里可以添加更新知识点文件列表的逻辑
                      console.log('Files uploaded successfully:', files);
                      // 实际应用中，这里应该调用API更新服务器数据
                    }
                  }
                ]
              );
            }, 2000);
          } else {
            console.log('No files selected');
            Alert.alert('提示', '请选择至少一个文件');
          }
          
          // 清理
          document.body.removeChild(fileInput);
          console.log('File input removed');
        };
        
        // 触发点击
        console.log('Triggering click on file input...');
        setTimeout(() => {
          try {
            fileInput.click();
            console.log('File input click triggered successfully');
            console.log('File selector dialog should be open');
          } catch (clickError) {
            console.error('Error triggering file input click:', clickError);
            Alert.alert('提示', '请确保您在电脑端使用此功能');
            document.body.removeChild(fileInput);
          }
        }, 100);
        
      } catch (error) {
        console.error('Error in handleUploadFile:', error);
        Alert.alert('提示', '请确保您在电脑端使用此功能');
      }
    } else {
      // 移动设备上的文件选择逻辑
      console.log('Opening mobile file selector...');
      
      // 显示文件选择选项
      Alert.alert(
        '选择文件',
        '请选择要上传的文件类型',
        [
          {
            text: '从文件应用选择',
            onPress: async () => {
              try {
                // 检查是否有expo-document-picker
                let DocumentPicker;
                try {
                  DocumentPicker = require('expo-document-picker').DocumentPicker;
                } catch (importError) {
                  console.warn('expo-document-picker not available');
                  Alert.alert('提示', '文件应用功能暂时不可用');
                  return;
                }
                
                // 打开文件选择器
                const result = await DocumentPicker.getDocumentAsync({
                  type: '*/*',
                  multiple: true,
                });
                
                console.log('Document picker result:', result);
                
                if (!result.canceled && result.assets && result.assets.length > 0) {
                  const selectedFiles = result.assets;
                  console.log('Selected files:', selectedFiles);
                  
                  // 开始上传过程
                  Alert.alert(
                    '上传中', 
                    `正在上传 ${selectedFiles.length} 个文件...`,
                    [{ text: '取消', style: 'cancel' }]
                  );
                  
                  // 模拟上传进度
                  setTimeout(() => {
                    // 上传完成，显示成功提示
                    Alert.alert(
                      '上传成功', 
                      `已成功上传 ${selectedFiles.length} 个文件到 "${knowledgePoint.name}"`,
                      [
                        {
                          text: '确定',
                          onPress: () => {
                            // 这里可以添加更新知识点文件列表的逻辑
                            console.log('Files uploaded successfully:', selectedFiles);
                            // 实际应用中，这里应该调用API更新服务器数据
                          }
                        }
                      ]
                    );
                  }, 2000);
                } else {
                  console.log('No files selected from document picker');
                }
              } catch (error) {
                console.error('Error selecting from document picker:', error);
                Alert.alert('提示', '选择文件时发生错误，请重试');
              }
            }
          },
          {
            text: '从相册选择',
            onPress: async () => {
              try {
                // 检查是否有expo-image-picker
                let ImagePicker;
                try {
                  ImagePicker = require('expo-image-picker').ImagePicker;
                } catch (importError) {
                  console.warn('expo-image-picker not available');
                  Alert.alert('提示', '相册功能暂时不可用');
                  return;
                }
                
                // 请求相册权限
                const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                
                if (status !== 'granted') {
                  Alert.alert('权限不足', '需要相册权限才能选择文件');
                  return;
                }
                
                // 打开相册选择器
                const result = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ImagePicker.MediaTypeOptions.All,
                  allowsEditing: false,
                  quality: 1,
                  allowsMultipleSelection: true,
                });
                
                console.log('Image picker result:', result);
                
                if (!result.canceled && result.assets && result.assets.length > 0) {
                  const selectedFiles = result.assets;
                  console.log('Selected files:', selectedFiles);
                  
                  // 开始上传过程
                  Alert.alert(
                    '上传中', 
                    `正在上传 ${selectedFiles.length} 个文件...`,
                    [{ text: '取消', style: 'cancel' }]
                  );
                  
                  // 模拟上传进度
                  setTimeout(() => {
                    // 上传完成，显示成功提示
                    Alert.alert(
                      '上传成功', 
                      `已成功上传 ${selectedFiles.length} 个文件到 "${knowledgePoint.name}"`,
                      [
                        {
                          text: '确定',
                          onPress: () => {
                            // 这里可以添加更新知识点文件列表的逻辑
                            console.log('Files uploaded successfully:', selectedFiles);
                            // 实际应用中，这里应该调用API更新服务器数据
                          }
                        }
                      ]
                    );
                  }, 2000);
                } else {
                  console.log('No files selected from gallery');
                }
              } catch (error) {
                console.error('Error selecting from gallery:', error);
                Alert.alert('提示', '选择文件时发生错误，请重试');
              }
            }
          },
          {
            text: '拍照',
            onPress: async () => {
              try {
                // 检查是否有expo-image-picker
                let ImagePicker;
                try {
                  ImagePicker = require('expo-image-picker').ImagePicker;
                } catch (importError) {
                  console.warn('expo-image-picker not available');
                  Alert.alert('提示', '相机功能暂时不可用');
                  return;
                }
                
                // 请求相机权限
                const { status } = await ImagePicker.requestCameraPermissionsAsync();
                
                if (status !== 'granted') {
                  Alert.alert('权限不足', '需要相机权限才能拍照');
                  return;
                }
                
                // 打开相机
                const result = await ImagePicker.launchCameraAsync({
                  mediaTypes: ImagePicker.MediaTypeOptions.Images,
                  allowsEditing: true,
                  aspect: [4, 3],
                  quality: 1,
                });
                
                console.log('Camera result:', result);
                
                if (!result.canceled && result.assets && result.assets.length > 0) {
                  const selectedFile = result.assets[0];
                  console.log('Selected file:', selectedFile);
                  
                  // 开始上传过程
                  Alert.alert(
                    '上传中', 
                    '正在上传文件...',
                    [{ text: '取消', style: 'cancel' }]
                  );
                  
                  // 模拟上传进度
                  setTimeout(() => {
                    // 上传完成，显示成功提示
                    Alert.alert(
                      '上传成功', 
                      `已成功上传文件到 "${knowledgePoint.name}"`,
                      [
                        {
                          text: '确定',
                          onPress: () => {
                            // 这里可以添加更新知识点文件列表的逻辑
                            console.log('File uploaded successfully:', selectedFile);
                            // 实际应用中，这里应该调用API更新服务器数据
                          }
                        }
                      ]
                    );
                  }, 2000);
                } else {
                  console.log('No photo taken');
                }
              } catch (error) {
                console.error('Error taking photo:', error);
                Alert.alert('提示', '拍照时发生错误，请重试');
              }
            }
          },
          {
            text: '取消',
            style: 'cancel'
          }
        ]
      );
    }
  };

  return (
    <View style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={styles.topNavBar}>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={onBack}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.topNavTitle} numberOfLines={1}>{knowledgePoint.name}</Text>
        <TouchableOpacity 
          style={styles.topNavRight}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="bell-outline" size={24} color="#6B7280" />
        </TouchableOpacity>
      </View>
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* 文件操作按钮 */}
        <View style={styles.actionButtons}>
          {isUserSection && (
            <TouchableOpacity 
              style={[styles.actionButton, { backgroundColor: '#3B82F6' }]}
              onPress={handleUploadFile}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="upload" size={20} color="#FFFFFF" />
              <Text style={styles.actionButtonText}>上传文件</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity 
            style={[styles.actionButton, styles.secondaryActionButton]}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="file-search" size={20} color="#3B82F6" />
            <Text style={[styles.actionButtonText, { color: '#3B82F6' }]}>搜索文件</Text>
          </TouchableOpacity>
        </View>

        {/* 文件列表 */}
        <Animated.View 
          style={[
            styles.filesSection, 
            {
              opacity: filesOpacity,
              transform: [{ translateY: filesTranslateY }]
            }
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>文件列表</Text>
            <Text style={styles.sectionSubtitle}>{knowledgePoint.fileCount} 个文件</Text>
          </View>
          <View style={styles.filesList}>
            {knowledgePoint.files && knowledgePoint.files.length > 0 ? (
              knowledgePoint.files.map((file, index) => (
                <Animated.View 
                  key={file.id}
                  style={[
                    fileItemAnimations[file.id] && {
                      opacity: fileItemAnimations[file.id].opacity,
                      transform: [{ translateY: fileItemAnimations[file.id].translateY }]
                    }
                  ]}
                >
                  <TouchableOpacity 
                    style={[
                      styles.fileItem,
                      index === knowledgePoint.files.length - 1 && styles.fileItemLast
                    ]}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.fileIconContainer, { backgroundColor: getFileIconBackgroundColor(file.type) }]}>
                      <MaterialCommunityIcons 
                        name={getFileIcon(file.type)} 
                        size={24} 
                        color={getFileIconColor(file.type)} 
                      />
                    </View>
                    <View style={styles.fileInfo}>
                      <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
                      <Text style={styles.fileMeta}>{file.size} · {file.date}</Text>
                    </View>
                    <View style={styles.fileActions}>
                      {/* 下载按钮 - 所有用户可见 */}
                      <TouchableOpacity 
                        style={[styles.fileActionButton, { backgroundColor: '#EFF6FF' }]}
                        onPress={() => handleFileAction(file, 'download')}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons name="download" size={16} color="#3B82F6" />
                      </TouchableOpacity>
                      
                      {/* 删除按钮 - 仅本科室用户可见 */}
                      {isUserSection && (
                        <TouchableOpacity 
                          style={[styles.fileActionButton, { backgroundColor: '#FEF2F2' }]}
                          onPress={() => handleFileAction(file, 'delete')}
                          activeOpacity={0.7}
                        >
                          <MaterialCommunityIcons name="delete" size={16} color="#EF4444" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </TouchableOpacity>
                </Animated.View>
              ))
            ) : (
              <View style={styles.emptyContainer}>
                <MaterialCommunityIcons name="folder-open" size={64} color="#D1D5DB" />
                <Text style={styles.emptyText}>暂无文件</Text>
                {isUserSection && (
                  <Text style={styles.emptySubtext}>点击上传按钮添加文件</Text>
                )}
              </View>
            )}
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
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
    borderBottomColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    width: '100%',
    zIndex: 100,
  },
  backButton: {
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  topNavTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    marginHorizontal: 16,
  },
  topNavRight: {
    padding: 10,
    borderRadius: 12,
  },
  content: {
    flex: 1,
    padding: 16,
    paddingBottom: 80,
  },
  // 知识点详情
  knowledgeHeader: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  knowledgeIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  knowledgeDescription: {
    fontSize: 16,
    color: '#6B7280',
    lineHeight: 24,
    marginBottom: 16,
  },
  knowledgeStats: {
    flexDirection: 'row',
    gap: 16,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statText: {
    fontSize: 14,
    color: '#6B7280',
  },
  // 操作按钮
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  secondaryActionButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // 文件列表
  filesSection: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: -0.5,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  filesList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  fileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    backgroundColor: '#FFFFFF',
  },
  fileItemLast: {
    borderBottomWidth: 0,
  },
  fileIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
    lineHeight: 20,
  },
  fileMeta: {
    fontSize: 13,
    color: '#6B7280',
  },
  fileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileActionButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    activeOpacity: 0.7,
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
});

export default KnowledgePointDetailPage;