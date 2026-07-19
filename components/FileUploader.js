import React, { useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  Alert,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import StorageManager from '../utils/StorageManager';

const FILE_UPLOAD_DEBUG = typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_DEBUG_FILE_UPLOAD === '1';
const debugLog = (...args) => {
  if (FILE_UPLOAD_DEBUG) console.log(...args);
};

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

  const getLimitedFiles = useCallback((files) => {
    const selectedFiles = Array.from(files || []);
    if (selectedFiles.length > maxFiles) {
      Alert.alert('文件数量超出限制', `本次最多选择 ${maxFiles} 个文件，已自动保留前 ${maxFiles} 个。`);
    }
    return selectedFiles.slice(0, maxFiles);
  }, [maxFiles]);
  
  // 选择文件后写入本地持久化存储
  const persistSelectedFiles = useCallback(async (files) => {
    const limitedFiles = getLimitedFiles(files);
    if (limitedFiles.length === 0 || !knowledgePointId) return;
    
    setIsUploading(true);
    
    try {
      // 将文件保存到持久化存储
      const savedFiles = [];
      
      for (const file of limitedFiles) {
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
        debugLog('保存文件结果:', saveResult);
        savedFiles.push(fileData);
      }
      
      onUploadComplete?.(savedFiles);
      setIsUploading(false);
    } catch (error) {
      console.error('上传失败:', error);
      Alert.alert('错误', '上传失败，请重试');
      setIsUploading(false);
    }
  }, [getLimitedFiles, knowledgePointId, onUploadComplete]);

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
        const files = getLimitedFiles(event.target.files);
        onFilesSelected?.(files);
        persistSelectedFiles(files);
      };
      
      document.body.appendChild(fileInput);
      fileInput.click();
      document.body.removeChild(fileInput);
    } else {
      // 移动端文件选择
      const tryDocumentPicker = async () => {
        try {
          // 动态导入 DocumentPicker
          debugLog('开始动态导入 DocumentPicker');
          const documentPickerModule = await import('expo-document-picker');
          const DocumentPicker = documentPickerModule.DocumentPicker || documentPickerModule.default || documentPickerModule;
          debugLog('DocumentPicker 动态导入成功:', !!DocumentPicker);
          
          if (!DocumentPicker) {
            throw new Error('DocumentPicker 未定义');
          }
          
          debugLog('调用 DocumentPicker.getDocumentAsync');
          const result = await DocumentPicker.getDocumentAsync({
            type: '*/*',
            multiple: multiple,
          });
          
          debugLog('DocumentPicker 结果:', result);
          
          if (!result.canceled && result.assets) {
            const files = getLimitedFiles(result.assets);
            debugLog('选择了多个文件:', files.length);
            onFilesSelected?.(files);
            persistSelectedFiles(files);
          } else if (!result.canceled && result.uri) {
            const files = getLimitedFiles([result]);
            debugLog('选择了单个文件:', result);
            onFilesSelected?.(files);
            persistSelectedFiles(files);
          } else {
            debugLog('用户取消了文件选择');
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
  }, [acceptTypes, getLimitedFiles, multiple, onFilesSelected, persistSelectedFiles]);
  

  
  return (
    <View style={[styles.container, style]}>
      <TouchableOpacity 
        style={[styles.uploadButton, isUploading && styles.uploadButtonDisabled]}
        onPress={handleFileSelect}
        disabled={isUploading}
        activeOpacity={0.7}
      >
        <View style={styles.uploadIcon}>
          <MaterialCommunityIcons 
            name={isUploading ? "progress-clock" : "tray-arrow-up"} 
            size={30} 
            color="#1478F2" 
          />
        </View>
        <Text style={styles.uploadButtonText}>
          {isUploading ? '正在上传文件' : '点击或拖拽上传文件'}
        </Text>
        <Text style={styles.uploadHint}>支持 PDF、Word、Excel、图片等常用资料格式</Text>
      </TouchableOpacity>
      
      {/* 上传进度指示器 */}
      {isUploading && (
        <View style={styles.loadingIndicator}>
          <MaterialCommunityIcons name="progress-clock" size={16} color="#2563EB" />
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
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 176,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 24,
    paddingVertical: 24,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#B8D7F5',
  },
  uploadIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF4FF',
    borderWidth: 1,
    borderColor: '#D3E8FF',
    marginBottom: 14,
    shadowColor: '#1478F2',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 2,
  },
  uploadButtonDisabled: {
    opacity: 0.72,
  },
  uploadButtonText: {
    color: '#101828',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  uploadHint: {
    color: '#667085',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 7,
  },
  loadingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    marginTop: 10,
    backgroundColor: '#EAF4FF',
    borderWidth: 1,
    borderColor: '#D3E8FF',
    borderRadius: 8,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: '#1478F2',
    fontWeight: '500',
  },
});

export default FileUploader;
