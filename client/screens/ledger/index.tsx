import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ImageBackground,
  Alert,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import dayjs from 'dayjs';
import Toast from 'react-native-toast-message';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useEyeCare, EyeCareOverlay } from '@/contexts/EyeCareContext';
import {
  ledger,
  ledgerCustomCategories,
  ledgerRecent,
  LedgerRecord,
  LedgerCustomCategory,
} from '@/utils/storage';
import { LedgerCategory, mergeCategories, getCategoryById } from '@/utils/ledgerCategories';
import { formatMoney, sumPeriod, PeriodSummary } from '@/utils/ledgerStats';
import {
  Card,
  EmptyState,
  EntryCard,
  SectionTitle,
  AmountText,
  CategoryChip,
  WOOD_BG,
  WOOD_SHADOW,
  TEXT_MAIN,
  TEXT_MUTED,
  EXPENSE_COLOR,
  INCOME_COLOR,
} from '@/components/ledger-ui';
import RecordModal from './RecordModal';

const woodLight = require('@/assets/wood-light.jpeg');

/** 当日账目行 */
const RecordRow: React.FC<{
  record: LedgerRecord;
  category: LedgerCategory;
  onPress: () => void;
}> = ({ record, category, onPress }) => (
  <TouchableOpacity style={styles.recordRow} activeOpacity={0.7} onPress={onPress}>
    <CategoryChip icon={category.icon} color={category.color} size={42} />
    <View style={styles.recordInfo}>
      <Text style={styles.recordName} numberOfLines={1}>
        {record.categoryName}
      </Text>
      <Text style={styles.recordMeta} numberOfLines={1}>
        {record.note
          ? record.note
          : dayjs(record.createdAt).format('HH:mm')}
      </Text>
    </View>
    <Text
      style={[
        styles.recordAmount,
        { color: record.type === 'expense' ? EXPENSE_COLOR : INCOME_COLOR },
      ]}
    >
      {record.type === 'expense' ? '-' : '+'}¥{formatMoney(record.amount)}
    </Text>
    <Feather name="chevron-right" size={16} color="#D5CBBE" />
  </TouchableOpacity>
);

/** 今日汇总卡内部三列 */
const SummaryCell: React.FC<{
  label: string;
  value: React.ReactNode;
  color: string;
}> = ({ label, value, color }) => (
  <View style={styles.summaryCell}>
    <Text style={styles.summaryLabel}>{label}</Text>
    <Text style={[styles.summaryValue, { color }]} numberOfLines={1}>
      {value}
    </Text>
  </View>
);

export default function LedgerHomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  const { isEyeCare, toggle } = useEyeCare();

  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [customCategories, setCustomCategories] = useState<LedgerCustomCategory[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<LedgerRecord | null>(null);
  const [loaded, setLoaded] = useState(false);

  const categories = mergeCategories(customCategories);
  const today = dayjs().format('YYYY-MM-DD');
  const todayRecords = records
    .filter(r => r.date === today)
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  const todaySummary: PeriodSummary = sumPeriod(todayRecords);

  const load = useCallback(async () => {
    const [all, custom, recent] = await Promise.all([
      ledger.getAll(),
      ledgerCustomCategories.getAll(),
      ledgerRecent.get(),
    ]);
    setRecords(all);
    setCustomCategories(custom);
    setRecentIds(recent);
    setLoaded(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openCreate = () => {
    setEditing(null);
    setModalVisible(true);
  };

  const openEdit = (record: LedgerRecord) => {
    setEditing(record);
    setModalVisible(true);
  };

  const handleSave = async (input: {
    type: 'income' | 'expense';
    amount: number;
    categoryId: string;
    note?: string;
    date: string;
  }) => {
    const category = getCategoryById(categories, input.categoryId);
    if (editing) {
      await ledger.update(editing.id, {
        type: input.type,
        amount: input.amount,
        categoryId: input.categoryId,
        categoryName: category.name,
        categoryIcon: category.icon,
        categoryColor: category.color,
        note: input.note,
        date: input.date,
      });
    } else {
      await ledger.create({
        type: input.type,
        amount: input.amount,
        categoryId: input.categoryId,
        categoryName: category.name,
        categoryIcon: category.icon,
        categoryColor: category.color,
        note: input.note,
        date: input.date,
      });
    }
    await ledgerRecent.record(input.categoryId);
    Toast.show({
      type: 'success',
      text1: editing ? '账单已更新' : '记账成功',
      position: 'top',
    });
    setModalVisible(false);
    setEditing(null);
    load();
  };

  const handleDelete = async () => {
    if (!editing) return;
    await ledger.delete(editing.id);
    Toast.show({ type: 'success', text1: '账单已删除', position: 'top' });
    setModalVisible(false);
    setEditing(null);
    load();
  };

  return (
    <View style={styles.container}>
      <ImageBackground
        source={woodLight}
        style={StyleSheet.absoluteFill as any}
        imageStyle={{ opacity: 0.9 }}
        resizeMode="cover"
      >
        <View style={styles.veil}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={{
              paddingTop: insets.top + 14,
              paddingBottom: insets.bottom + 96,
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* 头部 */}
            <View style={styles.header}>
              <View>
                <Text style={styles.title}>记账</Text>
                <Text style={styles.subtitle}>{dayjs().format('YYYY年MM月DD日')}</Text>
              </View>
              <TouchableOpacity
                style={[styles.eyeCareButton, isEyeCare && styles.eyeCareButtonActive]}
                activeOpacity={0.8}
                onPress={toggle}
              >
                <Feather
                  name={isEyeCare ? 'sun' : 'moon'}
                  size={20}
                  color={isEyeCare ? '#8A5A10' : '#A58A5E'}
                />
              </TouchableOpacity>
            </View>

            {/* 今日汇总 */}
            <Card style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <SummaryCell
                  label="今日收入"
                  value={`¥${formatMoney(todaySummary.income)}`}
                  color={INCOME_COLOR}
                />
                <View style={styles.summaryDivider} />
                <SummaryCell
                  label="今日支出"
                  value={`¥${formatMoney(todaySummary.expense)}`}
                  color={EXPENSE_COLOR}
                />
                <View style={styles.summaryDivider} />
                <SummaryCell
                  label="今日结余"
                  value={todaySummary.balance >= 0 ? `¥${formatMoney(todaySummary.balance)}` : `-¥${formatMoney(Math.abs(todaySummary.balance))}`}
                  color={todaySummary.balance >= 0 ? TEXT_MAIN : EXPENSE_COLOR}
                />
              </View>
              <TouchableOpacity style={styles.addBtn} onPress={openCreate} activeOpacity={0.85}>
                <Feather name="plus" size={20} color="#FFFFFF" />
                <Text style={styles.addBtnText}>记一笔</Text>
              </TouchableOpacity>
            </Card>

            {/* 数据分析入口 */}
            <SectionTitle>数据分析</SectionTitle>
            <View style={styles.entryGrid}>
              <EntryCard icon="pie-chart" label="分类统计" accent="#D9824B" onPress={() => router.push('/ledger-stats')} />
              <EntryCard icon="calendar" label="月度分析" accent="#7EA68D" onPress={() => router.push('/ledger-monthly')} />
              <EntryCard icon="clipboard" label="月度汇总" accent="#6FA3B8" onPress={() => router.push('/ledger-month-summary')} />
              <EntryCard icon="layers" label="季度汇总" accent="#9E8BB5" onPress={() => router.push('/ledger-quarterly')} />
              <EntryCard icon="bar-chart-2" label="年度汇总" accent="#C98E6B" onPress={() => router.push('/ledger-annual')} />
              <EntryCard icon="tag" label="分类管理" accent="#B08FAE" onPress={() => router.push('/ledger-categories')} />
            </View>

            {/* 今日账目 */}
            <SectionTitle right={
              todayRecords.length > 0 ? (
                <Text style={styles.countText}>{todayRecords.length} 笔</Text>
              ) : undefined
            }>
              今日账目
            </SectionTitle>
            {todayRecords.length === 0 ? (
              <Card>
                <EmptyState
                  icon="wallet"
                  text="今天还没有账目"
                  hint="点击上方「记一笔」开始记录"
                />
              </Card>
            ) : (
              <Card padding={8}>
                {todayRecords.map((record, idx) => (
                  <View key={record.id}>
                    {idx > 0 && <View style={styles.rowDivider} />}
                    <RecordRow
                      record={record}
                      category={getCategoryById(categories, record.categoryId)}
                      onPress={() => openEdit(record)}
                    />
                  </View>
                ))}
              </Card>
            )}

            {/* 悬浮新增按钮 */}
            <TouchableOpacity
              style={[styles.fab, { bottom: insets.bottom + 24 }]}
              onPress={openCreate}
              activeOpacity={0.85}
            >
              <Feather name="plus" size={28} color="#FFFFFF" />
            </TouchableOpacity>
          </ScrollView>
        </View>
      </ImageBackground>

      <RecordModal
        visible={modalVisible}
        editing={editing}
        categories={categories}
        recentIds={recentIds}
        onClose={() => { setModalVisible(false); setEditing(null); }}
        onSave={handleSave}
        onDelete={Platform.OS === 'web' ? undefined : handleDelete}
      />
      <EyeCareOverlay />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: WOOD_BG },
  veil: { flex: 1, backgroundColor: 'rgba(255,250,240,0.30)' },
  scroll: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 14,
  },
  title: { fontSize: 28, fontWeight: '800', color: TEXT_MAIN, letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: TEXT_MUTED, marginTop: 4 },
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
  summaryCard: { marginHorizontal: 24, marginBottom: 18 },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  summaryCell: { flex: 1, alignItems: 'center' },
  summaryLabel: { fontSize: 13, color: TEXT_MUTED, marginBottom: 6 },
  summaryValue: { fontSize: 18, fontWeight: '800' },
  summaryDivider: { width: 1, height: 34, backgroundColor: '#EFE7DA' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D4A574',
    borderRadius: 14,
    paddingVertical: 13,
    gap: 8,
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  entryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  countText: { fontSize: 13, color: TEXT_MUTED },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 12,
  },
  recordInfo: { flex: 1 },
  recordName: { fontSize: 15, fontWeight: '600', color: TEXT_MAIN },
  recordMeta: { fontSize: 12, color: TEXT_MUTED, marginTop: 3 },
  recordAmount: { fontSize: 16, fontWeight: '700' },
  rowDivider: { height: 1, backgroundColor: '#F3EDE3', marginHorizontal: 12 },
  fab: {
    position: 'absolute',
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#D4A574',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
});