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
    name: '采煤',
    description: '采煤工艺与技术交流',
    discussions: '2.3k',
    followers: '5.8k',
    iconName: 'rock',
    iconBgColor: '#1E293B',
    iconTextColor: '#FFFFFF'
  },
  {
    id: 2,
    name: '掘进',
    description: '掘进技术与装备分享',
    discussions: '1.8k',
    followers: '4.2k',
    iconName: 'excavator',
    iconBgColor: '#EF4444',
    iconTextColor: '#FFFFFF'
  },
  {
    id: 3,
    name: '机电',
    description: '机电设备维护与管理',
    discussions: '1.5k',
    followers: '3.9k',
    iconName: 'cog',
    iconBgColor: '#6366F1',
    iconTextColor: '#FFFFFF'
  },
  {
    id: 4,
    name: '运输',
    description: '运输系统优化与安全',
    discussions: '1.2k',
    followers: '3.1k',
    iconName: 'truck',
    iconBgColor: '#10B981',
    iconTextColor: '#FFFFFF'
  },
  {
    id: 5,
    name: '通风',
    description: '通风系统监测与管理',
    discussions: '980',
    followers: '2.7k',
    iconName: 'weather-windy',
    iconBgColor: '#06B6D4',
    iconTextColor: '#FFFFFF'
  },
  {
    id: 6,
    name: '安监',
    description: '安全监控与应急处理',
    discussions: '1.6k',
    followers: '4.5k',
    iconName: 'security',
    iconBgColor: '#F59E0B',
    iconTextColor: '#FFFFFF'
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