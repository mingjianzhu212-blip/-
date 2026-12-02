import {
  BREAK_TIERS,
  FATE_POOL,
  GONG_LIST,
  LIFE_MAX,
  PATH_STAGE_BONUS,
  PATHS,
  RANKS,
  ROOTS,
  WU_COST,
  WU_TREE,
} from '../data/CultivationConfig';
import { FateConfig, PathConfig, PlayerState, RootConfig, WuBranch } from '../data/GameTypes';
import { lifeStageOf, needOf } from './StateStore';

export interface BreakResult {
  attempted: boolean;
  success: boolean;
  chance: number;
  newRank: number;
  rankName: string;
  usedPill: boolean;
  message: string;
}

export interface TowerResult {
  victory: boolean;
  floor: number;
  rewardStone: number;
  rewardWis: number;
  message: string;
}

export function getPathConfig(state: PlayerState): PathConfig {
  return PATHS.find((p) => p.id === state.path) ?? PATHS[0];
}

export function getRootConfig(state: PlayerState): RootConfig {
  return ROOTS[state.rootIdx] ?? ROOTS[1];
}

export function getActiveFates(state: PlayerState): FateConfig[] {
  return state.fateIds
    .map((id) => FATE_POOL.find((f) => f.id === id))
    .filter((f): f is FateConfig => Boolean(f));
}

export function hasFate(state: PlayerState, id: string): boolean {
  return state.fateIds.includes(id);
}

export function calcAptitudes(state: PlayerState): [number, number, number] {
  const base = getPathConfig(state).apt;
  const fates = getActiveFates(state);
  return [0, 1, 2].map((idx) => {
    const sum = base[idx] + fates.reduce((acc, f) => acc + f.bonus[idx], 0);
    return Math.min(100, sum);
  }) as [number, number, number];
}

export function rollRootWeighted(rng: () => number = Math.random): number {
  const total = ROOTS.reduce((acc, r) => acc + r.weight, 0);
  let x = rng() * total;
  for (let i = 0; i < ROOTS.length; i++) {
    x -= ROOTS[i].weight;
    if (x <= 0) return i;
  }
  return 1;
}

export function rerollFates(
  currentIds: [string, string, string],
  locked: [boolean, boolean, boolean],
  rng: () => number = Math.random,
): [string, string, string] {
  const next: string[] = [...currentIds];
  const used = new Set<string>();
  for (let i = 0; i < 3; i++) {
    if (locked[i]) used.add(next[i]);
  }
  for (let i = 0; i < 3; i++) {
    if (locked[i]) continue;
    const pool = FATE_POOL.filter((f) => !used.has(f.id));
    const pick = pool[Math.floor(rng() * pool.length)] ?? FATE_POOL[i];
    next[i] = pick.id;
    used.add(pick.id);
  }
  return [next[0], next[1], next[2]];
}

export function getGongMultiplier(state: PlayerState): number {
  return (
    Math.pow(GONG_LIST[0].rate, state.gongLvs[0]) *
    Math.pow(GONG_LIST[1].rate, state.gongLvs[1]) *
    Math.pow(GONG_LIST[2].rate, state.gongLvs[2])
  );
}

export function getWuPercent(state: PlayerState, branch: WuBranch): number {
  const lv = state.wu[branch] ?? 0;
  return WU_TREE[branch].vals.slice(0, lv).reduce((a, b) => a + b, 0);
}

export function calcCombatPower(state: PlayerState): number {
  const stage = lifeStageOf(state.rank);
  const pathMult = PATH_STAGE_BONUS[state.path][Math.min(8, stage)] ?? 1;
  const fateMult = hasFate(state, 'f6') ? 1.12 : 1.0;
  const wuMult = 1 + getWuPercent(state, 'sword') / 100;
  const base = 40 + state.rank * 35 + state.weaponLv * 24 + (state.petOut ? 45 : 0) + state.dao * 30;
  return Math.floor(base * pathMult * fateMult * wuMult);
}

export function calcQiPerSecond(state: PlayerState): number {
  const rootMult = getRootConfig(state).mult;
  const fateMult = (hasFate(state, 'f3') ? 1.25 : 1.0) * (hasFate(state, 'f8') ? 1.18 : 1.0);
  const wuMult = 1 + getWuPercent(state, 'dan') / 100;
  const genMult = 1 + (state.gen - 1) * 0.15;
  return +(2.4 * rootMult * fateMult * getGongMultiplier(state) * wuMult * genMult).toFixed(2);
}

export function tickCultivation(state: PlayerState, dtSeconds: number): number {
  const gain = calcQiPerSecond(state) * Math.max(0, dtSeconds);
  state.exp = Math.min(state.need * 1.5, state.exp + gain);
  state.gourdQi = Math.min(state.gourdMax, state.gourdQi + dtSeconds * 0.6);
  state.lifeLeft = Math.max(0, state.lifeLeft - dtSeconds * 0.02);
  return gain;
}

export function meditateOnce(state: PlayerState): number {
  const baseGain = Math.max(22, Math.floor(state.need * 0.55));
  const gain = Math.floor(baseGain * getRootConfig(state).mult * (hasFate(state, 'f8') ? 1.18 : 1));
  state.exp += gain;
  state.firstSitDone = true;
  return gain;
}

export function calcBreakChance(state: PlayerState, usePill: boolean): number {
  const stage = Math.min(BREAK_TIERS.length - 1, lifeStageOf(state.rank));
  const tier = BREAK_TIERS[stage];
  let chance = tier.base + getRootConfig(state).breakBonus + state.failBonus;
  if (hasFate(state, 'f1')) chance += 0.08;
  if (usePill && state.dan > 0) chance += tier.pillBonus;
  return Math.max(0.05, Math.min(0.98, +chance.toFixed(4)));
}

export function attemptBreakthrough(
  state: PlayerState,
  usePill: boolean,
  rng: () => number = Math.random,
): BreakResult {
  if (state.rank >= RANKS.length - 1) {
    return { attempted: false, success: false, chance: 0, newRank: state.rank, rankName: RANKS[state.rank], usedPill: false, message: '已达飞升绝巅' };
  }
  if (state.exp < state.need) {
    return { attempted: false, success: false, chance: calcBreakChance(state, usePill), newRank: state.rank, rankName: RANKS[state.rank], usedPill: false, message: '丹田修为未满' };
  }
  const actuallyUsePill = usePill && state.dan > 0;
  const chance = calcBreakChance(state, actuallyUsePill);
  if (actuallyUsePill) state.dan -= 1;

  // 新手首次突破炼气一层保底成功，保证 FTUE 顺畅
  const guaranteedFirst = state.rank === 0;
  const ok = guaranteedFirst || rng() <= chance;

  if (ok) {
    state.exp = Math.max(0, state.exp - state.need);
    state.rank += 1;
    state.need = needOf(state.rank);
    state.failBonus = 0;
    const newStage = lifeStageOf(state.rank);
    const newLife = LIFE_MAX[newStage] ?? state.lifeMax;
    if (newLife > state.lifeMax) {
      state.lifeLeft += newLife - state.lifeMax;
      state.lifeMax = newLife;
    }
    return {
      attempted: true,
      success: true,
      chance: guaranteedFirst ? 1 : chance,
      newRank: state.rank,
      rankName: RANKS[state.rank],
      usedPill: actuallyUsePill,
      message: `破境成功！踏入【${RANKS[state.rank]}】`,
    };
  } else {
    const stage = Math.min(BREAK_TIERS.length - 1, lifeStageOf(state.rank));
    const loseRatio = hasFate(state, 'f9') ? BREAK_TIERS[stage].lose * 0.5 : BREAK_TIERS[stage].lose;
    state.exp = Math.floor(state.exp * (1 - loseRatio));
    state.failBonus = +(Math.min(0.45, state.failBonus + 0.08)).toFixed(2);
    return {
      attempted: true,
      success: false,
      chance,
      newRank: state.rank,
      rankName: RANKS[state.rank],
      usedPill: actuallyUsePill,
      message: `破境受阻，灵气散逸，下次破境成功率 +8%（当前垫刀 +${Math.round(state.failBonus * 100)}%）`,
    };
  }
}

export function harvestOrPlantPlot(state: PlayerState, slotIdx: number): { action: 'plant' | 'harvest'; gainedHerb: number } {
  if (slotIdx < 0 || slotIdx > 2) return { action: 'plant', gainedHerb: 0 };
  if (state.plots[slotIdx] === 0) {
    state.plots[slotIdx] = 2; // 简化预览节奏：种下即催熟可摘
    return { action: 'plant', gainedHerb: 0 };
  }
  state.plots[slotIdx] = 0;
  state.herb += 2;
  state.farmN += 1;
  return { action: 'harvest', gainedHerb: 2 };
}

export function refineBreakPill(state: PlayerState): { ok: boolean; message: string } {
  if (state.herb < 2) return { ok: false, message: '青灵草不足（需 2 株）' };
  state.herb -= 2;
  state.dan += 1;
  state.alchemyN += 1;
  return { ok: true, message: '丹成！获得破境丹 ×1' };
}

export function consumePillForExp(state: PlayerState): { ok: boolean; gainedExp: number } {
  if (state.dan <= 0) return { ok: false, gainedExp: 0 };
  state.dan -= 1;
  const gainedExp = Math.max(35, Math.floor(state.need * 0.45));
  state.exp += gainedExp;
  return { ok: true, gainedExp };
}

export function upgradeWuNode(state: PlayerState, branch: WuBranch): { ok: boolean; message: string } {
  const curLv = state.wu[branch] ?? 0;
  if (curLv >= WU_COST.length) return { ok: false, message: '已修至圆满' };
  const cost = WU_COST[curLv];
  if (state.wisdom < cost) return { ok: false, message: `悟性不足（需 ${cost}）` };
  state.wisdom -= cost;
  state.wu[branch] = curLv + 1;
  return { ok: true, message: `【${WU_TREE[branch].name}】升至 ${curLv + 1} 重` };
}

export function challengeTowerFloor(state: PlayerState): TowerResult {
  const targetFloor = state.towerMax + 1;
  const enemyPower = 55 + targetFloor * 42;
  const myPower = calcCombatPower(state);
  const victory = myPower >= enemyPower * 0.85 || targetFloor === 1;
  if (victory) {
    state.towerMax = targetFloor;
    const rewardStone = 30 + targetFloor * 15;
    const rewardWis = 20 + targetFloor * 10;
    state.stone += rewardStone;
    state.wisdom += rewardWis;
    return {
      victory: true,
      floor: targetFloor,
      rewardStone,
      rewardWis,
      message: `镇妖塔第 ${targetFloor} 层告捷！灵石 +${rewardStone}，悟性 +${rewardWis}`,
    };
  }
  return {
    victory: false,
    floor: targetFloor,
    rewardStone: 0,
    rewardWis: 0,
    message: `战力不足（当前 ${myPower} / 推荐 ${enemyPower}），先回洞府打坐破境`,
  };
}

export function reincarnate(state: PlayerState): { newGen: number; gainedDao: number } {
  const gainedDao = Math.max(1, Math.floor((state.rank + 1) / 3) + (hasFate(state, 'f2') ? 1 : 0));
  state.gen += 1;
  state.dao += gainedDao;
  state.rank = 0;
  state.exp = 0;
  state.need = needOf(0);
  state.failBonus = 0;
  state.lifeMax = LIFE_MAX[0];
  state.lifeLeft = LIFE_MAX[0];
  state.curTab = 'cave';
  return { newGen: state.gen, gainedDao };
}
