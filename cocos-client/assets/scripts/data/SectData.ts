/**
 * 《九霄问道》完整宗门系统配置表（零 cc 依赖，纯数据层）。
 * 涵盖：四大仙门、六阶职位与俸禄、三档庶务差事、四大镇宗秘法、六种藏宝阁珍宝。
 */

export type SectId = 'taixu' | 'qingyun' | 'tiangong' | 'xuanming';
export type SectSkillId = 'sword_art' | 'qi_art' | 'dan_art' | 'heart_art';
export type SectErrandId = 'patrol' | 'herb_collect' | 'demon_purge';
export type SectTreasureId = 'heart_mirror' | 'guard_array' | 'tianji' | 'dan2' | 'insight_dew' | 'sect_egg';

export interface SectDefinition {
  id: SectId;
  name: string;
  motto: string;
  specialty: string;
  powerBonus: number;
  expBonus: number;
  alchemyBonus: number;
  breakBonus: number;
  dailyHerb: number;
  dailyOre: number;
}

export interface SectRankDefinition {
  level: number;
  title: string;
  needContrib: number;
  needRealm: number;
  salaryStone: number;
  salaryContrib: number;
  passiveBonus: number;
}

export interface SectErrandDefinition {
  id: SectErrandId;
  name: string;
  desc: string;
  minRank: number;
  contrib: number;
  stoneBase: number;
  expRatio: number;
  matId: 'mat_bone' | 'mat_core' | 'mat_eye';
}

export interface SectSkillDefinition {
  id: SectSkillId;
  name: string;
  desc: string;
  maxLv: number;
  baseContrib: number;
  stepContrib: number;
}

export interface SectTreasureDefinition {
  id: SectTreasureId;
  name: string;
  desc: string;
  costContrib: number;
  minRank: number;
}

export const SECTS: readonly SectDefinition[] = [
  {
    id: 'taixu',
    name: '太虚剑宗',
    motto: '一剑破万法，御剑镇九霄',
    specialty: '全战力 +12% · 演武论剑额外剑意',
    powerBonus: 0.12,
    expBonus: 0.04,
    alchemyBonus: 0,
    breakBonus: 0,
    dailyHerb: 4,
    dailyOre: 12,
  },
  {
    id: 'qingyun',
    name: '青云丹鼎门',
    motto: '炉火照青云，一丹逆阴阳',
    specialty: '炼丹收益 +18% · 每日双倍灵草奉禄',
    powerBonus: 0.04,
    expBonus: 0.06,
    alchemyBonus: 0.18,
    breakBonus: 0.01,
    dailyHerb: 14,
    dailyOre: 4,
  },
  {
    id: 'tiangong',
    name: '天工百炼阁',
    motto: '千锤炼玄铁，器成动乾坤',
    specialty: '战力 +8% · 每日丰厚玄铁矿石奉禄',
    powerBonus: 0.08,
    expBonus: 0.04,
    alchemyBonus: 0.06,
    breakBonus: 0.01,
    dailyHerb: 4,
    dailyOre: 22,
  },
  {
    id: 'xuanming',
    name: '玄冥问道观',
    motto: '静坐观天地，道心自澄明',
    specialty: '修炼速度 +16% · 破境成功率 +3%',
    powerBonus: 0.04,
    expBonus: 0.16,
    alchemyBonus: 0,
    breakBonus: 0.03,
    dailyHerb: 8,
    dailyOre: 8,
  },
] as const;

export const SECT_BY_ID: Record<SectId, SectDefinition> = {
  taixu: SECTS[0],
  qingyun: SECTS[1],
  tiangong: SECTS[2],
  xuanming: SECTS[3],
};

export const SECT_RANKS: readonly SectRankDefinition[] = [
  { level: 0, title: '外门弟子', needContrib: 0, needRealm: 0, salaryStone: 180, salaryContrib: 40, passiveBonus: 0 },
  { level: 1, title: '内门弟子', needContrib: 120, needRealm: 3, salaryStone: 360, salaryContrib: 70, passiveBonus: 0.04 },
  { level: 2, title: '真传弟子', needContrib: 320, needRealm: 9, salaryStone: 720, salaryContrib: 110, passiveBonus: 0.08 },
  { level: 3, title: '执事长老', needContrib: 680, needRealm: 12, salaryStone: 1400, salaryContrib: 160, passiveBonus: 0.13 },
  { level: 4, title: '护法长老', needContrib: 1280, needRealm: 15, salaryStone: 2600, salaryContrib: 220, passiveBonus: 0.18 },
  { level: 5, title: '太上宗主', needContrib: 2400, needRealm: 18, salaryStone: 4800, salaryContrib: 320, passiveBonus: 0.25 },
] as const;

export const SECT_ERRANDS: readonly SectErrandDefinition[] = [
  {
    id: 'patrol',
    name: '山门巡脉',
    desc: '巡视护山灵阵，稳妥易行',
    minRank: 0,
    contrib: 45,
    stoneBase: 160,
    expRatio: 0.08,
    matId: 'mat_bone',
  },
  {
    id: 'herb_collect',
    name: '灵谷采药',
    desc: '深入后山灵谷采撷百年灵草',
    minRank: 1,
    contrib: 80,
    stoneBase: 320,
    expRatio: 0.14,
    matId: 'mat_core',
  },
  {
    id: 'demon_purge',
    name: '秘境伏魔',
    desc: '奉长老令清剿秘境妖患，奖赏丰厚',
    minRank: 2,
    contrib: 135,
    stoneBase: 620,
    expRatio: 0.22,
    matId: 'mat_eye',
  },
] as const;

export const SECT_SKILLS: readonly SectSkillDefinition[] = [
  { id: 'sword_art', name: '御剑真诀', desc: '每重永久提升全战力 +5%', maxLv: 5, baseContrib: 80, stepContrib: 70 },
  { id: 'qi_art', name: '聚灵心法', desc: '每重永久提升修炼速度 +6%', maxLv: 5, baseContrib: 80, stepContrib: 70 },
  { id: 'dan_art', name: '丹火真经', desc: '每重永久提升炼丹与灵田收益 +6%', maxLv: 5, baseContrib: 90, stepContrib: 75 },
  { id: 'heart_art', name: '天机护心术', desc: '每重永久提升破境成功率 +1.5%', maxLv: 5, baseContrib: 110, stepContrib: 90 },
] as const;

export const SECT_TREASURES: readonly SectTreasureDefinition[] = [
  { id: 'heart_mirror', name: '护心镜', desc: '破境败退返还半数修为', costContrib: 90, minRank: 0 },
  { id: 'guard_array', name: '护道阵', desc: '破境/渡劫额外 +12% 成功率', costContrib: 140, minRank: 0 },
  { id: 'tianji', name: '天机令', desc: '大境界渡劫必定渡过', costContrib: 260, minRank: 1 },
  { id: 'dan2', name: '中品破境丹', desc: '入储物袋，服食大幅助益破境', costContrib: 110, minRank: 0 },
  { id: 'insight_dew', name: '洗髓悟道露', desc: '立获 25% 境界修为与 +2 悟道值', costContrib: 150, minRank: 1 },
  { id: 'sect_egg', name: '镇宗灵兽卵', desc: '获一枚珍稀灵兽卵入栏孵化', costContrib: 220, minRank: 1 },
] as const;

export const SECT_DAILY_ERRAND_LIMIT = 3;
export const SECT_MAX_HALL_LV = 10;
