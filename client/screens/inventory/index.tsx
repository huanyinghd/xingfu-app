import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useXingfu';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { getInventory, getBuildings, getInventory as fetchInventoryData } from '@/utils/inventory';
import type { Inventory, Material as MaterialType, Building } from '@/utils/storage';

const MATERIALS = [
  { 
    id: 'stardust', 
    name: '灵感星尘', 
    emoji: '✨', 
    color: '#b07b4f', 
    rarity: '普通',
    source: '记录灵感',
    drop: '+5',
  },
  { 
    id: 'action_brick', 
    name: '行动石砖', 
    emoji: '🧱', 
    color: '#c9945f', 
    rarity: '普通',
    source: '完成待办',
    drop: '+8',
  },
  { 
    id: 'knowledge_crystal', 
    name: '知识水晶', 
    emoji: '💎', 
    color: '#7b9e6b', 
    rarity: '稀有',
    source: '深度笔记(>300字)',
    drop: '+12',
  },
  { 
    id: 'vine', 
    name: '缠绕藤蔓', 
    emoji: '🌿', 
    color: '#8fae7f', 
    rarity: '稀有',
    source: '回顾旧灵感',
    drop: '+3',
  },
  { 
    id: 'steel_frame', 
    name: '恒心钢架', 
    emoji: '⛓️', 
    color: '#c96f5b', 
    rarity: '史诗',
    source: '连续打卡7天',
    drop: '+1',
  },
  { 
    id: 'blueprint', 
    name: '蓝图碎片', 
    emoji: '📜', 
    color: '#e8a05c', 
    rarity: '传说',
    source: '周末复盘',
    drop: '+1',
  },
];

const RARITY_ORDER: Record<string, number> = { '传说': 4, '史诗': 3, '稀有': 2, '普通': 1 };
const RARITY_COLORS: Record<string, string> = {
  '普通': '#9a8674',
  '稀有': '#7b9e6b',
  '史诗': '#c96f5b',
  '传说': '#e8a05c',
};

export default function InventoryScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const router = useSafeRouter();

  const [inventory, setInventory] = useState<Record<string, number>>({});
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<typeof MATERIALS[0] | null>(null);

  const loadData = useCallback(async () => {
    const invData = await fetchInventoryData();
    // 将 Inventory.materials 转换为 Record<string, number>
    const materialMap: Record<string, number> = {};
    invData.materials.forEach((m: MaterialType) => {
      materialMap[m.id] = m.quantity;
    });
    setInventory(materialMap);
    setBuildings(invData.buildings);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalMaterials = Object.values(inventory).reduce((sum, val) => sum + val, 0);
  
  const isUnlocked = (materialId: string) => {
    return inventory[materialId] > 0 || buildings.length > 0;
  };

  const sortedMaterials = [...MATERIALS].sort((a, b) => {
    const aUnlocked = isUnlocked(a.id);
    const bUnlocked = isUnlocked(b.id);
    if (aUnlocked !== bUnlocked) return aUnlocked ? -1 : 1;
    return (RARITY_ORDER[b.rarity] || 0) - (RARITY_ORDER[a.rarity] || 0);
  });

  const renderMaterial = (material: typeof MATERIALS[0]) => {
    const count = inventory[material.id] || 0;
    const unlocked = isUnlocked(material.id);
    const isSelected = selectedMaterial?.id === material.id;

    return (
      <TouchableOpacity
        key={material.id}
        style={[
          styles.materialCard,
          { backgroundColor: colors.surface },
          !unlocked && styles.materialCardLocked,
          isSelected && { borderColor: material.color, borderWidth: 2 },
        ]}
        onPress={() => setSelectedMaterial(unlocked ? material : null)}
        activeOpacity={0.7}
      >
        <View style={[
          styles.materialHeader,
          { backgroundColor: unlocked ? material.color + '20' : colors.surfaceElevated }
        ]}>
          <Text style={styles.materialEmoji}>
            {unlocked ? material.emoji : '❓'}
          </Text>
          {unlocked && (
            <View style={[styles.rarityBadge, { backgroundColor: RARITY_COLORS[material.rarity] }]}>
              <Text style={styles.rarityText}>{material.rarity}</Text>
            </View>
          )}
        </View>
        
        <Text style={[
          styles.materialName, 
          { color: unlocked ? colors.foreground : colors.muted }
        ]}>
          {unlocked ? material.name : '???'}
        </Text>
        
        <View style={styles.materialFooter}>
          <Text style={[
            styles.materialCount,
            { color: unlocked ? material.color : colors.muted }
          ]}>
            {count}
          </Text>
          {unlocked && (
            <Text style={[styles.dropRate, { color: '#8fae7f' }]}>
              {material.drop}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* 背景 */}
      <LinearGradient
        colors={isDark 
          ? ['#2C2418', '#3D3224', '#2C2418'] 
          : ['#fbf6ee', '#f8f1e5', '#fbf6ee']}
        style={StyleSheet.absoluteFill}
      />

      {/* 头部 */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>星海之岛背包</Text>
        <View style={styles.totalBadge}>
          <Text style={[styles.totalText, { color: colors.foreground }]}>
            {totalMaterials}
          </Text>
        </View>
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 统计卡片 */}
        <View style={[styles.statsCard, { backgroundColor: colors.surface }]}>
          <View style={styles.statItem}>
            <Text style={styles.statEmoji}>✨</Text>
            <Text style={[styles.statValue, { color: '#b07b4f' }]}>
              {inventory.stardust || 0}
            </Text>
            <Text style={[styles.statLabel, { color: colors.muted }]}>星尘</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <Text style={styles.statEmoji}>🏗️</Text>
            <Text style={[styles.statValue, { color: '#8fae7f' }]}>
              {buildings.length}
            </Text>
            <Text style={[styles.statLabel, { color: colors.muted }]}>建筑</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <Text style={styles.statEmoji}>📦</Text>
            <Text style={[styles.statValue, { color: '#7b9e6b' }]}>
              {Object.keys(inventory).length}
            </Text>
            <Text style={[styles.statLabel, { color: colors.muted }]}>种类</Text>
          </View>
        </View>

        {/* 材料网格 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>
            材料
          </Text>
          <View style={styles.materialsGrid}>
            {sortedMaterials.map(renderMaterial)}
          </View>
        </View>

        {/* 详情弹窗 */}
        {selectedMaterial && (
          <View style={[styles.detailCard, { backgroundColor: colors.surface }]}>
            <View style={styles.detailHeader}>
              <View style={[styles.detailIcon, { backgroundColor: selectedMaterial.color + '20' }]}>
                <Text style={styles.detailEmoji}>{selectedMaterial.emoji}</Text>
              </View>
              <View style={styles.detailInfo}>
                <Text style={[styles.detailName, { color: colors.foreground }]}>
                  {selectedMaterial.name}
                </Text>
                <View style={[styles.detailRarityBadge, { backgroundColor: RARITY_COLORS[selectedMaterial.rarity] }]}>
                  <Text style={styles.detailRarityText}>{selectedMaterial.rarity}</Text>
                </View>
              </View>
              <TouchableOpacity 
                onPress={() => setSelectedMaterial(null)}
                style={styles.detailClose}
              >
                <Feather name="x" size={20} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.muted }]}>持有数量</Text>
              <Text style={[styles.detailValue, { color: selectedMaterial.color }]}>
                {inventory[selectedMaterial.id] || 0}
              </Text>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.muted }]}>获取来源</Text>
              <Text style={[styles.detailValue, { color: colors.foreground }]}>
                {selectedMaterial.source}
              </Text>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.muted }]}>每次掉落</Text>
              <Text style={[styles.detailValue, { color: '#8fae7f' }]}>
                {selectedMaterial.drop}
              </Text>
            </View>
          </View>
        )}

        {/* 建筑列表 */}
        {buildings.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.muted }]}>
              已建造
            </Text>
            <View style={[styles.buildingsCard, { backgroundColor: colors.surface }]}>
              <View style={styles.buildingsEmojis}>
                {buildings.map((b, i) => (
                  <Text key={i} style={styles.buildingEmoji}>{b.emoji}</Text>
                ))}
              </View>
              <Text style={[styles.buildingsNames, { color: colors.foreground }]}>
                {buildings.map(b => b.name).join(' · ')}
              </Text>
            </View>
          </View>
        )}

        {/* 提示 */}
        <View style={[styles.tipCard, { backgroundColor: colors.surface }]}>
          <Feather name="star" size={18} color="#c9945f" />
          <Text style={[styles.tipText, { color: colors.muted }]}>
            每一种材料都来自你的行动。坚持记录，收集更多材料建造你的星海之岛世界吧！
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  totalBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  totalText: {
    fontSize: 14,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 20,
    marginBottom: 24,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 40,
  },
  statEmoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 2,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  materialsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  materialCard: {
    width: '31%',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
  },
  materialCardLocked: {
    opacity: 0.5,
  },
  materialHeader: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  materialEmoji: {
    fontSize: 28,
  },
  rarityBadge: {
    position: 'absolute',
    bottom: -4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rarityText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#FFF',
  },
  materialName: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 6,
  },
  materialFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  materialCount: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  dropRate: {
    fontSize: 11,
    fontWeight: '500',
  },
  detailCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 24,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  detailIcon: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  detailEmoji: {
    fontSize: 32,
  },
  detailInfo: {
    flex: 1,
  },
  detailName: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  detailRarityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  detailRarityText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFF',
  },
  detailClose: {
    padding: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  detailLabel: {
    fontSize: 14,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  buildingsCard: {
    padding: 20,
    borderRadius: 20,
    alignItems: 'center',
  },
  buildingsEmojis: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  buildingEmoji: {
    fontSize: 40,
  },
  buildingsNames: {
    fontSize: 14,
    textAlign: 'center',
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderRadius: 16,
    gap: 12,
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
  },
});
