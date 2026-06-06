import dayjs from 'dayjs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS, StreakData, storage } from './storage';

const DEFAULT_STREAK_DATA: StreakData = {
  currentStreak: 0,
  longestStreak: 0,
  totalDays: 0,
  lastCheckIn: '',
  checkInHistory: [],
};

// 获取打卡数据
export const getStreakData = async (): Promise<StreakData> => {
  const data = await storage.get<StreakData>(STORAGE_KEYS.STREAK_DATA);
  return data || DEFAULT_STREAK_DATA;
};

// 保存打卡数据
const saveStreakData = async (data: StreakData): Promise<void> => {
  await storage.set(STORAGE_KEYS.STREAK_DATA, data);
};

// 检查今日是否已打卡
export const hasCheckedInToday = async (): Promise<boolean> => {
  const data = await getStreakData();
  if (!data.lastCheckIn) return false;
  return dayjs(data.lastCheckIn).isSame(dayjs(), 'day');
};

// 每日打卡
export const checkIn = async (): Promise<{
  success: boolean;
  newStreak: number;
  isFirstCheckIn: boolean;
}> => {
  const data = await getStreakData();
  const today = dayjs();
  const todayStr = today.format('YYYY-MM-DD');

  // 如果今日已打卡
  if (data.lastCheckIn && dayjs(data.lastCheckIn).isSame(today, 'day')) {
    return {
      success: true,
      newStreak: data.currentStreak,
      isFirstCheckIn: false,
    };
  }

  // 计算连续天数
  let newStreak = 1;
  const yesterday = today.subtract(1, 'day');
  
  if (data.lastCheckIn && dayjs(data.lastCheckIn).isSame(yesterday, 'day')) {
    // 昨天打卡了，连续
    newStreak = data.currentStreak + 1;
  }
  // 否则重置为1

  // 更新数据
  const newData: StreakData = {
    currentStreak: newStreak,
    longestStreak: Math.max(data.longestStreak, newStreak),
    totalDays: data.totalDays + 1,
    lastCheckIn: today.toISOString(),
    checkInHistory: [...data.checkInHistory, todayStr].slice(-365), // 保留最近365天
  };

  await saveStreakData(newData);

  return {
    success: true,
    newStreak,
    isFirstCheckIn: data.totalDays === 0,
  };
};

// 获取连续打卡天数
export const getCurrentStreak = async (): Promise<number> => {
  const data = await getStreakData();
  const today = dayjs();
  const yesterday = today.subtract(1, 'day');

  // 如果昨天没打卡且今天也没打卡，连续天数归零
  if (data.lastCheckIn) {
    const lastCheck = dayjs(data.lastCheckIn);
    if (!lastCheck.isSame(today, 'day') && !lastCheck.isSame(yesterday, 'day')) {
      return 0;
    }
  }

  return data.currentStreak;
};

// 获取本月打卡天数
export const getMonthCheckInDays = async (year: number, month: number): Promise<number> => {
  const data = await getStreakData();
  const startOfMonth = dayjs().year(year).month(month).startOf('month');
  const endOfMonth = dayjs().year(year).month(month).endOf('month');

  return data.checkInHistory.filter(dateStr => {
    const date = dayjs(dateStr);
    return date.isAfter(startOfMonth) && date.isBefore(endOfMonth);
  }).length;
};

// 获取打卡日历数据
export const getCheckInCalendar = async (year: number, month: number): Promise<Map<string, boolean>> => {
  const data = await getStreakData();
  const result = new Map<string, boolean>();

  data.checkInHistory.forEach(dateStr => {
    const date = dayjs(dateStr);
    if (date.year() === year && date.month() === month) {
      result.set(date.format('YYYY-MM-DD'), true);
    }
  });

  return result;
};

// 获取徽章等级
export const getBadgeLevel = (streak: number): {
  level: number;
  name: string;
  emoji: string;
  requirement: number;
} => {
  if (streak >= 100) {
    return { level: 5, name: '星辰守护者', emoji: '🌟', requirement: 100 };
  } else if (streak >= 30) {
    return { level: 4, name: '灵感大师', emoji: '🏆', requirement: 30 };
  } else if (streak >= 14) {
    return { level: 3, name: '连续达人', emoji: '🎖️', requirement: 14 };
  } else if (streak >= 7) {
    return { level: 2, name: '坚持之星', emoji: '⭐', requirement: 7 };
  } else if (streak >= 3) {
    return { level: 1, name: '初露锋芒', emoji: '🌱', requirement: 3 };
  }
  return { level: 0, name: '', emoji: '', requirement: 3 };
};

// 获取打卡鼓励语
export const getEncouragement = (streak: number): string => {
  if (streak === 0) {
    return '今天还没打卡呢，开始你的旅程吧！';
  } else if (streak === 1) {
    return '好的开始是成功的一半，继续加油！';
  } else if (streak < 7) {
    return `${streak}天的坚持，每一天都在发光！`;
  } else if (streak < 30) {
    return `太棒了！${streak}天的连续打卡，你正在养成好习惯！`;
  } else if (streak < 100) {
    return `不可思议！${streak}天的坚持，你已经是灵感大师了！`;
  } else {
    return `🌟 星辰守护者！${streak}天的坚持，你的光芒照亮了整个星空！`;
  }
};

// 检查并重置过期连续天数
export const checkAndResetStreak = async (): Promise<number> => {
  const data = await getStreakData();
  const today = dayjs();
  const yesterday = today.subtract(1, 'day');

  // 如果昨天没打卡且今天也没打卡，连续天数归零
  if (data.lastCheckIn) {
    const lastCheck = dayjs(data.lastCheckIn);
    if (!lastCheck.isSame(today, 'day') && !lastCheck.isSame(yesterday, 'day')) {
      const newData = { ...data, currentStreak: 0 };
      await saveStreakData(newData);
      return 0;
    }
  }

  return data.currentStreak;
};

// 清除所有打卡数据（用于重置）
export const resetStreakData = async (): Promise<void> => {
  await storage.set(STORAGE_KEYS.STREAK_DATA, DEFAULT_STREAK_DATA);
};
