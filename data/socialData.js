// 社交互动功能本地示例数据

// 用户数据
export const users = [
  {
    id: 'user1',
    name: '张三',
    avatar: 'https://via.placeholder.com/40',
    avatarColor: '#3B82F6',
    department: '生产技术部',
    position: '工程师'
  },
  {
    id: 'user2',
    name: '李四',
    avatar: 'https://via.placeholder.com/40',
    avatarColor: '#10B981',
    department: '技术部',
    position: '技术员'
  },
  {
    id: 'user3',
    name: '王五',
    avatar: 'https://via.placeholder.com/40',
    avatarColor: '#F59E0B',
    department: '机电设备部',
    position: '主管'
  },
  {
    id: 'user4',
    name: '赵六',
    avatar: 'https://via.placeholder.com/40',
    avatarColor: '#EF4444',
    department: '安全监管部',
    position: '安全员'
  }
];

// 帖子分类
export const postCategories = [
  { id: 'tech', name: '技术问题' },
  { id: 'experience', name: '经验分享' },
  { id: 'discussion', name: '讨论交流' },
  { id: 'help', name: '求助问答' },
  { id: 'news', name: '行业动态' }
];

const categoryPresentation = {
  tech: { icon: 'tools', color: '#3B82F6' },
  experience: { icon: 'lightbulb-on-outline', color: '#10B981' },
  discussion: { icon: 'forum-outline', color: '#8B5CF6' },
  help: { icon: 'help-circle-outline', color: '#F59E0B' },
  news: { icon: 'newspaper-variant-outline', color: '#EF4444' },
};

export const categories = postCategories.map((category) => ({
  ...category,
  icon: categoryPresentation[category.id]?.icon || 'tag-outline',
  color: categoryPresentation[category.id]?.color || '#6B7280',
}));

// 帖子数据
export const posts = [
  {
    id: 'post1',
    title: '设备维护中遇到的常见问题及解决方案',
    content: '最近在设备维护过程中，遇到了一些常见问题，想和大家分享一下解决方案...',
    author: users[0],
    category: postCategories[0],
    tags: ['设备维护', '故障处理', '解决方案'],
    createdAt: '2024-01-15T10:30:00',
    updatedAt: '2024-01-15T10:30:00',
    likes: 15,
    comments: 8,
    status: 'active'
  },
  {
    id: 'post2',
    title: '请教一下关于工艺流程优化的问题',
    content: '我们车间的工艺流程一直效率不高，想请教一下大家有没有好的优化建议...',
    author: users[1],
    category: postCategories[3],
    tags: ['工艺流程', '优化', '效率'],
    createdAt: '2024-01-14T14:20:00',
    updatedAt: '2024-01-14T14:20:00',
    likes: 8,
    comments: 12,
    status: 'active'
  },
  {
    id: 'post3',
    title: '分享一下我在安全管理方面的经验',
    content: '从事安全管理工作多年，积累了一些经验，希望能对大家有所帮助...',
    author: users[3],
    category: postCategories[1],
    tags: ['安全管理', '经验分享', 'best practices'],
    createdAt: '2024-01-13T09:15:00',
    updatedAt: '2024-01-13T09:15:00',
    likes: 22,
    comments: 5,
    status: 'active'
  },
  {
    id: 'post4',
    title: '新设备操作培训资料分享',
    content: '最近公司引进了一批新设备，我整理了一些操作培训资料，分享给大家...',
    author: users[2],
    category: postCategories[1],
    tags: ['设备操作', '培训', '资料分享'],
    createdAt: '2024-01-12T16:45:00',
    updatedAt: '2024-01-12T16:45:00',
    likes: 18,
    comments: 3,
    status: 'active'
  },
  {
    id: 'post5',
    title: '讨论：如何提高团队协作效率',
    content: '在项目实施过程中，团队协作效率对项目成败至关重要，大家有什么好的方法吗？',
    author: users[0],
    category: postCategories[2],
    tags: ['团队协作', '效率', '管理'],
    createdAt: '2024-01-11T11:20:00',
    updatedAt: '2024-01-11T11:20:00',
    likes: 10,
    comments: 15,
    status: 'active'
  }
];

// 回复数据
export const comments = [
  {
    id: 'comment1',
    postId: 'post1',
    author: users[1],
    content: '谢谢分享，这些解决方案非常实用！',
    createdAt: '2024-01-15T11:00:00',
    likes: 3
  },
  {
    id: 'comment2',
    postId: 'post1',
    author: users[2],
    content: '我补充一点，在处理第3个问题时，还可以考虑使用备用设备...',
    createdAt: '2024-01-15T11:30:00',
    likes: 5
  },
  {
    id: 'comment3',
    postId: 'post2',
    author: users[3],
    content: '我们车间之前也遇到过类似问题，后来通过调整工序顺序解决了...',
    createdAt: '2024-01-14T15:00:00',
    likes: 4
  },
  {
    id: 'comment4',
    postId: 'post2',
    author: users[0],
    content: '可以考虑引入自动化设备，这样能大大提高效率...',
    createdAt: '2024-01-14T15:30:00',
    likes: 6
  },
  {
    id: 'comment5',
    postId: 'post3',
    author: users[1],
    content: '非常感谢分享，这些经验对我很有帮助！',
    createdAt: '2024-01-13T10:00:00',
    likes: 2
  },
  {
    id: 'comment6',
    postId: 'post4',
    author: users[3],
    content: '这些资料很详细，辛苦了！',
    createdAt: '2024-01-12T17:00:00',
    likes: 1
  },
  {
    id: 'comment7',
    postId: 'post5',
    author: users[2],
    content: '定期召开团队会议，明确各自职责是提高协作效率的关键...',
    createdAt: '2024-01-11T12:00:00',
    likes: 3
  },
  {
    id: 'comment8',
    postId: 'post5',
    author: users[1],
    content: '使用项目管理工具也能有效提高团队协作效率...',
    createdAt: '2024-01-11T12:30:00',
    likes: 4
  }
];

const getCategoryId = (category) => (typeof category === 'string' ? category : category?.id);

const getCategoryMeta = (category) => (
  categories.find((item) => item.id === getCategoryId(category)) || categories[0]
);

const getPostComments = (postId, fallbackCount = 0) => {
  const matched = comments.filter((comment) => comment.postId === postId);
  if (matched.length) return matched;
  return Array.from({ length: Number(fallbackCount) || 0 }, (_, index) => ({
    id: `${postId}-placeholder-${index + 1}`,
    postId,
    author: users[index % users.length],
    content: '该评论来自旧版计数数据，暂无完整内容。',
    createdAt: '',
    likes: 0,
    placeholder: true,
  }));
};

export const buildForumPost = (post) => {
  const category = getCategoryMeta(post.category);
  const postComments = Array.isArray(post.comments)
    ? post.comments
    : getPostComments(post.id, post.comments);
  return {
    ...post,
    category: category.id,
    categoryName: category.name,
    categoryIcon: category.icon,
    categoryColor: category.color,
    comments: postComments,
  };
};

export const forumPosts = posts.map(buildForumPost);
