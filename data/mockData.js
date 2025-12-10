// 部门列表
export const departments = ['技术部', '产品部', '市场部', '设计部'];

// 模拟文件数据
export const mockFiles = [
  {
    id: 1,
    name: '项目文档.pdf',
    type: 'pdf',
    size: '3.5 MB',
    modified: '2分钟前',
    icon: '📄',
    color: '#F97316',
    department: '技术部'
  },
  {
    id: 2,
    name: '产品设计稿.fig',
    type: 'fig',
    size: '12.8 MB',
    modified: '1小时前',
    icon: '🎨',
    color: '#A855F7',
    department: '设计部'
  },
  {
    id: 3,
    name: '会议记录.docx',
    type: 'docx',
    size: '1.2 MB',
    modified: '昨天',
    icon: '📝',
    color: '#3B82F6',
    department: '产品部'
  },
  {
    id: 4,
    name: '照片.jpg',
    type: 'jpg',
    size: '5.6 MB',
    modified: '3天前',
    icon: '🖼️',
    color: '#10B981',
    department: '市场部'
  },
  {
    id: 5,
    name: '演示视频.mp4',
    type: 'mp4',
    size: '45.2 MB',
    modified: '1周前',
    icon: '🎬',
    color: '#EF4444',
    department: '市场部'
  },
  {
    id: 6,
    name: '技术文档.md',
    type: 'md',
    size: '8.9 MB',
    modified: '2周前',
    icon: '💻',
    color: '#3B82F6',
    department: '技术部'
  },
  {
    id: 7,
    name: '代码文件.js',
    type: 'js',
    size: '0.8 MB',
    modified: '1个月前',
    icon: '💻',
    color: '#3B82F6',
    department: '技术部'
  },
  {
    id: 8,
    name: '市场调研.xlsx',
    type: 'xlsx',
    size: '2.4 MB',
    modified: '1个月前',
    icon: '📊',
    color: '#10B981',
    department: '市场部'
  },
  {
    id: 9,
    name: '设计规范.pdf',
    type: 'pdf',
    size: '3.2 MB',
    modified: '2个月前',
    icon: '📄',
    color: '#F97316',
    department: '设计部'
  },
  {
    id: 10,
    name: '用户需求.docx',
    type: 'docx',
    size: '1.5 MB',
    modified: '2个月前',
    icon: '📝',
    color: '#3B82F6',
    department: '产品部'
  },
];

// 专业分类数据
export const professions = [
  {
    id: 1,
    name: '生产技术',
    description: '生产技术管理与工艺优化',
    discussions: '2.3k',
    followers: '5.8k',
    subcategories: ['采煤管理室', '开掘管理室', '洗选技术室', '技术管理室']
  },
  {
    id: 2,
    name: '应急指挥',
    description: '应急调度与指挥管理',
    discussions: '1.8k',
    followers: '4.2k',
    subcategories: ['调度管理室', '应急管理室']
  },
  {
    id: 3,
    name: '机电设备',
    description: '机电设备与智能化管理',
    discussions: '1.5k',
    followers: '3.9k',
    subcategories: ['设备管理室', '资产管理室', '供电管理室', '能源管理室', '运维管理室', '网络管理室', '系统应用室', '智能化管理室', '辅助运输管理室']
  },
  {
    id: 4,
    name: '一通三防',
    description: '通风、瓦斯、防尘、防突管理',
    discussions: '1.2k',
    followers: '3.1k',
    subcategories: ['通风', '抽采', '防尘灭火', '防突', '瓦斯']
  },
  {
    id: 5,
    name: '地测防治水',
    description: '地质测量与防治水管理',
    discussions: '980',
    followers: '2.7k',
    subcategories: ['地质管理室', '水文管理室', '测量管理室', '储量管理室']
  },
  {
    id: 6,
    name: '安全监管',
    description: '安全监督与管理',
    discussions: '1.6k',
    followers: '4.5k',
    subcategories: []
  }
];

// 模拟用户最近的文件操作数据
export const recentFiles = [
  { id: 1, name: '2023年度财务报表.xlsx', type: 'excel', action: '阅览', date: '2023-12-15' },
  { id: 2, name: '产品需求文档.pdf', type: 'pdf', action: '阅览', date: '2023-12-14' },
];

export const uploadedFiles = [
  { id: 1, name: '项目进度报告.docx', type: 'word', date: '2023-12-10' },
  { id: 2, name: '会议记录.txt', type: 'text', date: '2023-12-08' },
];

export const favoriteFiles = [
  { id: 1, name: '公司规章制度.pdf', type: 'pdf', date: '2023-11-20' },
  { id: 2, name: '季度销售数据.xlsx', type: 'excel', date: '2023-11-15' },
];