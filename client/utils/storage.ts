import AsyncStorage from '@react-native-async-storage/async-storage';
import dayjs from 'dayjs';

// 存储Keys
export const STORAGE_KEYS = {
  PRIVACY_AGREED: '@xingfu_privacy_agreed',
  LOCK_PIN: '@xingfu_lock_pin',
  LOCK_ENABLED: '@xingfu_lock_enabled',
  LOCK_BIOMETRIC: '@xingfu_lock_biometric',
  IDEAS: '@xingfu_ideas',
  NOTES: '@xingfu_notes',
  TODOS: '@xingfu_todos',
  TRASH: '@xingfu_trash',
  INVENTORY: '@xingfu_inventory',
  STREAK_DATA: '@xingfu_streak_data',
  SETTINGS: '@xingfu_settings',
  LEDGER_RECORDS: '@xingfu_ledger_records',
  LEDGER_CUSTOM_CATEGORIES: '@xingfu_ledger_custom_categories',
  LEDGER_BUDGET: '@xingfu_ledger_budget',
  LEDGER_RECENT_CATEGORIES: '@xingfu_ledger_recent_categories',
} as const;

// 灵感类型
export interface Idea {
  id: string;
  content: string;
  shape: 'rectangle' | 'circle' | 'ellipse' | 'softRect' | 'smallSquare' | 'standard';
  position: { x: number; y: number };
  rotation: number;
  pinned: boolean;
  color?: string;
  emotion?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// 笔记类型
export interface Note {
  id: string;
  title: string;
  content: string;
  emotion?: string;
  tags: string[];
  images: string[];
  voicePath?: string;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// 待办类型
export interface Todo {
  id: string;
  content: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  emotion?: string;
  dueDate?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// 记账记录类型
export type LedgerRecordType = 'income' | 'expense';

export interface LedgerRecord {
  id: string;
  type: LedgerRecordType;
  /** 金额（元），保留两位小数 */
  amount: number;
  categoryId: string;
  categoryName: string;
  /** Feather 图标名，冗余存储便于离线渲染 */
  categoryIcon: string;
  categoryColor: string;
  note?: string;
  /** 消费日期 YYYY-MM-DD */
  date: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// 自定义记账分类
export interface LedgerCustomCategory {
  id: string;
  name: string;
  type: LedgerRecordType;
  group: 'clothing' | 'food' | 'housing' | 'transport' | 'other' | 'income';
  color: string;
  createdAt: string;
}

// 回收站项类型
export interface TrashItem {
  id: string;
  type: 'idea' | 'note' | 'todo';
  data: Idea | Note | Todo;
  deletedAt: string;
}

// 打卡数据类型
export interface StreakData {
  currentStreak: number;
  longestStreak: number;
  totalDays: number;
  lastCheckIn: string;
  checkInHistory: string[];
}

// 背包材料类型
export interface Material {
  id: string;
  name: string;
  emoji: string;
  description: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  source: string;
  quantity: number;
}

// 库存类型
export interface Inventory {
  materials: Material[];
  buildings: Building[];
  totalMaterials: number;
}

// 建筑类型 - 已完成建造的建筑
export interface Building {
  id: string;
  name: string;
  emoji: string;
  description: string;
  completed: boolean;
  builtAt?: string;
}

// 材料需求 - 用于建筑配方
export interface MaterialRequirement {
  materialId: string;
  quantity: number;
}

// 建筑定义 - 用于定义可建造的建筑
export interface BuildingDefinition {
  id: string;
  name: string;
  emoji: string;
  description: string;
  materials: MaterialRequirement[];
  unlocked: boolean;
}

// 生成唯一ID
export const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
};

// 通用存储操作
export const storage = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error(`Error reading ${key}:`, error);
      return null;
    }
  },

  async set<T>(key: string, value: T): Promise<boolean> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Error writing ${key}:`, error);
      return false;
    }
  },

  async remove(key: string): Promise<boolean> {
    try {
      await AsyncStorage.removeItem(key);
      return true;
    } catch (error) {
      console.error(`Error removing ${key}:`, error);
      return false;
    }
  },
};

// 隐私协议
export const privacy = {
  async hasAgreed(): Promise<boolean> {
    const result = await storage.get<boolean>(STORAGE_KEYS.PRIVACY_AGREED);
    return result === true;
  },

  async agree(): Promise<boolean> {
    return storage.set(STORAGE_KEYS.PRIVACY_AGREED, true);
  },
};

// 隐私锁
export const lock = {
  async getPin(): Promise<string | null> {
    return storage.get<string>(STORAGE_KEYS.LOCK_PIN);
  },

  async setPin(pin: string): Promise<boolean> {
    return storage.set(STORAGE_KEYS.LOCK_PIN, pin);
  },

  async isEnabled(): Promise<boolean> {
    const result = await storage.get<boolean>(STORAGE_KEYS.LOCK_ENABLED);
    return result === true;
  },

  async setEnabled(enabled: boolean): Promise<boolean> {
    return storage.set(STORAGE_KEYS.LOCK_ENABLED, enabled);
  },

  async isBiometricEnabled(): Promise<boolean> {
    const result = await storage.get<boolean>(STORAGE_KEYS.LOCK_BIOMETRIC);
    return result === true;
  },

  async setBiometricEnabled(enabled: boolean): Promise<boolean> {
    return storage.set(STORAGE_KEYS.LOCK_BIOMETRIC, enabled);
  },
};

// 灵感CRUD
export const ideas = {
  async getAll(): Promise<Idea[]> {
    const data = await storage.get<Idea[]>(STORAGE_KEYS.IDEAS);
    return data?.filter(i => !i.deletedAt) || [];
  },

  async create(content: string, shape: Idea['shape'] = 'rectangle', position?: { x: number; y: number }): Promise<Idea> {
    const all = await this.getAll();
    const idea: Idea = {
      id: generateId(),
      content,
      shape,
      position: position || {
        x: Math.random() * 60 + 10,
        y: Math.random() * 40 + 10,
      },
      rotation: Math.random() * 10 - 5,
      pinned: false,
      createdAt: dayjs().toISOString(),
      updatedAt: dayjs().toISOString(),
    };
    all.push(idea);
    await storage.set(STORAGE_KEYS.IDEAS, all);
    return idea;
  },

  async update(id: string, updates: Partial<Idea>): Promise<Idea | null> {
    const all = await storage.get<Idea[]>(STORAGE_KEYS.IDEAS) || [];
    const index = all.findIndex(i => i.id === id);
    if (index === -1) return null;
    all[index] = { ...all[index], ...updates, updatedAt: dayjs().toISOString() };
    await storage.set(STORAGE_KEYS.IDEAS, all);
    return all[index];
  },

  async delete(id: string): Promise<boolean> {
    const all = await storage.get<Idea[]>(STORAGE_KEYS.IDEAS) || [];
    const index = all.findIndex(i => i.id === id);
    if (index === -1) return false;
    all[index].deletedAt = dayjs().toISOString();
    await storage.set(STORAGE_KEYS.IDEAS, all);
    return true;
  },

  async restore(id: string): Promise<boolean> {
    const all = await storage.get<Idea[]>(STORAGE_KEYS.IDEAS) || [];
    const index = all.findIndex(i => i.id === id);
    if (index === -1) return false;
    delete all[index].deletedAt;
    await storage.set(STORAGE_KEYS.IDEAS, all);
    return true;
  },
};

// 笔记CRUD
export const notes = {
  async getAll(): Promise<Note[]> {
    const data = await storage.get<Note[]>(STORAGE_KEYS.NOTES);
    return data?.filter(n => !n.deletedAt) || [];
  },

  async getById(id: string): Promise<Note | null> {
    const data = await storage.get<Note[]>(STORAGE_KEYS.NOTES) || [];
    return data.find(n => n.id === id && !n.deletedAt) || null;
  },

  async create(title: string, content: string): Promise<Note> {
    const all = await storage.get<Note[]>(STORAGE_KEYS.NOTES) || [];
    const note: Note = {
      id: generateId(),
      title,
      content,
      tags: [],
      images: [],
      wordCount: content.length,
      createdAt: dayjs().toISOString(),
      updatedAt: dayjs().toISOString(),
    };
    all.push(note);
    await storage.set(STORAGE_KEYS.NOTES, all);
    return note;
  },

  async update(id: string, updates: Partial<Note>): Promise<Note | null> {
    const all = await storage.get<Note[]>(STORAGE_KEYS.NOTES) || [];
    const index = all.findIndex(n => n.id === id);
    if (index === -1) return null;
    const wordCount = updates.content ? updates.content.length : all[index].wordCount;
    all[index] = { ...all[index], ...updates, wordCount, updatedAt: dayjs().toISOString() };
    await storage.set(STORAGE_KEYS.NOTES, all);
    return all[index];
  },

  async delete(id: string): Promise<boolean> {
    const all = await storage.get<Note[]>(STORAGE_KEYS.NOTES) || [];
    const index = all.findIndex(n => n.id === id);
    if (index === -1) return false;
    all[index].deletedAt = dayjs().toISOString();
    await storage.set(STORAGE_KEYS.NOTES, all);
    return true;
  },

  async restore(id: string): Promise<boolean> {
    const all = await storage.get<Note[]>(STORAGE_KEYS.NOTES) || [];
    const index = all.findIndex(n => n.id === id);
    if (index === -1) return false;
    delete all[index].deletedAt;
    await storage.set(STORAGE_KEYS.NOTES, all);
    return true;
  },
};

// 待办CRUD
export const todos = {
  async getAll(): Promise<Todo[]> {
    const data = await storage.get<Todo[]>(STORAGE_KEYS.TODOS);
    return data?.filter(t => !t.deletedAt) || [];
  },

  async getByDate(date: string): Promise<Todo[]> {
    const all = await this.getAll();
    return all.filter(t => t.dueDate === date);
  },

  async create(content: string, priority: Todo['priority'] = 'medium', dueDate?: string): Promise<Todo> {
    const all = await storage.get<Todo[]>(STORAGE_KEYS.TODOS) || [];
    const todo: Todo = {
      id: generateId(),
      content,
      completed: false,
      priority,
      dueDate,
      createdAt: dayjs().toISOString(),
      updatedAt: dayjs().toISOString(),
    };
    all.push(todo);
    await storage.set(STORAGE_KEYS.TODOS, all);
    return todo;
  },

  async update(id: string, updates: Partial<Todo>): Promise<Todo | null> {
    const all = await storage.get<Todo[]>(STORAGE_KEYS.TODOS) || [];
    const index = all.findIndex(t => t.id === id);
    if (index === -1) return null;
    const completedAt = updates.completed && !all[index].completedAt
      ? dayjs().toISOString()
      : updates.completed === false
        ? undefined
        : all[index].completedAt;
    all[index] = { ...all[index], ...updates, completedAt, updatedAt: dayjs().toISOString() };
    await storage.set(STORAGE_KEYS.TODOS, all);
    return all[index];
  },

  async toggle(id: string): Promise<Todo | null> {
    const all = await storage.get<Todo[]>(STORAGE_KEYS.TODOS) || [];
    const todo = all.find(t => t.id === id);
    if (!todo) return null;
    return this.update(id, { completed: !todo.completed });
  },

  async delete(id: string): Promise<boolean> {
    const all = await storage.get<Todo[]>(STORAGE_KEYS.TODOS) || [];
    const index = all.findIndex(t => t.id === id);
    if (index === -1) return false;
    all[index].deletedAt = dayjs().toISOString();
    await storage.set(STORAGE_KEYS.TODOS, all);
    return true;
  },

  async restore(id: string): Promise<boolean> {
    const all = await storage.get<Todo[]>(STORAGE_KEYS.TODOS) || [];
    const index = all.findIndex(t => t.id === id);
    if (index === -1) return false;
    delete all[index].deletedAt;
    await storage.set(STORAGE_KEYS.TODOS, all);
    return true;
  },
};

// 回收站
export const trash = {
  async getAll(): Promise<TrashItem[]> {
    const ideasData = await storage.get<Idea[]>(STORAGE_KEYS.IDEAS) || [];
    const notesData = await storage.get<Note[]>(STORAGE_KEYS.NOTES) || [];
    const todosData = await storage.get<Todo[]>(STORAGE_KEYS.TODOS) || [];

    const items: TrashItem[] = [];

    ideasData
      .filter(i => i.deletedAt)
      .forEach(i => items.push({ id: i.id, type: 'idea', data: i, deletedAt: i.deletedAt! }));

    notesData
      .filter(n => n.deletedAt)
      .forEach(n => items.push({ id: n.id, type: 'note', data: n, deletedAt: n.deletedAt! }));

    todosData
      .filter(t => t.deletedAt)
      .forEach(t => items.push({ id: t.id, type: 'todo', data: t, deletedAt: t.deletedAt! }));

    // 按删除时间排序，最新的在前面
    return items.sort((a, b) => dayjs(b.deletedAt).unix() - dayjs(a.deletedAt).unix());
  },

  async restore(id: string): Promise<boolean> {
    const items = await this.getAll();
    const item = items.find(i => i.id === id);
    if (!item) return false;

    switch (item.type) {
      case 'idea':
        return ideas.restore(id);
      case 'note':
        return notes.restore(id);
      case 'todo':
        return todos.restore(id);
      default:
        return false;
    }
  },

  async permanentDelete(id: string): Promise<boolean> {
    const allIdeas = await storage.get<Idea[]>(STORAGE_KEYS.IDEAS) || [];
    const allNotes = await storage.get<Note[]>(STORAGE_KEYS.NOTES) || [];
    const allTodos = await storage.get<Todo[]>(STORAGE_KEYS.TODOS) || [];

    const newIdeas = allIdeas.filter(i => i.id !== id);
    const newNotes = allNotes.filter(n => n.id !== id);
    const newTodos = allTodos.filter(t => t.id !== id);

    if (allIdeas.length !== newIdeas.length) {
      await storage.set(STORAGE_KEYS.IDEAS, newIdeas);
      return true;
    }
    if (allNotes.length !== newNotes.length) {
      await storage.set(STORAGE_KEYS.NOTES, newNotes);
      return true;
    }
    if (allTodos.length !== newTodos.length) {
      await storage.set(STORAGE_KEYS.TODOS, newTodos);
      return true;
    }

    return false;
  },

  async empty(): Promise<void> {
    const allIdeas = await storage.get<Idea[]>(STORAGE_KEYS.IDEAS) || [];
    const allNotes = await storage.get<Note[]>(STORAGE_KEYS.NOTES) || [];
    const allTodos = await storage.get<Todo[]>(STORAGE_KEYS.TODOS) || [];

    // 清理30天前的项目
    const thirtyDaysAgo = dayjs().subtract(30, 'day');
    
    const newIdeas = allIdeas.filter(i => !i.deletedAt || dayjs(i.deletedAt).isAfter(thirtyDaysAgo));
    const newNotes = allNotes.filter(n => !n.deletedAt || dayjs(n.deletedAt).isAfter(thirtyDaysAgo));
    const newTodos = allTodos.filter(t => !t.deletedAt || dayjs(t.deletedAt).isAfter(thirtyDaysAgo));

    await storage.set(STORAGE_KEYS.IDEAS, newIdeas);
    await storage.set(STORAGE_KEYS.NOTES, newNotes);
    await storage.set(STORAGE_KEYS.TODOS, newTodos);
  },

  async cleanExpired(): Promise<number> {
    const allIdeas = await storage.get<Idea[]>(STORAGE_KEYS.IDEAS) || [];
    const allNotes = await storage.get<Note[]>(STORAGE_KEYS.NOTES) || [];
    const allTodos = await storage.get<Todo[]>(STORAGE_KEYS.TODOS) || [];

    const thirtyDaysAgo = dayjs().subtract(30, 'day');
    let deletedCount = 0;

    // 找出需要永久删除的项目
    const ideasToDelete = allIdeas.filter(i => i.deletedAt && dayjs(i.deletedAt).isBefore(thirtyDaysAgo));
    const notesToDelete = allNotes.filter(n => n.deletedAt && dayjs(n.deletedAt).isBefore(thirtyDaysAgo));
    const todosToDelete = allTodos.filter(t => t.deletedAt && dayjs(t.deletedAt).isBefore(thirtyDaysAgo));

    deletedCount = ideasToDelete.length + notesToDelete.length + todosToDelete.length;

    // 过滤保留
    const newIdeas = allIdeas.filter(i => !ideasToDelete.some(d => d.id === i.id));
    const newNotes = allNotes.filter(n => !notesToDelete.some(d => d.id === n.id));
    const newTodos = allTodos.filter(t => !todosToDelete.some(d => d.id === t.id));

    await storage.set(STORAGE_KEYS.IDEAS, newIdeas);
    await storage.set(STORAGE_KEYS.NOTES, newNotes);
    await storage.set(STORAGE_KEYS.TODOS, newTodos);

    return deletedCount;
  },
};

// 全局搜索
export const search = {
  async search(query: string): Promise<{
    ideas: Idea[];
    notes: Note[];
    todos: Todo[];
  }> {
    const lowerQuery = query.toLowerCase();

    const [allIdeas, allNotes, allTodos] = await Promise.all([
      ideas.getAll(),
      notes.getAll(),
      todos.getAll(),
    ]);

    return {
      ideas: allIdeas.filter(i => i.content.toLowerCase().includes(lowerQuery)),
      notes: allNotes.filter(n =>
        n.title.toLowerCase().includes(lowerQuery) ||
        n.content.toLowerCase().includes(lowerQuery)
      ),
      todos: allTodos.filter(t => t.content.toLowerCase().includes(lowerQuery)),
    };
  },
};

// 统计数据
export const stats = {
  async get(): Promise<{
    ideasCount: number;
    notesCount: number;
    todosCount: number;
    completedTodosCount: number;
    totalWords: number;
  }> {
    const [allIdeas, allNotes, allTodos] = await Promise.all([
      ideas.getAll(),
      notes.getAll(),
      todos.getAll(),
    ]);

    return {
      ideasCount: allIdeas.length,
      notesCount: allNotes.length,
      todosCount: allTodos.length,
      completedTodosCount: allTodos.filter(t => t.completed).length,
      totalWords: allNotes.reduce((sum, n) => sum + n.wordCount, 0),
    };
  },
};

// 获取某天的活动数据
export const activity = {
  async getByDate(date: string): Promise<{
    ideas: Idea[];
    notes: Note[];
    todos: Todo[];
  }> {
    const [allIdeas, allNotes, allTodos] = await Promise.all([
      ideas.getAll(),
      notes.getAll(),
      todos.getAll(),
    ]);

    const dayStart = dayjs(date).startOf('day');
    const dayEnd = dayjs(date).endOf('day');

    return {
      ideas: allIdeas.filter(i => {
        const created = dayjs(i.createdAt);
        return created.isAfter(dayStart) && created.isBefore(dayEnd);
      }),
      notes: allNotes.filter(n => {
        const created = dayjs(n.createdAt);
        return created.isAfter(dayStart) && created.isBefore(dayEnd);
      }),
      todos: allTodos.filter(t => {
        const created = dayjs(t.createdAt);
        return created.isAfter(dayStart) && created.isBefore(dayEnd);
      }),
    };
  },

  async getMonthActivity(year: number, month: number): Promise<Map<string, {
    ideaCount: number;
    noteCount: number;
    todoCount: number;
  }>> {
    const result = new Map<string, { ideaCount: number; noteCount: number; todoCount: number }>();

    const [allIdeas, allNotes, allTodos] = await Promise.all([
      ideas.getAll(),
      notes.getAll(),
      todos.getAll(),
    ]);

    // 统计灵感数量
    allIdeas.forEach(i => {
      const date = dayjs(i.createdAt).format('YYYY-MM-DD');
      if (!result.has(date)) {
        result.set(date, { ideaCount: 0, noteCount: 0, todoCount: 0 });
      }
      result.get(date)!.ideaCount++;
    });

    // 统计笔记数量
    allNotes.forEach(n => {
      const date = dayjs(n.createdAt).format('YYYY-MM-DD');
      if (!result.has(date)) {
        result.set(date, { ideaCount: 0, noteCount: 0, todoCount: 0 });
      }
      result.get(date)!.noteCount++;
    });

    // 统计待办数量
    allTodos.forEach(t => {
      const date = dayjs(t.createdAt).format('YYYY-MM-DD');
      if (!result.has(date)) {
        result.set(date, { ideaCount: 0, noteCount: 0, todoCount: 0 });
      }
      result.get(date)!.todoCount++;
    });

    return result;
  },
};

// 材料定义
export const MATERIALS: Material[] = [
  { id: 'inspiration_dust', name: '灵感星尘', emoji: '✨', description: '记录灵感时获得', rarity: 'common', source: '记录灵感', quantity: 0 },
  { id: 'action_brick', name: '行动石砖', emoji: '🧱', description: '完成待办时获得', rarity: 'common', source: '完成待办', quantity: 0 },
  { id: 'knowledge_crystal', name: '知识水晶', emoji: '💎', description: '深度笔记时获得', rarity: 'rare', source: '深度笔记(>300字)', quantity: 0 },
  { id: 'vine', name: '缠绕藤蔓', emoji: '🌿', description: '回顾灵感时获得', rarity: 'rare', source: '回顾灵感', quantity: 0 },
  { id: 'steel_frame', name: '恒心钢架', emoji: '⛓️', description: '连续打卡7天获得', rarity: 'epic', source: '连续打卡7天', quantity: 0 },
  { id: 'blueprint', name: '蓝图碎片', emoji: '📜', description: '周末复盘时获得', rarity: 'legendary', source: '周末复盘', quantity: 0 },
];

// 建筑定义
export const BUILDINGS: BuildingDefinition[] = [
  { id: 'inspiration_pool', name: '灵感水池', emoji: '🌊', description: '收集灵感的宁静之地', materials: [{ materialId: 'inspiration_dust', quantity: 30 }], unlocked: true },
  { id: 'action_workshop', name: '行动工坊', emoji: '🔨', description: '将灵感化为行动的熔炉', materials: [{ materialId: 'action_brick', quantity: 40 }], unlocked: true },
  { id: 'library', name: '静思书库', emoji: '📚', description: '承载知识的水晶宫殿', materials: [{ materialId: 'knowledge_crystal', quantity: 25 }], unlocked: true },
  { id: 'vine_garden', name: '藤蔓花园', emoji: '🌺', description: '连接万物的自然纽带', materials: [{ materialId: 'vine', quantity: 20 }], unlocked: true },
];

// 灵感形状
export const IDEA_SHAPES = ['rectangle', 'circle', 'ellipse', 'softRect', 'smallSquare', 'standard'] as const;
export type IdeaShape = typeof IDEA_SHAPES[number];

// ==================== 记账模块 ====================

// 记账记录 CRUD
export const ledger = {
  async getAll(): Promise<LedgerRecord[]> {
    const data = await storage.get<LedgerRecord[]>(STORAGE_KEYS.LEDGER_RECORDS);
    return data?.filter(r => !r.deletedAt) || [];
  },

  async getByDate(date: string): Promise<LedgerRecord[]> {
    const all = await this.getAll();
    return all.filter(r => r.date === date);
  },

  async create(input: {
    type: LedgerRecordType;
    amount: number;
    categoryId: string;
    categoryName: string;
    categoryIcon: string;
    categoryColor: string;
    note?: string;
    date: string;
  }): Promise<LedgerRecord> {
    const all = await storage.get<LedgerRecord[]>(STORAGE_KEYS.LEDGER_RECORDS) || [];
    const record: LedgerRecord = {
      id: generateId(),
      type: input.type,
      amount: Math.round(input.amount * 100) / 100,
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      categoryIcon: input.categoryIcon,
      categoryColor: input.categoryColor,
      note: input.note?.trim() || undefined,
      date: input.date,
      createdAt: dayjs().toISOString(),
      updatedAt: dayjs().toISOString(),
    };
    all.push(record);
    await storage.set(STORAGE_KEYS.LEDGER_RECORDS, all);
    return record;
  },

  async update(id: string, updates: Partial<Omit<LedgerRecord, 'id' | 'createdAt'>>): Promise<LedgerRecord | null> {
    const all = await storage.get<LedgerRecord[]>(STORAGE_KEYS.LEDGER_RECORDS) || [];
    const index = all.findIndex(r => r.id === id);
    if (index === -1) return null;
    const amount = updates.amount !== undefined ? Math.round(updates.amount * 100) / 100 : all[index].amount;
    all[index] = {
      ...all[index],
      ...updates,
      amount,
      note: updates.note !== undefined ? updates.note.trim() || undefined : all[index].note,
      updatedAt: dayjs().toISOString(),
    };
    await storage.set(STORAGE_KEYS.LEDGER_RECORDS, all);
    return all[index];
  },

  async delete(id: string): Promise<boolean> {
    const all = await storage.get<LedgerRecord[]>(STORAGE_KEYS.LEDGER_RECORDS) || [];
    const index = all.findIndex(r => r.id === id);
    if (index === -1) return false;
    all[index].deletedAt = dayjs().toISOString();
    await storage.set(STORAGE_KEYS.LEDGER_RECORDS, all);
    return true;
  },
};

// 自定义分类 CRUD
export const ledgerCustomCategories = {
  async getAll(): Promise<LedgerCustomCategory[]> {
    const data = await storage.get<LedgerCustomCategory[]>(STORAGE_KEYS.LEDGER_CUSTOM_CATEGORIES);
    return data || [];
  },

  async create(input: Omit<LedgerCustomCategory, 'id' | 'createdAt'>): Promise<LedgerCustomCategory> {
    const all = await this.getAll();
    const category: LedgerCustomCategory = {
      id: generateId(),
      ...input,
      createdAt: dayjs().toISOString(),
    };
    all.push(category);
    await storage.set(STORAGE_KEYS.LEDGER_CUSTOM_CATEGORIES, all);
    return category;
  },

  async remove(id: string): Promise<boolean> {
    const all = await this.getAll();
    const next = all.filter(c => c.id !== id);
    if (next.length === all.length) return false;
    await storage.set(STORAGE_KEYS.LEDGER_CUSTOM_CATEGORIES, next);
    return true;
  },
};

// 月度预算（单位：元）
export const ledgerBudget = {
  async get(): Promise<number> {
    const value = await storage.get<number>(STORAGE_KEYS.LEDGER_BUDGET);
    return typeof value === 'number' && value > 0 ? value : 3000;
  },

  async set(value: number): Promise<boolean> {
    return storage.set(STORAGE_KEYS.LEDGER_BUDGET, Math.round(value * 100) / 100);
  },
};

// 最近使用分类（记录 categoryId，最近使用优先）
export const ledgerRecent = {
  async get(): Promise<string[]> {
    const data = await storage.get<string[]>(STORAGE_KEYS.LEDGER_RECENT_CATEGORIES);
    return Array.isArray(data) ? data : [];
  },

  async record(categoryId: string): Promise<void> {
    const current = await this.get();
    const next = [categoryId, ...current.filter(id => id !== categoryId)].slice(0, 6);
    await storage.set(STORAGE_KEYS.LEDGER_RECENT_CATEGORIES, next);
  },
};

