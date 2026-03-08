import React, { useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  Alert,
  Platform,
  Linking
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import StorageManager from '../utils/StorageManager';

// 移除条件导入，改为在运行时动态导入

// 简洁的移动端文件上传组件
const FileUploader = ({ 
  onFilesSelected, 
  onUploadComplete, 
  maxFiles = 10,
  acceptTypes = ['.pdf', '.docx', '.md', '.csv', '.xlsx', '.jpg', '.png', '.jpeg', '.gif'],
  multiple = true,
  style,
  knowledgePointId  // 新增：知识点ID，用于持久化存储
}) => {
  const [isUploading, setIsUploading] = useState(false);
  
  // 处理文件选择
  const handleFileSelect = useCallback(async () => {
    if (Platform.OS === 'web') {
      // Web环境使用原生文件选择器
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = acceptTypes.join(',');
      fileInput.multiple = multiple;
      fileInput.style.display = 'none';
      
      fileInput.onchange = (event) => {
        const files = Array.from(event.target.files);
        onFilesSelected?.(files);
        
        // 模拟上传过程
        simulateUpload(files);
      };
      
      document.body.appendChild(fileInput);
      fileInput.click();
      document.body.removeChild(fileInput);
    } else {
      // 移动端文件选择
      const tryDocumentPicker = async () => {
        try {
          // 动态导入 DocumentPicker
          console.log('开始动态导入 DocumentPicker');
          const documentPickerModule = await import('expo-document-picker');
          const DocumentPicker = documentPickerModule.DocumentPicker || documentPickerModule.default || documentPickerModule;
          console.log('DocumentPicker 动态导入成功:', !!DocumentPicker);
          
          if (!DocumentPicker) {
            throw new Error('DocumentPicker 未定义');
          }
          
          console.log('调用 DocumentPicker.getDocumentAsync');
          const result = await DocumentPicker.getDocumentAsync({
            type: '*/*',
            multiple: multiple,
          });
          
          console.log('DocumentPicker 结果:', result);
          
          if (!result.canceled && result.assets) {
            console.log('选择了多个文件:', result.assets.length);
            onFilesSelected?.(result.assets);
            simulateUpload(result.assets);
          } else if (!result.canceled && result.uri) {
            console.log('选择了单个文件:', result);
            onFilesSelected?.([result]);
            simulateUpload([result]);
          } else {
            console.log('用户取消了文件选择');
          }
        } catch (error) {
          console.error('DocumentPicker 错误:', error);
          Alert.alert(
            '上传错误',
            '文件选择失败，请重试。\n\n错误信息: ' + (error.message || '未知错误'),
            [{ text: '确定', style: 'default' }]
          );
        }
      };
      
      // 直接调用 DocumentPicker
      tryDocumentPicker();
    }
  }, [acceptTypes, multiple, onFilesSelected]);
  
  // 模拟上传过程并保存到持久化存储
  const simulateUpload = async (files) => {
    if (files.length === 0 || !knowledgePointId) return;
    
    setIsUploading(true);
    
    try {
      // 将文件保存到持久化存储
      const savedFiles = [];
      
      for (const file of files) {
        // 准备文件数据
        const fileData = {
          id: Date.now() + Math.floor(Math.random() * 1000), // 确保有唯一的 ID
          name: file.name || file.uri?.split('/').pop() || `文件_${Date.now()}`,
          size: file.size || '未知大小',
          type: file.type || '未知类型',
          uri: file.uri || '',
          uploadDate: new Date().toISOString(),
          lastModified: file.lastModified || Date.now()
        };
        
        // 在 Web 环境下，需要读取文件的 base64 数据
        if (Platform.OS === 'web' && file instanceof File) {
          // 使用 FileReader 读取文件内容为 base64
          const base64Data = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file); // 这会返回包含 data:image/jpeg;base64, 前缀的完整数据
          });
          
          fileData.data = base64Data; // 保存完整的 base64 数据（包含前缀）
          fileData.mimeType = file.type || 'application/octet-stream';
        }
        
        // 保存到存储（使用 await 调用异步方法）
        const saveResult = await StorageManager.addFileToKnowledgePoint(knowledgePointId, fileData);
        console.log('保存文件结果:', saveResult);
        savedFiles.push(fileData);
      }
      
      // 模拟上传延迟
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      onUploadComplete?.(savedFiles);
      setIsUploading(false);
    } catch (error) {
      console.error('上传失败:', error);
      Alert.alert('错误', '上传失败，请重试');
      setIsUploading(false);
    }
  };
  

  
  return (
    <View style={[styles.container, style]}>
      <TouchableOpacity 
        style={[styles.uploadButton, isUploading && styles.uploadButtonDisabled]}
        onPress={handleFileSelect}
        disabled={isUploading}
        activeOpacity={0.7}
      >
        <MaterialCommunityIcons 
          name={isUploading ? "progress-clock" : "upload"} 
          size={20} 
          color="#FFFFFF" 
        />
        <Text style={styles.uploadButtonText}>
          {isUploading ? '上传中...' : '上传文件'}
        </Text>
      </TouchableOpacity>
      
      {/* 上传进度指示器 */}
      {isUploading && (
        <View style={styles.loadingIndicator}>
          <MaterialCommunityIcons name="progress-clock" size={16} color="#3B82F6" />
          <Text style={styles.loadingText}>上传中...</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  uploadButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  uploadButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    marginTop: 10,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '500',
  },
});

export default FileUploader;