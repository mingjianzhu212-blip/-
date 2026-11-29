import { TOP_RANK } from './GameConfigs';

export const POW_K = 100;

export const BAL = {
  need0: 40, needG: 1.85,
  v0: 1.6, rankH: 1.18,
  latePassive: [1.15, 1.30, 1.50, 1.70, 2.00, 2.40, 2.90],
  stone0: 0.5, stoneRankH: 1.48,
  caveR: 1.06, caveMax: 20,
  danR: 2.0,
  fieldPer: 2, fieldMax: 30,
  plotCap: 9, plotYieldLv: 0.02,
  minePer: 1, mineMax: 30,
  caveK: 0.18, caveCostR: 1.30,
  fieldK: 0.20, fieldCostR: 1.15,
  mineK: 0.20, mineCostR: 1.15,
  treasureK: 0.5,
  daoExp: 0.45, daoStone: 0.2,
  lifeYearSec: 4320, lifeLow: 0.15,
  legacyExp: 0.10, legacyRelic: 1,
  breakBase: 0.85, breakMin: 0.05, breakMax: 0.98,
  breakLossCapDays: 1.092, daoBreak: 0.02,
  pillBreak: 0.15, pillDur: 600,
  actLimit: { sit: 30, herb: 30, train: 12, enlight: 6, ponder: 4 },
  ponderPct: 0.03, ponderCostK: 0.08,
  gateUnlock: 9, gateMaxLv: 5,
  gateCapBase: 2, gateCapPer: 2,
  gateBuildK: 1.0, gateLvK: 0.6, gateLvR: 1.5,
  gateRecruitK: 0.3, gateRecruitR: 0.12, gateYieldPer: 0.10,
  gateSecludeK: 0.02, gateHerbBase: 6, gateHerbApt: 4, gateHerb100Rank: 10,
  gateOreBase: 10, gateOreApt: 5, gateWisBase: 8, gateWisApt: 4, gateAptK: 0.12,
  gateGradSvc: 6, gateGradK: 0.20, gateFengPer: 0.02, gateFengCap: 10,
  weaponMult: [1.0, 1.05, 1.10, 1.20, 1.35, 1.44, 1.53, 1.63, 1.73, 1.85],
  petHatchK: 0.5, petSlotCost: [1.5, 5],
  petFeedHerb: 5, petFeedStoneK: 0.1, petExpPerFeed: 15, petExpBase: 20,
  petMaxLv: 30, petPowerRate: 0.2, petMaxSlots: 3, petEggMax: 20,
  towerBase: 20 * POW_K, towerG: 1.35, towerSweepRatio: 0.6,
  marketSlots: 6, marketRefreshK: 0.6, marketSellMax: 20, marketSellDown: 0.5,
  enhanceMax: 20, enhanceExpRate: 0.03, enhancePowRate: 0.05,
  enhanceOreBase: 10, enhanceOreStep: 5, enhanceStoneK: 0.3, enhanceStoneR: 1.25,
  enhanceFailPer: 0.03, enhanceMinChance: 0.55, enhanceBlessMax: 5, enhanceMatFrom: 5,
  baseCritRate: 0.08,
  secretFloors: 10, secretSweepRatio: 0.6,
  arenaDaily: 5, arenaFoes: 6, arenaWinStoneK: 0.8, arenaLoseStoneK: 0.2,
  arenaWinRep: 10, arenaLoseRep: 3, arenaProxyStoneK: 0.6,
  unionDays: 7, unionWinMerit: 60, unionLoseMerit: 20,
} as const;

export const EGG_RATE = { 1: 0.10, 2: 0.06, 3: 0.03, 4: 0.015, 5: 0.008 } as const;
export const ACTIVE_BUDGET = [35933, 159854, 877239, 5274646, 33247560, 61507947, 113789656, 210510807, 389444943] as const;
export const IMPRINT = { expPerGen: 0.02, expCap: 0.20, breakPerGen: 0.01, breakCap: 0.08 } as const;
export const MIRROR = { winK: 0.02, winCap: 5 } as const;
export const WISDOM = {
  perFail: 5, failStep: 0.05, failCap: 0.30, full: 100,
  wisdomPerFail: 5, wisdomSign: 100, wisdomSit: 50, wisdomQuest: 50,
} as const;

export const STAGE_NAMES = ['炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '飞升'] as const;
export const LIFE_MAX = [120, 300, 600, 1200, 2400, 4000, 6000, 9000, 13000, Infinity] as const;

export function lifeStageOf(rank: number): number {
  const r = Math.max(0, Math.min(TOP_RANK, Math.floor(rank)));
  if (r <= 8) return 0;
  if (r <= 20) return 1 + Math.floor((r - 9) / 3);
  return r - 16;
}

export const ROOTS = [
  { name: '废灵根', mult: 0.7, w: 18, bonus: 0 },
  { name: '杂灵根', mult: 1.0, w: 40, bonus: 0.02 },
  { name: '双灵根', mult: 1.2, w: 26, bonus: 0.05 },
  { name: '单灵根', mult: 1.45, w: 13, bonus: 0.08 },
  { name: '天灵根', mult: 1.9, w: 3, bonus: 0.12 },
] as const;

export const GONGS = [
  { id: 'gong1', name: '引气诀', unlock: 0, rate: 1.03, max: 10, costK: 0.15, costR: 1.30, desc: '炼气期基础功法' },
  { id: 'gong2', name: '凝神诀', unlock: 9, rate: 1.04, max: 10, costK: 0.18, costR: 1.32, desc: '筑基期进阶功法' },
  { id: 'gong3', name: '金丹大道', unlock: 12, rate: 1.05, max: 10, costK: 0.22, costR: 1.35, desc: '金丹期高级功法' },
] as const;

export interface BreakTier {
  name: string; from: number; to: number; base: number; lose: number;
  pill: string; pillBonus: number;
}
export const BREAK_TIERS: readonly BreakTier[] = [
  { name: '炼气期', from: 0, to: 8, base: 0.90, lose: 0.25, pill: 'dan1', pillBonus: 0.10 },
  { name: '筑基期', from: 9, to: 11, base: 0.75, lose: 0.30, pill: 'dan2', pillBonus: 0.15 },
  { name: '金丹期', from: 12, to: 14, base: 0.62, lose: 0.35, pill: 'dan2', pillBonus: 0.15 },
  { name: '元婴期', from: 15, to: 17, base: 0.45, lose: 0.40, pill: 'dan3', pillBonus: 0.22 },
  { name: '化神期', from: 18, to: 20, base: 0.32, lose: 0.45, pill: 'dan3', pillBonus: 0.22 },
  { name: '炼虚境', from: 21, to: 21, base: 0.22, lose: 0.50, pill: 'dan4', pillBonus: 0.30 },
  { name: '合体境', from: 22, to: 22, base: 0.16, lose: 0.50, pill: 'dan4', pillBonus: 0.30 },
  { name: '大乘境', from: 23, to: 23, base: 0.10, lose: 0.55, pill: 'dan5', pillBonus: 0.35 },
  { name: '渡劫期', from: 24, to: 24, base: 0.07, lose: 0.60, pill: 'dan5', pillBonus: 0.35 },
];

export const BREAK_GATES = [8, 11, 14, 17, 20, 21, 22, 23, 24] as const;
export const BREAK_CD = [96, 336, 672, 156, 156, 288, 552, 1008, 0] as const;

export interface BreakPill { id: string; name: string; tier: number; seg: number; bonus: number }
export const BREAK_PILLS: readonly BreakPill[] = [
  { id: 'dan1', name: '下品破境丹', tier: 1, seg: 1, bonus: 0.10 },
  { id: 'dan2', name: '中品破境丹', tier: 2, seg: 2, bonus: 0.15 },
  { id: 'dan_jindan', name: '九转金丹', tier: 2, seg: 3, bonus: 0.18 },
  { id: 'dan3', name: '上品破境丹', tier: 3, seg: 4, bonus: 0.22 },
  { id: 'dan_huashen', name: '紫霄还神丹', tier: 3, seg: 5, bonus: 0.26 },
  { id: 'dan4', name: '极品破境丹', tier: 4, seg: 6, bonus: 0.30 },
  { id: 'dan_heti', name: '归真丹', tier: 4, seg: 7, bonus: 0.32 },
  { id: 'dan5', name: '大乘破境丹', tier: 5, seg: 8, bonus: 0.35 },
  { id: 'dan_dujie', name: '九霄雷髓丹', tier: 5, seg: 9, bonus: 0.40 },
];

export const BREAK_GUARDS = {
  heart_mirror: { name: '护心镜', type: 'shield', desc: '突破失败时返还 50% 已扣除修为（被动触发，失败才消耗）' },
  guard_array: { name: '护道阵法', type: 'guard', desc: '突破时使用，本次基础成功率固定 +15%' },
  tianji: { name: '天机令', type: 'guarantee', desc: '下一次突破必定 100% 成功' },
} as const;

export const SHOP_CFG = {
  rankMul: (rank: number) => Math.pow(1.15, Math.max(0, Math.floor(rank))),
  guardArrayBonus: 0.15,
  assetRatio: { heart_mirror: 0.35, guard_array: 0.40, tianji: 0.45 },
  assetAnchor: { heart_mirror: 1.2, guard_array: 2.0, tianji: 3.0 },
} as const;

export const WU_TREE = {
  sword: { name: '锋芒', desc: '战力', unit: '%', pct: [8, 8, 10, 12, 14], name3: ['见锋', '藏锋', '无锋', '忘剑', '无我'] },
  dan: { name: '归一', desc: '修炼速度', unit: '%', pct: [4, 4, 6, 6, 8], name3: ['入定', '忘言', '归一', '坐忘', '无息'] },
  array: { name: '地脉', desc: '灵石产出', unit: '%', pct: [6, 6, 8, 10, 12], name3: ['引脉', '蓄势', '伏流', '归墟', '山河'] },
} as const;
export const WU_MAX = 5;
export const WU_COST = [200, 1000, 2500, 3500, 5000] as const;
export const WU_RESPEC_KEEP = 0.8;

export const ART_FX = {
  bg: [0, 0.04, 0.07, 0.11, 0.16, 0.22, 0.29, 0.37, 0.46, 0.56],
  brk: [0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.085, 0.10],
  cai: [0, 0.06, 0.10, 0.15, 0.22, 0.30, 0.39, 0.49, 0.61, 0.75],
} as const;

export const AFFIX = [
  { id: 'exp', name: '修炼速度', vals: [2, 4, 6, 9, 13] },
  { id: 'pow', name: '战力', vals: [3, 6, 10, 15, 22] },
  { id: 'brk', name: '突破率', vals: [1, 2, 3, 5, 7] },
  { id: 'stone', name: '灵石产出', vals: [3, 6, 10, 15, 22] },
  { id: 'hunt', name: '猎妖速度', vals: [5, 10, 15, 22, 30] },
  { id: 'crit', name: '暴击率', vals: [2, 4, 6, 9, 13] },
] as const;

export const DONGTIAN = [
  { id: 'qing', name: '青华洞天', unlock: [15, 17, 19], eff: { craft: [0, 1, 2, 4], refund: [0, 0, 0, 10] } },
  { id: 'zhu', name: '朱明洞天', unlock: [16, 18, 20], eff: { pow: [0, 4, 9, 15] } },
  { id: 'su', name: '素灵洞天', unlock: [17, 19, 21], eff: { enh: [0, 2, 5, 10], ore: [0, 0, 0, 20] } },
  { id: 'xuan', name: '玄冥洞天', unlock: [18, 20, 22], eff: { off: [0, 1, 2.5, 4.5], bag: [0, 6, 12, 20] } },
  { id: 'huang', name: '黄庭洞天', unlock: [19, 21, 23], eff: { exp: [0, 2, 5, 9], stone: [0, 3, 7, 12] } },
] as const;

export const PET_RATE = [0.03, 0.035, 0.04, 0.045, 0.05] as const;
export const PET_LEVEL_STEP = 0.03;
export const PET_TOTAL_CAP = 0.40;
export const PET_FEED_STONE = [20, 50, 120, 300, 700, 1600, 3500, 8000, 18000] as const;

export function needOf(rank: number): number {
  return Math.floor(BAL.need0 * Math.pow(BAL.needG, Math.max(0, Math.floor(rank))));
}

export function wisdomGain(base: number, rank: number): number {
  return Math.max(1, Math.floor(base * SHOP_CFG.rankMul(rank)));
}

export function breakTierOf(rank: number): BreakTier {
  return BREAK_TIERS.find(t => rank >= t.from && rank <= t.to) ?? BREAK_TIERS[BREAK_TIERS.length - 1];
}

export function gateCdMs(rankBefore: number): number {
  const i = BREAK_GATES.indexOf(rankBefore as typeof BREAK_GATES[number]);
  return i >= 0 ? BREAK_CD[i] * 3600 * 1000 : 0;
}

export function breakPillMeta(id: string): BreakPill | { id: string; name: string; tier: number; seg: number; bonus: number } {
  return BREAK_PILLS.find(p => p.id === id) ?? { id: '', name: '', tier: 0, seg: 0, bonus: 0 };
}
