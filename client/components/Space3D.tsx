import { useCallback, useEffect, useRef } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { ExpoWebGLRenderingContext, GLView } from 'expo-gl';
import { useFocusEffect } from 'expo-router';
import * as THREE from 'three';

type Space3DProps = {
  style?: StyleProp<ViewStyle>;
  /** 三维空间的星点数量，越大越密（性能开销也越高） */
  starCount?: number;
  /** 是否渲染漂浮的水晶线框 */
  showCrystals?: boolean;
};

const STAR_PALETTE = ['#d7e8ff', '#a9c8ff', '#c9b6ff', '#ffd6ec', '#bff5e2'];
const CRYSTAL_COLORS = [0x8fd8ff, 0xb9a6ff, 0xff9ecb, 0x9ff0c8];

/**
 * 三维星海空间：用 expo-gl + three.js 渲染，
 * 星点分布在球壳体积内并缓慢自转，制造真实的纵深与视差。
 */
export default function Space3D({ style, starCount = 1800, showCrystals = true }: Space3DProps) {
  const frameRef = useRef<number | null>(null);
  const disposeRef = useRef<(() => void) | null>(null);
  const resumeRef = useRef<(() => void) | null>(null);
  const activeRef = useRef(true);

  // 离开页面时暂停渲染，避免在后台持续消耗电量
  useFocusEffect(
    useCallback(() => {
      activeRef.current = true;
      resumeRef.current?.();
      return () => {
        activeRef.current = false;
      };
    }, [])
  );

  useEffect(() => {
    return () => {
      if (frameRef.current != null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      disposeRef.current?.();
      disposeRef.current = null;
    };
  }, []);

  const onContextCreate = (gl: ExpoWebGLRenderingContext) => {
    const width = gl.drawingBufferWidth || 1;
    const height = gl.drawingBufferHeight || 1;

    // expo-gl 的上下文在原生端没有完整 canvas，这里补一个最小实现给 three 用
    const canvasLike: any = (gl as any).canvas ?? {};
    if (typeof canvasLike.getContext !== 'function') {
      canvasLike.getContext = () => gl;
    }
    if (!canvasLike.style) canvasLike.style = {};
    if (typeof canvasLike.addEventListener !== 'function') {
      canvasLike.addEventListener = () => {};
    }
    if (typeof canvasLike.removeEventListener !== 'function') {
      canvasLike.removeEventListener = () => {};
    }

    const renderer = new THREE.WebGLRenderer({
      canvas: canvasLike,
      context: gl as unknown as WebGL2RenderingContext,
      alpha: true,
      antialias: false,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 2000);
    camera.position.set(0, 0, 78);

    // ---------- 三维星点 ----------
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const palette = STAR_PALETTE.map((hex) => new THREE.Color(hex));

    for (let i = 0; i < starCount; i += 1) {
      // 球壳内随机分布，半径跨度决定纵深
      const radius = 28 + Math.pow(Math.random(), 0.6) * 170;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi) * 0.62;
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta) - 30;

      const color = palette[i % palette.length];
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const starMaterial = new THREE.PointsMaterial({
      size: 1.7,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      sizeAttenuation: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);

    // ---------- 漂浮的水晶线框 ----------
    const crystalGroup = new THREE.Group();
    const crystalNodes: { node: THREE.Object3D; spin: THREE.Vector3; bob: number; baseY: number }[] = [];

    if (showCrystals) {
      const crystalCount = 8;
      for (let i = 0; i < crystalCount; i += 1) {
        const size = 5 + Math.random() * 6;
        const baseGeometry = new THREE.IcosahedronGeometry(size, 0);
        const color = CRYSTAL_COLORS[i % CRYSTAL_COLORS.length];

        const holder = new THREE.Group();
        // 本体线框
        const geometry = new THREE.EdgesGeometry(baseGeometry);
        baseGeometry.dispose();
        const material = new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: 0.55 + Math.random() * 0.3,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        holder.add(new THREE.LineSegments(geometry, material));

        // 外圈柔光：同一线框放大一圈、低透明度叠加，制造辉光
        const glowMaterial = new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const glow = new THREE.LineSegments(geometry, glowMaterial);
        glow.scale.setScalar(1.14);
        holder.add(glow);

        const angle = (i / crystalCount) * Math.PI * 2 + Math.random() * 0.6;
        const distance = 26 + Math.random() * 26;
        holder.position.set(
          Math.cos(angle) * distance,
          (Math.random() - 0.5) * 46,
          Math.sin(angle) * distance - 22,
        );
        holder.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);

        crystalGroup.add(holder);
        crystalNodes.push({
          node: holder,
          spin: new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.42, (Math.random() - 0.5) * 0.24),
          bob: 0.7 + Math.random() * 1.1,
          baseY: holder.position.y,
        });
      }
    }
    scene.add(crystalGroup);

    let disposed = false;
    const startTime = Date.now();

    const render = () => {
      if (disposed) return;
      if (!activeRef.current) {
        frameRef.current = null;
        return;
      }
      const elapsed = (Date.now() - startTime) / 1000;

      // 整个星域缓慢自转，相机轻微漂移 → 纵深视差
      stars.rotation.y = elapsed * 0.022;
      stars.rotation.x = Math.sin(elapsed * 0.08) * 0.05;
      crystalGroup.rotation.y = elapsed * 0.05;

      crystalNodes.forEach((item, index) => {
        item.node.rotation.x += item.spin.x * 0.012;
        item.node.rotation.y += item.spin.y * 0.012;
        item.node.rotation.z += item.spin.z * 0.012;
        item.node.position.y = item.baseY + Math.sin(elapsed * item.bob + index) * 2.4;
      });

      camera.position.x = Math.sin(elapsed * 0.11) * 4.5;
      camera.position.y = Math.cos(elapsed * 0.09) * 3.2;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
      (gl as any).endFrameEXP?.();

      frameRef.current = requestAnimationFrame(render);
    };

    resumeRef.current = () => {
      if (disposed) return;
      if (frameRef.current != null) return;
      frameRef.current = requestAnimationFrame(render);
    };

    render();

    disposeRef.current = () => {
      disposed = true;
      resumeRef.current = null;
      starGeometry.dispose();
      starMaterial.dispose();
      crystalNodes.forEach((item) => {
        item.node.traverse((child) => {
          const line = child as THREE.LineSegments;
          if (line.geometry) line.geometry.dispose();
          const material = line.material;
          if (Array.isArray(material)) material.forEach((m) => m.dispose());
          else if (material) material.dispose();
        });
      });
      renderer.dispose();
    };
  };

  return <GLView style={style} onContextCreate={onContextCreate} />;
}
