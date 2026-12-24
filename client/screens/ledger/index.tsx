import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ImageBackground,
  Alert,
  Platform,
  Modal,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import dayjs from 'dayjs';
import Toast from 'react-native-toast-message';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useEyeCare, EyeCareOverlay } from '@/contexts/EyeCareContext';
import { PressableScale } from '@/components/ui';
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
  exportLedgerRecords,
  exportLedgerTemplate,
  pickLedgerFile,
  parseLedgerFile,
  importLedgerRecords,
  LedgerExportFormat,
  LedgerParseResult,
  PickedLedgerFile,
} from '@/utils/ledgerExport';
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
  <PressableScale style={styles.recordRow} onPress={onPress}>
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
  </PressableScale>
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
  const [exportSheetVisible, setExportSheetVisible] = useState(false);
  const [importPending, setImportPending] = useState<{
    file: PickedLedgerFile;
    parsed: LedgerParseResult;
  } | null>(null);
  const [busy, setBusy] = useState(false);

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

  /* ---------------- 导出 / 导入 ---------------- */

  const handleExportLedger = async (format: LedgerExportFormat) => {
    if (busy) return;
    setBusy(true);
    setExportSheetVisible(false);
    try {
      const res = await exportLedgerRecords(format);
      Toast.show({
        type: 'success',
        text1: '账单已导出',
        text2: `${res.count} 笔 · ${res.fileName}`,
        position: 'top',
      });
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: '导出失败',
        text2: e?.message || '请稍后重试',
        position: 'top',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportTemplate = async () => {
    if (busy) return;
    setBusy(true);
    setExportSheetVisible(false);
    try {
      const res = await exportLedgerTemplate('xlsx');
      Toast.show({
        type: 'success',
        text1: '导入模板已生成',
        text2: res.fileName,
        position: 'top',
      });
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: '生成模板失败',
        text2: e?.message || '请稍后重试',
        position: 'top',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePickImportFile = async () => {
    if (busy) return;
    try {
      const file = await pickLedgerFile();
      if (!file) return;
      setBusy(true);
      const parsed = await parseLedgerFile(file, categories);
      setImportPending({ file, parsed });
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: '解析失败',
        text2: e?.message || '文件格式不支持',
        position: 'top',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDoImport = async (mode: 'append' | 'overwrite') => {
    if (!importPending || busy) return;
    const run = async () => {
      setBusy(true);
      try {
        const res = await importLedgerRecords(importPending.parsed.records, mode);
        setImportPending(null);
        await load();
        Toast.show({
          type: 'success',
          text1: `已导入 ${res.success} 笔账单`,
          text2: res.skipped > 0 ? `跳过重复 ${res.skipped} 笔` : undefined,
          position: 'top',
        });
      } catch (e: any) {
        Toast.show({
          type: 'error',
          text1: '导入失败',
          text2: e?.message || '请稍后重试',
          position: 'top',
        });
      } finally {
        setBusy(false);
      }
    };
    if (mode === 'overwrite' && Platform.OS !== 'web') {
      Alert.alert('覆盖导入', '将清空现有全部账单并写入导入的记录，确定继续吗？', [
        { text: '取消', style: 'cancel' },
        { text: '确定覆盖', style: 'destructive', onPress: () => { run(); } },
      ]);
    } else {
      run();
    }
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
              <PressableScale
                style={[styles.eyeCareButton, isEyeCare && styles.eyeCareButtonActive]}
                onPress={toggle}
              >
                <Feather
                  name={isEyeCare ? 'sun' : 'moon'}
                  size={20}
                  color={isEyeCare ? '#8A5A10' : '#A58A5E'}
                />
              </PressableScale>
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
              <PressableScale style={styles.addBtn} onPress={openCreate}>
                <Feather name="plus" size={20} color="#FFFFFF" />
                <Text style={styles.addBtnText}>记一笔</Text>
              </PressableScale>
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

            {/* 数据管理入口 */}
            <SectionTitle>数据管理</SectionTitle>
            <View style={styles.entryGrid}>
              <EntryCard
                icon="download"
                label="导出账单"
                accent="#6E9E71"
                onPress={() => setExportSheetVisible(true)}
              />
              <EntryCard
                icon="upload"
                label="导入账单"
                accent="#D4A574"
                onPress={handlePickImportFile}
              />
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
            <PressableScale
              style={[styles.fab, { bottom: insets.bottom + 24 }]}
              onPress={openCreate}
            >
              <Feather name="plus" size={28} color="#FFFFFF" />
            </PressableScale>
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
      {/* 导出格式选择 */}
      <Modal
        visible={exportSheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setExportSheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={() => setExportSheetVisible(false)}
        >
          <TouchableOpacity style={styles.sheetCard} activeOpacity={1} onPress={() => {}}>
            <Text style={styles.sheetTitle}>导出账单</Text>
            <Text style={styles.sheetSubtitle}>
              选择导出格式，导出后可分享到微信、网盘或保存到手机/电脑
            </Text>
            <TouchableOpacity style={styles.sheetOption} onPress={() => handleExportLedger('xlsx')}>
              <View style={[styles.sheetIcon, { backgroundColor: 'rgba(110,158,113,0.12)' }]}>
                <Feather name="grid" size={20} color="#6E9E71" />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={styles.sheetOptionTitle}>Excel 表格（.xlsx）</Text>
                <Text style={styles.sheetOptionDesc}>推荐 · 电脑 Excel / WPS 可直接打开编辑</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetOption} onPress={() => handleExportLedger('csv')}>
              <View style={[styles.sheetIcon, { backgroundColor: 'rgba(111,163,184,0.14)' }]}>
                <Feather name="file-text" size={20} color="#6FA3B8" />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={styles.sheetOptionTitle}>CSV 表格（.csv）</Text>
                <Text style={styles.sheetOptionDesc}>通用表格格式，Excel 同样可以打开</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetOption} onPress={() => handleExportLedger('txt')}>
              <View style={[styles.sheetIcon, { backgroundColor: 'rgba(212,165,116,0.16)' }]}>
                <Feather name="align-left" size={20} color="#C08A4E" />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={styles.sheetOptionTitle}>纯文本（.txt）</Text>
                <Text style={styles.sheetOptionDesc}>轻量文本，随时查看与再次导入</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetOption} onPress={() => handleExportLedger('docx')}>
              <View style={[styles.sheetIcon, { backgroundColor: 'rgba(158,139,181,0.16)' }]}>
                <Feather name="file" size={20} color="#9E8BB5" />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={styles.sheetOptionTitle}>Word 文档（.docx）</Text>
                <Text style={styles.sheetOptionDesc}>带标题的表格文档，适合打印与分享</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.templateLink} onPress={handleExportTemplate}>
              <Feather name="info" size={14} color={TEXT_MUTED} />
              <Text style={styles.templateLinkText}>没有表格？导出一份导入模板（列名示例）</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.sheetCancel}
              onPress={() => setExportSheetVisible(false)}
            >
              <Text style={styles.sheetCancelText}>取消</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* 导入确认 */}
      <Modal
        visible={!!importPending}
        transparent
        animationType="fade"
        onRequestClose={() => setImportPending(null)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetCard}>
            <Text style={styles.sheetTitle}>导入账单</Text>
            {importPending && (
              <ScrollView
                style={styles.importScroll}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={styles.sheetSubtitle} numberOfLines={1}>
                  {importPending.file.name}
                </Text>
                {importPending.parsed.mappedColumns.length > 0 && (
                  <Text style={styles.importMapped}>
                    {importPending.parsed.headerFound ? '已识别表头列' : '未识别到表头，按默认列顺序'}
                    ：{importPending.parsed.mappedColumns.join(' / ')}
                  </Text>
                )}
                <View style={styles.importSummary}>
                  <Text style={styles.importSummaryMain}>
                    识别到 {importPending.parsed.records.length} 笔账单
                  </Text>
                  <Text style={styles.importSummarySub}>
                    收入 {importPending.parsed.incomeCount} 笔 · 支出{' '}
                    {importPending.parsed.expenseCount} 笔
                  </Text>
                  {importPending.parsed.fallbackCount > 0 && (
                    <Text style={styles.importSummaryWarn}>
                      有 {importPending.parsed.fallbackCount} 笔分类未识别，已自动归入「其他」
                    </Text>
                  )}
                  {importPending.parsed.failed > 0 && (
                    <Text style={styles.importSummarySub}>
                      跳过 {importPending.parsed.failed} 行无法解析的数据
                    </Text>
                  )}
                  {importPending.parsed.skipped > 0 && (
                    <Text style={styles.importSummarySub}>
                      已忽略 {importPending.parsed.skipped} 条「不计收支」流水
                    </Text>
                  )}
                </View>

                <Text style={styles.importLabel}>按分类自动识别</Text>
                <View style={styles.chipsWrap}>
                  {importPending.parsed.categoryStats.slice(0, 10).map((s) => (
                    <View key={s.name} style={styles.chip}>
                      <Text style={styles.chipText}>
                        {s.name} ×{s.count}
                      </Text>
                    </View>
                  ))}
                </View>

                <Text style={styles.importLabel}>记录预览（前 {importPending.parsed.preview.length} 条）</Text>
                <View style={styles.previewBox}>
                  {importPending.parsed.preview.map((r, i) => (
                    <View
                      key={`${r.date}-${r.amount}-${i}`}
                      style={[styles.previewRow, i > 0 && styles.previewRowBorder]}
                    >
                      <Text style={styles.previewDate}>{r.date}</Text>
                      <Text style={styles.previewCat} numberOfLines={1}>
                        {r.categoryName}
                        {r.note ? ` · ${r.note}` : ''}
                      </Text>
                      <Text
                        style={[
                          styles.previewAmount,
                          { color: r.type === 'income' ? INCOME_COLOR : EXPENSE_COLOR },
                        ]}
                      >
                        {r.type === 'income' ? '+' : '-'}¥{r.amount.toFixed(2)}
                      </Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            )}
            <TouchableOpacity
              style={styles.importBtn}
              disabled={busy}
              onPress={() => handleDoImport('append')}
            >
              <Text style={styles.importBtnText}>追加导入（自动跳过重复）</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.importBtn, styles.importBtnDanger]}
              disabled={busy}
              onPress={() => handleDoImport('overwrite')}
            >
              <Text style={[styles.importBtnText, styles.importBtnDangerText]}>
                覆盖导入（清空现有账单）
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.sheetCancel}
              onPress={() => setImportPending(null)}
            >
              <Text style={styles.sheetCancelText}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(40,28,16,0.45)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: '#FFFCF7',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
    maxHeight: '88%',
  },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: TEXT_MAIN },
  sheetSubtitle: { fontSize: 13, color: TEXT_MUTED, marginTop: 6, marginBottom: 14 },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F0E8DC',
    gap: 12,
  },
  sheetIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionText: { flex: 1 },
  sheetOptionTitle: { fontSize: 15, fontWeight: '700', color: TEXT_MAIN },
  sheetOptionDesc: { fontSize: 12, color: TEXT_MUTED, marginTop: 2 },
  sheetCancel: { marginTop: 6, alignItems: 'center', paddingVertical: 12 },
  sheetCancelText: { fontSize: 15, color: TEXT_MUTED, fontWeight: '600' },
  templateLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  templateLinkText: { fontSize: 13, color: TEXT_MUTED },
  importMapped: {
    fontSize: 12,
    color: '#5F7A5F',
    backgroundColor: '#F1F6F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 12,
    overflow: 'hidden',
  },
  importScroll: { maxHeight: 340 },
  importSummary: {
    backgroundColor: '#F7F1E6',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    gap: 4,
  },
  importSummaryMain: { fontSize: 15, fontWeight: '700', color: TEXT_MAIN },
  importSummarySub: { fontSize: 12, color: TEXT_MUTED },
  importSummaryWarn: { fontSize: 12, color: '#B4532E', fontWeight: '600' },
  importLabel: { fontSize: 13, fontWeight: '700', color: TEXT_MAIN, marginBottom: 8 },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#EFE7DA',
  },
  chipText: { fontSize: 12, color: TEXT_MAIN },
  previewBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F0E8DC',
    paddingHorizontal: 12,
    marginBottom: 4,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    gap: 8,
  },
  previewRowBorder: { borderTopWidth: 1, borderTopColor: '#F3EDE3' },
  previewDate: { fontSize: 12, color: TEXT_MUTED, width: 84 },
  previewCat: { flex: 1, fontSize: 13, color: TEXT_MAIN },
  previewAmount: { fontSize: 13, fontWeight: '700' },
  importBtn: {
    backgroundColor: '#D4A574',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 12,
  },
  importBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  importBtnDanger: { backgroundColor: '#F7E7E0', marginTop: 8 },
  importBtnDangerText: { color: '#B4532E' },
});