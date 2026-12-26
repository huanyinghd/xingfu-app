import { LedgerCustomCategory, LedgerRecordType } from '@/utils/storage';

/**
 * 记账分类体系
 * 一级：衣 / 食 / 住 / 行 / 其他 / 收入
 * 一级下挂常用二级分类（记账时以二级分类快速归类）
 */

export type CategoryGroupId = 'clothing' | 'food' | 'housing' | 'transport' | 'other' | 'income';

export interface LedgerCategory {
  id: string;
  name: string;
  /** Feather 图标名（作为兜底图标，必须使用 Feather 真实存在的图标名） */
  icon: string;
  /** 分类 emoji（界面主用） */
  emoji: string;
  color: string;
  type: LedgerRecordType;
  group: CategoryGroupId;
  custom?: boolean;
}

export interface CategoryGroup {
  id: CategoryGroupId;
  name: string;
  icon: string;
  emoji: string;
  color: string;
  type: LedgerRecordType;
}

export const CATEGORY_GROUPS: CategoryGroup[] = [
  { id: 'clothing', name: '衣', icon: 'shopping-bag', emoji: '👕', color: '#C98E6B', type: 'expense' },
  { id: 'food', name: '食', icon: 'coffee', emoji: '🍜', color: '#e8a05c', type: 'expense' },
  { id: 'housing', name: '住', icon: 'home', emoji: '🏠', color: '#7EA68D', type: 'expense' },
  { id: 'transport', name: '行', icon: 'truck', emoji: '🚌', color: '#6FA3B8', type: 'expense' },
  { id: 'other', name: '其他', icon: 'grid', emoji: '📦', color: '#9E8BB5', type: 'expense' },
  { id: 'income', name: '收入', icon: 'trending-up', emoji: '💰', color: '#6E9E71', type: 'income' },
];

export const PRESET_LEDGER_CATEGORIES: LedgerCategory[] = [
  // 衣
  { id: 'clothing_apparel', name: '服饰', icon: 'shopping-bag', emoji: '👕', color: '#C98E6B', type: 'expense', group: 'clothing' },
  { id: 'clothing_shoes', name: '鞋包', icon: 'briefcase', emoji: '👟', color: '#B07A55', type: 'expense', group: 'clothing' },
  { id: 'clothing_accessory', name: '配饰', icon: 'watch', emoji: '👜', color: '#D2A57F', type: 'expense', group: 'clothing' },
  { id: 'clothing_laundry', name: '洗衣护理', icon: 'droplet', emoji: '🧺', color: '#8FA8B8', type: 'expense', group: 'clothing' },

  // 食
  { id: 'food_meals', name: '三餐', icon: 'coffee', emoji: '🍚', color: '#e8a05c', type: 'expense', group: 'food' },
  { id: 'food_snack', name: '零食', icon: 'smile', emoji: '🍪', color: '#E5A86B', type: 'expense', group: 'food' },
  { id: 'food_delivery', name: '外卖', icon: 'shopping-cart', emoji: '🛵', color: '#CE6E4A', type: 'expense', group: 'food' },
  { id: 'food_fruit', name: '水果', icon: 'heart', emoji: '🍎', color: '#E29A6E', type: 'expense', group: 'food' },
  { id: 'food_drinks', name: '饮品甜点', icon: 'coffee', emoji: '🧋', color: '#D9B36B', type: 'expense', group: 'food' },

  // 住
  { id: 'housing_rent', name: '房租房贷', icon: 'home', emoji: '🏠', color: '#7EA68D', type: 'expense', group: 'housing' },
  { id: 'housing_utility', name: '水电燃气', icon: 'zap', emoji: '💡', color: '#5F8E76', type: 'expense', group: 'housing' },
  { id: 'housing_home', name: '家居日用', icon: 'shopping-bag', emoji: '🧴', color: '#8FAB8C', type: 'expense', group: 'housing' },
  { id: 'housing_property', name: '物业', icon: 'key', emoji: '🏢', color: '#6B917E', type: 'expense', group: 'housing' },
  { id: 'housing_network', name: '通讯网费', icon: 'wifi', emoji: '📶', color: '#7BA6B8', type: 'expense', group: 'housing' },

  // 行
  { id: 'transport_metro', name: '公交地铁', icon: 'navigation', emoji: '🚇', color: '#6FA3B8', type: 'expense', group: 'transport' },
  { id: 'transport_taxi', name: '打车', icon: 'navigation-2', emoji: '🚕', color: '#5B8EA3', type: 'expense', group: 'transport' },
  { id: 'transport_fuel', name: '加油', icon: 'truck', emoji: '⛽', color: '#4E7E93', type: 'expense', group: 'transport' },
  { id: 'transport_bike', name: '共享单车', icon: 'wind', emoji: '🚲', color: '#87AFC0', type: 'expense', group: 'transport' },
  { id: 'transport_travel', name: '机票火车', icon: 'send', emoji: '✈️', color: '#5E93A8', type: 'expense', group: 'transport' },

  // 其他
  { id: 'other_daily', name: '日用百货', icon: 'package', emoji: '🧻', color: '#9E8BB5', type: 'expense', group: 'other' },
  { id: 'other_medical', name: '医疗健康', icon: 'crosshair', emoji: '💊', color: '#B08FAE', type: 'expense', group: 'other' },
  { id: 'other_entertain', name: '娱乐休闲', icon: 'film', emoji: '🎮', color: '#A992C0', type: 'expense', group: 'other' },
  { id: 'other_learn', name: '学习提升', icon: 'book-open', emoji: '📚', color: '#8C9AB8', type: 'expense', group: 'other' },
  { id: 'other_gift', name: '人情往来', icon: 'gift', emoji: '🎁', color: '#BFA08C', type: 'expense', group: 'other' },

  // 收入
  { id: 'income_salary', name: '工资', icon: 'briefcase', emoji: '💼', color: '#6E9E71', type: 'income', group: 'income' },
  { id: 'income_bonus', name: '奖金', icon: 'award', emoji: '🏆', color: '#5B8F60', type: 'income', group: 'income' },
  { id: 'income_invest', name: '理财', icon: 'trending-up', emoji: '📈', color: '#7FA87F', type: 'income', group: 'income' },
  { id: 'income_side', name: '兼职外快', icon: 'clock', emoji: '⏰', color: '#8FA985', type: 'income', group: 'income' },
  { id: 'income_other', name: '其他收入', icon: 'plus-circle', emoji: '✨', color: '#9BB89A', type: 'income', group: 'income' },
];

/** 合并预置 + 自定义分类 */
export const mergeCategories = (custom: LedgerCustomCategory[]): LedgerCategory[] => {
  return [
    ...PRESET_LEDGER_CATEGORIES,
    ...custom.map<LedgerCategory>(c => ({
      id: c.id,
      name: c.name,
      icon: 'plus',
      emoji: '🏷️',
      color: c.color,
      type: c.type,
      group: c.group,
      custom: true,
    })),
  ];
};

/** 依据分类 id（二级优先，其次一级分组）取 emoji，找不到时回退到 📦 */
export const emojiForCategory = (categoryId?: string): string => {
  if (!categoryId) return '📦';
  const sub = PRESET_LEDGER_CATEGORIES.find(c => c.id === categoryId);
  if (sub) return sub.emoji;
  const grp = CATEGORY_GROUPS.find(g => g.id === categoryId);
  if (grp) return grp.emoji;
  return '📦';
};

/** 一级分组 emoji */
export const emojiForGroup = (groupId?: string): string => {
  const grp = CATEGORY_GROUPS.find(g => g.id === groupId);
  return grp?.emoji || '📦';
};

/** 按类型分组：支出分类 / 收入分类 */
export const categoriesByType = (categories: LedgerCategory[], type: LedgerRecordType): LedgerCategory[] => {
  return categories.filter(c => c.type === type);
};

/** 按一级分组（用于记账面板） */
export const groupCategories = (
  categories: LedgerCategory[],
  type: LedgerRecordType
): { group: CategoryGroup; items: LedgerCategory[] }[] => {
  const groups = CATEGORY_GROUPS.filter(g => g.type === type);
  return groups.map(group => ({
    group,
    items: categories.filter(c => c.group === group.id),
  }));
};

export const getCategoryById = (
  categories: LedgerCategory[],
  id: string
): LedgerCategory => {
  return categories.find(c => c.id === id) || {
    id,
    name: '未分类',
    icon: 'help-circle',
    emoji: '📦',
    color: '#b09c88',
    type: 'expense',
    group: 'other',
  };
};