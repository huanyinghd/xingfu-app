import React, { useEffect, useMemo } from 'react';
import { StyleProp, ViewStyle, useWindowDimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/**
 * 静态星海：用 SVG 画一层星点 + 整体呼吸闪烁。
 * 纯 JS 绘制，不依赖 WebGL，性能开销极低。
 */

const STAR_COLORS = ['#d7e8ff', '#a9c8ff', '#c9b6ff', '#ffd6ec', '#bff5e2'];

type Star = { x: number; y: number; r: number; o: number; c: string };

type StarFieldProps = {
  style?: StyleProp<ViewStyle>;
  count?: number;
};

export default function StarField({ style, count = 170 }: StarFieldProps) {
  const { width, height } = useWindowDimensions();

  const stars = useMemo<Star[]>(() => {
    const list: Star[] = [];
    for (let i = 0; i < count; i += 1) {
      list.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.5 + Math.random() * 1.5,
        o: 0.18 + Math.random() * 0.62,
        c: STAR_COLORS[i % STAR_COLORS.length],
      });
    }
    return list;
  }, [count, width, height]);

  const breathe = useSharedValue(1);

  useEffect(() => {
    breathe.value = withRepeat(
      withTiming(0.72, { duration: 2600, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [breathe]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: breathe.value }));

  return (
    <Animated.View style={[style, animatedStyle]} pointerEvents="none">
      <Svg width={width} height={height}>
        {stars.map((s, i) => (
          <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.c} opacity={s.o} />
        ))}
      </Svg>
    </Animated.View>
  );
}
