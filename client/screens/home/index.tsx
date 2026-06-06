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

const ShootingStar: React.FC = () => {
  const [position] = useState(new Animated.ValueXY());
  const [opacity] = useState(new Animated.Value(0));
  const [scale] = useState(new Animated.Value(1));

  useEffect(() => {
    const runAnimation = () => {
      // 从左下角开始，向右上方弧形划过
      position.setValue({ x: -150, y: SCREEN_HEIGHT * 0.8 });
      opacity.setValue(1);
      scale.setValue(1);

      Animated.parallel([
        // 从左下向右上的弧形轨迹
        Animated.sequence([
          Animated.timing(position.x, {
            toValue: SCREEN_WIDTH * 0.3,
            duration: 800,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(position.x, {
            toValue: SCREEN_WIDTH + 150,
            duration: 1200,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(position.y, {
            toValue: SCREEN_HEIGHT * 0.2,
            duration: 800,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(position.y, {
            toValue: -100,
            duration: 1200,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        // 渐变消失
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 1500,
            useNativeDriver: true,
          }),
        ]),
        // 缩放渐变
        Animated.sequence([
          Animated.timing(scale, {
            toValue: 1.2,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(scale, {
            toValue: 0.5,
            duration: 1200,
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => {
        setTimeout(runAnimation, Math.random() * 5000 + 3000);
      });
    };

    const timeout = setTimeout(runAnimation, 2000);
    return () => clearTimeout(timeout);
  }, [position, opacity, scale]);

  return (
    <Animated.View
      style={[
        styles.shootingStarContainer,
        {
          transform: [
            { translateX: position.x },
            { translateY: position.y },
            { scale },
          ],
          opacity,
        },
      ]}
    >
      {/* 流星主体 - 带渐变的尾巴 */}
      <LinearGradient
        colors={[
          'rgba(255, 255, 255, 0)',
          'rgba(255, 200, 100, 0.3)',
          'rgba(255, 150, 50, 0.6)',
          'rgba(255, 255, 255, 1)',
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.shootingStarGradient}
      />
    </Animated.View>
  );
};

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

  const quickActions = [
    { icon: 'zap', label: '记灵感', color: '#8B5CF6', bgColor: 'rgba(139, 92, 246, 0.15)', route: '/ideas' },
    { icon: 'edit-3', label: '写笔记', color: '#3B82F6', bgColor: 'rgba(59, 130, 246, 0.15)', route: '/notes' },
    { icon: 'check-square', label: '加待办', color: '#10B981', bgColor: 'rgba(16, 185, 129, 0.15)', route: '/todos' },
    { icon: 'search', label: '搜索', color: '#F59E0B', bgColor: 'rgba(245, 158, 11, 0.15)', route: '/search' },
  ];

  const spaceCards = [
    { icon: 'star', label: '灵感碎片', count: statsData.ideasCount, color: '#8B5CF6', highlight: true, route: '/ideas' },
    { icon: 'book-open', label: '笔记', count: statsData.notesCount, color: '#3B82F6', route: '/notes' },
    { icon: 'check-circle', label: '待办', count: `${statsData.completedTodosCount}/${statsData.todosCount}`, color: '#10B981', route: '/todos' },
    { icon: 'calendar', label: '星浮日历', color: '#F59E0B', route: '/calendar' },
  ];

  return (
    <View style={styles.container}>
      {/* 背景 */}
      <LinearGradient
        colors={isDark 
          ? ['#0D1026', '#1E1B4B', '#0D1026'] 
          : ['#FFFBF5', '#FFF9F0', '#FFFBF5']}
        style={StyleSheet.absoluteFill}
      />

      {/* 星星层（夜间） */}
      {isDark && stars.map(star => (
        <Star key={star.id} {...star} />
      ))}

      {/* 流星（夜间） */}
      {isDark && <ShootingStar />}

      {/* 太阳图标（日间） */}
      {!isDark && (
        <View style={styles.sunContainer}>
          <Text style={styles.sunEmoji}>☀️</Text>
        </View>
      )}

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 头部 */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={[styles.greeting, { color: colors.foreground }]}>
              {greeting.icon} {greeting.text}
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {dayjs().format('YYYY年MM月DD日')}
            </Text>
          </View>
          
          {/* 打卡徽章 */}
          {streak >= 3 && (
            <View style={[styles.badge, { backgroundColor: colors.surface }]}>
              <Text style={styles.badgeEmoji}>{badge.emoji}</Text>
              <Text style={[styles.badgeText, { color: colors.foreground }]}>
                {streak}天
              </Text>
            </View>
          )}
        </View>

        {/* 每日一言 */}
        <View style={[styles.quoteCard, { backgroundColor: colors.surface }]}>
          <Text style={styles.quoteEmoji}>{dailyQuote.emoji}</Text>
          <Text style={[styles.quoteText, { color: colors.foreground }]}>
            {dailyQuote.content}
          </Text>
        </View>

        {/* 快捷操作 */}
        <View style={styles.quickActions}>
          {quickActions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.quickAction, { backgroundColor: action.bgColor }]}
              activeOpacity={0.7}
              onPress={() => router.push(action.route)}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: action.color }]}>
                <Feather name={action.icon as any} size={20} color="#FFF" />
              </View>
              <Text style={[styles.quickActionLabel, { color: colors.foreground }]}>
                {action.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 灵感空间 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            灵感空间
          </Text>
          
          {/* 全宽灵感卡片 */}
          <TouchableOpacity 
            style={[styles.inspirationCard, { 
              backgroundColor: colors.surface,
              borderColor: '#8B5CF6',
              borderWidth: 2,
            }]}
            activeOpacity={0.8}
            onPress={() => router.push('/ideas')}
          >
            <View style={styles.inspirationCardContent}>
              <View style={styles.inspirationCardLeft}>
                <Text style={styles.inspirationEmoji}>✨</Text>
              </View>
              <View style={styles.inspirationCardRight}>
                <Text style={[styles.inspirationTitle, { color: colors.foreground }]}>
                  灵感碎片
                </Text>
                <Text style={[styles.inspirationDesc, { color: colors.muted }]}>
                  捕捉一闪而过的想法
                </Text>
              </View>
              <Text style={styles.inspirationArrow}>→</Text>
            </View>
          </TouchableOpacity>

          {/* 次要卡片网格 */}
          <View style={styles.cardGrid}>
            {spaceCards.slice(1).map((card, index) => (
              <TouchableOpacity
                key={index}
                style={[styles.smallCard, { backgroundColor: colors.surface }]}
                activeOpacity={0.8}
                onPress={() => router.push(card.route)}
              >
                <View style={[styles.smallCardIcon, { backgroundColor: card.color + '20' }]}>
                  <Feather name={card.icon as any} size={18} color={card.color} />
                </View>
                <Text style={[styles.smallCardLabel, { color: colors.foreground }]}>
                  {card.label}
                </Text>
                {card.count !== undefined && (
                  <Text style={[styles.smallCardCount, { color: colors.muted }]}>
                    {card.count}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 底部工具栏 */}
        <View style={styles.bottomToolbar}>
          <TouchableOpacity style={styles.toolItem} onPress={() => router.push('/inventory')}>
            <Feather name="grid" size={22} color={colors.muted} />
            <Text style={[styles.toolLabel, { color: colors.muted }]}>背包</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.toolItem} onPress={() => router.push('/trash')}>
            <Feather name="trash-2" size={22} color={colors.muted} />
            <Text style={[styles.toolLabel, { color: colors.muted }]}>回收站</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.toolItem} onPress={() => router.push('/lock')}>
            <Feather name="lock" size={22} color={colors.muted} />
            <Text style={[styles.toolLabel, { color: colors.muted }]}>隐私锁</Text>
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
  shootingStarContainer: {
    position: 'absolute',
    width: 150,
    height: 4,
    overflow: 'hidden',
    borderRadius: 2,
  },
  shootingStarGradient: {
    width: 150,
    height: 4,
    borderRadius: 2,
  },
  shootingStar: {
    position: 'absolute',
    width: 100,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    transform: [{ rotate: '-35deg' }],
  },
  sunContainer: {
    position: 'absolute',
    top: 100,
    right: 20,
    opacity: 0.3,
  },
  sunEmoji: {
    fontSize: 80,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  badgeEmoji: {
    fontSize: 18,
    marginRight: 4,
  },
  badgeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  quoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginVertical: 16,
    padding: 16,
    borderRadius: 16,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  quoteEmoji: {
    fontSize: 24,
    marginRight: 12,
  },
  quoteText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  quickAction: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 16,
    flex: 1,
    marginHorizontal: 4,
  },
  quickActionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickActionLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  inspirationCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 12,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  inspirationCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inspirationCardLeft: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  inspirationEmoji: {
    fontSize: 24,
  },
  inspirationCardRight: {
    flex: 1,
  },
  inspirationTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  inspirationDesc: {
    fontSize: 14,
  },
  inspirationArrow: {
    fontSize: 20,
    color: '#8B5CF6',
  },
  cardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  smallCard: {
    width: '47%',
    marginHorizontal: '1.5%',
    marginBottom: 12,
    padding: 16,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  smallCardIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  smallCardLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  smallCardCount: {
    fontSize: 12,
  },
  bottomToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  toolItem: {
    alignItems: 'center',
  },
  toolLabel: {
    fontSize: 12,
    marginTop: 4,
  },
});
