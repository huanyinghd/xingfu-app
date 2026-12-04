import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import dayjs from 'dayjs';
import { PieChart, LineChart } from 'react-native-gifted-charts';
import { ledger, ledgerCustomCategories, LedgerRecord, LedgerCustomCategory } from '@/utils/storage';
import {
  LedgerPage,
  Card,
  SectionTitle,
  EmptyState,
  CategoryChip,
  TEXT_MAIN,
  TEXT_MUTED,
} from '@/components/ledger-ui';
import {
  lastNDaysRange,
  monthRange,
  recordsInRange,
  dailyExpenseTrend,
  categoryBreakdown,
  formatMoney,
  CategorySlice,
} from '@/utils/ledgerStats';

type RangeTab = 'week' | 'month';

const RangeTabItem: React.FC<{
  label: string;
  active: boolean;
  onPress: () => void;
}> = ({ label, active, onPress }) => (
  <TouchableOpacity
    style={[styles.tabItem, active && styles.tabItemActive]}
    onPress={onPress}
    activeOpacity={0.8}
  >
    <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
  </TouchableOpacity>
);

export default function LedgerStatsScreen() {
  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [customCategories, setCustomCategories] = useState<LedgerCustomCategory[]>([]);
  const [tab, setTab] = useState<RangeTab>('week');

  const load = useCallback(async () => {
    const [all, custom] = await Promise.all([ledger.getAll(), ledgerCustomCategories.getAll()]);
    setRecords(all);
    setCustomCategories(custom);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const range = tab === 'week'
    ? lastNDaysRange(7)
    : monthRange(dayjs().format('YYYY-MM'));
  const rangeLabel = tab === 'week'
    ? `本周（近7天）`
    : `${dayjs().format('M月')}支出`;

  const inRange = recordsInRange(records, range.start, range.end);
  const trend = dailyExpenseTrend(records, range.start, range.end);
  const breakdown = categoryBreakdown(inRange, 'expense');
  const totalExpense = breakdown.reduce((s, c) => s + c.value, 0);

  // 折线图：月模式稀疏 label
  const lineData = trend.map((d, i) => ({
    value: d.value,
    label:
      tab === 'week' || i % 5 === 0 || i === trend.length - 1
        ? d.label
        : '',
  }));

  // 饼图数据（TOP8 其余合并为一个"其他"）
  const pieData = [
    ...breakdown.slice(0, 8).map((c) => ({ value: c.value, color: c.color, text: c.name })),
    ...(breakdown.length > 8
      ? [{
          value: breakdown.slice(8).reduce((s, c) => s + c.value, 0),
          color: '#C9BBA6',
          text: '其他',
        }]
      : []),
  ];

  return (
    <LedgerPage>
      {/* 周/月切换 */}
      <View style={styles.tabBar}>
        <RangeTabItem label="本周（近7天）" active={tab === 'week'} onPress={() => setTab('week')} />
        <RangeTabItem label="本月" active={tab === 'month'} onPress={() => setTab('month')} />
      </View>

      {/* 汇总 */}
      <Card style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>{rangeLabel}总额</Text>
        <Text style={styles.summaryAmount}>¥{formatMoney(totalExpense)}</Text>
        <Text style={styles.summaryCount}>
          {tab === 'week' ? `共 ${inRange.filter(r => r.type === 'expense').length} 笔支出` : `本月支出 ${inRange.filter(r => r.type === 'expense').length} 笔`}
        </Text>
      </Card>

      {/* 饼图 */}
      {breakdown.length === 0 ? (
        <Card>
          <EmptyState icon="pie-chart" text="暂无数据" hint="记几笔账后就能看到分类占比啦" />
        </Card>
      ) : (
        <>
          <SectionTitle>分类占比</SectionTitle>
          <Card style={styles.chartCard}>
            <PieChart
              data={pieData}
              donut
              radius={92}
              innerRadius={58}
              strokeColor="#FFFFFF"
              strokeWidth={2}
              centerLabelComponent={() => (
                <View style={styles.centerLabel}>
                  <Text style={styles.centerLabelSmall}>支出</Text>
                  <Text style={styles.centerLabelAmount} numberOfLines={1}>
                    ¥{formatMoney(totalExpense)}
                  </Text>
                </View>
              )}
            />
            {/* 排行 */}
            <View style={styles.rankList}>
              {breakdown.slice(0, 5).map((c, idx) => (
                <View key={c.categoryId} style={styles.rankRow}>
                  <CategoryChip icon={c.icon} color={c.color} size={32} />
                  <View style={styles.rankInfo}>
                    <View style={styles.rankTop}>
                      <Text style={styles.rankName}>{c.name}</Text>
                      <Text style={styles.rankValue}>¥{formatMoney(c.value)}</Text>
                    </View>
                    <View style={styles.rankBarTrack}>
                      <View
                        style={[
                          styles.rankBarFill,
                          {
                            width: `${Math.min(Math.max(c.percent, 0), 100)}%`,
                            backgroundColor: c.color,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.rankPercent}>{c.percent}%</Text>
                  </View>
                </View>
              ))}
            </View>
          </Card>

          {/* 每日趋势 */}
          <SectionTitle>每日趋势</SectionTitle>
          <Card>
            <LineChart
              data={lineData}
              height={190}
              thickness={2.5}
              color="#D9824B"
              dataPointsColor="#D9824B"
              hideDataPoints={false}
              noOfSections={4}
              yAxisColor="#EFE7DA"
              xAxisColor="#EFE7DA"
              yAxisTextStyle={{ color: '#B8AB9C', fontSize: 10 }}
              xAxisLabelTextStyle={{ color: '#A89B8C', fontSize: 9 }}
              yAxisLabelWidth={40}
              adjustToWidth
              disableScroll
              isAnimated
              rulesType="solid"
              rulesColor="#F3EDE3"
            />
          </Card>
        </>
      )}
    </LedgerPage>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 4,
    marginBottom: 16,
    shadowColor: '#6B4A2E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
  },
  tabItemActive: { backgroundColor: '#D4A574' },
  tabText: { fontSize: 14, color: TEXT_MUTED, fontWeight: '600' },
  tabTextActive: { color: '#FFFFFF', fontWeight: '700' },
  summaryCard: { alignItems: 'center', marginBottom: 10 },
  summaryLabel: { fontSize: 13, color: TEXT_MUTED },
  summaryAmount: {
    fontSize: 34,
    fontWeight: '800',
    color: '#C96F4E',
    marginTop: 4,
  },
  summaryCount: { fontSize: 12, color: '#B8AB9C', marginTop: 6 },
  chartCard: { alignItems: 'center', paddingTop: 24 },
  centerLabel: { alignItems: 'center' },
  centerLabelSmall: { fontSize: 12, color: TEXT_MUTED },
  centerLabelAmount: { fontSize: 16, fontWeight: '800', color: TEXT_MAIN, maxWidth: 120 },
  rankList: { alignSelf: 'stretch', marginTop: 20 },
  rankRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
  rankInfo: { flex: 1 },
  rankTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  rankName: { fontSize: 14, fontWeight: '600', color: TEXT_MAIN },
  rankValue: { fontSize: 13, fontWeight: '700', color: TEXT_MAIN },
  rankBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F3EDE3',
    overflow: 'hidden',
  },
  rankBarFill: { height: 6, borderRadius: 3 },
  rankPercent: {
    position: 'absolute',
    right: 0,
    bottom: -14,
    fontSize: 11,
    color: TEXT_MUTED,
  },
});