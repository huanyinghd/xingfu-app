import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  Pressable,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import dayjs from 'dayjs';
import { EyeCareOverlay } from '@/contexts/EyeCareContext';
import { PressableScale } from '@/components/ui';
import { CreamButton } from '@/components/cream';
import {
  LedgerRecord,
  LedgerRecordType,
} from '@/utils/storage';
import {
  LedgerCategory,
  groupCategories,
  getCategoryById,
  emojiForCategory,
  emojiForGroup,
} from '@/utils/ledgerCategories';
import { EXPENSE_COLOR, INCOME_COLOR, TEXT_MAIN, TEXT_MUTED } from '@/components/ledger-ui';
import { LIGHT_THEME, RADIUS, SHADOW } from '@/utils/theme';

const C = LIGHT_THEME;

interface RecordModalProps {
  visible: boolean;
  editing: LedgerRecord | null;
  categories: LedgerCategory[];
  recentIds: string[];
  onClose: () => void;
  onSave: (input: {
    type: LedgerRecordType;
    amount: number;
    categoryId: string;
    note?: string;
    date: string;
  }) => Promise<void>;
  onDelete?: () => void;
}

/** 二级分类小格 */
const CategoryTile: React.FC<{
  category: LedgerCategory;
  selected: boolean;
  onPress: () => void;
}> = ({ category, selected, onPress }) => (
  <PressableScale
    style={[styles.tile, selected && styles.tileActive]}
    onPress={onPress}
  >
    <Text style={styles.tileEmoji}>{category.emoji || emojiForCategory(category.id)}</Text>
    <Text
      style={[styles.tileName, selected && { color: C.primaryDeep, fontWeight: '700' }]}
      numberOfLines={1}
    >
      {category.name}
    </Text>
  </PressableScale>
);

const RecordModal: React.FC<RecordModalProps> = ({
  visible,
  editing,
  categories,
  recentIds,
  onClose,
  onSave,
  onDelete,
}) => {
  const insets = useSafeAreaInsets();
  const [type, setType] = useState<LedgerRecordType>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [dateInputVisible, setDateInputVisible] = useState(false);
  const [dateInputText, setDateInputText] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<string>('food');

  // 打开时初始化表单
  useEffect(() => {
    if (!visible) return;
    if (editing) {
      setType(editing.type);
      setAmountStr(String(editing.amount));
      setCategoryId(editing.categoryId);
      setNote(editing.note || '');
      setDate(editing.date);
      const group = groupCategories(categories, editing.type)
        .find(g => g.items.some(c => c.id === editing.categoryId));
      setActiveGroupId(group?.group.id || (editing.type === 'expense' ? 'food' : 'income'));
    } else {
      setType('expense');
      setAmountStr('');
      setCategoryId('');
      setNote('');
      setDate(dayjs().format('YYYY-MM-DD'));
      setActiveGroupId('food');
    }
    setSaving(false);
  }, [visible, editing, categories]);

  // 最近使用分类（仅当前收支类型）
  const recentOfType = useMemo(() => {
    return recentIds
      .map(id => getCategoryById(categories, id))
      .filter(c => c.type === type)
      .slice(0, 4);
  }, [recentIds, categories, type]);

  // 一级分组（当前类型）
  const groups = useMemo(() => groupCategories(categories, type), [categories, type]);
  const currentGroup = groups.find(g => g.group.id === activeGroupId) || groups[0];

  const handleSave = async () => {
    const amount = Math.round(parseFloat(amountStr) * 100) / 100;
    if (!amount || amount <= 0) {
      // 静默提示：金额不合法
      return;
    }
    if (!categoryId) return;
    setSaving(true);
    try {
      await onSave({ type, amount, categoryId, note, date });
    } finally {
      setSaving(false);
    }
  };

  const canSave = amountStr !== '' && !!categoryId;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <PressableScale style={styles.backdrop} onPress={onClose} />
          <View style={styles.panel}>
            {/* 顶部：返回 + 标题 */}
            <View style={styles.panelHeader}>
              <PressableScale onPress={onClose} style={styles.backBtn} hitSlop={10}>
                <Feather name="arrow-left" size={20} color={TEXT_MAIN} />
              </PressableScale>
              <Text style={styles.panelTitle}>{editing ? '编辑账单' : '记一笔'}</Text>
              <View style={styles.headerPlaceholder} />
            </View>

            {/* 支出 / 收入 分段切换 */}
            <View style={styles.segment}>
              {([
                { key: 'expense' as LedgerRecordType, label: '支出', color: C.primary },
                { key: 'income' as LedgerRecordType, label: '收入', color: C.success },
              ]).map(opt => {
                const active = type === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    style={[styles.segmentItem, active && { backgroundColor: opt.color }]}
                    onPress={() => {
                      setType(opt.key);
                      setActiveGroupId(opt.key === 'expense' ? 'food' : 'income');
                      setCategoryId('');
                    }}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* 大号金额输入 */}
              <View style={styles.amountRow}>
                <Text
                  style={[
                    styles.amountPrefix,
                    { color: type === 'expense' ? C.primary : C.success },
                  ]}
                >
                  ¥
                </Text>
                <TextInput
                  style={styles.amountInput}
                  value={amountStr}
                  onChangeText={t => setAmountStr(t.replace(/[^0-9.]/g, ''))}
                  placeholder="0.00"
                  placeholderTextColor="#d8cbb8"
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  maxLength={12}
                />
              </View>
              <View style={styles.amountHr} />

              {/* 最近使用分类 */}
              {!editing && recentOfType.length > 0 && (
                <View style={styles.recentWrap}>
                  <Text style={styles.label}>最近使用</Text>
                  <View style={styles.recentRow}>
                    {recentOfType.map(c => (
                      <PressableScale
                        key={c.id}
                        style={[styles.recentChip, categoryId === c.id && styles.recentChipActive]}
                        onPress={() => setCategoryId(c.id)}
                      >
                        <Text style={styles.recentChipEmoji}>{c.emoji || '📦'}</Text>
                        <Text
                          style={[
                            styles.recentChipText,
                            categoryId === c.id && { color: C.primaryDeep, fontWeight: '700' },
                          ]}
                        >
                          {c.name}
                        </Text>
                      </PressableScale>
                    ))}
                  </View>
                </View>
              )}

              {/* 分类：一级 emoji 宫格 */}
              <Text style={styles.label}>分类</Text>
              <View style={styles.groupGrid}>
                {groups.map(g => {
                  const active = activeGroupId === g.group.id;
                  return (
                    <PressableScale
                      key={g.group.id}
                      style={[styles.groupTile, active && styles.groupTileActive]}
                      onPress={() => {
                        setActiveGroupId(g.group.id);
                        if (g.items.length > 0 && !g.items.some(c => c.id === categoryId)) {
                          setCategoryId(g.items[0].id);
                        }
                      }}
                    >
                      <Text style={styles.groupEmoji}>{g.group.emoji || emojiForGroup(g.group.id)}</Text>
                      <Text
                        style={[styles.groupName, active && { color: C.primaryDeep, fontWeight: '700' }]}
                        numberOfLines={1}
                      >
                        {g.group.name}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>

              {/* 二级分类 */}
              <View style={styles.tileGrid}>
                {currentGroup?.items.map(c => (
                  <CategoryTile
                    key={c.id}
                    category={c}
                    selected={categoryId === c.id}
                    onPress={() => setCategoryId(c.id)}
                  />
                ))}
              </View>

              {/* 备注 */}
              <Text style={styles.label}>备注</Text>
              <TextInput
                style={styles.noteInput}
                value={note}
                onChangeText={setNote}
                placeholder="记录一下这笔消费…"
                placeholderTextColor={C.muted}
                maxLength={50}
              />

              {/* 日期 */}
              <Text style={styles.label}>日期</Text>
              <View style={styles.dateQuickRow}>
                {[
                  { key: 'today', label: '今天', value: dayjs().format('YYYY-MM-DD') },
                  { key: 'yesterday', label: '昨天', value: dayjs().subtract(1, 'day').format('YYYY-MM-DD') },
                  { key: 'before', label: '前天', value: dayjs().subtract(2, 'day').format('YYYY-MM-DD') },
                ].map(q => (
                  <PressableScale
                    key={q.key}
                    style={[styles.dateChip, date === q.value && styles.dateChipActive]}
                    onPress={() => setDate(q.value)}
                  >
                    <Text
                      style={[
                        styles.dateChipText,
                        date === q.value && { color: C.primaryDeep, fontWeight: '700' },
                      ]}
                    >
                      {q.label}
                    </Text>
                  </PressableScale>
                ))}
              </View>
              <PressableScale
                style={styles.dateRow}
                onPress={() => {
                  if (Platform.OS === 'web') {
                    setDateInputText(date);
                    setDateInputVisible(true);
                  } else {
                    setDatePickerVisible(true);
                  }
                }}
              >
                <View style={styles.dateRowIcon}>
                  <Feather name="calendar" size={17} color={C.primaryDeep} />
                </View>
                <Text style={styles.dateRowText}>
                  {dayjs(date).isSame(dayjs(), 'day') ? '今天 · ' : ''}
                  {dayjs(date).format('YYYY年M月D日')}
                </Text>
                <Feather name="chevron-right" size={18} color={C.muted} />
              </PressableScale>
            </ScrollView>

            {/* 底部固定主按钮 */}
            <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
              {editing && onDelete ? (
                <PressableScale style={styles.deleteBtn} onPress={onDelete}>
                  <Feather name="trash-2" size={17} color={C.danger} />
                  <Text style={styles.deleteText}>删除</Text>
                </PressableScale>
              ) : null}
              <CreamButton
                title={saving ? '保存中…' : '保存账目'}
                onPress={handleSave}
                loading={saving}
                disabled={!canSave}
                style={{ flex: 1 }}
              />
            </View>
          </View>

          {/* 日期选择器 */}
          <DateTimePickerModal
            isVisible={datePickerVisible}
            mode="date"
            date={dayjs(date).toDate()}
            maximumDate={new Date()}
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onConfirm={(d) => {
              setDate(dayjs(d).format('YYYY-MM-DD'));
              setDatePickerVisible(false);
            }}
            onCancel={() => setDatePickerVisible(false)}
            locale="zh-CN"
            confirmTextIOS="确定"
            cancelTextIOS="取消"
          />
          <EyeCareOverlay />

          {/* Web 简易日期输入 */}
          <Modal
            visible={dateInputVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setDateInputVisible(false)}
          >
            <PressableScale
              style={styles.inputModalBackdrop}
              onPress={() => setDateInputVisible(false)}
            />
            <View style={styles.inputModalCard}>
              <Text style={styles.inputModalTitle}>选择日期</Text>
              <TextInput
                style={styles.dateInputField}
                value={dateInputText}
                onChangeText={t => setDateInputText(t.replace(/[^0-9-]/g, ''))}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={C.muted}
                maxLength={10}
                autoFocus
              />
              <View style={styles.inputModalActions}>
                <PressableScale
                  style={[styles.inputModalBtn, { backgroundColor: C.surfaceElevated }]}
                  onPress={() => setDateInputVisible(false)}
                >
                  <Text style={{ color: TEXT_MUTED, fontSize: 15 }}>取消</Text>
                </PressableScale>
                <PressableScale
                  style={[styles.inputModalBtn, { backgroundColor: C.primary }]}
                  onPress={() => {
                    const d = dayjs(dateInputText);
                    if (d.isValid()) {
                      const value = d.format('YYYY-MM-DD');
                      if (!d.isAfter(dayjs(), 'day')) {
                        setDate(value);
                      }
                    }
                    setDateInputVisible(false);
                  }}
                >
                  <Text style={{ color: '#fffdf8', fontSize: 15, fontWeight: '700' }}>确定</Text>
                </PressableScale>
              </View>
            </View>
          </Modal>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(62,46,32,0.35)',
  },
  panel: {
    backgroundColor: C.surface,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    maxHeight: '94%',
    width: '100%',
    maxWidth: 488,
    alignSelf: 'center',
    paddingTop: 14,
    overflow: 'hidden',
    ...SHADOW.float,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerPlaceholder: { width: 38 },
  panelTitle: { fontSize: 18, fontWeight: '800', color: TEXT_MAIN },

  /* 分段切换 */
  segment: {
    flexDirection: 'row',
    backgroundColor: C.surfaceElevated,
    borderRadius: RADIUS.sm,
    padding: 4,
    marginHorizontal: 20,
    marginBottom: 6,
  },
  segmentItem: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.sm - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 15, fontWeight: '600', color: C.muted },
  segmentTextActive: { color: '#fffdf8', fontWeight: '800' },

  body: { flex: 1, width: '100%', maxWidth: '100%' },
  bodyContent: { paddingHorizontal: 20, paddingBottom: 20 },

  /* 金额 */
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: 18,
    paddingBottom: 6,
    gap: 8,
    width: '100%',
    maxWidth: '100%',
    overflow: 'hidden',
  },
  amountPrefix: { fontSize: 26, fontWeight: '700', marginBottom: 8, flexShrink: 0 },
  amountInput: {
    flex: 1,
    flexShrink: 1,
    flexGrow: 1,
    minWidth: 0,
    width: 0,
    maxWidth: '100%',
    fontSize: 42,
    fontWeight: '800',
    color: TEXT_MAIN,
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  amountHr: { height: 1, backgroundColor: C.border, marginBottom: 18 },

  label: { fontSize: 13, fontWeight: '700', color: TEXT_MAIN, marginBottom: 10 },

  /* 最近使用 */
  recentWrap: { marginBottom: 16 },
  recentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: C.surfaceElevated,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  recentChipActive: { backgroundColor: C.primarySoft, borderColor: C.primary },
  recentChipText: { fontSize: 12, color: C.muted },

  /* 一级 emoji 宫格 */
  groupGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  groupTile: {
    width: '30.5%',
    paddingVertical: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: C.surfaceElevated,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    gap: 6,
  },
  groupTileActive: { backgroundColor: C.primarySoft, borderColor: C.primary },
  groupEmoji: { fontSize: 22 },
  tileEmoji: { fontSize: 20 },
  recentChipEmoji: { fontSize: 13 },
  groupName: { fontSize: 12, color: C.muted, fontWeight: '600' },

  /* 二级分类 */
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  tile: {
    width: '30.5%',
    paddingVertical: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: C.surfaceElevated,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    gap: 6,
  },
  tileActive: { backgroundColor: C.primarySoft, borderColor: C.primary },
  tileName: { fontSize: 12, color: C.muted, fontWeight: '600' },

  /* 备注 */
  noteInput: {
    backgroundColor: C.surfaceElevated,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    color: TEXT_MAIN,
    marginBottom: 20,
  },

  /* 日期 */
  dateQuickRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  dateChip: {
    flex: 1,
    height: 36,
    borderRadius: 999,
    backgroundColor: C.surfaceElevated,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateChipActive: { backgroundColor: C.primarySoft, borderColor: C.primary },
  dateChipText: { fontSize: 13, color: C.muted, fontWeight: '600' },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.surfaceElevated,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    height: 50,
  },
  dateRowIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateRowText: { flex: 1, fontSize: 14, color: TEXT_MAIN, fontWeight: '600' },

  /* 底部按钮 */
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
    backgroundColor: C.surface,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 48,
    borderRadius: RADIUS.sm,
    backgroundColor: C.surfaceElevated,
  },
  deleteText: { fontSize: 14, fontWeight: '700', color: C.danger },

  /* Web 日期输入弹窗 */
  inputModalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(62,46,32,0.35)',
  },
  inputModalCard: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: '35%',
    maxWidth: 408,
    alignSelf: 'center',
    backgroundColor: C.surface,
    borderRadius: RADIUS.md,
    padding: 20,
    ...SHADOW.float,
  },
  inputModalTitle: { fontSize: 16, fontWeight: '800', color: TEXT_MAIN, marginBottom: 14 },
  dateInputField: {
    backgroundColor: C.surfaceElevated,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 15,
    color: TEXT_MAIN,
  },
  inputModalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  inputModalBtn: {
    flex: 1,
    height: 46,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default RecordModal;
