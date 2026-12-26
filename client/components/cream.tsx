import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  TextInputProps,
  Modal,
  Platform,
  ActivityIndicator,
  Switch,
  ScrollView,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LIGHT_THEME, RADIUS, SHADOW, CONTENT_MAX_WIDTH } from '@/utils/theme';
import { useSafeRouter } from '@/hooks/useSafeRouter';

/**
 * 原木奶油风统一组件库
 * 令牌：主色 #b07b4f / 深主色 #8a5a35 / 浅主色 #f3e6d3 / 暖橘 #e8a05c
 *      背景 #fbf6ee / 卡片 #fffdf8 / 次级面 #f6edde / 文字 #3e2e20 / 次要文字 #9a8674
 *      边框 #eadcc8 / 焦点 #c98a4b / 成功 #7b9e6b / 危险 #c96f5b
 */
const C = LIGHT_THEME;

/* ------------------------------ 页面容器 ------------------------------ */

/** 页面外壳：奶油底 + 内容区最宽 448px 居中 + 可选滚动 */
export const PageShell: React.FC<{
  children: React.ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** 底部预留高度（给底部 Tab 让位） */
  bottomPadding?: number;
}> = ({ children, scroll = true, contentStyle, bottomPadding = 24 }) => {
  const insets = useSafeAreaInsets();
  const inner = (
    <View style={[{ width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' }, contentStyle]}>
      {children}
    </View>
  );
  if (!scroll) {
    return (
      <View style={styles.page}>
        <View style={{ flex: 1, paddingHorizontal: 20, paddingBottom: bottomPadding + insets.bottom }}>{inner}</View>
      </View>
    );
  }
  return (
    <View style={styles.page}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: bottomPadding + insets.bottom,
          flexGrow: 1,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {inner}
      </ScrollView>
    </View>
  );
};

/* ------------------------------ 卡片 ------------------------------ */

export const CreamCard: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
  /** 无阴影（用于嵌套卡片） */
  flat?: boolean;
}> = ({ children, style, padding = 20, flat }) => (
  <View
    style={[
      styles.card,
      { padding },
      flat && { shadowOpacity: 0, elevation: 0, backgroundColor: C.surfaceElevated, borderColor: 'transparent' },
      style,
    ]}
  >
    {children}
  </View>
);

/* ------------------------------ 按钮 ------------------------------ */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export const CreamButton: React.FC<{
  title?: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  small?: boolean;
}> = ({ title, onPress, variant = 'primary', icon, loading, disabled, style, textStyle, small }) => {
  const bg = {
    primary: C.primary,
    secondary: C.primarySoft,
    ghost: 'transparent',
    danger: C.danger,
  }[variant];
  const fg = {
    primary: '#fffdf8',
    secondary: C.primaryDeep,
    ghost: C.foreground,
    danger: '#fffdf8',
  }[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg },
        variant === 'ghost' && { borderWidth: 1, borderColor: C.border },
        variant === 'primary' && SHADOW.card,
        isDisabled && { opacity: 0.5 },
        pressed && !isDisabled && { transform: [{ scale: 0.98 }], opacity: 0.9 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon ? <Feather name={icon as any} size={small ? 15 : 18} color={fg} /> : null}
          {title ? (
            <Text style={[{ color: fg, fontSize: small ? 13 : 16, fontWeight: '700' }, textStyle]}>{title}</Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
};

/** 圆形图标按钮 */
export const IconButton: React.FC<{
  icon: string;
  onPress?: () => void;
  active?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
  color?: string;
}> = ({ icon, onPress, active, size = 40, style, color }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      styles.iconBtn,
      {
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: active ? C.primarySoft : C.surface,
      },
      pressed && { opacity: 0.85, transform: [{ scale: 0.96 }] },
      style,
    ]}
  >
    <Feather name={icon as any} size={Math.round(size * 0.45)} color={color || (active ? C.primaryDeep : C.muted)} />
  </Pressable>
);

/* ------------------------------ 输入框 ------------------------------ */

export const CreamInput: React.FC<
  TextInputProps & {
    containerStyle?: StyleProp<ViewStyle>;
    icon?: string;
  }
> = ({ containerStyle, icon, style, ...rest }) => {
  const [focused, setFocused] = React.useState(false);
  return (
    <View
      style={[
        styles.inputWrap,
        focused && { borderColor: C.focus, backgroundColor: C.surface },
        containerStyle,
      ]}
    >
      {icon ? <Feather name={icon as any} size={16} color={C.muted} /> : null}
      <TextInput
        {...rest}
        placeholderTextColor={C.muted}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[styles.input, style]}
      />
    </View>
  );
};

/* ------------------------------ chip ------------------------------ */

export const Chip: React.FC<{
  label: string;
  active?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}> = ({ label, active, onPress, style }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      styles.chip,
      active && { backgroundColor: C.primarySoft, borderColor: C.primary },
      pressed && { opacity: 0.85 },
      style,
    ]}
  >
    <Text style={[styles.chipText, active && { color: C.primaryDeep, fontWeight: '700' }]}>{label}</Text>
  </Pressable>
);

/* ------------------------------ 开关 ------------------------------ */

export const CreamSwitch: React.FC<{
  value: boolean;
  onValueChange: (v: boolean) => void;
}> = ({ value, onValueChange }) => (
  <Switch
    value={value}
    onValueChange={onValueChange}
    trackColor={{ false: C.border, true: C.primarySoft }}
    thumbColor={value ? C.primary : '#fffdf8'}
    ios_backgroundColor={C.border}
  />
);

/* ------------------------------ 分段控件 ------------------------------ */

export const Segmented: React.FC<{
  options: Array<{ label: string; value: string }>;
  value: string;
  onChange: (v: string) => void;
  style?: StyleProp<ViewStyle>;
}> = ({ options, value, onChange, style }) => (
  <View style={[styles.segment, style]}>
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <Pressable
          key={opt.value}
          onPress={() => onChange(opt.value)}
          style={[styles.segmentItem, active && styles.segmentItemActive]}
        >
          <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{opt.label}</Text>
        </Pressable>
      );
    })}
  </View>
);

/* ------------------------------ 进度条 ------------------------------ */

export const ProgressBar: React.FC<{
  percent: number;
  color?: string;
  trackColor?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ percent, color = C.primary, trackColor = C.surfaceElevated, height = 8, style }) => {
  const safe = Math.min(Math.max(Number.isFinite(percent) ? percent : 0, 0), 100);
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: trackColor, overflow: 'hidden' }, style]}>
      <View style={{ width: `${safe}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
};

/* ------------------------------ 空状态 ------------------------------ */

export const EmptyBlock: React.FC<{
  icon?: string;
  text: string;
  hint?: string;
}> = ({ icon = 'inbox', text, hint }) => (
  <View style={{ alignItems: 'center', paddingVertical: 32 }}>
    <View style={styles.emptyIcon}>
      <Feather name={icon as any} size={26} color={C.primary} />
    </View>
    <Text style={{ fontSize: 15, fontWeight: '600', color: C.foreground, marginBottom: 4 }}>{text}</Text>
    {hint ? <Text style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>{hint}</Text> : null}
  </View>
);

/* ------------------------------ 区块标题 ------------------------------ */

export const SectionHeading: React.FC<{
  children: React.ReactNode;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ children, right, style }) => (
  <View style={[styles.sectionRow, style]}>
    <Text style={styles.sectionText}>{children}</Text>
    {right}
  </View>
);

/* ------------------------------ 底部弹层 ------------------------------ */

export const BottomSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children?: React.ReactNode;
  /** 是否展示取消按钮 */
  showCancel?: boolean;
}> = ({ visible, onClose, title, subtitle, children, showCancel = true }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.sheetBackdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheetCard, { paddingBottom: insets.bottom + 16 }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.sheetHandle} />
          {title ? <Text style={styles.sheetTitle}>{title}</Text> : null}
          {subtitle ? <Text style={styles.sheetSubtitle}>{subtitle}</Text> : null}
          <ScrollView
            style={{ maxHeight: 460 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {showCancel ? (
            <CreamButton title="取消" variant="ghost" onPress={onClose} style={{ marginTop: 12 }} />
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

/* ------------------------------ 菜单行 ------------------------------ */

export const MenuRow: React.FC<{
  icon: string;
  label: string;
  desc?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  last?: boolean;
}> = ({ icon, label, desc, right, onPress, last }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      styles.menuRow,
      !last && { borderBottomWidth: 1, borderBottomColor: C.border },
      pressed && { backgroundColor: C.surfaceElevated },
    ]}
  >
    <View style={styles.menuIcon}>
      <Feather name={icon as any} size={18} color={C.primaryDeep} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 15, fontWeight: '600', color: C.foreground }}>{label}</Text>
      {desc ? <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{desc}</Text> : null}
    </View>
    {right ?? <Feather name="chevron-right" size={18} color={C.muted} />}
  </Pressable>
);

/* ------------------------------ 底部 Tab ------------------------------ */

const TABS: Array<{ key: string; label: string; icon: string; route: string }> = [
  { key: 'home', label: '首页', icon: 'home', route: '/ledger' },
  { key: 'stats', label: '统计', icon: 'bar-chart-2', route: '/ledger-stats' },
  { key: 'mine', label: '我的', icon: 'user', route: '/mine' },
];

/** 底部 3 个 Tab（首页 / 统计 / 我的） */
export const BottomNav: React.FC<{ active: 'home' | 'stats' | 'mine' }> = ({ active }) => {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  return (
    <View style={[styles.navWrap, { paddingBottom: insets.bottom > 0 ? insets.bottom : 10 }]}>
      <View style={styles.navInner}>
        {TABS.map((t) => {
          const isActive = t.key === active;
          return (
            <Pressable
              key={t.key}
              style={styles.navItem}
              onPress={() => {
                if (!isActive) router.replace(t.route);
              }}
            >
              <View style={[styles.navIconWrap, isActive && { backgroundColor: C.primarySoft }]}>
                <Feather name={t.icon as any} size={19} color={isActive ? C.primary : C.muted} />
              </View>
              <Text style={[styles.navLabel, isActive && { color: C.primary, fontWeight: '700' }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

/* ------------------------------ 样式 ------------------------------ */

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.background },

  card: {
    backgroundColor: C.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: C.border,
    ...SHADOW.card,
  },

  btn: {
    height: 52,
    borderRadius: RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  btnSmall: { height: 38, paddingHorizontal: 14, borderRadius: 10 },

  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },

  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.surfaceElevated,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 14,
    minHeight: 50,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: C.foreground,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
  },

  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: C.surfaceElevated,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipText: { fontSize: 13, color: C.muted, fontWeight: '600' },

  segment: {
    flexDirection: 'row',
    backgroundColor: C.surfaceElevated,
    borderRadius: RADIUS.sm,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentItemActive: { backgroundColor: C.primary, ...SHADOW.card },
  segmentText: { fontSize: 14, fontWeight: '600', color: C.muted },
  segmentTextActive: { color: '#fffdf8', fontWeight: '700' },

  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },

  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 12,
  },
  sectionText: { fontSize: 16, fontWeight: '700', color: C.foreground, letterSpacing: 0.3 },

  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(62, 46, 32, 0.35)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: C.surface,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxWidth: CONTENT_MAX_WIDTH + 40,
    width: '100%',
    alignSelf: 'center',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: C.foreground, marginBottom: 6 },
  sheetSubtitle: { fontSize: 13, color: C.muted, marginBottom: 14, lineHeight: 20 },

  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  navWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 8,
    ...SHADOW.card,
  },
  navInner: {
    flexDirection: 'row',
    maxWidth: CONTENT_MAX_WIDTH,
    width: '100%',
    alignSelf: 'center',
    justifyContent: 'space-around',
  },
  navItem: { alignItems: 'center', justifyContent: 'center', flex: 1, gap: 3 },
  navIconWrap: {
    width: 44,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navLabel: { fontSize: 11, color: C.muted, fontWeight: '600' },
});
