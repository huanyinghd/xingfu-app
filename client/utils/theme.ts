import { useColorScheme } from 'react-native';
import dayjs from 'dayjs';
import { TextStyle } from 'react-native';

// 统一木纹背景资产（所有页面复用同一张，保证纹理一致）
export const WOOD_LIGHT = require('@/assets/wood-light.jpeg');
export const WOOD_DARK = require('@/assets/wood-dark.jpeg');

// ============================================================
// 原木奶油风设计令牌（唯一颜色来源的 JS 镜像，修改时需同步 global.css）
// 主色 #b07b4f / 深主色 #8a5a35 / 浅主色 #f3e6d3 / 暖橘 #e8a05c
// 背景 #fbf6ee / 卡片 #fffdf8 / 次级面 #f6edde / 文字 #3e2e20 / 次要文字 #9a8674
// 边框 #eadcc8 / 焦点 #c98a4b / 成功 #7b9e6b / 危险 #c96f5b
// ============================================================
export const SEMANTIC = {
  brand: '#b07b4f',        // 原木主色
  brandDeep: '#8a5a35',    // 深主色
  brandSoft: '#f3e6d3',    // 浅主色
  brandAlt: '#7b9e6b',     // 自然绿
  brandWarm: '#e8a05c',    // 暖橘点缀
  background: '#fbf6ee',   // 奶油底
  surface: '#fffdf8',      // 卡片面
  surfaceElevated: '#f6edde',
  foreground: '#3e2e20',   // 深棕文字
  muted: '#9a8674',        // 次要文字
  danger: '#c96f5b',       // 危险
  border: '#eadcc8',       // 边框
  focus: '#c98a4b',        // 焦点
  shadow: 'rgba(176, 123, 79, 0.12)',
} as const;

/** 圆角（小 12 / 中 20 / 大 28） */
export const RADIUS = { sm: 12, md: 20, lg: 28, pill: 999 } as const;

/** 间距基数 4px */
export const SPACE = 4;

/** 内容最大宽度（桌面端居中） */
export const CONTENT_MAX_WIDTH = 448;

/** 柔和暖色阴影 */
export const SHADOW = {
  card: {
    shadowColor: '#b07b4f',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 3,
  },
  float: {
    shadowColor: '#b07b4f',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 8,
  },
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
} as const;

// 数字/统计统一等宽数字，避免跳动
export const NUMERIC: TextStyle = { fontVariant: ['tabular-nums'] };

// 日间模式颜色 - 原木奶油风
export const LIGHT_THEME = {
  primary: '#b07b4f',        // 原木主色
  primaryDeep: '#8a5a35',    // 深主色
  primarySoft: '#f3e6d3',    // 浅主色
  secondary: '#7b9e6b',      // 自然绿
  accent: '#e8a05c',         // 暖橘点缀
  background: '#fbf6ee',     // 奶油底
  surface: '#fffdf8',        // 卡片面
  surfaceElevated: '#f6edde', // 次级面
  foreground: '#3e2e20',     // 深棕文字
  muted: '#9a8674',          // 次要文字
  success: '#7b9e6b',        // 成功
  warning: '#e8a05c',        // 暖橘
  danger: '#c96f5b',         // 危险
  border: '#eadcc8',         // 边框
  focus: '#c98a4b',          // 焦点
  starColor: '#b07b4f',
  cardShadow: 'rgba(176, 123, 79, 0.12)',
};

// 夜间模式：产品已强制浅色（原木奶油风），保留同一套令牌避免出现深色底
export const DARK_THEME = LIGHT_THEME;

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
    color: '#b07b4f',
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
    color: '#7b9e6b',
  },
  {
    id: 'vine_tendril',
    name: '缠绕藤蔓',
    emoji: '🌿',
    description: '回顾灵感时萌发的藤蔓',
    rarity: 'rare',
    color: '#8fae7f',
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
    color: '#e8a05c',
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
  common: '#9a8674',
  rare: '#7b9e6b',
  epic: '#b07b4f',
  legendary: '#c9945f',
};

// 稀有度名称
export const RARITY_LABELS = {
  common: '普通',
  rare: '稀有',
  epic: '史诗',
  legendary: '传说',
};
