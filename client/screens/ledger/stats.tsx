import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import dayjs from 'dayjs';
import { LineChart } from 'react-native-gifted-charts';
import { ledger, ledgerCustomCategories, LedgerRecord, LedgerCustomCategory } from '@/utils/storage';
import {
  CreamCard,
  IconButton,
  ProgressBar,
  BottomNav,
} from '@/components/cream';
import {
  SectionTitle,
  EmptyState,
  CategoryChip,
  TEXT_MAIN,
  TEXT_MUTED,
  EXPENSE_COLOR,
  INCOME_COLOR,
  PRIMARY_DEEP,
  PRIMARY_SOFT,
  BORDER,
} from '@/components/ledger-ui';
import {
  monthRange,
  recordsInRange,
  dailyExpenseTrend,
  categoryBreakdown,
  sumPeriod,
  formatMoney,
  PeriodSummary,
} from '@/utils/ledgerStats';
import { LIGHT_THEME, CONTENT_MAX_WIDTH } from '@/utils/theme';

/** 近 12 个月支出趋势柱 */
const MonthTrendBars: React.FC<{ data: Array<{ label: string; value: number }> }> = ({ data }) => {
  const max = Math.max(...data.map(d => d.value), 1);
  const maxIndex = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);
  const chartHeight = 120;
  return (
    <View style={styles.barsRow}>
      {data.map((d, i) => {
        const h = Math.max(Math.round((d.value / max) * chartHeight), d.value > 0 ? 4 : 2);
        const isMax = i === maxIndex && d.value > 0;
        return (
          <View key={`${d.label}-${i}`} style={styles.barCol}>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  {
                    height: h,
                    backgroundColor: isMax ? LIGHT_THEME.warning : PRIMARY_SOFT,
                  },
                ]}
              />
            </View>
            <Text style={[styles.barLabel, isMax && { color: PRIMARY_DEEP, fontWeight: '700' }]}>
              {d.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

export default function LedgerStatsScreen() {
  const insets = useSafeAreaInsets();
  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [customCategories, setCustomCategories] = useState<LedgerCustomCategory[]>([]);
  const [chartWidth, setChartWidth] = useState(0);
  const [monthKey, setMonthKey] = useState(dayjs().format('YYYY-MM'));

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

  const range = monthRange(monthKey);
  const inRange = recordsInRange(records, range.start, range.end);
  const summary: PeriodSummary = sumPeriod(inRange);
  const trend = dailyExpenseTrend(records, range.start, range.end);
  const breakdown = categoryBreakdown(inRange, 'expense');
  const isCurrentMonth = monthKey === dayjs().format('YYYY-MM');

  // x 轴标签稀疏化：每 7 天显示一个（1/8/15/22/29），并保证最后一天有标签且不重叠
  const labelIdx = new Set<number>();
  for (let i = 0; i < trend.length; i += 7) labelIdx.add(i);
  const lastDayIdx = trend.length - 1;
  const maxLabeled = labelIdx.size > 0 ? Math.max(...Array.from(labelIdx)) : 0;
  if (lastDayIdx - maxLabeled >= 3) labelIdx.add(lastDayIdx);

  const lineData = trend.map(d => ({ value: d.value, label: '' }));

  // 折线图 x 轴刻度：自己绘制（库内置标签容器宽度只有 spacing，会被 ellipsis 截断）
  const plotWidth = Math.max(chartWidth - Y_AXIS_WIDTH - 8, 80);
  const plotSpacing = trend.length > 1 ? (plotWidth - 8) / (trend.length - 1) : 0;
  const xTicks = Array.from(labelIdx)
    .sort((a, b) => a - b)
    .filter(i => i >= 0 && i < trend.length)
    .map(i => ({
      i,
      text: String(Number((trend[i]?.label || '').split('-')[1]) || i + 1),
      // 刻度容器比绘图区左右各多出半个标签宽，因此这里的坐标从 8 起算即可精确居中对齐数据点
      left: Math.max(0, Math.min(plotWidth, 8 + plotSpacing * i)),
    }));

  // 近 12 个月支出趋势
  const monthTrend = useMemo(() => {
    const arr: Array<{ label: string; value: number }> = [];
    for (let i = 11; i >= 0; i--) {
      const m = dayjs().subtract(i, 'month');
      const r = monthRange(m.format('YYYY-MM'));
      const list = recordsInRange(records, r.start, r.end);
      const expense = list.filter(x => x.type === 'expense').reduce((s, x) => s + x.amount, 0);
      arr.push({ label: `${m.month() + 1}`, value: Math.round(expense * 100) / 100 });
    }
    return arr;
  }, [records]);

  const shiftMonth = (delta: number) => {
    const next = dayjs(`${monthKey}-01`).add(delta, 'month');
    if (next.isAfter(dayjs(), 'month')) return;
    setMonthKey(next.format('YYYY-MM'));
  };

  const canGoNext = !isCurrentMonth;

  return (
    <View style={styles.page}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 110 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentMax}>
          {/* 标题 */}
          <Text style={styles.pageTitle}>统计</Text>

          {/* 月份切换 */}
          <View style={styles.monthRow}>
            <IconButton icon="chevron-left" onPress={() => shiftMonth(-1)} />
            <View style={styles.monthCenter}>
              <Text style={styles.monthText}>{dayjs(`${monthKey}-01`).format('YYYY年M月')}</Text>
              {isCurrentMonth ? <Text style={styles.monthTag}>本月</Text> : null}
            </View>
            <IconButton
              icon="chevron-right"
              onPress={canGoNext ? () => shiftMonth(1) : undefined}
              color={canGoNext ? undefined : '#d8cbb8'}
            />
          </View>

          {/* 本月支出 / 收入 / 结余 */}
          <CreamCard style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryCell}>
                <Text style={styles.summaryLabel}>支出</Text>
                <Text style={[styles.summaryValue, { color: EXPENSE_COLOR }]} numberOfLines={1}>
                  ¥{formatMoney(summary.expense)}
                </Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryCell}>
                <Text style={styles.summaryLabel}>收入</Text>
                <Text style={[styles.summaryValue, { color: INCOME_COLOR }]} numberOfLines={1}>
                  ¥{formatMoney(summary.income)}
                </Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryCell}>
                <Text style={styles.summaryLabel}>结余</Text>
                <Text style={styles.summaryValue} numberOfLines={1}>
                  {summary.balance < 0 ? '-¥' : '¥'}
                  {formatMoney(Math.abs(summary.balance))}
                </Text>
              </View>
            </View>
          </CreamCard>

          {/* 分类占比 */}
          <SectionTitle
            right={<Text style={styles.sectionHint}>{inRange.length} 笔</Text>}
          >
            分类占比
          </SectionTitle>
          {breakdown.length === 0 ? (
            <CreamCard>
              <EmptyState icon="pie-chart" text="本月还没有支出" hint="记几笔账后就能看到分类占比啦" />
            </CreamCard>
          ) : (
            <CreamCard style={{ paddingVertical: 8 }}>
              {breakdown.map((c, idx) => (
                <View
                  key={c.categoryId}
                  style={[styles.rankRow, idx > 0 && styles.rankRowBorder]}
                >
                  <CategoryChip icon={c.icon} color={c.color} emoji={c.emoji} size={36} />
                  <View style={styles.rankInfo}>
                    <View style={styles.rankTop}>
                      <Text style={styles.rankName} numberOfLines={1}>
                        {c.name}
                      </Text>
                      <Text style={styles.rankValue}>¥{formatMoney(c.value)}</Text>
                    </View>
                    <ProgressBar percent={Math.min(Math.max(c.percent, 0), 100)} color={c.color} height={6} />
                  </View>
                  <Text style={styles.rankPercent}>{c.percent}%</Text>
                </View>
              ))}
            </CreamCard>
          )}

          {/* 本月每日支出趋势 */}
          <SectionTitle>本月每日支出</SectionTitle>
          <CreamCard style={{ paddingHorizontal: 12, paddingVertical: 16 }}>
            <View
              style={styles.chartWrap}
              onLayout={e => {
                const w = Math.floor(e.nativeEvent.layout.width);
                if (w > 0 && w !== chartWidth) setChartWidth(w);
              }}
            >
              {chartWidth > 0 ? (
                <View style={styles.chartBox}>
                  <LineChart
                    data={lineData}
                    // 图表总宽 = 绘图区 width + y 轴标签宽（40），这里预留 8px 防止末位标签被裁
                    width={plotWidth}
                    height={170}
                    thickness={2.5}
                    color="#e8a05c"
                    dataPointsColor="#e8a05c"
                    hideDataPoints={false}
                    noOfSections={4}
                    yAxisColor={BORDER}
                    xAxisColor={BORDER}
                    yAxisTextStyle={{ color: '#b09c88', fontSize: 10 }}
                    yAxisLabelWidth={Y_AXIS_WIDTH}
                    initialSpacing={8}
                    endSpacing={8}
                    adjustToWidth
                    disableScroll
                    isAnimated
                    rulesType="solid"
                    rulesColor="#f6edde"
                  />
                  {/* 自绘 x 轴刻度：库内置标签容器只有 spacing 宽，会被 ellipsis 截断 */}
                  <View
                    pointerEvents="none"
                    style={[
                      styles.tickRow,
                      {
                        left: Y_AXIS_WIDTH + 2 - X_TICK_WIDTH / 2,
                        width: plotWidth + X_TICK_WIDTH,
                      },
                    ]}
                  >
                    {xTicks.map(t => (
                      <Text key={t.i} style={[styles.tickText, { left: t.left }]}>
                        {t.text}
                      </Text>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          </CreamCard>

          {/* 近 12 个月支出趋势 */}
          <SectionTitle
            right={<Text style={styles.sectionHint}>最高柱已高亮</Text>}
          >
            近 12 个月支出趋势
          </SectionTitle>
          <CreamCard style={{ paddingTop: 20 }}>
            <MonthTrendBars data={monthTrend} />
          </CreamCard>
        </View>
      </ScrollView>

      <BottomNav active="stats" />
    </View>
  );
}

const Y_AXIS_WIDTH = 40;
const X_TICK_WIDTH = 28;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: LIGHT_THEME.background },
  contentMax: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  pageTitle: { fontSize: 24, fontWeight: '800', color: TEXT_MAIN, marginBottom: 16 },

  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  monthCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  monthText: { fontSize: 17, fontWeight: '800', color: TEXT_MAIN },
  monthTag: {
    fontSize: 11,
    fontWeight: '700',
    color: PRIMARY_DEEP,
    backgroundColor: LIGHT_THEME.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },

  summaryCard: { paddingVertical: 18, paddingHorizontal: 12 },
  summaryRow: { flexDirection: 'row', alignItems: 'center' },
  summaryCell: { flex: 1, alignItems: 'center' },
  summaryDivider: { width: 1, height: 30, backgroundColor: BORDER },
  summaryLabel: { fontSize: 12, color: TEXT_MUTED, marginBottom: 6 },
  summaryValue: {
    fontSize: 17,
    fontWeight: '800',
    color: TEXT_MAIN,
    fontVariant: ['tabular-nums'],
  },

  sectionHint: { fontSize: 12, color: TEXT_MUTED },

  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  rankRowBorder: { borderTopWidth: 1, borderTopColor: BORDER },
  rankInfo: { flex: 1 },
  rankTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  rankName: { fontSize: 14, fontWeight: '600', color: TEXT_MAIN, flex: 1 },
  rankValue: { fontSize: 13, fontWeight: '700', color: TEXT_MAIN, marginLeft: 8 },
  rankPercent: { fontSize: 12, fontWeight: '700', color: PRIMARY_DEEP, width: 46, textAlign: 'right' },

  chartWrap: { width: '100%', maxWidth: '100%', overflow: 'hidden' },
  chartBox: { position: 'relative' },
  // 与库内置 x 轴标签行重合（bottom = 54 - 1*18）
  tickRow: { position: 'absolute', bottom: 36, height: 18 },
  tickText: {
    position: 'absolute',
    top: 0,
    width: X_TICK_WIDTH,
    textAlign: 'center',
    fontSize: 10,
    lineHeight: 14,
    color: TEXT_MUTED,
  },

  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 150,
  },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  barTrack: { height: 120, justifyContent: 'flex-end' },
  barFill: { width: 14, borderTopLeftRadius: 7, borderTopRightRadius: 7 },
  barLabel: { fontSize: 10, color: TEXT_MUTED, marginTop: 8 },
});
