import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import dayjs from 'dayjs';
import { EyeCareOverlay } from '@/contexts/EyeCareContext';
import {
  LedgerRecord,
  LedgerRecordType,
} from '@/utils/storage';
import {
  LedgerCategory,
  groupCategories,
  getCategoryById,
} from '@/utils/ledgerCategories';
import { EXPENSE_COLOR, INCOME_COLOR, TEXT_MAIN, TEXT_MUTED } from '@/components/ledger-ui';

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
  <TouchableOpacity
    style={[styles.categoryTile, selected && { borderColor: category.color, backgroundColor: category.color + '14' }]}
    activeOpacity={0.7}
    onPress={onPress}
  >
    <View style={[styles.categoryTileIcon, { backgroundColor: category.color + '22' }]}>
      <Feather name={category.icon as any} size={17} color={category.color} />
    </View>
    <Text style={[styles.categoryTileName, selected && { color: category.color, fontWeight: '700' }]} numberOfLines={1}>
      {category.name}
    </Text>
  </TouchableOpacity>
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

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity
            style={styles.backdrop}
            activeOpacity={1}
            onPress={onClose}
          />
          <View style={styles.panel}>
            {/* 头部 */}
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>{editing ? '编辑账单' : '记一笔'}</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={10}>
                <Feather name="x" size={20} color={TEXT_MUTED} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={{ paddingBottom: 24 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* 收支切换 */}
              <View style={styles.typeTabs}>
                <TouchableOpacity
                  style={[styles.typeTab, type === 'expense' && { backgroundColor: EXPENSE_COLOR + '16', borderColor: EXPENSE_COLOR }]}
                  onPress={() => { setType('expense'); setActiveGroupId('food'); setCategoryId(''); }}
                  activeOpacity={0.8}
                >
                  <Feather name="arrow-up-circle" size={16} color={type === 'expense' ? EXPENSE_COLOR : TEXT_MUTED} />
                  <Text style={[styles.typeTabText, type === 'expense' && { color: EXPENSE_COLOR, fontWeight: '700' }]}>支出</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.typeTab, type === 'income' && { backgroundColor: INCOME_COLOR + '16', borderColor: INCOME_COLOR }]}
                  onPress={() => { setType('income'); setActiveGroupId('income'); setCategoryId(''); }}
                  activeOpacity={0.8}
                >
                  <Feather name="arrow-down-circle" size={16} color={type === 'income' ? INCOME_COLOR : TEXT_MUTED} />
                  <Text style={[styles.typeTabText, type === 'income' && { color: INCOME_COLOR, fontWeight: '700' }]}>收入</Text>
                </TouchableOpacity>
              </View>

              {/* 金额 */}
              <View style={styles.amountRow}>
                <Text style={[styles.amountPrefix, { color: type === 'expense' ? EXPENSE_COLOR : INCOME_COLOR }]}>¥</Text>
                <TextInput
                  style={styles.amountInput}
                  value={amountStr}
                  onChangeText={t => setAmountStr(t.replace(/[^0-9.]/g, ''))}
                  placeholder="0.00"
                  placeholderTextColor="#D5CBBE"
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  maxLength={12}
                />
              </View>

              {/* 最近使用分类 */}
              {!editing && recentOfType.length > 0 && (
                <View style={styles.recentWrap}>
                  <Text style={styles.label}>最近使用</Text>
                  <View style={styles.recentRow}>
                    {recentOfType.map(c => (
                      <TouchableOpacity
                        key={c.id}
                        style={[styles.recentChip, categoryId === c.id && { borderColor: c.color, backgroundColor: c.color + '14' }]}
                        onPress={() => setCategoryId(c.id)}
                        activeOpacity={0.8}
                      >
                        <Feather name={c.icon as any} size={15} color={c.color} />
                        <Text style={[styles.recentChipText, categoryId === c.id && { color: c.color }]}>{c.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {/* 分类选择 */}
              <Text style={styles.label}>分类</Text>
              <View style={styles.groupTabs}>
                {groups.map(g => (
                  <TouchableOpacity
                    key={g.group.id}
                    style={[styles.groupTab, activeGroupId === g.group.id && { backgroundColor: g.group.color + '1F', borderColor: g.group.color }]}
                    onPress={() => {
                      setActiveGroupId(g.group.id);
                      if (g.items.length > 0 && !g.items.some(c => c.id === categoryId)) {
                        setCategoryId(g.items[0].id);
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <Feather name={g.group.icon as any} size={15} color={activeGroupId === g.group.id ? g.group.color : TEXT_MUTED} />
                    <Text style={[styles.groupTabText, activeGroupId === g.group.id && { color: g.group.color, fontWeight: '700' }]}>
                      {g.group.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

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
                placeholderTextColor="#C8BBA8"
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
                  <TouchableOpacity
                    key={q.key}
                    style={[styles.dateChip, date === q.value && { borderColor: '#A9825B', backgroundColor: '#A9825B14' }]}
                    onPress={() => setDate(q.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.dateChipText, date === q.value && { color: '#A9825B', fontWeight: '700' }]}>{q.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={styles.dateBtn} onPress={() => {
                if (Platform.OS === 'web') {
                  setDateInputText(date);
                  setDateInputVisible(true);
                } else {
                  setDatePickerVisible(true);
                }
              }} activeOpacity={0.8}>
                <Feather name="calendar" size={18} color="#A9825B" />
                <Text style={styles.dateText}>
                  {dayjs(date).isSame(dayjs(), 'day') ? '今天 · ' : ''}{dayjs(date).format('YYYY年M月D日')}
                </Text>
                <Feather name="chevron-right" size={18} color={TEXT_MUTED} />
              </TouchableOpacity>

              {/* 操作按钮 */}
              <View style={styles.actionRow}>
                {editing && onDelete ? (
                  <TouchableOpacity style={[styles.actionBtn, styles.deleteBtn]} onPress={onDelete} activeOpacity={0.8}>
                    <Feather name="trash-2" size={18} color="#C96F4E" />
                    <Text style={styles.deleteText}>删除</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  style={[styles.actionBtn, styles.cancelBtn]}
                  onPress={onClose}
                  activeOpacity={0.8}
                >
                  <Text style={styles.cancelText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.saveBtn,
                    { opacity: amountStr !== '' && categoryId ? 1 : 0.5 }]}
                  onPress={handleSave}
                  disabled={saving || amountStr === '' || !categoryId}
                  activeOpacity={0.85}
                >
                  <Text style={styles.saveText}>{saving ? '保存中…' : '保存'}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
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
            <TouchableOpacity
              style={styles.inputModalBackdrop}
              activeOpacity={1}
              onPress={() => setDateInputVisible(false)}
            />
            <View style={styles.inputModalCard}>
              <Text style={styles.inputModalTitle}>选择日期</Text>
              <TextInput
                style={styles.dateInputField}
                value={dateInputText}
                onChangeText={t => setDateInputText(t.replace(/[^0-9-]/g, ''))}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#C8BBA8"
                maxLength={10}
                autoFocus
              />
              <View style={styles.inputModalActions}>
                <TouchableOpacity style={[styles.inputModalBtn, { backgroundColor: '#F3EDE3' }]} onPress={() => setDateInputVisible(false)} activeOpacity={0.8}>
                  <Text style={{ color: TEXT_MUTED, fontSize: 15 }}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.inputModalBtn, { backgroundColor: '#D4A574' }]}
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
                  activeOpacity={0.8}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>确定</Text>
                </TouchableOpacity>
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
    backgroundColor: 'rgba(45,30,15,0.45)',
  },
  panel: {
    backgroundColor: '#FFFDF8',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    maxHeight: '92%',
    paddingTop: 18,
    paddingHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 12,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  panelTitle: { fontSize: 19, fontWeight: '800', color: TEXT_MAIN },
  closeBtn: { padding: 4 },
  typeTabs: {
    flexDirection: 'row',
    backgroundColor: '#F3EDE3',
    borderRadius: 14,
    padding: 4,
    marginBottom: 12,
    gap: 4,
  },
  typeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 6,
  },
  typeTabText: { fontSize: 15, color: TEXT_MUTED },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 8,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#EFE7DA',
  },
  amountPrefix: { fontSize: 30, fontWeight: '800', marginRight: 8 },
  amountInput: {
    flex: 1,
    fontSize: 34,
    fontWeight: '800',
    color: TEXT_MAIN,
    paddingVertical: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: TEXT_MUTED,
    marginBottom: 8,
    marginTop: 6,
  },
  recentWrap: { marginBottom: 4 },
  recentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#EFE7DA',
    gap: 6,
  },
  recentChipText: { fontSize: 13, color: TEXT_MAIN },
  groupTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  groupTab: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#EFE7DA',
    gap: 5,
  },
  groupTabText: { fontSize: 13, color: TEXT_MUTED },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  categoryTile: {
    width: '30.6%',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: '#F0E8DC',
    gap: 6,
  },
  categoryTileIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryTileName: { fontSize: 13, color: TEXT_MAIN },
  noteInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: TEXT_MAIN,
    borderWidth: 1,
    borderColor: '#EFE7DA',
    marginBottom: 10,
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#EFE7DA',
    gap: 10,
  },
  dateText: { flex: 1, fontSize: 15, color: TEXT_MAIN },
  dateQuickRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  dateChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE7DA',
  },
  dateChipText: { fontSize: 13, color: TEXT_MAIN },
  inputModalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(45,30,15,0.45)',
  },
  inputModalCard: {
    position: 'absolute',
    left: 28,
    right: 28,
    top: '38%',
    backgroundColor: '#FFFDF8',
    borderRadius: 22,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 18,
    elevation: 10,
  },
  inputModalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXT_MAIN,
    marginBottom: 12,
    textAlign: 'center',
  },
  dateInputField: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EFE7DA',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: TEXT_MAIN,
    textAlign: 'center',
    marginBottom: 14,
  },
  inputModalActions: { flexDirection: 'row', gap: 10 },
  inputModalBtn: {
    flex: 1,
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 12,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  actionBtn: {
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#F3EDE3',
  },
  cancelText: { fontSize: 15, fontWeight: '600', color: TEXT_MUTED },
  saveBtn: { flex: 1, backgroundColor: '#D4A574' },
  saveText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  deleteBtn: {
    width: 52,
    backgroundColor: '#FBE9E2',
  },
  deleteText: { fontSize: 13, color: '#C96F4E', marginTop: 2 },
});

export default RecordModal;