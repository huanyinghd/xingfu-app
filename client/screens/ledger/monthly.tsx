import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import dayjs from 'dayjs';
import Toast from 'react-native-toast-message';
import { LineChart } from 'react-native-gifted-charts';
import { ledger, ledgerBudget, LedgerRecord } from '@/utils/storage';
import { emojiForCategory } from '@/utils/ledgerCategories';
import {
  LedgerPage,
  Card,
  SectionTitle,
  EmptyState,
  CategoryChip,
  AmountText,
  CatBarChart,
  EXPENSE_COLOR,
  INCOME_COLOR,
  TEXT_MAIN,
  TEXT_MUTED,
  WOOD_SHADOW,
} from '@/components/ledger-ui';
import { calcMonthStats, formatMoney, MonthStats } from '@/utils/ledgerStats';

/** 环比箭头 */
const ChangeBadge: React.FC<{ value: number | null; type: 'income' | 'expense' }> = ({ value, type }) => {
  if (value === null) return <Text style={styles.changeNull}>无上月数据</Text>;
  const isUp = value > 0;
  const isBad = type === 'expense' ? isUp : !isUp;
  const color = value === 0 ? TEXT_MUTED : isBad ? EXPENSE_COLOR : INCOME_COLOR;
  return (
    <View style={styles.changeBadge}>
      <Feather
        name={value === 0 ? 'minus' : isUp ? 'arrow-up-right' : 'arrow-down-right'}
        size={13}
        color={color}
      />
      <Text style={{ color, fontSize: 13, fontWeight: '700' }}>{Math.abs(value)}%</Text>
    </View>
  );
};

export default function LedgerMonthlyScreen() {
  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [budget, setBudget] = useState(3000);
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'));
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [chartWidth, setChartWidth] = useState(0);
  const [budgetInput, setBudgetInput] = useState('');

  const load = useCallback(async () => {
    const [all, b] = await Promise.all([ledger.getAll(), ledgerBudget.get()]);
    setRecords(all);
    setBudget(b);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const stats: MonthStats = calcMonthStats(records, month, budget);
  const canGoFuture = month !== dayjs().format('YYYY-MM');

  const changeMonth = (delta: number) => {
    setMonth(dayjs(`${month}-01`).add(delta, 'month').format('YYYY-MM'));
  };

  const saveBudget = async () => {
    const v = parseFloat(budgetInput);
    if (!v || v <= 0) return;
    await ledgerBudget.set(v);
    setBudget(v);
    setBudgetModalVisible(false);
    Toast.show({ type: 'success', text1: '预算已更新', position: 'top' });
    load();
  };

  // x 轴标签稀疏化：每 7 天一个，末位标签与已显示标签至少间隔 3 天
  const labelIdx = new Set<number>();
  for (let i = 0; i < stats.dailyTrend.length; i += 7) labelIdx.add(i);
  const lastIdx = stats.dailyTrend.length - 1;
  const maxLabeled = labelIdx.size > 0 ? Math.max(...Array.from(labelIdx)) : 0;
  if (lastIdx - maxLabeled >= 3) labelIdx.add(lastIdx);

  const lineData = stats.dailyTrend.map(d => ({ value: d.value, label: '' }));

  // 折线图 x 轴刻度：自绘（库内置标签容器只有 spacing 宽，会被 ellipsis 截断）
  const plotWidth = Math.max(chartWidth - Y_AXIS_WIDTH - 8, 80);
  const plotSpacing =
    stats.dailyTrend.length > 1 ? (plotWidth - 8) / (stats.dailyTrend.length - 1) : 0;
  const xTicks = Array.from(labelIdx)
    .sort((a, b) => a - b)
    .filter(i => i >= 0 && i < stats.dailyTrend.length)
    .map(i => ({
      i,
      text: String(Number((stats.dailyTrend[i]?.label || '').split('-')[1]) || i + 1),
      // 刻度容器左右各多出半个标签宽，坐标从 8 起算即精确居中对齐数据点
      left: Math.max(0, Math.min(plotWidth, 8 + plotSpacing * i)),
    }));

  return (
    <LedgerPage>
      {/* 月份切换 */}
      <View style={styles.monthBar}>
        <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.monthArrow} activeOpacity={0.8}>
          <Feather name="chevron-left" size={20} color={TEXT_MUTED} />
        </TouchableOpacity>
        <Text style={styles.monthTitle}>{dayjs(`${month}-01`).format('YYYY年M月')}</Text>
        <TouchableOpacity
          onPress={() => canGoFuture && changeMonth(1)}
          style={[styles.monthArrow, !canGoFuture && { opacity: 0.3 }]}
          activeOpacity={0.8}
          disabled={!canGoFuture}
        >
          <Feather name="chevron-right" size={20} color={TEXT_MUTED} />
        </TouchableOpacity>
      </View>

      {/* 收支总览 */}
      <Card style={styles.overviewCard}>
        <View style={styles.overviewRow}>
          <View style={styles.overviewCell}>
            <Text style={styles.overviewLabel}>收入</Text>
            <AmountText value={stats.income} type="income" style={styles.overviewValue} />
          </View>
          <View style={styles.overviewDivider} />
          <View style={styles.overviewCell}>
            <Text style={styles.overviewLabel}>支出</Text>
            <AmountText value={stats.expense} type="expense" style={styles.overviewValue} />
          </View>
          <View style={styles.overviewDivider} />
          <View style={styles.overviewCell}>
            <Text style={styles.overviewLabel}>结余</Text>
            <AmountText
              value={stats.balance}
              style={styles.overviewValue}
              color={stats.balance >= 0 ? TEXT_MAIN : EXPENSE_COLOR}
            />
          </View>
        </View>

        {/* 预算对比 */}
        <View style={styles.budgetRow}>
          <View style={styles.budgetInfo}>
            <Text style={styles.budgetLabel}>本月预算</Text>
            <Text style={styles.budgetAmount}>¥{formatMoney(stats.budget)}</Text>
          </View>
          <View style={styles.budgetInfo}>
            <Text style={styles.budgetLabel}>已用</Text>
            <Text style={[styles.budgetAmount, { color: stats.overBudget ? EXPENSE_COLOR : TEXT_MAIN }]}>
              {stats.budgetUsedPct}%
            </Text>
          </View>
          <View style={styles.budgetInfo}>
            <Text style={styles.budgetLabel}>剩余</Text>
            <Text style={[styles.budgetAmount, { color: stats.budgetDiff >= 0 ? INCOME_COLOR : EXPENSE_COLOR }]}>
              ¥{formatMoney(stats.budgetDiff)}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.budgetEditBtn}
            onPress={() => { setBudgetInput(String(stats.budget)); setBudgetModalVisible(true); }}
            activeOpacity={0.8}
          >
            <Feather name="edit-3" size={15} color="#a5713f" />
          </TouchableOpacity>
        </View>
        <View style={styles.budgetTrack}>
          <View
            style={[
              styles.budgetFill,
              {
                width: `${Math.min(Math.max(stats.budgetUsedPct, 0), 100)}%`,
                backgroundColor: stats.overBudget ? EXPENSE_COLOR : '#7b9e6b',
              },
            ]}
          />
        </View>
        {stats.overBudget && (
          <Text style={styles.overBudgetText}>已超预算 ¥{formatMoney(-stats.budgetDiff)}，注意控制支出</Text>
        )}
      </Card>

      {/* 环比 */}
      <SectionTitle>与上月对比</SectionTitle>
      <Card style={styles.compareCard}>
        <View style={styles.compareRow}>
          <View style={styles.compareCell}>
            <Text style={styles.compareLabel}>收入</Text>
            <Text style={styles.compareValue}>¥{formatMoney(stats.prevIncome)} → ¥{formatMoney(stats.income)}</Text>
            <ChangeBadge value={stats.incomeChangePct} type="income" />
          </View>
          <View style={styles.compareDivider} />
          <View style={styles.compareCell}>
            <Text style={styles.compareLabel}>支出</Text>
            <Text style={styles.compareValue}>¥{formatMoney(stats.prevExpense)} → ¥{formatMoney(stats.expense)}</Text>
            <ChangeBadge value={stats.expenseChangePct} type="expense" />
          </View>
        </View>
      </Card>

      {/* 大额支出提醒 */}
      <SectionTitle>大额支出提醒</SectionTitle>
      <Card>
        {stats.bigExpenses.length > 0 ? (
          <>
            <Text style={styles.bigHint}>
              单笔支出超过 ¥{formatMoney(stats.bigExpenses[0].threshold)} 的提醒
            </Text>
            {stats.bigExpenses.map(e => (
              <View key={e.record.id} style={styles.bigRow}>
                <CategoryChip icon={e.record.categoryIcon} color={e.record.categoryColor} emoji={emojiForCategory(e.record.categoryId)} size={36} />
                <View style={styles.bigInfo}>
                  <Text style={styles.bigName}>{e.record.categoryName}</Text>
                  <Text style={styles.bigMeta}>
                    {dayjs(e.record.date).format('M月D日')}
                    {e.record.note ? ` · ${e.record.note}` : ''}
                  </Text>
                </View>
                <Text style={[styles.bigAmount, { color: EXPENSE_COLOR }]}>
                  -¥{formatMoney(e.record.amount)}
                </Text>
              </View>
            ))}
          </>
        ) : (
          <Text style={styles.noBig}>暂无超过阈值的单笔大额支出</Text>
        )}
      </Card>

      {/* 消费种类金额 */}
      <SectionTitle>消费种类金额</SectionTitle>
      {stats.categoryBreakdown.length === 0 ? (
        <Card>
          <EmptyState icon="bar-chart-2" text="本月暂无支出" />
        </Card>
      ) : (
        <Card style={styles.chartCard}>
          <CatBarChart
            data={stats.categoryBreakdown
              .slice(0, 8)
              .map(c => ({ name: c.name, value: c.value, color: c.color }))}
          />
          <View style={styles.legend}>
            {stats.categoryBreakdown.slice(0, 6).map(c => (
              <View key={c.categoryId} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: c.color }]} />
                <Text style={styles.legendName}>{c.name}</Text>
                <Text style={styles.legendValue}>¥{formatMoney(c.value)}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}

      {/* 每日趋势 */}
      <SectionTitle>每日支出趋势</SectionTitle>
      <Card style={{ paddingHorizontal: 12 }}>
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
                width={plotWidth}
                height={190}
                thickness={2.5}
                color="#e8a05c"
                dataPointsColor="#e8a05c"
                hideDataPoints={false}
                noOfSections={4}
                yAxisColor="#eadcc8"
                xAxisColor="#eadcc8"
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
              {/* 自绘 x 轴刻度 */}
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
      </Card>

      {/* 预算编辑弹窗 */}
      <Modal visible={budgetModalVisible} transparent animationType="fade" onRequestClose={() => setBudgetModalVisible(false)}>
        <KeyboardAvoidingView style={styles.modalRoot} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setBudgetModalVisible(false)} />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>设置月度预算</Text>
            <TextInput
              style={styles.budgetInputField}
              value={budgetInput}
              onChangeText={t => setBudgetInput(t.replace(/[^0-9.]/g, ''))}
              placeholder="输入预算金额（元）"
              placeholderTextColor="#d8cbb8"
              keyboardType="decimal-pad"
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#f6edde' }]} onPress={() => setBudgetModalVisible(false)} activeOpacity={0.8}>
                <Text style={{ color: TEXT_MUTED, fontSize: 15 }}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#b07b4f' }]} onPress={saveBudget} activeOpacity={0.85}>
                <Text style={{ color: '#fffdf8', fontSize: 15, fontWeight: '700' }}>保存</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </LedgerPage>
  );
}

const Y_AXIS_WIDTH = 40;
const X_TICK_WIDTH = 28;

const styles = StyleSheet.create({
  chartWrap: { width: '100%', maxWidth: '100%', overflow: 'hidden' },
  chartBox: { position: 'relative' },
  tickRow: { position: 'absolute', bottom: 36, height: 18 },
  tickText: {
    position: 'absolute',
    top: 0,
    width: X_TICK_WIDTH,
    textAlign: 'center',
    fontSize: 10,
    lineHeight: 14,
    color: '#9a8674',
  },

  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    backgroundColor: '#fffdf8',
    borderRadius: 16,
    paddingVertical: 12,
    marginBottom: 16,
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  monthArrow: { padding: 6 },
  monthTitle: { fontSize: 17, fontWeight: '800', color: TEXT_MAIN, minWidth: 110, textAlign: 'center' },
  overviewCard: { marginBottom: 10 },
  overviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  overviewCell: { flex: 1, alignItems: 'center' },
  overviewLabel: { fontSize: 13, color: TEXT_MUTED, marginBottom: 6 },
  overviewValue: { fontSize: 18, fontWeight: '800' },
  overviewDivider: { width: 1, height: 34, backgroundColor: '#eadcc8' },
  budgetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  budgetInfo: { flex: 1 },
  budgetLabel: { fontSize: 11, color: TEXT_MUTED, marginBottom: 2 },
  budgetAmount: { fontSize: 14, fontWeight: '700', color: TEXT_MAIN },
  budgetEditBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#b07b4f14',
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#f6edde',
    overflow: 'hidden',
  },
  budgetFill: { height: 8, borderRadius: 4 },
  overBudgetText: { marginTop: 10, fontSize: 13, color: EXPENSE_COLOR, fontWeight: '600' },
  compareCard: { marginBottom: 4 },
  compareRow: { flexDirection: 'row', alignItems: 'center' },
  compareCell: { flex: 1, alignItems: 'center' },
  compareDivider: { width: 1, height: 46, backgroundColor: '#eadcc8' },
  compareLabel: { fontSize: 13, color: TEXT_MUTED, marginBottom: 6 },
  compareValue: { fontSize: 13, fontWeight: '600', color: TEXT_MAIN, marginBottom: 8 },
  changeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  changeNull: { fontSize: 12, color: TEXT_MUTED },
  bigHint: { fontSize: 12, color: TEXT_MUTED, marginBottom: 12 },
  bigRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  bigInfo: { flex: 1 },
  bigName: { fontSize: 14, fontWeight: '600', color: TEXT_MAIN },
  bigMeta: { fontSize: 12, color: TEXT_MUTED, marginTop: 2 },
  bigAmount: { fontSize: 15, fontWeight: '700' },
  noBig: { fontSize: 13, color: TEXT_MUTED, paddingVertical: 6 },
  chartCard: { alignItems: 'center', paddingTop: 24 },
  centerLabel: { alignItems: 'center' },
  centerSmall: { fontSize: 12, color: TEXT_MUTED },
  centerAmount: { fontSize: 16, fontWeight: '800', color: TEXT_MAIN, maxWidth: 110 },
  legend: { alignSelf: 'stretch', marginTop: 18 },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendName: { flex: 1, fontSize: 13, color: TEXT_MAIN },
  legendValue: { fontSize: 13, fontWeight: '700', color: TEXT_MAIN },
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(45,30,15,0.45)',
  },
  modalCard: {
    width: '82%',
    backgroundColor: '#FFFDF8',
    borderRadius: 22,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 18,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXT_MAIN,
    marginBottom: 12,
    textAlign: 'center',
  },
  budgetInputField: {
    backgroundColor: '#fffdf8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#eadcc8',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: TEXT_MAIN,
    textAlign: 'center',
    marginBottom: 14,
  },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalBtn: {
    flex: 1,
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 12,
  },
});