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

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const ITEM_SIZE = 44;

// ---- 类型 ----
type PlaceableItem = 'fence' | 'flower' | 'tree';

interface PlacedItem {
  id: string;
  type: PlaceableItem;
  x: number;
  y: number;
}

interface InventoryItem {
  type: PlaceableItem;
  count: number;
}

interface Recipe {
  id: string;
  name: string;
  emoji: string;
  result: PlaceableItem;
  cost: number;
}

const RECIPES: Recipe[] = [
  { id: 'fence', name: '栅栏', emoji: '🏗️', result: 'fence', cost: 3 },
  { id: 'flower', name: '花朵', emoji: '🌸', result: 'flower', cost: 1 },
  { id: 'tree', name: '小树', emoji: '🌳', result: 'tree', cost: 5 },
];

const getItemColor = (t: PlaceableItem) =>
  t === 'fence' ? '#8B6914' : t === 'flower' ? '#FF69B4' : '#228B22';

const getItemEmoji = (t: PlaceableItem) =>
  t === 'fence' ? '🏗️' : t === 'flower' ? '🌸' : '🌳';

const getItemLabel = (t: PlaceableItem) =>
  t === 'fence' ? '栅栏' : t === 'flower' ? '花朵' : '小树';

// ============================================================
// DraggableItem
// ============================================================
const DraggableItem: React.FC<{
  item: PlacedItem;
  onPositionChange: (id: string, x: number, y: number) => void;
  onDelete: (id: string) => void;
}> = ({ item, onPositionChange, onDelete }) => {
  const [pos, setPos] = useState({ x: item.x, y: item.y });
  const [showMenu, setShowMenu] = useState(false);
  const [dragging, setDragging] = useState(false);

  // ref 存所有可变值
  const itemRef = useRef(item);
  const posRef = useRef(pos);
  const cbRef = useRef(onPositionChange);
  const movedRef = useRef(false);

  useEffect(() => { itemRef.current = item; }, [item]);
  useEffect(() => { posRef.current = pos; }, [pos]);
  useEffect(() => { cbRef.current = onPositionChange; }, [onPositionChange]);

  // props → 本地 state（非拖拽时同步）
  useEffect(() => {
    if (
      (item.x !== posRef.current.x || item.y !== posRef.current.y)
    ) {
      setPos({ x: item.x, y: item.y });
    }
  }, [item.x, item.y]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,

      onPanResponderGrant: () => {
        movedRef.current = false;
        setDragging(false);
      },

      onPanResponderMove: (_, gs) => {
        if (Math.abs(gs.dx) > 5 || Math.abs(gs.dy) > 5) {
          movedRef.current = true;
          setDragging(true);
          setShowMenu(false);
        }
        if (movedRef.current) {
          setPos({
            x: itemRef.current.x + gs.dx,
            y: itemRef.current.y + gs.dy,
          });
        }
      },

      onPanResponderRelease: (_, gs) => {
        setDragging(false);

        if (!movedRef.current) {
          // 是点击 → 切换菜单
          setShowMenu((prev) => !prev);
          return;
        }

        // 是拖拽 → 计算最终位置并回调
        const cur = itemRef.current;
        const half = ITEM_SIZE / 2;
        const nx = Math.max(-half, Math.min(SCREEN_WIDTH - half, cur.x + gs.dx));
        const ny = Math.max(0, Math.min(SCREEN_HEIGHT - 120, cur.y + gs.dy));
        setPos({ x: nx, y: ny });
        cbRef.current(cur.id, nx, ny);
      },

      onPanResponderTerminate: () => setDragging(false),
    })
  ).current;

  return (
    <View
      style={[
        styles.dragWrap,
        { left: pos.x, top: pos.y, zIndex: dragging ? 999 : 1 },
      ]}
      {...pan.panHandlers}
    >
      {showMenu && (
        <TouchableOpacity
          style={styles.delBtn}
          onPress={() => {
            onDelete(item.id);
            setShowMenu(false);
          }}
        >
          <Text style={styles.delText}>✕ 删除</Text>
        </TouchableOpacity>
      )}

      <View
        style={[
          styles.itemBox,
          {
            backgroundColor: getItemColor(item.type),
            transform: [{ scale: dragging ? 1.15 : 1 }],
          },
        ]}
      >
        <Text style={styles.itemEmoji}>{getItemEmoji(item.type)}</Text>
      </View>
    </View>
  );
};

// ============================================================
// WorldScreen
// ============================================================
export default function WorldScreen() {
  const router = useSafeRouter();
  const insets = useSafeAreaInsets();

  const [woodCount, setWoodCount] = useState(3);
  const [placedItems, setPlacedItems] = useState<PlacedItem[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [showInventory, setShowInventory] = useState(false);
  const [showCrafting, setShowCrafting] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PlaceableItem | null>(null);

  // ---- 合成 ----
  const handleCraft = useCallback(
    (recipe: Recipe) => {
      if (woodCount < recipe.cost) {
        alert('木头不足！');
        return;
      }
      setWoodCount((prev) => prev - recipe.cost);
      setInventory((prev) => {
        const exist = prev.find((i) => i.type === recipe.result);
        if (exist)
          return prev.map((i) =>
            i.type === recipe.result ? { ...i, count: i.count + 1 } : i
          );
        return [...prev, { type: recipe.result, count: 1 }];
      });
      alert(`合成成功！获得 ${recipe.name}`);
    },
    [woodCount]
  );

  // ---- 从背包选物品 ----
  const handleSelect = useCallback((type: PlaceableItem) => {
    setSelectedItem(type);
    setShowInventory(false);
  }, []);

  // ---- 点击屏幕放置 ----
  const handleScreenPress = useCallback(
    (x: number, y: number) => {
      if (!selectedItem) return;
      const newItem: PlacedItem = {
        id: Date.now().toString(),
        type: selectedItem,
        x: x - ITEM_SIZE / 2,
        y: y - ITEM_SIZE / 2,
      };
      setPlacedItems((prev) => [...prev, newItem]);
    },
    [selectedItem]
  );

  // ---- 更新位置 ----
  const handlePositionChange = useCallback((id: string, x: number, y: number) => {
    setPlacedItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, x, y } : i))
    );
  }, []);

  // ---- 删除 ----
  const handleDelete = useCallback((id: string) => {
    setPlacedItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  return (
    <Screen style={styles.container}>
      {/* 返回 */}
      <TouchableOpacity
        style={[styles.backBtn, { top: insets.top + 10 }]}
        onPress={() => router.back()}
      >
        <Feather name="arrow-left" size={24} color="#5D4E37" />
      </TouchableOpacity>

      {/* 背包 */}
      <TouchableOpacity
        style={[styles.bagBtn, { top: insets.top + 10 }]}
        onPress={() => setShowInventory(true)}
      >
        <Text style={styles.bagIcon}>🎒</Text>
        <Text style={styles.bagCount}>{woodCount}</Text>
      </TouchableOpacity>

      {/* 放置提示 */}
      {selectedItem && (
        <View style={[styles.tipBar, { top: insets.top + 70 }]}>
          <Text style={styles.tipText}>点击屏幕放置 {getItemLabel(selectedItem)}</Text>
          <TouchableOpacity onPress={() => setSelectedItem(null)}>
            <Text style={styles.tipCancel}>取消</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 画布 */}
      <TouchableOpacity
        style={styles.canvas}
        activeOpacity={1}
        onPress={(e) => {
          if (selectedItem) {
            const { locationX, locationY } = e.nativeEvent;
            handleScreenPress(locationX, locationY);
          }
        }}
      >
        {placedItems.map((item) => (
          <DraggableItem
            key={item.id}
            item={item}
            onPositionChange={handlePositionChange}
            onDelete={handleDelete}
          />
        ))}
      </TouchableOpacity>

      {/* 背包弹窗 */}
      <Modal visible={showInventory} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>背包</Text>
              <TouchableOpacity onPress={() => setShowInventory(false)}>
                <Feather name="x" size={24} color="#5D4E37" />
              </TouchableOpacity>
            </View>
            <View style={styles.woodRow}>
              <Text style={styles.woodIcon}>🪵</Text>
              <Text style={styles.woodLabel}>木头 x {woodCount}</Text>
            </View>
            <ScrollView style={styles.invList}>
              {inventory.length === 0 ? (
                <Text style={styles.emptyText}>背包是空的</Text>
              ) : (
                inventory.map((inv, idx) => (
                  <View key={idx} style={styles.invItem}>
                    <View style={[styles.invPreview, { backgroundColor: getItemColor(inv.type) }]} />
                    <Text style={styles.invName}>
                      {getItemLabel(inv.type)} x {inv.count}
                    </Text>
                    <TouchableOpacity
                      style={styles.invPlaceBtn}
                      onPress={() => handleSelect(inv.type)}
                    >
                      <Text style={styles.invPlaceText}>放置</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>
            <TouchableOpacity
              style={styles.craftBtn}
              onPress={() => {
                setShowInventory(false);
                setShowCrafting(true);
              }}
            >
              <Text style={styles.craftBtnText}>合成物品</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 合成弹窗 */}
      <Modal visible={showCrafting} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>合成</Text>
              <TouchableOpacity onPress={() => setShowCrafting(false)}>
                <Feather name="x" size={24} color="#5D4E37" />
              </TouchableOpacity>
            </View>
            <View style={styles.woodRow}>
              <Text style={styles.woodIcon}>🪵</Text>
              <Text style={styles.woodLabel}>木头 x {woodCount}</Text>
            </View>
            <ScrollView style={styles.recipeList}>
              {RECIPES.map((recipe) => (
                <View key={recipe.id} style={styles.recipeItem}>
                  <Text style={styles.recipeEmoji}>{recipe.emoji}</Text>
                  <View style={styles.recipeInfo}>
                    <Text style={styles.recipeName}>{recipe.name}</Text>
                    <Text style={styles.recipeCost}>需要 {recipe.cost} 木头</Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.recipeCraftBtn,
                      woodCount < recipe.cost && styles.recipeCraftBtnDisabled,
                    ]}
                    onPress={() => handleCraft(recipe)}
                    disabled={woodCount < recipe.cost}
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
  bagCount: { marginLeft: 5, fontSize: 14, fontWeight: 'bold', color: '#5D4E37' },

  // 放置提示
  tipBar: {
    position: 'absolute', left: 15, right: 15, zIndex: 100,
    backgroundColor: 'rgba(255,255,255,0.9)',
    padding: 15, borderRadius: 10,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  tipText: { fontSize: 14, color: '#5D4E37' },
  tipCancel: { fontSize: 14, color: '#8B6914' },

  // 画布
  canvas: { flex: 1 },

  // 可拖放物品
  dragWrap: { position: 'absolute', width: ITEM_SIZE, height: ITEM_SIZE },
  itemBox: {
    width: ITEM_SIZE, height: ITEM_SIZE, borderRadius: 6,
    borderWidth: 2, borderColor: '#fff',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1, shadowRadius: 4,
  },
  itemEmoji: { fontSize: 22 },

  // 删除按钮
  delBtn: {
    position: 'absolute', top: -28, left: 0,
    backgroundColor: '#FF4444', paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 4, zIndex: 10,
  },
  delText: { color: '#fff', fontSize: 10 },

  // 弹窗
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center',
  },
  modalBox: {
    width: '85%', backgroundColor: '#FAF5EF',
    borderRadius: 20, padding: 20, maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 15,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#5D4E37' },

  // 木头显示
  woodRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF', padding: 15, borderRadius: 10, marginBottom: 15,
  },
  woodIcon: { fontSize: 24 },
  woodLabel: { marginLeft: 10, fontSize: 16, fontWeight: 'bold', color: '#5D4E37' },

  // 背包列表
  invList: { maxHeight: 200 },
  emptyText: { textAlign: 'center', color: '#8B7355', padding: 20 },
  invItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF', padding: 12, borderRadius: 10, marginBottom: 10,
  },
  invPreview: { width: 30, height: 30, borderRadius: 4 },
  invName: { flex: 1, marginLeft: 10, fontSize: 14, color: '#5D4E37' },
  invPlaceBtn: { backgroundColor: '#8B6914', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  invPlaceText: { color: '#fff', fontSize: 12 },

  // 合成按钮
  craftBtn: {
    backgroundColor: '#8FB996', padding: 15,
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
  recipeName: { fontSize: 14, fontWeight: 'bold', color: '#5D4E37' },
  recipeCost: { fontSize: 12, color: '#8B7355', marginTop: 2 },
  recipeCraftBtn: { backgroundColor: '#8B6914', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  recipeCraftBtnDisabled: { backgroundColor: '#ccc' },
  recipeCraftText: { color: '#fff', fontSize: 12 },
});
