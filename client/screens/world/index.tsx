import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  PanResponder,
  Modal,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/Screen';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { Feather } from '@expo/vector-icons';
import Plate3D from '@/components/Plate3D';

const { width: SW, height: SH } = Dimensions.get('window');
const ITEM = 44; // 物品大小
const PLATE_SIZE = Math.min(SW * 0.66, 260); // 中间那块三维平板的显示尺寸

// ---- 类型 ----
type Kind = 'fence' | 'flower' | 'tree';

interface Item {
  id: string;
  kind: Kind;
  x: number;
  y: number;
}

interface BagItem {
  kind: Kind;
  count: number;
}

interface Recipe {
  id: string;
  name: string;
  emoji: string;
  result: Kind;
  cost: number;
}

const RECIPES: Recipe[] = [
  { id: 'fence', name: '栅栏', emoji: '🏗️', result: 'fence', cost: 3 },
  { id: 'flower', name: '花朵', emoji: '🌸', result: 'flower', cost: 1 },
  { id: 'tree', name: '小树', emoji: '🌳', result: 'tree', cost: 5 },
];

const colorOf = (k: Kind) =>
  k === 'fence' ? '#8a5a35' : k === 'flower' ? '#FF69B4' : '#228B22';
const emojiOf = (k: Kind) =>
  k === 'fence' ? '🏗️' : k === 'flower' ? '🌸' : '🌳';
const nameOf = (k: Kind) =>
  k === 'fence' ? '栅栏' : k === 'flower' ? '花朵' : '小树';

// ============================================================
export default function WorldScreen() {
  const router = useSafeRouter();
  const insets = useSafeAreaInsets();

  const [wood, setWood] = useState(3);
  const [items, setItems] = useState<Item[]>([]);
  const [bag, setBag] = useState<BagItem[]>([]);
  const [showBag, setShowBag] = useState(false);
  const [showCraft, setShowCraft] = useState(false);
  const [selected, setSelected] = useState<Kind | null>(null);

  // 点击已放置物品时，弹出菜单（被选中的物品 id）
  const [menuItemId, setMenuItemId] = useState<string | null>(null);
  // 正在被拖拽的物品 id
  const [draggingId, setDraggingId] = useState<string | null>(null);
  // 处于移动模式的物品 id（只有点击"移动"按钮后才进入此模式）
  const [moveModeId, setMoveModeId] = useState<string | null>(null);

  // ref 存可变值
  const itemsRef = useRef(items);
  const selectedRef = useRef(selected);
  const moveModeIdRef = useRef(moveModeId);
  const dragRef = useRef<{ id: string; startX: number; startY: number } | null>(null);
  const hasMovedRef = useRef(false);

  useEffect(() => { itemsRef.current = items; }, [items]);
  useEffect(() => { selectedRef.current = selected; }, [selected]);
  useEffect(() => { moveModeIdRef.current = moveModeId; }, [moveModeId]);

  // ==========================================================
  // 核心：整个画布一个 PanResponder
  // ==========================================================
  const hitTest = useCallback((px: number, py: number): Item | null => {
    const list = itemsRef.current;
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i];
      if (px >= it.x && px <= it.x + ITEM && py >= it.y && py <= it.y + ITEM) {
        return it;
      }
    }
    return null;
  }, []);

  const canvasPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,

      onPanResponderGrant: (evt) => {
        hasMovedRef.current = false;
        dragRef.current = null;
        setDraggingId(null);

        // 命中检测：手指按在了哪个物品上？
        const { locationX, locationY } = evt.nativeEvent;
        const hit = hitTest(locationX, locationY);
        // 🔑 只有处于 moveMode 的物品才允许拖拽
        if (hit && moveModeIdRef.current === hit.id) {
          dragRef.current = { id: hit.id, startX: hit.x, startY: hit.y };
        }
      },

      onPanResponderMove: (_, gs) => {
        // 🔑 没有 dragRef 就什么都不做
        if (!dragRef.current) return;

        if (Math.abs(gs.dx) > 5 || Math.abs(gs.dy) > 5) {
          hasMovedRef.current = true;
        }

        if (hasMovedRef.current && dragRef.current) {
          const dragId = dragRef.current.id; // 🔑 先保存到局部变量
          setDraggingId(dragId);
          setMenuItemId(null); // 拖拽时关菜单

          const nx = dragRef.current.startX + gs.dx;
          const ny = dragRef.current.startY + gs.dy;

          setItems((prev) =>
            prev.map((it) =>
              it.id === dragId ? { ...it, x: nx, y: ny } : it
            )
          );
        }
      },

      onPanResponderRelease: (evt, gs) => {
        const { locationX, locationY } = evt.nativeEvent;

        // 有移动：是「拖拽」→ 收尾
        if (hasMovedRef.current && dragRef.current) {
          const half = ITEM / 2;
          const dragId = dragRef.current.id; // 🔑 先保存到局部变量
          const nx = Math.max(
            -half,
            Math.min(SW - half, dragRef.current.startX + gs.dx)
          );
          const ny = Math.max(0, Math.min(SH - 120, dragRef.current.startY + gs.dy));

          setItems((prev) =>
            prev.map((it) =>
              it.id === dragId ? { ...it, x: nx, y: ny } : it
            )
          );
          // 🔑 拖拽结束，退出 moveMode
          setMoveModeId(null);
        }

        setDraggingId(null);
        dragRef.current = null;

        // 没有移动：是「点击」
        if (!hasMovedRef.current) {
          const hit = hitTest(locationX, locationY);
          if (hit) {
            // 点击了物品 → 切换菜单
            setMenuItemId((prev) => (prev === hit.id ? null : hit.id));
          } else if (selectedRef.current) {
            // 点击了空白 + 有选中物品 → 放置
            const half = ITEM / 2;
            const newItem: Item = {
              id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              kind: selectedRef.current,
              x: locationX - half,
              y: locationY - half,
            };
            setItems((prev) => [...prev, newItem]);
            // 🔑 放置后关闭菜单，退出 moveMode
            setMenuItemId(null);
            setMoveModeId(null);
          } else {
            // 点击了空白，关闭菜单
            setMenuItemId(null);
          }
        }
      },

      onPanResponderTerminate: () => {
        setDraggingId(null);
        dragRef.current = null;
      },
    })
  ).current;

  // ---- 合成 ----
  const craft = useCallback(
    (r: Recipe) => {
      if (wood < r.cost) return alert('木头不足！');
      setWood((p) => p - r.cost);
      setBag((prev) => {
        const ex = prev.find((b) => b.kind === r.result);
        if (ex) return prev.map((b) => b.kind === r.result ? { ...b, count: b.count + 1 } : b);
        return [...prev, { kind: r.result, count: 1 }];
      });
      alert(`合成成功！获得 ${r.name}`);
    },
    [wood]
  );

  // ---- 从背包选物品 ----
  const selectItem = useCallback((kind: Kind) => {
    setSelected(kind);
    setShowBag(false);
  }, []);

  // ---- 删除物品 ----
  const deleteItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setMenuItemId(null);
  }, []);

  return (
    <Screen style={styles.container}>
      {/* 返回 */}
      <TouchableOpacity
        style={[styles.backBtn, { top: insets.top + 10 }]}
        onPress={() => router.back()}
      >
        <Feather name="arrow-left" size={24} color="#3e2e20" />
      </TouchableOpacity>

      {/* 背包 */}
      <TouchableOpacity
        style={[styles.bagBtn, { top: insets.top + 10 }]}
        onPress={() => setShowBag(true)}
      >
        <Text style={styles.bagIcon}>🎒</Text>
        <Text style={styles.bagCount}>{wood}</Text>
      </TouchableOpacity>

      {/* 放置提示 */}
      {selected && (
        <View style={[styles.tipBar, { top: insets.top + 70 }]}>
          <Text style={styles.tipText}>点击屏幕放置 {nameOf(selected)}</Text>
          <TouchableOpacity onPress={() => setSelected(null)}>
            <Text style={styles.tipCancel}>取消</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 画布 */}
      <View style={styles.canvas} {...canvasPan.panHandlers}>
        {items.map((it) => (
          <View
            key={it.id}
            style={[
              styles.itemBox,
              {
                left: it.x,
                top: it.y,
                backgroundColor: colorOf(it.kind),
                transform: [{ scale: draggingId === it.id ? 1.15 : 1 }],
                zIndex: menuItemId === it.id ? 1000 : draggingId === it.id ? 999 : 1,
              },
            ]}
          >
            <Text style={styles.itemEmoji}>{emojiOf(it.kind)}</Text>
            {menuItemId === it.id && (
              <View style={[
                styles.menuBox,
                {
                  zIndex: 1001,
                  // 垂直方向：如果在顶部则显示在下方，否则显示在上方
                  top: it.y < 40 ? ITEM + 4 : undefined,
                  bottom: it.y >= 40 ? ITEM + 4 : undefined,
                  // 水平方向：根据物品位置调整
                  left: it.x < 80 ? 0 : it.x > SW - 120 ? SW - it.x - ITEM : -20,
                }
              ]}>
                <TouchableOpacity
                  style={styles.menuBtn}
                  onPress={() => {
                    setMoveModeId(it.id);
                    setMenuItemId(null);
                  }}
                >
                  <Text style={styles.menuText}>↔ 移动</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.menuBtn, styles.menuBtnDanger]}
                  onPress={() => deleteItem(it.id)}
                >
                  <Text style={styles.menuText}>✕ 删除</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))}
      </View>

      {/* 三维平板：固定在屏幕中间，拖动可旋转 */}
      <View style={styles.plateLayer} pointerEvents="box-none">
        {/* 处于「放置物品」模式时让触摸穿透，避免挡住放置操作 */}
        <View pointerEvents={selected ? 'none' : 'auto'}>
          <Plate3D size={PLATE_SIZE} />
        </View>
        <View style={styles.plateHint} pointerEvents="none">
          <Text style={styles.plateHintText}>拖动平板可旋转</Text>
        </View>
      </View>

      {/* 背包弹窗 */}
      <Modal visible={showBag} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>背包</Text>
              <TouchableOpacity onPress={() => setShowBag(false)}>
                <Feather name="x" size={24} color="#3e2e20" />
              </TouchableOpacity>
            </View>
            <View style={styles.woodRow}>
              <Text style={styles.woodIcon}>🪵</Text>
              <Text style={styles.woodLabel}>木头 x {wood}</Text>
            </View>
            <ScrollView style={styles.bagList}>
              {bag.length === 0 ? (
                <Text style={styles.emptyText}>背包是空的</Text>
              ) : (
                bag.map((b, idx) => (
                  <View key={idx} style={styles.bagItem}>
                    <View style={[styles.bagPreview, { backgroundColor: colorOf(b.kind) }]} />
                    <Text style={styles.bagName}>
                      {nameOf(b.kind)} x {b.count}
                    </Text>
                    <TouchableOpacity
                      style={styles.bagPlaceBtn}
                      onPress={() => selectItem(b.kind)}
                    >
                      <Text style={styles.bagPlaceText}>放置</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>
            <TouchableOpacity
              style={styles.craftBtn}
              onPress={() => {
                setShowBag(false);
                setShowCraft(true);
              }}
            >
              <Text style={styles.craftBtnText}>合成物品</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 合成弹窗 */}
      <Modal visible={showCraft} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>合成</Text>
              <TouchableOpacity onPress={() => setShowCraft(false)}>
                <Feather name="x" size={24} color="#3e2e20" />
              </TouchableOpacity>
            </View>
            <View style={styles.woodRow}>
              <Text style={styles.woodIcon}>🪵</Text>
              <Text style={styles.woodLabel}>木头 x {wood}</Text>
            </View>
            <ScrollView style={styles.recipeList}>
              {RECIPES.map((r) => (
                <View key={r.id} style={styles.recipeItem}>
                  <Text style={styles.recipeEmoji}>{r.emoji}</Text>
                  <View style={styles.recipeInfo}>
                    <Text style={styles.recipeName}>{r.name}</Text>
                    <Text style={styles.recipeCost}>需要 {r.cost} 木头</Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.recipeCraftBtn,
                      wood < r.cost && styles.recipeCraftBtnDisabled,
                    ]}
                    onPress={() => craft(r)}
                    disabled={wood < r.cost}
                  >
                    <Text style={styles.recipeCraftText}>合成</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

// ============================================================
// Styles
// ============================================================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5DC' },

  // 顶部按钮
  backBtn: {
    position: 'absolute', left: 15, zIndex: 100,
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.8)',
    justifyContent: 'center', alignItems: 'center',
  },
  bagBtn: {
    position: 'absolute', right: 15, zIndex: 100,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.8)',
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
  },
  bagIcon: { fontSize: 20 },
  bagCount: { marginLeft: 5, fontSize: 14, fontWeight: 'bold', color: '#3e2e20' },

  // 放置提示
  tipBar: {
    position: 'absolute', left: 15, right: 15, zIndex: 100,
    backgroundColor: 'rgba(255,255,255,0.9)',
    padding: 15, borderRadius: 10,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  tipText: { fontSize: 14, color: '#3e2e20' },
  tipCancel: { fontSize: 14, color: '#8a5a35' },

  // 画布
  canvas: { flex: 1 },

  // 三维平板层（居中悬浮）
  plateLayer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 60,
  },
  plateHint: {
    position: 'absolute',
    bottom: 28,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.72)',
  },
  plateHintText: { fontSize: 11, color: '#8a5a35' },

  // 物品
  itemBox: {
    position: 'absolute',
    width: ITEM, height: ITEM, borderRadius: 6,
    borderWidth: 2, borderColor: '#fff',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1, shadowRadius: 4,
  },
  itemEmoji: { fontSize: 22 },

  // 删除按钮
  delBtn: {
    position: 'absolute', top: -28, left: 0,
    backgroundColor: '#c96f5b', paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 4, zIndex: 10,
  },
  delText: { color: '#fff', fontSize: 10 },

  menuBox: {
    position: 'absolute', top: -32, left: -20,
    flexDirection: 'row', gap: 4,
    zIndex: 10,
  },
  menuBtn: {
    backgroundColor: '#8a5a35', paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 4,
  },
  menuBtnDanger: {
    backgroundColor: '#c96f5b',
  },
  menuText: { color: '#fff', fontSize: 10 },

  // 弹窗
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center',
  },
  modalBox: {
    width: '85%', backgroundColor: '#fbf6ee',
    borderRadius: 20, padding: 20, maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 15,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#3e2e20' },

  // 木头显示
  woodRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF', padding: 15, borderRadius: 10, marginBottom: 15,
  },
  woodIcon: { fontSize: 24 },
  woodLabel: { marginLeft: 10, fontSize: 16, fontWeight: 'bold', color: '#3e2e20' },

  // 背包列表
  bagList: { maxHeight: 200 },
  emptyText: { textAlign: 'center', color: '#b07b4f', padding: 20 },
  bagItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF', padding: 12, borderRadius: 10, marginBottom: 10,
  },
  bagPreview: { width: 30, height: 30, borderRadius: 4 },
  bagName: { flex: 1, marginLeft: 10, fontSize: 14, color: '#3e2e20' },
  bagPlaceBtn: { backgroundColor: '#8a5a35', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  bagPlaceText: { color: '#fff', fontSize: 12 },

  // 合成按钮
  craftBtn: {
    backgroundColor: '#7b9e6b', padding: 15,
    borderRadius: 10, alignItems: 'center', marginTop: 10,
  },
  craftBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },

  // 合成列表
  recipeList: { maxHeight: 300 },
  recipeItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF', padding: 12, borderRadius: 10, marginBottom: 10,
  },
  recipeEmoji: { fontSize: 24 },
  recipeInfo: { flex: 1, marginLeft: 10 },
  recipeName: { fontSize: 14, fontWeight: 'bold', color: '#3e2e20' },
  recipeCost: { fontSize: 12, color: '#b07b4f', marginTop: 2 },
  recipeCraftBtn: { backgroundColor: '#8a5a35', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  recipeCraftBtnDisabled: { backgroundColor: '#ccc' },
  recipeCraftText: { color: '#fff', fontSize: 12 },
});
