import React, { useState, useCallback, useEffect } from 'react';
import { 
  View, 
  StyleSheet, 
  Dimensions, 
  Animated, 
  Easing, 
  Image, 
  TouchableOpacity, 
  Text, 
  Modal,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// 网格配置
const GRID_SIZE = 40; // 网格大小
const GRID_COLS = Math.floor(SCREEN_WIDTH / GRID_SIZE);
const GRID_ROWS = Math.floor(SCREEN_HEIGHT * 0.35 / GRID_SIZE);

// 可放置物品类型
type PlaceableItem = 'fence' | 'flower' | 'tree';

// 已放置物品
interface PlacedItem {
  id: string;
  type: PlaceableItem;
  row: number;
  col: number;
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

// 花朵组件
const Flower: React.FC<{ x: number; delay: number }> = ({ x, delay }) => {
  const scaleAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      delay,
      friction: 3,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim, delay]);

  const colors = ['#FFB7C5', '#FF6B8A', '#FFD700', '#FF69B4', '#87CEEB'];
  const color = colors[Math.floor(Math.random() * colors.length)];

  return (
    <Animated.View
      style={[
        styles.flowerContainer,
        {
          left: x,
          bottom: SCREEN_HEIGHT * 0.15 + Math.random() * 20,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <View style={[styles.flower, { backgroundColor: color }]} />
      <View style={[styles.flower, { backgroundColor: color, transform: [{ rotate: '45deg' }] }]} />
      <View style={[styles.flower, { backgroundColor: color, transform: [{ rotate: '90deg' }] }]} />
      <View style={[styles.flower, { backgroundColor: color, transform: [{ rotate: '135deg' }] }]} />
      <View style={styles.flowerCenter} />
    </Animated.View>
  );
};

// 放置物品组件
const PlacedItemView: React.FC<{ item: PlacedItem }> = ({ item }) => {
  const x = item.col * GRID_SIZE;
  const y = SCREEN_HEIGHT * 0.65 + item.row * GRID_SIZE;

  const getEmoji = () => {
    switch (item.type) {
      case 'fence': return '🏗️';
      case 'flower': return '🌸';
      case 'tree': return '🌳';
      default: return '📦';
    }
  };

  return (
    <View style={[styles.placedItem, { left: x, top: y }]}>
      <Text style={styles.placedItemEmoji}>{getEmoji()}</Text>
    </View>
  );
};

export default function WorldScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  const swayAnim = React.useRef(new Animated.Value(0)).current;

  // 状态
  const [woodCount, setWoodCount] = useState(0);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [placedItems, setPlacedItems] = useState<PlacedItem[]>([]);
  const [showInventory, setShowInventory] = useState(false);
  const [showCraftModal, setShowCraftModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PlaceableItem | null>(null);
  const [showGrid, setShowGrid] = useState(false);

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

  // 草随风摆动动画
  React.useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(swayAnim, {
          toValue: 1,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(swayAnim, {
          toValue: -1,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [swayAnim]);

  // 生成草叶数据
  const grassBlades = React.useMemo(() => {
    const blades: Array<{ id: number; x: number; height: number; delay: number; color: string; depth: number }> = [];
    for (let i = 0; i < 80; i++) {
      blades.push({
        id: i,
        x: Math.random() * SCREEN_WIDTH,
        height: 40 + Math.random() * 80,
        delay: Math.random() * 2000,
        color: ['#228B22', '#32CD32', '#2E8B57', '#3CB371', '#66BB6A'][Math.floor(Math.random() * 5)],
        depth: 0.3 + Math.random() * 0.7,
      });
    }
    return blades;
  }, []);

  // 生成花朵数据
  const flowers = React.useMemo(() => {
    const flws: Array<{ id: number; x: number; delay: number }> = [];
    for (let i = 0; i < 20; i++) {
      flws.push({
        id: i,
        x: 20 + Math.random() * (SCREEN_WIDTH - 40),
        delay: i * 200,
      });
    }
    return flws;
  }, []);

  const rotation = swayAnim.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-8deg', '8deg'],
  });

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

  // 放置物品到网格
  const handlePlaceItem = async (row: number, col: number) => {
    if (!selectedItem) return;

    const item = inventory.find(i => i.type === selectedItem);
    if (!item || item.count <= 0) return;

    // 检查是否已有物品
    const existing = placedItems.find(p => p.row === row && p.col === col);
    if (existing) return;

    const newItem: PlacedItem = {
      id: Date.now().toString(),
      type: selectedItem,
      row,
      col,
    };

    const newPlaced = [...placedItems, newItem];
    const newInv = inventory.map(i => 
      i.type === selectedItem ? { ...i, count: i.count - 1 } : i
    ).filter(i => i.count > 0);

    setPlacedItems(newPlaced);
    setInventory(newInv);
    setSelectedItem(null);
    await saveData(woodCount, newInv, newPlaced);
  };

  // 点击草地
  const handleGroundPress = (locationY: number) => {
    if (!selectedItem) return;
    
    const groundTop = SCREEN_HEIGHT * 0.65;
    if (locationY < groundTop) return;

    const row = Math.floor((locationY - groundTop) / GRID_SIZE);
    // 使用点击的X坐标计算列
    // 这里简化处理，实际可以通过onPress事件获取
    const col = Math.floor(GRID_COLS / 2); // 默认中间

    handlePlaceItem(row, col);
  };

  return (
    <View style={styles.container}>
      {/* 天空渐变 */}
      <LinearGradient
        colors={['#87CEEB', '#98D8C8', '#90EE90']}
        style={StyleSheet.absoluteFill}
      />

      {/* 返回按钮 */}
      <TouchableOpacity 
        style={[styles.backButton, { top: insets.top + 10 }]}
        onPress={() => router.back()}
      >
        <Feather name="chevron-left" size={24} color="#5D4E37" />
      </TouchableOpacity>

      {/* 云朵 */}
      <View style={[styles.cloud, { top: insets.top + 30, left: 30 }]}>
        <View style={styles.cloudBall} />
        <View style={[styles.cloudBall, styles.cloudBall2]} />
        <View style={[styles.cloudBall, styles.cloudBall3]} />
      </View>
      <View style={[styles.cloud, { top: insets.top + 60, right: 50 }]}>
        <View style={[styles.cloudBall, { width: 30, height: 20 }]} />
        <View style={[styles.cloudBall, styles.cloudBall2, { width: 25, height: 18 }]} />
      </View>

      {/* 花朵 - 透视感 */}
      {flowers.map((flower) => (
        <Flower key={flower.id} x={flower.x} delay={flower.delay} />
      ))}

      {/* 已放置的物品 */}
      {placedItems.map((item) => (
        <PlacedItemView key={item.id} item={item} />
      ))}

      {/* 草地 */}
      <TouchableOpacity 
        style={[styles.ground, { paddingBottom: insets.bottom + 20 }]}
        activeOpacity={1}
        onPress={(e) => {
          if (selectedItem && e.nativeEvent.locationY) {
            handleGroundPress(e.nativeEvent.locationY);
          }
        }}
      >
        {/* 网格线（可选显示） */}
        {showGrid && (
          <View style={styles.gridOverlay}>
            {Array.from({ length: GRID_ROWS }).map((_, row) => (
              <View key={row} style={styles.gridRow}>
                {Array.from({ length: GRID_COLS }).map((_, col) => (
                  <TouchableOpacity
                    key={col}
                    style={styles.gridCell}
                    onPress={() => handlePlaceItem(row, col)}
                  />
                ))}
              </View>
            ))}
          </View>
        )}

        {/* 草叶 - 近大远小 */}
        {grassBlades.map((blade) => (
          <Animated.View
            key={blade.id}
            style={[
              styles.grassBlade,
              {
                left: blade.x,
                height: blade.height * blade.depth,
                backgroundColor: blade.color,
                transform: [
                  { scaleY: blade.depth },
                  { rotate: rotation },
                ],
                opacity: 0.4 + blade.depth * 0.6,
              },
            ]}
          />
        ))}

        {/* 小房子 */}
        <Image
          source={require('@/assets/xiaofangzi.png')}
          style={styles.houseImage}
          resizeMode="contain"
        />

        {/* 提示文字 */}
        <View style={styles.tipContainer}>
          <Feather name="sun" size={20} color="#8B4513" />
          <Animated.Text style={styles.tipText}>你的灵感正在这片草地上生长...</Animated.Text>
        </View>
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

        {/* 网格开关 */}
        <TouchableOpacity 
          style={styles.gridToggleButton}
          onPress={() => setShowGrid(!showGrid)}
        >
          <Feather 
            name={showGrid ? 'grid' : 'grid'} 
            size={20} 
            color={showGrid ? '#8FB996' : '#A89B8C'} 
          />
        </TouchableOpacity>
      </View>

      {/* 放置模式指示器 */}
      {selectedItem && (
        <View style={styles.placementIndicator}>
          <Text style={styles.placementText}>
            点击草地放置 {selectedItem === 'fence' ? '🏗️' : selectedItem === 'flower' ? '🌸' : '🌳'}
          </Text>
          <TouchableOpacity onPress={() => setSelectedItem(null)}>
            <Text style={styles.cancelPlacement}>取消</Text>
          </TouchableOpacity>
        </View>
      )}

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

            <ScrollView style={styles.modalContent}>
              {/* 木头 */}
              <View style={styles.inventoryItem}>
                <Text style={styles.itemEmoji}>🪵</Text>
                <Text style={styles.itemName}>木头</Text>
                <Text style={styles.itemCount}>{woodCount}</Text>
              </View>

              {/* 可放置物品 */}
              {inventory.map((item, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.inventoryItem}
                  onPress={() => handleSelectItem(item.type)}
                >
                  <Text style={styles.itemEmoji}>
                    {item.type === 'fence' ? '🏗️' : item.type === 'flower' ? '🌸' : '🌳'}
                  </Text>
                  <Text style={styles.itemName}>
                    {item.type === 'fence' ? '栅栏' : item.type === 'flower' ? '花朵' : '小树'}
                  </Text>
                  <Text style={styles.itemCount}>{item.count}</Text>
                </TouchableOpacity>
              ))}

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
            </ScrollView>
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
              <Text style={styles.modalTitle}>合成</Text>
              <TouchableOpacity onPress={() => setShowCraftModal(false)}>
                <Feather name="x" size={24} color="#5D4E37" />
              </TouchableOpacity>
            </View>

            <View style={styles.woodDisplay}>
              <Text style={styles.woodIcon}>🪵</Text>
              <Text style={styles.woodCountDisplay}>{woodCount}</Text>
            </View>

            <ScrollView style={styles.modalContent}>
              {RECIPES.map((recipe) => (
                <TouchableOpacity
                  key={recipe.id}
                  style={[
                    styles.recipeItem,
                    woodCount < recipe.cost && styles.recipeItemDisabled,
                  ]}
                  onPress={() => handleCraft(recipe)}
                  disabled={woodCount < recipe.cost}
                >
                  <Text style={styles.recipeEmoji}>{recipe.emoji}</Text>
                  <View style={styles.recipeInfo}>
                    <Text style={styles.recipeName}>{recipe.name}</Text>
                    <Text style={styles.recipeCost}>需要 {recipe.cost} 🪵</Text>
                  </View>
                  <Feather 
                    name="chevron-right" 
                    size={20} 
                    color={woodCount >= recipe.cost ? '#8FB996' : '#A89B8C'} 
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#87CEEB',
  },
  backButton: {
    position: 'absolute',
    left: 16,
    zIndex: 100,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  cloud: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  cloudBall: {
    width: 40,
    height: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
  },
  cloudBall2: {
    width: 35,
    height: 28,
    marginLeft: -10,
  },
  cloudBall3: {
    width: 30,
    height: 24,
    marginLeft: -8,
  },
  ground: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT * 0.35,
    backgroundColor: '#90EE90',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  gridOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gridRow: {
    flexDirection: 'row',
  },
  gridCell: {
    width: GRID_SIZE,
    height: GRID_SIZE,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  grassBlade: {
    position: 'absolute',
    bottom: 0,
    width: 4,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    transformOrigin: 'bottom center',
  },
  flowerContainer: {
    position: 'absolute',
    alignItems: 'center',
  },
  flower: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  flowerCenter: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFD700',
  },
  houseImage: {
    position: 'absolute',
    bottom: SCREEN_HEIGHT * 0.15,
    left: SCREEN_WIDTH / 2 - 60,
    width: 120,
    height: 120,
  },
  tipContainer: {
    position: 'absolute',
    bottom: 30,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tipText: {
    fontSize: 16,
    color: '#8B4513',
    fontWeight: '500',
  },
  placedItem: {
    position: 'absolute',
    width: GRID_SIZE,
    height: GRID_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placedItemEmoji: {
    fontSize: 28,
  },
  // 悬浮背包栏
  floatingInventory: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inventoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 24,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#8B7355',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  inventoryIconContainer: {
    marginRight: 8,
  },
  inventoryIcon: {
    fontSize: 24,
  },
  woodCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 165, 116, 0.2)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  woodIcon: {
    fontSize: 16,
    marginRight: 4,
  },
  woodCount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#5D4E37',
  },
  gridToggleButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8B7355',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  // 放置模式指示器
  placementIndicator: {
    position: 'absolute',
    bottom: 100,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#8B7355',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  placementText: {
    fontSize: 14,
    color: '#5D4E37',
    fontWeight: '500',
  },
  cancelPlacement: {
    fontSize: 14,
    color: '#D4877A',
    fontWeight: '600',
  },
  // 弹窗样式
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'flex-end',
  },
  inventoryModal: {
    backgroundColor: '#FAF5EF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '70%',
  },
  craftModal: {
    backgroundColor: '#FAF5EF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '60%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E8DFD4',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#5D4E37',
  },
  modalContent: {
    padding: 20,
  },
  inventoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  itemEmoji: {
    fontSize: 32,
    marginRight: 16,
  },
  itemName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#5D4E37',
  },
  itemCount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#D4A574',
  },
  craftButton: {
    backgroundColor: '#D4A574',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  craftButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  woodDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(212, 165, 116, 0.1)',
    margin: 20,
    borderRadius: 16,
  },
  woodCountDisplay: {
    fontSize: 24,
    fontWeight: '700',
    color: '#5D4E37',
    marginLeft: 8,
  },
  recipeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  recipeItemDisabled: {
    opacity: 0.5,
  },
  recipeEmoji: {
    fontSize: 32,
    marginRight: 16,
  },
  recipeInfo: {
    flex: 1,
  },
  recipeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#5D4E37',
    marginBottom: 4,
  },
  recipeCost: {
    fontSize: 14,
    color: '#A89B8C',
  },
});
