import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useXingfu';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { search, Idea, Note, Todo } from '@/utils/storage';

type TabType = 'all' | 'ideas' | 'notes' | 'todos';

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const router = useSafeRouter();

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = useCallback(async () => {
    if (!query.trim()) return;
    
    const results = await search.search(query);
    setIdeas(results.ideas);
    setNotes(results.notes);
    setTodos(results.todos);
    setHasSearched(true);
  }, [query]);

  const totalResults = ideas.length + notes.length + todos.length;

  const highlightText = (text: string, highlight: string) => {
    if (!highlight.trim()) return <Text>{text}</Text>;
    
    const parts = text.split(new RegExp(`(${highlight})`, 'gi'));
    return (
      <Text>
        {parts.map((part, index) => 
          part.toLowerCase() === highlight.toLowerCase() 
            ? <Text key={index} style={{ backgroundColor: '#8B5CF630', color: '#8B5CF6' }}>{part}</Text>
            : part
        )}
      </Text>
    );
  };

  const renderIdeaItem = (idea: Idea) => (
    <View key={idea.id} style={[styles.resultCard, { backgroundColor: colors.surface }]}>
      <View style={styles.resultHeader}>
        <Text style={styles.resultEmoji}>✨</Text>
        <Text style={[styles.resultType, { color: '#8B5CF6' }]}>灵感</Text>
      </View>
      <Text style={[styles.resultContent, { color: colors.foreground }]}>
        {highlightText(idea.content, query)}
      </Text>
    </View>
  );

  const renderNoteItem = (note: Note) => (
    <View key={note.id} style={[styles.resultCard, { backgroundColor: colors.surface }]}>
      <View style={styles.resultHeader}>
        <Text style={styles.resultEmoji}>📝</Text>
        <Text style={[styles.resultType, { color: '#3B82F6' }]}>笔记</Text>
      </View>
      <Text style={[styles.resultTitle, { color: colors.foreground }]}>
        {highlightText(note.title || '无标题', query)}
      </Text>
      <Text style={[styles.resultContent, { color: colors.muted }]} numberOfLines={2}>
        {highlightText(note.content, query)}
      </Text>
    </View>
  );

  const renderTodoItem = (todo: Todo) => (
    <View key={todo.id} style={[styles.resultCard, { backgroundColor: colors.surface }]}>
      <View style={styles.resultHeader}>
        <Text style={styles.resultEmoji}>✅</Text>
        <Text style={[styles.resultType, { color: '#10B981' }]}>待办</Text>
        {todo.completed && (
          <View style={[styles.completedBadge, { backgroundColor: '#10B98120' }]}>
            <Text style={[styles.completedText, { color: '#10B981' }]}>已完成</Text>
          </View>
        )}
      </View>
      <Text style={[styles.resultContent, { color: colors.foreground }]}>
        {highlightText(todo.content, query)}
      </Text>
    </View>
  );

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
        <Text style={[styles.title, { color: colors.foreground }]}>搜索</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* 搜索框 */}
      <View style={styles.searchContainer}>
        <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
          <Feather name="search" size={18} color={colors.muted} />
          <TextInput
            style={[styles.searchInput, { color: colors.foreground }]}
            placeholder="搜索灵感、笔记、待办..."
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
            autoFocus
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => {
              setQuery('');
              setHasSearched(false);
            }}>
              <Feather name="x" size={18} color={colors.muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Tab切换 */}
      <View style={styles.tabs}>
        {(['all', 'ideas', 'notes', 'todos'] as TabType[]).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.tab,
              activeTab === tab && { backgroundColor: '#8B5CF6' },
            ]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[
              styles.tabText,
              { color: activeTab === tab ? '#FFF' : colors.muted }
            ]}>
              {tab === 'all' ? '全部' : 
               tab === 'ideas' ? '灵感' : 
               tab === 'notes' ? '笔记' : '待办'}
              {tab === 'all' && hasSearched && totalResults > 0 && (
                <Text style={styles.tabCount}> ({totalResults})</Text>
              )}
              {tab === 'ideas' && hasSearched && ideas.length > 0 && (
                <Text style={styles.tabCount}> ({ideas.length})</Text>
              )}
              {tab === 'notes' && hasSearched && notes.length > 0 && (
                <Text style={styles.tabCount}> ({notes.length})</Text>
              )}
              {tab === 'todos' && hasSearched && todos.length > 0 && (
                <Text style={styles.tabCount}> ({todos.length})</Text>
              )}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 结果列表 */}
      <ScrollView 
        style={styles.results}
        contentContainerStyle={styles.resultsContent}
        showsVerticalScrollIndicator={false}
      >
        {!hasSearched ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>🔍</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              输入关键词开始搜索
            </Text>
          </View>
        ) : totalResults === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>😢</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              没有找到相关内容
            </Text>
            <Text style={[styles.emptyHint, { color: colors.muted }]}>
              试试其他关键词
            </Text>
          </View>
        ) : (
          <>
            {(activeTab === 'all' || activeTab === 'ideas') && ideas.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { color: colors.muted }]}>
                  灵感 {ideas.length}
                </Text>
                {ideas.map(renderIdeaItem)}
              </>
            )}
            
            {(activeTab === 'all' || activeTab === 'notes') && notes.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { color: colors.muted }]}>
                  笔记 {notes.length}
                </Text>
                {notes.map(renderNoteItem)}
              </>
            )}
            
            {(activeTab === 'all' || activeTab === 'todos') && todos.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { color: colors.muted }]}>
                  待办 {todos.length}
                </Text>
                {todos.map(renderTodoItem)}
              </>
            )}
          </>
        )}
      </ScrollView>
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
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 8,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  tabCount: {
    fontSize: 12,
  },
  results: {
    flex: 1,
  },
  resultsContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  resultCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  resultEmoji: {
    fontSize: 14,
  },
  resultType: {
    fontSize: 12,
    fontWeight: '600',
  },
  completedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 8,
  },
  completedText: {
    fontSize: 10,
    fontWeight: '600',
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  resultContent: {
    fontSize: 14,
    lineHeight: 20,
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
