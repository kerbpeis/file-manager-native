// 设计规范 - 颜色和样式常量
export const colors = {
  // 主色调
  background: '#F5F7FA',        // 浅灰蓝色背景
  primary: '#3498DB',           // 亮蓝色主强调色
  secondary: '#2ECC71',         // 清新绿色次强调色
  text: '#2C3E50',              // 深石板色文本
  border: '#E1E8ED',            // 浅蓝灰色边框/UI 元素
  white: '#FFFFFF',
  
  // 功能色
  error: '#EF4444',             // 错误色
  warning: '#F59E0B',           // 警告色
  success: '#2ECC71',           // 成功色
  
  // 专业分类颜色
  professions: {
    '生产技术': '#3498DB',
    '应急指挥': '#EF4444',
    '机电设备': '#2ECC71',
    '一通三防': '#F59E0B',
    '地测防治水': '#8B5CF6',
    '安全监管': '#EC4899'
  },
  
  // 辅助色
  inputBackground: '#F9FAFB',   // 输入框背景
  cardBackground: '#FFFFFF',    // 卡片背景
  overlay: 'rgba(0, 0, 0, 0.5)', // 遮罩层
};

// 排版规范
export const typography = {
  // 字体大小
  fontSize: {
    title: 28,          // 标题
    subtitle: 22,       // 副标题
    smallTitle: 18,     // 小标题
    body: 16,           // 正文
    small: 14,          // 小文本
    caption: 12,        // 说明文本
  },
  
  // 字重
  fontWeight: {
    bold: '700',
    semibold: '600',
    medium: '500',
   regular: '400',
  },
  
  // 行高
  lineHeight: {
    title: 1.2,
    body: 1.5,
    small: 1.4,
  },
};

// 间距规范
export const spacing = {
  large: 24,      // 大间距
  medium: 16,     // 中等间距
  small: 12,      // 小间距
  tiny: 8,        // 微小间距
};

// 圆角规范
export const borderRadius = {
  card: 16,       // 卡片圆角
  button: 12,     // 按钮圆角
  input: 12,      // 输入框圆角
  small: 8,       // 小元素圆角
};

// 阴影规范
export const shadows = {
  // 轻阴影
  light: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  
  // 中等阴影
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  
  // 强阴影
  strong: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
};
