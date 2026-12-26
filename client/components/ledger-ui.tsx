import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BarChart } from 'react-native-gifted-charts';
import { formatMoney } from '@/utils/ledgerStats';
import { LIGHT_THEME, RADIUS, SHADOW, CONTENT_MAX_WIDTH } from '@/utils/theme';

/* ------------------------- 原木奶油风记账令牌 ------------------------- */
export const WOOD_BG = LIGHT_THEME.background;   // 页面底色 #fbf6ee
export const WOOD_SHADOW = '#b07b4f';            // 暖棕阴影
export const TEXT_MAIN = LIGHT_THEME.foreground; // #3e2e20
export const TEXT_MUTED = LIGHT_THEME.muted;     // #9a8674
export const EXPENSE_COLOR = LIGHT_THEME.foreground; // 支出：深色
export const INCOME_COLOR = LIGHT_THEME.success;     // 收入：绿色
export const PRIMARY = LIGHT_THEME.primary;
export const PRIMARY_DEEP = LIGHT_THEME.primaryDeep;
export const PRIMARY_SOFT = LIGHT_THEME.primarySoft;
export const BORDER = LIGHT_THEME.border;
export const SURFACE = LIGHT_THEME.surface;

/**
 * 记账页面通用容器：奶油底 + 内容最宽 448px 居中
 * 页面使用原生 Stack Header 时无需额外安全区
 */
export const LedgerPage: React.FC<{
  children: React.ReactNode;
  contentContainerStyle?: object;
}> = ({ children, contentContainerStyle }) => (
  <View style={styles.page}>
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[{ padding: 20, paddingBottom: 40 }, contentContainerStyle]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.contentMax}>{children}</View>
    </ScrollView>
  </View>
);

/** 卡片（原木奶油风统一卡片：卡片面 #fffdf8 + 1px 边框 + 柔和暖色阴影） */
export const Card: React.FC<{
  children: React.ReactNode;
  style?: object;
  padding?: number;
}> = ({ children, style, padding = 18 }) => (
  <View style={[styles.card, { padding }, style]}>{children}</View>
);

/** 金额文本（带符号与颜色） */
export const AmountText: React.FC<{
  value: number;
  type?: 'income' | 'expense' | 'balance';
  showSign?: boolean;
  style?: object;
  strong?: boolean;
  color?: string;
}> = ({ value, type = 'balance', showSign = true, style, strong, color: overrideColor }) => {
  const color = overrideColor
    || (type === 'income' ? INCOME_COLOR : type === 'expense' ? EXPENSE_COLOR : TEXT_MAIN);
  const sign =
    showSign ? (value > 0 ? '+' : value < 0 ? '-' : '') : '';
  return (
    <Text
      style={[
        { color, fontWeight: strong ? '800' : '600', fontVariant: ['tabular-nums'] },
        style,
      ]}
    >
      {sign}¥{formatMoney(Math.abs(value))}
    </Text>
  );
};

/** 分类图标胶囊 */
export const CategoryChip: React.FC<{
  icon: string;
  color: string;
  size?: number;
  emoji?: string;
}> = ({ icon, color, size = 38, emoji }) => (
  <View
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: PRIMARY_SOFT,
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    {emoji ? (
      <Text style={{ fontSize: size * 0.5 }}>{emoji}</Text>
    ) : (
      <Feather name={icon as any} size={size * 0.5} color={color || PRIMARY_DEEP} />
    )}
  </View>
);

/** 空状态 */
export const EmptyState: React.FC<{
  icon?: string;
  text: string;
  hint?: string;
}> = ({ icon = 'inbox', text, hint }) => (
  <View style={styles.empty}>
    <View style={styles.emptyIcon}>
      <Feather name={icon as any} size={28} color={PRIMARY} />
    </View>
    <Text style={styles.emptyText}>{text}</Text>
    {hint ? <Text style={styles.emptyHint}>{hint}</Text> : null}
  </View>
);

/** 区块标题 */
export const SectionTitle: React.FC<{
  children: React.ReactNode;
  right?: React.ReactNode;
}> = ({ children, right }) => (
  <View style={styles.sectionTitleRow}>
    <Text style={styles.sectionTitle}>{children}</Text>
    {right}
  </View>
);

/** 功能入口小卡（2列网格） */
export const EntryCard: React.FC<{
  icon: string;
  label: string;
  accent: string;
  onPress: () => void;
}> = ({ icon, label, accent, onPress }) => (
  <TouchableOpacity style={styles.entryCard} activeOpacity={0.75} onPress={onPress}>
    <View style={[styles.entryIcon, { backgroundColor: PRIMARY_SOFT }]}>
      <Feather name={icon as any} size={19} color={accent || PRIMARY} />
    </View>
    <Text style={styles.entryLabel} numberOfLines={1}>{label}</Text>
    <Feather name="chevron-right" size={16} color={TEXT_MUTED} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: WOOD_BG },
  contentMax: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
  card: {
    backgroundColor: SURFACE,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: BORDER,
    ...SHADOW.card,
  },
  empty: { alignItems: 'center', paddingVertical: 34 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: PRIMARY_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyText: { fontSize: 15, fontWeight: '600', color: TEXT_MAIN, marginBottom: 4 },
  emptyHint: { fontSize: 13, color: TEXT_MUTED, textAlign: 'center' },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    marginTop: 20,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: TEXT_MAIN, letterSpacing: 0.3 },
  entryCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SURFACE,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 12,
    gap: 10,
    ...SHADOW.card,
  },
  entryIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: TEXT_MAIN },
});

/**
 * 消费分类柱状图：展示各分类支出金额高低
 * 配色延续原木奶油暖色系（由各分类 color 提供）
 */
export const CatBarChart: React.FC<{
  data: Array<{ name: string; value: number; color: string }>;
  height?: number;
}> = ({ data, height = 180 }) => {
  const [width, setWidth] = useState(0);
  const items = data.slice(0, 8).map(c => ({
    value: Math.round(c.value * 100) / 100,
    label: c.name,
    frontColor: c.color,
  }));
  if (items.length === 0) return null;
  const maxV = Math.max(...items.map(i => i.value), 1);
  const chartMax = Math.max(Math.ceil((maxV * 1.25) / 10) * 10, 10);
  return (
    <View
      style={{ width: '100%' }}
      onLayout={e => {
        const w = e.nativeEvent.layout.width;
        if (w > 0) setWidth(w);
      }}
    >
      {width > 0 && (
        <BarChart
          data={items}
          width={width}
          height={height}
          barWidth={Math.max(18, Math.min(36, Math.floor((width - 48) / items.length - 12)))}
          spacing={12}
          initialSpacing={12}
          endSpacing={12}
          maxValue={chartMax}
          noOfSections={4}
          yAxisThickness={0}
          xAxisThickness={1}
          xAxisColor="#eadcc8"
          rulesColor="#f0e4d3"
          barBorderTopLeftRadius={6}
          barBorderTopRightRadius={6}
          yAxisTextStyle={{ color: TEXT_MUTED, fontSize: 10 }}
          xAxisLabelTextStyle={{ color: TEXT_MAIN, fontSize: 10, fontWeight: '600' }}
          isAnimated
        />
      )}
    </View>
  );
};
