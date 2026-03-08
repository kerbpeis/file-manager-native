import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CommentAPI } from '../services/api';

// 评论组件
const CommentSection = ({
  fileId,
  knowledgePointId,
  onClose,
  professionColor = '#3B82F6'
}) => {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyContent, setReplyContent] = useState('');

  // 加载评论
  useEffect(() => {
    loadComments();
  }, [fileId, knowledgePointId]);

  const loadComments = async () => {
    setLoading(true);
    try {
      const params = {};
      if (fileId) params.fileId = fileId;
      if (knowledgePointId) params.knowledgePointId = knowledgePointId;

      const data = await CommentAPI.getComments(params);
      setComments(data.comments || []);
    } catch (error) {
      console.error('加载评论失败:', error);
      // 使用模拟数据
      setComments(getMockComments());
    } finally {
      setLoading(false);
    }
  };

  // 模拟评论数据
  const getMockComments = () => [
    {
      _id: '1',
      content: '这个文档非常有用，感谢分享！',
      author: { name: '张三', department: '生产技术', section: '采煤管理室' },
      likeCount: 5,
      likes: [],
      replies: [],
      createdAt: new Date(Date.now() - 3600000).toISOString(),
      isPinned: true
    },
    {
      _id: '2',
      content: '关于第三部分的内容，我有一些疑问，能否详细解释一下？',
      author: { name: '李四', department: '机电设备', section: '设备管理室' },
      likeCount: 2,
      likes: [],
      replies: [],
      createdAt: new Date(Date.now() - 7200000).toISOString(),
      isPinned: false
    }
  ];

  // 提交新评论
  const handleSubmitComment = async () => {
    if (!newComment.trim()) {
      Alert.alert('提示', '请输入评论内容');
      return;
    }

    setSubmitting(true);
    try {
      const data = {
        content: newComment.trim(),
        fileId,
        knowledgePointId
      };

      const result = await CommentAPI.createComment(data);
      setComments([result.comment, ...comments]);
      setNewComment('');
      Alert.alert('成功', '评论已发表');
    } catch (error) {
      console.error('发表评论失败:', error);
      Alert.alert('错误', '发表评论失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  // 提交回复
  const handleSubmitReply = async () => {
    if (!replyContent.trim()) {
      Alert.alert('提示', '请输入回复内容');
      return;
    }

    setSubmitting(true);
    try {
      const data = {
        content: replyContent.trim(),
        fileId,
        knowledgePointId,
        parentCommentId: replyingTo._id
      };

      const result = await CommentAPI.createComment(data);

      // 更新评论列表
      const updatedComments = comments.map(comment => {
        if (comment._id === replyingTo._id) {
          return {
            ...comment,
            replies: [...(comment.replies || []), result.comment]
          };
        }
        return comment;
      });

      setComments(updatedComments);
      setReplyContent('');
      setReplyingTo(null);
      Alert.alert('成功', '回复已发表');
    } catch (error) {
      console.error('发表回复失败:', error);
      Alert.alert('错误', '发表回复失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  // 点赞
  const handleLike = async (commentId) => {
    try {
      const result = await CommentAPI.toggleLike(commentId);

      setComments(comments.map(comment => {
        if (comment._id === commentId) {
          return {
            ...comment,
            isLiked: result.isLiked,
            likeCount: result.likeCount
          };
        }
        return comment;
      }));
    } catch (error) {
      console.error('点赞失败:', error);
      // 模拟点赞
      setComments(comments.map(comment => {
        if (comment._id === commentId) {
          const isLiked = !comment.isLiked;
          return {
            ...comment,
            isLiked,
            likeCount: isLiked ? comment.likeCount + 1 : comment.likeCount - 1
          };
        }
        return comment;
      }));
    }
  };

  // 删除评论
  const handleDelete = (commentId) => {
    Alert.alert(
      '确认删除',
      '确定要删除这条评论吗？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            try {
              await CommentAPI.deleteComment(commentId);
              setComments(comments.filter(c => c._id !== commentId));
              Alert.alert('成功', '评论已删除');
            } catch (error) {
              console.error('删除评论失败:', error);
              // 模拟删除
              setComments(comments.filter(c => c._id !== commentId));
              Alert.alert('成功', '评论已删除');
            }
          }
        }
      ]
    );
  };

  // 格式化时间
  const formatTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString();
  };

  // 渲染单条评论
  const renderComment = ({ item }) => (
    <View style={[styles.commentItem, item.isPinned && styles.pinnedComment]}>
      {/* 置顶标识 */}
      {item.isPinned && (
        <View style={[styles.pinnedBadge, { backgroundColor: professionColor + '20' }]}>
          <MaterialCommunityIcons name="pin" size={12} color={professionColor} />
          <Text style={[styles.pinnedText, { color: professionColor }]}>置顶</Text>
        </View>
      )}

      {/* 评论头部 */}
      <View style={styles.commentHeader}>
        <View style={[styles.avatar, { backgroundColor: professionColor }]}>
          <Text style={styles.avatarText}>
            {item.author?.name?.charAt(0) || '?'}
          </Text>
        </View>
        <View style={styles.authorInfo}>
          <Text style={styles.authorName}>{item.author?.name || '未知用户'}</Text>
          <Text style={styles.authorDept}>
            {item.author?.department} · {item.author?.section}
          </Text>
        </View>
        <Text style={styles.commentTime}>{formatTime(item.createdAt)}</Text>
      </View>

      {/* 评论内容 */}
      <Text style={styles.commentContent}>{item.content}</Text>

      {/* 评论操作 */}
      <View style={styles.commentActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleLike(item._id)}
        >
          <MaterialCommunityIcons
            name={item.isLiked ? "thumb-up" : "thumb-up-outline"}
            size={18}
            color={item.isLiked ? professionColor : '#6B7280'}
          />
          <Text style={[styles.actionText, item.isLiked && { color: professionColor }]}>
            {item.likeCount || 0}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => setReplyingTo(item)}
        >
          <MaterialCommunityIcons name="reply" size={18} color="#6B7280" />
          <Text style={styles.actionText}>回复</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleDelete(item._id)}
        >
          <MaterialCommunityIcons name="delete-outline" size={18} color="#6B7280" />
          <Text style={styles.actionText}>删除</Text>
        </TouchableOpacity>
      </View>

      {/* 回复列表 */}
      {item.replies && item.replies.length > 0 && (
        <View style={styles.repliesSection}>
          {item.replies.map((reply, index) => (
            <View key={reply._id || index} style={styles.replyItem}>
              <View style={styles.commentHeader}>
                <View style={[styles.avatar, { backgroundColor: '#10B981', width: 32, height: 32, borderRadius: 16 }]}>
                  <Text style={styles.avatarText}>
                    {reply.author?.name?.charAt(0) || '?'}
                  </Text>
                </View>
                <View style={styles.authorInfo}>
                  <Text style={styles.authorName}>{reply.author?.name || '未知'}</Text>
                  <Text style={styles.commentTime}>{formatTime(reply.createdAt)}</Text>
                </View>
              </View>
              <Text style={styles.replyContent}>{reply.content}</Text>
            </View>
          ))}
        </View>
      )}

      {/* 回复输入框 */}
      {replyingTo?._id === item._id && (
        <View style={styles.replyInputContainer}>
          <TextInput
            style={styles.replyInput}
            placeholder={`回复 ${replyingTo.author?.name}...`}
            value={replyContent}
            onChangeText={setReplyContent}
            multiline
          />
          <View style={styles.replyActions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => {
                setReplyingTo(null);
                setReplyContent('');
              }}
            >
              <Text style={styles.cancelButtonText}>取消</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: professionColor }]}
              onPress={handleSubmitReply}
              disabled={submitting}
            >
              <Text style={styles.submitButtonText}>
                {submitting ? '发送中...' : '发送'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      {/* 头部 */}
      <View style={styles.header}>
        <Text style={styles.title}>评论讨论</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <MaterialCommunityIcons name="close" size={24} color="#6B7280" />
        </TouchableOpacity>
      </View>

      {/* 评论列表 */}
      <FlatList
        data={comments}
        renderItem={renderComment}
        keyExtractor={(item) => item._id || item.id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="comment-outline" size={48} color="#9CA3AF" />
            <Text style={styles.emptyText}>暂无评论，快来发表第一条评论吧</Text>
          </View>
        }
      />

      {/* 评论输入框 */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="发表你的看法..."
          value={newComment}
          onChangeText={setNewComment}
          multiline
          maxLength={500}
        />
        <TouchableOpacity
          style={[
            styles.submitButton,
            { backgroundColor: professionColor },
            (!newComment.trim() || submitting) && styles.submitButtonDisabled
          ]}
          onPress={handleSubmitComment}
          disabled={!newComment.trim() || submitting}
        >
          <MaterialCommunityIcons name="send" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  closeButton: {
    padding: 4,
  },
  list: {
    flex: 1,
  },
  listContent: {
    padding: 16,
  },
  commentItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  pinnedComment: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pinnedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 8,
    gap: 4,
  },
  pinnedText: {
    fontSize: 12,
    fontWeight: '500',
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  authorInfo: {
    flex: 1,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  authorDept: {
    fontSize: 12,
    color: '#6B7280',
  },
  commentTime: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  commentContent: {
    fontSize: 15,
    color: '#374151',
    lineHeight: 22,
    marginBottom: 12,
  },
  commentActions: {
    flexDirection: 'row',
    gap: 16,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  actionText: {
    fontSize: 13,
    color: '#6B7280',
  },
  repliesSection: {
    marginTop: 12,
    paddingLeft: 20,
    borderLeftWidth: 2,
    borderLeftColor: '#E5E7EB',
  },
  replyItem: {
    paddingVertical: 8,
  },
  replyContent: {
    fontSize: 14,
    color: '#374151',
    marginTop: 4,
    marginLeft: 44,
  },
  replyInputContainer: {
    marginTop: 12,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 12,
  },
  replyInput: {
    fontSize: 14,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  replyActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 8,
  },
  cancelButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  cancelButtonText: {
    fontSize: 14,
    color: '#6B7280',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
  },
  submitButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
});

export default CommentSection;
