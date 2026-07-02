import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  StyleSheet, 
  Dimensions, 
  TouchableOpacity, 
  Text, 
  Modal,
  PanResponder,
  Animated,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// 可放置物品类型
type PlaceableItem = 'fence' | 'flower' | 'tree';

// 已放置物品
interface PlacedItem {
  id: string;
  type: PlaceableItem;
  x: number;
  y: number;
}

// 背包物品
interface InventoryItem {
  type: PlaceableItem;
  count: number;
}

// 合成配方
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

// 可拖放的物品组件
const DraggableItem: React.FC<{ 
  item: PlacedItem;
  onPositionChange: (id: string, x: number, y: number) => void;
  onDelete: (id: string) => void;
}> = ({ item, onPositionChange, onDelete }) => {
  const pan = useRef(new Animated.ValueXY()).current;
  const [showMenu, setShowMenu] = useState(false);
  
  // 使用 ref 存储最新的 item，避免闭包问题
  const itemRef = useRef(item);
  useEffect(() => {
    itemRef.current = item;
  }, [item]);

  // 根据物品类型显示不同颜色
  const getColor = () => {
    switch (item.type) {
      case 'fence': return '#8B6914';
      case 'flower': return '#FF69B4';
      case 'tree': return '#228B22';
      default: return '#8B6914';
    }
  };

  // 只在组件首次挂载时设置初始位置
  useEffect(() => {
    pan.setValue({ x: item.x, y: item.y });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // PanResponder 配置 - 只处理拖放
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const currentItem = itemRef.current;
        // 设置初始位置为当前物品的绝对位置
        pan.setValue({ x: currentItem.x, y: currentItem.y });
      },
      onPanResponderMove: (evt, gestureState) => {
        const currentItem = itemRef.current;
        // 直接设置绝对位置
        const newX = currentItem.x + gestureState.dx;
        const newY = currentItem.y + gestureState.dy;
        pan.setValue({ x: newX, y: newY });
      },
      onPanResponderRelease: (evt, gestureState) => {
        const currentItem = itemRef.current;
        // 计算最终位置，考虑安全区域
        const safeBottom = 50; // 底部安全区域
        const newX = Math.max(0, Math.min(SCREEN_WIDTH - 30, currentItem.x + gestureState.dx));
        const newY = Math.max(0, Math.min(SCREEN_HEIGHT - safeBottom, currentItem.y + gestureState.dy));
        // 更新位置
        onPositionChange(currentItem.id, newX, newY);
        // 设置 pan 的最终值为新位置
        pan.setValue({ x: newX, y: newY });
      },
    })
  ).current;

  return (
    <Animated.View
      style={[
        styles.itemWrapper,
        {
          position: 'absolute',
          left: 0,
          top: 0,
          transform: [
            { translateX: pan.x },
            { translateY: pan.y },
          ],
        },
      ]}
    >
      {/* 可拖放的物品 */}
      <Animated.View
        style={[
          styles.draggableItem,
          {
            transform: [
              { translateX: pan.x },
              { translateY: pan.y },
            ],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <TouchableOpacity onPress={() => setShowMenu(!showMenu)}>
          <View style={[styles.triangle, { borderLeftColor: getColor() }]} />
        </TouchableOpacity>
      </Animated.View>

      {/* 操作菜单 */}
      {showMenu && (
        <View style={styles.menu}>
          <TouchableOpacity style={[styles.menuItem, styles.deleteMenuItem]} onPress={() => {
            onDelete(item.id);
            setShowMenu(false);
          }}>
            <Feather name="trash-2" size={16} color="#FF6B6B" />
            <Text style={styles.deleteText}>删除</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuItem} onPress={() => setShowMenu(false)}>
            <Feather name="x" size={16} color="#666" />
            <Text style={styles.menuText}>关闭</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default function WorldScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  
  // 状态
  const [woodCount, setWoodCount] = useState(3);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [placedItems, setPlacedItems] = useState<PlacedItem[]>([]);
  const [showInventory, setShowInventory] = useState(false);
  const [showCraftModal, setShowCraftModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PlaceableItem | null>(null);

  // 加载数据
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setWoodCount(3);
      await AsyncStorage.setItem('@wood_count', '3');
    } catch (e) {
      console.error('加载数据失败:', e);
    }
  };

  // 保存数据
  const saveData = async (wood: number, inv: InventoryItem[], items: PlacedItem[]) => {
    try {
      await AsyncStorage.setItem('@wood_count', wood.toString());
      await AsyncStorage.setItem('@inventory', JSON.stringify(inv));
      await AsyncStorage.setItem('@placed_items', JSON.stringify(items));
    } catch (e) {
      console.error('保存数据失败:', e);
    }
  };

  // 合成物品
  const handleCraft = (recipe: Recipe) => {
    if (woodCount < recipe.cost) {
      alert('木头不足！');
      return;
    }

    const newWoodCount = woodCount - recipe.cost;
    const existingItem = inventory.find(i => i.type === recipe.result);
    
    let newInventory: InventoryItem[];
    if (existingItem) {
      newInventory = inventory.map(i => 
        i.type === recipe.result ? { ...i, count: i.count + 1 } : i
      );
    } else {
      newInventory = [...inventory, { type: recipe.result, count: 1 }];
    }

    setWoodCount(newWoodCount);
    setInventory(newInventory);
    setShowCraftModal(false);
    saveData(newWoodCount, newInventory, placedItems);
  };

  // 选择物品准备放置
  const handleSelectItem = (type: PlaceableItem) => {
    setSelectedItem(type);
    setShowInventory(false);
  };

  // 使用 ref 存储最新的 selectedItem，避免闭包问题
  const selectedItemRef = useRef(selectedItem);
  useEffect(() => {
    selectedItemRef.current = selectedItem;
  }, [selectedItem]);

  // 使用 PanResponder 处理整个屏幕的触摸
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const currentItem = selectedItemRef.current;
        if (currentItem) {
          const { locationX, locationY } = evt.nativeEvent;
          const newX = Math.max(0, Math.min(SCREEN_WIDTH - 30, locationX - 15));
          const newY = Math.max(0, Math.min(SCREEN_HEIGHT - 30, locationY - 15));
          
          const newItem: PlacedItem = {
            id: Date.now().toString(),
            type: currentItem,
            x: newX,
            y: newY,
          };

          setPlacedItems(prev => [...prev, newItem]);
          setSelectedItem(null);
        }
      },
      onMoveShouldSetPanResponder: () => false,
    })
  ).current;

  // 更新物品位置
  const handlePositionChange = (id: string, x: number, y: number) => {
    const newPlaced = placedItems.map(item => 
      item.id === id ? { ...item, x, y } : item
    );
    setPlacedItems(newPlaced);
    saveData(woodCount, inventory, newPlaced);
  };

  // 删除物品
  const handleDeleteItem = (id: string) => {
    const newPlaced = placedItems.filter(item => item.id !== id);
    setPlacedItems(newPlaced);
    saveData(woodCount, inventory, newPlaced);
  };

  // 获取物品颜色
  const getItemColor = (type: PlaceableItem) => {
    switch (type) {
      case 'fence': return '#8B6914';
      case 'flower': return '#FF69B4';
      case 'tree': return '#228B22';
      default: return '#8B6914';
    }
  };

  return (
    <View style={styles.container}>
      {/* 返回按钮 */}
      <TouchableOpacity 
        style={[styles.backButton, { top: (insets.top || 0) + 10 }]} 
        onPress={() => router.back()}
      >
        <Feather name="arrow-left" size={24} color="#5D4E37" />
      </TouchableOpacity>

      {/* 悬浮背包栏 */}
      <TouchableOpacity 
        style={[styles.inventoryBar, { top: (insets.top || 0) + 10 }]}
        onPress={() => setShowInventory(true)}
      >
        <Feather name="package" size={20} color="#5D4E37" />
        <Text style={styles.woodCount}>🪵 {woodCount}</Text>
      </TouchableOpacity>

      {/* 可放置区域 - 整个屏幕，使用 PanResponder */}
      <View 
        style={styles.placeArea}
        {...(selectedItem ? panResponder.panHandlers : {})}
      >
        {/* 放置模式提示 */}
        {selectedItem && (
          <View style={styles.placementHint}>
            <Text style={styles.hintText}>点击屏幕放置 {RECIPES.find(r => r.result === selectedItem)?.name}</Text>
            <TouchableOpacity onPress={() => setSelectedItem(null)}>
              <Text style={styles.cancelText}>取消</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 已放置的物品 */}
        {placedItems.map(item => (
          <DraggableItem
            key={item.id}
            item={item}
            onPositionChange={handlePositionChange}
            onDelete={handleDeleteItem}
          />
        ))}
      </View>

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

            <View style={styles.modalBody}>
              {/* 木头 */}
              <View style={styles.woodItem}>
                <Text style={styles.woodEmoji}>🪵</Text>
                <Text style={styles.woodName}>木头</Text>
                <Text style={styles.woodCountText}>x{woodCount}</Text>
              </View>

              {/* 已合成物品 */}
              {inventory.map(item => (
                <TouchableOpacity 
                  key={item.type} 
                  style={styles.inventoryItem}
                  onPress={() => handleSelectItem(item.type)}
                >
                  <View style={[styles.itemIcon, { backgroundColor: getItemColor(item.type) }]} />
                  <Text style={styles.itemName}>{RECIPES.find(r => r.result === item.type)?.name}</Text>
                  <Text style={styles.itemCount}>x{item.count}</Text>
                  <View style={styles.placeButton}>
                    <Text style={styles.placeButtonText}>放置</Text>
                  </View>
                </TouchableOpacity>
              ))}

              {inventory.length === 0 && (
                <Text style={styles.emptyText}>还没有物品，去合成一些吧！</Text>
              )}
            </View>

            <TouchableOpacity 
              style={[styles.craftButton, woodCount < 1 && styles.disabledButton]}
              onPress={() => setShowCraftModal(true)}
              disabled={woodCount < 1}
            >
              <Text style={styles.craftButtonText}>合成物品</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 合成弹窗 */}
      <Modal visible={showCraftModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>合成物品</Text>
              <TouchableOpacity onPress={() => setShowCraftModal(false)}>
                <Feather name="x" size={24} color="#5D4E37" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              {RECIPES.map(recipe => (
                <TouchableOpacity 
                  key={recipe.id}
                  style={[styles.recipeItem, woodCount < recipe.cost && styles.disabledRecipe]}
                  onPress={() => handleCraft(recipe)}
                  disabled={woodCount < recipe.cost}
                >
                  <Text style={styles.recipeEmoji}>{recipe.emoji}</Text>
                  <View style={styles.recipeInfo}>
                    <Text style={styles.recipeName}>{recipe.name}</Text>
                    <Text style={styles.recipeCost}>需要 {recipe.cost} 木头</Text>
                  </View>
                  <View style={[styles.craftBtn, woodCount < recipe.cost && styles.disabledBtn]}>
                    <Text style={styles.craftBtnText}>合成</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
  inventoryBar: {
    position: 'absolute',
    right: 15,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  woodCount: {
    marginLeft: 5,
    fontSize: 14,
    color: '#5D4E37',
    fontWeight: 'bold',
  },
  placeArea: {
    flex: 1,
  },
  placementHint: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(139, 105, 20, 0.9)',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 10,
    zIndex: 50,
  },
  hintText: {
    color: '#fff',
    fontSize: 14,
  },
  cancelText: {
    color: '#FFD700',
    fontSize: 14,
  },
  itemWrapper: {
    position: 'absolute',
    zIndex: 10,
  },
  draggableItem: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  triangle: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 15,
    borderRightWidth: 15,
    borderBottomWidth: 26,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#8B6914',
  },
  menu: {
    position: 'absolute',
    top: 35,
    left: -20,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  deleteMenuItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  deleteText: {
    marginLeft: 8,
    color: '#FF6B6B',
    fontSize: 14,
  },
  menuText: {
    marginLeft: 8,
    color: '#666',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#5D4E37',
  },
  modalBody: {
    padding: 20,
  },
  woodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8DC',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },
  woodEmoji: {
    fontSize: 24,
    marginRight: 10,
  },
  woodName: {
    flex: 1,
    fontSize: 16,
    color: '#5D4E37',
  },
  woodCountText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#8B6914',
  },
  inventoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5DC',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  itemIcon: {
    width: 30,
    height: 30,
    borderRadius: 5,
    marginRight: 10,
  },
  itemName: {
    flex: 1,
    fontSize: 16,
    color: '#5D4E37',
  },
  itemCount: {
    fontSize: 14,
    color: '#8B6914',
    marginRight: 10,
  },
  placeButton: {
    backgroundColor: '#8B6914',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  placeButtonText: {
    color: '#fff',
    fontSize: 12,
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    fontSize: 14,
    marginTop: 20,
  },
  craftButton: {
    backgroundColor: '#8B6914',
    margin: 20,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  craftButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  recipeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5DC',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  disabledRecipe: {
    opacity: 0.5,
  },
  recipeEmoji: {
    fontSize: 24,
    marginRight: 10,
  },
  recipeInfo: {
    flex: 1,
  },
  recipeName: {
    fontSize: 16,
    color: '#5D4E37',
    fontWeight: 'bold',
  },
  recipeCost: {
    fontSize: 12,
    color: '#8B6914',
    marginTop: 2,
  },
  craftBtn: {
    backgroundColor: '#8B6914',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
  },
  disabledBtn: {
    backgroundColor: '#ccc',
  },
  craftBtnText: {
    color: '#fff',
    fontSize: 14,
  },
});
