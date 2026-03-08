import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FileAPI } from '../services/api';

// 文件下载管理器组件
const FileDownloadManager = ({
  fileId,
  fileName,
  fileSize,
  fileUrl,
  onDownloadComplete,
  onCancel,
  professionColor = '#3B82F6'
}) => {
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStatus, setDownloadStatus] = useState('idle'); // idle, downloading, completed, error
  const [downloadError, setDownloadError] = useState('');

  // 下载文件
  const startDownload = async () => {
    if (!fileId && !fileUrl) {
      Alert.alert('错误', '无效的文件信息');
      return;
    }

    setDownloadStatus('downloading');
    setDownloadProgress(0);

    try {
      // 模拟下载进度
      const progressInterval = setInterval(() => {
        setDownloadProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return prev;
          }
          return prev + 10;
        });
      }, 200);

      // 如果有fileId，调用API获取下载链接
      if (fileId) {
        const result = await FileAPI.downloadFile(fileId);
        // 模拟下载完成
        clearInterval(progressInterval);
        setDownloadProgress(100);
        setTimeout(() => {
          setDownloadStatus('completed');
          onDownloadComplete?.(result.downloadUrl || fileUrl);
        }, 500);
      } else {
        // 直接下载
        clearInterval(progressInterval);
        setDownloadProgress(100);
        setTimeout(() => {
          setDownloadStatus('completed');
          onDownloadComplete?.(fileUrl);
        }, 500);
      }
    } catch (error) {
      console.error('下载失败:', error);
      setDownloadError(error.message || '下载失败');
      setDownloadStatus('error');
    }
  };

  // 取消下载
  const cancelDownload = () => {
    setDownloadStatus('idle');
    setDownloadProgress(0);
    setDownloadError('');
    onCancel?.();
  };

  // 重新下载
  const retryDownload = () => {
    setDownloadError('');
    startDownload();
  };

  // 格式化文件大小
  const formatSize = (bytes) => {
    if (!bytes) return '未知大小';
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // 获取文件图标
  const getFileIcon = (fileName) => {
    const ext = fileName?.split('.').pop()?.toLowerCase() || '';
    const iconMap = {
      'pdf': 'file-pdf-box',
      'doc': 'file-word',
      'docx': 'file-word',
      'xls': 'file-excel',
      'xlsx': 'file-excel',
      'ppt': 'file-powerpoint',
      'pptx': 'file-powerpoint',
      'jpg': 'file-image',
      'jpeg': 'file-image',
      'png': 'file-image',
      'gif': 'file-image',
      'mp4': 'file-video',
      'mp3': 'file-music',
      'zip': 'folder-zip',
      'rar': 'folder-zip',
      'md': 'file-document',
      'txt': 'file-document'
    };
    return iconMap[ext] || 'file';
  };

  // 渲染
  const renderContent = () => {
    switch (downloadStatus) {
      case 'idle':
        return (
          <View style={styles.idleContainer}>
            <View style={[styles.fileIcon, { backgroundColor: professionColor + '20' }]}>
              <MaterialCommunityIcons
                name={getFileIcon(fileName)}
                size={32}
                color={professionColor}
              />
            </View>
            <View style={styles.fileInfo}>
              <Text style={styles.fileName} numberOfLines={1}>{fileName}</Text>
              <Text style={styles.fileSize}>{formatSize(fileSize)}</Text>
            </View>
            <TouchableOpacity
              style={[styles.downloadButton, { backgroundColor: professionColor }]}
              onPress={startDownload}
            >
              <MaterialCommunityIcons name="download" size={20} color="#FFFFFF" />
              <Text style={styles.downloadButtonText}>下载</Text>
            </TouchableOpacity>
          </View>
        );

      case 'downloading':
        return (
          <View style={styles.downloadingContainer}>
            <View style={styles.progressContainer}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressText}>下载中...</Text>
                <Text style={styles.progressPercent}>{downloadProgress}%</Text>
              </View>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${downloadProgress}%`, backgroundColor: professionColor }
                  ]}
                />
              </View>
            </View>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={cancelDownload}
            >
              <MaterialCommunityIcons name="close" size={20} color="#6B7280" />
              <Text style={styles.cancelButtonText}>取消</Text>
            </TouchableOpacity>
          </View>
        );

      case 'completed':
        return (
          <View style={styles.completedContainer}>
            <View style={[styles.statusIcon, { backgroundColor: '#10B98120' }]}>
              <MaterialCommunityIcons name="check-circle" size={32} color="#10B981" />
            </View>
            <Text style={styles.completedText}>下载完成</Text>
            <TouchableOpacity
              style={[styles.downloadAgainButton, { borderColor: professionColor }]}
              onPress={retryDownload}
            >
              <MaterialCommunityIcons name="refresh" size={18} color={professionColor} />
              <Text style={[styles.downloadAgainText, { color: professionColor }]}>
                重新下载
              </Text>
            </TouchableOpacity>
          </View>
        );

      case 'error':
        return (
          <View style={styles.errorContainer}>
            <View style={[styles.statusIcon, { backgroundColor: '#EF442020' }]}>
              <MaterialCommunityIcons name="alert-circle" size={32} color="#EF4444" />
            </View>
            <Text style={styles.errorText}>{downloadError || '下载失败'}</Text>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: professionColor }]}
              onPress={retryDownload}
            >
              <MaterialCommunityIcons name="refresh" size={18} color="#FFFFFF" />
              <Text style={styles.retryButtonText}>重试</Text>
            </TouchableOpacity>
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <View style={styles.container}>
      {renderContent()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
  },
  // 等待下载状态
  idleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fileIcon: {
    width: 56,
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  fileSize: {
    fontSize: 13,
    color: '#6B7280',
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  downloadButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  // 下载中状态
  downloadingContainer: {
    gap: 12,
  },
  progressContainer: {
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressText: {
    fontSize: 14,
    color: '#6B7280',
  },
  progressPercent: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  progressBar: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 4,
  },
  cancelButtonText: {
    fontSize: 14,
    color: '#6B7280',
  },
  // 下载完成状态
  completedContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  statusIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  completedText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10B981',
    marginBottom: 12,
  },
  downloadAgainButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  downloadAgainText: {
    fontSize: 14,
    fontWeight: '500',
  },
  // 下载错误状态
  errorContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  errorText: {
    fontSize: 14,
    color: '#EF4444',
    marginBottom: 12,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default FileDownloadManager;
