import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { View, StyleSheet } from 'react-native';

/**
 * 全局「护眼模式」上下文
 * - 手动开关，不随时间变化。
 * - 开启后在屏幕最上层叠加一层暖黄滤光（降低蓝光、变暗变暖），
 *   pointerEvents="none" 保证不拦截任何触摸操作。
 */
interface EyeCareValue {
  isEyeCare: boolean;
  toggle: () => void;
  setEyeCare: (v: boolean) => void;
}

const EyeCareContext = createContext<EyeCareValue>({
  isEyeCare: false,
  toggle: () => {},
  setEyeCare: () => {},
});

export const useEyeCare = () => useContext(EyeCareContext);

/** 暗黄护眼叠加层（全局，放在根布局最上层） */
export function EyeCareOverlay() {
  const { isEyeCare } = useContext(EyeCareContext);
  if (!isEyeCare) return null;
  return <View pointerEvents="none" style={styles.overlay} />;
}

export function EyeCareProvider({ children }: { children: ReactNode }) {
  const [isEyeCare, setEyeCare] = useState(false);

  const value = useMemo<EyeCareValue>(
    () => ({
      isEyeCare,
      setEyeCare,
      toggle: () => setEyeCare(v => !v),
    }),
    [isEyeCare]
  );

  return (
    <EyeCareContext.Provider value={value}>
      {children}
      <EyeCareOverlay />
    </EyeCareContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    // 暗 + 黄：降低蓝光、屏幕整体变暗变暖
    backgroundColor: 'rgba(140, 90, 25, 0.36)',
    zIndex: 9999,
    elevation: 9999,
  },
});