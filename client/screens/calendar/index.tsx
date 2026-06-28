import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTheme } from '@/hooks/useXingfu';
import { activity } from '@/utils/storage';
import { getDailyQuote } from '@/utils/rewards';
import dayjs from 'dayjs';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DAY_SIZE = (SCREEN_WIDTH - 40) / 7;

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

interface DayData {
  date: string;
  ideaCount: number;
  noteCount: number;
  todoCount: number;
}

export default function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const router = useRouter();

  const [currentMonth, setCurrentMonth] = useState(dayjs());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dayData, setDayData] = useState<Map<string, DayData>>(new Map());
  const [selectedDayActivities, setSelectedDayActivities] = useState<DayData | null>(null);
  const dailyQuote = getDailyQuote();

  const loadMonthData = useCallback(async () => {
    const year = currentMonth.year();
    const month = currentMonth.month();
    const data = await activity.getMonthActivity(year, month);
    
    const newDayData = new Map<string, DayData>();
    const daysInMonth = currentMonth.daysInMonth();
    
    for (let day = 1; day <= daysInMonth; day++) {
      const date = dayjs().year(year).month(month).date(day).format('YYYY-MM-DD');
      const activities = data.get(date);
      newDayData.set(date, {
        date,
        ideaCount: activities?.ideaCount || 0,
        noteCount: activities?.noteCount || 0,
        todoCount: activities?.todoCount || 0,
      });
    }
    
    setDayData(newDayData);
  }, [currentMonth]);

  useFocusEffect(
    useCallback(() => {
      loadMonthData();
    }, [loadMonthData])
  );

  const handleDayPress = (date: string) => {
    setSelectedDate(date);
    setSelectedDayActivities(dayData.get(date) || null);
  };

  const goToPrevMonth = () => {
    setCurrentMonth(currentMonth.subtract(1, 'month'));
    setSelectedDate(null);
    setSelectedDayActivities(null);
  };

  const goToNextMonth = () => {
    setCurrentMonth(currentMonth.add(1, 'month'));
    setSelectedDate(null);
    setSelectedDayActivities(null);
  };

  const goToToday = () => {
    setCurrentMonth(dayjs());
    setSelectedDate(dayjs().format('YYYY-MM-DD'));
    setSelectedDayActivities(dayData.get(dayjs().format('YYYY-MM-DD')) || null);
  };

  const renderCalendarDays = () => {
    const firstDayOfMonth = currentMonth.startOf('month');
    const startDay = firstDayOfMonth.day();
    const daysInMonth = currentMonth.daysInMonth();
    const today = dayjs().format('YYYY-MM-DD');

    const days: (number | null)[] = [];
    
    // 填充空白
    for (let i = 0; i < startDay; i++) {
      days.push(null);
    }
    
    // 填充日期
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(day);
    }

    return days.map((day, index) => {
      if (day === null) {
        return <View key={`empty-${index}`} style={styles.dayCell} />;
      }

      const date = currentMonth.date(day).format('YYYY-MM-DD');
      const isToday = date === today;
      const isSelected = date === selectedDate;
      const dayInfo = dayData.get(date);
      
      const hasAnyActivity = dayInfo && (dayInfo.ideaCount > 0 || dayInfo.noteCount > 0 || dayInfo.todoCount > 0);
      const totalCount = (dayInfo?.ideaCount || 0) + (dayInfo?.noteCount || 0) + (dayInfo?.todoCount || 0);

      return (
        <TouchableOpacity
          key={day}
          style={[
            styles.dayCell,
            isToday && styles.dayCellToday,
            isSelected && !isToday && { backgroundColor: colors.surfaceElevated },
          ]}
          onPress={() => handleDayPress(date)}
        >
          <Text
            style={[
              styles.dayText,
              { color: isToday ? '#FFF' : colors.foreground },
              isSelected && !isToday && { fontWeight: 'bold' },
            ]}
          >
            {day}
          </Text>
          
          {/* 数字显示 */}
          {hasAnyActivity && (
            <View style={styles.countsContainer}>
              {dayInfo.noteCount > 0 && (
                <Text style={[styles.countText, { color: '#8FB996' }]}>
                  {dayInfo.noteCount}
                </Text>
              )}
              {dayInfo.ideaCount > 0 && (
                <Text style={[styles.countText, { color: '#D4A574' }]}>
                  {dayInfo.ideaCount}
                </Text>
              )}
              {dayInfo.todoCount > 0 && (
                <Text style={[styles.countText, { color: '#B8C5D6' }]}>
                  {dayInfo.todoCount}
                </Text>
              )}
            </View>
          )}
        </TouchableOpacity>
      );
    });
  };

  const monthStats = {
    ideas: Array.from(dayData.values()).reduce((sum, d) => sum + d.ideaCount, 0),
    notes: Array.from(dayData.values()).reduce((sum, d) => sum + d.noteCount, 0),
    todos: Array.from(dayData.values()).reduce((sum, d) => sum + d.todoCount, 0),
  };

  return (
    <View style={styles.container}>
      {/* 背景 */}
      <LinearGradient
        colors={isDark 
          ? ['#0D1026', '#1E1B4B', '#0D1026'] 
          : ['#FFFBF5', '#FFF9F0', '#FFFBF5']}
        style={StyleSheet.absoluteFill}
      />

      {/* 头部 */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>日历</Text>
        <TouchableOpacity onPress={goToToday} style={styles.todayButton}>
          <Text style={[styles.todayText, { color: '#D4A574' }]}>今天</Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* 每日一言 */}
        <View style={[styles.quoteCard, { backgroundColor: colors.surface }]}>
          <Text style={styles.quoteEmoji}>{dailyQuote.emoji}</Text>
          <Text style={[styles.quoteText, { color: colors.foreground }]}>
            {dailyQuote.content}
          </Text>
        </View>

        {/* 月份导航 */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={goToPrevMonth} style={styles.navButton}>
            <Feather name="chevron-left" size={24} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.monthTitle, { color: colors.foreground }]}>
            {currentMonth.format('YYYY年MM月')}
          </Text>
          <TouchableOpacity onPress={goToNextMonth} style={styles.navButton}>
            <Feather name="chevron-right" size={24} color={colors.foreground} />
          </TouchableOpacity>
        </View>

        {/* 星期标题 */}
        <View style={styles.weekdaysRow}>
          {WEEKDAYS.map((day, index) => (
            <View key={index} style={styles.weekdayCell}>
              <Text style={[styles.weekdayText, { color: colors.muted }]}>{day}</Text>
            </View>
          ))}
        </View>

        {/* 日期网格 */}
        <View style={styles.calendar}>
          {renderCalendarDays()}
        </View>

        {/* 图例 */}
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <Text style={[styles.legendText, { color: '#8FB996' }]}>笔记</Text>
          </View>
          <View style={styles.legendItem}>
            <Text style={[styles.legendText, { color: '#D4A574' }]}>灵感</Text>
          </View>
          <View style={styles.legendItem}>
            <Text style={[styles.legendText, { color: '#B8C5D6' }]}>待办</Text>
          </View>
        </View>

        {/* 月度统计 */}
        <View style={styles.statsSection}>
          <Text style={[styles.statsTitle, { color: colors.foreground }]}>
            本月记录
          </Text>
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
              <Text style={styles.statEmoji}>📝</Text>
              <Text style={[styles.statNumber, { color: '#8FB996' }]}>{monthStats.notes}</Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>篇笔记</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
              <Text style={styles.statEmoji}>✨</Text>
              <Text style={[styles.statNumber, { color: '#D4A574' }]}>{monthStats.ideas}</Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>条灵感</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
              <Text style={styles.statEmoji}>✅</Text>
              <Text style={[styles.statNumber, { color: '#B8C5D6' }]}>{monthStats.todos}</Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>个待办</Text>
            </View>
          </View>
        </View>

        {/* 选中日期详情 */}
        {selectedDayActivities && selectedDate && (
          <View style={[styles.dayDetail, { backgroundColor: colors.surface }]}>
            <Text style={[styles.dayDetailTitle, { color: colors.foreground }]}>
              {dayjs(selectedDate).format('MM月DD日')}
            </Text>
            <View style={styles.dayDetailContent}>
              {selectedDayActivities.noteCount > 0 && (
                <View style={styles.dayDetailItem}>
                  <View style={[styles.dayDetailIcon, { backgroundColor: '#8FB99620' }]}>
                    <Text>📝</Text>
                  </View>
                  <Text style={[styles.dayDetailText, { color: colors.foreground }]}>
                    记录了 {selectedDayActivities.noteCount} 篇笔记
                  </Text>
                </View>
              )}
              {selectedDayActivities.ideaCount > 0 && (
                <View style={styles.dayDetailItem}>
                  <View style={[styles.dayDetailIcon, { backgroundColor: '#D4A57420' }]}>
                    <Text>✨</Text>
                  </View>
                  <Text style={[styles.dayDetailText, { color: colors.foreground }]}>
                    捕捉了 {selectedDayActivities.ideaCount} 条灵感碎片
                  </Text>
                </View>
              )}
              {selectedDayActivities.todoCount > 0 && (
                <View style={styles.dayDetailItem}>
                  <View style={[styles.dayDetailIcon, { backgroundColor: '#B8C5D620' }]}>
                    <Text>✅</Text>
                  </View>
                  <Text style={[styles.dayDetailText, { color: colors.foreground }]}>
                    完成了 {selectedDayActivities.todoCount} 个待办事项
                  </Text>
                </View>
              )}
              {selectedDayActivities.noteCount === 0 && selectedDayActivities.ideaCount === 0 && selectedDayActivities.todoCount === 0 && (
                <Text style={[styles.dayDetailEmpty, { color: colors.muted }]}>
                  这一天还没有记录
                </Text>
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  todayButton: {
    padding: 8,
  },
  todayText: {
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  quoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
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
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  navButton: {
    padding: 8,
  },
  monthTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  weekdaysRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekdayCell: {
    width: DAY_SIZE,
    alignItems: 'center',
    paddingVertical: 8,
  },
  weekdayText: {
    fontSize: 12,
    fontWeight: '600',
  },
  calendar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: DAY_SIZE,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  dayCellToday: {
    backgroundColor: '#D4A574',  // 原木色
  },
  dayText: {
    fontSize: 14,
  },
  countsContainer: {
    flexDirection: 'row',
    gap: 2,
    marginTop: 2,
  },
  countText: {
    fontSize: 9,
    fontWeight: '600',
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
    gap: 24,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statsSection: {
    marginTop: 30,
  },
  statsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 16,
  },
  statEmoji: {
    fontSize: 24,
    marginBottom: 8,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 4,
  },
  dayDetail: {
    marginTop: 20,
    padding: 16,
    borderRadius: 16,
  },
  dayDetailTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  dayDetailContent: {
    gap: 12,
  },
  dayDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dayDetailIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDetailText: {
    fontSize: 14,
  },
  dayDetailEmpty: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 12,
  },
});
