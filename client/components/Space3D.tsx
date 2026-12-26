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

// 脚下的土地
const GROUND_Y = -26;
const GROUND_SIZE = 900;
const GROUND_SEGMENTS = 56;
const GRID_STEP = 90;

// 相机（站在土地上方，略微俯视，让土地铺满整个页面）
const CAMERA_Y = -14;
const CAMERA_Z = 78;
const LOOK_AT_Y = -45;
const LOOK_AT_Z = -18;

// 地形起伏：几组正弦叠加，形成连绵的丘陵（波长 60~180，坡度足以产生明暗）
const terrainHeight = (x: number, z: number) =>
  Math.sin(x * 0.055) * 2.6 +
  Math.cos(z * 0.07) * 2.2 +
  Math.sin((x + z) * 0.032) * 3.0 +
  Math.sin(x * 0.16 + z * 0.13) * 0.9;

// 程序化噪声纹理：给土地表面加上砂砾质感（几何体分辨率不够时靠它补细节）
const makeGroundNoiseTexture = () => {
  const SIZE = 256;
  const data = new Uint8Array(SIZE * SIZE * 4);
  const octaves = [
    { cells: 8, weight: 0.5 },
    { cells: 24, weight: 0.3 },
    { cells: 64, weight: 0.2 },
  ];
  const lattices = octaves.map((o) => {
    const grid = new Float32Array(o.cells * o.cells);
    for (let i = 0; i < grid.length; i += 1) grid[i] = Math.random();
    return grid;
  });

  const sample = (grid: Float32Array, cells: number, u: number, v: number) => {
    const fx = u * cells;
    const fy = v * cells;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const gx0 = ((x0 % cells) + cells) % cells;
    const gy0 = ((y0 % cells) + cells) % cells;
    const gx1 = (gx0 + 1) % cells;
    const gy1 = (gy0 + 1) % cells;
    const a = grid[gy0 * cells + gx0];
    const b = grid[gy0 * cells + gx1];
    const c = grid[gy1 * cells + gx0];
    const d = grid[gy1 * cells + gx1];
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };

  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const u = x / SIZE;
      const v = y / SIZE;
      let n = 0;
      octaves.forEach((o, i) => {
        n += sample(lattices[i], o.cells, u, v) * o.weight;
      });
      // 拉高对比度，让砂砾纹理在深色土地上也能看出来
      const stretched = Math.min(Math.max((n - 0.5) * 2.6 + 0.5, 0), 1);
      const value = Math.floor(86 + stretched * 169);
      const idx = (y * SIZE + x) * 4;
      data[idx] = value;
      data[idx + 1] = value;
      data[idx + 2] = value;
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(150, 150);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
};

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
    // 远处的土地淡入深空底色，地平线不出现硬边
    scene.fog = new THREE.Fog(0x05070f, 150, 620);
    const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 2000);
    camera.position.set(0, CAMERA_Y, CAMERA_Z);
    camera.lookAt(0, LOOK_AT_Y, LOOK_AT_Z);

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
      fog: false,
    });

    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);

    // ---------- 脚下的土地 ----------
    const groundGeometry = new THREE.PlaneGeometry(
      GROUND_SIZE,
      GROUND_SIZE,
      GROUND_SEGMENTS,
      GROUND_SEGMENTS,
    );
    groundGeometry.rotateX(-Math.PI / 2);

    const groundPosition = groundGeometry.attributes.position;
    const groundColors = new Float32Array(groundPosition.count * 3);
    const groundDeep = new THREE.Color(0x1a2745);
    const groundMid = new THREE.Color(0x2b4370);
    const groundRidge = new THREE.Color(0x4a7bb5);
    const groundNear = new THREE.Color(0x35608f);
    const scratchColor = new THREE.Color();

    // 月光方向（固定），把明暗直接烘焙进顶点色，省掉逐像素光照
    const lightDir = new THREE.Vector3(-0.35, 1, 0.35).normalize();
    const sampleStep = 1.5;

    for (let i = 0; i < groundPosition.count; i += 1) {
      const x = groundPosition.getX(i);
      const z = groundPosition.getZ(i);
      const h = terrainHeight(x, z);
      groundPosition.setY(i, h);

      // 高度渐变 → 山脊更亮
      const t = THREE.MathUtils.clamp((h + 9) / 18, 0, 1);
      scratchColor.copy(groundDeep).lerp(groundMid, t);
      scratchColor.lerp(groundRidge, Math.max(0, (h - 2) / 7));

      // 离相机越近越亮，脚下有微光
      const near = Math.max(0, 1 - Math.abs(z - CAMERA_Z) / 330);
      scratchColor.lerp(groundNear, near * 0.32);

      // 用解析法线烘焙月光：朝光的坡面更亮，背光的更暗
      const dx = (terrainHeight(x + sampleStep, z) - terrainHeight(x - sampleStep, z)) / (2 * sampleStep);
      const dz = (terrainHeight(x, z + sampleStep) - terrainHeight(x, z - sampleStep)) / (2 * sampleStep);
      const normal = new THREE.Vector3(-dx, 1, -dz).normalize();
      const shade = 0.19 + Math.max(0, normal.dot(lightDir)) * 0.42;

      // 斑驳质感
      const speckle = 0.9 + Math.random() * 0.2;
      const k = shade * speckle;
      groundColors[i * 3] = scratchColor.r * k;
      groundColors[i * 3 + 1] = scratchColor.g * k;
      groundColors[i * 3 + 2] = scratchColor.b * k;
    }
    groundGeometry.setAttribute('color', new THREE.BufferAttribute(groundColors, 3));

    const groundTexture = makeGroundNoiseTexture();
    const groundMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      fog: true,
      map: groundTexture,
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.position.y = GROUND_Y;
    scene.add(ground);

    // 贴在土地表面的稀疏发光网格，强化纵深感
    const gridPoints: number[] = [];
    const half = GROUND_SIZE / 2;
    for (let x = -half; x <= half; x += GRID_STEP) {
      for (let z = -half; z < half; z += GRID_STEP) {
        gridPoints.push(x, terrainHeight(x, z) + 0.4, z);
        gridPoints.push(x, terrainHeight(x, z + GRID_STEP) + 0.4, z + GRID_STEP);
      }
    }
    for (let z = -half; z <= half; z += GRID_STEP) {
      for (let x = -half; x < half; x += GRID_STEP) {
        gridPoints.push(x, terrainHeight(x, z) + 0.4, z);
        gridPoints.push(x + GRID_STEP, terrainHeight(x + GRID_STEP, z) + 0.4, z);
      }
    }
    const gridGeometry = new THREE.BufferGeometry();
    gridGeometry.setAttribute('position', new THREE.Float32BufferAttribute(gridPoints, 3));
    const gridMaterial = new THREE.LineBasicMaterial({
      color: 0x6ea8ff,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: true,
    });
    const groundGrid = new THREE.LineSegments(gridGeometry, gridMaterial);
    groundGrid.position.y = GROUND_Y;
    scene.add(groundGrid);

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
          fog: false,
        });
        holder.add(new THREE.LineSegments(geometry, material));

        // 外圈柔光：同一线框放大一圈、低透明度叠加，制造辉光
        const glowMaterial = new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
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

      camera.position.x = Math.sin(elapsed * 0.11) * 3.4;
      camera.position.y = CAMERA_Y + Math.cos(elapsed * 0.09) * 1.1;
      camera.position.z = CAMERA_Z + Math.sin(elapsed * 0.07) * 2.4;
      camera.lookAt(0, LOOK_AT_Y, LOOK_AT_Z);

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
      groundGeometry.dispose();
      groundMaterial.dispose();
      groundTexture.dispose();
      gridGeometry.dispose();
      gridMaterial.dispose();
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
