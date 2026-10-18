import { useState, useEffect, useCallback } from 'react';
import dayjs from 'dayjs';
import { LIGHT_THEME } from '@/utils/theme';

/**
 * 背景不再跟随时间变化，固定为日间（浅色木纹）主题。
 * 夜间变暗变黄的「护眼模式」改为由首页的护眼按钮手动开关，见 EyeCareContext。
 */
export const useTheme = () => {
  return {
    isDark: false,
    theme: LIGHT_THEME,
    colors: LIGHT_THEME,
  };
};

export const useStars = (count: number = 80) => {
  // 使用useState初始化随机数据，useEffect确保只在挂载时生成一次
  const [stars] = useState<Array<{
    id: number;
    x: number;
    y: number;
    size: number;
    opacity: number;
    delay: number;
  }>>(() => {
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 2 + 1,
      opacity: Math.random() * 0.5 + 0.3,
      delay: Math.random() * 2000,
    }));
  });

  return stars;
};

export const useGreeting = () => {
  const getGreeting = useCallback(() => {
    const hour = dayjs().hour();
    if (hour >= 5 && hour < 12) {
      return { text: '早安，创意家', icon: '🌤️' };
    } else if (hour >= 12 && hour < 14) {
      return { text: '午安，思考者', icon: '☀️' };
    } else if (hour >= 14 && hour < 18) {
      return { text: '下午好，创想家', icon: '🌤️' };
    } else if (hour >= 18 && hour < 22) {
      return { text: '晚安，造梦师', icon: '🌙' };
    } else {
      return { text: '夜深了，星灵', icon: '✨' };
    }
  }, []);

  const [greeting, setGreeting] = useState(getGreeting());

  useEffect(() => {
    const interval = setInterval(() => {
      setGreeting(getGreeting());
    }, 60000);

    return () => clearInterval(interval);
  }, [getGreeting]);

  return greeting;
};
