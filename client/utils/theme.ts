import { useColorScheme } from 'react-native';
import dayjs from 'dayjs';
import { TextStyle } from 'react-native';

// 统一木纹背景资产（所有页面复用同一张，保证纹理一致）
export const WOOD_LIGHT = require('@/assets/wood-light.jpeg');
export const WOOD_DARK = require('@/assets/wood-dark.jpeg');

// 与 global.css 令牌保持一致的语义色（唯一颜色来源的 JS 镜像，modify 时需同步 global.css）
export const SEMANTIC = {
  brand: '#D4A574',        // 原木 primary
  brandAlt: '#8FB996',     // 自然绿 secondary / accent
  brandWarm: '#E8B87A',    // 温暖橙 warning
  background: '#FAF5EF',   // 奶油底色
  surface: '#FFFFFF',      // 纯白卡片
  surfaceElevated: '#F5F0E8',
  foreground: '#5D4E37',   // 温暖深棕
  muted: '#A89B8C',        // 温暖灰
  danger: '#D4877A',       // 柔和红
  border: '#E8DFD4',       // 浅木边框
  shadow: 'rgba(139, 115, 85, 0.1)',
} as const;

// 数字/统计统一等宽数字，避免跳动
export const NUMERIC: TextStyle = { fontVariant: ['tabular-nums'] };

// 日间模式颜色 - 清新原木奶油风
export const LIGHT_THEME = {
  primary: '#D4A574',        // 原木色
  secondary: '#8FB996',      // 自然绿
  accent: '#E8B87A',         // 温暖橙
  background: '#FAF5EF',     // 奶油底色
  surface: '#FFFFFF',         // 纯白卡片
  surfaceElevated: '#F5F0E8', // 浅木色
  foreground: '#5D4E37',      // 温暖深棕
  muted: '#A89B8C',          // 温暖灰
  success: '#8FB996',        // 自然绿
  warning: '#E8B87A',        // 温暖橙
  danger: '#D4877A',         // 柔和红
  border: '#E8DFD4',         // 浅木边框
  starColor: '#D4A574',      // 原木色
  cardShadow: 'rgba(139, 115, 85, 0.1)', // 温暖棕色阴影
};

// 夜间模式颜色 - 深木色
export const DARK_THEME = {
  primary: '#D4A574',        // 原木色
  secondary: '#8FB996',      // 自然绿
  accent: '#E8B87A',         // 月牙金
  background: '#2C2418',     // 深木色
  surface: '#3D3224',        // 稍浅木色
  surfaceElevated: '#4A3D2E', // 更浅木色
  foreground: '#F5F0E8',     // 奶油白
  muted: '#A89B8C',          // 温暖灰
  success: '#8FB996',        // 自然绿
  warning: '#E8B87A',        // 温暖橙
  danger: '#D4877A',         // 柔和红
  border: '#5D4E37',         // 深木边框
  starColor: '#F5F0E8',      // 奶油白
  cardShadow: 'rgba(139, 115, 85, 0.3)', // 温暖棕色阴影
};

export type Theme = typeof LIGHT_THEME;

// 判断是否为夜间（18:00 - 6:00）
export const isNightTime = (): boolean => {
  const hour = dayjs().hour();
  return hour >= 18 || hour < 6;
};

// 获取当前主题
export const getTheme = (isDark: boolean): Theme => {
  return isDark ? DARK_THEME : LIGHT_THEME;
};

// 根据时间获取主题
export const getTimeBasedTheme = (): Theme => {
  return isNightTime() ? DARK_THEME : LIGHT_THEME;
};

// 问候语
export const getGreeting = (): string => {
  const hour = dayjs().hour();
  if (hour >= 5 && hour < 12) {
    return '早上好，星辰';
  } else if (hour >= 12 && hour < 14) {
    return '中午好，星辰';
  } else if (hour >= 14 && hour < 18) {
    return '下午好，星辰';
  } else if (hour >= 18 && hour < 22) {
    return '晚上好，星辰';
  } else {
    return '夜深了，星辰';
  }
};

// 灵感形状
export type IdeaShape = 'rectangle' | 'circle' | 'ellipse' | 'softRect' | 'smallSquare' | 'standard';

export const IDEA_SHAPES: {
  type: IdeaShape;
  label: string;
  borderRadius: number;
}[] = [
  { type: 'rectangle', label: '圆角矩形', borderRadius: 16 },
  { type: 'circle', label: '圆形', borderRadius: 9999 },
  { type: 'ellipse', label: '椭圆', borderRadius: 9999 },
  { type: 'softRect', label: '柔和矩形', borderRadius: 24 },
  { type: 'smallSquare', label: '小方片', borderRadius: 8 },
  { type: 'standard', label: '标准矩形', borderRadius: 12 },
];

// 材料定义
export interface MaterialDefinition {
  id: string;
  name: string;
  emoji: string;
  description: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  color: string;
}

export const MATERIALS: MaterialDefinition[] = [
  {
    id: 'inspiration_dust',
    name: '灵感星尘',
    emoji: '✨',
    description: '记录灵感时飘落的星尘',
    rarity: 'common',
    color: '#D4A574',
  },
  {
    id: 'action_brick',
    name: '行动石砖',
    emoji: '🧱',
    description: '完成待办后凝结的石砖',
    rarity: 'common',
    color: '#C99B6A',
  },
  {
    id: 'knowledge_crystal',
    name: '知识水晶',
    emoji: '💎',
    description: '深度笔记中凝结的结晶',
    rarity: 'rare',
    color: '#8FB996',
  },
  {
    id: 'vine_tendril',
    name: '缠绕藤蔓',
    emoji: '🌿',
    description: '回顾灵感时萌发的藤蔓',
    rarity: 'rare',
    color: '#9BBF8A',
  },
  {
    id: 'steel_frame',
    name: '恒心钢架',
    emoji: '⛓️',
    description: '连续打卡七天的馈赠',
    rarity: 'epic',
    color: '#B08968',
  },
  {
    id: 'blueprint_shard',
    name: '蓝图碎片',
    emoji: '📜',
    description: '周末复盘时收获的碎片',
    rarity: 'legendary',
    color: '#E8B87A',
  },
];

// 建筑定义
export interface BuildingDefinition {
  id: string;
  name: string;
  emoji: string;
  description: string;
  materials: { materialId: string; quantity: number }[];
  unlocked: boolean;
}

export const BUILDINGS: BuildingDefinition[] = [
  {
    id: 'inspiration_pool',
    name: '灵感水池',
    emoji: '💧',
    description: '收集灵感的静谧之地',
    materials: [{ materialId: 'inspiration_dust', quantity: 30 }],
    unlocked: true,
  },
  {
    id: 'action_workshop',
    name: '行动工坊',
    emoji: '🔧',
    description: '将想法化为行动的空间',
    materials: [{ materialId: 'action_brick', quantity: 40 }],
    unlocked: true,
  },
  {
    id: 'meditation_library',
    name: '静思书库',
    emoji: '📚',
    description: '存放深度思考的殿堂',
    materials: [{ materialId: 'knowledge_crystal', quantity: 25 }],
    unlocked: false,
  },
  {
    id: 'vine_garden',
    name: '藤蔓花园',
    emoji: '🌺',
    description: '连接万物的自然纽带',
    materials: [{ materialId: 'vine_tendril', quantity: 20 }],
    unlocked: false,
  },
];

// 心情表情
export const EMOTIONS = [
  { id: 'happy', emoji: '😊', label: '开心' },
  { id: 'excited', emoji: '🤩', label: '兴奋' },
  { id: 'peaceful', emoji: '😌', label: '平静' },
  { id: 'thinking', emoji: '🤔', label: '思考' },
  { id: 'tired', emoji: '😴', label: '疲惫' },
  { id: 'sad', emoji: '😢', label: '难过' },
  { id: 'grateful', emoji: '🙏', label: '感恩' },
  { id: 'loving', emoji: '🥰', label: '温暖' },
];

// 掉落规则
export const DROP_RULES = {
  'inspiration_dust': { action: 'create_idea', quantity: 5 },
  'action_brick': { action: 'complete_todo', quantity: 8 },
  'knowledge_crystal': { action: 'deep_note', quantity: 12, condition: 'wordCount >= 300' },
  'vine_tendril': { action: 'review_idea', quantity: 3 },
  'steel_frame': { action: 'streak_7_days', quantity: 1 },
  'blueprint_shard': { action: 'weekend_review', quantity: 1 },
};

// 稀有度颜色
export const RARITY_COLORS = {
  common: '#A89B8C',
  rare: '#8FB996',
  epic: '#D4A574',
  legendary: '#D9A05B',
};

// 稀有度名称
export const RARITY_LABELS = {
  common: '普通',
  rare: '稀有',
  epic: '史诗',
  legendary: '传说',
};
