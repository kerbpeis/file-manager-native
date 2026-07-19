// 设计规范 - 煤矿规程智能知识库
// 清亮、专业、可靠、高效

export const colors = {
  // 主色调 - 明亮矿物青
  primary: '#1F7A83',
  primaryLight: '#61B6C2',
  primaryDark: '#155C63',
  primarySoft: '#E4F5F6',
  heroDeep: '#1F7A83',

  // 辅助色
  secondary: '#2F9E7E',
  accent: '#E0A035',

  // 背景色
  background: '#F6FAF8',
  surface: '#FFFFFF',
  surfaceSoft: '#FAFCFB',
  surfaceMuted: '#EEF7F5',
  glass: 'rgba(255, 255, 255, 0.94)',

  // 文字色
  text: '#17212B',
  textSecondary: '#60707D',
  textTertiary: '#9AA6AD',
  textDisabled: '#B0B8BD',
  subtext: '#60707D',

  // 边框色
  border: '#D7E8E5',
  borderSoft: '#EAF3F1',

  // 功能色
  error: '#DC2626',
  danger: '#DC2626',
  warning: '#D59327',
  success: '#2F9E7E',
  info: '#2D8FB5',
  online: '#4ADE80',

  // 状态色 - 柔和背景
  successSoft: '#DDF7ED',
  successText: '#116B53',
  warningSoft: '#FFF2D8',
  warningText: '#8A5600',
  errorSoft: '#FEE2E2',
  errorText: '#991B1B',
  infoSoft: '#E5F4FA',
  infoText: '#17637E',

  // 禁用态
  disabled: '#A9C2BD',

  // 遮罩/浮层
  overlay: 'rgba(23, 33, 43, 0.42)',

  // 输入框背景
  inputBackground: '#F5F8F7',

  // 深色（用于深色面板/暗色区块）
  dark: '#18211F',
  darkMuted: '#243932',
  darkBorder: '#273632',

  // 半透明白（用于深色背景上的文字/分割线）
  white08: 'rgba(255, 255, 255, 0.08)',
  white14: 'rgba(255, 255, 255, 0.14)',
  white16: 'rgba(255, 255, 255, 0.16)',
  white28: 'rgba(255, 255, 255, 0.28)',
  white58: 'rgba(255, 255, 255, 0.58)',
  white60: 'rgba(255, 255, 255, 0.60)',
  white72: 'rgba(255, 255, 255, 0.72)',
  white76: 'rgba(255, 255, 255, 0.76)',
  white78: 'rgba(255, 255, 255, 0.78)',
  white94: 'rgba(255, 255, 255, 0.94)',

  // 深色文字半透明（用于浅色背景）
  text68: 'rgba(16, 24, 40, 0.68)',

  // rose/red 辅助色
  rose: '#B8574A',
  roseSoft: '#F7E7E2',

  // mineral 辅助色（深绿灰色）
  mineral: '#3B4F4A',

  // 专业分类颜色
  professions: {
    '生产技术': '#1F7A83',
    '应急指挥': '#D65C4D',
    '机电设备': '#2F9E7E',
    '一通三防': '#E0A035',
    '地测防治水': '#5C8DD6',
    '安全监管': '#BE6BA8'
  },

  // 专业分类柔色
  professionsSoft: {
    '生产技术': '#E4F5F6',
    '应急指挥': '#FCE8E3',
    '机电设备': '#DDF7ED',
    '一通三防': '#FFF2D8',
    '地测防治水': '#E9F1FF',
    '安全监管': '#F8EAF3'
  },

  // 输入框和卡片背景
  inputBackgroundOld: '#FAFCFB',
  cardBackground: '#FFFFFF',
  white: '#FFFFFF',
};

// 布局规范
export const layout = {
  maxWidth: {
    container: 720,
    tablet: 1024,
    desktop: 1200,
  },
  containerPadding: 16,
  verticalRatio: 1.33,
};

// 排版规范
export const typography = {
  fontSize: {
    hero: 28,
    title: 22,
    smallTitle: 20,
    subtitle: 18,
    body: 15,
    small: 13,
    caption: 12,
    tiny: 11,
  },

  fontWeight: {
    black: '900',
    extrabold: '800',
    bold: '700',
    semibold: '600',
    medium: '500',
    regular: '400',
  },

  lineHeight: {
    title: 1.25,
    body: 1.55,
    small: 1.4,
    tight: 1.2,
  },
};

// 间距规范
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

// 圆角规范
export const borderRadius = {
  xtiny: 4,
  card: 12,
  button: 10,
  input: 8,
  chip: 20,
  small: 6,
  large: 16,
};

// 阴影规范
export const shadows = {
  subtle: {
    shadowColor: '#6E9D9B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 0,
  },

  light: {
    shadowColor: '#6E9D9B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },

  medium: {
    shadowColor: '#6E9D9B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },

  strong: {
    shadowColor: '#6E9D9B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 3,
  },

  elevated: {
    shadowColor: '#6E9D9B',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 4,
  },
};

// 状态色映射（用于 presence、task、priority、notification 状态）
export const statusColors = {
  presence: {
    available: { label: '可协助', color: '#23866A', background: '#DDF7ED' },
    online: { label: '在线', color: '#2D8FB5', background: '#E5F4FA' },
    busy: { label: '忙碌', color: '#B7791F', background: '#FFF2D8' },
    offline: { label: '离线', color: '#7B8790', background: '#EDF1F2' },
  },
  task: {
    matching: { label: '待匹配', color: '#8A641D', background: '#FFF2D8' },
    pending: { label: '待响应', color: '#B7791F', background: '#FFF2D8' },
    in_progress: { label: '进行中', color: '#1F7A83', background: '#E4F5F6' },
    awaiting_confirmation: { label: '待确认', color: '#2D6AA0', background: '#E9F1FF' },
    completed: { label: '已完成', color: '#23866A', background: '#DDF7ED' },
    declined: { label: '已拒绝', color: '#A5483D', background: '#FCE8E3' },
    cancelled: { label: '已取消', color: '#66737C', background: '#EDF1F2' },
  },
  priority: {
    high: { label: '紧急', color: '#B94F45' },
    medium: { label: '重要', color: '#B7791F' },
    normal: { label: '常规', color: '#5C6C75' },
  },
  notification: {
    sent: { label: '已发送', color: '#6F7E85', background: '#EDF1F2' },
    opened: { label: '已查看', color: '#2D6AA0', background: '#E9F1FF' },
    came_online: { label: '已上线', color: '#23866A', background: '#DDF7ED' },
  },
};
