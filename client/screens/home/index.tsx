import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import dayjs from 'dayjs';
import { useTheme, useStars, useGreeting } from '@/hooks/useXingfu';
import { getStreakData, getBadgeLevel } from '@/utils/streak';
import { getRandomReward } from '@/utils/rewards';
import { stats } from '@/utils/storage';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface StarProps {
  id: number;
  x: number;
  y: number;
  size: number;
  opacity: number;
  delay: number;
}

const Star: React.FC<StarProps> = ({ x, y, size, opacity, delay }) => {
  const [fadeAnim] = useState(new Animated.Value(opacity));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 0.2,
          duration: 1500 + Math.random() * 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: opacity,
          duration: 1500 + Math.random() * 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    
    const timeout = setTimeout(() => {
      animation.start();
    }, delay);

    return () => {
      clearTimeout(timeout);
      animation.stop();
    };
  }, [fadeAnim, opacity, delay]);

  return (
    <Animated.View
      style={[
        styles.star,
        {
          left: `${x}%`,
          top: `${y}%`,
          width: size,
          height: size,
          opacity: fadeAnim,
        },
      ]}
    />
  );
};

// 数据卡片组件
const StatCard: React.FC<{
  icon: string;
  label: string;
  value: number | string;
  color: string;
  onPress: () => void;
}> = ({ icon, label, value, color, onPress }) => (
  <TouchableOpacity 
    style={[styles.statCard, { backgroundColor: 'rgba(255, 255, 255, 0.85)' }]}
    activeOpacity={0.7}
    onPress={onPress}
  >
    <View style={[styles.statIconContainer, { backgroundColor: color + '20' }]}>
      <Feather name={icon as any} size={20} color={color} />
    </View>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </TouchableOpacity>
);

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  const { isDark, colors } = useTheme();
  const greeting = useGreeting();
  const stars = useStars(80);

  const [streak, setStreak] = useState(0);
  const [dailyQuote, setDailyQuote] = useState(getRandomReward());
  const [statsData, setStatsData] = useState({
    ideasCount: 0,
    notesCount: 0,
    todosCount: 0,
    completedTodosCount: 0,
  });
  const [inventoryCount, setInventoryCount] = useState(3); // 背包中的木头数量

  const loadData = useCallback(async () => {
    const streakData = await getStreakData();
    setStreak(streakData.currentStreak);
    
    const statsResult = await stats.get();
    setStatsData(statsResult);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const badge = getBadgeLevel(streak);

  return (
    <View style={styles.container}>
      {/* 背景 - 清新原木奶油风 */}
      <LinearGradient
        colors={isDark 
          ? ['#2C2418', '#3D3224', '#2C2418']  // 夜间：深木色
          : ['#FAF5EF', '#F5F0E8', '#FAF5EF']}  // 白天：奶油色
        style={StyleSheet.absoluteFill}
      />

      {/* 星星层（夜间） */}
      {isDark && stars.map(star => (
        <Star key={star.id} {...star} />
      ))}

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 顶部区域 - 问候语 + 日期 + 打卡徽章 */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={[styles.greeting, { color: colors.foreground }]}>
              {greeting.text}
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {dayjs().format('YYYY年MM月DD日')}
            </Text>
          </View>
          
          {/* 打卡徽章 */}
          {streak >= 3 && (
            <View style={[styles.badge, { backgroundColor: 'rgba(255, 255, 255, 0.9)' }]}>
              <Text style={styles.badgeEmoji}>{badge.emoji}</Text>
              <Text style={[styles.badgeText, { color: colors.foreground }]}>
                {streak}天
              </Text>
            </View>
          )}
        </View>

        {/* 每日一言卡片 */}
        <View style={[styles.quoteCard, { backgroundColor: 'rgba(255, 255, 255, 0.85)' }]}>
          <Text style={styles.quoteEmoji}>{dailyQuote.emoji}</Text>
          <Text style={[styles.quoteText, { color: colors.foreground }]}>
            {dailyQuote.content}
          </Text>
        </View>

        {/* 捕捉灵感 - 大卡片（突出显示） */}
        <View style={styles.section}>
          <TouchableOpacity 
            style={[styles.inspirationCard, { 
              backgroundColor: 'rgba(255, 255, 255, 0.95)',
            }]}
            activeOpacity={0.8}
            onPress={() => router.push('/ideas')}
          >
            <LinearGradient
              colors={['#D4A574', '#E8B87A']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.inspirationGradient}
            >
              <View style={styles.inspirationCardContent}>
                <View style={styles.inspirationCardLeft}>
                  <Text style={styles.inspirationEmoji}>✨</Text>
                </View>
                <View style={styles.inspirationCardRight}>
                  <Text style={styles.inspirationTitle}>捕捉灵感</Text>
                  <Text style={styles.inspirationDesc}>
                    记录一闪而过的想法 ({statsData.ideasCount})
                  </Text>
                </View>
                <Feather name="arrow-right" size={24} color="#FFF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* 我的灵感世界 - 入口卡片 + 右侧背包 */}
        <View style={styles.section}>
          <View style={styles.worldRow}>
            <TouchableOpacity 
              style={[styles.worldCard, { backgroundColor: 'rgba(255, 255, 255, 0.9)' }]}
              activeOpacity={0.8}
              onPress={() => router.push('/world')}
            >
              <View style={styles.worldCardContent}>
                <View style={[styles.worldIconContainer, { backgroundColor: '#8FB99620' }]}>
                  <Text style={styles.worldIcon}>🌿</Text>
                </View>
                <View style={styles.worldTextContainer}>
                  <Text style={[styles.worldTitle, { color: colors.foreground }]}>
                    我的灵感世界
                  </Text>
                  <Text style={[styles.worldSubtitle, { color: colors.muted }]}>
                    探索你创造的灵感天地
                  </Text>
                </View>
                <Feather name="chevron-right" size={20} color={colors.muted} />
              </View>
            </TouchableOpacity>
            
            {/* 右侧背包 - 细长竖条 */}
            <TouchableOpacity 
              style={[styles.sideBag, { backgroundColor: 'rgba(255, 255, 255, 0.85)' }]}
              activeOpacity={0.7}
              onPress={() => router.push('/inventory')}
            >
              <Text style={styles.sideBagIcon}>🎒</Text>
              <Text style={[styles.sideBagCount, { color: colors.foreground }]}>{inventoryCount}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 快捷操作 - 磨砂玻璃按钮 */}
        <View style={styles.section}>
          <View style={styles.quickActions}>
            <TouchableOpacity 
              style={[styles.quickButton, { backgroundColor: 'rgba(255, 255, 255, 0.85)' }]}
              activeOpacity={0.7}
              onPress={() => router.push('/notes')}
            >
              <View style={[styles.quickIconContainer, { backgroundColor: '#8FB99620' }]}>
                <Feather name="edit-3" size={22} color="#8FB996" />
              </View>
              <Text style={[styles.quickLabel, { color: colors.foreground }]}>笔记</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.quickButton, { backgroundColor: 'rgba(255, 255, 255, 0.85)' }]}
              activeOpacity={0.7}
              onPress={() => router.push('/todos')}
            >
              <View style={[styles.quickIconContainer, { backgroundColor: '#B8C5D620' }]}>
                <Feather name="check-square" size={22} color="#B8C5D6" />
              </View>
              <Text style={[styles.quickLabel, { color: colors.foreground }]}>待办</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.quickButton, { backgroundColor: 'rgba(255, 255, 255, 0.85)' }]}
              activeOpacity={0.7}
              onPress={() => router.push('/calendar')}
            >
              <View style={[styles.quickIconContainer, { backgroundColor: '#E8B87A20' }]}>
                <Feather name="calendar" size={22} color="#E8B87A" />
              </View>
              <Text style={[styles.quickLabel, { color: colors.foreground }]}>日历</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 数据概览 - 三个小卡片 */}
        <View style={styles.section}>
          <View style={styles.statsGrid}>
            <StatCard 
              icon="star" 
              label="灵感" 
              value={statsData.ideasCount} 
              color="#D4A574"
              onPress={() => router.push('/ideas')}
            />
            <StatCard 
              icon="book-open" 
              label="笔记" 
              value={statsData.notesCount} 
              color="#8FB996"
              onPress={() => router.push('/notes')}
            />
            <StatCard 
              icon="check-circle" 
              label="待办" 
              value={`${statsData.completedTodosCount}/${statsData.todosCount}`} 
              color="#B8C5D6"
              onPress={() => router.push('/todos')}
            />
          </View>
        </View>

        {/* 底部工具栏 - 回收站和隐私锁 */}
        <View style={styles.bottomToolbar}>
          <TouchableOpacity style={styles.circleToolItem} onPress={() => router.push('/trash')}>
            <View style={[styles.circleToolIcon, { backgroundColor: 'rgba(255, 255, 255, 0.9)' }]}>
              <Feather name="trash-2" size={22} color="#A89B8C" />
            </View>
            <Text style={[styles.circleToolLabel, { color: colors.muted }]}>回收站</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.circleToolItem} onPress={() => router.push('/lock')}>
            <View style={[styles.circleToolIcon, { backgroundColor: 'rgba(255, 255, 255, 0.9)' }]}>
              <Feather name="lock" size={22} color="#8FB996" />
            </View>
            <Text style={[styles.circleToolLabel, { color: colors.muted }]}>隐私锁</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  star: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 16,
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  badgeEmoji: {
    fontSize: 18,
    marginRight: 6,
  },
  badgeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  quoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 24,
    marginVertical: 12,
    padding: 18,
    borderRadius: 20,
    shadowColor: '#8B7355',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  quoteEmoji: {
    fontSize: 28,
    marginRight: 14,
  },
  quoteText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  inspirationCard: {
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 6,
  },
  inspirationGradient: {
    padding: 24,
  },
  inspirationCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inspirationCardLeft: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  inspirationEmoji: {
    fontSize: 28,
  },
  inspirationCardRight: {
    flex: 1,
  },
  inspirationTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 4,
  },
  inspirationDesc: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  quickButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 20,
    shadowColor: '#8B7355',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  quickIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderRadius: 20,
    shadowColor: '#8B7355',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  statIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#A89B8C',
  },
  worldCard: {
    borderRadius: 20,
    padding: 18,
    shadowColor: '#8B7355',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  worldCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  worldIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  worldIcon: {
    fontSize: 26,
  },
  worldTextContainer: {
    flex: 1,
  },
  worldTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  worldSubtitle: {
    fontSize: 13,
  },
  worldRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  sideInventory: {
    width: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 6,
  },
  sideLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  sideBag: {
    width: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 6,
  },
  sideBagIcon: {
    fontSize: 20,
  },
  sideBagCount: {
    fontSize: 14,
    fontWeight: '700',
  },
  bottomToolbar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 40,
    paddingVertical: 16,
    marginTop: 10,
  },
  circleToolItem: {
    alignItems: 'center',
  },
  circleToolIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    shadowColor: '#8B7355',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  circleToolLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  toolItem: {
    alignItems: 'center',
  },
  toolIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  toolLabel: {
    fontSize: 12,
  },
});
