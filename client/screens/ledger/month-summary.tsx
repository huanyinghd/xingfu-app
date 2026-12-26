import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import dayjs from 'dayjs';
import Toast from 'react-native-toast-message';
import { ledger, LedgerRecord } from '@/utils/storage';
import { emojiForCategory } from '@/utils/ledgerCategories';
import {
  LedgerPage,
  Card,
  SectionTitle,
  EmptyState,
  CategoryChip,
  AmountText,
  TEXT_MAIN,
  TEXT_MUTED,
  EXPENSE_COLOR,
  INCOME_COLOR,
  WOOD_SHADOW,
} from '@/components/ledger-ui';
import {
  monthRange,
  recordsInRange,
  dailySummaries,
  calcMonthStats,
  buildMonthSummaryText,
  formatMoney,
  DaySummary,
} from '@/utils/ledgerStats';

const DayRecordRow: React.FC<{ record: LedgerRecord }> = ({ record }) => (
  <View style={styles.dayRecordRow}>
    <CategoryChip icon={record.categoryIcon} color={record.categoryColor} emoji={emojiForCategory(record.categoryId)} size={30} />
    <View style={styles.dayRecordInfo}>
      <Text style={styles.dayRecordName} numberOfLines={1}>
        {record.categoryName}
      </Text>
      {record.note ? (
        <Text style={styles.dayRecordNote} numberOfLines={1}>{record.note}</Text>
      ) : null}
    </View>
    <Text
      style={[
        styles.dayRecordAmount,
        { color: record.type === 'expense' ? EXPENSE_COLOR : INCOME_COLOR },
      ]}
    >
      {record.type === 'expense' ? '-' : '+'}¥{formatMoney(record.amount)}
    </Text>
  </View>
);

const DayCard: React.FC<{ day: DaySummary }> = ({ day }) => (
  <Card style={styles.dayCard} padding={14}>
    <View style={styles.dayHeader}>
      <View style={styles.dayLabelWrap}>
        <Text style={styles.dayLabel}>{day.label}</Text>
        <Text style={styles.dayWeek}>
          {['日', '一', '二', '三', '四', '五', '六'][dayjs(day.date).day()]}
        </Text>
      </View>
      <View style={styles.daySum}>
        <Text style={styles.daySumItem}>
          支 <Text style={{ color: EXPENSE_COLOR, fontWeight: '700' }}>¥{formatMoney(day.expense)}</Text>
        </Text>
        <Text style={styles.daySumItem}>
          收 <Text style={{ color: INCOME_COLOR, fontWeight: '700' }}>¥{formatMoney(day.income)}</Text>
        </Text>
      </View>
    </View>
    {day.records.map(r => (
      <DayRecordRow key={r.id} record={r} />
    ))}
  </Card>
);

export default function LedgerMonthSummaryScreen() {
  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [budget, setBudget] = useState(3000);
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'));

  const load = useCallback(async () => {
    const all = await ledger.getAll();
    setRecords(all);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const { start, end } = monthRange(month);
  const monthRecords = recordsInRange(records, start, end);
  const summaries = dailySummaries(monthRecords, start, end);
  const stats = calcMonthStats(records, month, budget);
  const canGoFuture = month !== dayjs().format('YYYY-MM');

  const changeMonth = (delta: number) => {
    setMonth(dayjs(`${month}-01`).add(delta, 'month').format('YYYY-MM'));
  };

  const handleExport = async () => {
    const text = buildMonthSummaryText(stats, summaries);
    await Clipboard.setStringAsync(text);
    Toast.show({
      type: 'success',
      text1: '月度汇总已复制',
      text2: '可直接粘贴到备忘录留存',
      position: 'top',
    });
  };

  return (
    <LedgerPage>
      {/* 月份切换 + 导出 */}
      <View style={styles.topBar}>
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
        <TouchableOpacity style={styles.exportBtn} onPress={handleExport} activeOpacity={0.85}>
          <Feather name="copy" size={16} color="#fffdf8" />
          <Text style={styles.exportText}>复制汇总</Text>
        </TouchableOpacity>
      </View>

      {/* 月度总数 */}
      <Card style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>收入</Text>
            <AmountText value={stats.income} type="income" style={styles.summaryValue} />
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>支出</Text>
            <AmountText value={stats.expense} type="expense" style={styles.summaryValue} />
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>结余</Text>
            <AmountText
              value={stats.balance}
              style={styles.summaryValue}
              color={stats.balance >= 0 ? TEXT_MAIN : EXPENSE_COLOR}
            />
          </View>
        </View>
        <Text style={styles.summaryFoot}>共 {stats.recordCount} 笔 · {summaries.length} 天有记录</Text>
      </Card>

      {/* 每日明细 */}
      <SectionTitle right={
        <Text style={styles.dayCount}>{summaries.length} 天</Text>
      }>
        每日明细
      </SectionTitle>
      {summaries.length === 0 ? (
        <Card>
          <EmptyState icon="calendar" text="该月暂无账目" hint="切换月份或先去记一笔" />
        </Card>
      ) : (
        <>
          {summaries.map(day => (
            <DayCard key={day.date} day={day} />
          ))}
          <View style={styles.bottomHint}>
            <Feather name="copy" size={13} color="#b09c88" />
            <Text style={styles.bottomHintText}>点击右上角「复制汇总」可留存整月账目</Text>
          </View>
        </>
      )}
    </LedgerPage>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  monthBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    backgroundColor: '#fffdf8',
    borderRadius: 16,
    paddingVertical: 12,
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  monthArrow: { padding: 6 },
  monthTitle: { fontSize: 16, fontWeight: '800', color: TEXT_MAIN, minWidth: 96, textAlign: 'center' },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#b07b4f',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 6,
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  exportText: { color: '#fffdf8', fontSize: 13, fontWeight: '700' },
  summaryCard: { alignItems: 'center', marginBottom: 8 },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
  },
  summaryCell: { flex: 1, alignItems: 'center' },
  summaryLabel: { fontSize: 13, color: TEXT_MUTED, marginBottom: 6 },
  summaryValue: { fontSize: 18, fontWeight: '800' },
  summaryDivider: { width: 1, height: 34, backgroundColor: '#eadcc8' },
  summaryFoot: { fontSize: 12, color: '#b09c88', marginTop: 12 },
  dayCount: { fontSize: 13, color: TEXT_MUTED },
  dayCard: { marginBottom: 12 },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  dayLabelWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayLabel: { fontSize: 15, fontWeight: '800', color: TEXT_MAIN },
  dayWeek: {
    fontSize: 11,
    color: '#fffdf8',
    backgroundColor: '#a5713f',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  daySum: { flexDirection: 'row', gap: 14 },
  daySumItem: { fontSize: 13, color: TEXT_MUTED },
  dayRecordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    gap: 10,
  },
  dayRecordInfo: { flex: 1 },
  dayRecordName: { fontSize: 14, fontWeight: '600', color: TEXT_MAIN },
  dayRecordNote: { fontSize: 12, color: TEXT_MUTED, marginTop: 1 },
  dayRecordAmount: { fontSize: 14, fontWeight: '700' },
  bottomHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  bottomHintText: { fontSize: 12, color: '#b09c88' },
});