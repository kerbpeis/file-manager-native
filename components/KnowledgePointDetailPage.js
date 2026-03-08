import React, { useState, useRef, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Animated, Alert, Platform, TextInput, Linking } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import FileUploader from './FileUploader';
import StorageManager from '../utils/StorageManager';

// 知识点详情页 - 支持持久化存储
const KnowledgePointDetailPage = ({ knowledgePoint: initialKnowledgePoint, onBack, userSection, onUpdateKnowledgePoint }) => {
  // 安全初始化状态
  const [knowledgePoint, setKnowledgePoint] = useState(initialKnowledgePoint || {
    name: '未知知识点',
    description: '暂无描述',
    files: []
  });
  
  // 编辑状态
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  
  // 被选中的文件
  const [selectedFiles, setSelectedFiles] = useState([]);
  
  // 从持久化存储加载文件
  useEffect(() => {
    const loadFiles = async () => {
      console.log('=== 进入知识点详情页 ===');
      console.log('知识点信息:', initialKnowledgePoint);
      console.log('用户科室:', userSection);
      
      if (initialKnowledgePoint?.id) {
        console.log('加载知识点文件:', initialKnowledgePoint.id);
        const storedFiles = await StorageManager.getFilesForKnowledgePoint(initialKnowledgePoint.id);
        console.log('加载到的文件数量:', storedFiles.length);
        setKnowledgePoint(prev => ({
          ...prev,
          files: storedFiles
        }));
      }
    };
    
    loadFiles();
  }, [initialKnowledgePoint?.id]);
  
  // 同步知识点数据到编辑状态
  useEffect(() => {
    setEditName(knowledgePoint.name || '');
    setEditDescription(knowledgePoint.description || '');
  }, [knowledgePoint]);

  //权限检查 - 只有同科室的人员才能进行管理工作（同专业同科室）
  // userSection是用户所在的科室（如"采煤管理室"），knowledgePoint.department是知识点所属科室
  const isUserSection = userSection && knowledgePoint && knowledgePoint.department && (
    // userSection可能是字符串（科室名称）或对象（包含department）
    (typeof userSection === 'string' && userSection === knowledgePoint.department) ||
    (typeof userSection === 'object' && 
      userSection.department === knowledgePoint.department)
  );
  
  // 调试权限检查
  console.log('权限检查详细信息:', {
    userSectionType: typeof userSection,
    userDepartment: userSection?.department,
    knowledgeDepartment: knowledgePoint?.department,
    isUserSection
  });
  
  // 确保知识点数据结构完整
  const hasValidKnowledgePoint = knowledgePoint && knowledgePoint.id !== undefined && knowledgePoint.id !== null;
  
  // 开始编辑
  const startEditing = () => {
    setIsEditing(true);
  };
  
  // 保存编辑
  const saveEditing = async () => {
    if (!editName.trim()) {
      if (Platform.OS === 'web') {
        window.alert('知识点名称不能为空');
      } else {
        Alert.alert('错误', '知识点名称不能为空');
      }
      return;
    }
    
    try {
      const updatedKnowledgePoint = {
        ...knowledgePoint,
        name: editName.trim(),
        description: editDescription.trim(),
        updatedAt: new Date().toISOString()
      };
      
      // 更新状态
      setKnowledgePoint(updatedKnowledgePoint);
      
      // 通知父组件更新
      if (onUpdateKnowledgePoint) {
        onUpdateKnowledgePoint(updatedKnowledgePoint);
      }
      
      // 保存到存储
      await StorageManager.updateKnowledgePoint(updatedKnowledgePoint);
      
      // 退出编辑状态
      setIsEditing(false);
      
      // 显示成功提示
      if (Platform.OS === 'web') {
        window.alert('知识点信息已更新');
      } else {
        Alert.alert('成功', '知识点信息已更新');
      }
    } catch (error) {
      console.error('保存知识点信息失败:', error);
      if (Platform.OS === 'web') {
        window.alert(`保存失败：${error.message || '未知错误'}`);
      } else {
        Alert.alert('错误', `保存失败：${error.message || '未知错误'}`);
      }
    }
  };
  
  // 取消编辑
  const cancelEditing = () => {
    setIsEditing(false);
    // 重置编辑值
    setEditName(knowledgePoint.name || '');
    setEditDescription(knowledgePoint.description || '');
  };
  
  // 调试信息
  console.log('权限检查详情:', {
    userSection: JSON.stringify(userSection),
    knowledgePoint: JSON.stringify(knowledgePoint),
    isUserSection,
    userDept: userSection?.department,
    knowledgeDept: knowledgePoint?.department,
    userProf: userSection?.profession,
    knowledgeProf: knowledgePoint?.profession
  });
  
  // 统一处理文件操作
  const handleFileOperation = async (operation, file) => {
    console.log(`=== 执行文件操作: ${operation} ===`);
    console.log('文件信息:', file);
    console.log('知识点ID:', knowledgePoint.id);

    // 权限检查 - 只有同科室人员才能进行管理操作
    if (!isUserSection) {
      console.log('权限不足，拒绝操作');
      Alert.alert('权限不足', '您没有权限进行此操作，只有同科室人员才能管理文件');
      return;
    }

    try {
      // 确保知识点数据结构完整
      if (!hasValidKnowledgePoint) {
        console.error('知识点数据结构不完整，无法执行操作');
        Alert.alert('错误', '知识点数据结构不完整，无法执行操作');
        return;
      }
      
      switch(operation) {
        case 'copy':
          // 复制文件
          if (Platform.OS === 'web') {
            const copyName = prompt('复制文件', `请输入副本文件名：`, `${file.name}_副本`);
            if (copyName && copyName.trim() !== '') {
              const allFiles = await StorageManager.getFilesForKnowledgePoint(knowledgePoint.id);
              const copiedFile = {
                ...file,
                id: Date.now() + Math.floor(Math.random() * 1000),
                name: copyName,
                uploadDate: new Date().toISOString()
              };
              const updatedFiles = [...allFiles, copiedFile];
              await StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, updatedFiles);
              setKnowledgePoint(prev => ({ ...prev, files: updatedFiles }));
              window.alert('成功，文件已复制');
            }
          } else {
            Alert.prompt(
              '复制文件',
              `请输入副本文件名：`,
              [
                { text: '取消', style: 'cancel' },
                { 
                  text: '复制',
                  style: 'default',
                  onPress: async (copyName) => {
                    if (copyName && copyName.trim() !== '') {
                      const allFiles = await StorageManager.getFilesForKnowledgePoint(knowledgePoint.id);
                      const copiedFile = {
                        ...file,
                        id: Date.now() + Math.floor(Math.random() * 1000),
                        name: copyName,
                        uploadDate: new Date().toISOString()
                      };
                      const updatedFiles = [...allFiles, copiedFile];
                      await StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, updatedFiles);
                      setKnowledgePoint(prev => ({ ...prev, files: updatedFiles }));
                      Alert.alert('成功', '文件已复制');
                    }
                  }
                }
              ],
              'plain-text',
              `${file.name}_副本`
            );
          }
          break;
          
        case 'rename':
          // 重命名文件
          if (Platform.OS === 'web') {
            const newName = prompt('重命名文件', `请输入新文件名：`, file.name);
            if (newName && newName.trim() !== '') {
              const allFiles = await StorageManager.getFilesForKnowledgePoint(knowledgePoint.id);
              const updatedFiles = allFiles.map(f => {
                if (f.id === file.id || f.name === file.name) {
                  return { ...f, name: newName };
                }
                return f;
              });
              await StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, updatedFiles);
              setKnowledgePoint(prev => ({ ...prev, files: updatedFiles }));
              window.alert('成功，文件已重命名');
            }
          } else {
            Alert.prompt(
              '重命名文件',
              `请输入新文件名：`,
              [
                { text: '取消', style: 'cancel' },
                { 
                  text: '重命名',
                  style: 'default',
                  onPress: async (newName) => {
                    if (newName && newName.trim() !== '') {
                      const allFiles = await StorageManager.getFilesForKnowledgePoint(knowledgePoint.id);
                      const updatedFiles = allFiles.map(f => {
                        if (f.id === file.id || f.name === file.name) {
                          return { ...f, name: newName };
                        }
                        return f;
                      });
                      await StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, updatedFiles);
                      setKnowledgePoint(prev => ({ ...prev, files: updatedFiles }));
                      Alert.alert('成功', '文件已重命名');
                    }
                  }
                }
              ],
              'plain-text',
              file.name
            );
          }
          break;
          
        case 'download':
          // 下载文件
          console.log('=== 开始下载文件 ===', file);
          console.log('文件名:', file.name);
          console.log('文件 URI:', file.uri);
          console.log('文件数据是否存在:', !!file.data);
          console.log('文件数据类型:', typeof file.data);
          console.log('文件数据长度:', file.data ? file.data.length : 0);
          
          try {
            if (file.uri && file.uri.startsWith('http')) {
              // 有网络 URL，直接下载
              console.log('使用 URI 下载');
              const link = document.createElement('a');
              link.href = file.uri;
              link.download = file.name || 'download';
              link.target = '_blank';
              link.rel = 'noopener noreferrer';
              document.body.appendChild(link);
              link.click();
              setTimeout(() => {
                document.body.removeChild(link);
              }, 100);
              Alert.alert('成功', '文件开始下载');
            } else if (file.data && typeof file.data === 'string') {
              // 只有 base64 数据，转换为 Blob 后下载
              console.log('使用 base64 数据下载文件:', file.name);
              
              // 移除 base64 前缀（如果有）
              let base64Data = file.data;
              if (file.data.includes('base64,')) {
                base64Data = file.data.split('base64,')[1];
                console.log('已移除 base64 前缀');
              }
              
              console.log('Base64 数据长度:', base64Data.length);
              console.log('Base64 数据前 50 个字符:', base64Data.substring(0, 50));
              
              // 验证 base64 数据
              if (!base64Data || base64Data.trim() === '') {
                Alert.alert('错误', '文件数据为空');
                return;
              }
              
              // 将 base64 转换为二进制
              const binaryString = atob(base64Data);
              const bytes = new Uint8Array(binaryString.length);
              for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
              }
              
              console.log('创建 Blob，大小:', bytes.length, '字节');
              
              // 创建 Blob
              const mimeType = file.mimeType || file.type || 'application/octet-stream';
              const blob = new Blob([bytes], { type: mimeType });
              console.log('Blob 创建成功，类型:', mimeType, '大小:', blob.size);
              
              // 创建临时 URL 并下载
              const url = URL.createObjectURL(blob);
              console.log('创建 Blob URL:', url);
              
              const link = document.createElement('a');
              link.href = url;
              link.download = file.name || 'download';
              link.style.display = 'none';
              document.body.appendChild(link);
              
              console.log('触发下载，文件名:', file.name);
              link.click();
              
              // 清理
              setTimeout(() => {
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
                console.log('清理完成');
              }, 500); // 增加延迟确保下载触发
              
              Alert.alert('成功', '文件下载已触发，请查看浏览器下载文件夹');
            } else {
              console.log('文件数据不可用');
              Alert.alert('提示', `文件 ${file.name} 数据不可用，无法下载\nURI: ${file.uri || '无'}\nData: ${file.data ? '存在' : '无'}`);
            }
          } catch (error) {
            console.error('下载失败，错误详情:', error);
            console.error('错误堆栈:', error.stack);
            Alert.alert('错误', `下载失败：${error.message}\n请查看控制台日志获取详细信息`);
          }
          break;
          
        case 'delete':
          // 删除文件
          console.log('删除文件操作:', { fileId: file.id, fileName: file.name, knowledgePointId: knowledgePoint.id });
          
          // 验证文件数据
          if (!file || !file.id) {
            console.error('文件数据不完整，无法执行删除操作');
            if (Platform.OS === 'web') {
              window.alert('文件数据不完整，无法执行删除操作');
            } else {
              Alert.alert('错误', '文件数据不完整，无法执行删除操作');
            }
            break;
          }
          
          // 统一的删除确认对话框
          const showDeleteConfirm = (onConfirm) => {
            if (Platform.OS === 'web') {
              const confirmed = window.confirm(`确认删除\n\n文件：${file.name}\n操作：永久删除\n提示：此操作不可恢复，请谨慎操作。`);
              if (confirmed) {
                onConfirm();
              }
            } else {
              Alert.alert(
                '确认删除',
                `文件：${file.name}\n操作：永久删除\n提示：此操作不可恢复，请谨慎操作。`,
                [
                  { text: '取消', style: 'cancel' },
                  {
                    text: '删除',
                    style: 'destructive',
                    onPress: onConfirm
                  }
                ]
              );
            }
          };
          
          // 执行删除操作
          const performDelete = async () => {
            try {
              // 执行删除操作
              const deleteResult = await StorageManager.deleteFileFromKnowledgePoint(knowledgePoint.id, file.id);
              console.log('删除操作结果:', deleteResult);
              
              if (!deleteResult) {
                throw new Error('删除操作失败');
              }
              
              // 重新从存储中读取文件列表以确保数据同步
              const storedFiles = await StorageManager.getFilesForKnowledgePoint(knowledgePoint.id);
              console.log('删除后文件数量:', storedFiles.length);
              
              if (!Array.isArray(storedFiles)) {
                throw new Error('文件列表格式错误');
              }
              
              // 检查文件是否真正被删除
              const fileStillExists = storedFiles.some(f => f.id == file.id);
              if (fileStillExists) {
                console.log('文件删除失败，文件仍然存在');
                if (Platform.OS === 'web') {
                  window.alert('文件删除失败，请重试');
                } else {
                  Alert.alert('错误', '文件删除失败，请重试');
                }
                return;
              }
              
              // 更新状态
              setKnowledgePoint(prev => ({
                ...prev,
                files: storedFiles,
                fileCount: storedFiles.length
              }));
              
              // 显示成功提示
              if (Platform.OS === 'web') {
                window.alert('文件已成功删除');
              } else {
                Alert.alert('成功', '文件已成功删除');
              }
              console.log('文件删除完成');
            } catch (error) {
              console.error('删除文件失败:', error);
              // 显示错误提示
              if (Platform.OS === 'web') {
                window.alert(`错误：删除文件失败，请重试。\n${error.message || '未知错误'}`);
              } else {
                Alert.alert('错误', `删除文件失败，请重试。\n${error.message || '未知错误'}`);
              }
            }
          };
          
          // 显示确认对话框
          showDeleteConfirm(performDelete);
          break;
          
        default:
          console.warn('未知的文件操作:', operation);
      }
    } catch (error) {
      console.error(`执行文件操作 ${operation} 失败:`, error);
      Alert.alert('错误', `操作失败: ${error.message || '未知错误'}`);
    }
  };
  
  // 切换文件选择状态
  const toggleFileSelection = (file) => {
    const fileId = String(file.id);
    if (selectedFiles.includes(fileId)) {
      // 如果已选中，则取消选中
      setSelectedFiles(selectedFiles.filter(id => id !== fileId));
    } else {
      // 如果未选中，则添加到选中列表
      setSelectedFiles([...selectedFiles, fileId]);
    }
  };
  
  // 批量重命名文件
  const batchRenameFiles = () => {
    if (selectedFiles.length === 0) return;
    
    const selectedFileNames = knowledgePoint.files
      ?.filter(file => selectedFiles.includes(String(file.id)))
      .map(file => file.name)
      .join('\n');
    
    if (Platform.OS === 'web') {
      const newName = prompt(`将重命名以下文件:\n${selectedFileNames}\n\n请输入新文件名（包含扩展名）:`, '');
      if (newName && newName.trim() !== '') {
        const allFiles = knowledgePoint.files || [];
        let renameIndex = 1;
        const updatedFiles = allFiles.map(file => {
          if (selectedFiles.includes(String(file.id))) {
            // 获取原文件的扩展名
            const originalExtension = file.name.split('.').pop();
            const newFileName = newName.includes('.') ? newName : `${newName}.${originalExtension}`;
            const finalName = selectedFiles.length > 1 ? `${newFileName.split('.')[0]}_${renameIndex}.${newFileName.split('.').pop()}` : newFileName;
            renameIndex++;
            return { 
              ...file, 
              name: finalName
            };
          }
          return file;
        });
        
        StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, updatedFiles);
        setKnowledgePoint(prev => ({ ...prev, files: updatedFiles }));
        setSelectedFiles([]);
        Alert.alert('成功', `已重命名 ${selectedFiles.length} 个文件`);
      }
    } else {
      Alert.prompt(
        '批量重命名',
        `将重命名以下文件:\n${selectedFileNames}\n\n请输入新文件名（包含扩展名）:`,
        [
          { text: '取消', style: 'cancel' },
          {
            text: '重命名',
            onPress: (newName) => {
              if (newName && newName.trim() !== '') {
                const allFiles = knowledgePoint.files || [];
                let renameIndex = 1;
                const updatedFiles = allFiles.map(file => {
                  if (selectedFiles.includes(String(file.id))) {
                    const originalExtension = file.name.split('.').pop();
                    const newFileName = newName.includes('.') ? newName : `${newName}.${originalExtension}`;
                    const finalName = selectedFiles.length > 1 ? `${newFileName.split('.')[0]}_${renameIndex}.${newFileName.split('.').pop()}` : newFileName;
                    renameIndex++;
                    return { 
                      ...file, 
                      name: finalName
                    };
                  }
                  return file;
                });
                
                StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, updatedFiles);
                setKnowledgePoint(prev => ({ ...prev, files: updatedFiles }));
                setSelectedFiles([]);
                Alert.alert('成功', `已重命名 ${selectedFiles.length} 个文件`);
              }
            }
          }
        ],
        'plain-text',
        ''
      );
    }
  };
  
  // 批量下载文件
  const batchDownloadFiles = () => {
    if (selectedFiles.length === 0) return;
    
    const selectedFilesData = knowledgePoint.files?.filter(file => 
      selectedFiles.includes(String(file.id))
    ) || [];
    
    selectedFilesData.forEach((file, index) => {
      setTimeout(() => {
        handleFileOperation('download', file);
      }, index * 300);
    });
    
    Alert.alert('成功', `开始下载 ${selectedFiles.length} 个文件`);
  };
  
  // 批量删除文件
  const batchDeleteFiles = async () => {
    if (selectedFiles.length === 0) {
      console.log('没有选中的文件，跳过删除');
      if (Platform.OS === 'web') {
        window.alert('请先选择要删除的文件');
      } else {
        Alert.alert('提示', '请先选择要删除的文件');
      }
      return;
    }
    
    // 权限检查
    if (!isUserSection) {
      console.log('权限不足，拒绝批量删除操作');
      if (Platform.OS === 'web') {
        window.alert('权限不足，只有同科室人员才能管理文件');
      } else {
        Alert.alert('权限不足', '您没有权限进行此操作，只有同科室人员才能管理文件');
      }
      return;
    }
    
    // 确保知识点数据结构完整
    if (!hasValidKnowledgePoint) {
      console.error('知识点数据结构不完整，无法执行批量删除操作');
      if (Platform.OS === 'web') {
        window.alert('知识点数据结构不完整，无法执行操作');
      } else {
        Alert.alert('错误', '知识点数据结构不完整，无法执行操作');
      }
      return;
    }
    
    console.log('=== 开始批量删除 ===');
    console.log('选中的文件 ID:', selectedFiles);
    console.log('知识点 ID:', knowledgePoint.id);
    
    // 统一的删除确认对话框
    const showDeleteConfirm = (onConfirm) => {
      if (Platform.OS === 'web') {
        const confirmed = window.confirm(`确认批量删除\n\n数量：${selectedFiles.length} 个文件\n操作：永久删除\n提示：此操作不可恢复，请谨慎操作。`);
        if (confirmed) {
          onConfirm();
        }
      } else {
        Alert.alert(
          '确认批量删除',
          `数量：${selectedFiles.length} 个文件\n操作：永久删除\n提示：此操作不可恢复，请谨慎操作。`,
          [
            { text: '取消', style: 'cancel' },
            {
              text: '删除',
              style: 'destructive',
              onPress: onConfirm
            }
          ]
        );
      }
    };
    
    // 执行删除操作
    const performDelete = async () => {
      try {
        // 获取当前所有文件
        const allFiles = await StorageManager.getFilesForKnowledgePoint(knowledgePoint.id);
        console.log('删除前文件数量:', allFiles.length);
        
        if (!Array.isArray(allFiles)) {
          throw new Error('文件列表格式错误');
        }
        
        // 过滤掉要删除的文件
        const filteredFiles = allFiles.filter(file => 
          !selectedFiles.includes(String(file.id))
        );
        console.log('删除后文件数量:', filteredFiles.length);
        
        // 检查是否有文件被删除
        if (filteredFiles.length === allFiles.length) {
          console.log('没有文件被删除');
          if (Platform.OS === 'web') {
            window.alert('没有文件被删除，请检查选择的文件是否存在');
          } else {
            Alert.alert('提示', '没有文件被删除，请检查选择的文件是否存在');
          }
          return;
        }
        
        // 一次性保存过滤后的文件列表
        const saveResult = await StorageManager.saveFilesForKnowledgePoint(knowledgePoint.id, filteredFiles);
        console.log('保存操作结果:', saveResult);
        
        if (!saveResult) {
          throw new Error('保存文件列表失败');
        }
        
        // 更新状态
        setKnowledgePoint(prev => ({
          ...prev,
          files: filteredFiles,
          fileCount: filteredFiles.length
        }));
        
        // 清空选择
        setSelectedFiles([]);
        console.log('状态更新完成');
        
        // 显示成功提示
        if (Platform.OS === 'web') {
          window.alert(`已成功删除 ${allFiles.length - filteredFiles.length} 个文件`);
        } else {
          Alert.alert('成功', `已成功删除 ${allFiles.length - filteredFiles.length} 个文件`);
        }
      } catch (error) {
        console.error('批量删除失败:', error);
        // 显示错误提示
        if (Platform.OS === 'web') {
          window.alert(`错误：删除文件失败，请重试。\n${error.message || '未知错误'}`);
        } else {
          Alert.alert('错误', `删除文件失败，请重试。\n${error.message || '未知错误'}`);
        }
      }
    };
    
    // 显示确认对话框
    showDeleteConfirm(performDelete);
  };
  
  // 渲染批量操作面板
  const renderBatchActions = () => {
    if (selectedFiles.length === 0 || !isUserSection) return null;
    
    return (
      <View style={styles.batchActionsContainer}>
        <Text style={styles.selectedCountText}>{selectedFiles.length} 个文件被选中</Text>
        <View style={styles.batchActionsRow}>
          <TouchableOpacity 
            style={styles.batchActionButton}
            onPress={batchRenameFiles}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="pencil" size={20} color="#FFFFFF" />
            <Text style={styles.batchActionText}>重命名</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.batchActionButton}
            onPress={batchDownloadFiles}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="download" size={20} color="#FFFFFF" />
            <Text style={styles.batchActionText}>下载</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.batchActionButton}
            onPress={batchDeleteFiles}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="delete" size={20} color="#FFFFFF" />
            <Text style={styles.batchActionText}>删除</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };
  
  // 获取文件图标
  const getFileIcon = (fileName) => {
    if (!fileName) return 'file-document-outline';
    
    const extension = fileName.toLowerCase().split('.').pop();
    
    switch (extension) {
      case 'pdf':
        return 'file-pdf-box';
      case 'doc':
      case 'docx':
        return 'file-word';
      case 'xls':
      case 'xlsx':
        return 'file-excel';
      case 'ppt':
      case 'pptx':
        return 'file-powerpoint';
      case 'txt':
        return 'file-document-outline';
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
      case 'bmp':
        return 'file-image';
      case 'mp4':
      case 'avi':
      case 'mov':
      case 'wmv':
        return 'file-video';
      case 'mp3':
      case 'wav':
      case 'flac':
        return 'file-music';
      case 'zip':
      case 'rar':
      case '7z':
      case 'tar':
        return 'zip-box';
      case 'csv':
        return 'table';
      case 'md':
        return 'file-document-edit';
      default:
        return 'file-document-outline';
    }
  };
  
  // 获取文件图标颜色
  const getFileIconColor = (fileName) => {
    if (!fileName) return '#3B82F6';
    
    const extension = fileName.toLowerCase().split('.').pop();
    
    switch (extension) {
      case 'pdf':
        return '#EF4444'; // 红色
      case 'doc':
      case 'docx':
        return '#3B82F6'; // 蓝色
      case 'xls':
      case 'xlsx':
        return '#10B981'; // 绿色
      case 'ppt':
      case 'pptx':
        return '#F59E0B'; // 橙色
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
      case 'bmp':
        return '#8B5CF6'; // 紫色
      case 'mp4':
      case 'avi':
      case 'mov':
      case 'wmv':
        return '#EC4899'; // 粉色
      case 'mp3':
      case 'wav':
      case 'flac':
        return '#A855F7'; // 紫色
      case 'zip':
      case 'rar':
      case '7z':
      case 'tar':
        return '#6B7280'; // 灰色
      case 'csv':
        return '#10B981'; // 绿色
      case 'md':
        return '#6366F1'; // 靛蓝色
      default:
        return '#3B82F6'; // 默认蓝色
    }
  };

  // 渲染文件项
  const renderFileItem = (file, index) => {
    const fileId = String(file.id);
    const isSelected = selectedFiles.includes(fileId);
    
    return (
      <View key={fileId || index}>
        <View 
          style={[styles.fileItem, index === knowledgePoint.files.length - 1 && styles.fileItemLast]}
        >
          <View style={styles.fileIconContainer}>
            <MaterialCommunityIcons 
              name={getFileIcon(file.name)}
              size={24} 
              color={getFileIconColor(file.name)}
            />
          </View>
          <View style={styles.fileInfo}>
            <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
            <View style={styles.fileMeta}>
              <Text style={styles.fileSize}>{file.size || '未知大小'}</Text>
              <Text style={styles.fileDate}>{file.uploadDate ? new Date(file.uploadDate).toLocaleDateString() : '未知日期'}</Text>
            </View>
          </View>

          {/* 文件勾选框 */}
          <TouchableOpacity 
            style={[styles.checkbox, isSelected && styles.checkboxChecked]}
            onPress={() => {
              console.log('文件对象:', file);
              toggleFileSelection(file);
            }}
            activeOpacity={0.7}
          >
            {isSelected && (
              <MaterialCommunityIcons 
                name="check" 
                size={14} 
                color="#FFFFFF" 
              />
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={styles.topNavBar}>
        <TouchableOpacity 
          style={styles.backButton}
          activeOpacity={0.7}
          onPress={onBack}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.topNavTitle} numberOfLines={1}>
          {knowledgePoint.name || '知识点详情'}
        </Text>
        {isUserSection && (
          <TouchableOpacity 
            style={styles.editButton}
            activeOpacity={0.7}
            onPress={isEditing ? cancelEditing : startEditing}
          >
            <MaterialCommunityIcons 
              name={isEditing ? "close" : "pencil"} 
              size={24} 
              color="#1F2937" 
            />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>



        {/* 现代化文件上传组件 - 仅管理员可见 */}
        {isUserSection && (
          <FileUploader 
          knowledgePointId={knowledgePoint?.id}
          onFilesSelected={(files) => {
            console.log('已选择文件:', files);
          }}
          onUploadComplete={async (files) => {
            console.log('上传完成:', files);
            Alert.alert('成功', `已成功上传 ${files.length} 个文件`);
                    
            // 上传完成后重新加载文件列表
            if (knowledgePoint?.id) {
              const storedFiles = await StorageManager.getFilesForKnowledgePoint(knowledgePoint.id);
              console.log('重新加载文件数量:', storedFiles.length);
              setKnowledgePoint(prev => ({
                ...prev,
                files: storedFiles,
                fileCount: storedFiles.length
              }));
            }
          }}
          maxFiles={10}
          acceptTypes={['.pdf', '.docx', '.md', '.csv', '.xlsx', '.jpg', '.png']}
          style={{ marginBottom: 24 }}
        />
        )}
                
        {/* 知识点信息编辑区域 */}
        {isEditing ? (
          <View style={{ padding: 16, backgroundColor: '#FFFFFF', borderRadius: 12, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 }}>
            <Text style={{ fontSize: 14, color: '#374151', fontWeight: '600', marginBottom: 8 }}>
              编辑知识点信息
            </Text>
            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 12, color: '#6B7280', marginBottom: 4 }}>
                知识点名称 *
              </Text>
              <TextInput
                style={styles.editInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="请输入知识点名称"
                placeholderTextColor="#9CA3AF"
                maxLength={50}
              />
            </View>
            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 12, color: '#6B7280', marginBottom: 4 }}>
                知识点描述
              </Text>
              <TextInput
                style={[styles.editInput, styles.editTextArea]}
                value={editDescription}
                onChangeText={setEditDescription}
                placeholder="请输入知识点描述"
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={4}
                maxLength={200}
              />
            </View>
            <View style={styles.editButtons}>
              <TouchableOpacity
                style={[styles.editButtonSecondary, styles.editButtonCancel]}
                onPress={cancelEditing}
                activeOpacity={0.7}
              >
                <Text style={styles.editButtonSecondaryText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editButtonPrimary, styles.editButtonSave]}
                onPress={saveEditing}
                activeOpacity={0.7}
              >
                <Text style={styles.editButtonPrimaryText}>保存</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={{ padding: 12, backgroundColor: '#F3F4F6', borderRadius: 8, marginBottom: 16 }}>
            <Text style={{ fontSize: 12, color: '#374151', fontWeight: '600', marginBottom: 8 }}>
              权限调试信息:
            </Text>
            <Text style={{ fontSize: 11, color: '#6B7280', marginBottom: 4 }}>
              {'用户科室: ' + JSON.stringify(userSection)}
            </Text>
            <Text style={{ fontSize: 11, color: '#6B7280', marginBottom: 4 }}>
              {'知识点科室: ' + (knowledgePoint?.department || '未设置')}
            </Text>
            <Text style={{ fontSize: 11, color: '#6B7280', marginBottom: 4 }}>
              {'权限状态: ' + (isUserSection ? '✓ 有权限' : '✗ 无权限')}
            </Text>
          </View>
        )}

        {/* 文件列表 */}
        <View style={styles.filesSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>相关文件</Text>
            <Text style={styles.sectionSubtitle}>
              {knowledgePoint.files?.length || 0} 个文件
            </Text>
          </View>
          <View style={styles.filesList}>
            {knowledgePoint.files && knowledgePoint.files.length > 0 ? (
              knowledgePoint.files.map((file, index) => renderFileItem(file, index))
            ) : (
              <View style={styles.emptyContainer}>
                <MaterialCommunityIcons name="folder-open-outline" size={48} color="#D1D5DB" />
                <Text style={styles.emptyText}>暂无文件</Text>
                {isUserSection ? (
                  <Text style={styles.emptySubtext}>点击上传按钮添加文件</Text>
                ) : (
                  <Text style={styles.emptySubtext}>您无权限上传文件</Text>
                )}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
      
      {/* 批量操作面板 */}
      {renderBatchActions()}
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
  editButton: {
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
  content: {
    flex: 1,
    padding: 16,
    paddingBottom: 80,
  },

  // 操作按钮
  actionButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
    backgroundColor: '#F3F4F6',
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
    flexDirection: 'row',
    gap: 10,
  },
  fileSize: {
    fontSize: 12,
    color: '#6B7280',
  },
  fileDate: {
    fontSize: 12,
    color: '#6B7280',
  },
  fileActionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB', // 深蓝色，与上传按钮和批量按钮色调一致
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  renameButton: {
    backgroundColor: '#FFF7ED',
  },
  downloadButton: {
    backgroundColor: '#EFF6FF',
  },
  deleteButton: {
    backgroundColor: '#FEF2F2',
  },
  fileActionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // 单个文件管理面板样式
  singleFileActionPanel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  singleFileActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  singleRenameButton: {
    backgroundColor: '#FFF7ED',
  },
  singleCopyButton: {
    backgroundColor: '#F9FAFB',
  },
  singleDownloadButton: {
    backgroundColor: '#EFF6FF',
  },
  singleDeleteButton: {
    backgroundColor: '#FEF2F2',
  },
  singleFileActionText: {
    fontSize: 12,
    fontWeight: '500',
  },
  singleFileActionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  
  // 圆形勾选框
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    backgroundColor: '#FFFFFF',
  },
  checkboxChecked: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  
  // 批量操作区域 - 弹出式
  batchActionsContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  selectedCountText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
    textAlign: 'center',
  },
  batchActionsRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
  },
  batchActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6', // 亮蓝色，与上传文件按钮颜色一致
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
  batchActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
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
  // 编辑相关样式
  editInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1F2937',
    backgroundColor: '#FFFFFF',
  },
  editTextArea: {
    height: 100,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  editButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  editButtonPrimary: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonSecondary: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  editButtonSave: {
    backgroundColor: '#3B82F6',
  },
  editButtonCancel: {
    backgroundColor: '#FFFFFF',
  },
  editButtonPrimaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  editButtonSecondaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
});

export default KnowledgePointDetailPage;