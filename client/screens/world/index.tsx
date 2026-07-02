import React, { useState, useEffect } from 'react';
import { 
  View, 
  StyleSheet, 
  Dimensions, 
  TouchableOpacity, 
  Text, 
  Modal,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// 可放置物品类型
type PlaceableItem = 'fence' | 'flower' | 'tree';

// 已放置物品（使用绝对坐标）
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
  cost: number; // 需要木头数量
}

const RECIPES: Recipe[] = [
  { id: 'fence', name: '栅栏', emoji: '🏗️', result: 'fence', cost: 3 },
  { id: 'flower', name: '花朵', emoji: '🌸', result: 'flower', cost: 1 },
  { id: 'tree', name: '小树', emoji: '🌳', result: 'tree', cost: 5 },
];

// 物品组件
const PlacedItemView: React.FC<{ 
  item: PlacedItem;
  isSelected: boolean;
  isMoving: boolean;
  onSelect: (id: string) => void;
  onStartMove: (id: string) => void;
  onDelete: (id: string) => void;
}> = ({ item, isSelected, isMoving, onSelect, onStartMove, onDelete }) => {
  const [showMenu, setShowMenu] = useState(false);

  // 根据物品类型显示不同颜色
  const getColor = () => {
    switch (item.type) {
      case 'fence': return '#8B6914';    // 栅栏 - 棕色
      case 'flower': return '#FF69B4';   // 花朵 - 粉色
      case 'tree': return '#228B22';     // 小树 - 绿色
      default: return '#8B6914';
    }
  };

  // 点击三角形
  const handlePress = () => {
    if (isMoving) return; // 移动模式下不响应
    setShowMenu(!showMenu);
  };

  // 开始移动
  const handleStartMove = () => {
    onStartMove(item.id);
    setShowMenu(false);
  };

  // 删除物品
  const handleDelete = () => {
    onDelete(item.id);
    setShowMenu(false);
  };

  return (
    <View style={styles.itemWrapper}>
      {/* 三角形 */}
      <TouchableOpacity
        style={[
          styles.draggableItem,
          { left: item.x, top: item.y },
          isSelected && styles.selectedItem,
          isMoving && styles.movingItem,
        ]}
        onPress={handlePress}
        activeOpacity={0.8}
      >
        <View style={[styles.triangle, { borderLeftColor: getColor() }]} />
      </TouchableOpacity>

      {/* 操作菜单 */}
      {showMenu && !isMoving && (
        <View style={[styles.menu, { left: item.x + 35, top: item.y }]}>
          <TouchableOpacity style={styles.menuItem} onPress={handleStartMove}>
            <Feather name="move" size={16} color="#5D4E37" />
            <Text style={styles.menuText}>移动</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.menuItem, styles.deleteMenuItem]} onPress={handleDelete}>
            <Feather name="trash-2" size={16} color="#FF6B6B" />
            <Text style={styles.deleteText}>删除</Text>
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
  const [woodCount, setWoodCount] = useState(0);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [placedItems, setPlacedItems] = useState<PlacedItem[]>([]);
  const [showInventory, setShowInventory] = useState(false);
  const [showCraftModal, setShowCraftModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PlaceableItem | null>(null);
  const [movingItemId, setMovingItemId] = useState<string | null>(null);

  // 加载数据
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const wood = await AsyncStorage.getItem('@wood_count');
      const inv = await AsyncStorage.getItem('@world_inventory');
      const placed = await AsyncStorage.getItem('@placed_items');
      
      if (wood) setWoodCount(parseInt(wood));
      else setWoodCount(3); // 默认3块木头
      if (inv) setInventory(JSON.parse(inv));
      if (placed) setPlacedItems(JSON.parse(placed));
    } catch (e) {
      console.error('Failed to load data', e);
    }
  };

  const saveData = async (newWood: number, newInv: InventoryItem[], newPlaced: PlacedItem[]) => {
    try {
      await AsyncStorage.setItem('@wood_count', newWood.toString());
      await AsyncStorage.setItem('@world_inventory', JSON.stringify(newInv));
      await AsyncStorage.setItem('@placed_items', JSON.stringify(newPlaced));
    } catch (e) {
      console.error('Failed to save data', e);
    }
  };

  // 合成物品
  const handleCraft = async (recipe: Recipe) => {
    if (woodCount < recipe.cost) {
      alert('木头不足！');
      return;
    }

    const newWood = woodCount - recipe.cost;
    const existingItem = inventory.find(i => i.type === recipe.result);
    
    let newInv: InventoryItem[];
    if (existingItem) {
      newInv = inventory.map(i => 
        i.type === recipe.result ? { ...i, count: i.count + 1 } : i
      );
    } else {
      newInv = [...inventory, { type: recipe.result, count: 1 }];
    }

    setWoodCount(newWood);
    setInventory(newInv);
    await saveData(newWood, newInv, placedItems);
    setShowCraftModal(false);
  };

  // 选择物品进行放置
  const handleSelectItem = (type: PlaceableItem) => {
    const item = inventory.find(i => i.type === type);
    if (item && item.count > 0) {
      setSelectedItem(type);
      setShowInventory(false);
    }
  };

  // 点击屏幕放置物品或移动物品
  const handleScreenPress = (event: any) => {
    const { locationX, locationY } = event.nativeEvent;
    
    // 如果正在移动物品
    if (movingItemId) {
      const newPlaced = placedItems.map(item => 
        item.id === movingItemId 
          ? { ...item, x: locationX - 15, y: locationY - 15 }
          : item
      );
      setPlacedItems(newPlaced);
      setMovingItemId(null);
      saveData(woodCount, inventory, newPlaced);
      return;
    }
    
    // 如果正在放置新物品
    if (selectedItem) {
      const item = inventory.find(i => i.type === selectedItem);
      if (!item || item.count <= 0) return;

      const newItem: PlacedItem = {
        id: Date.now().toString(),
        type: selectedItem,
        x: locationX - 15, // 居中
        y: locationY - 15,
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

  // 开始移动物品
  const handleStartMove = (id: string) => {
    setMovingItemId(id);
  };

  // 删除已放置的物品
  const handleItemDelete = async (id: string) => {
    const newPlaced = placedItems.filter(item => item.id !== id);
    setPlacedItems(newPlaced);
    await saveData(woodCount, inventory, newPlaced);
  };

  // 取消移动
  const handleCancelMove = () => {
    setMovingItemId(null);
  };

  return (
    <View style={styles.container}>
      {/* 纯色背景 */}
      <View style={styles.background} />

      {/* 返回按钮 */}
      <TouchableOpacity 
        style={[styles.backButton, { top: insets.top + 10 }]}
        onPress={() => router.back()}
      >
        <Feather name="chevron-left" size={24} color="#5D4E37" />
      </TouchableOpacity>

      {/* 可点击区域 - 整个屏幕 */}
      <TouchableOpacity 
        style={styles.touchArea}
        activeOpacity={1}
        onPress={handleScreenPress}
      >
        {/* 已放置的物品 */}
        {placedItems.map((item) => (
          <PlacedItemView 
            key={item.id} 
            item={item} 
            isSelected={item.id === movingItemId}
            isMoving={item.id === movingItemId}
            onSelect={() => {}}
            onStartMove={handleStartMove}
            onDelete={handleItemDelete}
          />
        ))}

        {/* 放置模式提示 */}
        {selectedItem && (
          <View style={styles.placementHint}>
            <Text style={styles.hintText}>点击屏幕任意位置放置</Text>
            <TouchableOpacity onPress={() => setSelectedItem(null)}>
              <Text style={styles.cancelText}>取消</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 移动模式提示 */}
        {movingItemId && (
          <View style={styles.placementHint}>
            <Text style={styles.hintText}>点击屏幕任意位置移动</Text>
            <TouchableOpacity onPress={handleCancelMove}>
              <Text style={styles.cancelText}>取消</Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>

      {/* 悬浮背包栏 - 透明底 */}
      <View style={[styles.floatingInventory, { top: insets.top + 60 }]}>
        <TouchableOpacity 
          style={styles.inventoryButton}
          onPress={() => setShowInventory(true)}
        >
          <View style={styles.inventoryIconContainer}>
            <Text style={styles.inventoryIcon}>🎒</Text>
          </View>
          <View style={styles.woodCountContainer}>
            <Text style={styles.woodIcon}>🪵</Text>
            <Text style={styles.woodCount}>{woodCount}</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* 背包弹窗 */}
      <Modal
        visible={showInventory}
        transparent
        animationType="slide"
        onRequestClose={() => setShowInventory(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowInventory(false)}
        >
          <View style={styles.inventoryModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>背包</Text>
              <TouchableOpacity onPress={() => setShowInventory(false)}>
                <Feather name="x" size={24} color="#5D4E37" />
              </TouchableOpacity>
            </View>

            {/* 木头数量 */}
            <View style={styles.woodSection}>
              <Text style={styles.woodIcon}>🪵</Text>
              <Text style={styles.woodLabel}>木头</Text>
              <Text style={styles.woodAmount}>{woodCount}</Text>
            </View>

            {/* 物品列表 */}
            <View style={styles.itemsSection}>
              <Text style={styles.sectionTitle}>物品</Text>
              {inventory.length === 0 ? (
                <Text style={styles.emptyText}>暂无物品，去合成一些吧</Text>
              ) : (
                inventory.map((item) => (
                  <TouchableOpacity
                    key={item.type}
                    style={[
                      styles.itemCard,
                      selectedItem === item.type && styles.selectedItemCard,
                    ]}
                    onPress={() => handleSelectItem(item.type)}
                  >
                    <View style={styles.itemIconContainer}>
                      {item.type === 'fence' && (
                        <View style={[styles.triangleSmall, { borderLeftColor: '#8B6914' }]} />
                      )}
                      {item.type === 'flower' && (
                        <View style={[styles.triangleSmall, { borderLeftColor: '#FF69B4' }]} />
                      )}
                      {item.type === 'tree' && (
                        <View style={[styles.triangleSmall, { borderLeftColor: '#228B22' }]} />
                      )}
                    </View>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName}>
                        {item.type === 'fence' ? '栅栏' : item.type === 'flower' ? '花朵' : '小树'}
                      </Text>
                      <Text style={styles.itemCount}>x{item.count}</Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>

            {/* 合成按钮 */}
            <TouchableOpacity 
              style={styles.craftButton}
              onPress={() => {
                setShowInventory(false);
                setShowCraftModal(true);
              }}
            >
              <Text style={styles.craftButtonText}>合成物品</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* 合成弹窗 */}
      <Modal
        visible={showCraftModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCraftModal(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowCraftModal(false)}
        >
          <View style={styles.craftModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>合成物品</Text>
              <TouchableOpacity onPress={() => setShowCraftModal(false)}>
                <Feather name="x" size={24} color="#5D4E37" />
              </TouchableOpacity>
            </View>

            <View style={styles.woodInfo}>
              <Text style={styles.woodIcon}>🪵</Text>
              <Text style={styles.woodLabel}>当前木头：</Text>
              <Text style={styles.woodAmount}>{woodCount}</Text>
            </View>

            <View style={styles.recipesList}>
              {RECIPES.map((recipe) => (
                <TouchableOpacity
                  key={recipe.id}
                  style={[
                    styles.recipeCard,
                    woodCount < recipe.cost && styles.disabledCard,
                  ]}
                  onPress={() => handleCraft(recipe)}
                  disabled={woodCount < recipe.cost}
                >
                  <Text style={styles.recipeEmoji}>{recipe.emoji}</Text>
                  <View style={styles.recipeInfo}>
                    <Text style={styles.recipeName}>{recipe.name}</Text>
                    <Text style={styles.recipeCost}>需要 {recipe.cost} 木头</Text>
                  </View>
                  <View style={styles.trianglePreview}>
                    <View style={[styles.triangleSmall, { 
                      borderLeftColor: recipe.result === 'fence' ? '#8B6914' : 
                                       recipe.result === 'flower' ? '#FF69B4' : '#228B22' 
                    }]} />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  background: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#F5F5DC',
  },
  backButton: {
    position: 'absolute',
    left: 15,
    zIndex: 100,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  touchArea: {
    flex: 1,
  },
  // 物品
  itemWrapper: {
    position: 'absolute',
  },
  draggableItem: {
    position: 'absolute',
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedItem: {
    opacity: 0.7,
  },
  movingItem: {
    opacity: 0.5,
  },
  // 三角形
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
    borderBottomColor: 'transparent',
  },
  triangleSmall: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderBottomWidth: 17,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  // 操作菜单
  menu: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 10,
    padding: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 100,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  menuText: {
    fontSize: 14,
    color: '#5D4E37',
  },
  deleteMenuItem: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  deleteText: {
    fontSize: 14,
    color: '#FF6B6B',
  },
  // 放置/移动提示
  placementHint: {
    position: 'absolute',
    bottom: 100,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 15,
  },
  hintText: {
    fontSize: 16,
    color: '#5D4E37',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  cancelText: {
    fontSize: 16,
    color: '#FF6B6B',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  // 悬浮背包栏
  floatingInventory: {
    position: 'absolute',
    right: 15,
  },
  inventoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderRadius: 25,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  inventoryIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(212, 165, 116, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inventoryIcon: {
    fontSize: 18,
  },
  woodCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  woodIcon: {
    fontSize: 14,
  },
  woodCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#5D4E37',
  },
  // 弹窗
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inventoryModal: {
    width: SCREEN_WIDTH - 60,
    maxHeight: SCREEN_HEIGHT * 0.7,
    backgroundColor: '#FAF5EF',
    borderRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#5D4E37',
  },
  woodSection: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 165, 116, 0.2)',
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
    gap: 10,
  },
  woodLabel: {
    fontSize: 16,
    color: '#5D4E37',
    flex: 1,
  },
  woodAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#D4A574',
  },
  itemsSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#5D4E37',
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 14,
    color: '#8B7355',
    textAlign: 'center',
    paddingVertical: 20,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    gap: 12,
  },
  selectedItemCard: {
    borderWidth: 2,
    borderColor: '#D4A574',
  },
  itemIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: 'rgba(212, 165, 116, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#5D4E37',
  },
  itemCount: {
    fontSize: 14,
    color: '#8B7355',
  },
  craftButton: {
    backgroundColor: '#D4A574',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  craftButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // 合成弹窗
  craftModal: {
    width: SCREEN_WIDTH - 60,
    maxHeight: SCREEN_HEIGHT * 0.7,
    backgroundColor: '#FAF5EF',
    borderRadius: 20,
    padding: 20,
  },
  woodInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 165, 116, 0.2)',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
    gap: 8,
  },
  recipesList: {
    gap: 10,
  },
  recipeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    padding: 15,
    borderRadius: 12,
    gap: 12,
  },
  disabledCard: {
    opacity: 0.5,
  },
  recipeEmoji: {
    fontSize: 24,
  },
  recipeInfo: {
    flex: 1,
  },
  recipeName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#5D4E37',
  },
  recipeCost: {
    fontSize: 14,
    color: '#8B7355',
  },
  trianglePreview: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
