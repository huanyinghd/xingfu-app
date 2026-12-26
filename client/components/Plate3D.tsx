import React, { useEffect, useRef, useState } from 'react';
import {
  PanResponder,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';

/**
 * 三维平板：一块带厚度的玻璃板，用 3D 投影数学 + SVG 手绘。
 * 不依赖 WebGL，纯 JS 渲染，任何机型都不会崩。
 * 手指拖动可以任意旋转，松手后带惯性，静止时缓慢自转。
 */

type Vec3 = [number, number, number];
type Vec2 = { x: number; y: number; k: number; z: number };

const GRID = 4; // 每边分格数
const HALF = 0.5; // 板半边长（单位=板边长）
const THICK = 0.055; // 板厚（相对边长）
const CAM_DIST = 2.6; // 相机到板心的距离（单位=板边长）
const REST_PITCH = -0.52; // 静止时的俯仰角（略俯视）
const SPIN_SPEED = 0.0034; // 静止时的缓慢自转角速度
const PITCH_LIMIT = 1.25; // 俯仰角上下限

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

const rotatePoint = (p: Vec3, yaw: number, pitch: number): Vec3 => {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = p[0] * cy - p[2] * sy;
  const z1 = p[0] * sy + p[2] * cy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y1 = p[1] * cp - z1 * sp;
  const z2 = p[1] * sp + z1 * cp;
  return [x1, y1, z2];
};

const projectPoint = (p: Vec3, cx: number, cy: number, scale: number): Vec2 => {
  const k = CAM_DIST / (CAM_DIST + p[2]);
  return { x: cx + p[0] * k * scale, y: cy + p[1] * k * scale, k, z: p[2] };
};

const toPoints = (pts: Vec2[]) => pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
const avgDepth = (pts: Vec2[]) => pts.reduce((sum, p) => sum + p.z, 0) / pts.length;

type FaceKind = 'top' | 'bottom' | 'side';
type Face = { points: Vec2[]; depth: number; kind: FaceKind };

type Plate3DProps = {
  /** 组件边长（像素） */
  size?: number;
  style?: StyleProp<ViewStyle>;
};

export default function Plate3D({ size = 240, style }: Plate3DProps) {
  const yawRef = useRef(0.6);
  const pitchRef = useRef(REST_PITCH);
  const velYawRef = useRef(0);
  const velPitchRef = useRef(0);
  const draggingRef = useRef(false);
  const lastRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const [, setTick] = useState(0);

  const uidRef = useRef(`plate${Math.random().toString(36).slice(2, 8)}`);
  const uid = uidRef.current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        draggingRef.current = true;
        velYawRef.current = 0;
        velPitchRef.current = 0;
        lastRef.current = {
          x: evt.nativeEvent.pageX,
          y: evt.nativeEvent.pageY,
        };
      },
      onPanResponderMove: (evt) => {
        const { pageX, pageY } = evt.nativeEvent;
        const dx = pageX - lastRef.current.x;
        const dy = pageY - lastRef.current.y;
        lastRef.current = { x: pageX, y: pageY };

        const dYaw = dx * 0.012;
        const dPitch = dy * 0.012;
        yawRef.current += dYaw;
        pitchRef.current = clamp(pitchRef.current + dPitch, -PITCH_LIMIT, PITCH_LIMIT);
        // 记录速度，松手后做惯性
        velYawRef.current = dYaw * 0.62;
        velPitchRef.current = dPitch * 0.62;
      },
      onPanResponderRelease: () => {
        draggingRef.current = false;
      },
      onPanResponderTerminate: () => {
        draggingRef.current = false;
      },
    })
  ).current;

  useEffect(() => {
    const loop = () => {
      if (!draggingRef.current) {
        yawRef.current += velYawRef.current;
        pitchRef.current = clamp(
          pitchRef.current + velPitchRef.current,
          -PITCH_LIMIT,
          PITCH_LIMIT
        );
        velYawRef.current *= 0.93;
        velPitchRef.current *= 0.93;

        if (Math.abs(velYawRef.current) < 0.0004) {
          velYawRef.current = 0;
          yawRef.current += SPIN_SPEED; // 静止后恢复缓慢自转
        }
        if (Math.abs(velPitchRef.current) < 0.0004) {
          velPitchRef.current = 0;
          pitchRef.current += (REST_PITCH - pitchRef.current) * 0.03; // 俯仰缓慢归位
        }
      }
      setTick((t) => (t + 1) % 100000);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, []);

  // ---------- 投影计算 ----------
  const cx = size / 2;
  const cy = size / 2;
  const scale = size * 0.54;
  const yaw = yawRef.current;
  const pitch = pitchRef.current;

  const P = (u: number, v: number, w: number): Vec2 =>
    projectPoint(rotatePoint([u, v, w], yaw, pitch), cx, cy, scale);

  const t = THICK / 2;
  const top: Vec2[] = [P(-HALF, -HALF, t), P(HALF, -HALF, t), P(HALF, HALF, t), P(-HALF, HALF, t)];
  const bottom: Vec2[] = [
    P(-HALF, -HALF, -t),
    P(HALF, -HALF, -t),
    P(HALF, HALF, -t),
    P(-HALF, HALF, -t),
  ];

  const faces: Face[] = (
    [
      { points: top, depth: avgDepth(top), kind: 'top' },
      { points: bottom, depth: avgDepth(bottom), kind: 'bottom' },
      {
        points: [top[0], top[1], bottom[1], bottom[0]],
        depth: avgDepth([top[0], top[1], bottom[1], bottom[0]]),
        kind: 'side',
      },
      {
        points: [top[1], top[2], bottom[2], bottom[1]],
        depth: avgDepth([top[1], top[2], bottom[2], bottom[1]]),
        kind: 'side',
      },
      {
        points: [top[2], top[3], bottom[3], bottom[2]],
        depth: avgDepth([top[2], top[3], bottom[3], bottom[2]]),
        kind: 'side',
      },
      {
        points: [top[3], top[0], bottom[0], bottom[3]],
        depth: avgDepth([top[3], top[0], bottom[0], bottom[3]]),
        kind: 'side',
      },
    ] as Face[]
  ).sort((a, b) => a.depth - b.depth); // 远的先画（画家算法）

  // 按深度顺序拼装图元；上表面额外叠一层网格线
  const layers: React.ReactNode[] = [];
  faces.forEach((face, fi) => {
    const isTop = face.kind === 'top';
    const isBottom = face.kind === 'bottom';
    layers.push(
      <Polygon
        key={`face-${fi}`}
        points={toPoints(face.points)}
        fill={isTop ? `url(#${uid}-top)` : isBottom ? `url(#${uid}-bottom)` : '#1b283d'}
        fillOpacity={isBottom ? 0.86 : 0.94}
        stroke={isTop ? '#ffcd8a' : 'rgba(255,205,140,0.45)'}
        strokeWidth={isTop ? 1.6 : 1}
        strokeLinejoin="round"
      />
    );

    if (isTop) {
      for (let i = 1; i < GRID; i += 1) {
        const u = -HALF + (HALF * 2 * i) / GRID;
        const a = P(u, -HALF, t);
        const b = P(u, HALF, t);
        const c = P(-HALF, u, t);
        const d = P(HALF, u, t);
        layers.push(
          <Line
            key={`grid-u-${i}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="rgba(255,214,160,0.34)"
            strokeWidth={1}
          />,
          <Line
            key={`grid-v-${i}`}
            x1={c.x}
            y1={c.y}
            x2={d.x}
            y2={d.y}
            stroke="rgba(255,214,160,0.34)"
            strokeWidth={1}
          />
        );
      }
      // 四角节点
      top.forEach((p, idx) => {
        layers.push(
          <Circle
            key={`corner-${idx}`}
            cx={p.x}
            cy={p.y}
            r={Math.max(1.6 * p.k, 1.2)}
            fill="#fff4e0"
            opacity={0.92}
          />
        );
      });
    }
  });

  return (
    <View
      style={[styles.plate, { width: size, height: size }, style]}
      {...panResponder.panHandlers}
    >
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id={`${uid}-top`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#46311d" stopOpacity="1" />
            <Stop offset="0.55" stopColor="#2a2c40" stopOpacity="1" />
            <Stop offset="1" stopColor="#14243c" stopOpacity="1" />
          </LinearGradient>
          <LinearGradient id={`${uid}-bottom`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#1a2130" stopOpacity="1" />
            <Stop offset="1" stopColor="#0d1420" stopOpacity="1" />
          </LinearGradient>
          <RadialGradient id={`${uid}-glow`} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#ffc98a" stopOpacity="0.3" />
            <Stop offset="0.6" stopColor="#7ee2ff" stopOpacity="0.1" />
            <Stop offset="1" stopColor="#7ee2ff" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* 底部柔光 */}
        <Circle cx={cx} cy={cy} r={size * 0.46} fill={`url(#${uid}-glow)`} />

        {layers}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
