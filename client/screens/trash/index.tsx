import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useXingfu';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { trash, TrashItem } from '@/utils/storage';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const getTypeInfo = (type: string) => {
  switch (type) {
    case 'idea':
      return { emoji: '✨', label: '灵感', color: '#8B5CF6' };
    case 'note':
      return { emoji: '📝', label: '笔记', color: '#3B82F6' };
    case 'todo':
      return { emoji: '✅', label: '待办', color: '#10B981' };
    default:
      return { emoji: '📄', label: '文件', color: '#9CA3AF' };
  }
};

const getContent = (item: TrashItem): string => {
  switch (item.type) {
    case 'idea':
      return (item.data as any).content;
    case 'note':
      return (item.data as any).title || (item.data as any).content;
    case 'todo':
      return (item.data as any).content;
    default:
      return '';
  }
};

export default function TrashScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const router = useSafeRouter();

  const [trashItems, setTrashItems] = useState<TrashItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadTrash = useCallback(async () => {
    const items = await trash.getAll();
    setTrashItems(items);
  }, []);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadTrash();
    setRefreshing(false);
  };

  const handleRestore = async (id: string) => {
    await trash.restore(id);
    loadTrash();
  };

  const handlePermanentDelete = (id: string) => {
    Alert.alert(
      '永久删除',
      '确定要永久删除吗？此操作不可恢复。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            await trash.permanentDelete(id);
            loadTrash();
          },
        },
      ]
    );
  };

  const handleEmptyTrash = () => {
    Alert.alert(
      '清空回收站',
      '确定要清空所有回收站内容吗？此操作不可恢复。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '清空',
          style: 'destructive',
          onPress: async () => {
            await trash.empty();
            loadTrash();
          },
        },
      ]
    );
  };

  const getDaysLeft = (deletedAt: string): number => {
    const deleted = dayjs(deletedAt);
    const expires = deleted.add(30, 'day');
    const daysLeft = expires.diff(dayjs(), 'day');
    return Math.max(0, daysLeft);
  };

  const renderItem = ({ item }: { item: TrashItem }) => {
    const typeInfo = getTypeInfo(item.type);
    const content = getContent(item);
    const daysLeft = getDaysLeft(item.deletedAt);

    return (
      <View style={[styles.itemCard, { backgroundColor: colors.surface }]}>
        <View style={styles.itemHeader}>
          <View style={styles.itemType}>
            <Text style={styles.itemEmoji}>{typeInfo.emoji}</Text>
            <Text style={[styles.itemTypeText, { color: typeInfo.color }]}>
              {typeInfo.label}
            </Text>
          </View>
          <View style={[styles.daysLeftBadge, { backgroundColor: daysLeft <= 7 ? '#EF444420' : colors.surfaceElevated }]}>
            <Text style={[styles.daysLeftText, { color: daysLeft <= 7 ? '#EF4444' : colors.muted }]}>
              {daysLeft}天后永久删除
            </Text>
          </View>
        </View>
        
        <Text 
          style={[styles.itemContent, { color: colors.foreground }]} 
          numberOfLines={2}
        >
          {content}
        </Text>
        
        <Text style={[styles.deletedTime, { color: colors.muted }]}>
          删除于 {dayjs(item.deletedAt).fromNow()}
        </Text>
        
        <View style={styles.itemActions}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: '#10B98120' }]}
            onPress={() => handleRestore(item.id)}
          >
            <Feather name="rotate-ccw" size={16} color="#10B981" />
            <Text style={[styles.actionButtonText, { color: '#10B981' }]}>恢复</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: '#EF444420' }]}
            onPress={() => handlePermanentDelete(item.id)}
          >
            <Feather name="trash-2" size={16} color="#EF4444" />
            <Text style={[styles.actionButtonText, { color: '#EF4444' }]}>永久删除</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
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

      {/* 头部 */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>回收站</Text>
        {trashItems.length > 0 && (
          <TouchableOpacity onPress={handleEmptyTrash} style={styles.emptyButton}>
            <Feather name="trash" size={20} color="#EF4444" />
          </TouchableOpacity>
        )}
      </View>

      {/* 说明 */}
      <View style={[styles.infoCard, { backgroundColor: colors.surface }]}>
        <Feather name="info" size={18} color={colors.muted} />
        <Text style={[styles.infoText, { color: colors.muted }]}>
          回收站中的内容将在30天后自动清理
        </Text>
      </View>

      {/* 列表 */}
      <FlatList
        data={trashItems}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>🗑️</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              回收站是空的
            </Text>
            <Text style={[styles.emptyHint, { color: colors.muted }]}>
              删除的内容会出现在这里
            </Text>
          </View>
        }
      />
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
  emptyButton: {
    padding: 8,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 12,
    borderRadius: 12,
    gap: 10,
  },
  infoText: {
    fontSize: 13,
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  itemCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  itemType: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemEmoji: {
    fontSize: 16,
  },
  itemTypeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  daysLeftBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  daysLeftText: {
    fontSize: 11,
    fontWeight: '500',
  },
  itemContent: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
  deletedTime: {
    fontSize: 12,
    marginBottom: 12,
  },
  itemActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyState: {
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
});
