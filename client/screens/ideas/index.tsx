import React, { useState, useEffect, useCallback } from 'react';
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
  Easing,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme, useStars } from '@/hooks/useXingfu';
import { ideas, Idea, IdeaShape, IDEA_SHAPES } from '@/utils/storage';
import { triggerDrop } from '@/utils/inventory';
import { getRandomAffirmation } from '@/utils/rewards';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface StickyNoteProps {
  idea: Idea;
  onPress: () => void;
  onPin: () => void;
}

const StickyNote: React.FC<StickyNoteProps> = ({ idea, onPress, onPin }) => {
  const { colors } = useTheme();
  const [scaleAnim] = useState(new Animated.Value(1));

  const getShapeStyle = () => {
    switch (idea.shape) {
      case 'circle':
        return { borderRadius: SCREEN_WIDTH * 0.3 };
      case 'ellipse':
        return { borderRadius: SCREEN_WIDTH * 0.3, width: SCREEN_WIDTH * 0.45 };
      case 'softRect':
        return { borderRadius: 24 };
      case 'smallSquare':
        return { borderRadius: 8 };
      default:
        return { borderRadius: 16 };
    }
  };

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
          left: `${idea.position.x}%`,
          top: `${idea.position.y}%`,
        },
        getShapeStyle(),
      ]}
    >
      <TouchableOpacity
        activeOpacity={1}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={styles.stickyNoteTouchable}
      >
        {/* 图钉 */}
        {idea.pinned && (
          <View style={styles.pin}>
            <Feather name="circle" size={8} color="#FFF" />
          </View>
        )}
        
        <Text
          style={[
            styles.stickyNoteText,
            { color: idea.pinned ? '#FFF' : colors.foreground },
          ]}
          numberOfLines={6}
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
    
    const shapes: IdeaShape[] = ['rectangle', 'circle', 'ellipse', 'softRect', 'smallSquare', 'standard'];
    const randomShape = shapes[Math.floor(Math.random() * shapes.length)];
    
    await ideas.create(newContent, randomShape);
    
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

  const handleConvertToTodo = async (idea: Idea) => {
    // 触发掉落
    await triggerDrop('create_idea');
    // 这里会跳转到待办创建页面，传递内容
    setEditingIdea(null);
    setModalVisible(false);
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

      {/* 头部 */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => {}} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>灵感碎片</Text>
        <TouchableOpacity 
          onPress={() => {
            setEditingIdea(null);
            setNewContent('');
            setModalVisible(true);
          }}
          style={styles.addButton}
        >
          <Feather name="plus" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      {/* 画布区域 */}
      <ScrollView
        style={styles.canvas}
        contentContainerStyle={styles.canvasContent}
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
                            borderRadius: shapeType === 'circle' ? 50 : 
                                         shapeType === 'ellipse' ? 40 : 
                                         shapeType === 'smallSquare' ? 8 : 16,
                          },
                        ]}
                        onPress={() => setSelectedShape(shapeType)}
                      >
                        <Text style={styles.shapeEmoji}>
                          {shapeType === 'circle' ? '⚫' : 
                           shapeType === 'ellipse' ? '🥚' : '📄'}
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
                    style={[styles.actionButton, { backgroundColor: colors.surfaceElevated }]}
                    onPress={() => handleDeleteIdea(editingIdea.id)}
                  >
                    <Feather name="trash-2" size={18} color="#EF4444" />
                    <Text style={styles.actionButtonTextDanger}>删除</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: '#10B98120' }]}
                    onPress={() => handleConvertToTodo(editingIdea)}
                  >
                    <Feather name="check-square" size={18} color="#10B981" />
                    <Text style={styles.actionButtonTextGreen}>转待办</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvas: {
    flex: 1,
  },
  canvasContent: {
    minHeight: '100%',
    paddingHorizontal: 10,
    paddingBottom: 100,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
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
    width: SCREEN_WIDTH * 0.35,
    minHeight: 100,
    padding: 12,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  stickyNoteTouchable: {
    flex: 1,
  },
  pin: {
    position: 'absolute',
    top: -4,
    left: '50%',
    marginLeft: -4,
  },
  stickyNoteText: {
    fontSize: 13,
    lineHeight: 18,
  },
  stickyNoteEmotion: {
    fontSize: 16,
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  input: {
    borderRadius: 12,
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
    marginBottom: 8,
  },
  shapeOptions: {
    flexDirection: 'row',
    gap: 12,
  },
  shapeOption: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shapeEmoji: {
    fontSize: 24,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 6,
  },
  actionButtonTextDanger: {
    color: '#EF4444',
    fontWeight: '600',
  },
  actionButtonTextGreen: {
    color: '#10B981',
    fontWeight: '600',
  },
  primaryButton: {
    backgroundColor: '#8B5CF6',
  },
  primaryButtonText: {
    color: '#FFF',
    fontWeight: '600',
  },
  rewardToast: {
    position: 'absolute',
    bottom: 120,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(139, 92, 246, 0.95)',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  rewardEmoji: {
    fontSize: 24,
    marginRight: 12,
  },
  rewardText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
});
