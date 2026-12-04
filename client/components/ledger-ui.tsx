import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ImageBackground,
  TouchableOpacity,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BarChart } from 'react-native-gifted-charts';
import { formatMoney } from '@/utils/ledgerStats';

export const WOOD_BG = '#F3E7D5';
export const WOOD_SHADOW = '#6B4A2E';
export const TEXT_MAIN = '#5D4E37';
export const TEXT_MUTED = '#A89B8C';
export const EXPENSE_COLOR = '#C96F4E';
export const INCOME_COLOR = '#5F9E6F';

const woodLight = require('@/assets/wood-light.jpeg');

/**
 * 记账页面通用容器：木纹背景 + 奶油遮罩 + 滚动区
 * 页面使用原生 Stack Header 时无需额外安全区
 */
export const LedgerPage: React.FC<{
  children: React.ReactNode;
  contentContainerStyle?: object;
}> = ({ children, contentContainerStyle }) => (
  <View style={styles.page}>
    <ImageBackground
      source={woodLight}
      style={StyleSheet.absoluteFill as any}
      imageStyle={{ opacity: 0.9 }}
      resizeMode="cover"
    >
      <View style={styles.veil}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[{ padding: 20, paddingBottom: 40 }, contentContainerStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </View>
    </ImageBackground>
  </View>
);

/** 纯白大圆角卡片（木纹奶油风统一卡片） */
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
}> = ({ icon, color, size = 38 }) => (
  <View
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: color + '1F',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <Feather name={icon as any} size={size * 0.5} color={color} />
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
      <Feather name={icon as any} size={30} color="#B8AB9C" />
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
    <View style={[styles.entryIcon, { backgroundColor: accent + '1F' }]}>
      <Feather name={icon as any} size={20} color={accent} />
    </View>
    <Text style={styles.entryLabel}>{label}</Text>
    <Feather name="chevron-right" size={16} color={TEXT_MUTED} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: WOOD_BG },
  veil: { flex: 1, backgroundColor: 'rgba(255,250,240,0.30)' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 2,
  },
  empty: { alignItems: 'center', paddingVertical: 36 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F3EDE3',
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
    marginTop: 6,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: TEXT_MAIN, letterSpacing: 0.5 },
  entryCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 12,
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
    gap: 10,
  },
  entryIcon: {
    width: 40,
    height: 40,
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
          xAxisColor="#E7DCCB"
          rulesColor="#EFE7DA"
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