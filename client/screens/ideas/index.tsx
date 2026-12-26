import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Image,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
  Animated,
  Easing,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { EyeCareOverlay } from '@/contexts/EyeCareContext';
import { ideas, todos, notes, type Idea } from '@/utils/storage';
import { triggerDrop } from '@/utils/inventory';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CARD_BASE_SIZE = Math.min(SCREEN_WIDTH * 0.62, 240);
const CANVAS_MIN_HEIGHT = SCREEN_HEIGHT - 170;
const CANVAS_BOTTOM_PAD = 150;
// 碎片上只展示前 5 个字
const LABEL_MAX_CHARS = 5;

// 星辰碎片（透明底 PNG，随机形状 + 离子虹彩）
const SHARD_IMAGES = [
  require('@/assets/shards/shard1.png'),
  require('@/assets/shards/shard2.png'),
  require('@/assets/shards/shard3.png'),
  require('@/assets/shards/shard4.png'),
  require('@/assets/shards/shard5.png'),
  require('@/assets/shards/shard6.png'),
  require('@/assets/shards/shard7.png'),
  require('@/assets/shards/shard8.png'),
];

// 星海深空背景素材
const STARMAP = require('@/assets/shards/starmap.png');
const GLOW_CYAN = require('@/assets/shards/glow_cyan.png');
const GLOW_VIOLET = require('@/assets/shards/glow_violet.png');
const GLOW_PINK = require('@/assets/shards/glow_pink.png');
// 文字光晕底 + 漂浮粒子
const HALO_DARK = require('@/assets/shards/halo_dark.png');
const SPARKS = [
  require('@/assets/shards/spark_cyan.png'),
  require('@/assets/shards/spark_violet.png'),
  require('@/assets/shards/spark_pink.png'),
  require('@/assets/shards/spark_mint.png'),
];

// 深空配色
const SPACE = {
  bg: '#05070f',
  deep: '#0a1026',
  panel: '#0d1730',
  line: 'rgba(126,186,255,0.22)',
  cyan: '#7ee2ff',
  violet: '#a98bff',
  pink: '#ff8fc4',
  mint: '#8ff0c4',
  text: '#e8f1ff',
  sub: 'rgba(196,216,255,0.62)',
};

// 根据 id 稳定地选一块碎片（同一灵感永远是同一块）
const getShardIndex = (id: string): number => {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 9973;
  return hash % SHARD_IMAGES.length;
};

// 避免重叠的位置生成（gap 预留了 ±5° 旋转 + 碎片图外扩 12% 的包围盒膨胀量）
type Rect = { x: number; y: number; width: number; height: number };
const LAYOUT_GAP = 26;

// 碎片卡片尺寸（排布与渲染必须用同一套尺寸；碎片上只显示 5 个字，尺寸不再随内容变化）
const cardSizeFor = (_content: string) => ({
  width: CARD_BASE_SIZE,
  height: CARD_BASE_SIZE * 1.05,
});

// 两个矩形是否重叠（真实 AABB 判定，留出安全间距）
const rectsOverlap = (a: Rect, b: Rect, gap: number = LAYOUT_GAP) =>
  !(
    a.x + a.width + gap <= b.x ||
    b.x + b.width + gap <= a.x ||
    a.y + a.height + gap <= b.y ||
    b.y + b.height + gap <= a.y
  );

const overlapsAny = (placed: Rect[], pos: { x: number; y: number }, w: number, h: number) =>
  placed.some((p) => rectsOverlap({ x: pos.x, y: pos.y, width: w, height: h }, p));

// 在给定纵向范围内找一个不重叠的位置：先随机尝试，失败后网格扫描，最后接在最下方新开一行
const findFreePosition = (
  placed: Rect[],
  cardWidth: number,
  cardHeight: number,
  limitHeight: number
): { x: number; y: number } => {
  const pad = LAYOUT_GAP;
  const maxX = Math.max(SCREEN_WIDTH - cardWidth - pad, pad);
  const maxY = Math.max(limitHeight - cardHeight - pad, pad);

  for (let i = 0; i < 260; i++) {
    const x = pad + Math.random() * Math.max(maxX - pad, 0);
    const y = pad + Math.random() * Math.max(maxY - pad, 0);
    if (!overlapsAny(placed, { x, y }, cardWidth, cardHeight)) return { x, y };
  }

  // 网格扫描兜底：纵向步长取卡片高度的一半，避免漏掉刚好放得下的空隙
  const stepY = Math.max(Math.round(cardHeight * 0.5), 22);
  for (let y = pad; y <= maxY; y += stepY) {
    for (let x = pad; x <= maxX; x += 22) {
      if (!overlapsAny(placed, { x, y }, cardWidth, cardHeight)) return { x, y };
    }
  }

  // 最后兜底：接在已占用区域最下方新开一行（绝不会与已有碎片重叠）
  const bottom = placed.reduce((m, p) => Math.max(m, p.y + p.height), 0);
  return { x: placed.length % 2 === 0 ? pad : maxX, y: bottom + LAYOUT_GAP };
};

interface FragmentCardProps {
  idea: Idea;
  onPress: () => void;
}

// 稳定伪随机（同一碎片每次渲染的粒子分布保持一致）
const seededRandom = (seed: string, index: number): number => {
  let h = 7;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) % 99991;
  }
  const v = Math.sin(h * 0.017 + index * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

interface GlowParticleProps {
  left: number;
  top: number;
  size: number;
  delay: number;
  range: number;
  drift: number;
  tint: number;
}

// 漂浮发光粒子（每个粒子独立动画，必须定义为顶层组件）
const GlowParticle: React.FC<GlowParticleProps> = ({ left, top, size, delay, range, drift, tint }) => {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: 2600 + Math.round(range * 40),
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: useNative,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 2200 + Math.round(range * 30),
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: useNative,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [progress, delay, range]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -range] });
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, drift] });
  const opacity = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 0] });
  const scale = progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.6, 1, 0.7] });

  return (
    <Animated.Image
      source={SPARKS[tint % SPARKS.length]}
      resizeMode="contain"
      style={[
        styles.particle,
        {
          left,
          top,
          width: size,
          height: size,
          opacity,
          transform: [{ translateY }, { translateX }, { scale }],
        },
      ]}
    />
  );
};

const FragmentCard: React.FC<FragmentCardProps> = ({ idea, onPress }) => {
  const shardIndex = getShardIndex(idea.id);
  const cardWidth = CARD_BASE_SIZE;
  const cardHeight = CARD_BASE_SIZE * 1.05;

  const label = idea.content.length > LABEL_MAX_CHARS
    ? `${idea.content.slice(0, LABEL_MAX_CHARS)}…`
    : idea.content;

  const particles = useMemo(() => {
    const list: GlowParticleProps[] = [];
    const total = 6;
    for (let i = 0; i < total; i++) {
      const angle = seededRandom(idea.id, i) * Math.PI * 2;
      // 碎片本体半径约 0.5 卡片宽，粒子从它外沿开始漂浮
      const radius = cardWidth * (0.48 + seededRandom(idea.id, i + 20) * 0.16);
      const size = 10 + Math.round(seededRandom(idea.id, i + 40) * 12);
      const rawLeft = cardWidth / 2 + Math.cos(angle) * radius - size / 2;
      const rawTop = cardHeight / 2 + Math.sin(angle) * radius - size / 2;
      list.push({
        // 夹在屏幕内，避免粒子越出视口造成横向溢出
        left: Math.min(Math.max(rawLeft, 2 - idea.position.x), SCREEN_WIDTH - 2 - size - idea.position.x),
        top: Math.min(Math.max(rawTop, -cardHeight * 0.2), cardHeight * 1.2),
        size,
        delay: Math.round(seededRandom(idea.id, i + 60) * 2600),
        range: 12 + Math.round(seededRandom(idea.id, i + 80) * 18),
        drift: (seededRandom(idea.id, i + 100) - 0.5) * 16,
        tint: i % SPARKS.length,
      });
    }
    return list;
  }, [idea.id, idea.position.x, cardWidth, cardHeight]);

  return (
    <TouchableOpacity
      style={[
        styles.fragmentCard,
        {
          left: idea.position.x,
          top: idea.position.y,
          width: cardWidth,
          height: cardHeight,
          transform: [{ rotate: `${idea.rotation}deg` }],
        },
      ]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      {/* 离子辉光（碎片背后） */}
      <Image
        source={shardIndex % 2 === 0 ? GLOW_CYAN : GLOW_VIOLET}
        style={styles.cardGlow}
        resizeMode="cover"
      />

      {/* 星辰碎片本体（透明底 PNG） */}
      <Image source={SHARD_IMAGES[shardIndex]} style={styles.shardImage} resizeMode="contain" />

      {/* 碎片周围的漂浮发光粒子 */}
      {particles.map((particle, index) => (
        <GlowParticle key={index} {...particle} />
      ))}

      {/* 文字：对齐碎片中心，用柔光晕做底（无硬边） */}
      <View style={styles.cardTextWrap}>
        <Image source={HALO_DARK} style={styles.textHalo} resizeMode="contain" />
        <View style={styles.textStack}>
          <Text
            style={[styles.fragmentContent, { fontSize: Math.round(cardWidth * 0.058) }]}
            numberOfLines={1}
          >
            {label}
          </Text>
          {idea.emotion ? <Text style={styles.fragmentEmotion}>{idea.emotion}</Text> : null}
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default function IdeasScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();

  const [ideasList, setIdeasList] = useState<Idea[]>([]);
  const [canvasHeight, setCanvasHeight] = useState(CANVAS_MIN_HEIGHT);
  const scrollRef = useRef<ScrollView>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingIdea, setEditingIdea] = useState<Idea | null>(null);
  const [newContent, setNewContent] = useState('');

  const loadIdeas = useCallback(async () => {
    const data = await ideas.getAll();
    // 顺序排布：缺失坐标、越界或与已有碎片重叠的，重新分配一个不重叠的位置
    const placed: Rect[] = [];
    const changed: { id: string; position: { x: number; y: number } }[] = [];
    let maxBottom = 0;

    const ideasWithPositions = data.map((idea, index) => {
      const size = cardSizeFor(idea.content);
      const raw = idea.position;
      const pos =
        raw && Number.isFinite(raw.x) && Number.isFinite(raw.y) ? { x: raw.x, y: raw.y } : null;

      // 画布高度随已占用区域增长，保证新碎片总有可放的纵向空间
      const limitHeight = Math.max(
        CANVAS_MIN_HEIGHT,
        maxBottom + size.height + LAYOUT_GAP * 2,
        index * 60 + 400
      );

      const invalid =
        !pos ||
        pos.x < 0 ||
        pos.y < 0 ||
        pos.x + size.width > SCREEN_WIDTH ||
        overlapsAny(placed, pos, size.width, size.height);

      if (invalid) {
        const nextPos = findFreePosition(placed, size.width, size.height, limitHeight);
        placed.push({ ...nextPos, width: size.width, height: size.height });
        changed.push({ id: idea.id, position: nextPos });
        maxBottom = Math.max(maxBottom, nextPos.y + size.height);
        return { ...idea, position: nextPos };
      }

      placed.push({ ...pos!, width: size.width, height: size.height });
      maxBottom = Math.max(maxBottom, pos!.y + size.height);
      return idea;
    });

    // 串行写回，避免多次读改写互相覆盖导致位置丢失
    for (const c of changed) {
      // eslint-disable-next-line no-await-in-loop
      await ideas.update(c.id, { position: c.position });
    }
    setIdeasList(ideasWithPositions);
    setCanvasHeight(Math.max(CANVAS_MIN_HEIGHT, maxBottom + CANVAS_BOTTOM_PAD));
  }, []);

  useEffect(() => {
    loadIdeas();
  }, [loadIdeas]);

  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (modalVisible) {
        setModalVisible(false);
        return true;
      }
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, [modalVisible, router]);

  const handleAddIdea = async () => {
    if (!newContent.trim()) return;

    const content = newContent;
    const size = cardSizeFor(content);
    const placed: Rect[] = ideasList
      .filter((i) => i.position)
      .map((i) => {
        const s = cardSizeFor(i.content);
        return { x: i.position.x, y: i.position.y, width: s.width, height: s.height };
      });
    const limitHeight = Math.max(
      CANVAS_MIN_HEIGHT,
      placed.reduce((m, p) => Math.max(m, p.y + p.height), 0) + size.height + LAYOUT_GAP * 2,
      ideasList.length * 60 + 400
    );
    const position = findFreePosition(placed, size.width, size.height, limitHeight);

    await ideas.create(content, 'rectangle', position);
    await triggerDrop('create_idea');

    setNewContent('');
    setModalVisible(false);
    loadIdeas();
    // 新碎片可能落在画布下方，自动滚到它附近
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: Math.max(position.y - 120, 0), animated: true });
    }, 320);
  };

  const handleUpdateIdea = async () => {
    if (!editingIdea || !newContent.trim()) return;

    await ideas.update(editingIdea.id, { content: newContent });
    setEditingIdea(null);
    setNewContent('');
    setModalVisible(false);
    loadIdeas();
  };

  const handleDeleteIdea = async () => {
    if (!editingIdea) return;
    await ideas.delete(editingIdea.id);
    setEditingIdea(null);
    setNewContent('');
    setModalVisible(false);
    loadIdeas();
  };

  const handleConvertToTodo = async () => {
    if (!editingIdea) return;
    await todos.create(editingIdea.content);
    await ideas.delete(editingIdea.id);
    setEditingIdea(null);
    setNewContent('');
    setModalVisible(false);
    loadIdeas();
  };

  const handleExpandToNote = async () => {
    if (!editingIdea) return;
    await notes.create(editingIdea.content, '');
    await ideas.delete(editingIdea.id);
    setEditingIdea(null);
    setNewContent('');
    setModalVisible(false);
    loadIdeas();
  };

  const openCreate = () => {
    setEditingIdea(null);
    setNewContent('');
    setModalVisible(true);
  };

  const countLabel = useMemo(() => `${ideasList.length} 片星尘`, [ideasList.length]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* ---------- 星海深空背景 ---------- */}
      <View style={styles.bgLayer} pointerEvents="none">
        <LinearGradient
          colors={['#04060e', '#0a1130', '#150e2c', '#06080f']}
          locations={[0, 0.35, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />
        <Image source={STARMAP} style={styles.starmap} resizeMode="cover" />
        <Image source={GLOW_VIOLET} style={styles.nebulaTop} resizeMode="cover" />
        <Image source={GLOW_CYAN} style={styles.nebulaBottom} resizeMode="cover" />
        <Image source={GLOW_PINK} style={styles.nebulaMid} resizeMode="cover" />
      </View>

      {/* ---------- 顶部栏 ---------- */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()} activeOpacity={0.7}>
          <Feather name="chevron-left" size={24} color={SPACE.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>灵感碎片</Text>
          <Text style={styles.headerSub}>{countLabel}</Text>
        </View>
        <TouchableOpacity style={styles.headerAction} onPress={openCreate} activeOpacity={0.7}>
          <Feather name="plus" size={20} color={SPACE.cyan} />
        </TouchableOpacity>
      </View>

      {/* ---------- 碎片星域 ---------- */}
      <ScrollView
        ref={scrollRef}
        style={styles.canvas}
        contentContainerStyle={[styles.canvasContent, { height: canvasHeight }]}
        showsVerticalScrollIndicator={false}
      >
        {ideasList.length === 0 ? (
          <View style={styles.emptyState}>
            <Image source={SHARD_IMAGES[0]} style={styles.emptyShard} resizeMode="contain" />
            <Text style={styles.emptyText}>星域还很安静</Text>
            <Text style={styles.emptyHint}>点右上角 ＋ 捕获第一片星尘</Text>
          </View>
        ) : (
          ideasList.map((idea) => (
            <FragmentCard
              key={idea.id}
              idea={idea}
              onPress={() => {
                setEditingIdea(idea);
                setNewContent(idea.content);
                setModalVisible(true);
              }}
            />
          ))
        )}
      </ScrollView>

      {/* ---------- 捕获按钮 ---------- */}
      <TouchableOpacity
        style={[styles.floatingAddButton, { bottom: insets.bottom + 26 }]}
        onPress={openCreate}
        activeOpacity={0.85}
      >
        <View style={styles.fabGlow} />
        <LinearGradient
          colors={['#5ee0ff', '#8f8bff', '#b07bff']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.addButtonGradient}
        >
          <Feather name="plus" size={26} color="#04060e" />
        </LinearGradient>
      </TouchableOpacity>

      {/* ---------- 捕获 / 编辑弹窗 ---------- */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setModalVisible(false)}
          />

          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingIdea ? '编辑碎片' : '捕获灵感'}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} hitSlop={8}>
                <Feather name="x" size={22} color={SPACE.sub} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="写下此刻闪过的念头..."
              placeholderTextColor="rgba(180,200,235,0.45)"
              multiline
              value={newContent}
              onChangeText={setNewContent}
              selectionColor={SPACE.cyan}
            />

            <View style={styles.modalActions}>
              {editingIdea ? (
                <>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.dangerButton]}
                    onPress={handleDeleteIdea}
                  >
                    <Feather name="trash-2" size={17} color={SPACE.pink} />
                    <Text style={[styles.actionButtonText, { color: SPACE.pink }]}>删除</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.cyanButton]}
                    onPress={handleExpandToNote}
                  >
                    <Feather name="file-text" size={17} color={SPACE.cyan} />
                    <Text style={[styles.actionButtonText, { color: SPACE.cyan }]}>扩展笔记</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.mintButton]}
                    onPress={handleConvertToTodo}
                  >
                    <Feather name="check-square" size={17} color={SPACE.mint} />
                    <Text style={[styles.actionButtonText, { color: SPACE.mint }]}>转待办</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.primaryButton} onPress={handleUpdateIdea}>
                    <LinearGradient
                      colors={['#5ee0ff', '#8f8bff']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.primaryButtonInner}
                    >
                      <Feather name="check" size={17} color="#04060e" />
                      <Text style={styles.primaryButtonText}>保存</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity style={styles.primaryButton} onPress={handleAddIdea}>
                  <LinearGradient
                    colors={['#5ee0ff', '#8f8bff']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.primaryButtonInner}
                  >
                    <Feather name="zap" size={17} color="#04060e" />
                    <Text style={styles.primaryButtonText}>捕获这片星尘</Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
        <EyeCareOverlay />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SPACE.bg,
  },

  /* 背景 */
  bgLayer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  starmap: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    opacity: 0.85,
  },
  nebulaTop: {
    position: 'absolute',
    top: -130,
    right: -140,
    width: 380,
    height: 380,
    opacity: 0.5,
  },
  nebulaBottom: {
    position: 'absolute',
    bottom: -160,
    left: -150,
    width: 420,
    height: 420,
    opacity: 0.4,
  },
  nebulaMid: {
    position: 'absolute',
    top: '34%',
    left: -160,
    width: 300,
    height: 300,
    opacity: 0.24,
  },

  /* 顶部栏 */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(126,186,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(126,186,255,0.20)',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: SPACE.text,
    letterSpacing: 2,
    textShadowColor: 'rgba(126,226,255,0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  headerSub: {
    fontSize: 11,
    color: SPACE.sub,
    marginTop: 3,
    letterSpacing: 1,
  },
  headerAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(126,226,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(126,226,255,0.30)',
  },

  /* 星域画布 */
  canvas: {
    flex: 1,
  },
  canvasContent: {
    flexGrow: 1,
    position: 'relative',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 60,
  },
  emptyShard: {
    width: 180,
    height: 180,
    opacity: 0.9,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: SPACE.text,
    marginTop: 8,
    letterSpacing: 1.5,
  },
  emptyHint: {
    fontSize: 12,
    color: SPACE.sub,
    marginTop: 8,
    letterSpacing: 0.5,
  },

  /* 碎片卡片 */
  fragmentCard: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardGlow: {
    position: 'absolute',
    width: '150%',
    height: '150%',
    opacity: 0.42,
  },
  shardImage: {
    width: '100%',
    height: '100%',
  },
  cardTextWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /* 文字柔光晕底（径向淡出，无硬边） */
  textHalo: {
    position: 'absolute',
    width: '56%',
    height: '56%',
    opacity: 0.95,
  },
  textStack: {
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '52%',
  },
  particle: {
    position: 'absolute',
  },
  fragmentContent: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#ffffff',
    textAlign: 'center',
    textShadowColor: 'rgba(2,6,18,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  fragmentEmotion: {
    fontSize: 12,
    marginTop: 2,
    textAlign: 'center',
  },

  /* 悬浮捕获按钮 */
  floatingAddButton: {
    position: 'absolute',
    right: 26,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabGlow: {
    position: 'absolute',
    left: -25,
    top: -25,
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: 'rgba(126,226,255,0.16)',
  },
  addButtonGradient: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(210,240,255,0.55)',
  },

  /* 弹窗 */
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3,6,16,0.62)',
  },
  modalContent: {
    backgroundColor: SPACE.panel,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderColor: SPACE.line,
    padding: 20,
    paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: SPACE.text,
    letterSpacing: 1.5,
  },
  input: {
    backgroundColor: 'rgba(126,186,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(126,186,255,0.22)',
    borderRadius: 16,
    padding: 16,
    fontSize: 15,
    lineHeight: 22,
    color: SPACE.text,
    minHeight: 120,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 18,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    gap: 6,
    borderWidth: 1,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  dangerButton: {
    backgroundColor: 'rgba(255,143,196,0.12)',
    borderColor: 'rgba(255,143,196,0.32)',
  },
  cyanButton: {
    backgroundColor: 'rgba(126,226,255,0.12)',
    borderColor: 'rgba(126,226,255,0.32)',
  },
  mintButton: {
    backgroundColor: 'rgba(143,240,196,0.12)',
    borderColor: 'rgba(143,240,196,0.32)',
  },
  primaryButton: {
    flex: 1,
    minWidth: 120,
    borderRadius: 999,
    overflow: 'hidden',
  },
  primaryButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 18,
  },
  primaryButtonText: {
    color: '#04060e',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
