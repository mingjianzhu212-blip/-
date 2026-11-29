import { TOP_RANK } from '../data/GameConfigs';
import {
  BAL,
  GONGS,
  LIFE_MAX,
  MIRROR,
  POW_K,
  ROOTS,
  lifeStageOf,
  needOf,
} from '../data/ProgressionData';
import { GameStateData, recomputeDerived } from './GameState';
import { addActiveExp, hasFate } from './ProgressionMath';

/*
 * 寿元 / 坐化 / 转世 / 心魔照镜纯核心。
 * 旧实现：js/game.js lifeStageOf、tick、zuohua、startNewLife、resetForNewLife、
 * relicCandidates、reincarnate、reincarnateFromZuohua、mirrorFight、calmPick、rankList。
 * 本文件不依赖 cc / GameEngine，也不处理日志、音效、存档、路由、动画与 UI。
 */

const EQUIP_SLOTS = ['weapon', 'armor', 'accessory'] as const;
type EquipSlot = typeof EQUIP_SLOTS[number];

export interface LifecycleItemMeta {
  n: string;
  slot: EquipSlot;
  power: number;
  rv4Equip?: boolean;
}

/** 旧 ITEMS 中参与转世遗物/三槽回收的装备元数据；数值原样迁移。 */
export const LIFECYCLE_ITEMS: Readonly<Record<string, LifecycleItemMeta>> = {
  eq_qingfeng: { n: '青锋剑', slot: 'weapon', power: 500 },
  eq_chixiao: { n: '赤霄剑', slot: 'weapon', power: 1800 },
  eq_huxin: { n: '照胆镜', slot: 'armor', power: 400 },
  eq_xuangui: { n: '玄龟甲', slot: 'armor', power: 1500 },
  eq_yupei: { n: '养元玉佩', slot: 'accessory', power: 300 },
  eq_lingzhu: { n: '聚灵珠', slot: 'accessory', power: 1200 },
  eq_jiaoji: { n: '蛟脊枪', slot: 'weapon', power: 9731, rv4Equip: true },
  eq_mangwen: { n: '蟒纹甲', slot: 'armor', power: 73895, rv4Equip: true },
  eq_zhusi: { n: '蛛丝绦', slot: 'accessory', power: 73895, rv4Equip: true },
  eq_yinglong: { n: '应龙戟', slot: 'weapon', power: 841706, rv4Equip: true },
  eq_molin: { n: '墨麟铠', slot: 'armor', power: 841706, rv4Equip: true },
  eq_baize: { n: '白泽佩', slot: 'accessory', power: 841706, rv4Equip: true },
};

/** 旧 game.js 的天骄榜 NPC 与系数，顺序会影响同战力时的稳定排序。 */
const RANK_NPCS: ReadonlyArray<readonly [string, number]> = [
  ['青云剑尊', 40], ['太虚道人', 28], ['合欢老魔', 19], ['血河老祖', 13], ['玄阴圣母', 9],
  ['丹霞仙子', 6.5], ['万毒真人', 5], ['御兽天君', 4.2], ['磐石老怪', 3.6], ['白骨道人', 3.1],
  ['紫霄剑仙', 2.7], ['幽冥鬼主', 2.35], ['碧波仙姥', 2.05], ['金身罗汉', 1.8], ['赤炎魔君', 1.6],
  ['静水师太', 1.42], ['雷罚天尊', 1.26], ['灵犀道君', 1.12], ['醉梦散人', 1.0], ['铁算先生', 0.9],
  ['缚魂姥姥', 0.8], ['青莲童子', 0.71], ['断岳狂僧', 0.63], ['摘星楼主', 0.56], ['枯荣道人', 0.5],
  ['落霞仙姝', 0.44], ['千机老人', 0.39], ['独孤剑痴', 0.35], ['混世小妖王', 0.31], ['扫地道童', 0.28],
];

const CALM_K = 0.015;
const CALM_EXP = 0.08;
const CALM_STEPS = 3;
const HISTORY_CAP = 12;

export interface LifecycleHooks {
  /** 由调用方注入旧版完整战力；缺省值只用于独立测试，不参与正式引擎结算。 */
  combatPower?: (state: GameStateData) => number;
  /** 旧 pickRoot() 的随机源；默认 Math.random。 */
  random?: () => number;
  /** 可补充/覆盖 LIFECYCLE_ITEMS；不会修改传入对象。 */
  items?: Readonly<Record<string, LifecycleItemMeta>>;
}

export interface LifeView {
  stage: number;
  max: number;
  age: number;
  left: number;
  roomSec: number;
  on: boolean;
  sittingOut: boolean;
  low: boolean;
}

export interface TickResult {
  /** 本次实际推进寿元的秒数；未开寿元/已坐化/非法输入为 0。 */
  seconds: number;
  years: number;
  satOut: boolean;
}

export interface TianjiaoEntry {
  name: string;
  pow: number;
  me?: boolean;
}

export type MirrorPhase = 'none' | 'done' | 'empty' | 'short' | 'ready';
export type CalmChoice = 'hold' | 'break';

export interface MirrorView {
  phase: MirrorPhase;
  foe: number;
  me: number;
  need: number;
  calm: number;
  calmStep: number;
  calmDone: boolean;
  expMult: number;
}

export type ReincarnateFailure = 'rank-too-low' | 'not-sitting-out';
export interface ReincarnateResult {
  ok: boolean;
  reason?: ReincarnateFailure;
  relic: string | null;
  generation: number;
  daoGain: number;
  /** 重置前的只读榜单快照；失败时为 null。 */
  tianjiao: TianjiaoEntry[] | null;
}

const finite = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const int = (v: unknown): number => finite(v) | 0;

export class LifecycleSystem {
  private readonly combatPowerHook?: (state: GameStateData) => number;
  private readonly random: () => number;
  private readonly items: Readonly<Record<string, LifecycleItemMeta>>;

  constructor(hooks: LifecycleHooks = {}) {
    this.combatPowerHook = hooks.combatPower;
    this.random = hooks.random ?? Math.random;
    this.items = { ...LIFECYCLE_ITEMS, ...hooks.items };
  }

  private combatPower(state: GameStateData): number {
    return finite(this.combatPowerHook ? this.combatPowerHook(state) : state.basePower);
  }

  private gongMultiplier(state: GameStateData): number {
    return GONGS.reduce((mult, g) => {
      const raw = g.id === 'gong1' ? state.gong1 : g.id === 'gong2' ? state.gong2 : state.gong3;
      const lv = Math.max(0, Math.min(g.max, int(raw)));
      return mult * Math.pow(g.rate, lv);
    }, 1);
  }

  private syncLifeBounds(state: GameStateData): void {
    const max = LIFE_MAX[lifeStageOf(state.rank)];
    state.lifeMax = max;
    // 与旧 lifeLeft() 一致：显示层向下取整；lifeRoomSec() 另用未取整 age。
    state.lifeLeft = Number.isFinite(max) ? Math.max(0, max - Math.floor(state.life.age)) : Infinity;
  }

  getLifeView(state: GameStateData): LifeView {
    const stage = lifeStageOf(state.rank);
    const max = LIFE_MAX[stage];
    const age = Math.floor(finite(state.life.age));
    const left = Number.isFinite(max) ? Math.max(0, max - age) : Infinity;
    const roomSec = Number.isFinite(max)
      ? Math.max(0, (max - finite(state.life.age)) * BAL.lifeYearSec)
      : Infinity;
    return {
      stage, max, age, left, roomSec,
      on: !!state.life.on,
      sittingOut: !!state.zuo,
      low: Number.isFinite(max) && left / max < BAL.lifeLow,
    };
  }

  /**
   * 只迁移旧 tick 的寿元段，不重复迁移被动修为/灵石/矿脉/猎妖/山门结算。
   * 旧 tick 用 dt > room（严格大于）触发坐化；dt === room 时只走到寿元尽头，
   * 下一次正时长 tick 才坐化。now 是坐化时间戳；state.last 仍由外层循环维护。
   */
  tick(state: GameStateData, seconds: number, now: number): TickResult {
    if (!Number.isFinite(seconds) || seconds <= 0) return { seconds: 0, years: 0, satOut: false };
    if (!state.life.on || state.zuo) return { seconds: 0, years: 0, satOut: false };

    const room = this.getLifeView(state).roomSec;
    const used = Number.isFinite(room) ? Math.min(seconds, room) : seconds;
    state.life.age = finite(state.life.age) + used / BAL.lifeYearSec;
    this.syncLifeBounds(state);
    const satOut = Number.isFinite(room) && seconds > room;
    if (satOut) this.sitOut(state, now);
    return { seconds: used, years: used / BAL.lifeYearSec, satOut };
  }

  /** 旧 zuohua：重复调用幂等；有限寿元夹到上限，并默认选最强遗物。 */
  sitOut(state: GameStateData, now: number): boolean {
    if (state.zuo) return false;
    state.zuo = now;
    const max = LIFE_MAX[lifeStageOf(state.rank)];
    if (Number.isFinite(max)) state.life.age = max;
    const candidates = this.relicCandidates(state);
    state.legacy.pick = candidates.length ? candidates[0] : null;
    this.syncLifeBounds(state);
    return true;
  }

  /** 旧 enableLife：只能从关闭改为开启， age/brk 归零，开启不可逆。 */
  enableLife(state: GameStateData): boolean {
    if (state.life.on) return false;
    state.life = { age: 0, on: true, brk: 0 };
    this.syncLifeBounds(state);
    return true;
  }

  /** 旧突破成功分支里的 S.life.brk++；境界须由突破系统先写入 state.rank。 */
  onBreakthroughSuccess(state: GameStateData): void {
    state.life.brk = int(state.life.brk) + 1;
    this.syncLifeBounds(state);
  }

  legacyMultiplier(state: GameStateData): number {
    return 1 + finite(state.legacy.gens) * BAL.legacyExp;
  }

  daoExpMultiplier(state: GameStateData): number {
    const dao = Math.max(0, int(state.dao));
    return 1 + Math.min(5, dao) * BAL.daoExp + Math.max(0, dao - 5) * 0.10;
  }

  daoStoneMultiplier(state: GameStateData): number {
    const dao = Math.max(0, int(state.dao));
    return 1 + Math.min(5, dao) * BAL.daoStone + Math.max(0, dao - 5) * 0.10;
  }

  private relicCandidates(state: GameStateData): string[] {
    const seen = new Set<string>();
    const list: Array<{ id: string; p: number }> = [];
    const take = (id: string | null): void => {
      if (!id) return;
      const meta = this.items[id];
      if (!meta || !EQUIP_SLOTS.includes(meta.slot) || meta.rv4Equip || seen.has(id)) return;
      if (!(meta.power > 0)) return;
      seen.add(id);
      list.push({ id, p: meta.power });
    };
    EQUIP_SLOTS.forEach(slot => take(state.equipment[slot]));
    // 旧实现按 q 重复 take，但 seen 去重使结果等同于每栈取一次。
    state.bag.forEach(item => { if (item && item.t) take(item.t); });
    list.sort((a, b) => b.p - a.p);
    return list.slice(0, 3).map(x => x.id);
  }

  /** 旧 pickRelic：仅坐化后可选候选前三件。 */
  pickRelic(state: GameStateData, id: string): boolean {
    if (!state.zuo || !id || !this.relicCandidates(state).includes(id)) return false;
    state.legacy.pick = id;
    return true;
  }

  private pickRoot(): number {
    const total = ROOTS.reduce((sum, root) => sum + root.w, 0);
    let roll = this.random() * total;
    for (let i = 0; i < ROOTS.length; i++) {
      roll -= ROOTS[i].w;
      if (roll <= 0) return i;
    }
    return 1;
  }

  private resetForNewLife(state: GameStateData, now: number): void {
    // 旧 resetForNewLife 中现有 GameStateData 能表达的本世字段。
    state.rank = 0;
    state.exp = 0;
    state.stone = 0;
    state.cave = 0;
    state.dan = 0;
    state.forge = 0;
    state.field = 0;
    state.mine = 0;
    state.mastery = { alchemyLv: 1, alchemyExp: 0, forgeLv: 1, forgeExp: 0 };
    state.herb = 0;
    state.ore = 0;
    state.herb100 = 0;
    state.herb10000 = 0;
    state.egg = 0;
    state.huntBeast = null;
    state.huntProg = 0;
    state.bossKilled = {};
    state.towerMax = 0;
    state.weapon = 0;
    state.art = { bg: 0, brk: 0, cai: 0 };
    state.rv4Souls = {};
    state.plots = [0, 0, 0];
    state.bag = [];
    state.equipment = { weapon: null, armor: null, accessory: null };
    state.enc = { lastId: '', seen: {} };
    state.encBuff = { mult: 0, until: 0 };
    state.weaponLv = 0;
    state.weaponBless = 0;
    state.affix = [];
    state.eggs = [];
    state.pets = [];
    state.petSlots = 1;
    state.secret.prog = state.secret.prog.slice();
    state.secret.day = '';
    state.secret.swept = 0;
    state.gong1 = 0;
    state.gong2 = 0;
    state.gong3 = 0;
    state.pillUntil = 0;
    state.pillBonus = 0;
    state.danPow = { until: 0, pct: 0 };
    state.danExp = { mult: 0, until: 0 };
    state.danGain = { until: 0, pct: 0 };
    state.acts = { sit: 0, herb: 0, train: 0, enlight: 0, ponder: 0 };
    state.npcs.stele.cur = { lastRank: 0, talk: 0, promptTale: 0 };
    state.npcs.stele.state = { kind: 'seclusion', until: now + 86400000 };
    state.npcs.cuijiu.cur = { talk: 0 };
    state.npcVisit.q = [];
    state.rootIdx = this.pickRoot();
    state.secludeUntil = 0;
    state.day = { key: '', expGain: 0, sweepExp: 0, dec: { res: 0, risk: 0, grow: 0, social: 0 } };
    state.last = now;
  }

  /**
   * active=true：旧 doReincarnate，仅 rank>=25，道韵 +1，自动选最强遗物。
   * active=false：旧 reincarnateFromZuohua，仅已坐化，不加道韵，采用 legacy.pick。
   * 两条路共用 startNewLife：先快照/记账，再重置，最后原样追加三槽到背包。
   */
  reincarnate(state: GameStateData, now: number, active = true): ReincarnateResult {
    const generation = Math.max(0, int(state.legacy.gens)) + 1;
    if (active && state.rank < TOP_RANK) {
      return { ok: false, reason: 'rank-too-low', relic: null, generation, daoGain: 0, tianjiao: null };
    }
    if (!active && !state.zuo) {
      return { ok: false, reason: 'not-sitting-out', relic: null, generation, daoGain: 0, tianjiao: null };
    }

    const tianjiao = this.snapshotTianjiao(state);
    const candidates = this.relicCandidates(state);
    const want = active ? undefined : state.legacy.pick;
    const relic = want && candidates.includes(want) ? want : candidates.length ? candidates[0] : null;
    const slotItems: string[] = [];
    EQUIP_SLOTS.forEach(slot => {
      const id = state.equipment[slot];
      if (id) slotItems.push(id);
    });
    const age = Math.floor(finite(state.life.age));
    const rank = state.rank;
    const brk = int(state.life.brk);
    const power = this.combatPower(state);

    state.legacy.hist.unshift({ gen: generation, rank, age, relic });
    if (state.legacy.hist.length > HISTORY_CAP) state.legacy.hist.length = HISTORY_CAP;
    state.mirror = {
      gen: generation, rank, age, brk, pow: power,
      wins: finite(state.mirror.wins), done: 0, calm: 0, calmStep: 0,
    };
    this.resetForNewLife(state, now);
    state.legacy.gens = generation;
    state.legacy.relic = relic || null;
    state.legacy.pick = null;
    if (hasFate(state, 'f2')) {
      const trace = `前世残影·第${generation}世`;
      state.worldFoot = state.worldFoot ? `${state.worldFoot}｜${trace}` : trace;
    }
    state.life = { age: 0, on: true, brk: 0 };
    state.zuo = 0;
    const kept = new Set<string>();
    slotItems.forEach(id => {
      if (kept.has(id)) return;
      kept.add(id);
      state.bag.push({ t: id, n: this.items[id]?.n || id, q: 1 });
    });
    if (relic && !kept.has(relic)) {
      state.bag.push({ t: relic, n: this.items[relic]?.n || relic, q: 1 });
    }
    if (active) state.dao += 1;
    recomputeDerived(state);
    return {
      ok: true, relic, generation,
      daoGain: active ? 1 : 0,
      tianjiao,
    };
  }

  mirrorWins(state: GameStateData): number {
    return finite(state.mirror.wins);
  }

  mirrorExpMultiplier(state: GameStateData): number {
    return 1 + Math.min(this.mirrorWins(state), MIRROR.winCap) * MIRROR.winK;
  }

  mirrorPower(state: GameStateData): number {
    return Math.max(10 * POW_K, Math.round(finite(state.mirror.pow)));
  }

  mirrorReady(state: GameStateData): boolean {
    return finite(state.legacy.gens) > 0 && !state.mirror.done && this.mirrorPower(state) > 10 * POW_K;
  }

  mirrorNeed(state: GameStateData): number {
    const calm = Math.max(0, Math.min(CALM_STEPS, int(state.mirror.calm)));
    return Math.max(10 * POW_K, Math.round(this.mirrorPower(state) * (1 - CALM_K * calm)));
  }

  getMirrorView(state: GameStateData): MirrorView {
    const me = this.combatPower(state);
    let phase: MirrorPhase;
    if (!finite(state.legacy.gens)) phase = 'none';
    else if (state.mirror.done) phase = 'done';
    else if (!this.mirrorReady(state)) phase = 'empty';
    else phase = me >= this.mirrorNeed(state) ? 'ready' : 'short';
    const calmStep = Math.max(0, Math.min(CALM_STEPS, int(state.mirror.calmStep)));
    return {
      phase,
      foe: this.mirrorPower(state),
      me,
      need: this.mirrorNeed(state),
      calm: Math.max(0, Math.min(CALM_STEPS, int(state.mirror.calm))),
      calmStep,
      calmDone: calmStep >= CALM_STEPS,
      expMult: this.mirrorExpMultiplier(state),
    };
  }

  /** 旧 mirrorFight：不掷骰；达到守心后的破镜线即胜，每世只结算一次。 */
  mirrorFight(state: GameStateData): boolean {
    const view = this.getMirrorView(state);
    if (view.phase !== 'ready') return false;
    state.mirror.done = 1;
    state.mirror.wins = this.mirrorWins(state) + 1;
    return true;
  }

  /** 旧 calmPick：三息内默守降破镜线，断喝按当日主动预算结算一次修为。 */
  calmPick(state: GameStateData, choice: CalmChoice, now = Date.now()): boolean {
    const step = Math.max(0, Math.min(CALM_STEPS, int(state.mirror.calmStep)));
    if (!this.mirrorReady(state) || step >= CALM_STEPS || (choice !== 'hold' && choice !== 'break')) return false;
    state.mirror.calmStep = step + 1;
    if (choice === 'hold') {
      state.mirror.calm = Math.min(CALM_STEPS, Math.max(0, int(state.mirror.calm)) + 1);
    } else {
      const value = Math.max(1, Math.round(needOf(state.rank) * CALM_EXP));
      addActiveExp(state, value, now);
    }
    return true;
  }

  /** 旧 rankList 的纯快照；不写入状态。同战力保持 NPC 表顺序、玩家最后插入。 */
  snapshotTianjiao(
    state: GameStateData,
    power = this.combatPower(state),
    gongMultiplier = this.gongMultiplier(state),
  ): TianjiaoEntry[] {
    const base = 10 * POW_K * Math.pow(1.5, state.rank) * gongMultiplier;
    const list: TianjiaoEntry[] = RANK_NPCS.map(([name, k]) => ({ name, pow: Math.floor(base * k) }));
    list.push({ name: state.name || '散修', pow: power, me: true });
    list.sort((a, b) => b.pow - a.pow);
    return list;
  }

  /** 旧 heroRank 探针：1 基名次。 */
  tianjiaoRank(state: GameStateData): number {
    const index = this.snapshotTianjiao(state).findIndex(entry => entry.me);
    return index < 0 ? 99 : index + 1;
  }
}

/*
 * 待定项（迁移审查，不擅自改旧行为）：
 * T1. game.js 的注释与函数体对坐化后收益的描述不一致：函数体只挡寿元增长，
 *    后续被动 exp/stone/ore/hunt/gate 仍会执行。本核心只迁寿元段，由调用方决定产出策略。
 * T2. game.js:5734 用严格 dt > room；dt === room 不坐化，下一次正 tick 才坐化。
 *    本文件保留该边界，不改为 >=。
 * T3. game.js:11835 zuohua() 本身不拦 Infinity 寿元；只有 load(:5072) 会清飞升坐化脏档。
 *    本文件保留原函数行为；UI 应自行禁止飞升坐化，是否加核心闸门待裁定。
 * T4. 正式 GameEngine 必须通过 LifecycleHooks.combatPower 注入完整战力；未注入时
 *    独立测试只使用 state.basePower，不代表正式心魔或天骄榜结果。
 * T5. 旧 resetForNewLife 的 tower/trun/huntBeast/bossKilled/market/coopBoss/lingchao/
 *    arena 日榜/actDay/log/miles/rv4.found/claimed/联机会话等字段不在现有 GameStateData；
 *    未新增状态字段。 plots 由旧 [] 适配为现有三元组 [0,0,0]，rv4Souls 由 [] 适配为 {}。
 * T6. 旧 tick 的被动经济、offline 封顶、trib.js 的 DOM 演出/跳过/onDone 均不属于本核心。
 *    trib.js:92 已在 busy 时把 onDone 放入 pendingDones，与其:14-15“不调 onDone”注释冲突；
 *    演出与重复连破结算策略待定，本文件不实现 UI 时间轴。
 * T7. 天骄榜旧实现只有 rankList() 实时计算，没有落档快照；本文件以返回数组/ReincarnateResult
 *    .tianjiao 提供只读快照，不新增 GameStateData 字段。
 */
