import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  PanResponder,
  Animated,
  Modal,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/Screen';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { Feather } from '@expo/vector-icons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// ---- 类型定义 ----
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

const ITEM_SIZE = 40;

// 获取物品颜色
const getItemColor = (type: PlaceableItem): string => {
  switch (type) {
    case 'fence': return '#8B6914';
    case 'flower': return '#FF69B4';
    case 'tree': return '#228B22';
    default: return '#8B6914';
  }
};

const getItemName = (type: PlaceableItem): string => {
  switch (type) {
    case 'fence': return '栅栏';
    case 'flower': return '花朵';
    case 'tree': return '小树';
    default: return '物品';
  }
};

// ============================================================
// DraggableItem — 可拖放物品组件
// ============================================================
const DraggableItem: React.FC<{
  item: PlacedItem;
  onPositionChange: (id: string, x: number, y: number) => void;
  onDelete: (id: string) => void;
}> = React.memo(({ item, onPositionChange, onDelete }) => {
  const pan = useRef(new Animated.ValueXY({ x: item.x, y: item.y })).current;
  const [showMenu, setShowMenu] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const itemRef = useRef(item);
  const onPositionChangeRef = useRef(onPositionChange);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    itemRef.current = item;
  }, [item]);

  useEffect(() => {
    onPositionChangeRef.current = onPositionChange;
  }, [onPositionChange]);

  useEffect(() => {
    isDraggingRef.current = isDragging;
  }, [isDragging]);

  // 当 item prop 变化，同步 Animated.Value
  useEffect(() => {
    if (!isDraggingRef.current) {
      pan.setValue({ x: item.x, y: item.y });
    }
  }, [item.x, item.y, pan]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gs) => {
          return Math.abs(gs.dx) > 3 || Math.abs(gs.dy) > 3;
        },
        onPanResponderGrant: () => {
          setIsDragging(true);
          const currentItem = itemRef.current;
          pan.setOffset({ x: currentItem.x, y: currentItem.y });
          pan.setValue({ x: 0, y: 0 });
        },
        onPanResponderMove: Animated.event(
          [null, { dx: pan.x, dy: pan.y }],
          { useNativeDriver: false }
        ),
        onPanResponderRelease: (_, gs) => {
          setIsDragging(false);
          pan.flattenOffset();

          const currentItem = itemRef.current;
          const SAFE_BOTTOM = 100;
          const ITEM_HALF = ITEM_SIZE / 2;

          let newX = currentItem.x + gs.dx;
          let newY = currentItem.y + gs.dy;

          newX = Math.max(-ITEM_HALF, Math.min(SCREEN_WIDTH - ITEM_HALF, newX));
          newY = Math.max(0, Math.min(SCREEN_HEIGHT - SAFE_BOTTOM, newY));

          Animated.spring(pan, {
            toValue: { x: newX, y: newY },
            useNativeDriver: false,
            friction: 7,
          }).start();

          onPositionChangeRef.current(currentItem.id, newX, newY);
        },
        onPanResponderTerminate: () => {
          setIsDragging(false);
          pan.flattenOffset();
        },
      }),
    [pan]
  );

  const color = getItemColor(item.type);

  return (
    <Animated.View
      style={[
        styles.itemWrapper,
        {
          transform: [
            { translateX: pan.x },
            { translateY: pan.y },
          ],
          zIndex: isDragging ? 1000 : 1,
        },
      ]}
      {...panResponder.panHandlers}
    >
      {showMenu && (
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => {
            onDelete(item.id);
            setShowMenu(false);
          }}
        >
          <Text style={styles.deleteButtonText}>✕</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        onPress={() => setShowMenu(!showMenu)}
        activeOpacity={0.8}
      >
        <View style={[styles.itemBlock, { backgroundColor: color }]}>
          <Text style={styles.itemEmoji}>
            {item.type === 'fence' ? '🏗️' : item.type === 'flower' ? '🌸' : '🌳'}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
});

// ============================================================
// WorldScreen — 主页面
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

  useEffect(() => {
    setWoodCount(3);
  }, []);

  const handleCraft = (recipe: Recipe) => {
    if (woodCount < recipe.cost) {
      alert('木头不足！');
      return;
    }
    setWoodCount(woodCount - recipe.cost);
    const existing = inventory.find(i => i.type === recipe.result);
    if (existing) {
      setInventory(inventory.map(i =>
        i.type === recipe.result ? { ...i, count: i.count + 1 } : i
      ));
    } else {
      setInventory([...inventory, { type: recipe.result, count: 1 }]);
    }
    alert(`合成成功！获得 ${recipe.name}`);
  };

  const handlePlaceItem = (type: PlaceableItem) => {
    setSelectedItem(type);
    setShowInventory(false);
  };

  const handleScreenPress = useCallback((x: number, y: number) => {
    if (!selectedItem) return;
    const newItem: PlacedItem = {
      id: Date.now().toString(),
      type: selectedItem,
      x: x - ITEM_SIZE / 2,
      y: y - ITEM_SIZE / 2,
    };
    setPlacedItems(prev => [...prev, newItem]);
  }, [selectedItem]);

  const handlePositionChange = useCallback((id: string, x: number, y: number) => {
    setPlacedItems(items => items.map(item =>
      item.id === id ? { ...item, x, y } : item
    ));
  }, []);

  const handleDeleteItem = useCallback((id: string) => {
    setPlacedItems(items => items.filter(item => item.id !== id));
  }, []);

  return (
    <Screen style={styles.container}>
      {/* 返回按钮 */}
      <TouchableOpacity
        style={[styles.backButton, { top: insets.top + 10 }]}
        onPress={() => router.back()}
      >
        <Feather name="arrow-left" size={24} color="#5D4E37" />
      </TouchableOpacity>

      {/* 悬浮背包栏 */}
      <TouchableOpacity
        style={[styles.inventoryButton, { top: insets.top + 10 }]}
        onPress={() => setShowInventory(true)}
      >
        <Text style={styles.inventoryIcon}>🎒</Text>
        <Text style={styles.woodCount}>{woodCount}</Text>
      </TouchableOpacity>

      {/* 放置提示 */}
      {selectedItem && (
        <View style={[styles.placeTip, { top: insets.top + 70 }]}>
          <Text style={styles.placeTipText}>点击屏幕放置 {getItemName(selectedItem)}</Text>
          <TouchableOpacity onPress={() => setSelectedItem(null)}>
            <Text style={styles.cancelText}>取消</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 画布区域 */}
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
        {placedItems.map(item => (
          <DraggableItem
            key={item.id}
            item={item}
            onPositionChange={handlePositionChange}
            onDelete={handleDeleteItem}
          />
        ))}
      </TouchableOpacity>

      {/* 背包弹窗 */}
      <Modal visible={showInventory} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>背包</Text>
              <TouchableOpacity onPress={() => setShowInventory(false)}>
                <Feather name="x" size={24} color="#5D4E37" />
              </TouchableOpacity>
            </View>
            <View style={styles.woodDisplay}>
              <Text style={styles.woodIcon}>🪵</Text>
              <Text style={styles.woodText}>木头 x {woodCount}</Text>
            </View>
            <ScrollView style={styles.inventoryList}>
              {inventory.length === 0 ? (
                <Text style={styles.emptyText}>背包是空的</Text>
              ) : (
                inventory.map((inv, index) => (
                  <View key={index} style={styles.inventoryItem}>
                    <View style={[styles.itemPreview, { backgroundColor: getItemColor(inv.type) }]} />
                    <Text style={styles.itemName}>
                      {getItemName(inv.type)} x {inv.count}
                    </Text>
                    <TouchableOpacity
                      style={styles.placeButton}
                      onPress={() => handlePlaceItem(inv.type)}
                    >
                      <Text style={styles.placeButtonText}>放置</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>
            <TouchableOpacity
              style={styles.craftButton}
              onPress={() => {
                setShowInventory(false);
                setShowCrafting(true);
              }}
            >
              <Text style={styles.craftButtonText}>合成物品</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 合成弹窗 */}
      <Modal visible={showCrafting} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>合成</Text>
              <TouchableOpacity onPress={() => setShowCrafting(false)}>
                <Feather name="x" size={24} color="#5D4E37" />
              </TouchableOpacity>
            </View>
            <View style={styles.woodDisplay}>
              <Text style={styles.woodIcon}>🪵</Text>
              <Text style={styles.woodText}>木头 x {woodCount}</Text>
            </View>
            <ScrollView style={styles.recipeList}>
              {RECIPES.map(recipe => (
                <View key={recipe.id} style={styles.recipeItem}>
                  <Text style={styles.recipeEmoji}>{recipe.emoji}</Text>
                  <View style={styles.recipeInfo}>
                    <Text style={styles.recipeName}>{recipe.name}</Text>
                    <Text style={styles.recipeCost}>需要 {recipe.cost} 木头</Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.craftItemButton,
                      woodCount < recipe.cost && styles.craftItemButtonDisabled
                    ]}
                    onPress={() => handleCraft(recipe)}
                    disabled={woodCount < recipe.cost}
                  >
                    <Text style={styles.craftItemButtonText}>合成</Text>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5DC',
  },
  backButton: {
    position: 'absolute',
    left: 15,
    zIndex: 100,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inventoryButton: {
    position: 'absolute',
    right: 15,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.8)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  inventoryIcon: {
    fontSize: 20,
  },
  woodCount: {
    marginLeft: 5,
    fontSize: 14,
    fontWeight: 'bold',
    color: '#5D4E37',
  },
  placeTip: {
    position: 'absolute',
    left: 15,
    right: 15,
    zIndex: 100,
    backgroundColor: 'rgba(255,255,255,0.9)',
    padding: 15,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  placeTipText: {
    fontSize: 14,
    color: '#5D4E37',
  },
  cancelText: {
    fontSize: 14,
    color: '#8B6914',
  },
  canvas: {
    flex: 1,
  },
  itemWrapper: {
    position: 'absolute',
    width: ITEM_SIZE,
    height: ITEM_SIZE,
  },
  itemBlock: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemEmoji: {
    fontSize: 20,
  },
  deleteButton: {
    position: 'absolute',
    top: -20,
    right: -10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF4444',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '85%',
    backgroundColor: '#FAF5EF',
    borderRadius: 20,
    padding: 20,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#5D4E37',
  },
  woodDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },
  woodIcon: {
    fontSize: 24,
  },
  woodText: {
    marginLeft: 10,
    fontSize: 16,
    fontWeight: 'bold',
    color: '#5D4E37',
  },
  inventoryList: {
    maxHeight: 200,
  },
  emptyText: {
    textAlign: 'center',
    color: '#8B7355',
    padding: 20,
  },
  inventoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
  },
  itemPreview: {
    width: 30,
    height: 30,
    borderRadius: 4,
  },
  itemName: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: '#5D4E37',
  },
  placeButton: {
    backgroundColor: '#8B6914',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  placeButtonText: {
    color: '#fff',
    fontSize: 12,
  },
  craftButton: {
    backgroundColor: '#8FB996',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  craftButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  recipeList: {
    maxHeight: 300,
  },
  recipeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
  },
  recipeEmoji: {
    fontSize: 24,
  },
  recipeInfo: {
    flex: 1,
    marginLeft: 10,
  },
  recipeName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#5D4E37',
  },
  recipeCost: {
    fontSize: 12,
    color: '#8B7355',
    marginTop: 2,
  },
  craftItemButton: {
    backgroundColor: '#8B6914',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  craftItemButtonDisabled: {
    backgroundColor: '#ccc',
  },
  craftItemButtonText: {
    color: '#fff',
    fontSize: 12,
  },
});
