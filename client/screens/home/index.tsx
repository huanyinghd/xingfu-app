import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ImageBackground,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import dayjs from 'dayjs';
import { useTheme, useGreeting } from '@/hooks/useXingfu';
import { useEyeCare } from '@/contexts/EyeCareContext';
import { getStreakData, getBadgeLevel } from '@/utils/streak';
import { getRandomReward } from '@/utils/rewards';
import { stats } from '@/utils/storage';

// 木纹背景（固定日间浅色）
const woodLight = require('@/assets/wood-light.jpeg');

// 主功能入口卡片（笔记 / 待办 / 日历）
const FeatureCard: React.FC<{
  icon: string;
  label: string;
  value: string;
  accent: string;
  onPress: () => void;
}> = ({ icon, label, value, accent, onPress }) => (
  <TouchableOpacity
    style={styles.featureCard}
    activeOpacity={0.75}
    onPress={onPress}
  >
    <View style={[styles.featureIcon, { backgroundColor: accent + '1A' }]}>
      <Feather name={icon as any} size={24} color={accent} />
    </View>
    <Text style={styles.featureValue}>{value}</Text>
    <Text style={styles.featureLabel}>{label}</Text>
  </TouchableOpacity>
);

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  const { colors } = useTheme();
  const { isEyeCare, toggle } = useEyeCare();
  const greeting = useGreeting();

  const [streak, setStreak] = useState(0);
  const [dailyQuote, setDailyQuote] = useState(getRandomReward());
  const [statsData, setStatsData] = useState({
    ideasCount: 0,
    notesCount: 0,
    todosCount: 0,
    completedTodosCount: 0,
  });
  const [inventoryCount, setInventoryCount] = useState(3);

  const loadData = useCallback(async () => {
    const streakData = await getStreakData();
    setStreak(streakData.currentStreak);
    const statsResult = await stats.get();
    setStatsData(statsResult);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const badge = getBadgeLevel(streak);
  const foreground = colors.foreground ?? '#4A3826';
  const muted = colors.muted ?? '#8B7866';

  return (
    <View style={styles.container}>
      {/* 木纹背景（固定日间浅色） */}
      <ImageBackground
        source={woodLight}
        style={StyleSheet.absoluteFill as any}
        imageStyle={styles.woodImage}
        resizeMode="cover"
      >
        {/* 轻柔奶油遮罩 */}
        <View style={{ flex: 1, backgroundColor: 'rgba(255,250,240,0.30)' }}>
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 96 }}
            showsVerticalScrollIndicator={false}
          >
            {/* 顶部：问候 + 日期 + 护眼按钮/打卡徽章 */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Text style={[styles.greeting, { color: foreground }]}>{greeting.text}</Text>
                <Text style={[styles.subtitle, { color: muted }]}>
                  {dayjs().format('YYYY年MM月DD日')}
                </Text>
              </View>
              <View style={styles.headerRight}>
                <TouchableOpacity
                  style={[
                    styles.eyeCareButton,
                    isEyeCare && styles.eyeCareButtonActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={toggle}
                >
                  <Feather
                    name={isEyeCare ? 'sun' : 'moon'}
                    size={20}
                    color={isEyeCare ? '#8A5A10' : '#A58A5E'}
                  />
                </TouchableOpacity>
                {streak >= 3 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeEmoji}>{badge.emoji}</Text>
                    <Text style={[styles.badgeText, { color: foreground }]}>{streak}天</Text>
                  </View>
                )}
              </View>
            </View>

            {/* 每日一言 */}
            <View style={styles.quoteCard}>
              <Text style={styles.quoteEmoji}>{dailyQuote.emoji}</Text>
              <Text style={[styles.quoteText, { color: foreground }]}>{dailyQuote.content}</Text>
            </View>

            {/* 上方：笔记 / 待办 / 日程 */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: foreground }]}>今日安排</Text>
              <View style={styles.featureRow}>
                <FeatureCard
                  icon="edit-3"
                  label="笔记"
                  value={String(statsData.notesCount)}
                  accent="#A9825B"
                  onPress={() => router.push('/notes')}
                />
                <FeatureCard
                  icon="check-square"
                  label="待办"
                  value={`${statsData.completedTodosCount}/${statsData.todosCount}`}
                  accent="#8FB996"
                  onPress={() => router.push('/todos')}
                />
                <FeatureCard
                  icon="calendar"
                  label="日程"
                  value={String(dayjs().date())}
                  accent="#B8A6D6"
                  onPress={() => router.push('/calendar')}
                />
              </View>
            </View>

            {/* 生活账本：记账入口 */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: foreground }]}>生活账本</Text>
              <TouchableOpacity
                style={styles.inspirationCard}
                activeOpacity={0.85}
                onPress={() => router.push('/ledger')}
              >
                <View style={[styles.inspirationIcon, { backgroundColor: '#F0B46226' }]}>
                  <Feather name="book-open" size={24} color="#D4A574" />
                </View>
                <View style={styles.inspirationText}>
                  <Text style={[styles.inspirationTitle, { color: foreground }]}>每日记账</Text>
                  <Text style={[styles.inspirationDesc, { color: muted }]}>
                    记下每一笔，看清收支与趋势
                  </Text>
                </View>
                <Feather name="arrow-right" size={22} color="#B98A45" />
              </TouchableOpacity>
            </View>

            {/* 我的灵感世界 + 右侧背包 */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: foreground }]}>灵感世界</Text>
              <View style={styles.worldRow}>
                <TouchableOpacity
                  style={styles.worldCard}
                  activeOpacity={0.8}
                  onPress={() => router.push('/world')}
                >
                  <View style={[styles.worldIconContainer, { backgroundColor: '#8FB9961A' }]}>
                    <Text style={styles.worldIcon}>🌿</Text>
                  </View>
                  <View style={styles.worldTextContainer}>
                    <Text style={[styles.worldTitle, { color: foreground }]}>我的灵感世界</Text>
                    <Text style={[styles.worldSubtitle, { color: muted }]}>探索你创造的灵感天地</Text>
                  </View>
                  <Feather name="chevron-right" size={20} color={muted} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sideBag}
                  activeOpacity={0.75}
                  onPress={() => router.push('/inventory')}
                >
                  <Text style={styles.sideBagIcon}>🎒</Text>
                  <Text style={[styles.sideBagCount, { color: foreground }]}>{inventoryCount}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 下方：捕捉灵感 */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: foreground }]}>捕捉灵感</Text>
              <TouchableOpacity
                style={styles.inspirationCard}
                activeOpacity={0.85}
                onPress={() => router.push('/ideas')}
              >
                <View style={[styles.inspirationIcon, { backgroundColor: '#D9A05B1F' }]}>
                  <Text style={styles.inspirationEmoji}>✨</Text>
                </View>
                <View style={styles.inspirationText}>
                  <Text style={[styles.inspirationTitle, { color: foreground }]}>捕捉灵感</Text>
                  <Text style={[styles.inspirationDesc, { color: muted }]}>
                    记录一闪而过的想法 ({statsData.ideasCount})
                  </Text>
                </View>
                <Feather name="arrow-right" size={22} color="#B98A45" />
              </TouchableOpacity>
            </View>

            {/* 底部工具栏：回收站 / 隐私锁 */}
            <View style={styles.bottomToolbar}>
              <TouchableOpacity style={styles.circleToolItem} onPress={() => router.push('/trash')}>
                <View style={styles.circleToolIcon}>
                  <Feather name="trash-2" size={22} color="#A89B8C" />
                </View>
                <Text style={[styles.circleToolLabel, { color: muted }]}>回收站</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.circleToolItem} onPress={() => router.push('/lock')}>
                <View style={styles.circleToolIcon}>
                  <Feather name="lock" size={22} color="#8FB996" />
                </View>
                <Text style={[styles.circleToolLabel, { color: muted }]}>隐私锁</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </ImageBackground>
    </View>
  );
}

const WOOD_SHADOW = '#6B4A2E';

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3E7D5' },
  scrollView: { flex: 1 },
  woodImage: { opacity: 0.9 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 10,
  },
  headerLeft: { flex: 1 },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eyeCareButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  eyeCareButtonActive: {
    backgroundColor: '#F5DFA8',
    borderWidth: 1,
    borderColor: '#E8C06A',
  },
  greeting: { fontSize: 26, fontWeight: '800', marginBottom: 4, letterSpacing: 0.5 },
  subtitle: { fontSize: 14 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  badgeEmoji: { fontSize: 18, marginRight: 6 },
  badgeText: { fontSize: 14, fontWeight: '700' },
  quoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 24,
    marginVertical: 10,
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
    elevation: 2,
  },
  quoteEmoji: { fontSize: 28, marginRight: 14 },
  quoteText: { flex: 1, fontSize: 15, lineHeight: 22 },
  section: { paddingHorizontal: 24, marginBottom: 22 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  featureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  featureCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
    elevation: 2,
  },
  featureIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  featureValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#4A3826',
    marginBottom: 2,
  },
  featureLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8B7866',
  },
  worldRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  worldCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
    elevation: 2,
  },
  worldIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  worldIcon: { fontSize: 26 },
  worldTextContainer: { flex: 1 },
  worldTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  worldSubtitle: { fontSize: 13 },
  sideBag: {
    width: 52,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    gap: 6,
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
    elevation: 2,
  },
  sideBagIcon: { fontSize: 20 },
  sideBagCount: { fontSize: 14, fontWeight: '700' },
  inspirationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 3,
  },
  inspirationIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  inspirationEmoji: { fontSize: 28 },
  inspirationText: { flex: 1 },
  inspirationTitle: { fontSize: 19, fontWeight: '700', marginBottom: 4 },
  inspirationDesc: { fontSize: 14 },
  bottomToolbar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 48,
    paddingVertical: 8,
    marginTop: 4,
  },
  circleToolItem: { alignItems: 'center' },
  circleToolIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  circleToolLabel: { fontSize: 12, fontWeight: '500' },
});