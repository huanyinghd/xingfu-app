import { useColorScheme } from 'react-native';
import dayjs from 'dayjs';

// 日间模式颜色
export const LIGHT_THEME = {
  primary: '#8B5CF6',        // 星尘紫
  secondary: '#3B82F6',      // 星河蓝
  accent: '#FF9F43',         // 暖阳橙
  background: '#FFFBF5',     // 奶油白
  surface: '#FFFFFF',         // 纯白卡片
  surfaceElevated: '#F8F8F8', // 稍暗卡片
  foreground: '#1F2937',      // 墨灰
  muted: '#9CA3AF',          // 弱化灰
  success: '#10B981',        // 新芽绿
  warning: '#F59E0B',        // 暖橙
  danger: '#EF4444',         // 流星红
  border: '#E5E7EB',         // 边框
  starColor: '#8B5CF6',      // 星星颜色
  cardShadow: 'rgba(139, 92, 246, 0.1)', // 星尘紫阴影
};

// 夜间模式颜色
export const DARK_THEME = {
  primary: '#8B5CF6',        // 星尘紫
  secondary: '#3B82F6',      // 星河蓝
  accent: '#F59E0B',         // 月牙金
  background: '#0D1026',     // 深空蓝
  surface: '#1E1B4B',        // 星云紫
  surfaceElevated: '#2D2A5E', // 亮一些的紫色
  foreground: '#F5F3FF',     // 月光白
  muted: '#A5B4FC',          // 浅紫灰
  success: '#10B981',        // 新芽绿
  warning: '#F59E0B',        // 暖橙
  danger: '#EF4444',         // 流星红
  border: '#3730A3',         // 深紫边框
  starColor: '#FFFFFF',      // 星星颜色
  cardShadow: 'rgba(139, 92, 246, 0.3)', // 星尘紫阴影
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
    return '早安，创意家';
  } else if (hour >= 12 && hour < 14) {
    return '午安，思考者';
  } else if (hour >= 14 && hour < 18) {
    return '下午好，创想家';
  } else if (hour >= 18 && hour < 22) {
    return '晚安，造梦师';
  } else {
    return '夜深了，星灵';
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
    color: '#8B5CF6',
  },
  {
    id: 'action_brick',
    name: '行动石砖',
    emoji: '🧱',
    description: '完成待办后凝结的石砖',
    rarity: 'common',
    color: '#F59E0B',
  },
  {
    id: 'knowledge_crystal',
    name: '知识水晶',
    emoji: '💎',
    description: '深度笔记中凝结的结晶',
    rarity: 'rare',
    color: '#3B82F6',
  },
  {
    id: 'vine_tendril',
    name: '缠绕藤蔓',
    emoji: '🌿',
    description: '回顾灵感时萌发的藤蔓',
    rarity: 'rare',
    color: '#10B981',
  },
  {
    id: 'steel_frame',
    name: '恒心钢架',
    emoji: '⛓️',
    description: '连续打卡七天的馈赠',
    rarity: 'epic',
    color: '#6366F1',
  },
  {
    id: 'blueprint_shard',
    name: '蓝图碎片',
    emoji: '📜',
    description: '周末复盘时收获的碎片',
    rarity: 'legendary',
    color: '#EC4899',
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
  common: '#9CA3AF',
  rare: '#3B82F6',
  epic: '#8B5CF6',
  legendary: '#F59E0B',
};

// 稀有度名称
export const RARITY_LABELS = {
  common: '普通',
  rare: '稀有',
  epic: '史诗',
  legendary: '传说',
};
