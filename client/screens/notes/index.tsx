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
import Toast from 'react-native-toast-message';
import { useTheme } from '@/hooks/useXingfu';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useEyeCare, EyeCareOverlay } from '@/contexts/EyeCareContext';
import { notes, Note } from '@/utils/storage';
import { EMOTIONS, MATERIALS } from '@/utils/theme';
import { triggerDrop } from '@/utils/inventory';
import {
  exportNote,
  pickNoteFiles,
  importNoteFiles,
  type ExportFormat,
  type PickedNoteFile,
} from '@/utils/noteExport';

interface NoteCardProps {
  note: Note;
  onPress: () => void;
  onExport: (note: Note) => void;
}

const NoteCard: React.FC<NoteCardProps> = ({ note, onPress, onExport }) => {
  const { colors } = useTheme();
  const [emotion] = EMOTIONS.filter(e => e.id === note.emotion);

  return (
    <TouchableOpacity
      style={[styles.noteCard, { backgroundColor: colors.surface }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.noteCardHeader}>
        <View style={styles.noteCardHeaderLeft}>
          {emotion && (
            <Text style={styles.noteCardEmotion}>{emotion.emoji}</Text>
          )}
          <Text style={[styles.noteCardDate, { color: colors.muted }]}>
            {note.updatedAt ? new Date(note.updatedAt).toLocaleDateString() : ''}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.cardExportBtn}
          onPress={() => onExport(note)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Feather name="share-2" size={15} color="#b07b4f" />
        </TouchableOpacity>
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
              <View key={idx} style={[styles.tag, { backgroundColor: '#b07b4f20' }]}>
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
  // 导出 / 导入
  const [exportTarget, setExportTarget] = useState<Note | null>(null);
  const [importFiles, setImportFiles] = useState<PickedNoteFile[]>([]);
  const [overwriteFile, setOverwriteFile] = useState<PickedNoteFile | null>(null);
  const [overwriteVisible, setOverwriteVisible] = useState(false);
  const [busy, setBusy] = useState(false);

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

  const handleExportFormat = async (format: ExportFormat) => {
    if (!exportTarget || busy) return;
    setBusy(true);
    try {
      await exportNote(exportTarget, format);
      Toast.show({
        type: 'success',
        text1: `已导出《${exportTarget.title}》`,
        text2: format === 'txt' ? 'TXT 文件已生成，请选择保存位置' : 'Word 文档已生成，请选择保存位置',
        position: 'top',
      });
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: '导出失败',
        text2: e?.message || '请重试',
        position: 'top',
      });
    } finally {
      setBusy(false);
      setExportTarget(null);
    }
  };

  const handlePickImport = async () => {
    if (busy) return;
    try {
      const files = await pickNoteFiles();
      setImportFiles(files);
    } catch (e: any) {
      Toast.show({ type: 'error', text1: '选择文件失败', text2: e?.message || '请重试', position: 'top' });
    }
  };

  const handleImportMode = async (mode: 'create' | 'overwrite') => {
    if (busy || importFiles.length === 0) return;
    if (mode === 'create') {
      setBusy(true);
      try {
        const r = await importNoteFiles(importFiles, 'create');
        Toast.show({
          type: 'success',
          text1: `已导入 ${r.success} 篇`,
          text2: r.failed > 0 ? `${r.failed} 篇导入失败` : '内容与源文件一致',
          position: 'top',
        });
        setImportFiles([]);
        loadNotes();
      } catch (e: any) {
        Toast.show({ type: 'error', text1: '导入失败', text2: e?.message || '请重试', position: 'top' });
      } finally {
        setBusy(false);
      }
    } else {
      if (importFiles.length > 1) {
        Toast.show({ type: 'info', text1: '覆盖更新一次处理一篇', text2: '请只选择一个文件后重试', position: 'top' });
        setImportFiles([]);
        return;
      }
      // 已按需求由用户手动选择目标笔记，保留文件供选择目标后导入
      setOverwriteFile(importFiles[0]);
      setImportFiles([]);
      setOverwriteVisible(true);
    }
  };

  const handleOverwriteTarget = async (target: Note) => {
    const file = overwriteFile;
    if (!file || busy) return;
    setBusy(true);
    try {
      const r = await importNoteFiles([file], 'overwrite', target);
      Toast.show({
        type: 'success',
        text1: '已覆盖更新',
        text2: r.success > 0 ? `《${target.title}》内容已更新` : '更新失败',
        position: 'top',
      });
      setOverwriteFile(null);
      setOverwriteVisible(false);
      loadNotes();
    } catch (e: any) {
      Toast.show({ type: 'error', text1: '导入失败', text2: e?.message || '请重试', position: 'top' });
    } finally {
      setBusy(false);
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
          : ['#fbf6ee', '#f8f1e5', '#fbf6ee']}
        style={StyleSheet.absoluteFill}
      />

      {/* 头部 */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>笔记</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={handlePickImport}
            style={styles.importButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name="upload" size={22} color="#b07b4f" />
          </TouchableOpacity>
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
          <NoteCard note={item} onPress={() => openNote(item)} onExport={setExportTarget} />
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
                          ? '#b07b4f' 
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
                    color={images.length >= 5 ? colors.muted : '#b07b4f'} 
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
                    style={[styles.tag, { backgroundColor: '#b07b4f20' }]}
                    onPress={() => setTags(tags.filter((_, i) => i !== idx))}
                  >
                    <Text style={styles.tagText}>#{tag}</Text>
                    <Feather name="x" size={12} color="#b07b4f" />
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

            {/* 导出 / 删除按钮 */}
            {editingNote && (
              <>
                <TouchableOpacity
                  style={styles.exportInEditor}
                  onPress={() => setExportTarget(editingNote)}
                >
                  <Feather name="share-2" size={18} color="#b07b4f" />
                  <Text style={styles.exportInEditorText}>导出本篇笔记</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={handleDeleteNote}
                >
                  <Feather name="trash-2" size={18} color="#c96f5b" />
                  <Text style={styles.deleteButtonText}>删除笔记</Text>
                </TouchableOpacity>
              </>
            )}

            <View style={{ height: 24 }} />
          </KeyboardAwareScrollView>
        </View>
        <EyeCareOverlay />
      </Modal>

      {/* 导出格式选择 */}
      <Modal
        visible={!!exportTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setExportTarget(null)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={[styles.sheetCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
              导出「{exportTarget?.title || ''}」
            </Text>
            <TouchableOpacity
              style={[styles.sheetOption, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleExportFormat('txt')}
            >
              <Feather name="file-text" size={22} color="#b07b4f" />
              <View style={styles.sheetOptionTextWrap}>
                <Text style={[styles.sheetOptionTitle, { color: colors.foreground }]}>导出为 TXT</Text>
                <Text style={[styles.sheetOptionDesc, { color: colors.muted }]}>纯文本，包含标题与正文</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sheetOption, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleExportFormat('docx')}
            >
              <Feather name="file" size={22} color="#b07b4f" />
              <View style={styles.sheetOptionTextWrap}>
                <Text style={[styles.sheetOptionTitle, { color: colors.foreground }]}>导出为 Word (.docx)</Text>
                <Text style={[styles.sheetOptionDesc, { color: colors.muted }]}>标题使用标题样式，适合电脑编辑</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetCancelBtn} onPress={() => setExportTarget(null)}>
              <Text style={styles.sheetCancel}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 导入方式选择 */}
      <Modal
        visible={importFiles.length > 0}
        transparent
        animationType="fade"
        onRequestClose={() => setImportFiles([])}
      >
        <View style={styles.sheetBackdrop}>
          <View style={[styles.sheetCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
              导入 {importFiles.length} 个文件
            </Text>
            <TouchableOpacity
              style={[styles.sheetOption, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleImportMode('create')}
            >
              <Feather name="plus-circle" size={22} color="#b07b4f" />
              <View style={styles.sheetOptionTextWrap}>
                <Text style={[styles.sheetOptionTitle, { color: colors.foreground }]}>新建笔记</Text>
                <Text style={[styles.sheetOptionDesc, { color: colors.muted }]}>标题取文档标题或文件名，正文完整保留</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sheetOption, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleImportMode('overwrite')}
            >
              <Feather name="repeat" size={22} color="#b07b4f" />
              <View style={styles.sheetOptionTextWrap}>
                <Text style={[styles.sheetOptionTitle, { color: colors.foreground }]}>覆盖已有笔记</Text>
                <Text style={[styles.sheetOptionDesc, { color: colors.muted }]}>更新已有笔记内容（电脑改好导回）</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetCancelBtn} onPress={() => setImportFiles([])}>
              <Text style={styles.sheetCancel}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 覆盖目标选择 */}
      <Modal
        visible={overwriteVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setOverwriteFile(null);
          setOverwriteVisible(false);
        }}
      >
        <View style={styles.sheetBackdrop}>
          <View style={[styles.sheetCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.sheetTitle, { color: colors.foreground }]}>选择要覆盖的笔记</Text>
            <ScrollView style={styles.overwriteList} showsVerticalScrollIndicator={false}>
              {notesList.length === 0 && (
                <Text style={[styles.sheetOptionDesc, { color: colors.muted, textAlign: 'center' }]}>
                  还没有可覆盖的笔记
                </Text>
              )}
              {notesList.map((n) => (
                <TouchableOpacity
                  key={n.id}
                  style={[styles.overwriteItem, { backgroundColor: colors.surfaceElevated }]}
                  onPress={() => handleOverwriteTarget(n)}
                >
                  <Text style={[styles.overwriteTitle, { color: colors.foreground }]} numberOfLines={1}>
                    {n.title}
                  </Text>
                  <Text style={[styles.overwriteMeta, { color: colors.muted }]}>
                    {n.wordCount} 字 · {new Date(n.updatedAt).toLocaleDateString()}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.sheetCancelBtn}
              onPress={() => {
                setOverwriteFile(null);
                setOverwriteVisible(false);
              }}
            >
              <Text style={styles.sheetCancel}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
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
    backgroundColor: '#b07b4f',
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
    color: '#b07b4f',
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
    color: '#b07b4f',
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
    backgroundColor: '#c96f5b',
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
    color: '#c96f5b',
    fontSize: 16,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  importButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#b07b4f',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  noteCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardExportBtn: {
    padding: 4,
  },
  exportInEditor: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    marginTop: 28,
    gap: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#b07b4f55',
  },
  exportInEditorText: {
    color: '#b07b4f',
    fontSize: 15,
    fontWeight: '600',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    width: '100%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 36,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    gap: 14,
  },
  sheetOptionTextWrap: {
    flex: 1,
  },
  sheetOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  sheetOptionDesc: {
    fontSize: 13,
  },
  sheetCancelBtn: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 4,
  },
  sheetCancel: {
    fontSize: 15,
    color: '#BCAAA4',
  },
  overwriteList: {
    maxHeight: 320,
    marginBottom: 4,
  },
  overwriteItem: {
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  overwriteTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  overwriteMeta: {
    fontSize: 12,
  },
});
