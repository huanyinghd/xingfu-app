import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useXingfu';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { EyeCareOverlay } from '@/contexts/EyeCareContext';
import { todos, Todo } from '@/utils/storage';
import { triggerDrop } from '@/utils/inventory';
import { getRandomAffirmation } from '@/utils/rewards';
import dayjs from 'dayjs';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface TodoItemProps {
  todo: Todo;
  onToggle: () => void;
  onPress: () => void;
  onDelete: () => void;
}

const TodoItem: React.FC<TodoItemProps> = ({ todo, onToggle, onPress, onDelete }) => {
  const { colors } = useTheme();
  const [scaleAnim] = useState(new Animated.Value(1));
  const [checkAnim] = useState(new Animated.Value(todo.completed ? 1 : 0));

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.98,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  // 判断是否为本周未完成
  const isThisWeek = todo.dueDate && dayjs(todo.dueDate).isSame(dayjs(), 'week');
  const showPriorityBorder = !todo.completed && todo.priority === 'high' && isThisWeek;

  const getPriorityColor = () => {
    switch (todo.priority) {
      case 'high':
        return '#D4877A';  // 柔和红
      case 'medium':
        return '#E8B87A';  // 温暖橙
      default:
        return colors.muted;
    }
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        style={[
          styles.todoItem,
          { 
            backgroundColor: colors.surface,
            borderLeftColor: showPriorityBorder ? '#8FB996' : 'transparent',  // 自然绿
            borderLeftWidth: 4,
          },
        ]}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
      >
        <TouchableOpacity
          style={[
            styles.checkbox,
            {
              backgroundColor: todo.completed ? '#10B981' : 'transparent',
              borderColor: todo.completed ? '#10B981' : getPriorityColor(),
            },
          ]}
          onPress={onToggle}
        >
          {todo.completed && (
            <Animated.View style={{ opacity: checkAnim }}>
              <Feather name="check" size={14} color="#FFF" />
            </Animated.View>
          )}
        </TouchableOpacity>

        <View style={styles.todoContent}>
          <Text
            style={[
              styles.todoText,
              {
                color: todo.completed ? colors.muted : colors.foreground,
                textDecorationLine: todo.completed ? 'line-through' : 'none',
              },
            ]}
          >
            {todo.content}
          </Text>
          
          <View style={styles.todoMeta}>
            {todo.emotion && (
              <Text style={styles.todoEmotion}>{todo.emotion}</Text>
            )}
            {todo.dueDate && (
              <Text style={[styles.todoDue, { color: colors.muted }]}>
                <Feather name="calendar" size={10} /> {dayjs(todo.dueDate).format('MM/DD')}
              </Text>
            )}
            <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor() + '20' }]}>
              <Text style={[styles.priorityText, { color: getPriorityColor() }]}>
                {todo.priority === 'high' ? '高' : todo.priority === 'medium' ? '中' : '低'}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.deleteBtn} onPress={onDelete}>
          <Feather name="x" size={18} color={colors.muted} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function TodoScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const router = useSafeRouter();

  const [todosList, setTodosList] = useState<Todo[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<Todo['priority']>('medium');
  const [dueDate, setDueDate] = useState<string | undefined>();
  const [reward, setReward] = useState<{ visible: boolean; text: string; emoji: string }>({
    visible: false,
    text: '',
    emoji: '',
  });

  const loadTodos = useCallback(async () => {
    const data = await todos.getAll();
    // 排序：本周未完成的优先，然后按创建时间
    const sorted = data.sort((a, b) => {
      // 已完成排最后
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }
      // 未完成的按创建时间倒序
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    setTodosList(sorted);
  }, []);

  useEffect(() => {
    loadTodos();
  }, [loadTodos]);

  const handleToggleTodo = async (todo: Todo) => {
    const updated = await todos.toggle(todo.id);
    if (updated?.completed) {
      // 触发掉落
      const dropResult = await triggerDrop('complete_todo');
      if (dropResult.dropped) {
        showReward(`${dropResult.emoji} 完成待办获得 ${dropResult.name} x${dropResult.quantity}！`);
      }
      // 额外奖励
      const r = getRandomAffirmation();
      showReward(r.content, r.emoji);
    }
    loadTodos();
  };

  const handleSaveTodo = async () => {
    if (!content.trim()) return;

    if (editingTodo) {
      await todos.update(editingTodo.id, {
        content,
        priority,
        dueDate,
      });
    } else {
      await todos.create(content, priority, dueDate);
    }

    resetForm();
    setModalVisible(false);
    loadTodos();
  };

  const handleDeleteTodo = async (id: string) => {
    await todos.delete(id);
    loadTodos();
  };

  const resetForm = () => {
    setEditingTodo(null);
    setContent('');
    setPriority('medium');
    setDueDate(undefined);
  };

  const showReward = (text: string, emoji: string = '✨') => {
    setReward({ visible: true, text, emoji });
    setTimeout(() => {
      setReward(prev => ({ ...prev, visible: false }));
    }, 3000);
  };

  const openEditTodo = (todo: Todo) => {
    setEditingTodo(todo);
    setContent(todo.content);
    setPriority(todo.priority);
    setDueDate(todo.dueDate);
    setModalVisible(true);
  };

  const completedCount = todosList.filter(t => t.completed).length;
  const totalCount = todosList.length;

  return (
    <View style={styles.container}>
      {/* 背景 */}
      <LinearGradient
        colors={isDark 
          ? ['#0D1026', '#1E1B4B', '#0D1026'] 
          : ['#FFFBF5', '#FFF9F0', '#FFFBF5']}
        style={StyleSheet.absoluteFill}
      />

      {/* 头部 */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>待办</Text>
        <TouchableOpacity
          onPress={() => {
            resetForm();
            setModalVisible(true);
          }}
          style={styles.addButton}
        >
          <Feather name="plus" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      {/* 统计卡片 */}
      <View style={styles.statsCard}>
        <View style={[styles.statItem, { backgroundColor: colors.surface }]}>
          <Text style={[styles.statNumber, { color: '#10B981' }]}>{completedCount}</Text>
          <Text style={[styles.statLabel, { color: colors.muted }]}>已完成</Text>
        </View>
        <View style={[styles.statItem, { backgroundColor: colors.surface }]}>
          <Text style={[styles.statNumber, { color: colors.foreground }]}>{totalCount - completedCount}</Text>
          <Text style={[styles.statLabel, { color: colors.muted }]}>进行中</Text>
        </View>
        <View style={[styles.statItem, { backgroundColor: colors.surface }]}>
          <Text style={[styles.statNumber, { color: '#8B5CF6' }]}>{totalCount}</Text>
          <Text style={[styles.statLabel, { color: colors.muted }]}>总计</Text>
        </View>
      </View>

      {/* 待办列表 */}
      <View style={styles.todosContainer}>
        {todosList.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>✅</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              所有任务都完成了！
            </Text>
            <Text style={[styles.emptyHint, { color: colors.muted }]}>
              点击右上角 + 添加新的待办
            </Text>
          </View>
        ) : (
          todosList.map(todo => (
            <TodoItem
              key={todo.id}
              todo={todo}
              onToggle={() => handleToggleTodo(todo)}
              onPress={() => openEditTodo(todo)}
              onDelete={() => handleDeleteTodo(todo.id)}
            />
          ))
        )}
      </View>

      {/* 编辑弹窗 */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ justifyContent: 'flex-end' }}
          >
            <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                  {editingTodo ? '编辑待办' : '新建待办'}
                </Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Feather name="x" size={24} color={colors.muted} />
                </TouchableOpacity>
              </View>

              <TextInput
                style={[
                  styles.input,
                  { 
                    backgroundColor: '#F8F8F8',
                    color: colors.foreground,
                  }
                ]}
                placeholder="输入待办内容..."
                placeholderTextColor={colors.muted}
                value={content}
                onChangeText={setContent}
                autoFocus
              />

              {/* 优先级选择 */}
              <View style={styles.prioritySection}>
                <Text style={[styles.priorityLabel, { color: colors.muted }]}>优先级</Text>
                <View style={styles.priorityOptions}>
                  {(['low', 'medium', 'high'] as const).map(p => (
                    <TouchableOpacity
                      key={p}
                      style={[
                        styles.priorityOption,
                        {
                          backgroundColor: priority === p 
                            ? p === 'high' ? '#EF4444' : p === 'medium' ? '#F59E0B' : '#10B981'
                            : colors.surfaceElevated,
                        },
                      ]}
                      onPress={() => setPriority(p)}
                    >
                      <Text style={[
                        styles.priorityOptionText,
                        { color: priority === p ? '#FFF' : colors.foreground }
                      ]}>
                        {p === 'high' ? '高' : p === 'medium' ? '中' : '低'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: '#10B981' }]}
                onPress={handleSaveTodo}
              >
                <Feather name="check" size={18} color="#FFF" />
                <Text style={styles.saveButtonText}>
                  {editingTodo ? '保存' : '添加'}
                </Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
          <EyeCareOverlay />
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
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsCard: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 20,
    gap: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 16,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 4,
  },
  todosContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  todoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  todoContent: {
    flex: 1,
  },
  todoText: {
    fontSize: 15,
    lineHeight: 20,
  },
  todoMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 8,
  },
  todoEmotion: {
    fontSize: 14,
  },
  todoDue: {
    fontSize: 11,
  },
  priorityBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  priorityText: {
    fontSize: 10,
    fontWeight: '600',
  },
  deleteBtn: {
    padding: 8,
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
  },
  prioritySection: {
    marginTop: 16,
  },
  priorityLabel: {
    fontSize: 14,
    marginBottom: 8,
  },
  priorityOptions: {
    flexDirection: 'row',
    gap: 12,
  },
  priorityOption: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  priorityOptionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 20,
    gap: 8,
  },
  saveButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  rewardToast: {
    position: 'absolute',
    bottom: 120,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(16, 185, 129, 0.95)',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#10B981',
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
