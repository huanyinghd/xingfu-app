import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  TextInput,
  Modal,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme, useStars } from '@/hooks/useXingfu';
import { ideas, Idea, IdeaShape } from '@/utils/storage';
import { triggerDrop } from '@/utils/inventory';
import { getRandomAffirmation } from '@/utils/rewards';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// 形状权重分布
const SHAPE_WEIGHTS = {
  rectangle: 0.40,   // 40%
  circle: 0.10,      // 10%
  ellipse: 0.15,     // 15%
  softRect: 0.15,    // 15%
  smallSquare: 0.10,  // 10%
  standard: 0.10,    // 10%
};

const IDEA_SHAPES: IdeaShape[] = ['rectangle', 'circle', 'ellipse', 'softRect', 'smallSquare', 'standard'];

const getWeightedShape = (): IdeaShape => {
  const rand = Math.random();
  let cumulative = 0;
  for (const [shape, weight] of Object.entries(SHAPE_WEIGHTS)) {
    cumulative += weight;
    if (rand <= cumulative) return shape as IdeaShape;
  }
  return 'rectangle';
};

// 确定性随机位置生成（避免重叠）
const generatePosition = (existingIdeas: Idea[], cardWidth: number, cardHeight: number): { x: number; y: number; rotation: number } => {
  const padding = 20;
  const maxX = SCREEN_WIDTH - cardWidth - padding;
  const maxY = SCREEN_HEIGHT - cardHeight - 200;
  
  let attempts = 0;
  let bestPosition = {
    x: padding + Math.random() * (maxX - padding),
    y: 100 + Math.random() * (maxY - 100),
    rotation: (Math.random() - 0.5) * 15,
  };
  
  while (attempts < 20) {
    const testX = padding + Math.random() * (maxX - padding);
    const testY = 100 + Math.random() * (maxY - 100);
    const testRotation = (Math.random() - 0.5) * 15;
    
    let overlaps = false;
    for (const existing of existingIdeas) {
      const dx = Math.abs(testX - existing.position.x * SCREEN_WIDTH);
      const dy = Math.abs(testY - existing.position.y * SCREEN_HEIGHT);
      if (dx < cardWidth * 0.7 && dy < cardHeight * 0.7) {
        overlaps = true;
        break;
      }
    }
    
    if (!overlaps) {
      bestPosition = { x: testX, y: testY, rotation: testRotation };
      break;
    }
    attempts++;
  }
  
  return {
    x: bestPosition.x / SCREEN_WIDTH * 100,
    y: bestPosition.y / SCREEN_HEIGHT * 100,
    rotation: bestPosition.rotation,
  };
};

interface StickyNoteProps {
  idea: Idea;
  onPress: () => void;
  onPin: () => void;
}

const StickyNote: React.FC<StickyNoteProps> = ({ idea, onPress, onPin }) => {
  const { colors } = useTheme();
  const [scaleAnim] = useState(new Animated.Value(1));
  const [expanded, setExpanded] = useState(false);

  const getShapeStyle = useMemo(() => {
    const baseWidth = SCREEN_WIDTH * 0.32;
    switch (idea.shape) {
      case 'circle':
        return { 
          width: baseWidth, 
          height: baseWidth, 
          borderRadius: baseWidth / 2,
          borderWidth: 0,
        };
      case 'ellipse':
        return { 
          width: baseWidth * 1.3, 
          height: baseWidth * 0.8, 
          borderRadius: baseWidth * 0.6,
          borderWidth: 0,
        };
      case 'softRect':
        return { 
          width: baseWidth, 
          height: baseWidth * 0.9, 
          borderRadius: 24,
          borderWidth: 0,
        };
      case 'smallSquare':
        return { 
          width: baseWidth * 0.6, 
          height: baseWidth * 0.6, 
          borderRadius: 8,
          borderWidth: 0,
        };
      case 'standard':
        return { 
          width: baseWidth * 1.1, 
          height: baseWidth, 
          borderRadius: 4,
          borderWidth: 0,
        };
      default: // rectangle
        return { 
          width: baseWidth, 
          height: baseWidth * 0.85, 
          borderRadius: 16,
          borderWidth: 0,
        };
    }
  }, [idea.shape]);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.95,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const handleLongPress = () => {
    onPin();
  };

  return (
    <Animated.View
      style={[
        styles.stickyNote,
        {
          backgroundColor: idea.pinned ? '#8B5CF6' : colors.surface,
          transform: [
            { rotate: `${idea.rotation}deg` },
            { scale: scaleAnim },
          ],
          left: idea.position.x,
          top: idea.position.y,
        },
        getShapeStyle,
      ]}
    >
      <TouchableOpacity
        activeOpacity={1}
        onPress={onPress}
        onLongPress={handleLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={styles.stickyNoteTouchable}
      >
        {/* 图钉效果 */}
        {idea.pinned && (
          <View style={styles.pinContainer}>
            <View style={styles.pin}>
              <View style={styles.pinHead} />
              <View style={styles.pinPoint} />
            </View>
          </View>
        )}
        
        <Text
          style={[
            styles.stickyNoteText,
            { color: idea.pinned ? '#FFF' : colors.foreground },
          ]}
          numberOfLines={expanded ? undefined : 5}
        >
          {idea.content}
        </Text>
        
        {idea.emotion && (
          <Text style={styles.stickyNoteEmotion}>{idea.emotion}</Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function IdeasScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const stars = useStars(50);

  const [ideasList, setIdeasList] = useState<Idea[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingIdea, setEditingIdea] = useState<Idea | null>(null);
  const [newContent, setNewContent] = useState('');
  const [selectedShape, setSelectedShape] = useState<IdeaShape>('rectangle');
  const [expandedIdeaId, setExpandedIdeaId] = useState<string | null>(null);
  const [reward, setReward] = useState<{ visible: boolean; text: string; emoji: string }>({
    visible: false,
    text: '',
    emoji: '',
  });

  const loadIdeas = useCallback(async () => {
    const data = await ideas.getAll();
    setIdeasList(data);
  }, []);

  useEffect(() => {
    loadIdeas();
  }, [loadIdeas]);

  const handleAddIdea = async () => {
    if (!newContent.trim()) return;
    
    const shape = getWeightedShape();
    const position = generatePosition(ideasList, SCREEN_WIDTH * 0.35, SCREEN_WIDTH * 0.35);
    
    await ideas.create(newContent, shape);
    
    // 触发掉落
    const dropResult = await triggerDrop('create_idea');
    if (dropResult.dropped) {
      showReward(`${dropResult.emoji} 获得 ${dropResult.name} x${dropResult.quantity}！`);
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

  const handleDeleteIdea = async (id: string) => {
    await ideas.delete(id);
    setEditingIdea(null);
    setModalVisible(false);
    loadIdeas();
  };

  const handlePinIdea = async (idea: Idea) => {
    await ideas.update(idea.id, { pinned: !idea.pinned });
    loadIdeas();
  };

  const handleConvertToTodo = async () => {
    if (!editingIdea) return;
    // 显示提示，实际创建待办逻辑在待办模块处理
    setEditingIdea(null);
    setModalVisible(false);
    showReward('已转化为待办！');
  };

  const handleExpandToNote = async () => {
    if (!editingIdea) return;
    // 显示提示，实际创建笔记逻辑在笔记模块处理
    setEditingIdea(null);
    setModalVisible(false);
    showReward('已扩展为笔记！');
  };

  const showReward = (text: string) => {
    const r = getRandomAffirmation();
    setReward({ visible: true, text, emoji: r.emoji });
    setTimeout(() => {
      setReward(prev => ({ ...prev, visible: false }));
    }, 3000);
  };

  return (
    <View style={styles.container}>
      {/* 背景 */}
      <LinearGradient
        colors={isDark 
          ? ['#0D1026', '#1E1B4B', '#0D1026'] 
          : ['#FFFBF5', '#FFF9F0', '#FFFBF5']}
        style={StyleSheet.absoluteFill}
      />

      {/* 星星层（夜间） */}
      {isDark && stars.map(star => (
        <View
          key={star.id}
          style={[
            styles.star,
            {
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: star.size,
              height: star.size,
              opacity: star.opacity,
            },
          ]}
        />
      ))}

      {/* 画布区域 */}
      <ScrollView
        style={styles.canvas}
        contentContainerStyle={[styles.canvasContent, { paddingBottom: insets.bottom + 100 }]}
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
          ideasList.map(idea => (
            <StickyNote
              key={idea.id}
              idea={idea}
              onPress={() => {
                setEditingIdea(idea);
                setNewContent(idea.content);
                setModalVisible(true);
              }}
              onPin={() => handlePinIdea(idea)}
            />
          ))
        )}
      </ScrollView>

      {/* 固定添加按钮 */}
      <TouchableOpacity 
        style={styles.floatingAddButton}
        onPress={() => {
          setEditingIdea(null);
          setNewContent('');
          setModalVisible(true);
        }}
        activeOpacity={0.8}
      >
        <Feather name="plus" size={28} color="#FFF" />
      </TouchableOpacity>

      {/* 编辑弹窗 */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                {editingIdea ? '编辑灵感' : '记录灵感'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Feather name="x" size={24} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.input,
                { 
                  backgroundColor: isDark ? colors.surfaceElevated : '#F8F8F8',
                  color: colors.foreground,
                }
              ]}
              placeholder="写下你的灵感..."
              placeholderTextColor={colors.muted}
              multiline
              value={newContent}
              onChangeText={setNewContent}
              autoFocus
            />

            {!editingIdea && (
              <View style={styles.shapeSelector}>
                <Text style={[styles.shapeLabel, { color: colors.muted }]}>选择形状</Text>
                <View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.shapeOptions}>
                      {IDEA_SHAPES.map(shapeType => (
                        <TouchableOpacity
                          key={shapeType}
                          style={[
                            styles.shapeOption,
                            {
                              backgroundColor: selectedShape === shapeType 
                                ? '#8B5CF6' 
                                : colors.surfaceElevated,
                            },
                          ]}
                          onPress={() => setSelectedShape(shapeType)}
                      >
                        <Text style={[styles.shapeText, { color: selectedShape === shapeType ? '#FFF' : colors.foreground }]}>
                          {shapeType === 'rectangle' ? '圆角矩形' :
                           shapeType === 'circle' ? '圆形' :
                           shapeType === 'ellipse' ? '椭圆' :
                           shapeType === 'softRect' ? '柔和矩形' :
                           shapeType === 'smallSquare' ? '小方片' : '标准矩形'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
              </View>
            )}

            <View style={styles.modalActions}>
              {editingIdea ? (
                <>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: '#FEE2E2' }]}
                    onPress={() => handleDeleteIdea(editingIdea.id)}
                  >
                    <Feather name="trash-2" size={18} color="#EF4444" />
                    <Text style={[styles.actionButtonText, { color: '#EF4444' }]}>删除</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: '#DBEAFE' }]}
                    onPress={handleExpandToNote}
                  >
                    <Feather name="file-text" size={18} color="#3B82F6" />
                    <Text style={[styles.actionButtonText, { color: '#3B82F6' }]}>扩展笔记</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: '#D1FAE5' }]}
                    onPress={handleConvertToTodo}
                  >
                    <Feather name="check-square" size={18} color="#10B981" />
                    <Text style={[styles.actionButtonText, { color: '#10B981' }]}>转待办</Text>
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
        </View>
      </Modal>

      {/* 奖励提示 */}
      {reward.visible && (
        <View style={styles.rewardToast}>
          <Text style={styles.rewardEmoji}>{reward.emoji}</Text>
          <Text style={styles.rewardText}>{reward.text}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  star: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  canvas: {
    flex: 1,
  },
  canvasContent: {
    minHeight: '100%',
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 200,
  },
  emptyEmoji: {
    fontSize: 60,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptyHint: {
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  stickyNote: {
    position: 'absolute',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  stickyNoteTouchable: {
    flex: 1,
    padding: 12,
    justifyContent: 'flex-start',
  },
  pinContainer: {
    position: 'absolute',
    top: -6,
    left: '50%',
    marginLeft: -6,
    zIndex: 10,
  },
  pin: {
    width: 12,
    height: 18,
    alignItems: 'center',
  },
  pinHead: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#DC2626',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  pinPoint: {
    width: 4,
    height: 8,
    backgroundColor: '#9CA3AF',
    marginTop: -2,
  },
  stickyNoteText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  stickyNoteEmotion: {
    fontSize: 20,
    position: 'absolute',
    bottom: 8,
    right: 8,
  },
  floatingAddButton: {
    position: 'absolute',
    bottom: 100,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  input: {
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: 'top',
  },
  shapeSelector: {
    marginTop: 16,
  },
  shapeLabel: {
    fontSize: 14,
    marginBottom: 12,
  },
  shapeOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  shapeOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  shapeText: {
    fontSize: 13,
    fontWeight: '500',
  },
  modalActions: {
    flexDirection: 'row',
    marginTop: 20,
    gap: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  primaryButton: {
    backgroundColor: '#8B5CF6',
  },
  primaryButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  rewardToast: {
    position: 'absolute',
    bottom: 180,
    left: 24,
    right: 24,
    backgroundColor: 'rgba(139, 92, 246, 0.95)',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  rewardEmoji: {
    fontSize: 24,
  },
  rewardText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
});
