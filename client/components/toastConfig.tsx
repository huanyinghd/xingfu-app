import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ToastConfig, ToastConfigParams } from 'react-native-toast-message';
import { Feather } from '@expo/vector-icons';
import { LIGHT_THEME, RADIUS, SHADOW } from '@/utils/theme';

const C = LIGHT_THEME;

/** 原木奶油风 toast：奶油白卡 + 暖色细边 + 语义图标 */
const CreamToast: React.FC<ToastConfigParams<unknown> & { tone: 'success' | 'error' | 'info' }> = ({
  text1,
  text2,
  tone,
}) => {
  const toneColor = tone === 'success' ? C.success : tone === 'error' ? C.danger : C.primary;
  const icon = tone === 'success' ? 'check-circle' : tone === 'error' ? 'alert-circle' : 'info';

  return (
    <View style={styles.wrap}>
      <View style={[styles.iconWrap, { backgroundColor: C.primarySoft }]}>
        <Feather name={icon as any} size={18} color={toneColor} />
      </View>
      <View style={{ flex: 1 }}>
        {text1 ? (
          <Text style={styles.title} numberOfLines={2}>
            {text1}
          </Text>
        ) : null}
        {text2 ? (
          <Text style={styles.desc} numberOfLines={2}>
            {text2}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

export const toastConfig: ToastConfig = {
  success: (props) => <CreamToast {...props} tone="success" />,
  error: (props) => <CreamToast {...props} tone="error" />,
  info: (props) => <CreamToast {...props} tone="info" />,
};

const styles = StyleSheet.create({
  wrap: {
    width: '92%',
    maxWidth: 448,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 12,
    paddingHorizontal: 14,
    ...SHADOW.card,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 14, fontWeight: '700', color: C.foreground },
  desc: { fontSize: 12, color: C.muted, marginTop: 2 },
});
