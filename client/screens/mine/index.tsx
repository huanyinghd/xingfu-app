import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Toast from 'react-native-toast-message';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import {
  CreamCard,
  CreamButton,
  CreamInput,
  MenuRow,
  BottomSheet,
  BottomNav,
} from '@/components/cream';
import { TEXT_MAIN, TEXT_MUTED, PRIMARY_DEEP, BORDER } from '@/components/ledger-ui';
import { ledger, ledgerBudget, LedgerRecord } from '@/utils/storage';
import { exportLedgerRecords, LedgerExportFormat } from '@/utils/ledgerExport';
import { formatMoney } from '@/utils/ledgerStats';
import { LIGHT_THEME, CONTENT_MAX_WIDTH } from '@/utils/theme';

const APP_VERSION = '1.1.7';

export default function MineScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();

  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [budget, setBudget] = useState(3000);
  const [budgetSheet, setBudgetSheet] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [exportSheet, setExportSheet] = useState(false);
  const [aboutSheet, setAboutSheet] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [all, budgetValue] = await Promise.all([ledger.getAll(), ledgerBudget.get()]);
    setRecords(all);
    setBudget(budgetValue);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const dayCount = new Set(records.map(r => r.date)).size;
  const recordCount = records.length;

  const openBudgetSheet = () => {
    setBudgetInput(String(budget));
    setBudgetSheet(true);
  };

  const saveBudget = async () => {
    const value = Number(budgetInput);
    if (!Number.isFinite(value) || value <= 0) {
      Toast.show({ type: 'error', text1: '请输入大于 0 的预算金额', position: 'top' });
      return;
    }
    await ledgerBudget.set(Math.round(value * 100) / 100);
    setBudget(Math.round(value * 100) / 100);
    setBudgetSheet(false);
    Toast.show({ type: 'success', text1: '预算已更新', position: 'top' });
  };

  const handleExport = async (format: LedgerExportFormat) => {
    if (busy) return;
    setBusy(true);
    setExportSheet(false);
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

  return (
    <View style={styles.page}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 110 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentMax}>
          <Text style={styles.pageTitle}>我的</Text>

          {/* 头像 + 昵称 */}
          <CreamCard style={styles.profileCard}>
            <LinearGradient
              colors={['#c9945f', '#a5713f']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatar}
            >
              <Feather name="user" size={28} color="#fffdf8" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={styles.nickname}>星海居民</Text>
              <Text style={styles.signature}>把每一笔生活，都记在岛上</Text>
            </View>
          </CreamCard>

          {/* 记账天数 / 累计笔数 */}
          <CreamCard style={styles.statCard}>
            <View style={styles.statRow}>
              <View style={styles.statCell}>
                <Text style={styles.statValue}>{dayCount}</Text>
                <Text style={styles.statLabel}>记账天数</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCell}>
                <Text style={styles.statValue}>{recordCount}</Text>
                <Text style={styles.statLabel}>累计笔数</Text>
              </View>
            </View>
          </CreamCard>

          {/* 设置菜单 */}
          <Text style={styles.sectionTitle}>设置</Text>
          <CreamCard style={{ paddingVertical: 4, paddingHorizontal: 14 }}>
            <MenuRow
              icon="target"
              label="预算设置"
              desc={`每月预算 ¥${formatMoney(budget)}`}
              onPress={openBudgetSheet}
            />
            <MenuRow
              icon="tag"
              label="记账分类管理"
              desc="自定义分类与图标"
              onPress={() => router.push('/ledger-categories')}
            />
            <MenuRow
              icon="download"
              label="数据导出"
              desc="Excel / CSV / 文本 / Word"
              onPress={() => setExportSheet(true)}
            />
            <MenuRow
              icon="info"
              label="关于星海之岛"
              desc={`版本 ${APP_VERSION}`}
              onPress={() => setAboutSheet(true)}
              last
            />
          </CreamCard>
        </View>
      </ScrollView>

      <BottomNav active="mine" />

      {/* 预算设置 */}
      <BottomSheet
        visible={budgetSheet}
        onClose={() => setBudgetSheet(false)}
        title="预算设置"
        subtitle="设置每月支出预算，首页会显示预算使用进度"
        showCancel={false}
      >
        <CreamInput
          value={budgetInput}
          onChangeText={t => setBudgetInput(t.replace(/[^0-9.]/g, ''))}
          placeholder="请输入每月预算金额"
          keyboardType="decimal-pad"
          containerStyle={{ marginBottom: 14 }}
        />
        <CreamButton title="保存预算" onPress={saveBudget} />
      </BottomSheet>

      {/* 数据导出 */}
      <BottomSheet
        visible={exportSheet}
        onClose={() => setExportSheet(false)}
        title="数据导出"
        subtitle="选择导出格式，导出后可分享到微信、网盘或保存到手机/电脑"
      >
        <CreamButton
          title="Excel 表格（.xlsx）"
          variant="secondary"
          icon="grid"
          onPress={() => handleExport('xlsx')}
          style={{ marginBottom: 10 }}
        />
        <CreamButton
          title="CSV 表格（.csv）"
          variant="secondary"
          icon="file-text"
          onPress={() => handleExport('csv')}
          style={{ marginBottom: 10 }}
        />
        <CreamButton
          title="纯文本（.txt）"
          variant="secondary"
          icon="align-left"
          onPress={() => handleExport('txt')}
          style={{ marginBottom: 10 }}
        />
        <CreamButton
          title="Word 文档（.docx）"
          variant="secondary"
          icon="file"
          onPress={() => handleExport('docx')}
        />
      </BottomSheet>

      {/* 关于 */}
      <BottomSheet
        visible={aboutSheet}
        onClose={() => setAboutSheet(false)}
        title="关于星海之岛"
        subtitle={`版本 ${APP_VERSION}`}
      >
        <Text style={styles.aboutText}>
          星海之岛是一个安静的个人生活空间：记账、笔记、待办、灵感与日历，都收在同一座岛上。
          {'\n\n'}
          记账模块支持分类统计、月度/季度/年度汇总，以及 CSV / Excel 表格的导入与导出。
        </Text>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: LIGHT_THEME.background },
  contentMax: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  pageTitle: { fontSize: 24, fontWeight: '800', color: TEXT_MAIN, marginBottom: 16 },

  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nickname: { fontSize: 18, fontWeight: '800', color: TEXT_MAIN },
  signature: { fontSize: 13, color: TEXT_MUTED, marginTop: 5 },

  statCard: { marginTop: 14, paddingVertical: 18 },
  statRow: { flexDirection: 'row', alignItems: 'center' },
  statCell: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, height: 34, backgroundColor: BORDER },
  statValue: {
    fontSize: 26,
    fontWeight: '800',
    color: PRIMARY_DEEP,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { fontSize: 12, color: TEXT_MUTED, marginTop: 6 },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXT_MAIN,
    marginTop: 22,
    marginBottom: 12,
    letterSpacing: 0.3,
  },
  aboutText: { fontSize: 14, lineHeight: 22, color: TEXT_MUTED },
});
