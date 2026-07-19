import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { forumPosts, users } from '../data/socialData';

export default function PostDetailPage({ postId, onBack }) {
  const [comment, setComment] = useState('');
  const [post, setPost] = useState(null);
  
  // 查找帖子数据
  React.useEffect(() => {
    const foundPost = forumPosts.find(p => p.id === postId);
    if (foundPost) {
      setPost(foundPost);
    }
  }, [postId]);
  
  // 处理评论提交
  const handleComment = useCallback(() => {
    if (comment.trim() && post) {
      const now = new Date().toISOString();
      const nextComment = {
        id: `comment-${Date.now()}`,
        postId: post.id,
        author: users[0],
        content: comment.trim(),
        createdAt: now,
        likes: 0,
      };
      setPost((current) => current
        ? { ...current, comments: [...(current.comments || []), nextComment] }
        : current);
      setComment('');
    }
  }, [comment, post]);
  
  if (!post) {
    return (
      <View style={styles.container}>
        <Text>加载中...</Text>
      </View>
    );
  }
  
  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* 顶部导航栏 */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>帖子详情</Text>
        <View style={styles.headerRight} />
      </View>
      
      {/* 帖子内容 */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* 帖子头部 */}
        <View style={styles.postHeader}>
          <View style={styles.postAuthor}>
            <View style={[styles.avatar, { backgroundColor: post.author.avatarColor }]}>
              <Text style={styles.avatarText}>{post.author.name.charAt(0)}</Text>
            </View>
            <View style={styles.authorInfo}>
              <Text style={styles.authorName}>{post.author.name}</Text>
              <Text style={styles.postTime}>{post.createdAt}</Text>
            </View>
          </View>
          <View style={[styles.categoryBadge, { backgroundColor: post.categoryColor }]}>
            <MaterialCommunityIcons name={post.categoryIcon} size={14} color="white" />
            <Text style={styles.categoryBadgeText}>{post.categoryName}</Text>
          </View>
        </View>
        
        {/* 帖子标题和内容 */}
        <Text style={styles.postTitle}>{post.title}</Text>
        <Text style={styles.postContent}>{post.content}</Text>
        
        {/* 帖子标签 */}
        {post.tags.length > 0 && (
          <View style={styles.postTags}>
            {post.tags.map((tag, index) => (
              <View key={index} style={styles.tag}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))}
          </View>
        )}
        
        {/* 帖子互动 */}
        <View style={styles.postActions}>
          <TouchableOpacity style={styles.actionButton} activeOpacity={0.7}>
            <MaterialCommunityIcons name="thumb-up-outline" size={24} color="#6B7280" />
            <Text style={styles.actionText}>{post.likes}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} activeOpacity={0.7}>
            <MaterialCommunityIcons name="comment-outline" size={24} color="#6B7280" />
            <Text style={styles.actionText}>{post.comments.length}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} activeOpacity={0.7}>
            <MaterialCommunityIcons name="share-outline" size={24} color="#6B7280" />
            <Text style={styles.actionText}>分享</Text>
          </TouchableOpacity>
        </View>
        
        {/* 评论区 */}
        <View style={styles.commentsSection}>
          <Text style={styles.commentsTitle}>评论 ({post.comments.length})</Text>
          
          {post.comments.map((comment, index) => (
            <View key={index} style={styles.commentItem}>
              <View style={[styles.avatar, { backgroundColor: comment.author.avatarColor }]}>
                <Text style={styles.avatarText}>{comment.author.name.charAt(0)}</Text>
              </View>
              <View style={styles.commentContent}>
                <View style={styles.commentHeader}>
                  <Text style={styles.commentAuthor}>{comment.author.name}</Text>
                  <Text style={styles.commentTime}>{comment.createdAt}</Text>
                </View>
                <Text style={styles.commentText}>{comment.content}</Text>
                <View style={styles.commentActions}>
                  <TouchableOpacity style={styles.commentAction} activeOpacity={0.7}>
                    <MaterialCommunityIcons name="thumb-up-outline" size={16} color="#6B7280" />
                    <Text style={styles.commentActionText}>{comment.likes}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.commentAction} activeOpacity={0.7}>
                    <MaterialCommunityIcons name="reply" size={16} color="#6B7280" />
                    <Text style={styles.commentActionText}>回复</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
      
      {/* 评论输入框 */}
      <View style={styles.commentInputContainer}>
        <TextInput
          style={styles.commentInput}
          placeholder="写下你的评论..."
          value={comment}
          onChangeText={setComment}
          multiline
          maxLength={200}
        />
        <TouchableOpacity 
          style={[styles.sendButton, !comment.trim() && styles.sendButtonDisabled]}
          onPress={handleComment}
          disabled={!comment.trim()}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="send" size={20} color="white" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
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
    borderBottomColor: '#E1E8ED',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  backButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: '#E1E8ED',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2C3E50',
  },
  headerRight: {
    width: 40,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  postAuthor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '600',
    color: 'white',
  },
  authorInfo: {
    flex: 1,
  },
  authorName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 4,
  },
  postTime: {
    fontSize: 14,
    color: '#6B7280',
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  categoryBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: 'white',
  },
  postTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  postContent: {
    fontSize: 16,
    color: '#4B5563',
    lineHeight: 24,
    marginBottom: 16,
  },
  postTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
  },
  tagText: {
    fontSize: 14,
    color: '#6B7280',
  },
  postActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    marginBottom: 20,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  actionText: {
    fontSize: 14,
    color: '#6B7280',
  },
  commentsSection: {
    marginBottom: 80,
  },
  commentsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 16,
  },
  commentItem: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  commentContent: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  commentAuthor: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  commentTime: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  commentText: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
    marginBottom: 8,
  },
  commentActions: {
    flexDirection: 'row',
    gap: 16,
  },
  commentAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  commentActionText: {
    fontSize: 12,
    color: '#6B7280',
  },
  commentInputContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  commentInput: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    maxHeight: 100,
    marginRight: 12,
    fontSize: 14,
    color: '#111827',
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#93C5FD',
  },
});
