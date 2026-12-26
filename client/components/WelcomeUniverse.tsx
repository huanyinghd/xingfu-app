import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const AnimatedView = Animated.View;

type Dot = { x: number; y: number; r: number; o: number };

const PARTICLE_COLORS = ['#7FE9FF', '#9FB8FF', '#C7A7FF', '#fffdf8', '#6EE7F9', '#B7C9FF'];

const MARK_SIZE = 300;
const MARK_CENTER = MARK_SIZE / 2;

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/** 背景静态星点 */
function buildStars(width: number, height: number, count: number): Dot[] {
  const stars: Dot[] = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: rand(0, width),
      y: rand(0, height),
      r: rand(0.5, 1.7),
      o: rand(0.18, 0.85),
    });
  }
  return stars;
}

/** 三条螺旋臂上的粒子，整体旋转即形成星涡 */
function buildSpiral(cx: number, cy: number, maxRadius: number, count: number): Dot[] {
  const arms = 3;
  const dots: Dot[] = [];
  for (let i = 0; i < count; i += 1) {
    const ratio = i / count;
    const radius = maxRadius * (0.1 + 0.9 * Math.pow(ratio, 0.85));
    const armAngle = (i % arms) * ((Math.PI * 2) / arms);
    const angle = armAngle + (radius / maxRadius) * 3.6 + rand(-0.16, 0.16);
    dots.push({
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius * 0.82,
      r: rand(0.8, 2.7),
      o: rand(0.25, 0.9),
    });
  }
  return dots;
}

/** 无限循环符号路径（两个对称叶） */
function buildInfinityPath(cx: number, cy: number, halfW: number, halfH: number): string {
  const lx = cx - halfW;
  const rx = cx + halfW;
  const inner = halfW * 0.52;
  return [
    `M ${cx} ${cy}`,
    `C ${cx - inner} ${cy - halfH}, ${lx} ${cy - halfH}, ${lx} ${cy}`,
    `C ${lx} ${cy + halfH}, ${cx - inner} ${cy + halfH}, ${cx} ${cy}`,
    `C ${cx + inner} ${cy - halfH}, ${rx} ${cy - halfH}, ${rx} ${cy}`,
    `C ${rx} ${cy + halfH}, ${cx + inner} ${cy + halfH}, ${cx} ${cy}`,
    'Z',
  ].join(' ');
}

type WelcomeUniverseProps = {
  onFinish: () => void;
};

export function WelcomeUniverse({ onFinish }: WelcomeUniverseProps) {
  const { width, height } = useWindowDimensions();
  const cx = width / 2;
  const cy = height / 2;

  const stars = useMemo(() => buildStars(width, height, 170), [width, height]);
  const spiral = useMemo(
    () => buildSpiral(cx, cy, Math.min(width, height) * 0.62, 130),
    [cx, cy, width, height]
  );
  const loopPath = useMemo(() => buildInfinityPath(MARK_CENTER, MARK_CENTER, 96, 46), []);

  const spin = useSharedValue(0);
  const pulse = useSharedValue(0.94);
  const glow = useSharedValue(0.55);
  const overlay = useSharedValue(0);

  const handleDone = useCallback(() => {
    onFinish();
  }, [onFinish]);

  useEffect(() => {
    spin.value = withRepeat(
      withTiming(360, { duration: 32000, easing: Easing.linear }),
      -1,
      false
    );
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.94, { duration: 1600, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    glow.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.55, { duration: 1600, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    overlay.value = withSequence(
      withTiming(1, { duration: 520, easing: Easing.out(Easing.ease) }),
      withDelay(
        2000,
        withTiming(0, { duration: 640, easing: Easing.in(Easing.ease) }, (finished) => {
          if (finished) {
            runOnJS(handleDone)();
          }
        })
      )
    );
  }, [spin, pulse, glow, overlay, handleDone]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlay.value }));
  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));
  const markStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ scale: pulse.value }],
  }));

  return (
    <AnimatedView
      style={[StyleSheet.absoluteFill, styles.root, overlayStyle]}
      pointerEvents="none"
    >
      <LinearGradient
        colors={['#04060E', '#0A1030', '#05070F']}
        locations={[0, 0.48, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* 星云 + 静态星点 */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="nebula" cx="50%" cy="46%" r="62%">
            <Stop offset="0" stopColor="#2B4BFF" stopOpacity="0.36" />
            <Stop offset="0.45" stopColor="#5A2BFF" stopOpacity="0.16" />
            <Stop offset="1" stopColor="#000010" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx={cx} cy={cy} rx={width * 0.78} ry={height * 0.36} fill="url(#nebula)" />
        {stars.map((star, index) => (
          <Circle
            key={`star-${index}`}
            cx={star.x}
            cy={star.y}
            r={star.r}
            fill="#fffdf8"
            fillOpacity={star.o}
          />
        ))}
      </Svg>

      {/* 旋转星涡粒子 */}
      <AnimatedView style={[StyleSheet.absoluteFill, spinStyle]}>
        <Svg width={width} height={height}>
          {spiral.map((dot, index) => (
            <Circle
              key={`spiral-${index}`}
              cx={dot.x}
              cy={dot.y}
              r={dot.r}
              fill={PARTICLE_COLORS[index % PARTICLE_COLORS.length]}
              fillOpacity={dot.o}
            />
          ))}
        </Svg>
      </AnimatedView>

      {/* 中央无限循环徽记 + 标题 */}
      <View style={styles.centerWrap} pointerEvents="none">
        <AnimatedView style={markStyle}>
          <Svg width={MARK_SIZE} height={MARK_SIZE}>
            <Defs>
              <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#7FE9FF" stopOpacity="0.5" />
                <Stop offset="0.55" stopColor="#4B6BFF" stopOpacity="0.16" />
                <Stop offset="1" stopColor="#000000" stopOpacity="0" />
              </RadialGradient>
              <SvgLinearGradient id="loopStroke" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#6FF2FF" />
                <Stop offset="0.5" stopColor="#8AA8FF" />
                <Stop offset="1" stopColor="#C6A2FF" />
              </SvgLinearGradient>
            </Defs>
            <Circle cx={MARK_CENTER} cy={MARK_CENTER} r={128} fill="url(#halo)" />
            <Path
              d={loopPath}
              stroke="#6FF2FF"
              strokeOpacity={0.22}
              strokeWidth={24}
              fill="none"
              strokeLinecap="round"
            />
            <Path
              d={loopPath}
              stroke="url(#loopStroke)"
              strokeWidth={8}
              fill="none"
              strokeLinecap="round"
            />
            <Circle cx={MARK_CENTER} cy={MARK_CENTER} r={5} fill="#EAF6FF" fillOpacity={0.9} />
          </Svg>
        </AnimatedView>
        <Text style={styles.title}>星海之岛</Text>
        <Text style={styles.subtitle}>无限循环 · 星海无涯</Text>
      </View>
    </AnimatedView>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 48,
  },
  title: {
    marginTop: -36,
    color: '#F2F8FF',
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: 8,
    textShadowColor: 'rgba(120, 200, 255, 0.55)',
    textShadowRadius: 18,
  },
  subtitle: {
    marginTop: 14,
    color: 'rgba(190, 215, 255, 0.72)',
    fontSize: 12,
    letterSpacing: 5,
  },
});

export default WelcomeUniverse;
