import React from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { LIGHT_THEME } from '@/utils/theme';

/**
 * 星海之岛统一 UI 组件库 —— 原木奶油风
 * 全部颜色取自 LIGHT_THEME（与 global.css 令牌一致），禁止硬编码冷色。
 */

type PressableScaleProps = React.ComponentProps<typeof Pressable> & {
  style?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
};

/** 统一按压反馈：scale 0.98 + 透明度 0.88 */
export function PressableScale({ style, pressedStyle, ...rest }: PressableScaleProps) {
  return (
    <Pressable
      {...rest}
      style={({ pressed }) => [
        style,
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.88 },
        pressed && pressedStyle,
      ]}
    />
  );
}

export interface AppHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  right?: React.ReactNode;
  onBack?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** 统一顶部栏：奶油白底 + 圆角返回钮（原木奶油风） */
export function AppHeader({ title, subtitle, showBack = true, right, onBack, style }: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();

  return (
    <View
      style={[
        {
          backgroundColor: LIGHT_THEME.background,
          borderBottomWidth: 1,
          borderBottomColor: LIGHT_THEME.border,
        },
        style,
      ]}
    >
      <View style={{ paddingTop: insets.top + 8, paddingBottom: 14, paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {showBack ? (
            <PressableScale
              onPress={onBack || (() => router.back())}
              style={styles.backBtn}
              hitSlop={8}
            >
              <Feather name="chevron-left" size={22} color={LIGHT_THEME.foreground} />
            </PressableScale>
          ) : null}
          <View style={{ flex: 1, marginLeft: showBack ? 10 : 0 }}>
            <Text numberOfLines={1} style={styles.appHeaderTitle}>
              {title}
            </Text>
            {subtitle ? (
              <Text numberOfLines={1} style={styles.appHeaderSub}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {right}
        </View>
      </View>
    </View>
  );
}

export interface BaseCardProps {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** 统一白色卡片：大圆角 + 暖棕柔和阴影 */
export function BaseCard({ style, children }: BaseCardProps) {
  return <View style={[styles.baseCard, style]}>{children}</View>;
}

export interface SectionTitleProps {
  title: string;
  hint?: string;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
}

/** 统一小节标题：木色竖条 + 粗标题 + 可选说明 */
export function SectionTitle({ title, hint, style, titleStyle }: SectionTitleProps) {
  return (
    <View style={[styles.sectionRow, style]}>
      <View style={styles.sectionBar} />
      <Text style={[styles.sectionTitle, titleStyle]}>{title}</Text>
      {hint ? <Text style={styles.sectionHint}>{hint}</Text> : null}
    </View>
  );
}

export interface InfoBadgeProps {
  text: string;
  color?: string;
  bg?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

/** 统一信息标签：圆角胶囊 */
export function InfoBadge({ text, color, bg, style, textStyle }: InfoBadgeProps) {
  const c = color || LIGHT_THEME.primary;
  return (
    <View style={[styles.badge, { backgroundColor: bg || `${c}1A` }, style]}>
      <Text style={[styles.badgeText, { color: c }, textStyle]}>{text}</Text>
    </View>
  );
}

export interface PrimaryButtonProps {
  title: string;
  onPress?: () => void;
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

/** 统一主按钮：圆角胶囊 + 温暖阴影 */
export function PrimaryButton({ title, onPress, color, disabled, style, textStyle }: PrimaryButtonProps) {
  const bg = disabled ? '#d8cbb8' : color || LIGHT_THEME.primary;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      style={[styles.primaryBtn, { backgroundColor: bg }, style]}
    >
      <Text style={styles.primaryBtnText}>{title}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  appHeaderBg: { width: '100%' },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: LIGHT_THEME.surface,
    borderWidth: 1,
    borderColor: LIGHT_THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appHeaderTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: LIGHT_THEME.foreground,
  },
  appHeaderSub: {
    fontSize: 12,
    color: LIGHT_THEME.muted,
    marginTop: 2,
  },
  baseCard: {
    backgroundColor: LIGHT_THEME.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: LIGHT_THEME.border,
    padding: 20,
    shadowColor: '#b07b4f',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionBar: {
    width: 4,
    height: 16,
    borderRadius: 2,
    backgroundColor: LIGHT_THEME.primary,
    marginRight: 8,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: LIGHT_THEME.foreground,
  },
  sectionHint: {
    fontSize: 12,
    color: LIGHT_THEME.muted,
    marginLeft: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  primaryBtn: {
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#b07b4f',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  primaryBtnText: {
    color: '#fffdf8',
    fontSize: 16,
    fontWeight: '700',
  },
});