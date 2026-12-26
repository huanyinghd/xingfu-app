import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Platform,
  Modal,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import dayjs from 'dayjs';
import Toast from 'react-native-toast-message';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useEyeCare, EyeCareOverlay } from '@/contexts/EyeCareContext';
import { PressableScale } from '@/components/ui';
import {
  CreamCard,
  IconButton,
  ProgressBar,
  BottomNav,
} from '@/components/cream';
import {
  ledger,
  ledgerCustomCategories,
  ledgerRecent,
  ledgerBudget,
  LedgerRecord,
  LedgerCustomCategory,
} from '@/utils/storage';
import { LedgerCategory, mergeCategories, getCategoryById, emojiForCategory } from '@/utils/ledgerCategories';
import {
  formatMoney,
  sumPeriod,
  PeriodSummary,
  recordsInRange,
  monthRange,
} from '@/utils/ledgerStats';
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
  TEXT_MAIN,
  TEXT_MUTED,
  EXPENSE_COLOR,
  INCOME_COLOR,
  PRIMARY,
  PRIMARY_DEEP,
  PRIMARY_SOFT,
  BORDER,
  SURFACE,
} from '@/components/ledger-ui';
import { RADIUS, SHADOW, LIGHT_THEME } from '@/utils/theme';
import RecordModal from './RecordModal';

/** 一级分组 emoji（原木奶油风分类图标） */
const GROUP_EMOJI: Record<string, string> = {
  clothing: '👕',
  food: '🍜',
  housing: '🏠',
  transport: '🚌',
  other: '📦',
  income: '💰',
};

const emojiOfCategory = (category?: LedgerCategory, type?: string, categoryId?: string): string => {
  const byId = emojiForCategory(categoryId);
  if (byId && byId !== '📦') return byId;
  if (category?.emoji) return category.emoji;
  if (category?.group && GROUP_EMOJI[category.group]) return GROUP_EMOJI[category.group];
  if (type === 'income') return GROUP_EMOJI.income;
  return GROUP_EMOJI.other;
};

const greetingText = (): string => {
  const h = dayjs().hour();
  if (h >= 5 && h < 11) return '早上好';
  if (h >= 11 && h < 14) return '中午好';
  if (h >= 14 && h < 18) return '下午好';
  return '晚上好';
};

/** 当日账目行：emoji 分类图标 + 名称 + 时间 + 金额 */
const RecordRow: React.FC<{
  record: LedgerRecord;
  category?: LedgerCategory;
  onPress: () => void;
}> = ({ record, category, onPress }) => (
  <PressableScale style={styles.recordRow} onPress={onPress}>
    <View style={styles.recordEmojiWrap}>
      <Text style={styles.recordEmoji}>{emojiOfCategory(category, record.type, record.categoryId)}</Text>
    </View>
    <View style={styles.recordInfo}>
      <Text style={styles.recordName} numberOfLines={1}>
        {record.categoryName}
      </Text>
      <Text style={styles.recordMeta} numberOfLines={1}>
        {record.note ? record.note : dayjs(record.createdAt).format('HH:mm')}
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
    <Feather name="chevron-right" size={16} color="#d8cbb8" />
  </PressableScale>
);

export default function LedgerHomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  const { isEyeCare, toggle } = useEyeCare();

  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [customCategories, setCustomCategories] = useState<LedgerCustomCategory[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [budget, setBudget] = useState(3000);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<LedgerRecord | null>(null);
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

  // 本月汇总（本月结余 + 预算进度）
  const monthKey = dayjs().format('YYYY-MM');
  const monthRangeValue = monthRange(monthKey);
  const monthRecords = recordsInRange(records, monthRangeValue.start, monthRangeValue.end);
  const monthSummary: PeriodSummary = sumPeriod(monthRecords);
  const budgetUsedPct = budget > 0 ? Math.round((monthSummary.expense / budget) * 1000) / 10 : 0;
  const overBudget = budget > 0 && monthSummary.expense > budget;

  const load = useCallback(async () => {
    const [all, custom, recent, budgetValue] = await Promise.all([
      ledger.getAll(),
      ledgerCustomCategories.getAll(),
      ledgerRecent.get(),
      ledgerBudget.get(),
    ]);
    setRecords(all);
    setCustomCategories(custom);
    setRecentIds(recent);
    setBudget(budgetValue);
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

  const monthBalance = monthSummary.balance;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 110,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.contentMax}>
          {/* 顶部问候 */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greeting}>{greetingText()}</Text>
              <Text style={styles.subtitle}>{dayjs().format('YYYY年M月D日')}</Text>
            </View>
            <IconButton
              icon={isEyeCare ? 'sun' : 'moon'}
              onPress={toggle}
              active={isEyeCare}
              color={isEyeCare ? PRIMARY_DEEP : TEXT_MUTED}
            />
          </View>

          {/* 汇总卡：原木棕渐变 + 白字 */}
          <LinearGradient
            colors={['#c9945f', '#a5713f']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.summaryCard}
          >
            <View style={styles.summaryTop}>
              <View style={styles.summaryCell}>
                <Text style={styles.summaryLabel}>今日支出</Text>
                <Text style={styles.summaryValue} numberOfLines={1}>
                  ¥{formatMoney(todaySummary.expense)}
                </Text>
              </View>
              <View style={styles.summaryCellDivider} />
              <View style={styles.summaryCell}>
                <Text style={styles.summaryLabel}>今日收入</Text>
                <Text style={styles.summaryValue} numberOfLines={1}>
                  ¥{formatMoney(todaySummary.income)}
                </Text>
              </View>
            </View>

            <View style={styles.summaryHr} />

            <View style={styles.summaryBottom}>
              <Text style={styles.balanceLabel}>本月结余</Text>
              <Text style={styles.balanceValue} numberOfLines={1}>
                {monthBalance < 0 ? '-¥' : '¥'}
                {formatMoney(Math.abs(monthBalance))}
              </Text>
            </View>
          </LinearGradient>

          {/* 醒目「＋记一笔」 */}
          <PressableScale style={styles.addBtn} onPress={openCreate}>
            <View style={styles.addBtnIcon}>
              <Feather name="plus" size={20} color={PRIMARY_DEEP} />
            </View>
            <Text style={styles.addBtnText}>记一笔</Text>
            <Feather name="chevron-right" size={18} color={PRIMARY_DEEP} />
          </PressableScale>

          {/* 本月预算进度 */}
          <CreamCard style={styles.budgetCard}>
            <View style={styles.budgetHead}>
              <Text style={styles.budgetTitle}>本月预算</Text>
              <Text style={[styles.budgetPct, overBudget && { color: LIGHT_THEME.danger }]}>
                {budgetUsedPct}%
              </Text>
            </View>
            <ProgressBar
              percent={Math.min(budgetUsedPct, 100)}
              color={overBudget ? LIGHT_THEME.danger : PRIMARY}
              style={{ marginVertical: 12 }}
            />
            <View style={styles.budgetFoot}>
              <Text style={styles.budgetFootText}>已用 ¥{formatMoney(monthSummary.expense)}</Text>
              <Text style={styles.budgetFootText}>预算 ¥{formatMoney(budget)}</Text>
            </View>
            {overBudget ? (
              <Text style={styles.budgetWarn}>
                已超出预算 ¥{formatMoney(monthSummary.expense - budget)}
              </Text>
            ) : null}
          </CreamCard>

          {/* 今日账目 */}
          <SectionTitle
            right={
              todayRecords.length > 0 ? (
                <Text style={styles.countText}>{todayRecords.length} 笔</Text>
              ) : undefined
            }
          >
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
            <Card padding={6}>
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

          {/* 数据分析入口（原有入口保持不变） */}
          <SectionTitle>数据分析</SectionTitle>
          <View style={styles.entryGrid}>
            <EntryCard icon="pie-chart" label="分类统计" accent={PRIMARY} onPress={() => router.push('/ledger-stats')} />
            <EntryCard icon="calendar" label="月度分析" accent="#8a5a35" onPress={() => router.push('/ledger-monthly')} />
            <EntryCard icon="clipboard" label="月度汇总" accent="#a5713f" onPress={() => router.push('/ledger-month-summary')} />
            <EntryCard icon="layers" label="季度汇总" accent="#c9945f" onPress={() => router.push('/ledger-quarterly')} />
            <EntryCard icon="bar-chart-2" label="年度汇总" accent="#e8a05c" onPress={() => router.push('/ledger-annual')} />
            <EntryCard icon="tag" label="分类管理" accent="#b07b4f" onPress={() => router.push('/ledger-categories')} />
          </View>

          {/* 数据管理入口（原有入口保持不变） */}
          <SectionTitle>数据管理</SectionTitle>
          <View style={styles.entryGrid}>
            <EntryCard
              icon="download"
              label="导出账单"
              accent="#7b9e6b"
              onPress={() => setExportSheetVisible(true)}
            />
            <EntryCard
              icon="upload"
              label="导入账单"
              accent="#c9945f"
              onPress={handlePickImportFile}
            />
          </View>
        </View>
      </ScrollView>

      {/* 底部 Tab：首页 / 统计 / 我的 */}
      <BottomNav active="home" />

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
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>导出账单</Text>
            <Text style={styles.sheetSubtitle}>
              选择导出格式，导出后可分享到微信、网盘或保存到手机/电脑
            </Text>
            <TouchableOpacity style={styles.sheetOption} onPress={() => handleExportLedger('xlsx')}>
              <View style={styles.sheetIcon}>
                <Feather name="grid" size={19} color={PRIMARY_DEEP} />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={styles.sheetOptionTitle}>Excel 表格（.xlsx）</Text>
                <Text style={styles.sheetOptionDesc}>推荐 · 电脑 Excel / WPS 可直接打开编辑</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetOption} onPress={() => handleExportLedger('csv')}>
              <View style={styles.sheetIcon}>
                <Feather name="file-text" size={19} color={PRIMARY_DEEP} />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={styles.sheetOptionTitle}>CSV 表格（.csv）</Text>
                <Text style={styles.sheetOptionDesc}>通用表格格式，Excel 同样可以打开</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetOption} onPress={() => handleExportLedger('txt')}>
              <View style={styles.sheetIcon}>
                <Feather name="align-left" size={19} color={PRIMARY_DEEP} />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={styles.sheetOptionTitle}>纯文本（.txt）</Text>
                <Text style={styles.sheetOptionDesc}>轻量文本，随时查看与再次导入</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetOption} onPress={() => handleExportLedger('docx')}>
              <View style={styles.sheetIcon}>
                <Feather name="file" size={19} color={PRIMARY_DEEP} />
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
            <View style={styles.sheetHandle} />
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
  container: { flex: 1, backgroundColor: LIGHT_THEME.background },
  scroll: { flex: 1 },
  contentMax: { width: '100%', maxWidth: 448, alignSelf: 'center', paddingHorizontal: 20 },

  /* 头部 */
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  greeting: { fontSize: 24, fontWeight: '800', color: TEXT_MAIN, letterSpacing: 0.3 },
  subtitle: { fontSize: 13, color: TEXT_MUTED, marginTop: 4 },

  /* 汇总卡 */
  summaryCard: {
    borderRadius: RADIUS.lg,
    padding: 20,
    ...SHADOW.float,
  },
  summaryTop: { flexDirection: 'row', alignItems: 'center' },
  summaryCell: { flex: 1 },
  summaryCellDivider: {
    width: 1,
    height: 34,
    backgroundColor: 'rgba(255,253,248,0.28)',
    marginHorizontal: 12,
  },
  summaryLabel: { fontSize: 12, color: 'rgba(255,253,248,0.85)', marginBottom: 6 },
  summaryValue: { fontSize: 22, fontWeight: '800', color: '#fffdf8', fontVariant: ['tabular-nums'] },
  summaryHr: { height: 1, backgroundColor: 'rgba(255,253,248,0.22)', marginVertical: 16 },
  summaryBottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  balanceLabel: { fontSize: 13, color: 'rgba(255,253,248,0.88)' },
  balanceValue: {
    fontSize: 26,
    fontWeight: '800',
    color: '#fffdf8',
    fontVariant: ['tabular-nums'],
  },

  /* 记一笔 */
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PRIMARY_SOFT,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#e7d5bd',
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginTop: 16,
  },
  addBtnIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fffdf8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { flex: 1, fontSize: 17, fontWeight: '800', color: PRIMARY_DEEP },

  /* 预算卡 */
  budgetCard: { marginTop: 16, padding: 18 },
  budgetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  budgetTitle: { fontSize: 15, fontWeight: '700', color: TEXT_MAIN },
  budgetPct: { fontSize: 15, fontWeight: '800', color: PRIMARY },
  budgetFoot: { flexDirection: 'row', justifyContent: 'space-between' },
  budgetFootText: { fontSize: 12, color: TEXT_MUTED },
  budgetWarn: { fontSize: 12, color: LIGHT_THEME.danger, marginTop: 8 },

  /* 账目列表 */
  countText: { fontSize: 13, color: TEXT_MUTED },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: RADIUS.sm,
  },
  recordEmojiWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: PRIMARY_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordEmoji: { fontSize: 20 },
  recordInfo: { flex: 1 },
  recordName: { fontSize: 15, fontWeight: '600', color: TEXT_MAIN },
  recordMeta: { fontSize: 12, color: TEXT_MUTED, marginTop: 3 },
  recordAmount: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  rowDivider: { height: 1, backgroundColor: BORDER, marginLeft: 64 },

  /* 入口网格 */
  entryGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },

  /* 底部弹层 */
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(62, 46, 32, 0.35)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: SURFACE,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    padding: 20,
    paddingBottom: 24,
    maxWidth: 488,
    width: '100%',
    alignSelf: 'center',
    maxHeight: '88%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: BORDER,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: TEXT_MAIN, marginBottom: 6 },
  sheetSubtitle: { fontSize: 13, color: TEXT_MUTED, lineHeight: 20, marginBottom: 14 },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  sheetIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: PRIMARY_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionText: { flex: 1 },
  sheetOptionTitle: { fontSize: 15, fontWeight: '700', color: TEXT_MAIN },
  sheetOptionDesc: { fontSize: 12, color: TEXT_MUTED, marginTop: 2 },
  templateLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 12 },
  templateLinkText: { fontSize: 12, color: TEXT_MUTED, flex: 1 },
  sheetCancel: {
    height: 48,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  sheetCancelText: { fontSize: 15, fontWeight: '700', color: TEXT_MUTED },

  /* 导入确认 */
  importScroll: { maxHeight: 420 },
  importMapped: { fontSize: 12, color: TEXT_MUTED, marginBottom: 10 },
  importSummary: {
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderRadius: RADIUS.sm,
    padding: 14,
    marginBottom: 14,
  },
  importSummaryMain: { fontSize: 15, fontWeight: '700', color: TEXT_MAIN },
  importSummarySub: { fontSize: 12, color: TEXT_MUTED, marginTop: 4 },
  importSummaryWarn: { fontSize: 12, color: LIGHT_THEME.warning, marginTop: 4 },
  importLabel: { fontSize: 13, fontWeight: '700', color: TEXT_MAIN, marginTop: 10, marginBottom: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: PRIMARY_SOFT,
  },
  chipText: { fontSize: 12, color: PRIMARY_DEEP, fontWeight: '600' },
  previewBox: {
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderRadius: RADIUS.sm,
    padding: 12,
  },
  previewRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 8 },
  previewRowBorder: { borderTopWidth: 1, borderTopColor: BORDER },
  previewDate: { fontSize: 12, color: TEXT_MUTED, width: 76 },
  previewCat: { flex: 1, fontSize: 12, color: TEXT_MAIN },
  previewAmount: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  importBtn: {
    height: 50,
    borderRadius: RADIUS.sm,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  importBtnText: { fontSize: 15, fontWeight: '700', color: '#fffdf8' },
  importBtnDanger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: LIGHT_THEME.danger },
  importBtnDangerText: { color: LIGHT_THEME.danger },
});
