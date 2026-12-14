import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  FlatList,
  Image,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useTheme } from '@/hooks/useXingfu';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useEyeCare, EyeCareOverlay } from '@/contexts/EyeCareContext';
import { notes, Note } from '@/utils/storage';
import { EMOTIONS, MATERIALS } from '@/utils/theme';
import { triggerDrop } from '@/utils/inventory';

interface NoteCardProps {
  note: Note;
  onPress: () => void;
}

const NoteCard: React.FC<NoteCardProps> = ({ note, onPress }) => {
  const { colors } = useTheme();
  const [emotion] = EMOTIONS.filter(e => e.id === note.emotion);

  return (
    <TouchableOpacity
      style={[styles.noteCard, { backgroundColor: colors.surface }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.noteCardHeader}>
        {emotion && (
          <Text style={styles.noteCardEmotion}>{emotion.emoji}</Text>
        )}
        <Text style={[styles.noteCardDate, { color: colors.muted }]}>
          {note.updatedAt ? new Date(note.updatedAt).toLocaleDateString() : ''}
        </Text>
      </View>
      <Text style={[styles.noteCardTitle, { color: colors.foreground }]} numberOfLines={1}>
        {note.title || '无标题'}
      </Text>
      <Text style={[styles.noteCardContent, { color: colors.muted }]} numberOfLines={3}>
        {note.content}
      </Text>
      {note.images && note.images.length > 0 && (
        <View style={styles.noteCardImages}>
          {note.images.slice(0, 3).map((img, idx) => (
            <Image key={idx} source={{ uri: img }} style={styles.noteCardImage} />
          ))}
          {note.images.length > 3 && (
            <View style={[styles.noteCardMoreImages, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.noteCardMoreImagesText, { color: colors.muted }]}>
                +{note.images.length - 3}
              </Text>
            </View>
          )}
        </View>
      )}
      <View style={styles.noteCardFooter}>
        <Text style={[styles.noteCardWords, { color: colors.muted }]}>
          {note.wordCount} 字
        </Text>
        {note.tags && note.tags.length > 0 && (
          <View style={styles.noteCardTags}>
            {note.tags.slice(0, 2).map((tag, idx) => (
              <View key={idx} style={[styles.tag, { backgroundColor: '#D4A57420' }]}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

export default function NotesScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const router = useSafeRouter();

  const [notesList, setNotesList] = useState<Note[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedEmotion, setSelectedEmotion] = useState<string | undefined>();
  const [images, setImages] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  // 键盘避让：记录当前聚焦的输入框，供多行正文自动滚动跟随光标
  const [focusedField, setFocusedField] = useState<'title' | 'content' | 'tag' | null>(null);
  const editorScrollRef = useRef<any>(null);

  const loadNotes = useCallback(async () => {
    const data = await notes.getAll();
    setNotesList(data.sort((a, b) => 
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    ));
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleSaveNote = async () => {
    if (!content.trim()) return;

    if (editingNote) {
      await notes.update(editingNote.id, {
        title,
        content,
        emotion: selectedEmotion,
        images,
        tags,
      });
    } else {
      const newNote = await notes.create(title || '无标题', content);
      await notes.update(newNote.id, {
        emotion: selectedEmotion,
        images,
        tags,
      });

      // 触发掉落
      if (content.length >= 300) {
        await triggerDrop('deep_note', { wordCount: content.length });
      }
    }

    resetForm();
    setModalVisible(false);
    loadNotes();
  };

  const handleDeleteNote = async () => {
    if (!editingNote) return;
    await notes.delete(editingNote.id);
    resetForm();
    setModalVisible(false);
    loadNotes();
  };

  const resetForm = () => {
    setEditingNote(null);
    setTitle('');
    setContent('');
    setSelectedEmotion(undefined);
    setImages([]);
    setTags([]);
    setTagInput('');
  };

  const handleAddImage = async () => {
    if (images.length >= 5) {
      return;
    }
    
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setImages([...images, result.assets[0].uri]);
    }
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const openNote = (note: Note) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setSelectedEmotion(note.emotion);
    setImages(note.images || []);
    setTags(note.tags || []);
    setModalVisible(true);
  };

  const filteredNotes = notesList.filter(note => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      note.title.toLowerCase().includes(query) ||
      note.content.toLowerCase().includes(query)
    );
  });

  return (
    <View style={styles.container}>
      {/* 背景 */}
      <LinearGradient
        colors={isDark 
          ? ['#2C2418', '#3D3224', '#2C2418'] 
          : ['#FFFBF5', '#FFF9F0', '#FFFBF5']}
        style={StyleSheet.absoluteFill}
      />

      {/* 头部 */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>笔记</Text>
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

      {/* 搜索栏 */}
      <View style={styles.searchContainer}>
        <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
          <Feather name="search" size={18} color={colors.muted} />
          <TextInput
            style={[styles.searchInput, { color: colors.foreground }]}
            placeholder="搜索笔记..."
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Feather name="x" size={18} color={colors.muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* 笔记列表 */}
      <FlatList
        data={filteredNotes}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <NoteCard note={item} onPress={() => openNote(item)} />
        )}
        contentContainerStyle={styles.notesList}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>📝</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              {searchQuery ? '没有找到相关笔记' : '还没有笔记呢'}
            </Text>
            {!searchQuery && (
              <Text style={[styles.emptyHint, { color: colors.muted }]}>
                点击右上角 + 创建第一篇笔记
              </Text>
            )}
          </View>
        }
      />

      {/* 编辑弹窗 */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { paddingTop: insets.top + 12 }]}>
            <TouchableOpacity onPress={() => {
              resetForm();
              setModalVisible(false);
            }}>
              <Text style={[styles.modalCancel, { color: colors.muted }]}>取消</Text>
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {editingNote ? '编辑笔记' : '新建笔记'}
            </Text>
            <TouchableOpacity onPress={handleSaveNote}>
              <Text style={styles.modalSave}>保存</Text>
            </TouchableOpacity>
          </View>

          <KeyboardAwareScrollView
            ref={editorScrollRef}
            style={styles.modalContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
            enableOnAndroid
            extraScrollHeight={24}
            contentContainerStyle={{ paddingBottom: 48 }}
          >
            {/* 标题 */}
            <TextInput
              style={[styles.titleInput, { color: colors.foreground }]}
              placeholder="标题"
              placeholderTextColor={colors.muted}
              value={title}
              onChangeText={setTitle}
              onFocus={() => setFocusedField('title')}
              onBlur={() => setFocusedField(null)}
            />

            {/* 心情选择 */}
            <View style={styles.emotionSection}>
              <Text style={[styles.emotionLabel, { color: colors.muted }]}>今天的心情</Text>
              <View style={styles.emotionOptions}>
                {EMOTIONS.map(emotion => (
                  <TouchableOpacity
                    key={emotion.id}
                    style={[
                      styles.emotionOption,
                      {
                        backgroundColor: selectedEmotion === emotion.id 
                          ? '#D4A574' 
                          : colors.surface,
                      },
                    ]}
                    onPress={() => setSelectedEmotion(
                      selectedEmotion === emotion.id ? undefined : emotion.id
                    )}
                  >
                    <Text style={styles.emotionEmoji}>{emotion.emoji}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* 内容 */}
            <TextInput
              style={[styles.contentInput, { color: colors.foreground, backgroundColor: colors.surface }]}
              placeholder="写下你的想法..."
              placeholderTextColor={colors.muted}
              multiline
              value={content}
              onChangeText={setContent}
              textAlignVertical="top"
              onFocus={() => setFocusedField('content')}
              onBlur={() => setFocusedField(null)}
              onContentSizeChange={() => {
                // 多行正文增高时自动滚动，保证光标始终在键盘上方可见
                if (focusedField === 'content') {
                  requestAnimationFrame(() => {
                    editorScrollRef.current?.scrollToEnd({ animated: true });
                  });
                }
              }}
            />

            {/* 图片 */}
            <View style={styles.imagesSection}>
              <View style={styles.imagesSectionHeader}>
                <Text style={[styles.imagesLabel, { color: colors.muted }]}>图片 ({images.length}/5)</Text>
                <TouchableOpacity onPress={handleAddImage} disabled={images.length >= 5}>
                  <Feather 
                    name="plus-circle" 
                    size={24} 
                    color={images.length >= 5 ? colors.muted : '#D4A574'} 
                  />
                </TouchableOpacity>
              </View>
              {images.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.imagesList}>
                    {images.map((img, idx) => (
                      <View key={idx} style={styles.imageItem}>
                        <Image source={{ uri: img }} style={styles.imagePreview} />
                        <TouchableOpacity
                          style={styles.imageRemove}
                          onPress={() => setImages(images.filter((_, i) => i !== idx))}
                        >
                          <Feather name="x" size={14} color="#FFF" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              )}
            </View>

            {/* 标签 */}
            <View style={styles.tagsSection}>
              <Text style={[styles.tagsLabel, { color: colors.muted }]}>标签</Text>
              <View style={styles.tagsList}>
                {tags.map((tag, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.tag, { backgroundColor: '#D4A57420' }]}
                    onPress={() => setTags(tags.filter((_, i) => i !== idx))}
                  >
                    <Text style={styles.tagText}>#{tag}</Text>
                    <Feather name="x" size={12} color="#D4A574" />
                  </TouchableOpacity>
                ))}
                <TextInput
                  style={[styles.tagInput, { color: colors.foreground }]}
                  placeholder="添加标签"
                  placeholderTextColor={colors.muted}
                  value={tagInput}
                  onChangeText={setTagInput}
                  onSubmitEditing={handleAddTag}
                  onFocus={() => setFocusedField('tag')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>

            {/* 删除按钮 */}
            {editingNote && (
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={handleDeleteNote}
              >
                <Feather name="trash-2" size={18} color="#D4877A" />
                <Text style={styles.deleteButtonText}>删除笔记</Text>
              </TouchableOpacity>
            )}

            <View style={{ height: 24 }} />
          </KeyboardAwareScrollView>
        </View>
        <EyeCareOverlay />
      </Modal>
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
    backgroundColor: '#D4A574',
    alignItems: 'center',
    justifyContent: 'center',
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
    borderRadius: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  notesList: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  noteCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  noteCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  noteCardEmotion: {
    fontSize: 20,
  },
  noteCardDate: {
    fontSize: 12,
  },
  noteCardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  noteCardContent: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  noteCardImages: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 8,
  },
  noteCardImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
  },
  noteCardMoreImages: {
    width: 60,
    height: 60,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteCardMoreImagesText: {
    fontSize: 12,
  },
  noteCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  noteCardWords: {
    fontSize: 12,
  },
  noteCardTags: {
    flexDirection: 'row',
    gap: 6,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  tagText: {
    fontSize: 12,
    color: '#D4A574',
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
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  modalCancel: {
    fontSize: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalSave: {
    fontSize: 16,
    color: '#D4A574',
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  titleInput: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  emotionSection: {
    marginBottom: 20,
  },
  emotionLabel: {
    fontSize: 14,
    marginBottom: 12,
  },
  emotionOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  emotionOption: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emotionEmoji: {
    fontSize: 24,
  },
  contentInput: {
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    minHeight: 200,
    lineHeight: 24,
  },
  imagesSection: {
    marginTop: 20,
  },
  imagesSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  imagesLabel: {
    fontSize: 14,
  },
  imagesList: {
    flexDirection: 'row',
    gap: 12,
  },
  imageItem: {
    position: 'relative',
  },
  imagePreview: {
    width: 80,
    height: 80,
    borderRadius: 12,
  },
  imageRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#D4877A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagsSection: {
    marginTop: 20,
  },
  tagsLabel: {
    fontSize: 14,
    marginBottom: 12,
  },
  tagsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagInput: {
    minWidth: 80,
    fontSize: 14,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    marginTop: 40,
    gap: 8,
  },
  deleteButtonText: {
    color: '#D4877A',
    fontSize: 16,
  },
});
