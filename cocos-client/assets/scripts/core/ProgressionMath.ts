import {
  ACTIVE_BUDGET, AFFIX, ART_FX, BAL, BREAK_TIERS, DONGTIAN, IMPRINT, LIFE_MAX, MIRROR, POW_K, ROOTS, SHOP_CFG,
  WU_MAX, WU_TREE, breakTierOf, lifeStageOf, needOf,
} from '../data/ProgressionData';
import { RV4_SOUL_ROWS } from '../data/EquipmentData';
import { GameStateData } from '../core/GameState';

export const BUILDING_MAX = 10;
/** 「前世残影」(f2) 轮回永久传承：每次轮回 +3% 灵气吸收/悟性效率，上限 +30%（P1 定稿值）。 */
export const PAST_LIFE_ECHO_PER_GEN = 0.03;
export const PAST_LIFE_ECHO_CAP = 0.30;

/** 先天气运只认 ID，重复槽位不叠乘；未给出的倍率不得自行补值。 */
export function hasFate(state: GameStateData, id: string): boolean {
  return (state.fateIds ?? []).includes(id);
}
export const fateExpMult = (s: GameStateData) => hasFate(s, 'f3') ? 1.25 : 1;
export const fatePowMult = (s: GameStateData) => hasFate(s, 'f6') ? 1.12 : 1;
export const fateSitMult = (s: GameStateData) => hasFate(s, 'f8') ? 1.18 : 1;
export const fateBreakBonus = (s: GameStateData) => hasFate(s, 'f1') ? 0.08 : 0;
export const fateAlchemyBonus = (s: GameStateData) => hasFate(s, 'f7') ? 0.15 : 0;
export const fateWisdomMult = (s: GameStateData) => hasFate(s, 'f5') ? 1.20 : 1;
export function fatePastLifeMult(s: GameStateData): number {
  if (!hasFate(s, 'f2')) return 1;
  const gens = Math.max(0, Math.floor(Number(s.legacy?.gens) || 0));
  return round2(1 + Math.min(PAST_LIFE_ECHO_CAP, gens * PAST_LIFE_ECHO_PER_GEN));
}

export const round2 = (n: number): number => Math.round(n * 100) / 100;

export function rootOf(state: GameStateData) {
  return ROOTS[state.rootIdx] ?? ROOTS[1];
}

export function gongLvOf(state: GameStateData, id: string): number {
  const key = id as 'gong1' | 'gong2' | 'gong3';
  return Math.max(0, Math.min(10, state[key] | 0));
}

export function gongMult(state: GameStateData): number {
  return [
    { rate: 1.03 }, { rate: 1.04 }, { rate: 1.05 },
  ].reduce((a, g, i) => a * Math.pow(g.rate, gongLvOf(state, `gong${i + 1}`)), 1);
}

export function oldArtSeg(state: GameStateData, fam: 'lq' | 'bg' | 'brk' | 'cai'): number {
  return fam === 'lq' ? state.weapon : state.art[fam];
}

export function rv4SoulMax(state: GameStateData, fam: 'lq' | 'bg' | 'brk' | 'cai'): number {
  return RV4_SOUL_ROWS.reduce((max, soul) =>
    soul.fam === fam && Number(state.rv4Souls?.[soul.id]) > 0 ? Math.max(max, soul.seg) : max, 0);
}

export function artSeg(state: GameStateData, fam: 'lq' | 'bg' | 'brk' | 'cai'): number {
  return Math.max(oldArtSeg(state, fam), rv4SoulMax(state, fam));
}

export function artFx(fam: 'bg' | 'brk' | 'cai', seg: number): number {
  return ART_FX[fam][seg] ?? 0;
}

export function weaponMult(state: GameStateData): number {
  return BAL.weaponMult[artSeg(state, 'lq')] ?? 1;
}

export function artPowPct(state: GameStateData): number {
  const seg = artSeg(state, 'bg');
  return artFx('bg', seg) + (seg ? 0.015 * state.weaponLv : 0);
}

export function artBrkPct(state: GameStateData): number {
  const seg = artSeg(state, 'brk');
  return artFx('brk', seg) + (seg ? 0.0015 * state.weaponLv : 0);
}

export function artStonePct(state: GameStateData): number {
  const seg = artSeg(state, 'cai');
  return artFx('cai', seg) + (seg ? 0.006 * state.weaponLv : 0);
}

export function enhanceExpMult(state: GameStateData): number {
  return 1 + state.weaponLv * BAL.enhanceExpRate;
}

export function enhancePowMult(state: GameStateData): number {
  return 1 + state.weaponLv * BAL.enhancePowRate;
}

export function affixSum(state: GameStateData, id: string): number {
  const a = AFFIX.find(x => x.id === id);
  return (state.affix ?? []).reduce((sum, x) => x.id === id && a ? sum + a.vals[x.val] : sum, 0);
}

export const affixExpMult = (s: GameStateData) => 1 + affixSum(s, 'exp') / 100;
export const affixPowMult = (s: GameStateData) => 1 + affixSum(s, 'pow') / 100;
export const affixBreak = (s: GameStateData) => affixSum(s, 'brk') / 100;
export const affixStoneMult = (s: GameStateData) => 1 + affixSum(s, 'stone') / 100;
export const affixHuntMult = (s: GameStateData) => 1 + affixSum(s, 'hunt') / 100;
export const affixCritRate = (s: GameStateData) => BAL.baseCritRate + affixSum(s, 'crit') / 100;

export function wuPct(state: GameStateData, key: 'sword' | 'dan' | 'array'): number {
  const tree = WU_TREE[key];
  let n = 0;
  for (let i = 0; i < Math.min(state.wu[key], WU_MAX); i++) n += tree.pct[i];
  return n;
}
export const wuPowMult = (s: GameStateData) => 1 + wuPct(s, 'sword') / 100;
export const wuExpMult = (s: GameStateData) => 1 + wuPct(s, 'dan') / 100;
export const wuStoneMult = (s: GameStateData) => 1 + wuPct(s, 'array') / 100;

export function dtLv(state: GameStateData, id: keyof GameStateData['dt']): number {
  return Math.max(0, Math.min(3, state.dt[id] | 0));
}

export function dtMainId(state: GameStateData): string {
  if (state.dtMain && dtLv(state, state.dtMain as keyof GameStateData['dt']) > 0) return state.dtMain;
  return DONGTIAN.find(c => dtLv(state, c.id as keyof GameStateData['dt']) > 0)?.id ?? '';
}

export function dtBonus(state: GameStateData, id: keyof GameStateData['dt']): Record<string, number> {
  const c = DONGTIAN.find(x => x.id === id);
  const out: Record<string, number> = {};
  if (!c) return out;
  const lv = dtLv(state, id);
  Object.keys(c.eff).forEach(k => { out[k] = round2((c.eff as unknown as Record<string, readonly number[]>)[k][lv]); });
  return out;
}

export function dtEff(state: GameStateData, id: keyof GameStateData['dt']): Record<string, number> {
  const raw = dtBonus(state, id);
  const m = dtLv(state, id) > 0 && id === dtMainId(state) ? 1.5 : 1;
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, round2(v * m)]));
}

export function dtTotals(state: GameStateData): Record<string, number> {
  const out: Record<string, number> = { craft: 0, refund: 0, pow: 0, enh: 0, ore: 0, off: 0, bag: 0, exp: 0, stone: 0 };
  DONGTIAN.forEach(c => {
    const e = dtEff(state, c.id as keyof GameStateData['dt']);
    Object.keys(e).forEach(k => { out[k] += e[k]; });
  });
  Object.keys(out).forEach(k => { out[k] = round2(out[k]); });
  return out;
}

export const dtExpPct = (s: GameStateData) => dtTotals(s).exp;
export const dtStonePct = (s: GameStateData) => dtTotals(s).stone;
export const dtPowPct = (s: GameStateData) => dtTotals(s).pow;
export const dtCraftPct = (s: GameStateData) => dtTotals(s).craft;
export const dtRefundPct = (s: GameStateData) => dtTotals(s).refund;
export const dtEnhPct = (s: GameStateData) => dtTotals(s).enh;
export const dtOreDisc = (s: GameStateData) => dtTotals(s).ore;
export const dtOffSec = (s: GameStateData) => dtTotals(s).off * 3600;
export const dtBagN = (s: GameStateData) => dtTotals(s).bag;
export const bagCapacity = (s: GameStateData) => s.bagSize + dtBagN(s);

export function lifeStage(state: GameStateData): number { return lifeStageOf(state.rank); }
export function lifeMax(state: GameStateData): number { return LIFE_MAX[lifeStage(state)]; }
export const lifeAge = (s: GameStateData) => Math.floor(s.life.age);
export const lifeOn = (s: GameStateData) => !!s.life.on;
export function lifeLeft(state: GameStateData): number {
  const max = lifeMax(state);
  return Number.isFinite(max) ? Math.max(0, max - lifeAge(state)) : Infinity;
}
export function lifeRoomSec(state: GameStateData): number {
  const max = lifeMax(state);
  return Number.isFinite(max) ? Math.max(0, (max - state.life.age) * BAL.lifeYearSec) : Infinity;
}

export function legacyMult(state: GameStateData): number { return 1 + state.legacy.gens * BAL.legacyExp; }
export function daoExpMult(state: GameStateData): number {
  return 1 + Math.min(5, state.dao) * BAL.daoExp + Math.max(0, state.dao - 5) * 0.10;
}
export function daoStoneMult(state: GameStateData): number {
  return 1 + Math.min(5, state.dao) * BAL.daoStone + Math.max(0, state.dao - 5) * 0.10;
}
export function imprintExpMult(state: GameStateData): number {
  return 1 + Math.min(IMPRINT.expCap, state.legacy.gens * IMPRINT.expPerGen);
}
export function legacyChainMult(state: GameStateData): number {
  return Math.min(6.0, daoExpMult(state) * legacyMult(state) * imprintExpMult(state));
}
export function breakImprintK(state: GameStateData): number {
  return Math.min(IMPRINT.breakCap, state.legacy.gens * IMPRINT.breakPerGen + Math.max(0, state.dao) * BAL.daoBreak);
}
export const mirrorExpMult = (s: GameStateData) => 1 + Math.min(s.mirror.wins, MIRROR.winCap) * MIRROR.winK;
export const mirrorPower = (s: GameStateData) => Math.max(10 * POW_K, Math.round(Number(s.mirror.pow) || 0));
export const mirrorReady = (s: GameStateData) => s.legacy.gens > 0 && !s.mirror.done && mirrorPower(s) > 1000;
export const pillBonus = (s: GameStateData, now = Date.now()) => now < s.pillUntil ? s.pillBonus : 0;
export const encBuff = (s: GameStateData, now = Date.now()) => now < s.encBuff.until ? s.encBuff.mult : 0;
export const danExpBuff = (s: GameStateData, now = Date.now()) => now < s.danExp.until ? s.danExp.mult : 0;
export const danPowPct = (s: GameStateData, now = Date.now()) => now < s.danPow.until ? s.danPow.pct : 0;
export const danGainPct = (s: GameStateData, now = Date.now()) => now < s.danGain.until ? s.danGain.pct : 0;

export function expRate(state: GameStateData, now = Date.now()): number {
  return BAL.v0 * rootOf(state).mult * Math.pow(BAL.rankH, state.rank) * gongMult(state) * weaponMult(state) *
    enhanceExpMult(state) * affixExpMult(state) * legacyChainMult(state) * mirrorExpMult(state) *
    (1 + encBuff(state, now)) * (1 + danExpBuff(state, now)) * wuExpMult(state) * fateExpMult(state) *
    fatePastLifeMult(state) * (1 + dtExpPct(state) / 100);
}

export function latePassiveMult(state: GameStateData): number {
  const r = state.rank | 0;
  return r < 18 ? 1 : BAL.latePassive[Math.min(BAL.latePassive.length - 1, r - 18)];
}
export const passiveRate = (s: GameStateData, now = Date.now()) => expRate(s, now) * latePassiveMult(s);

export function stoneRate(state: GameStateData): number {
  return BAL.stone0 * Math.pow(BAL.stoneRankH, state.rank) * Math.pow(BAL.caveR, Math.min(state.cave, BAL.caveMax)) *
    affixStoneMult(state) * daoStoneMult(state) * wuStoneMult(state) * (1 + artStonePct(state)) * (1 + dtStonePct(state) / 100);
}

export function fieldPerSec(state: GameStateData): number {
  return Math.min(state.field, BAL.fieldMax) * BAL.fieldPer / 60;
}

export function minePerSec(state: GameStateData, now = Date.now()): number {
  return Math.min(state.mine, BAL.mineMax) * BAL.minePer / 60 * (1 + danGainPct(state, now));
}

export interface CombatExtras { petPower?: number; equipPower?: number }

/** 旧版玩家战力：floor 只作用于基础乘区，灵兽与装备在 floor 之后相加。 */
export function combatPower(state: GameStateData, extras: CombatExtras = {}): number {
  const base = Math.floor(10 * POW_K * Math.pow(1.5, state.rank) * gongMult(state) * weaponMult(state) *
    enhancePowMult(state) * affixPowMult(state) * wuPowMult(state) * (1 + danPowPct(state)) *
    (1 + artPowPct(state)) * fatePowMult(state) * (1 + dtPowPct(state) / 100));
  return base + Math.max(0, extras.petPower ?? 0) + Math.max(0, extras.equipPower ?? 0);
}

export function combatPowerBase(state: GameStateData): number { return combatPower(state); }

const DAY_RESET_HOUR = 8;
const dayNo = (key: string): number => {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(key ?? ''));
  return match ? Number(match[1]) * 10000 + Number(match[2]) * 100 + Number(match[3]) : 0;
};
const dayKeyAt = (now: number): string => {
  const date = new Date(now - DAY_RESET_HOUR * 3600 * 1000);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** 旧版本地 08:00 日界：只认严格向后的日期，不回拨系统日期。 */
export function ensureDay(state: GameStateData, now = Date.now()): void {
  if (!state.day || typeof state.day !== 'object' || Array.isArray(state.day)) {
    state.day = { key: '', expGain: 0, sweepExp: 0, dec: { res: 0, risk: 0, grow: 0, social: 0 } };
  }
  if (!state.day.dec || typeof state.day.dec !== 'object' || Array.isArray(state.day.dec)) {
    state.day.dec = { res: 0, risk: 0, grow: 0, social: 0 };
  } else {
    (['res', 'risk', 'grow', 'social'] as const).forEach(key => {
      if (state.day.dec[key] !== 1) state.day.dec[key] = 0;
    });
  }
  const today = dayKeyAt(now);
  if (dayNo(state.day.key) < dayNo(today)) {
    state.day = { key: today, expGain: 0, sweepExp: 0, dec: { res: 0, risk: 0, grow: 0, social: 0 } };
    state.acts = { sit: 0, herb: 0, train: 0, enlight: 0, ponder: 0 };
    state.townBountyDone = [false, false];
    state.townTeaDrank = false;
    state.townFortuneDone = false;
    state.townMailClaimed = false;
  } else if (!state.day.key) {
    state.day.key = today;
  }
}

export function activeBudget(state: GameStateData): number {
  return Math.max(1, ACTIVE_BUDGET[BREAK_TIERS.indexOf(breakTierOf(state.rank))] ?? ACTIVE_BUDGET[0]);
}

/** 旧 addActiveExp：名义值先按当前日预算档位折算，再累计名义值；不截断到当前层。 */
export function addActiveExp(state: GameStateData, amount: number, now = Date.now()): number {
  const value = Math.max(0, Number(amount) || 0);
  if (!value) return 0;
  ensureDay(state, now);
  const budget = activeBudget(state);
  const used = Math.max(0, Number(state.day.expGain) || 0);
  const efficiency = used < budget ? 1 : used < budget * 1.5 ? 0.5 : 0.25;
  state.day.expGain = used + value;
  const got = value * efficiency;
  state.exp += got;
  return got;
}
export function addPassiveExp(state: GameStateData, amount: number): number {
  const got = Math.max(0, amount);
  state.exp += got;
  return got;
}

export function gongCost(state: GameStateData, id: 'gong1' | 'gong2' | 'gong3'): number {
  const cfg = [
    { k: 0.15, r: 1.30 }, { k: 0.18, r: 1.32 }, { k: 0.22, r: 1.35 },
  ][Number(id.slice(-1)) - 1];
  return Math.floor(needOf(state.rank) * cfg.k * Math.pow(cfg.r, state[id]));
}

export function wuCostOf(state: GameStateData, key: 'sword' | 'dan' | 'array'): number {
  const lv = state.wu[key];
  if (lv >= WU_MAX) return 0;
  const table = [200, 1000, 2500, 3500, 5000];
  return Math.max(1, Math.floor(table[lv] * SHOP_CFG.rankMul(state.rank)));
}

export function wisdomGainAt(state: GameStateData, base: number): number {
  return Math.max(1, Math.floor(base * SHOP_CFG.rankMul(state.rank) * fateWisdomMult(state) * fatePastLifeMult(state)));
}
