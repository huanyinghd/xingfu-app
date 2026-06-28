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
  Image,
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

// 磨砂玻璃按钮组件
const FrostedButton: React.FC<{
  icon: string;
  label: string;
  color: string;
  onPress: () => void;
}> = ({ icon, label, color, onPress }) => (
  <TouchableOpacity
    style={styles.frostedButton}
    activeOpacity={0.7}
    onPress={onPress}
  >
    <View style={styles.frostedButtonContent}>
      <View style={[styles.frostedIconContainer, { backgroundColor: color + '30' }]}>
        <Feather name={icon as any} size={24} color={color} />
      </View>
      <Text style={styles.frostedButtonLabel}>{label}</Text>
    </View>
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

  // 快捷操作 - 原木奶油风配色
  const quickActions = [
    { icon: 'star', label: '我的灵感', color: '#D4A574', route: '/ideas' },  // 原木色
    { icon: 'edit-3', label: '笔记', color: '#8FB996', route: '/notes' },    // 自然绿
    { icon: 'check-square', label: '待办', color: '#B8C5D6', route: '/todos' }, // 浅蓝灰
  ];

  // 灵感空间卡片 - 原木奶油风配色
  const spaceCards = [
    { icon: 'book-open', label: '笔记', count: statsData.notesCount, color: '#8FB996', route: '/notes' },
    { icon: 'check-circle', label: '待办', count: `${statsData.completedTodosCount}/${statsData.todosCount}`, color: '#D4A574', route: '/todos' },
    { icon: 'calendar', label: '日历', color: '#E8B87A', route: '/calendar' },
  ];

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
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 头部 */}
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

        {/* 捕捉灵感 - 大卡片 */}
        <View style={styles.section}>
          <TouchableOpacity 
            style={[styles.inspirationCard, { 
              backgroundColor: colors.surface,
              borderColor: '#D4A574',  // 原木色边框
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
                  捕捉灵感
                </Text>
                <Text style={[styles.inspirationDesc, { color: colors.muted }]}>
                  记录一闪而过的想法 ({statsData.ideasCount})
                </Text>
              </View>
              <Text style={[styles.inspirationArrow, { color: '#D4A574' }]}>→</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* 磨砂玻璃快捷操作 - 原木奶油风 */}
        <View style={styles.frostedActions}>
          <FrostedButton 
            icon="star" 
            label="我的灵感" 
            color="#D4A574" 
            onPress={() => router.push('/ideas')} 
          />
          <FrostedButton 
            icon="edit-3" 
            label="笔记" 
            color="#8FB996" 
            onPress={() => router.push('/notes')} 
          />
          <FrostedButton 
            icon="check-square" 
            label="待办" 
            color="#B8C5D6" 
            onPress={() => router.push('/todos')} 
          />
        </View>

        {/* 我的灵感世界 - 新增模块 */}
        <View style={styles.section}>
          <TouchableOpacity 
            style={[styles.worldCard, { backgroundColor: colors.surface }]}
            activeOpacity={0.8}
            onPress={() => router.push('/world')}
          >
            <Image 
              source={require('@/assets/xiaofangzi.png')} 
              style={styles.worldImage}
              resizeMode="cover"
            />
            <View style={styles.worldOverlay}>
              <Text style={styles.worldTitle}>我的灵感世界</Text>
              <Text style={styles.worldSubtitle}>探索你创造的灵感天地</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* 次要卡片网格 */}
        <View style={styles.section}>
          <View style={styles.cardGrid}>
            {spaceCards.map((card, index) => (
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
            <Image source={require('@/assets/beibao.jpeg')} style={styles.toolIcon} />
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
    shadowColor: '#D4A574',  // 原木色阴影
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
    shadowColor: '#8B7355',  // 温暖棕色阴影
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
  section: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  inspirationCard: {
    borderRadius: 24,
    padding: 24,
    shadowColor: '#8B7355',  // 温暖棕色阴影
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
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(212, 165, 116, 0.2)',  // 原木色半透明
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
    fontWeight: 'bold',
    marginBottom: 4,
  },
  inspirationDesc: {
    fontSize: 14,
  },
  inspirationArrow: {
    fontSize: 24,
    color: '#D4A574',  // 原木色
  },
  frostedActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
    marginBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#8B7355',  // 温暖棕色阴影
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  frostedButton: {
    flex: 1,
    marginHorizontal: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 252, 245, 0.9)',  // 奶油色半透明
    overflow: 'hidden',
  },
  frostedButtonContent: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
  },
  frostedIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  frostedButtonLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5D4E37',  // 温暖深棕
  },
  worldCard: {
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  worldImage: {
    width: '100%',
    height: 160,
  },
  worldOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  worldTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFF',
  },
  worldSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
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
    shadowColor: '#8B7355',  // 温暖棕色阴影
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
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
  toolIcon: {
    width: 24,
    height: 24,
    borderRadius: 4,
  },
  toolLabel: {
    fontSize: 12,
    marginTop: 4,
  },
});
