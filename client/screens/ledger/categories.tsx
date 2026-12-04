import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import {
  LedgerCategory,
  mergeCategories,
} from '@/utils/ledgerCategories';
import { ledgerCustomCategories, LedgerCustomCategory } from '@/utils/storage';
import {
  LedgerPage,
  Card,
  SectionTitle,
  TEXT_MAIN,
  TEXT_MUTED,
  EXPENSE_COLOR,
  INCOME_COLOR,
  WOOD_SHADOW,
} from '@/components/ledger-ui';

const TypeChip: React.FC<{
  icon: string;
  name: string;
  color: string;
}> = ({ icon, name, color }) => (
  <View style={styles.chip}>
    <Feather name={icon as any} size={14} color={color} />
    <Text style={styles.chipText}>{name}</Text>
  </View>
);

export default function LedgerCategoriesScreen() {
  const [custom, setCustom] = useState<LedgerCustomCategory[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');

  const load = useCallback(async () => {
    setCustom(await ledgerCustomCategories.getAll());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const categories = mergeCategories(custom);

  const handleAdd = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Toast.show({ type: 'info', text1: '请先输入分类名称', position: 'top' });
      return;
    }
    const exists = categories.some(c => c.name === trimmed && c.type === type);
    if (exists) {
      Toast.show({ type: 'info', text1: '该分类已存在', position: 'top' });
      return;
    }
    await ledgerCustomCategories.create({ name: trimmed, type, group: type === 'income' ? 'income' : 'other', color: type === 'income' ? '#5F9E6F' : '#C96F4E' });
    setName('');
    setModalVisible(false);
    await load();
    Toast.show({ type: 'success', text1: '分类已添加', position: 'top' });
  };

  const handleDelete = async (cat: LedgerCustomCategory) => {
    await ledgerCustomCategories.remove(cat.id);
    await load();
    Toast.show({ type: 'success', text1: `已删除「${cat.name}」`, position: 'top' });
  };

  const groups = [
    { key: 'clothing', title: '衣', icon: 'shopping-bag' as const, color: '#D4A574' },
    { key: 'food', title: '食', icon: 'coffee' as const, color: '#E88C5A' },
    { key: 'housing', title: '住', icon: 'home' as const, color: '#8FB996' },
    { key: 'transport', title: '行', icon: 'truck' as const, color: '#7FB5C8' },
    { key: 'other', title: '其他', icon: 'grid' as const, color: '#B8A6D6' },
    { key: 'income', title: '收入', icon: 'trending-up' as const, color: '#8FAE8B' },
  ];

  return (
    <LedgerPage>
      <Card>
        <View style={styles.heroRow}>
          <View style={styles.heroIcon}>
            <Feather name="layers" size={22} color={WOOD_SHADOW} />
          </View>
          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>「衣、食、住、行」科学分类</Text>
            <Text style={styles.heroDesc}>一级分类下设常用二级分类，记账时快速选择；还可添加自己的分类</Text>
          </View>
        </View>
      </Card>

      {groups.map(group => {
        const items = categories.filter(c => c.group === group.key);
        return (
          <Card key={group.key} style={styles.groupCard} padding={14}>
            <View style={styles.groupHeader}>
              <View style={[styles.groupIcon, { backgroundColor: group.color + '22' }]}>
                <Feather name={group.icon} size={16} color={group.color} />
              </View>
              <Text style={styles.groupTitle}>{group.title}</Text>
              <Text style={styles.groupCount}>{items.length} 项</Text>
            </View>
            <View style={styles.chipWrap}>
              {items.map(item => (
                <TypeChip key={item.id} icon={item.icon} name={item.name} color={group.color} />
              ))}
            </View>
          </Card>
        );
      })}

      <View style={styles.customHeader}>
        <SectionTitle right={<Text style={styles.customCount}>{custom.length} 个</Text>}>
          我的自定义分类
        </SectionTitle>
      </View>
      {custom.length === 0 ? (
        <Card>
          <View style={styles.customEmpty}>
            <Feather name="plus-square" size={26} color="#D8CBB8" />
            <Text style={styles.customEmptyTitle}>还没有自定义分类</Text>
            <Text style={styles.customEmptyHint}>点击右下角按钮添加（如「宠物」「旅行」）</Text>
          </View>
        </Card>
      ) : (
        custom.map(cat => {
          const color = cat.type === 'income' ? INCOME_COLOR : EXPENSE_COLOR;
          return (
            <Card key={cat.id} style={styles.customRow} padding={14}>
              <View style={styles.customIconWrap}>
                <Feather name={(cat.type === 'income' ? 'trending-up' : 'plus') as any} size={18} color={color} />
              </View>
              <View style={styles.customInfo}>
                <Text style={styles.customName}>{cat.name}</Text>
                <Text style={[styles.customType, { color }]}>
                  {cat.type === 'income' ? '收入' : '支出'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.customDelete}
                onPress={() => handleDelete(cat)}
                activeOpacity={0.7}
              >
                <Feather name="trash-2" size={17} color="#C9B8A4" />
              </TouchableOpacity>
            </Card>
          );
        })
      )}

      {/* 悬浮新增按钮 */}
      <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)} activeOpacity={0.9}>
        <Feather name="plus" size={24} color="#FFFFFF" />
        <Text style={styles.fabText}>新增分类</Text>
      </TouchableOpacity>

      {/* 新增分类弹窗 */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalWrap}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalDim} onStartShouldSetResponder={() => true} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>新增自定义分类</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} hitSlop={8}>
                <Feather name="x" size={22} color={TEXT_MUTED} />
              </TouchableOpacity>
            </View>

            <View style={styles.typeTabs}>
              <TouchableOpacity
                style={[styles.typeTab, type === 'expense' && styles.typeTabActive]}
                onPress={() => setType('expense')}
                activeOpacity={0.85}
              >
                <Feather name="arrow-down-left" size={16} color={type === 'expense' ? '#FFFFFF' : EXPENSE_COLOR} />
                <Text style={[styles.typeTabText, { color: type === 'expense' ? '#FFFFFF' : EXPENSE_COLOR }]}>
                  支出分类
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.typeTab, type === 'income' && styles.typeTabIncomeActive]}
                onPress={() => setType('income')}
                activeOpacity={0.85}
              >
                <Feather name="arrow-up-right" size={16} color={type === 'income' ? '#FFFFFF' : INCOME_COLOR} />
                <Text style={[styles.typeTabText, { color: type === 'income' ? '#FFFFFF' : INCOME_COLOR }]}>
                  收入分类
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.nameInput}
              placeholder="输入分类名称，如：宠物"
              placeholderTextColor="#C9B8A4"
              value={name}
              onChangeText={setName}
              autoFocus
              maxLength={8}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setModalVisible(false)}
                activeOpacity={0.85}
              >
                <Text style={styles.cancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtn} onPress={handleAdd} activeOpacity={0.85}>
                <Text style={styles.saveText}>保存</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </LedgerPage>
  );
}

const styles = StyleSheet.create({
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F3E7D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: { flex: 1 },
  heroTitle: { fontSize: 15, fontWeight: '800', color: TEXT_MAIN, marginBottom: 3 },
  heroDesc: { fontSize: 12, color: TEXT_MUTED, lineHeight: 18 },
  groupCard: { marginBottom: 12 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 12 },
  groupIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  groupTitle: { fontSize: 15, fontWeight: '800', color: TEXT_MAIN, flex: 1 },
  groupCount: { fontSize: 12, color: TEXT_MUTED },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FAF5EF',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: TEXT_MAIN },
  customHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  customCount: { fontSize: 13, color: TEXT_MUTED },
  customEmpty: { alignItems: 'center', paddingVertical: 18 },
  customEmptyTitle: { fontSize: 14, fontWeight: '700', color: TEXT_MUTED, marginTop: 8 },
  customEmptyHint: { fontSize: 12, color: '#B8AB9C', marginTop: 4 },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  customIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F3E7D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customInfo: { flex: 1 },
  customName: { fontSize: 15, fontWeight: '700', color: TEXT_MAIN },
  customType: { fontSize: 12, marginTop: 2 },
  customDelete: { padding: 8 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#D4A574',
    borderRadius: 26,
    paddingHorizontal: 18,
    paddingVertical: 13,
    shadowColor: WOOD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
  fabText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  modalWrap: { flex: 1, justifyContent: 'flex-end' },
  modalDim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(40,25,8,0.4)' },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 22,
    paddingBottom: 38,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: TEXT_MAIN },
  typeTabs: { flexDirection: 'row', backgroundColor: '#F3E7D5', borderRadius: 14, padding: 4, marginBottom: 14 },
  typeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 11,
    paddingVertical: 10,
  },
  typeTabText: { fontSize: 14, fontWeight: '700' },
  typeTabActive: { backgroundColor: EXPENSE_COLOR },
  typeTabIncomeActive: { backgroundColor: INCOME_COLOR },
  nameInput: {
    backgroundColor: '#F8F4EF',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: TEXT_MAIN,
    marginBottom: 18,
  },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#D4A574',
  },
  cancelBtn: { backgroundColor: '#F3E7D5' },
  cancelText: { fontSize: 15, fontWeight: '700', color: TEXT_MUTED },
  saveText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
});