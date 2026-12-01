import { GUIDE_STEPS, PathId, SexId, TabId, TOP_RANK } from '../data/GameConfigs';
import { LIFE_MAX, lifeStageOf, needOf } from '../data/ProgressionData';
import { BEAST_BY_ID } from '../data/PetData';
import type { SectId, SectSkillId } from '../data/SectData';
import { createDefaultSectState, normalizeSectState } from './SectSystem';

export interface BagItem {
  t: string;
  n?: string;
  q?: number;
  [key: string]: unknown;
}

export interface LifeState { age: number; on: boolean; brk: number }
export interface LegacyHistory { gen: number; rank: number; age: number; relic: string | null }
export interface LegacyState { gens: number; relic: string | null; hist: LegacyHistory[]; pick: string | null }
export interface MirrorState {
  gen: number; rank: number; age: number; brk: number; pow: number;
  wins: number; done: number; calm: number; calmStep: number;
}
export interface GuideState {
  step: number; done: boolean; skipped: boolean; started: boolean;
  flags: Record<string, boolean>; rewardClaims: Record<string, boolean>;
  toldSystems: Record<string, boolean>;
}
export interface StoryState { claimed: Record<string, number> }
export interface NpcQuest { id: string; state: 'open' | 'done' | 'failed'; at: number }
export interface NpcAttitude { open: number; guarded: number; rude: number; cost?: number }
export interface NpcRuntimeState { kind: 'in' | 'away' | 'seclusion' | 'bad'; until: number }
export interface NpcState {
  met: number; rel: number; stage: number; seenGens: number; lastSeen: number;
  heard: string[]; told: string[]; coldUntil: number; attitude: NpcAttitude;
  events: string[]; state: NpcRuntimeState; lastDecayAt: number; quest: NpcQuest | null;
  choice: Record<string, number>; cur: Record<string, number>;
  nudgeAt?: number; keyLogged?: string[]; lastTower?: number; trust?: number;
}
export interface NpcMemoryEntry {
  text: string; day: string; strength: number; kind: string; lastTouch: string;
}
export interface NpcMemoryState { day: string; mem: Record<string, NpcMemoryEntry[]> }
export interface NpcVisitEntry { npc: string; id: string; text: string; ts: number }
export interface NpcVisitState { q: NpcVisitEntry[] }
export interface NpcActState { day: string; n: number }
export interface EquipmentState { weapon: string | null; armor: string | null; accessory: string | null }
export interface PetState { bid: string; lv: number; exp: number }
export interface AffixState { id: string; val: number }
export interface DayState {
  key: string; expGain: number; sweepExp: number;
  dec: { res: number; risk: number; grow: number; social: number };
}
export interface MasteryState { alchemyLv: number; alchemyExp: number; forgeLv: number; forgeExp: number }
export interface StatsState {
  farmN: number; sit: number; stoneEarned: number; oreEarned: number;
  [key: string]: number;
}
export interface TimedMult { until: number; mult: number }
export interface TimedPct { until: number; pct: number }

export interface SectState {
  id: SectId | null;
  rank: number;
  contrib: number;
  hallLv: number;
  hallExp: number;
  dayKey: string;
  incenseDone: boolean;
  salaryDone: boolean;
  errandsDone: number;
  skills: Record<SectSkillId, number>;
}

export interface GameStateData {
  version: number;
  sex: SexId;
  name: string;
  path: PathId;
  fateIds: [string, string, string];
  curTab: TabId;
  rank: number;
  exp: number;
  need: number;
  stone: number;
  basePower: number;
  herb: number;
  ore: number;
  herb100: number;
  herb10000: number;
  /** 兼容旧启动包：背包外备用妖兽蛋数量。 */
  egg: number;
  dan: number;
  cave: number;
  forge: number;
  field: number;
  mine: number;
  mirror: MirrorState;
  guardMirror: number;
  guardArray: number;
  arrayItem: number;
  tianji: number;
  petOut: boolean;
  eggs: string[];
  pets: PetState[];
  petSlots: number;
  weaponLv: number;
  weaponBless: number;
  weapon: number;
  gongLv: number;
  gong1: number;
  gong2: number;
  gong3: number;
  alchemyN: number;
  towerMax: number;
  steleMet: boolean;
  failBonus: number;
  wisdom: number;
  insight: number;
  rootIdx: number;
  dao: number;
  life: LifeState;
  lifeLeft: number;
  lifeMax: number;
  zuo: number;
  legacy: LegacyState;
  gen: number;
  legacyPct: number;
  guide: GuideState;
  guideStep: number;
  guideDone: boolean;
  guideCompleted: boolean;
  story: StoryState;
  npcs: { stele: NpcState; cuijiu: NpcState };
  npcMemory: NpcMemoryState;
  npcVisit: NpcVisitState;
  npcAct: NpcActState;
  worldFoot: string;
  equipment: EquipmentState;
  bag: BagItem[];
  bagSize: number;
  art: { bg: number; brk: number; cai: number };
  rv4Souls: Record<string, number>;
  affix: AffixState[];
  wu: { sword: number; dan: number; array: number };
  wuPaid: { sword: number; dan: number; array: number };
  dt: Record<'qing' | 'zhu' | 'su' | 'xuan' | 'huang', number>;
  dtMain: string;
  pillUntil: number;
  pillBonus: number;
  danPow: TimedPct;
  danExp: TimedMult;
  danGain: TimedPct;
  encBuff: TimedMult;
  enc: { lastId: string; seen: Record<string, number> };
  arena: { rep: number; win: number; lose: number; tier: number };
  mastery: MasteryState;
  stats: StatsState;
  secret: { prog: number[]; day: string; swept: number };
  day: DayState;
  acts: { sit: number; herb: number; train: number; enlight: number; ponder: number };
  secludeUntil: number;
  sectGuards: number;
  sect: SectState;
  last: number;
  /** 灵田 3 块地状态：0 空地，1 生长中，2 成熟可收。 */
  plots: [number, number, number];
  townBountyDone: [boolean, boolean];
  townTeaDrank: boolean;
  townFortuneDone: boolean;
  townMailClaimed: boolean;
  /** 云渊秘境自动猎妖：仅新 Cocos 独立存档使用。 */
  huntBeast: string | null;
  huntProg: number;
  bossKilled: Record<string, 1>;
}

const finite = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const int = (v: unknown, fallback = 0, min = -Infinity, max = Infinity): number =>
  Math.max(min, Math.min(max, Math.floor(finite(v, fallback))));
const bool = (v: unknown, fallback = false): boolean => typeof v === 'boolean' ? v : fallback;
const str = (v: unknown, fallback = ''): string => typeof v === 'string' ? v : fallback;
const record = (v: unknown): Record<string, any> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, any> : {};
const list = <T>(v: unknown, clean: (x: any) => T): T[] => Array.isArray(v) ? v.map(clean).filter(x => x != null) : [];

function defaultStele(): NpcState {
  return {
    met: 0, rel: 0, stage: 0, seenGens: 0, lastSeen: 0, nudgeAt: 0,
    heard: [], told: [], keyLogged: [], lastTower: 0, trust: 0, coldUntil: 0,
    quest: null, attitude: { open: 0, guarded: 0, rude: 0, cost: 0 }, events: [],
    state: { kind: 'in', until: 0 }, lastDecayAt: 0,
    choice: { listened: 0, showoff: 0, promise: 0 },
    cur: { lastRank: 0, talk: 0, promptTale: 0 },
  };
}

function defaultCuijiu(): NpcState {
  return {
    met: 0, rel: 0, stage: 0, seenGens: 0, lastSeen: 0, heard: [], told: [],
    coldUntil: 0, attitude: { open: 0, guarded: 0, rude: 0 }, events: [],
    state: { kind: 'in', until: 0 }, lastDecayAt: 0, quest: null,
    choice: { climb: 0, chat: 0, listen: 0 }, cur: { talk: 0 },
  };
}

function cleanNpc(v: unknown, fallback: NpcState, heardCap: number): NpcState {
  const o = record(v);
  const attitude = record(o.attitude);
  const choice = record(o.choice);
  const cur = record(o.cur);
  const state = record(o.state);
  const quest = o.quest && typeof o.quest === 'object' ? o.quest : null;
  const heard = list(o.heard, x => str(x).trim()).filter(Boolean).slice(0, heardCap);
  const told = list(o.told, x => str(x).trim()).filter(x => x && heard.includes(x)).slice(0, 16);
  return {
    ...fallback,
    met: int(o.met, fallback.met, 0, 1),
    rel: int(o.rel, fallback.rel, -100, 100),
    stage: int(o.stage, fallback.stage, 0, 3),
    seenGens: int(o.seenGens, fallback.seenGens, 0, 1e9),
    lastSeen: int(o.lastSeen, fallback.lastSeen, 0),
    nudgeAt: int(o.nudgeAt, fallback.nudgeAt, 0),
    heard,
    told,
    keyLogged: list(o.keyLogged, x => str(x).trim()).filter(Boolean).slice(0, 16),
    lastTower: int(o.lastTower, fallback.lastTower, 0, 99),
    trust: int(o.trust, fallback.trust, 0, 3),
    coldUntil: int(o.coldUntil, fallback.coldUntil, 0),
    quest: quest && ['T1', 'T2', 'T3', 'CQ_T1'].includes(str(quest.id)) &&
      ['open', 'done', 'failed'].includes(str(quest.state))
      ? { id: str(quest.id), state: str(quest.state) as NpcQuest['state'], at: int(quest.at, 0, 0) }
      : null,
    attitude: {
      open: int(attitude.open, 0, 0, 99), guarded: int(attitude.guarded, 0, 0, 99),
      rude: int(attitude.rude, 0, 0, 99), cost: int(attitude.cost, 0, 0, 99),
    },
    events: list(o.events, x => str(x).trim()).filter(Boolean).slice(0, 16),
    state: {
      kind: (['in', 'away', 'seclusion', 'bad'].includes(str(state.kind)) ? str(state.kind) : 'in') as NpcRuntimeState['kind'],
      until: int(state.until, 0, 0),
    },
    lastDecayAt: int(o.lastDecayAt, 0, 0),
    choice: Object.fromEntries(Object.entries(fallback.choice).map(([k, d]) => [k, int(choice[k], d, 0, 999)])),
    cur: Object.fromEntries(Object.entries(fallback.cur).map(([k, d]) => [k, int(cur[k], d, 0, k === 'lastRank' ? TOP_RANK : 9999)])),
  };
}

export function createInitialState(
  overrides?: Partial<Pick<GameStateData, 'sex' | 'name' | 'path' | 'fateIds'>>
): GameStateData {
  const now = Date.now();
  const s: GameStateData = {
    version: 2,
    sex: overrides?.sex ?? 'm',
    name: (overrides?.name ?? '青玄子').trim() || '无名散修',
    path: overrides?.path ?? 'sword',
    fateIds: overrides?.fateIds ?? ['f1', 'f3', 'f6'],
    curTab: 'cave', rank: 0, exp: 0, need: 40, stone: 120, basePower: 1000,
    herb: 0, ore: 0, herb100: 0, herb10000: 0, egg: 1, dan: 0, cave: 0, forge: 0, field: 0, mine: 0,
    mirror: { gen: 0, rank: 0, age: 0, brk: 0, pow: 0, wins: 0, done: 0, calm: 0, calmStep: 0 },
    guardMirror: 0, guardArray: 0, arrayItem: 0, tianji: 0,
    petOut: false, eggs: [], pets: [], petSlots: 1,
    weaponLv: 0, weaponBless: 0, weapon: 0, gongLv: 0, gong1: 0, gong2: 0, gong3: 0,
    alchemyN: 0, towerMax: 0, steleMet: false, failBonus: 0, wisdom: 0, insight: 0,
    rootIdx: 1, dao: 0, life: { age: 0, on: true, brk: 0 }, lifeLeft: 120, lifeMax: 120,
    zuo: 0, legacy: { gens: 0, relic: null, hist: [], pick: null }, gen: 1, legacyPct: 0,
    guide: { step: 2, done: false, skipped: false, started: true, flags: {}, rewardClaims: {}, toldSystems: {} },
    guideStep: 2, guideDone: false, guideCompleted: false, story: { claimed: {} },
    npcs: { stele: defaultStele(), cuijiu: defaultCuijiu() },
    npcMemory: { day: '', mem: {} }, npcVisit: { q: [] }, npcAct: { day: '', n: 0 },
    worldFoot: '', equipment: { weapon: null, armor: null, accessory: null }, bag: [], bagSize: 20,
    art: { bg: 0, brk: 0, cai: 0 }, rv4Souls: {}, affix: [],
    wu: { sword: 0, dan: 0, array: 0 }, wuPaid: { sword: 0, dan: 0, array: 0 },
    dt: { qing: 0, zhu: 0, su: 0, xuan: 0, huang: 0 }, dtMain: 'qing',
    pillUntil: 0, pillBonus: 0, danPow: { until: 0, pct: 0 }, danExp: { until: 0, mult: 0 },
    danGain: { until: 0, pct: 0 },
    encBuff: { until: 0, mult: 0 }, enc: { lastId: '', seen: {} },
    arena: { rep: 0, win: 0, lose: 0, tier: 0 },
    mastery: { alchemyLv: 1, alchemyExp: 0, forgeLv: 1, forgeExp: 0 },
    stats: { farmN: 0, sit: 0, stoneEarned: 0, oreEarned: 0 },
    secret: { prog: [0, 0, 0, 0], day: '', swept: 0 },
    day: { key: '', expGain: 0, sweepExp: 0, dec: { res: 0, risk: 0, grow: 0, social: 0 } },
    acts: { sit: 0, herb: 0, train: 0, enlight: 0, ponder: 0 },
    secludeUntil: 0, sectGuards: 0, sect: createDefaultSectState(), last: now,
    plots: [0, 0, 0], townBountyDone: [false, false], townTeaDrank: false,
    townFortuneDone: false, townMailClaimed: false,
    huntBeast: null, huntProg: 0, bossKilled: {},
  };
  recomputeDerived(s);
  return s;
}

export function recomputeDerived(s: GameStateData): void {
  s.rank = int(s.rank, 0, 0, TOP_RANK);
  s.need = needOf(s.rank);
  s.lifeMax = LIFE_MAX[lifeStageOf(s.rank)];
  s.lifeLeft = Number.isFinite(s.lifeMax) ? Math.max(0, s.lifeMax - Math.floor(s.life.age)) : Infinity;
  s.gen = s.legacy.gens + 1;
  s.legacyPct = s.legacy.gens * 10;
  s.guideStep = s.guide.step;
  s.guideDone = s.guide.done;
  s.guideCompleted = s.guide.done;
  s.steleMet = s.npcs.stele.met === 1;
  s.arrayItem = s.guardArray;
  s.petOut = s.pets.length > 0;
  s.gongLv = s.gong1;
  s.basePower = Math.floor(1000 * Math.pow(1.5, s.rank));
}

export function normalizeGameState(input: unknown): GameStateData {
  const base = createInitialState();
  const o = record(input);
  const legacyIn = record(o.legacy);
  const guideIn = record(o.guide);
  const storyIn = record(o.story);
  const npcsIn = record(o.npcs);
  const memIn = record(o.npcMemory);
  const visitIn = record(o.npcVisit);
  const equipmentIn = record(o.equipment);
  const artIn = record(o.art);
  const wuIn = record(o.wu);
  const wuPaidIn = record(o.wuPaid);
  const dtIn = record(o.dt);
  const danPowIn = record(o.danPow);
  const danExpIn = record(o.danExp);
  const danGainIn = record(o.danGain);
  const encBuffIn = record(o.encBuff);
  const encIn = record(o.enc);
  const arenaIn = record(o.arena);
  const masteryIn = record(o.mastery);
  const statsIn = record(o.stats);
  const secretIn = record(o.secret);
  const dayIn = record(o.day);
  const actsIn = record(o.acts);
  const lifeIn = record(o.life);
  const mirrorIn = record(o.mirror);
  const fateIds = list(o.fateIds, x => str(x)).filter(Boolean).slice(0, 3);
  const plots = list(o.plots, x => int(x, 0, 0, 2)).slice(0, 3);
  const bounties = list(o.townBountyDone, x => bool(x)).slice(0, 2);
  const dayDecIn = record(dayIn.dec);
  const bossKilledIn = record(o.bossKilled);
  const bossKilled: Record<string, 1> = {};
  Object.entries(bossKilledIn).forEach(([id, value]) => {
    if (BEAST_BY_ID[id]?.boss && value === 1) bossKilled[id] = 1;
  });
  const huntBeast = typeof o.huntBeast === 'string' && BEAST_BY_ID[o.huntBeast]
    ? o.huntBeast
    : null;

  const s: GameStateData = {
    ...base,
    version: 2,
    sex: (['m', 'f'].includes(str(o.sex)) ? str(o.sex) : base.sex) as SexId,
    name: str(o.name, base.name).trim() || base.name,
    path: (['sword', 'body', 'dan', 'array'].includes(str(o.path)) ? str(o.path) : base.path) as PathId,
    fateIds: (fateIds.length === 3 ? fateIds : base.fateIds) as [string, string, string],
    curTab: (['cave', 'town', 'explore', 'story', 'role'].includes(str(o.curTab)) ? str(o.curTab) : base.curTab) as TabId,
    rank: int(o.rank, 0, 0, TOP_RANK), exp: Math.max(0, finite(o.exp, 0)), stone: Math.max(0, finite(o.stone, 0)),
    herb: Math.max(0, int(o.herb, 0)), ore: Math.max(0, int(o.ore, 0)),
    herb100: Math.max(0, int(o.herb100, 0)), herb10000: Math.max(0, int(o.herb10000, 0)),
    egg: Math.max(0, int(o.egg, 0)), dan: Math.max(0, int(o.dan, 0)), cave: Math.max(0, int(o.cave, 0)), forge: Math.max(0, int(o.forge, 0)),
    field: Math.max(0, int(o.field, 0)), mine: Math.max(0, int(o.mine, 0)),
    guardMirror: Math.max(0, int(o.guardMirror, typeof o.mirror === 'number' ? o.mirror : 0)),
    guardArray: Math.max(0, int(o.guardArray, 0)), tianji: Math.max(0, int(o.tianji, 0)),
    eggs: list(o.eggs, x => typeof x === 'string' ? x : str(x?.bid)).filter(id => !!BEAST_BY_ID[id]).slice(0, 20),
    pets: list(o.pets, x => ({ bid: str(x?.bid), lv: int(x?.lv, 1, 1, 30), exp: Math.max(0, int(x?.exp, 0)) })).filter(x => x.bid).slice(0, 3),
    petSlots: int(o.petSlots, 1, 1, 3), weaponLv: Math.max(0, int(o.weaponLv, 0, 0, 20)),
    weaponBless: Math.max(0, int(o.weaponBless, 0, 0, 5)), weapon: Math.max(0, int(o.weapon, 0, 0, 9)),
    gong1: int(o.gong1, int(o.gongLv, 0), 0, 10), gong2: int(o.gong2, 0, 0, 10), gong3: int(o.gong3, 0, 0, 10),
    alchemyN: Math.max(0, int(o.alchemyN, 0)), towerMax: Math.max(0, int(o.towerMax, 0)),
    failBonus: Math.max(0, Math.min(0.30, finite(o.failBonus, 0))), wisdom: Math.max(0, int(o.wisdom, 0)),
    insight: Math.max(0, Math.min(100, int(o.insight, 0))), rootIdx: int(o.rootIdx, 1, 0, 4),
    dao: Math.max(0, int(o.dao, 0)),
    life: { age: Math.max(0, finite(lifeIn.age, 0)), on: bool(lifeIn.on, true), brk: Math.max(0, int(lifeIn.brk, 0)) },
    zuo: Math.max(0, int(o.zuo, 0)),
    legacy: {
      gens: Math.max(0, int(legacyIn.gens, Math.max(0, int(o.gen, 1) - 1))),
      relic: typeof legacyIn.relic === 'string' ? legacyIn.relic : null,
      hist: list(legacyIn.hist, x => ({ gen: int(x?.gen, 1, 1), rank: int(x?.rank, 0, 0, TOP_RANK), age: Math.max(0, finite(x?.age, 0)), relic: typeof x?.relic === 'string' ? x.relic : null })).slice(0, 12),
      pick: typeof legacyIn.pick === 'string' ? legacyIn.pick : null,
    },
    mirror: {
      gen: int(mirrorIn.gen, 0, 0), rank: int(mirrorIn.rank, 0, 0, TOP_RANK), age: Math.max(0, finite(mirrorIn.age, 0)),
      brk: Math.max(0, int(mirrorIn.brk, 0)), pow: Math.max(0, Math.round(finite(mirrorIn.pow, 0))),
      wins: Math.max(0, int(mirrorIn.wins, 0)), done: int(mirrorIn.done, 0, 0, 1),
      calm: int(mirrorIn.calm, 0, 0, 3), calmStep: int(mirrorIn.calmStep, 0, 0, 3),
    },
    guide: {
      step: Math.max(1, Math.min(GUIDE_STEPS.length, int(guideIn.step, int(o.guideStep, 2), 1, GUIDE_STEPS.length))),
      done: bool(guideIn.done, bool(o.guideCompleted, bool(o.guideDone, false))),
      skipped: bool(guideIn.skipped, false), started: bool(guideIn.started, true),
      flags: record(guideIn.flags), rewardClaims: record(guideIn.rewardClaims), toldSystems: record(guideIn.toldSystems),
    },
    story: { claimed: record(storyIn.claimed) },
    npcs: { stele: cleanNpc(npcsIn.stele, defaultStele(), 5), cuijiu: cleanNpc(npcsIn.cuijiu, defaultCuijiu(), 6) },
    npcMemory: {
      day: str(memIn.day, ''),
      mem: Object.fromEntries(Object.entries(record(memIn.mem)).map(([k, v]) => [k, list(v, x => ({
        text: str(x?.text).trim(), day: str(x?.day, ''), strength: Math.max(0.0001, finite(x?.strength, 1)),
        kind: str(x?.kind, 'misc'), lastTouch: str(x?.lastTouch, str(x?.day, '')),
      })).filter(x => x.text).slice(0, 8)])),
    },
    npcVisit: { q: list(visitIn.q, x => ({ npc: str(x?.npc).trim(), id: str(x?.id).trim(), text: str(x?.text).trim(), ts: finite(x?.ts, 0) })).filter(x => x.npc && x.id && x.text).slice(-5) },
    npcAct: { day: str(o.npcAct?.day, ''), n: int(o.npcAct?.n, 0, 0, 9) },
    worldFoot: str(o.worldFoot, ''),
    equipment: { weapon: typeof equipmentIn.weapon === 'string' ? equipmentIn.weapon : null, armor: typeof equipmentIn.armor === 'string' ? equipmentIn.armor : null, accessory: typeof equipmentIn.accessory === 'string' ? equipmentIn.accessory : null },
    bag: list(o.bag, x => ({ ...record(x), t: str(x?.t), n: str(x?.n, str(x?.t)), q: Math.max(1, int(x?.q, 1)) })).filter(x => x.t),
    bagSize: int(o.bagSize, 20, 20, 50),
    art: { bg: int(artIn.bg, 0, 0, 9), brk: int(artIn.brk, 0, 0, 9), cai: int(artIn.cai, 0, 0, 9) },
    rv4Souls: record(o.rv4Souls),
    affix: list(o.affix, x => ({ id: str(x?.id), val: Math.max(0, int(x?.val, 0)) })).filter(x => x.id),
    wu: { sword: int(wuIn.sword, 0, 0, 5), dan: int(wuIn.dan, 0, 0, 5), array: int(wuIn.array, 0, 0, 5) },
    wuPaid: { sword: int(wuPaidIn.sword, 0, 0, 5), dan: int(wuPaidIn.dan, 0, 0, 5), array: int(wuPaidIn.array, 0, 0, 5) },
    dt: {
      qing: int(dtIn.qing, 0, 0, 3), zhu: int(dtIn.zhu, 0, 0, 3), su: int(dtIn.su, 0, 0, 3),
      xuan: int(dtIn.xuan, 0, 0, 3), huang: int(dtIn.huang, 0, 0, 3),
    },
    dtMain: ['qing', 'zhu', 'su', 'xuan', 'huang'].includes(str(o.dtMain)) ? str(o.dtMain) : base.dtMain,
    pillUntil: Math.max(0, int(o.pillUntil, 0)), pillBonus: Math.max(0, Math.min(0.40, finite(o.pillBonus, 0))),
    danPow: { until: Math.max(0, int(danPowIn.until, 0)), pct: Math.max(0, finite(danPowIn.pct, 0)) },
    danExp: { until: Math.max(0, int(danExpIn.until, 0)), mult: Math.max(0, finite(danExpIn.mult, 0)) },
    danGain: { until: Math.max(0, int(danGainIn.until, 0)), pct: Math.max(0, finite(danGainIn.pct, 0)) },
    encBuff: { until: Math.max(0, int(encBuffIn.until, 0)), mult: Math.max(0, finite(encBuffIn.mult, 0)) },
    enc: { lastId: str(encIn.lastId, ''), seen: record(encIn.seen) },
    arena: { rep: Math.max(0, int(arenaIn.rep, 0)), win: Math.max(0, int(arenaIn.win, 0)), lose: Math.max(0, int(arenaIn.lose, 0)), tier: Math.max(0, int(arenaIn.tier, 0)) },
    mastery: { alchemyLv: int(masteryIn.alchemyLv, 1, 1, 10), alchemyExp: Math.max(0, int(masteryIn.alchemyExp, 0)), forgeLv: int(masteryIn.forgeLv, 1, 1, 10), forgeExp: Math.max(0, int(masteryIn.forgeExp, 0)) },
    stats: { ...base.stats, ...Object.fromEntries(Object.entries(statsIn).map(([k, v]) => [k, finite(v, 0)])) },
    secret: { prog: list(secretIn.prog, x => int(x, 0, 0)).slice(0, 4), day: str(secretIn.day, ''), swept: Math.max(0, int(secretIn.swept, 0)) },
    day: {
      key: str(dayIn.key, ''), expGain: Math.max(0, finite(dayIn.expGain, 0)),
      sweepExp: Math.max(0, finite(dayIn.sweepExp, 0)),
      dec: {
        res: dayDecIn.res === 1 ? 1 : 0, risk: dayDecIn.risk === 1 ? 1 : 0,
        grow: dayDecIn.grow === 1 ? 1 : 0, social: dayDecIn.social === 1 ? 1 : 0,
      },
    },
    acts: { sit: int(actsIn.sit, 0, 0, 99), herb: int(actsIn.herb, 0, 0, 99), train: int(actsIn.train, 0, 0, 99), enlight: int(actsIn.enlight, 0, 0, 99), ponder: int(actsIn.ponder, 0, 0, 99) },
    secludeUntil: Math.max(0, finite(o.secludeUntil, 0)), sectGuards: Math.max(0, Math.min(3, int(o.sectGuards, 0))),
    sect: normalizeSectState(o.sect),
    last: Math.max(0, finite(o.last, Date.now())),
    plots: (plots.length === 3 ? plots : base.plots) as [number, number, number],
    townBountyDone: (bounties.length === 2 ? bounties : base.townBountyDone) as [boolean, boolean],
    townTeaDrank: bool(o.townTeaDrank, false), townFortuneDone: bool(o.townFortuneDone, false), townMailClaimed: bool(o.townMailClaimed, false),
    huntBeast, huntProg: Math.max(0, finite(o.huntProg, 0)), bossKilled,
  };
  if (s.secret.prog.length < 4) s.secret.prog = [0, 0, 0, 0];
  if (finite(o.version, 1) < 2 && int(o.dan, 0) > 0) {
    s.bag.push({ t: 'dan1', n: '下品破境丹', q: int(o.dan, 0) });
    s.dan = 0;
  }
  recomputeDerived(s);
  return s;
}
