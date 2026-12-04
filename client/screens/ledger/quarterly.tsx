import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import dayjs from 'dayjs';
import { ledger, LedgerRecord } from '@/utils/storage';
import {
  LedgerPage,
  Card,
  SectionTitle,
  AmountText,
  TEXT_MAIN,
  TEXT_MUTED,
  EXPENSE_COLOR,
  INCOME_COLOR,
  WOOD_SHADOW,
} from '@/components/ledger-ui';
import {
  calcYearStats,
  formatMoney,
  QuarterStats,
} from '@/utils/ledgerStats';

const QUARTER_LABELS = ['Q1', 'Q2', 'Q3', 'Q4'];

const QuarterCard: React.FC<{
  quarter: QuarterStats;
  active: boolean;
  year: number;
}> = ({ quarter, active, year }) => (
  <Card style={[styles.qCard, active && styles.qCardActive]} padding={16}>
    <View style={styles.qHeader}>
      <View style={[styles.qBadge, active && styles.qBadgeActive]}>
        <Text style={[styles.qBadgeText, active && { color: '#FFFFFF' }]}>
          {QUARTER_LABELS[quarter.quarter - 1]} · {year}
        </Text>
      </View>
      {quarter.count > 0 ? (
        <Text style={styles.qCount}>{quarter.count} 笔</Text>
      ) : null}
    </View>
    <View style={styles.qRow}>
      <View style={styles.qCell}>
        <Text style={styles.qLabel}>收入</Text>
        <AmountText value={quarter.income} type="income" style={styles.qValue} />
      </View>
      <View style={styles.qCell}>
        <Text style={styles.qLabel}>支出</Text>
        <AmountText value={quarter.expense} type="expense" style={styles.qValue} />
      </View>
      <View style={styles.qCell}>
        <Text style={styles.qLabel}>结余</Text>
        <AmountText
          value={quarter.balance}
          style={styles.qValue}
          color={quarter.balance >= 0 ? TEXT_MAIN : EXPENSE_COLOR}
        />
      </View>
    </View>
    {quarter.categoryBreakdown.length > 0 ? (
      <View style={styles.qTags}>
        {quarter.categoryBreakdown.slice(0, 3).map(c => (
          <View key={c.name} style={styles.qTag}>
            <View style={[styles.qTagDot, { backgroundColor: c.color }]} />
            <Text style={styles.qTagText}>{c.name} {Math.round(c.percent)}%</Text>
          </View>
        ))}
      </View>
    ) : (
      <Text style={styles.qEmpty}>本季度暂无账目</Text>
    )}
  </Card>
);

export default function LedgerQuarterlyScreen() {
  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [year, setYear] = useState(dayjs().year());
  const currentQuarter = Math.floor(dayjs().month() / 3);

  const load = useCallback(async () => {
    setRecords(await ledger.getAll());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const stats = calcYearStats(records, year);
  const minYear = records.length
    ? dayjs(Math.min(...records.map(r => dayjs(r.date).valueOf()))).year()
    : year;
  const canGoBack = year > minYear;
  const canGoFuture = year < dayjs().year();

  const changeYear = (delta: number) => {
    const next = year + delta;
    if (next < 1900) return;
    if (next > dayjs().year()) return;
    setYear(next);
  };

  return (
    <LedgerPage>
      <View style={styles.yearBar}>
        <TouchableOpacity
          onPress={() => changeYear(-1)}
          style={[styles.yearArrow, !canGoBack && { opacity: 0.3 }]}
          activeOpacity={0.8}
          disabled={!canGoBack}
        >
          <Feather name="chevron-left" size={20} color={TEXT_MUTED} />
        </TouchableOpacity>
        <Text style={styles.yearTitle}>{year} 年</Text>
        <TouchableOpacity
          onPress={() => changeYear(1)}
          style={[styles.yearArrow, !canGoFuture && { opacity: 0.3 }]}
          activeOpacity={0.8}
          disabled={!canGoFuture}
        >
          <Feather name="chevron-right" size={20} color={TEXT_MUTED} />
        </TouchableOpacity>
      </View>

      <Card style={styles.yTotal}>
        <View style={styles.yTotalRow}>
          <View style={styles.yCell}>
            <Text style={styles.qLabel}>全年收入</Text>
            <AmountText value={stats.income} type="income" style={styles.yValue} />
          </View>
          <View style={styles.yDivider} />
          <View style={styles.yCell}>
            <Text style={styles.qLabel}>全年支出</Text>
            <AmountText value={stats.expense} type="expense" style={styles.yValue} />
          </View>
          <View style={styles.yDivider} />
          <View style={styles.yCell}>
            <Text style={styles.qLabel}>全年结余</Text>
            <AmountText
              value={stats.balance}
              style={styles.yValue}
              color={stats.balance >= 0 ? TEXT_MAIN : EXPENSE_COLOR}
            />
          </View>
        </View>
        <Text style={styles.yFoot}>
          月均支出 <Text style={styles.yFootStrong}>¥{formatMoney(stats.expense / 12)}</Text>
          {'  ·  '}共 {stats.recordCount} 笔
        </Text>
      </Card>

      <SectionTitle>季度汇总</SectionTitle>
      {stats.quarters.map(q => (
        <QuarterCard
          key={q.quarter}
          quarter={q}
          active={q.quarter - 1 === currentQuarter}
          year={year}
        />
      ))}
    </LedgerPage>
  );
}

const styles = StyleSheet.create({
  yearBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    marginBottom: 16,
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  yearArrow: { padding: 6 },
  yearTitle: { fontSize: 16, fontWeight: '800', color: TEXT_MAIN, minWidth: 80, textAlign: 'center' },
  yTotal: { alignItems: 'center', marginBottom: 8 },
  yTotalRow: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-between' },
  yCell: { flex: 1, alignItems: 'center' },
  yValue: { fontSize: 18, fontWeight: '800', marginTop: 6 },
  yDivider: { width: 1, height: 34, backgroundColor: '#EFE7DA' },
  yFoot: { fontSize: 12, color: TEXT_MUTED, marginTop: 12 },
  yFootStrong: { color: TEXT_MAIN, fontWeight: '700' },
  qCard: { marginBottom: 12 },
  qCardActive: { borderWidth: 1.5, borderColor: '#D4A574' },
  qHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  qBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F3E7D5',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  qBadgeActive: { backgroundColor: '#D4A574' },
  qBadgeText: { fontSize: 12, fontWeight: '800', color: '#8A7358' },
  qCount: { fontSize: 12, color: TEXT_MUTED },
  qRow: { flexDirection: 'row', justifyContent: 'space-between' },
  qCell: { flex: 1, alignItems: 'center' },
  qLabel: { fontSize: 12, color: TEXT_MUTED, marginBottom: 5 },
  qValue: { fontSize: 16, fontWeight: '800' },
  qTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  qTag: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FAF5EF', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  qTagDot: { width: 8, height: 8, borderRadius: 4 },
  qTagText: { fontSize: 11, fontWeight: '600', color: TEXT_MUTED },
  qEmpty: { fontSize: 12, color: '#B8AB9C', marginTop: 12 },
});