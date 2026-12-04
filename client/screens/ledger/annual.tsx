import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import dayjs from 'dayjs';
import { BarChart, LineChart, PieChart } from 'react-native-gifted-charts';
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
import { calcYearStats, formatMoney } from '@/utils/ledgerStats';

export default function LedgerAnnualScreen() {
  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [year, setYear] = useState(dayjs().year());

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
    if (next < 1900 || next > dayjs().year()) return;
    setYear(next);
  };

  const barData = stats.monthly.map(m => ({
    value: m.expense,
    label: `${m.month}月`,
    frontColor: m.expense === 0 ? '#EDE4D6' : '#D4A574',
  }));

  const lineData = stats.monthly.map(m => ({
    value: m.balance,
    label: `${m.month}月`,
  }));

  const pieData = stats.categoryBreakdown.map((c, idx) => ({
    value: c.value,
    color: c.color,
    text: Math.round(c.percent) + '%',
  }));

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

      <Card style={styles.totalCard}>
        <View style={styles.totalRow}>
          <View style={styles.totalCell}>
            <Text style={styles.totalLabel}>全年收入</Text>
            <AmountText value={stats.income} type="income" style={styles.totalValue} />
          </View>
          <View style={styles.totalDivider} />
          <View style={styles.totalCell}>
            <Text style={styles.totalLabel}>全年支出</Text>
            <AmountText value={stats.expense} type="expense" style={styles.totalValue} />
          </View>
          <View style={styles.totalDivider} />
          <View style={styles.totalCell}>
            <Text style={styles.totalLabel}>全年结余</Text>
            <AmountText
              value={stats.balance}
              style={styles.totalValue}
              color={stats.balance >= 0 ? TEXT_MAIN : EXPENSE_COLOR}
            />
          </View>
        </View>
        <Text style={styles.totalFoot}>共 {stats.recordCount} 笔记录</Text>
      </Card>

      {/* 月度对比柱状图 */}
      <Card style={styles.chartCard}>
        <SectionTitle>月度支出对比</SectionTitle>
        {stats.income + stats.expense === 0 ? (
          <Text style={styles.chartEmpty}>本年度暂无数据</Text>
        ) : (
          <View style={styles.chartWrap}>
            <BarChart
              data={barData}
              height={180}
              barWidth={18}
              barBorderRadius={4}
              spacing={14}
              noOfSections={4}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor="#EFE7DA"
              frontColor="#D4A574"
              rulesType="solid"
              rulesColor="#F2EDE4"
              yAxisTextStyle={{ fontSize: 10, color: '#B8AB9C' }}
              xAxisLabelTextStyle={{ fontSize: 10, color: '#B8AB9C' }}
              hideOrigin
              isAnimated
            />
          </View>
        )}
      </Card>

      {/* 结余趋势折线 */}
      <Card style={styles.chartCard}>
        <SectionTitle>月度结余趋势</SectionTitle>
        {stats.income + stats.expense === 0 ? (
          <Text style={styles.chartEmpty}>本年度暂无数据</Text>
        ) : (
          <View style={styles.chartWrap}>
            <LineChart
              data={lineData}
              height={170}
              spacing={32}
              thickness={3}
              color="#8FB996"
              dataPointsColor="#8FB996"
              dataPointsRadius={4}
              hideDataPoints={false}
              noOfSections={4}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor="#EFE7DA"
              rulesType="solid"
              rulesColor="#F2EDE4"
              yAxisTextStyle={{ fontSize: 10, color: '#B8AB9C' }}
              xAxisLabelTextStyle={{ fontSize: 10, color: '#B8AB9C' }}
              areaChart
              startFillColor="rgba(143,185,150,0.25)"
              endFillColor="rgba(143,185,150,0.02)"
              hideOrigin
              isAnimated
            />
          </View>
        )}
      </Card>

      {/* 分类占比 */}
      <Card style={styles.chartCard}>
        <SectionTitle>全年支出分类占比</SectionTitle>
        {stats.categoryBreakdown.length === 0 ? (
          <Text style={styles.chartEmpty}>本年暂无支出</Text>
        ) : (
          <View style={styles.catWrap}>
            <View style={styles.pieWrap}>
              <PieChart
                data={pieData}
                donut
                radius={78}
                innerRadius={48}
                innerCircleColor="#FFFFFF"
                showText
                textSize={11}
                textColor="#FFFFFF"
                centerLabelComponent={() => (
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, color: TEXT_MUTED }}>支出</Text>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: TEXT_MAIN }}>
                      ¥{formatMoney(stats.expense)}
                    </Text>
                  </View>
                )}
              />
            </View>
            <View style={styles.legendWrap}>
              {stats.categoryBreakdown.slice(0, 6).map(c => (
                <View key={c.name} style={styles.legendRow}>
                  <View style={[styles.legendDot, { backgroundColor: c.color }]} />
                  <Text style={styles.legendName} numberOfLines={1}>{c.name}</Text>
                  <Text style={styles.legendPercent}>{Math.round(c.percent)}%</Text>
                  <Text style={styles.legendValue}>¥{formatMoney(c.value)}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </Card>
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
  totalCard: { alignItems: 'center', marginBottom: 8 },
  totalRow: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-between' },
  totalCell: { flex: 1, alignItems: 'center' },
  totalLabel: { fontSize: 12, color: TEXT_MUTED },
  totalValue: { fontSize: 18, fontWeight: '800', marginTop: 6 },
  totalDivider: { width: 1, height: 34, backgroundColor: '#EFE7DA' },
  totalFoot: { fontSize: 12, color: TEXT_MUTED, marginTop: 12 },
  chartCard: { marginBottom: 12 },
  chartWrap: { marginTop: 6, paddingBottom: 4 },
  chartEmpty: { textAlign: 'center', color: '#B8AB9C', fontSize: 13, paddingVertical: 32 },
  catWrap: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  pieWrap: { width: 190, alignItems: 'center' },
  legendWrap: { flex: 1, marginLeft: 12 },
  legendRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 9 },
  legendDot: { width: 9, height: 9, borderRadius: 5, marginRight: 7 },
  legendName: { flex: 1, fontSize: 12, color: TEXT_MAIN, fontWeight: '600' },
  legendPercent: { fontSize: 11, color: TEXT_MUTED, marginRight: 8, minWidth: 30, textAlign: 'right' },
  legendValue: { fontSize: 11, color: TEXT_MUTED, minWidth: 64, textAlign: 'right' },
});