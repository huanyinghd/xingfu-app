import React, { useState, useCallback, useEffect, useMemo } from 'react';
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
const CARD_BASE_SIZE = Math.min(SCREEN_WIDTH * 0.44, 176);

// 星辰碎片（透明底 PNG，随机形状 + 离子虹彩）
const SHARD_IMAGES = [
  require('@/assets/shards/shard1.png'),
  require('@/assets/shards/shard2.png'),
  require('@/assets/shards/shard3.png'),
  require('@/assets/shards/shard4.png'),
  require('@/assets/shards/shard5.png'),
  require('@/assets/shards/shard6.png'),
];

// 星海深空背景素材
const STARMAP = require('@/assets/shards/starmap.png');
const GLOW_CYAN = require('@/assets/shards/glow_cyan.png');
const GLOW_VIOLET = require('@/assets/shards/glow_violet.png');
const GLOW_PINK = require('@/assets/shards/glow_pink.png');
const CORE_DARK = require('@/assets/shards/core_dark.png');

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

// 避免重叠的位置生成
const generateNonOverlappingPosition = (
  existingPositions: { x: number; y: number; width: number; height: number }[],
  cardWidth: number,
  cardHeight: number,
  maxAttempts: number = 50
): { x: number; y: number } => {
  const padding = 14;
  const headerHeight = 110;
  const footerHeight = 110;
  const availableWidth = Math.max(SCREEN_WIDTH - cardWidth - padding * 2, 10);
  const availableHeight = Math.max(
    SCREEN_HEIGHT - headerHeight - footerHeight - cardHeight - padding * 2,
    10
  );

  for (let i = 0; i < maxAttempts; i++) {
    const x = padding + Math.random() * availableWidth;
    const y = headerHeight + padding + Math.random() * availableHeight;

    const overlaps = existingPositions.some(
      (pos) =>
        Math.abs(pos.x - x) < (pos.width + cardWidth) / 2 + 6 &&
        Math.abs(pos.y - y) < (pos.height + cardHeight) / 2 + 6
    );

    if (!overlaps) return { x, y };
  }

  return {
    x: padding + Math.random() * availableWidth,
    y: headerHeight + padding + Math.random() * availableHeight,
  };
};

interface FragmentCardProps {
  idea: Idea;
  onPress: () => void;
}

const FragmentCard: React.FC<FragmentCardProps> = ({ idea, onPress }) => {
  const shardIndex = getShardIndex(idea.id);
  const contentLength = idea.content.length;
  const cardWidth = contentLength > 40 ? CARD_BASE_SIZE * 1.12 : CARD_BASE_SIZE;
  const cardHeight = contentLength > 70 ? CARD_BASE_SIZE * 1.3 : CARD_BASE_SIZE * 1.05;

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

      {/* 碎片核心暗场，保证文字可读 */}
      <Image source={CORE_DARK} style={styles.coreScrim} resizeMode="cover" />

      {/* 文字：对齐碎片中心 */}
      <View style={styles.cardTextWrap}>
        <Text style={styles.fragmentContent} numberOfLines={5}>
          {idea.content}
        </Text>
        {idea.emotion ? <Text style={styles.fragmentEmotion}>{idea.emotion}</Text> : null}
      </View>
    </TouchableOpacity>
  );
};

export default function IdeasScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();

  const [ideasList, setIdeasList] = useState<Idea[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingIdea, setEditingIdea] = useState<Idea | null>(null);
  const [newContent, setNewContent] = useState('');

  const loadIdeas = useCallback(async () => {
    const data = await ideas.getAll();
    // 顺序排布：缺失坐标或与已有碎片重叠的，重新分配一个不重叠的位置
    const placed: { x: number; y: number; width: number; height: number }[] = [];
    const changed: { id: string; position: { x: number; y: number } }[] = [];
    const ideasWithPositions = data.map((idea) => {
      const pos = idea.position && idea.position.x !== undefined ? idea.position : null;
      const overlaps =
        !pos ||
        placed.some(
          (p) =>
            Math.abs(p.x - pos.x) < (p.width + CARD_BASE_SIZE) / 2 + 6 &&
            Math.abs(p.y - pos.y) < (p.height + CARD_BASE_SIZE) / 2 + 6
        );
      if (overlaps) {
        const nextPos = generateNonOverlappingPosition(placed, CARD_BASE_SIZE, CARD_BASE_SIZE);
        placed.push({ ...nextPos, width: CARD_BASE_SIZE, height: CARD_BASE_SIZE });
        changed.push({ id: idea.id, position: nextPos });
        return { ...idea, position: nextPos };
      }
      placed.push({ ...pos!, width: CARD_BASE_SIZE, height: CARD_BASE_SIZE });
      return idea;
    });
    changed.forEach((c) => {
      ideas.update(c.id, { position: c.position });
    });
    setIdeasList(ideasWithPositions);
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

    const existingPositions = ideasList
      .filter((i) => i.position)
      .map((i) => ({ ...i.position!, width: CARD_BASE_SIZE, height: CARD_BASE_SIZE }));
    const position = generateNonOverlappingPosition(existingPositions, CARD_BASE_SIZE, CARD_BASE_SIZE);

    await ideas.create(newContent, 'rectangle', position);
    await triggerDrop('create_idea');

    setNewContent('');
    setModalVisible(false);
    loadIdeas();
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
        style={styles.canvas}
        contentContainerStyle={[
          styles.canvasContent,
          { minHeight: SCREEN_HEIGHT - 180, paddingBottom: insets.bottom + 130 },
        ]}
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
              autoFocus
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
  coreScrim: {
    position: 'absolute',
    width: '62%',
    height: '62%',
    opacity: 0.55,
  },
  cardTextWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: '20%',
  },
  fragmentContent: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: '#f2f8ff',
    textAlign: 'center',
    textShadowColor: 'rgba(2,6,18,0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  fragmentEmotion: {
    fontSize: 16,
    marginTop: 4,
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
