// 社交互动功能模拟数据

// 模拟用户数据
export const users = [
  {
    id: 'user1',
    name: '张三',
    avatar: 'https://via.placeholder.com/40',
    department: '生产技术部',
    position: '工程师'
  },
  {
    id: 'user2',
    name: '李四',
    avatar: 'https://via.placeholder.com/40',
    department: '技术部',
    position: '技术员'
  },
  {
    id: 'user3',
    name: '王五',
    avatar: 'https://via.placeholder.com/40',
    department: '机电设备部',
    position: '主管'
  },
  {
    id: 'user4',
    name: '赵六',
    avatar: 'https://via.placeholder.com/40',
    department: '安全监管部',
    position: '安全员'
  }
];

// 模拟帖子分类
export const postCategories = [
  { id: 'tech', name: '技术问题' },
  { id: 'experience', name: '经验分享' },
  { id: 'discussion', name: '讨论交流' },
  { id: 'help', name: '求助问答' },
  { id: 'news', name: '行业动态' }
];

// 模拟帖子数据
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

// 模拟回复数据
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
