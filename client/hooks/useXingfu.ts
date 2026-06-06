import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'react-native';
import dayjs from 'dayjs';
import { LIGHT_THEME, DARK_THEME, isNightTime } from '@/utils/theme';

export const useTheme = () => {
  const systemColorScheme = useColorScheme();
  const [isDark, setIsDark] = useState(isNightTime());

  useEffect(() => {
    // 每分钟检查一次时间
    const interval = setInterval(() => {
      setIsDark(isNightTime());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  return {
    isDark,
    theme: isDark ? DARK_THEME : LIGHT_THEME,
    colors: isDark ? DARK_THEME : LIGHT_THEME,
  };
};

export const useStars = (count: number = 80) => {
  const [stars, setStars] = useState<Array<{
    id: number;
    x: number;
    y: number;
    size: number;
    opacity: number;
    delay: number;
  }>>([]);

  useEffect(() => {
    const newStars = Array.from({ length: count }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 2 + 1,
      opacity: Math.random() * 0.5 + 0.3,
      delay: Math.random() * 2000,
    }));
    setStars(newStars);
  }, [count]);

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
