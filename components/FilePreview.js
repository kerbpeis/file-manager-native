import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import FileDownloadManager from './FileDownloadManager';

// 文件预览组件
const FilePreview = ({
  visible,
  file,
  onClose,
  onCommentPress,
  professionColor = '#3B82F6'
}) => {
  const [showDownload, setShowDownload] = useState(false);

  if (!file) return null;

  // 格式化文件大小
  const formatSize = (bytes) => {
    if (!bytes) return '未知大小';
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // 格式化日期
  const formatDate = (dateString) => {
    if (!dateString) return '未知日期';
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // 获取文件图标
  const getFileIcon = (fileName) => {
    const ext = fileName?.split('.').pop()?.toLowerCase() || '';
    const iconMap = {
      'pdf': { icon: 'file-pdf-box', color: '#EF4444' },
      'doc': { icon: 'file-word', color: '#3B82F6' },
      'docx': { icon: 'file-word', color: '#3B82F6' },
      'xls': { icon: 'file-excel', color: '#10B981' },
      'xlsx': { icon: 'file-excel', color: '#10B981' },
      'ppt': { icon: 'file-powerpoint', color: '#F59E0B' },
      'pptx': { icon: 'file-powerpoint', color: '#F59E0B' },
      'jpg': { icon: 'file-image', color: '#8B5CF6' },
      'jpeg': { icon: 'file-image', color: '#8B5CF6' },
      'png': { icon: 'file-image', color: '#8B5CF6' },
      'gif': { icon: 'file-image', color: '#8B5CF6' },
      'mp4': { icon: 'file-video', color: '#EC4899' },
      'mp3': { icon: 'file-music', color: '#6366F1' },
      'zip': { icon: 'folder-zip', color: '#F59E0B' },
      'rar': { icon: 'folder-zip', color: '#F59E0B' },
      'md': { icon: 'file-document', color: '#6B7280' },
      'txt': { icon: 'file-document', color: '#6B7280' }
    };
    return iconMap[ext] || { icon: 'file', color: '#6B7280' };
  };

  // 获取文件信息
  const getFileInfo = () => {
    const ext = file.name?.split('.').pop()?.toLowerCase() || '';
    return {
      icon: getFileIcon(file.name),
      ext: ext.toUpperCase(),
      size: formatSize(file.size),
      date: formatDate(file.createdAt || file.date),
      downloads: file.downloadCount || 0,
      views: file.viewCount || 0
    };
  };

  const fileInfo = getFileInfo();

  // 处理下载完成
  const handleDownloadComplete = (url) => {
    if (url) {
      Alert.alert(
        '下载成功',
        '文件已下载到本地',
        [
          { text: '确定', style: 'default' }
        ]
      );
    }
  };

  // 处理评论
  const handleComment = () => {
    onClose?.();
    onCommentPress?.(file);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* 头部 */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <MaterialCommunityIcons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>文件详情</Text>
            <View style={styles.placeholder} />
          </View>

          {/* 文件信息 */}
          <View style={styles.content}>
            {/* 文件图标和名称 */}
            <View style={styles.fileSection}>
              <View style={[styles.fileIcon, { backgroundColor: fileInfo.icon.color + '20' }]}>
                <MaterialCommunityIcons
                  name={fileInfo.icon.icon}
                  size={48}
                  color={fileInfo.icon.color}
                />
              </View>
              <Text style={styles.fileName}>{file.name}</Text>
              <View style={styles.fileTag}>
                <Text style={styles.fileTagText}>{fileInfo.ext}</Text>
              </View>
            </View>

            {/* 文件统计 */}
            <View style={styles.statsSection}>
              <View style={styles.statItem}>
                <MaterialCommunityIcons name="harddisk" size={20} color="#6B7280" />
                <Text style={styles.statLabel}>大小</Text>
                <Text style={styles.statValue}>{fileInfo.size}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <MaterialCommunityIcons name="calendar" size={20} color="#6B7280" />
                <Text style={styles.statLabel}>上传时间</Text>
                <Text style={styles.statValue}>{fileInfo.date}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <MaterialCommunityIcons name="download" size={20} color="#6B7280" />
                <Text style={styles.statLabel}>下载</Text>
                <Text style={styles.statValue}>{fileInfo.downloads}</Text>
              </View>
            </View>

            {/* 文件描述 */}
            {file.description && (
              <View style={styles.descriptionSection}>
                <Text style={styles.descriptionTitle}>文件描述</Text>
                <Text style={styles.descriptionText}>{file.description}</Text>
              </View>
            )}

            {/* 下载管理 */}
            <View style={styles.downloadSection}>
              <Text style={styles.sectionTitle}>下载文件</Text>
              <FileDownloadManager
                fileId={file._id || file.id}
                fileName={file.name}
                fileSize={file.size}
                fileUrl={file.url}
                onDownloadComplete={handleDownloadComplete}
                professionColor={professionColor}
              />
            </View>
          </View>

          {/* 底部操作 */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.footerButton} onPress={handleComment}>
              <MaterialCommunityIcons name="comment-outline" size={22} color="#6B7280" />
              <Text style={styles.footerButtonText}>评论</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.footerButton}>
              <MaterialCommunityIcons name="star-outline" size={22} color="#6B7280" />
              <Text style={styles.footerButtonText}>收藏</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.footerButton}>
              <MaterialCommunityIcons name="share-variant" size={22} color="#6B7280" />
              <Text style={styles.footerButtonText}>分享</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.footerButton}>
              <MaterialCommunityIcons name="history" size={22} color="#6B7280" />
              <Text style={styles.footerButtonText}>历史</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#F9FAFB',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  closeButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  placeholder: {
    width: 32,
  },
  content: {
    padding: 16,
  },
  fileSection: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  fileIcon: {
    width: 96,
    height: 96,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  fileName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  fileTag: {
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  fileTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  statsSection: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  statDivider: {
    width: 1,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 8,
  },
  descriptionSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  descriptionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  descriptionText: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  downloadSection: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  footerButton: {
    alignItems: 'center',
    gap: 4,
  },
  footerButtonText: {
    fontSize: 12,
    color: '#6B7280',
  },
});

export default FilePreview;
