import React, { memo } from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';

const FileCard = ({ file, onAction, userDepartment }) => {
  // 检查用户是否有访问权限
  const hasPermission = () => {
    // 部门管理员可以访问自己部门的文件
    if (userDepartment === file.department) {
      return true;
    }
    // 系统管理员可以访问所有文件
    if (userDepartment === '系统管理员') {
      return true;
    }
    // 共享文件可以被所有用户访问
    return file.shared;
  };

  // 根据文件类型获取图标
  const getFileIcon = () => {
    switch (file.type) {
      case 'pdf':
        return '📄';
      case 'word':
        return '📝';
      case 'excel':
        return '📊';
      case 'powerpoint':
        return '🎨';
      case 'image':
        return '🖼️';
      case 'video':
        return '🎬';
      case 'audio':
        return '🎵';
      case 'zip':
        return '📦';
      default:
        return '📁';
    }
  };

  return (
    <TouchableOpacity style={styles.container}>
      <View style={styles.fileIcon}>
        <Text style={styles.fileIconText}>{getFileIcon()}</Text>
      </View>
      
      <View style={styles.fileInfo}>
        <Text style={styles.fileName}>{file.name}</Text>
        <View style={styles.fileMeta}>
          <Text style={styles.fileMetaText}>{file.modified}</Text>
          <Text style={styles.fileMetaText}>•</Text>
          <Text style={styles.fileMetaText}>{file.size}</Text>
          <Text style={styles.fileMetaText}>•</Text>
          <Text style={styles.fileMetaText}>{file.department}</Text>
        </View>
      </View>
      
      {hasPermission() && (
        <TouchableOpacity 
          style={styles.fileActions} 
          onPress={() => onAction(file)}
        >
          <Text style={styles.fileActionsText}>⋮</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  fileIcon: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  fileIconText: {
    fontSize: 24,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
    marginBottom: 4,
  },
  fileMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fileMetaText: {
    fontSize: 12,
    color: '#6B7280',
    marginRight: 4,
    marginLeft: 4,
  },
  fileActions: {
    padding: 8,
  },
  fileActionsText: {
    fontSize: 20,
    color: '#6B7280',
  },
});

export default memo(FileCard);