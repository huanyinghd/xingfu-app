import { storage, STORAGE_KEYS, Inventory, Material, Building, BuildingDefinition, BUILDINGS, MATERIALS } from './storage';
import { RARITY_COLORS, RARITY_LABELS } from './theme';

// 默认库存
const DEFAULT_INVENTORY: Inventory = {
  materials: MATERIALS.map(m => ({
    ...m,
    quantity: 0,
  })),
  buildings: BUILDINGS.map((b: BuildingDefinition) => ({
    id: b.id,
    name: b.name,
    emoji: b.emoji,
    description: b.description,
    materials: b.materials,
    completed: false,
  })),
  totalMaterials: 0,
};

// 获取背包数据
export const getInventory = async (): Promise<Inventory> => {
  const data = await storage.get<Inventory>(STORAGE_KEYS.INVENTORY);
  return data || DEFAULT_INVENTORY;
};

// 保存背包数据
const saveInventory = async (inventory: Inventory): Promise<void> => {
  await storage.set(STORAGE_KEYS.INVENTORY, inventory);
};

// 增加材料
export const addMaterial = async (materialId: string, quantity: number): Promise<{
  success: boolean;
  newQuantity: number;
}> => {
  const inventory = await getInventory();
  const materialIndex = inventory.materials.findIndex(m => m.id === materialId);
  
  if (materialIndex === -1) {
    return { success: false, newQuantity: 0 };
  }

  inventory.materials[materialIndex].quantity += quantity;
  inventory.totalMaterials += quantity;

  await saveInventory(inventory);

  return {
    success: true,
    newQuantity: inventory.materials[materialIndex].quantity,
  };
};

// 消耗材料
export const consumeMaterial = async (materialId: string, quantity: number): Promise<{
  success: boolean;
  remainingQuantity: number;
}> => {
  const inventory = await getInventory();
  const materialIndex = inventory.materials.findIndex(m => m.id === materialId);
  
  if (materialIndex === -1) {
    return { success: false, remainingQuantity: 0 };
  }

  if (inventory.materials[materialIndex].quantity < quantity) {
    return {
      success: false,
      remainingQuantity: inventory.materials[materialIndex].quantity,
    };
  }

  inventory.materials[materialIndex].quantity -= quantity;
  inventory.totalMaterials -= quantity;

  await saveInventory(inventory);

  return {
    success: true,
    remainingQuantity: inventory.materials[materialIndex].quantity,
  };
};

// 检查是否拥有足够的材料
export const hasEnoughMaterials = async (
  requirements: { materialId: string; quantity: number }[]
): Promise<boolean> => {
  const inventory = await getInventory();

  for (const req of requirements) {
    const material = inventory.materials.find(m => m.id === req.materialId);
    if (!material || material.quantity < req.quantity) {
      return false;
    }
  }

  return true;
};

// 获取建筑状态
export const getBuildingStatus = async (buildingId: string): Promise<{
  unlocked: boolean;
  completed: boolean;
  canBuild: boolean;
  missingMaterials: { materialId: string; need: number; have: number }[];
}> => {
  const inventory = await getInventory();
  const building = inventory.buildings.find(b => b.id === buildingId);

  if (!building) {
    return {
      unlocked: false,
      completed: false,
      canBuild: false,
      missingMaterials: [],
    };
  }

  const buildingDef = BUILDINGS.find(b => b.id === buildingId);
  if (!buildingDef) {
    return {
      unlocked: false,
      completed: false,
      canBuild: false,
      missingMaterials: [],
    };
  }

  const missingMaterials: { materialId: string; need: number; have: number }[] = [];

  for (const req of buildingDef.materials) {
    const material = inventory.materials.find(m => m.id === req.materialId);
    if (!material || material.quantity < req.quantity) {
      missingMaterials.push({
        materialId: req.materialId,
        need: req.quantity,
        have: material?.quantity || 0,
      });
    }
  }

  return {
    unlocked: buildingDef.unlocked,
    completed: building.completed,
    canBuild: missingMaterials.length === 0,
    missingMaterials,
  };
};

// 建造建筑
export const buildBuilding = async (buildingId: string): Promise<{
  success: boolean;
  message: string;
}> => {
  const status = await getBuildingStatus(buildingId);

  if (!status.unlocked) {
    return { success: false, message: '该建筑尚未解锁' };
  }

  if (status.completed) {
    return { success: false, message: '该建筑已经建造完成' };
  }

  if (!status.canBuild) {
    return { success: false, message: '材料不足，无法建造' };
  }

  const inventory = await getInventory();
  const building = inventory.buildings.find(b => b.id === buildingId);
  const buildingDef = BUILDINGS.find(b => b.id === buildingId);

  if (!building || !buildingDef) {
    return { success: false, message: '建筑不存在' };
  }

  // 消耗材料
  for (const req of buildingDef.materials) {
    await consumeMaterial(req.materialId, req.quantity);
  }

  // 标记建筑完成
  building.completed = true;
  building.builtAt = new Date().toISOString();

  await saveInventory(inventory);

  return { success: true, message: `恭喜！${buildingDef.name}建造完成！` };
};

// 获取已解锁的材料
export const getUnlockedMaterials = async (): Promise<Material[]> => {
  const inventory = await getInventory();
  return inventory.materials.filter(m => m.quantity > 0);
};

// 获取材料详情
export const getMaterialDetail = async (materialId: string): Promise<Material | null> => {
  const inventory = await getInventory();
  return inventory.materials.find(m => m.id === materialId) || null;
};

// 获取已完成的建筑
export const getCompletedBuildings = async (): Promise<Building[]> => {
  const inventory = await getInventory();
  return inventory.buildings.filter(b => b.completed);
};

// 获取统计信息
export const getInventoryStats = async (): Promise<{
  totalMaterials: number;
  totalBuildings: number;
  completedBuildings: number;
  materialTypes: number;
  unlockedMaterialTypes: number;
}> => {
  const inventory = await getInventory();

  return {
    totalMaterials: inventory.totalMaterials,
    totalBuildings: inventory.buildings.length,
    completedBuildings: inventory.buildings.filter(b => b.completed).length,
    materialTypes: inventory.materials.length,
    unlockedMaterialTypes: inventory.materials.filter(m => m.quantity > 0).length,
  };
};

// 获取背包数据（简单版，返回Record）
export const getInventorySimple = async (): Promise<Record<string, number>> => {
  const inventory = await getInventory();
  const result: Record<string, number> = {};
  for (const mat of inventory.materials) {
    result[mat.id] = mat.quantity;
  }
  return result;
};

// 获取建筑列表
export const getBuildings = async (): Promise<Building[]> => {
  const inventory = await getInventory();
  return inventory.buildings.filter(b => b.completed);
};

// 建造建筑
export const build = async (buildingId: string, name: string, emoji: string): Promise<void> => {
  const inventory = await getInventory();
  const building = inventory.buildings.find(b => b.id === buildingId);
  if (building) {
    building.completed = true;
    building.builtAt = new Date().toISOString();
    await saveInventory(inventory);
  }
};

// 导出类型供外部使用
export type { Inventory, Material, Building, BuildingDefinition, MaterialRequirement } from './storage';
export { MATERIALS, BUILDINGS } from './storage';

// 重置背包数据
export const resetInventory = async (): Promise<void> => {
  await storage.set(STORAGE_KEYS.INVENTORY, DEFAULT_INVENTORY);
};

// 根据行为触发掉落
export const triggerDrop = async (
  action: 'create_idea' | 'complete_todo' | 'deep_note' | 'review_idea' | 'streak_7_days' | 'weekend_review',
  extraData?: { wordCount?: number }
): Promise<{
  dropped: boolean;
  materialId?: string;
  quantity?: number;
  emoji?: string;
  name?: string;
}> => {
  const DROP_RULES: Record<string, { materialId: string; quantity: number; condition?: (data: any) => boolean }> = {
    'create_idea': { materialId: 'inspiration_dust', quantity: 5 },
    'complete_todo': { materialId: 'action_brick', quantity: 8 },
    'deep_note': {
      materialId: 'knowledge_crystal',
      quantity: 12,
      condition: (data) => (data.wordCount || 0) >= 300,
    },
    'review_idea': { materialId: 'vine_tendril', quantity: 3 },
    'streak_7_days': { materialId: 'steel_frame', quantity: 1 },
    'weekend_review': { materialId: 'blueprint_shard', quantity: 1 },
  };

  const rule = DROP_RULES[action];
  if (!rule) {
    return { dropped: false };
  }

  // 检查条件
  if (rule.condition && !rule.condition(extraData)) {
    return { dropped: false };
  }

  // 执行掉落
  const result = await addMaterial(rule.materialId, rule.quantity);
  
  if (result.success) {
    const material = MATERIALS.find(m => m.id === rule.materialId);
    return {
      dropped: true,
      materialId: rule.materialId,
      quantity: rule.quantity,
      emoji: material?.emoji,
      name: material?.name,
    };
  }

  return { dropped: false };
};
