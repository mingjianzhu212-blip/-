import {
  HERO_RANK_NPCS,
  RANK_EQUIPMENT_POWER,
  RANK_PET_BASE,
  RANK_SOUL_SEGMENTS,
  STORY,
  STORY_BY_ID,
  STORY_CHAPTERS,
  STORY_ITEM_NAMES,
  StoryNode,
  StoryRankContext,
  StoryReward,
} from '../data/StoryData';
import type { GameStateData } from './GameState';
import {
  AFFIX,
  ART_FX,
  BAL,
  DONGTIAN,
  GONGS,
  PET_LEVEL_STEP,
  PET_RATE,
  PET_TOTAL_CAP,
  POW_K,
  WU_MAX,
  WU_TREE,
  needOf,
  wisdomGain,
} from '../data/ProgressionData';

export type StoryNodeStatus = 'done' | 'open' | 'lock';

export interface StoryNodeView {
  node: StoryNode;
  chapter: string;
  status: StoryNodeStatus;
  progress: number;
  progressText: string;
  canClaim: boolean;
  claimedAt?: number;
}

export interface StoryView {
  doneCount: number;
  current: StoryNodeView | null;
  history: StoryNodeView[];
  entries: StoryNodeView[];
}

export interface StoryRewardGrant {
  k: string;
  n: number;
  name: string;
}

export type StoryClaimStatus =
  | 'claimed'
  | 'already-claimed'
  | 'locked'
  | 'unmet'
  | 'not-found'
  | 'invalid-time';

export interface StoryClaimResult {
  ok: boolean;
  status: StoryClaimStatus;
  node: StoryNode | null;
  claimedAt?: number;
  rewards: StoryRewardGrant[];
}

export interface HeroRankEntry {
  name: string;
  pow: number;
  me?: true;
}

type ArtFamily = 'lq' | 'bg' | 'brk' | 'cai';
type EquipmentSlot = 'weapon' | 'armor' | 'accessory';

const EQUIPMENT_SLOTS: readonly EquipmentSlot[] = ['weapon', 'armor', 'accessory'];
const AFFIX_BY_ID: ReadonlyMap<string, (typeof AFFIX)[number]> = new Map(AFFIX.map(entry => [entry.id, entry]));
const PET_BY_ID = RANK_PET_BASE;
const DT_MAX = 3;
const ENHANCE_MAX = BAL.enhanceMax;

const hasOwn = (value: object, key: string): boolean => Object.prototype.hasOwnProperty.call(value, key);
const isClaimed = (state: GameStateData, id: string): boolean => {
  const ledger = state.story && state.story.claimed;
  return !!ledger && typeof ledger === 'object' && !Array.isArray(ledger) && hasOwn(ledger, id);
};
const claimedAt = (state: GameStateData, id: string): number | undefined => {
  if (!isClaimed(state, id)) return undefined;
  const value = state.story.claimed[id];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
};
const progressText = (node: StoryNode, progress: number): string => node.need <= 1
  ? (progress >= 1 ? '已成' : '未至')
  : Math.min(progress, node.need) + ' / ' + node.need;
const round2 = (value: number): number => Math.round(value * 100) / 100;

function gongMult(state: GameStateData): number {
  return GONGS.reduce((mult, gong) => mult * Math.pow(gong.rate, Math.min(state[gong.id], gong.max)), 1);
}

function soulMax(state: GameStateData, family: ArtFamily): number {
  return RANK_SOUL_SEGMENTS.reduce((max, [id, fam, seg]) =>
    fam === family && Number(state.rv4Souls[id]) > 0 ? Math.max(max, seg) : max, 0);
}

function artSeg(state: GameStateData, family: ArtFamily): number {
  const oldSeg = family === 'lq' ? state.weapon : state.art[family];
  return Math.max(oldSeg || 0, soulMax(state, family));
}

function wuPct(state: GameStateData, key: keyof typeof WU_TREE): number {
  const tree = WU_TREE[key];
  const level = state.wu[key] | 0;
  let percent = 0;
  for (let i = 0; i < Math.min(level, WU_MAX); i++) percent += tree.pct[i];
  return percent;
}

function dtLv(state: GameStateData, id: string): number {
  return Math.max(0, Math.min(DT_MAX, state.dt[id as keyof typeof state.dt] | 0));
}

function dtMainId(state: GameStateData): string {
  if (state.dtMain && dtLv(state, state.dtMain) > 0) return state.dtMain;
  return DONGTIAN.find(cave => dtLv(state, cave.id) > 0)?.id || '';
}

function dtBonus(state: GameStateData, id: string): Record<string, number> {
  const cave = DONGTIAN.find(item => item.id === id);
  if (!cave) return {};
  const level = dtLv(state, id);
  const out: Record<string, number> = {};
  Object.entries(cave.eff).forEach(([key, values]) => {
    out[key] = round2(values[level]);
  });
  return out;
}

function dtEff(state: GameStateData, id: string): Record<string, number> {
  const mult = dtLv(state, id) > 0 && id === dtMainId(state) ? 1.5 : 1;
  const out: Record<string, number> = {};
  Object.entries(dtBonus(state, id)).forEach(([key, value]) => {
    out[key] = round2(value * mult);
  });
  return out;
}

function dtPowPct(state: GameStateData): number {
  const totals = { craft: 0, refund: 0, pow: 0, enh: 0, ore: 0, off: 0, bag: 0, exp: 0, stone: 0 };
  DONGTIAN.forEach(cave => {
    const effects = dtEff(state, cave.id);
    Object.keys(effects).forEach(key => { totals[key as keyof typeof totals] += effects[key]; });
  });
  Object.keys(totals).forEach(key => { totals[key as keyof typeof totals] = round2(totals[key as keyof typeof totals]); });
  return totals.pow;
}

function affixPowMult(state: GameStateData): number {
  const sum = state.affix.reduce((total, entry) => {
    const meta = AFFIX_BY_ID.get(entry.id);
    if (entry.id !== 'pow' || !meta) return total;
    // 旧 Web 的 q 与 GameStateData 的 val 都表示品质下标，再查旧 AFFIX.vals。
    const legacy = entry as typeof entry & { q?: number };
    const quality = Number.isInteger(legacy.q) ? legacy.q as number : entry.val;
    const value = meta.vals[quality] || 0;
    return total + value;
  }, 0);
  return 1 + sum / 100;
}

function petPowerOf(pet: GameStateData['pets'][number]): number {
  const base = PET_BY_ID[pet.bid];
  if (!base) return 0;
  const [tier, power] = base;
  const level = pet.lv || 1;
  const rate = PET_RATE[(tier | 0) - 1] || PET_RATE[0];
  return Math.floor(power * POW_K * rate * (1 + PET_LEVEL_STEP * level));
}

function petPowerSum(state: GameStateData): number {
  const sum = state.pets.reduce((total, pet) => total + petPowerOf(pet), 0);
  const cap = Math.floor(PET_TOTAL_CAP * 10 * POW_K * Math.pow(1.5, state.rank));
  return Math.min(sum, cap);
}

function equipPowerSum(state: GameStateData): number {
  return EQUIPMENT_SLOTS.reduce((sum, slot) => sum + (RANK_EQUIPMENT_POWER[state.equipment[slot] || ''] || 0), 0);
}

/** 旧 game.js combatPower() 的完整纯 TS 实现；now 仅影响限时淬体丹。 */
export function storyCombatPower(state: GameStateData, now = Date.now()): number {
  const effectiveBgSeg = artSeg(state, 'bg');
  const enhanceLevel = Math.max(0, Math.min(ENHANCE_MAX, state.weaponLv | 0));
  const weaponMult = BAL.weaponMult[artSeg(state, 'lq')] || 1;
  const enhancePowMult = 1 + state.weaponLv * BAL.enhancePowRate;
  const artPowPct = ART_FX.bg[effectiveBgSeg] + (effectiveBgSeg ? 0.015 * enhanceLevel : 0);
  const danPowPct = now < state.danPow.until ? state.danPow.pct : 0;
  const base = Math.floor(
    10 * POW_K * Math.pow(1.5, state.rank)
    * gongMult(state)
    * weaponMult
    * enhancePowMult
    * affixPowMult(state)
    * (1 + wuPct(state, 'sword') / 100)
    * (1 + danPowPct)
    * (1 + artPowPct)
    * (1 + dtPowPct(state) / 100),
  );
  return base + petPowerSum(state) + equipPowerSum(state);
}

/** 旧 rankList()：30 位 NPC 战力随境界与功法浮动，玩家使用完整 combatPower()。 */
export function storyRankList(state: GameStateData, now = Date.now()): HeroRankEntry[] {
  const base = 10 * POW_K * Math.pow(1.5, state.rank) * gongMult(state);
  const list: HeroRankEntry[] = HERO_RANK_NPCS.map(([name, coefficient]) => ({
    name,
    pow: Math.floor(base * coefficient),
  }));
  list.push({ name: state.name || '散修', pow: storyCombatPower(state, now), me: true });
  list.sort((a, b) => b.pow - a.pow);
  return list;
}

function applyRewards(state: GameStateData, rewards: readonly StoryReward[]): StoryRewardGrant[] {
  const rank = state.rank || 0;
  const got: StoryRewardGrant[] = [];
  rewards.forEach(reward => {
    if (reward[0] === 'wis') {
      const value = wisdomGain(reward[1], rank);
      state.wisdom = Math.floor(state.wisdom || 0) + value;
      got.push({ k: 'wis', n: value, name: '悟道值' });
    } else if (reward[0] === 'stoneK') {
      const value = Math.round(needOf(rank) * reward[1]);
      state.stone = Math.floor(state.stone || 0) + value;
      got.push({ k: 'stone', n: value, name: '灵石' });
    } else if (reward[0] === 'item') {
      const itemId = reward[1];
      const value = reward[2] | 0;
      state[itemId] = (state[itemId] | 0) + value;
      got.push({ k: 'item:' + itemId, n: value, name: '【' + (STORY_ITEM_NAMES[itemId] || itemId) + '】' });
    } else if (reward[0] === 'dao') {
      const value = reward[1] | 0;
      state.dao = (state.dao | 0) + value;
      got.push({ k: 'dao', n: value, name: '道韵' });
    } else if (reward[0] === 'rep') {
      const value = reward[1] | 0;
      if (state.arena) state.arena.rep = (state.arena.rep | 0) + value;
      got.push({ k: 'rep', n: value, name: '论剑声望' });
    }
  });
  return got;
}

/**
 * 《断天门》纯 TS 核心。
 * 只读写 GameStateData.story.claimed 与旧版奖励字段；日志、存档、UI、弹卡队列由宿主负责。
 */
export class StorySystem {
  private static context(state: GameStateData, now: number): StoryRankContext {
    return { heroRank: () => StorySystem.rank(state, now) };
  }

  private static progress(state: GameStateData, node: StoryNode, now: number): number {
    try {
      return Math.max(0, node.prog(state, StorySystem.context(state, now)) | 0);
    } catch {
      return 0;
    }
  }

  private static entry(state: GameStateData, index: number, now: number): StoryNodeView {
    const node = STORY[index];
    const ledger = state.story && state.story.claimed;
    const validLedger = !!ledger && typeof ledger === 'object' && !Array.isArray(ledger);
    let status: StoryNodeStatus;
    if (!validLedger) status = 'lock';
    else if (isClaimed(state, node.id)) status = 'done';
    else status = index === 0 || isClaimed(state, STORY[index - 1].id) ? 'open' : 'lock';
    const progress = StorySystem.progress(state, node, now);
    return {
      node,
      chapter: STORY_CHAPTERS[node.ch] || '',
      status,
      progress,
      progressText: progressText(node, progress),
      canClaim: status === 'open' && progress >= node.need,
      claimedAt: claimedAt(state, node.id),
    };
  }

  /** 当前线性链上第一条未记段落；全部完成后返回 null。 */
  static current(state: GameStateData, now = Date.now()): StoryNodeView | null {
    for (let i = 0; i < STORY.length; i++) {
      const entry = StorySystem.entry(state, i, now);
      if (entry.status !== 'done') return entry;
    }
    return null;
  }

  /** 当前唯一可领取段落；条件未达成、未解锁或已全部完成时返回 null。 */
  static available(state: GameStateData, now = Date.now()): StoryNodeView | null {
    const current = StorySystem.current(state, now);
    return current && current.canClaim ? current : null;
  }

  /**
   * 领取指定段。重复领取返回 already-claimed，不写入时间戳、不发第二次奖励。
   * 仅允许领取线性链上已解锁且真实进度达标的段落。
   */
  static claim(state: GameStateData, id: string, now: number): StoryClaimResult {
    const index = STORY.findIndex(node => node.id === id);
    if (index < 0) return { ok: false, status: 'not-found', node: null, rewards: [] };
    const node = STORY[index];
    if (isClaimed(state, id)) {
      return { ok: true, status: 'already-claimed', node, claimedAt: claimedAt(state, id), rewards: [] };
    }
    if (!Number.isFinite(now)) return { ok: false, status: 'invalid-time', node, rewards: [] };
    if (index > 0 && !isClaimed(state, STORY[index - 1].id)) {
      return { ok: false, status: 'locked', node, rewards: [] };
    }
    if (StorySystem.progress(state, node, now) < node.need) {
      return { ok: false, status: 'unmet', node, rewards: [] };
    }

    if (!state.story || typeof state.story !== 'object' || Array.isArray(state.story)) state.story = { claimed: {} };
    if (!state.story.claimed || typeof state.story.claimed !== 'object' || Array.isArray(state.story.claimed)) {
      state.story.claimed = {};
    }
    state.story.claimed[id] = now;
    const rewards = applyRewards(state, node.rw);
    return { ok: true, status: 'claimed', node, claimedAt: now, rewards };
  }

  /** 旧 drain() 的串行结算：从当前段起连续领取，遇到锁定或未达成立即停止。 */
  static drain(state: GameStateData, now = Date.now()): StoryClaimResult[] {
    const results: StoryClaimResult[] = [];
    while (true) {
      const available = StorySystem.available(state, now);
      if (!available) break;
      const result = StorySystem.claim(state, available.node.id, now);
      if (result.status !== 'claimed') break;
      results.push(result);
    }
    return results;
  }

  /** 人物履历视图：正文只取已记段落，未记段落仅返回进度与指路所需的节点元数据。 */
  static view(state: GameStateData, now = Date.now()): StoryView {
    const entries = STORY.map((_node, index) => StorySystem.entry(state, index, now));
    const current = entries.find(entry => entry.status !== 'done') || null;
    return {
      doneCount: entries.filter(entry => entry.status === 'done').length,
      current,
      history: entries.filter(entry => entry.status === 'done'),
      entries,
    };
  }

  /** 旧 heroRank()：返回玩家实时名次；异常情况下沿用旧口径 99。 */
  static rank(state: GameStateData, now = Date.now()): number {
    try {
      const index = storyRankList(state, now).findIndex(entry => entry.me);
      return index < 0 ? 99 : index + 1;
    } catch {
      return 99;
    }
  }
}
