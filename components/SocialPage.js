import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Dimensions
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { forumPosts as initialForumPosts, categories, users } from '../data/socialData';
// 导入知识图谱组件
import KnowledgeUniverseV4 from './KnowledgeUniverseV4';

export default function SocialPage({ onBack, onPostPress }) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showPostModal, setShowPostModal] = useState(false);
  const [forumPosts, setForumPosts] = useState(initialForumPosts);
  const [newPost, setNewPost] = useState({
    title: '',
    content: '',
    category: categories[0]?.id || 'tech',
    tags: ''
  });
  const [filteredPosts, setFilteredPosts] = useState(initialForumPosts);
  // 添加状态来控制显示知识图谱还是帖子列表
  const [showKnowledgeGraph, setShowKnowledgeGraph] = useState(true);
  
  // 根据分类筛选帖子
  useEffect(() => {
    if (selectedCategory === 'all') {
      setFilteredPosts(forumPosts);
    } else {
      setFilteredPosts(forumPosts.filter(post => post.category === selectedCategory));
    }
  }, [forumPosts, selectedCategory]);
  
  // 处理发帖
  const handlePost = useCallback(() => {
    if (newPost.title.trim() && newPost.content.trim()) {
      const category = categories.find((item) => item.id === newPost.category) || categories[0];
      const now = new Date().toISOString();
      const createdPost = {
        id: `post-${Date.now()}`,
        title: newPost.title.trim(),
        content: newPost.content.trim(),
        author: users[0],
        category: category.id,
        categoryName: category.name,
        categoryIcon: category.icon,
        categoryColor: category.color,
        tags: newPost.tags.split(/\s+/).map((tag) => tag.trim()).filter(Boolean),
        createdAt: now,
        updatedAt: now,
        likes: 0,
        comments: [],
        status: 'active',
      };
      setForumPosts((current) => [createdPost, ...current]);
      setShowPostModal(false);
      setNewPost({
        title: '',
        content: '',
        category: categories[0]?.id || 'tech',
        tags: ''
      });
    }
  }, [newPost]);
  
  // 处理分类选择
  const handleCategorySelect = useCallback((category) => {
    setSelectedCategory(category);
  }, []);
  
  return (
    <View style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>社区论坛</Text>
        <TouchableOpacity 
          style={styles.headerRight} 
          onPress={() => setShowKnowledgeGraph(!showKnowledgeGraph)}
        >
          <MaterialCommunityIcons 
            name={showKnowledgeGraph ? "format-list-bulleted" : "projector-screen"} 
            size={24} 
            color="#111827" 
          />
        </TouchableOpacity>
      </View>
      
      {/* 知识图谱视图 */}
      {showKnowledgeGraph ? (
        <KnowledgeUniverseV4 
          onBack={() => setShowKnowledgeGraph(false)}
        />
      ) : (
        <>
          {/* 分类筛选栏 */}
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            style={styles.categoryContainer}
            contentContainerStyle={styles.categoryContent}
          >
            {[
              { id: 'all', name: '全部', icon: 'format-list-bulleted' },
              ...categories
            ].map((category) => (
              <TouchableOpacity
                key={category.id}
                style={[
                  styles.categoryItem,
                  selectedCategory === category.id && styles.categoryItemActive
                ]}
                onPress={() => handleCategorySelect(category.id)}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons 
                  name={category.icon} 
                  size={20} 
                  color={selectedCategory === category.id ? '#3B82F6' : '#6B7280'} 
                />
                <Text 
                  style={[
                    styles.categoryText,
                    selectedCategory === category.id && styles.categoryTextActive
                  ]}
                >
                  {category.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          
          {/* 帖子列表 */}
          <ScrollView 
            style={styles.postsContainer}
            showsVerticalScrollIndicator={false}
          >
            {filteredPosts && filteredPosts.length > 0 && filteredPosts.map((post) => (
              <TouchableOpacity 
                key={post.id} 
                style={styles.postCard}
                onPress={() => onPostPress && onPostPress(post.id)}
                activeOpacity={0.9}
              >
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
                
                {/* 帖子内容 */}
                <Text style={styles.postTitle}>{post.title}</Text>
                <Text style={styles.postContent} numberOfLines={3}>{post.content}</Text>
                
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
                
                {/* 帖子底部 */}
                <View style={styles.postFooter}>
                  <TouchableOpacity style={styles.postAction} activeOpacity={0.7}>
                    <MaterialCommunityIcons name="message-text-outline" size={20} color="#6B7280" />
                    <Text style={styles.postActionText}>{post.comments.length}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.postAction} activeOpacity={0.7}>
                    <MaterialCommunityIcons name="thumb-up-outline" size={20} color="#6B7280" />
                    <Text style={styles.postActionText}>{post.likes}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.postAction} activeOpacity={0.7}>
                    <MaterialCommunityIcons name="share-outline" size={20} color="#6B7280" />
                    <Text style={styles.postActionText}>分享</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
          
          {/* 发帖按钮 */}
          <TouchableOpacity 
            style={styles.fab} 
            onPress={() => setShowPostModal(true)}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="pencil" size={24} color="white" />
          </TouchableOpacity>
        </>
      )}
      
      {/* 发帖模态框 */}
      <Modal
        visible={showPostModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPostModal(false)}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity 
            style={styles.modalOverlay} 
            activeOpacity={1}
            onPress={() => setShowPostModal(false)}
          >
            <View style={styles.modalContent} onStartShouldSetResponder={() => true}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>发布新帖</Text>
                <TouchableOpacity onPress={() => setShowPostModal(false)}>
                  <MaterialCommunityIcons name="close" size={24} color="#111827" />
                </TouchableOpacity>
              </View>
              
              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                {/* 标题输入 */}
                <TextInput
                  style={styles.input}
                  placeholder="请输入标题"
                  value={newPost.title}
                  onChangeText={(text) => setNewPost({ ...newPost, title: text })}
                  maxLength={50}
                />
                
                {/* 内容输入 */}
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="请输入内容"
                  value={newPost.content}
                  onChangeText={(text) => setNewPost({ ...newPost, content: text })}
                  multiline
                  numberOfLines={6}
                  maxLength={500}
                />
                
                {/* 分类选择 */}
                <Text style={styles.label}>分类</Text>
                <View style={styles.categorySelect}>
                  {categories && categories.length > 0 && categories.map((category) => (
                    <TouchableOpacity
                      key={category.id}
                      style={[
                        styles.categoryOption,
                        newPost.category === category.id && styles.categoryOptionActive
                      ]}
                      onPress={() => setNewPost({ ...newPost, category: category.id })}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons 
                        name={category.icon} 
                        size={16} 
                        color={newPost.category === category.id ? '#3B82F6' : '#6B7280'} 
                      />
                      <Text 
                        style={[
                          styles.categoryOptionText,
                          newPost.category === category.id && styles.categoryOptionTextActive
                        ]}
                      >
                        {category.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                
                {/* 标签输入 */}
                <TextInput
                  style={styles.input}
                  placeholder="请输入标签，用空格分隔"
                  value={newPost.tags}
                  onChangeText={(text) => setNewPost({ ...newPost, tags: text })}
                />
              </ScrollView>
              
              <TouchableOpacity 
                style={[
                  styles.postButton,
                  (!newPost.title.trim() || !newPost.content.trim()) && styles.postButtonDisabled
                ]}
                onPress={handlePost}
                disabled={!newPost.title.trim() || !newPost.content.trim()}
                activeOpacity={0.8}
              >
                <Text style={styles.postButtonText}>发布</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>
    </View>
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
  categoryContainer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  categoryContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    gap: 6,
  },
  categoryItemActive: {
    backgroundColor: '#EBF5FF',
  },
  categoryText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  categoryTextActive: {
    color: '#3B82F6',
  },
  postsContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  postCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  postAuthor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  authorInfo: {
    flex: 1,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  postTime: {
    fontSize: 12,
    color: '#6B7280',
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  categoryBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: 'white',
  },
  postTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  postContent: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
    marginBottom: 12,
  },
  postTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  tagText: {
    fontSize: 12,
    color: '#6B7280',
  },
  postFooter: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  postAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  postActionText: {
    fontSize: 14,
    color: '#6B7280',
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    maxHeight: Dimensions.get('window').height * 0.8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  modalBody: {
    paddingHorizontal: 20,
  },
  input: {
    width: '100%',
    padding: 16,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    fontSize: 16,
    color: '#111827',
    marginBottom: 16,
  },
  textArea: {
    minHeight: 120,
    textAlignVertical: 'top',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  categorySelect: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  categoryOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    gap: 4,
  },
  categoryOptionActive: {
    backgroundColor: '#EBF5FF',
  },
  categoryOptionText: {
    fontSize: 14,
    color: '#6B7280',
  },
  categoryOptionTextActive: {
    color: '#3B82F6',
  },
  postButton: {
    backgroundColor: '#3B82F6',
    padding: 16,
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  postButtonDisabled: {
    backgroundColor: '#93C5FD',
  },
  postButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
});
