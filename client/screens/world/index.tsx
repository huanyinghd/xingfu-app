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
  LayoutChangeEvent,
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

  // 根据物品类型显示不同颜色
  const getColor = () => {
    switch (item.type) {
      case 'fence': return '#8B6914';
      case 'flower': return '#FF69B4';
      case 'tree': return '#228B22';
      default: return '#8B6914';
    }
  };

  // 初始化位置
  useEffect(() => {
    pan.setValue({ x: item.x, y: item.y });
  }, [item.x, item.y]);

  // PanResponder 配置 - 只处理拖放
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pan.setOffset({ x: item.x, y: item.y });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (evt, gestureState) => {
        pan.setValue({ x: gestureState.dx, y: gestureState.dy });
      },
      onPanResponderRelease: (evt, gestureState) => {
        pan.flattenOffset();
        const newX = Math.max(0, Math.min(SCREEN_WIDTH - 30, item.x + gestureState.dx));
        const newY = Math.max(0, Math.min(SCREEN_HEIGHT - 30, item.y + gestureState.dy));
        onPositionChange(item.id, newX, newY);
      },
    })
  ).current;

  return (
    <View style={[styles.itemWrapper, { left: item.x, top: item.y }]}>
      {/* 可拖放的物品 - 使用绝对定位 */}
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
  
  // 容器位置引用
  const [containerLayout, setContainerLayout] = useState({ x: 0, y: 0, width: 0, height: 0 });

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

  // 获取容器布局
  const onContainerLayout = (event: LayoutChangeEvent) => {
    const { x, y, width, height } = event.nativeEvent.layout;
    setContainerLayout({ x, y, width, height });
  };

  // 点击屏幕放置物品 - 接收 x, y 参数
  const handleScreenPress = (x: number, y: number) => {
    if (selectedItem) {
      // 确保在容器范围内
      const finalX = Math.max(0, Math.min(containerLayout.width - 30, x - 15));
      const finalY = Math.max(0, Math.min(containerLayout.height - 30, y - 15));
      
      const item = inventory.find(i => i.type === selectedItem);
      if (!item || item.count <= 0) return;

      const newItem: PlacedItem = {
        id: Date.now().toString(),
        type: selectedItem,
        x: finalX,
        y: finalY,
      };

      const newPlaced = [...placedItems, newItem];
      const newInv = inventory.map(i => 
        i.type === selectedItem ? { ...i, count: i.count - 1 } : i
      ).filter(i => i.count > 0);

      setPlacedItems(newPlaced);
      setInventory(newInv);
      setSelectedItem(null);
      saveData(woodCount, newInv, newPlaced);
    }
  };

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

      {/* 可放置区域 - 整个屏幕，使用 onTouchEnd 获取坐标 */}
      <View 
        style={styles.placeArea}
        onLayout={onContainerLayout}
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

        {/* 放置模式的触摸层 */}
        {selectedItem && (
          <View 
            style={StyleSheet.absoluteFill}
            onTouchEnd={(e) => {
              const { locationX, locationY } = e.nativeEvent;
              handleScreenPress(locationX, locationY);
            }}
          />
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
              <Text style={styles.woodInfo}>🪵 木头: {woodCount}</Text>
              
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
  placeArea: {
    flex: 1,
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
    gap: 6,
  },
  woodCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#5D4E37',
  },
  placementHint: {
    position: 'absolute',
    top: 70,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(139, 105, 20, 0.9)',
    padding: 15,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 50,
  },
  hintText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelText: {
    color: '#FFF',
    fontSize: 14,
  },
  itemWrapper: {
    position: 'absolute',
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
    borderBottomWidth: 25,
    borderBottomColor: 'transparent',
    borderLeftColor: '#8B6914',
  },
  menu: {
    position: 'absolute',
    left: 35,
    top: 0,
    backgroundColor: '#FFF',
    borderRadius: 8,
    padding: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 200,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  deleteMenuItem: {
    backgroundColor: '#FFF5F5',
  },
  deleteText: {
    color: '#FF6B6B',
    fontSize: 14,
  },
  menuText: {
    color: '#666',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: SCREEN_WIDTH - 40,
    backgroundColor: '#FFF',
    borderRadius: 20,
    padding: 20,
    maxHeight: SCREEN_HEIGHT * 0.7,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#5D4E37',
  },
  modalBody: {
    marginBottom: 15,
  },
  woodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F5F5DC',
    borderRadius: 12,
    marginBottom: 10,
  },
  woodEmoji: {
    fontSize: 24,
    marginRight: 10,
  },
  woodName: {
    fontSize: 16,
    color: '#5D4E37',
    flex: 1,
  },
  woodCountText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#8B6914',
  },
  inventoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F5F5DC',
    borderRadius: 12,
    marginBottom: 10,
  },
  itemIcon: {
    width: 30,
    height: 30,
    borderRadius: 6,
    marginRight: 10,
  },
  itemName: {
    fontSize: 16,
    color: '#5D4E37',
    flex: 1,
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
    borderRadius: 8,
  },
  placeButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    padding: 20,
  },
  craftButton: {
    backgroundColor: '#8B6914',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  craftButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#CCC',
  },
  woodInfo: {
    fontSize: 16,
    color: '#5D4E37',
    marginBottom: 15,
    textAlign: 'center',
  },
  recipeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#F5F5DC',
    borderRadius: 12,
    marginBottom: 10,
  },
  disabledRecipe: {
    opacity: 0.5,
  },
  recipeEmoji: {
    fontSize: 30,
    marginRight: 15,
  },
  recipeInfo: {
    flex: 1,
  },
  recipeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#5D4E37',
  },
  recipeCost: {
    fontSize: 14,
    color: '#8B6914',
    marginTop: 4,
  },
});
