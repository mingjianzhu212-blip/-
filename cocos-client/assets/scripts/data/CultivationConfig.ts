import { BreakTierConfig, FateConfig, GongConfig, PathConfig, PathId, RootConfig, WuBranch } from './GameTypes';

export const RANDOM_DAO_NAMES: readonly string[] = [
  '青玄子', '无涯客', '寒山雪', '听雪', '问心', '太乙', '长风', '归墟', '孤鸿', '云间散人',
];

export const PATHS: readonly PathConfig[] = [
  { id: 'sword', mark: '剑', name: '剑修', colorHex: '#236E7B', motto: '一剑破万法', brief: '剑修 · 前中段凌厉 · 破军斩', skill: '破军斩', skillDesc: '剑意爆发 ×1.5', apt: [84, 74, 78] },
  { id: 'body',  mark: '岳', name: '体修', colorHex: '#8C5E1F', motto: '肉身镇山河', brief: '体修 · 稳健护持 · 护持',   skill: '护持镇岳', skillDesc: '重击并护体',   apt: [66, 76, 94] },
  { id: 'dan',   mark: '炉', name: '丹修', colorHex: '#A62D26', motto: '九转炼长生', brief: '丹修 · 中后段称雄 · 催丹', skill: '丹火焚邪', skillDesc: '灼伤并回气',   apt: [90, 82, 64] },
  { id: 'array', mark: '卦', name: '阵修', colorHex: '#5B4298', motto: '布阵夺天机', brief: '阵修 · 首尾皆盛 · 点阵',   skill: '星轨点阵', skillDesc: '破甲镇压',     apt: [92, 80, 68] },
];

export const FATE_POOL: readonly FateConfig[] = [
  { id: 'f1', name: '无名之碑', desc: '破境 +8%',  quality: 'q-red',    bonus: [6, 8, 4] },
  { id: 'f2', name: '前世残影', desc: '轮回留痕',  quality: 'q-red',    bonus: [8, 6, 2] },
  { id: 'f3', name: '天品灵根', desc: '修炼 +25%', quality: 'q-gold',   bonus: [5, 7, 6] },
  { id: 'f4', name: '福缘深厚', desc: '奇遇率升',  quality: 'q-gold',   bonus: [2, 12, 2] },
  { id: 'f5', name: '道心通明', desc: '悟道 +20%', quality: 'q-purple', bonus: [10, 4, 2] },
  { id: 'f6', name: '青莲剑骨', desc: '战力 +12%', quality: 'q-purple', bonus: [4, 3, 9] },
  { id: 'f7', name: '药王传人', desc: '炼丹 +15%', quality: 'q-blue',   bonus: [6, 4, 2] },
  { id: 'f8', name: '吐纳如鲸', desc: '打坐 +18%', quality: 'q-blue',   bonus: [3, 3, 6] },
  { id: 'f9', name: '铁骨铮铮', desc: '反噬减半',  quality: 'q-blue',   bonus: [1, 2, 8] },
];

export const RANKS: readonly string[] = [
  '炼气一层', '炼气二层', '炼气三层', '炼气四层', '炼气五层', '炼气六层', '炼气七层', '炼气八层', '炼气九层',
  '筑基初期', '筑基中期', '筑基后期', '金丹初期', '金丹中期', '金丹后期',
  '元婴初期', '元婴中期', '元婴后期', '化神初期', '化神中期', '化神后期',
  '炼虚境', '合体境', '大乘境', '渡劫期', '飞升',
];

export const STAGE_NAMES: readonly string[] = ['炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '飞升'];
export const LIFE_MAX: readonly number[] = [120, 300, 600, 1200, 2400, 4000, 6000, 9000, 13000, 99999];

export const ROOTS: readonly RootConfig[] = [
  { name: '废灵根', mult: 0.70, weight: 18, breakBonus: 0.00, quality: 'q-gray' },
  { name: '杂灵根', mult: 1.00, weight: 40, breakBonus: 0.02, quality: '' },
  { name: '双灵根', mult: 1.20, weight: 26, breakBonus: 0.05, quality: '' },
  { name: '单灵根', mult: 1.45, weight: 13, breakBonus: 0.08, quality: 'q-gold' },
  { name: '天灵根', mult: 1.90, weight: 3,  breakBonus: 0.12, quality: 'q-red' },
];

export const BREAK_TIERS: readonly BreakTierConfig[] = [
  { base: 0.90, lose: 0.25, pillName: '下品破境丹', pillBonus: 0.10 },
  { base: 0.75, lose: 0.30, pillName: '中品破境丹', pillBonus: 0.15 },
  { base: 0.62, lose: 0.35, pillName: '中品破境丹', pillBonus: 0.15 },
  { base: 0.45, lose: 0.40, pillName: '上品破境丹', pillBonus: 0.22 },
  { base: 0.32, lose: 0.45, pillName: '上品破境丹', pillBonus: 0.22 },
  { base: 0.22, lose: 0.50, pillName: '极品破境丹', pillBonus: 0.30 },
  { base: 0.16, lose: 0.50, pillName: '极品破境丹', pillBonus: 0.30 },
  { base: 0.10, lose: 0.55, pillName: '绝品破境丹', pillBonus: 0.35 },
  { base: 0.07, lose: 0.60, pillName: '绝品破境丹', pillBonus: 0.35 },
];

export const WU_TREE: Record<WuBranch, { name: string; desc: string; vals: readonly number[] }> = {
  sword: { name: '锋芒', desc: '战力加成', vals: [8, 8, 10, 12, 14] },
  dan:   { name: '归一', desc: '修炼速度', vals: [4, 4, 6, 6, 8] },
  array: { name: '地脉', desc: '灵石产出', vals: [6, 6, 8, 10, 12] },
};

export const WU_COST: readonly number[] = [200, 1000, 2500, 3500, 5000];

export const PATH_STAGE_BONUS: Record<PathId, readonly number[]> = {
  sword: [1.08, 1.06, 1.04, 1.02, 1.00, 1.00, 1.02, 1.04, 1.06],
  body:  [1.02, 1.04, 1.06, 1.08, 1.06, 1.04, 1.02, 1.00, 1.02],
  dan:   [1.00, 1.02, 1.02, 1.04, 1.06, 1.08, 1.06, 1.04, 1.02],
  array: [1.04, 1.04, 1.02, 1.00, 1.04, 1.04, 1.08, 1.06, 1.02],
};

export const GONG_LIST: readonly GongConfig[] = [
  { idx: 0, name: '引气诀',   unlockRank: 0,  rate: 1.03, baseCost: 40,  stepCost: 30 },
  { idx: 1, name: '凝神诀',   unlockRank: 9,  rate: 1.04, baseCost: 260, stepCost: 180 },
  { idx: 2, name: '金丹大道', unlockRank: 12, rate: 1.05, baseCost: 900, stepCost: 520 },
];
