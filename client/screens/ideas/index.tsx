import React, { useState, useCallback, useEffect } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useTheme } from '@/hooks/useXingfu';
import { EyeCareOverlay } from '@/contexts/EyeCareContext';
import { ideas, todos, notes, type Idea } from '@/utils/storage';
import { triggerDrop } from '@/utils/inventory';
import { getRandomAffirmation } from '@/utils/rewards';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CARD_BASE_SIZE = Math.min(SCREEN_WIDTH * 0.35, 140);

// 碎片图片数组
const FRAGMENT_IMAGES = [
  require('@/assets/suipian1.jpeg'),
  require('@/assets/suipian2.jpeg'),
  require('@/assets/suipian3.jpeg'),
];

// 获取随机碎片图片索引
const getRandomImageIndex = (id: string): number => {
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return hash % FRAGMENT_IMAGES.length;
};

// 避免重叠的位置生成
const generateNonOverlappingPosition = (
  existingPositions: { x: number; y: number; width: number; height: number }[],
  cardWidth: number,
  cardHeight: number,
  maxAttempts: number = 50
): { x: number; y: number } => {
  const padding = 20;
  const headerHeight = 120;
  const footerHeight = 100;
  const availableWidth = SCREEN_WIDTH - cardWidth - padding * 2;
  const availableHeight = SCREEN_HEIGHT - headerHeight - footerHeight - cardHeight - padding * 2;

  for (let i = 0; i < maxAttempts; i++) {
    const x = padding + Math.random() * availableWidth;
    const y = headerHeight + padding + Math.random() * availableHeight;

    // 检查是否与现有卡片重叠
    const overlaps = existingPositions.some(
      (pos) =>
        Math.abs(pos.x - x) < (pos.width + cardWidth) / 2 + 10 &&
        Math.abs(pos.y - y) < (pos.height + cardHeight) / 2 + 10
    );

    if (!overlaps) {
      return { x, y };
    }
  }

  // 如果找不到不重叠的位置，返回随机位置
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
  const imageIndex = getRandomImageIndex(idea.id);
  const imageUri = [undefined, 'suipian1.jpeg', 'suipian2.jpeg', 'suipian3.jpeg'][imageIndex + 1];
  
  // 根据内容长度动态调整卡片大小
  const contentLength = idea.content.length;
  const cardWidth = contentLength > 50 ? CARD_BASE_SIZE * 1.2 : CARD_BASE_SIZE;
  const cardHeight = contentLength > 80 ? CARD_BASE_SIZE * 1.4 : CARD_BASE_SIZE * 1.1;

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
      {/* 图片背景 */}
      <Image
        source={FRAGMENT_IMAGES[imageIndex]}
        style={styles.fragmentImage}
        resizeMode="cover"
      />
      
      {/* 磨砂玻璃遮罩 */}
      <View style={styles.fragmentOverlay}>
        {/* 内容 */}
        <Text style={styles.fragmentContent} numberOfLines={6}>
          {idea.content}
        </Text>
        
        {/* 心情图标 */}
        {idea.emotion && (
          <Text style={styles.fragmentEmotion}>{idea.emotion}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

export default function IdeasScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  const { isDark, colors } = useTheme();

  const [ideasList, setIdeasList] = useState<Idea[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingIdea, setEditingIdea] = useState<Idea | null>(null);
  const [newContent, setNewContent] = useState('');

  const loadIdeas = useCallback(async () => {
    const data = await ideas.getAll();
    // 确保每个灵感都有位置
    const ideasWithPositions = data.map((idea) => {
      if (!idea.position || idea.position.x === undefined) {
        const existingPositions = data
          .filter((i) => i.id !== idea.id && i.position)
          .map((i) => ({ ...i.position!, width: CARD_BASE_SIZE, height: CARD_BASE_SIZE }));
        const pos = generateNonOverlappingPosition(existingPositions, CARD_BASE_SIZE, CARD_BASE_SIZE);
        ideas.update(idea.id, { position: pos });
        return { ...idea, position: pos };
      }
      return idea;
    });
    setIdeasList(ideasWithPositions);
  }, []);

  useEffect(() => {
    loadIdeas();
  }, [loadIdeas]);

  // 返回按钮处理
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
    
    // 触发掉落
    const dropResult = await triggerDrop('create_idea');
    if (dropResult.dropped) {
      // 显示奖励提示
    }
    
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

  return (
    <View style={styles.container}>
      {/* 顶部渐变背景 - 原木奶油风 */}
      <LinearGradient
        colors={isDark 
          ? ['#3D3224', '#2C2418', '#2C2418']  // 夜间：深木色
          : ['#FAF5EF', '#F5F0E8', '#F5F0E8']}  // 白天：奶油色
        style={styles.headerGradient}
      >
        {/* 标题栏 */}
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Feather name="chevron-left" size={28} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            捕捉灵感
          </Text>
          <View style={styles.placeholder} />
        </View>
      </LinearGradient>

      {/* 画布区域 */}
      <ScrollView
        style={styles.canvas}
        contentContainerStyle={[styles.canvasContent, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        {ideasList.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>✨</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              还没有灵感呢
            </Text>
            <Text style={[styles.emptyHint, { color: colors.muted }]}>
              点击右上角 + 记录你的第一个灵感
            </Text>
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

      {/* 固定添加按钮 */}
      <TouchableOpacity 
        style={[styles.floatingAddButton, { bottom: insets.bottom + 30 }]}
        onPress={() => {
          setEditingIdea(null);
          setNewContent('');
          setModalVisible(true);
        }}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={['#D4A574', '#EAC7A2']}
          style={styles.addButtonGradient}
        >
          <Feather name="plus" size={28} color="#FFF" />
        </LinearGradient>
      </TouchableOpacity>

      {/* 编辑弹窗 - 更低的透明度 */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalContainer}
        >
          <TouchableOpacity 
            style={styles.modalBackdrop} 
            activeOpacity={1}
            onPress={() => setModalVisible(false)}
          />
          
          <View style={[
            styles.modalContent, 
            { backgroundColor: 'rgba(255, 255, 255, 0.98)' }
          ]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: '#5D4E37' }]}>
                {editingIdea ? '编辑灵感' : '记录灵感'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Feather name="x" size={24} color="#A89B8C" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: '#F5F0E8',
                  color: '#5D4E37',
                  borderColor: '#E5E7EB',
                }
              ]}
              placeholder="写下你的灵感..."
              placeholderTextColor="#A89B8C"
              multiline
              value={newContent}
              onChangeText={setNewContent}
              autoFocus
            />

            <View style={styles.modalActions}>
              {editingIdea ? (
                <>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: '#FEE2E2' }]}
                    onPress={handleDeleteIdea}
                  >
                    <Feather name="trash-2" size={18} color="#D4877A" />
                    <Text style={[styles.actionButtonText, { color: '#D4877A' }]}>删除</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: '#DBEAFE' }]}
                    onPress={handleExpandToNote}
                  >
                    <Feather name="file-text" size={18} color="#8FB996" />
                    <Text style={[styles.actionButtonText, { color: '#8FB996' }]}>扩展笔记</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: '#D1FAE5' }]}
                    onPress={handleConvertToTodo}
                  >
                    <Feather name="check-square" size={18} color="#9BBF8A" />
                    <Text style={[styles.actionButtonText, { color: '#9BBF8A' }]}>转待办</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.primaryButton]}
                    onPress={handleUpdateIdea}
                  >
                    <Feather name="check" size={18} color="#FFF" />
                    <Text style={styles.primaryButtonText}>保存</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  style={[styles.actionButton, styles.primaryButton, { flex: 1 }]}
                  onPress={handleAddIdea}
                >
                  <Feather name="zap" size={18} color="#FFF" />
                  <Text style={styles.primaryButtonText}>记录灵感</Text>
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
  },
  headerGradient: {
    paddingBottom: 15,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingBottom: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 40,
  },
  canvas: {
    flex: 1,
  },
  canvasContent: {
    flexGrow: 1,
    minHeight: SCREEN_HEIGHT - 200,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 150,
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '500',
    marginBottom: 8,
  },
  emptyHint: {
    fontSize: 14,
  },
  fragmentCard: {
    position: 'absolute',
    borderRadius: 20,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#8B7355',  // 温暖棕色阴影
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  fragmentImage: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  fragmentOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 20,
    padding: 12,
    justifyContent: 'flex-end',
  },
  fragmentContent: {
    fontSize: 13,
    lineHeight: 18,
    color: '#5D4E37',
    fontWeight: '500',
    textShadowColor: 'rgba(255, 255, 255, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  fragmentEmotion: {
    fontSize: 20,
    marginTop: 6,
    textAlign: 'right',
  },
  floatingAddButton: {
    position: 'absolute',
    right: 20,
    borderRadius: 28,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#D4A574',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  addButtonGradient: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 20,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    gap: 6,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  primaryButton: {
    backgroundColor: '#D4A574',
  },
  primaryButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
