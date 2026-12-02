import { GUIDE_STEPS, FATE_POOL, NpcId, PATHS, PathConfig, RANKS, TOP_RANK, TOWN_BOUNTIES, TabId } from '../data/GameConfigs';
import { SectSystem } from './SectSystem';
import type { SectErrandId, SectId, SectSkillId, SectTreasureId } from '../data/SectData';
import {
  AFFIX,
  BAL,
  BREAK_GUARDS,
  DONGTIAN,
  GONGS,
  MIRROR,
  POW_K,
  SHOP_CFG,
  WISDOM,
  WU_MAX,
  WU_TREE,
  gateCdMs,
  needOf,
} from '../data/ProgressionData';
import {
  DAN_BY_ID,
  ITEMS,
  MAT_COUNTERS,
  RECIPES,
  RV4_DAN_BY_ID,
  danEffectText,
} from '../data/ItemData';
import type { ArtFamily, EquipSlot } from '../data/EquipmentData';
import { BEAST_BY_ID } from '../data/PetData';
import type { NpcActionResult, NpcUiEvent, NpcUiOption, NpcUiTopic } from '../data/NpcData';
import { EventBus } from './EventBus';
import { AdventureSystem, fortuneMultiplier } from './AdventureSystem';
import { calculateAptitudes } from './AptitudeSystem';
import { EquipmentSystem } from './EquipmentSystem';
import { GameStateData, recomputeDerived, createInitialState } from './GameState';
import { GuideSystem } from './GuideSystem';
import { HuntSystem } from './HuntSystem';
import { InventorySystem } from './InventorySystem';
import { LifecycleSystem } from './LifecycleSystem';
import { MarketSystem, type MarketRow } from './MarketSystem';
import { NpcSystem } from './NpcSystem';
import { PetSystem } from './PetSystem';
import {
  addActiveExp,
  affixSum,
  bagCapacity,
  dtCraftPct,
  dtEff,
  dtEnhPct,
  dtLv,
  dtMainId,
  dtOffSec,
  dtOreDisc,
  dtRefundPct,
  ensureDay,
  expRate,
  fieldPerSec,
  fateAlchemyBonus,
  fateSitMult,
  gongCost,
  minePerSec,
  mirrorPower,
  passiveRate,
  artSeg,
  rootOf,
  stoneRate,
  wisdomGainAt,
  wuCostOf,
  wuPct,
} from './ProgressionMath';
import { EQUIP_SLOTS, SLOT_NAME } from '../data/EquipmentData';
import { DailySystem, type DailyOverview, type DailyTaskId } from './DailySystem';
import { StorySystem } from './StorySystem';
import {
  breakthrough,
  breakChanceFinal,
  buildMajorTribulationReport,
  isMajorTribulation,
  type BreakOptions,
} from './TribulationSystem';

export interface ActionResult {
  ok: boolean;
  message: string;
  gold?: boolean;
  majorTribulation?: boolean;
  modal?: { stamp: string; title: string; delta: string; body: string };
}

export interface WorkshopRecipeEntry {
  recipeId: string;
  name: string;
  reqLv: number;
  ratePct: number;
  matsText: string;
  canCraft: boolean;
  unlocked: boolean;
  note: string;
}

export interface WorkshopView {
  bld: 'alchemy' | 'forge';
  title: string;
  headerText: string;
  upgradeText: string;
  canUpgrade: boolean;
  enhanceText: string;
  canEnhance: boolean;
  recipes: WorkshopRecipeEntry[];
}

export interface BattleState {
  active: boolean;
  floor: number;
  meHp: number;
  foeHp: number;
}

export interface ExploreView {
  summary: string;
  failBonus: number;
  huntText: string;
  huntProgress: number;
  canHunt: boolean;
  canPad: boolean;
  fortuneMult: number;
  fortuneText: string;
  logs: string[];
}

export interface StoryView {
  text: string;
  lifeText: string;
  lowLife: boolean;
  generation: number;
  dao: number;
  lifeProgress: number;
  rankText: string;
  rankProgress: number;
  historyText: string;
  relicText: string;
  canClaim: boolean;
  claimText: string;
  canSitOut: boolean;
  canReincarnate: boolean;
}

export interface NpcDialogView {
  npcId: NpcId | null;
  text: string;
  options: NpcUiOption[];
  topics: NpcUiTopic[];
  event: NpcUiEvent | null;
  selectedTopicId: string | null;
  relationshipText: string;
}

export interface RoleView {
  bodyText: string;
  equipmentText: string;
  npcText: string;
  aptitudeText: string;
  fateText: string;
  npcUnread: boolean;
  taixuAvailable: boolean;
  steleAvailable: boolean;
  cuijiuAvailable: boolean;
  dialog: NpcDialogView;
}

interface EngineDeps {
  random?: () => number;
  now?: () => number;
}

const MASTERY_EXP = [100, 250, 650, 1600, 4000, 10000, 25000, 63000] as const;
const MASTERY_MAX = 9;
const TOWER_BOSS_DROP: Readonly<Record<number, { id: string; n: number }>> = {
  1: { id: 'mat_core', n: 2 },
  2: { id: 'mat_bone', n: 2 },
  3: { id: 'mat_feather', n: 2 },
  4: { id: 'mat_eye', n: 1 },
  5: { id: 'mat_marrow', n: 1 },
};
const TOWER_EQUIP_DROP: Readonly<Record<number, string>> = {
  1: 'eq_qingfeng', 2: 'eq_yupei', 3: 'eq_huxin',
  5: 'eq_chixiao', 8: 'eq_xuangui', 10: 'eq_lingzhu',
};
const EMPTY_DIALOG: NpcDialogView = {
  npcId: null,
  text: '择一人相见，再择话锋相谈。',
  options: [],
  topics: [],
  event: null,
  selectedTopicId: null,
  relationshipText: '',
};

/** 纯 TypeScript 游戏引擎：编排核心系统、状态变更与 EventBus，不依赖 cc/DOM。 */
export class GameEngine {
  public state: GameStateData;
  public readonly bus = new EventBus();
  public battle: BattleState = { active: false, floor: 1, meHp: 100, foeHp: 100 };

  private readonly random: () => number;
  private readonly now: () => number;
  private readonly lifecycle: LifecycleSystem;
  private dialog: NpcDialogView = { ...EMPTY_DIALOG, options: [], topics: [] };

  constructor(initial?: GameStateData, deps: EngineDeps = {}) {
    this.state = initial ?? createInitialState();
    this.random = deps.random ?? Math.random;
    this.now = deps.now ?? Date.now;
    this.lifecycle = new LifecycleSystem({
      combatPower: state => EquipmentSystem.totalPower(state, this.now()),
      random: this.random,
    });
    ensureDay(this.state, this.now());
  }

  static formatNumber(n: number): string {
    if (!Number.isFinite(n)) return '∞';
    if (n >= 1e8) return (n / 1e8).toFixed(2) + '亿';
    if (n >= 1e4) return (n / 1e4).toFixed(2) + '万';
    return Math.floor(n).toLocaleString('en-US');
  }

  getPathConfig(): PathConfig {
    return PATHS.find(p => p.id === this.state.path) ?? PATHS[0];
  }

  getRankName(): string {
    return RANKS[Math.min(this.state.rank, RANKS.length - 1)];
  }

  getTotalPower(): number {
    const base = EquipmentSystem.totalPower(this.state, this.now());
    const sectMult = SectSystem.getBonuses(this.state).powerMult;
    return Math.round(base * sectMult);
  }

  getIdleRate(): number {
    const base = passiveRate(this.state, this.now());
    const sectMult = SectSystem.getBonuses(this.state).expMult;
    return Math.floor(base * sectMult);
  }

  isLifeWarning(): boolean {
    const life = this.lifecycle.getLifeView(this.state);
    return life.low;
  }

  private isFree(): boolean {
    return this.state.guide.done || this.state.guide.skipped;
  }

  private commit(): void {
    ensureDay(this.state, this.now());
    recomputeDerived(this.state);
    this.state.last = this.now();
    this.bus.emit('state:changed', this.state);
  }

  private pollGuide(): void {
    GuideSystem.pollComplete(this.state);
  }

  private result(ok: boolean, message: string, gold = false): ActionResult {
    this.pollGuide();
    this.commit();
    return { ok, message, gold };
  }

  switchTab(tab: TabId): void {
    this.state.curTab = tab;
    this.commit();
  }

  /** 活体每秒心跳；引导结束后才产出。寿元只结算到坐化时刻。 */
  tickIdle(seconds = 1): void {
    if (!this.isFree() || !Number.isFinite(seconds) || seconds <= 0 || this.state.zuo) return;
    ensureDay(this.state, this.now());
    const life = this.lifecycle.tick(this.state, seconds, this.now());
    // 旧 tick 只让 life.on 控制寿元增长；关闭寿元不会连带停掉修为与资源产出。
    const used = this.state.life.on ? life.seconds : seconds;
    if (used > 0) {
      this.state.exp += passiveRate(this.state, this.now()) * used;
      const stone = (stoneRate(this.state) + fieldPerSec(this.state)) * used;
      this.state.stone += stone;
      this.state.stats.stoneEarned = (this.state.stats.stoneEarned || 0) + stone;
      this.state.ore += minePerSec(this.state, this.now()) * used;
      const hunt = HuntSystem.tick(this.state, used, this.getTotalPower(), this.random);
      AdventureSystem.appendMany(this.state, hunt.messages);
    }
    NpcSystem.tick(this.state, this.now());
    this.pollGuide();
    this.commit();
  }

  clickGuideBar(): boolean {
    const changed = GuideSystem.advanceClick(this.state);
    if (changed) this.commit();
    return changed;
  }

  skipGuide(): void {
    GuideSystem.skip(this.state);
    this.commit();
  }

  canBreakthrough(): boolean {
    const s = this.state;
    return !s.zuo && s.rank < TOP_RANK && s.exp >= s.need && s.secludeUntil <= this.now();
  }

  getBreakthroughChance(): number {
    const base = breakChanceFinal(this.state, { now: this.now() });
    const bonus = SectSystem.getBonuses(this.state).breakBonus;
    return Math.min(0.99, base + bonus);
  }

  /** 当前下一阶是否为跨越式大境界天劫。 */
  isNextMajorTribulation(): boolean {
    return isMajorTribulation(this.state.rank);
  }

  /* ===== 洞府模块 ===== */

  sitAndMeditate(): ActionResult {
    const s = this.state;
    ensureDay(s, this.now());
    if (s.zuo) return { ok: false, message: '此身已坐化，当入轮回。' };
    if (s.acts.sit >= BAL.actLimit.sit) return { ok: false, message: '今日吐纳次数已用完，明日再来。' };
    s.acts.sit++;
    s.stats.sit = (s.stats.sit || 0) + 1;
    let message = '';
    if (s.acts.sit === 1) {
      const wisdom = wisdomGainAt(s, WISDOM.wisdomSit);
      s.wisdom += wisdom;
      message = `每日首坐，悟道值 +${wisdom}。`;
    }
    const guide = GUIDE_STEPS[s.guide.step - 1];
    const raw = guide?.id === 'sit'
      ? needOf(s.rank) * 0.5
      : Math.max(expRate(s, this.now()) * 10, needOf(s.rank) * 0.002) * fateSitMult(s);
    const gain = addActiveExp(s, raw, this.now());
    DailySystem.bump(s, 'sit', 1, this.now());
    this.pollGuide();
    this.commit();
    return { ok: true, gold: true, message: `${message}吐纳一炷香，修为 +${GameEngine.formatNumber(gain)}` };
  }

  breakthrough(opts: BreakOptions = {}): ActionResult {
    const before = this.getTotalPower();
    const major = isMajorTribulation(this.state.rank);
    const targetRank = this.state.rank + 1;
    const r = breakthrough(this.state, { ...opts, now: this.now(), rng: this.random });
    if (!r.ok) return r;
    this.pollGuide();
    this.commit();
    const after = this.getTotalPower();
    if (!r.success) {
      return {
        ok: true,
        majorTribulation: major,
        message: `${r.message}失败祝福 +${Math.round(WISDOM.failStep * 100)}%，顿悟 +${r.insightGain}，悟道值 +${r.wisdomGain}。`,
        modal: major
          ? buildMajorTribulationReport({
              targetRank,
              success: false,
              powerBeforeText: GameEngine.formatNumber(before),
              powerAfterText: GameEngine.formatNumber(after),
              lifeBefore: r.lifeBefore,
              lifeAfter: r.lifeAfter,
              failBonusPct: Math.round(this.state.failBonus * 100),
              insightGain: r.insightGain,
            })
          : undefined,
      };
    }
    if (major) {
      return {
        ok: true,
        gold: true,
        majorTribulation: true,
        message: r.message,
        modal: buildMajorTribulationReport({
          targetRank: this.state.rank,
          success: true,
          powerBeforeText: GameEngine.formatNumber(before),
          powerAfterText: GameEngine.formatNumber(after),
          lifeBefore: r.lifeBefore,
          lifeAfter: r.lifeAfter,
          failBonusPct: 0,
          insightGain: 0,
        }),
      };
    }
    return {
      ok: true,
      gold: true,
      message: r.message,
      modal: {
        stamp: '破境成功',
        title: r.message,
        delta: `战力 ${GameEngine.formatNumber(before)} → ${GameEngine.formatNumber(after)}`,
        body: `丹田灵气骤然凝实，寿元上限 ${r.lifeBefore} → ${r.lifeAfter}。你又向前迈出一步。`,
      },
    };
  }

  interactPlot(plotIdx: number): ActionResult {
    const s = this.state;
    if (!Number.isInteger(plotIdx) || plotIdx < 0 || plotIdx > 2) return { ok: false, message: '无效灵田。' };
    if (s.plots[plotIdx] === 0) {
      s.plots[plotIdx] = 1;
      this.pollGuide();
      this.commit();
      return { ok: true, message: '已播下青灵草，再次点击收获。' };
    }
    if (s.plots[plotIdx] === 1) {
      s.plots[plotIdx] = 0;
      s.herb += 2;
      s.stats.farmN = (s.stats.farmN || 0) + 1;
      this.pollGuide();
      this.commit();
      return { ok: true, gold: true, message: '收获青灵草 ×2。' };
    }
    s.plots[plotIdx] = 0;
    this.commit();
    return { ok: true, message: '灵田已整理。' };
  }

  eatBreakPill(): ActionResult {
    return this.eatDan('dan1');
  }

  /** 查找储物袋中当前可服食的最佳灵丹（引导第 6 步固定优先下品破境丹）。 */
  findUsablePillId(): string | null {
    const s = this.state;
    const guideStep = GUIDE_STEPS[s.guide.step - 1];
    if (!this.isFree() && guideStep?.id === 'bag' && InventorySystem.count(s, 'dan1') > 0) {
      return 'dan1';
    }
    for (const item of s.bag) {
      if (item && (item.q ?? 1) > 0 && (DAN_BY_ID[item.t] || RV4_DAN_BY_ID[item.t])) {
        return item.t;
      }
    }
    return null;
  }

  /** 服食袋内最佳灵丹（突破不再受限于单一 dan1）。 */
  useBestPill(): ActionResult {
    const pillId = this.findUsablePillId();
    if (!pillId) return { ok: false, message: '储物袋中暂无可服食的灵丹。' };
    return this.eatDan(pillId);
  }

  /** 检测储物袋中是否存在比当前身上更高战力的装备。 */
  hasEquippableUpgrade(): boolean {
    return EQUIP_SLOTS.some(slot => {
      const curPower = EquipmentSystem.powerOf(EquipmentSystem.equippedId(this.state, slot));
      const cand = EquipmentSystem.candidates(this.state, slot).top;
      return !!cand && cand.power > curPower;
    });
  }

  /** 生成储物袋宣纸弹窗摘要（含当前三槽法器与袋中物品明细）。 */
  getBagSummaryText(notice = ''): string {
    const worn = EQUIP_SLOTS.map(slot => {
      const id = this.state.equipment[slot];
      const meta = id ? ITEMS[id] : null;
      return `${SLOT_NAME[slot]}：${meta ? `${meta.n}(+${meta.power ?? 0})` : '空'}`;
    }).join('\n');
    const lines = this.state.bag.map(item => {
      const meta = ITEMS[item.t];
      const extra = meta?.power ? `（战力 +${meta.power}）` : '';
      return `${meta?.n || item.n || item.t} ×${item.q ?? 1}${extra}`;
    });
    return `【已佩法器】\n${worn}\n\n【袋中储物】\n${lines.join('\n') || '储物袋尚空。'}\n\n占用 ${this.state.bag.length}/${this.getBagCapacity()} 格${notice ? `\n\n${notice}` : ''}`;
  }

  /** 一键穿戴储物袋中各部位最高战力法宝/护具/饰物。 */
  autoEquipBest(): ActionResult {
    if (this.state.zuo) return { ok: false, message: '此身已坐化，难御法宝。' };
    const before = this.getTotalPower();
    const equippedNames: string[] = [];
    for (const slot of EQUIP_SLOTS) {
      const curPower = EquipmentSystem.powerOf(EquipmentSystem.equippedId(this.state, slot));
      const cand = EquipmentSystem.candidates(this.state, slot).top;
      if (cand && cand.power > curPower) {
        const res = EquipmentSystem.equip(this.state, cand.id);
        if (res.ok) equippedNames.push(`${SLOT_NAME[slot]}【${cand.n}】`);
      }
    }
    if (equippedNames.length === 0) {
      return { ok: false, message: '储物袋中暂无更高战力的装备可替换。' };
    }
    this.pollGuide();
    this.commit();
    const after = this.getTotalPower();
    const delta = Math.max(0, after - before);
    return {
      ok: true,
      gold: true,
      message: `已佩带${equippedNames.join('、')}，战力 +${GameEngine.formatNumber(delta)}（当前 ${GameEngine.formatNumber(after)}）！`,
    };
  }

  /**
   * 离线闭关收益结算：重登时若距上次存档 ≥ 60 秒（上限 8 小时 + 洞天加成），自动结算周天修为/灵石/矿石/猎妖。
   */
  settleOffline(now = this.now()): {
    settled: boolean;
    seconds: number;
    expGain: number;
    stoneGain: number;
    oreGain: number;
    summary: string;
  } {
    const empty = { settled: false, seconds: 0, expGain: 0, stoneGain: 0, oreGain: 0, summary: '' };
    const s = this.state;
    if (s.zuo || !Number.isFinite(s.last) || s.last <= 0) return empty;
    const rawSec = Math.floor((now - s.last) / 1000);
    if (rawSec < 60) return empty;
    const maxSec = 8 * 3600 + dtOffSec(s);
    const seconds = Math.min(maxSec, rawSec);
    const expBefore = s.exp;
    const stoneBefore = s.stone;
    const oreBefore = s.ore;

    if (this.isFree()) {
      this.tickIdle(seconds);
    } else {
      // 引导未完但离线归来：结算基础吐纳灵气与灵石（不消耗寿元、不破坏引导步序）
      s.exp += passiveRate(s, now) * seconds * 0.5;
      s.stone += stoneRate(s) * seconds * 0.5;
      this.commit();
    }
    s.last = now;
    const expGain = Math.max(0, Math.floor(s.exp - expBefore));
    const stoneGain = Math.max(0, Math.floor(s.stone - stoneBefore));
    const oreGain = Math.max(0, Math.floor(s.ore - oreBefore));
    if (expGain <= 0 && stoneGain <= 0 && oreGain <= 0) return empty;

    const mins = Math.max(1, Math.floor(seconds / 60));
    const durText = mins >= 60 ? `${Math.floor(mins / 60)}时${mins % 60}分` : `${mins}分钟`;
    const parts = [
      expGain > 0 ? `修为 +${GameEngine.formatNumber(expGain)}` : '',
      stoneGain > 0 ? `灵石 +${GameEngine.formatNumber(stoneGain)}` : '',
      oreGain > 0 ? `玄铁矿 +${GameEngine.formatNumber(oreGain)}` : '',
    ].filter(Boolean);
    const summary = `闭关 ${durText} 出定，周天自转不息：\n\n${parts.join('\n')}`;
    return { settled: true, seconds, expGain, stoneGain, oreGain, summary };
  }

  /** 主动寻访云渊山水奇遇（每日最多 5 次，结合「福缘深厚」提升天机奇遇率）。 */
  exploreEncounter(): ActionResult {
    const s = this.state;
    if (s.zuo) return { ok: false, message: '此身已坐化，当入轮回。' };
    ensureDay(s, this.now());
    const used = s.acts.herb || 0;
    const limit = 5;
    if (used >= limit) {
      return { ok: false, message: `今日云渊寻访机缘已满（${limit}/${limit}），明日雾散再来。` };
    }
    s.acts.herb = used + 1;
    DailySystem.bump(s, 'train', 1, this.now());
    const enc = AdventureSystem.triggerWildEncounter(s, 0.72, this.random, this.now());
    this.commit();
    return { ok: true, gold: enc.rare, message: `${enc.message}（今日寻访 ${s.acts.herb}/${limit}）` };
  }

  eatDan(itemId: string): ActionResult {
    const s = this.state;
    const dan = DAN_BY_ID[itemId] || RV4_DAN_BY_ID[itemId];
    if (!dan) return { ok: false, message: '此物不可服食。' };
    if (InventorySystem.count(s, itemId) <= 0) return { ok: false, message: `储物袋中暂无【${dan.name}】。` };
    if (s.zuo) return { ok: false, message: '此身已坐化，丹药无缘。' };
    const until = this.now() + BAL.pillDur * 1000;
    let message = '';
    if (dan.fam === 'po') {
      const gain = addActiveExp(s, expRate(s, this.now()) * dan.exp, this.now());
      s.pillUntil = until;
      s.pillBonus = dan.buff;
      message = `服下${dan.name}，修为 +${GameEngine.formatNumber(gain)}，破境成功率 +${Math.round(dan.buff * 100)}%。`;
    } else if (dan.fam === 'jl') {
      s.danExp = { mult: dan.mult, until };
      message = `服食${dan.name}，${danEffectText(dan)}。`;
    } else if (dan.fam === 'ct') {
      s.danPow = { pct: dan.pct, until };
      message = `服食${dan.name}，${danEffectText(dan)}。`;
    } else {
      s.danGain = { pct: dan.pct, until };
      message = `服食${dan.name}，${danEffectText(dan)}。`;
    }
    InventorySystem.remove(s, itemId, 1);
    ensureDay(s, this.now());
    s.day.dec.grow = 1;
    this.pollGuide();
    this.commit();
    return { ok: true, gold: true, message };
  }

  refinePill(): ActionResult {
    return this.craftItem('alchemy', 'dan1');
  }

  /** 生成丹房或器室多配方宣纸卷轴视图（智能精选 4 阶最适用的丹方/器谱）。 */
  getWorkshopView(bld: 'alchemy' | 'forge'): WorkshopView {
    const s = this.state;
    const lv = bld === 'alchemy' ? s.dan : s.forge;
    const mLv = this.masteryLevel(bld);
    const bldName = bld === 'alchemy' ? '炼丹房' : '炼器坊';
    const upCost = lv >= 10 ? 0 : Math.floor(needOf(s.rank) * 0.20 * Math.pow(1.35, lv));
    const upMatId = bld === 'alchemy' ? 'herb' : 'ore';
    const upMatNeed = lv >= 10 ? 0 : (bld === 'alchemy' ? 25 + 30 * lv : 20 + 25 * lv);
    const canUpgrade = !s.zuo && lv < 10 && s.stone >= upCost && this.materialCount(upMatId) >= upMatNeed;
    const upgradeText = lv >= 10
      ? `${bldName}已满级`
      : `升${bld === 'alchemy' ? '丹房' : '器坊'}Lv.${lv + 1}·${upCost}石`;

    const enhOre = Math.max(1, Math.ceil((BAL.enhanceOreBase + BAL.enhanceOreStep * s.weaponLv) * (1 - dtOreDisc(s) / 100)));
    const enhStone = Math.floor(needOf(s.rank) * BAL.enhanceStoneK * Math.pow(BAL.enhanceStoneR, s.weaponLv));
    const enhMat = this.enhanceMaterial();
    const canEnhance = !s.zuo && s.weapon > 0 && s.weaponLv < BAL.enhanceMax &&
      s.ore >= enhOre && s.stone >= enhStone && (!enhMat || InventorySystem.count(s, enhMat) >= 1);
    const enhanceText = s.weapon <= 0
      ? '先铸法宝再淬炼'
      : s.weaponLv >= BAL.enhanceMax
        ? '本命法宝已+20'
        : `淬炼+${s.weaponLv + 1}·${enhOre}矿/${enhStone}石`;

    const all = Object.values(RECIPES).filter(r => r.bld === bld);
    all.sort((a, b) => (a.reqLv - b.reqLv) || ((a.tier || 1) - (b.tier || 1)));

    let picked = all.filter(r => {
      if (r.soul && Number(s.rv4Souls[r.out]) > 0) return false;
      if (bld === 'forge' && r.outLv && !r.rv4 && artSeg(s, (r.fam || 'lq') as ArtFamily) >= r.outLv) return false;
      return r.reqLv <= Math.max(2, lv + 1);
    });
    if (bld === 'alchemy') {
      const preferredIds = ['dan1', 'jl1', 'ct1', 'dan2_core', 'dan2', 'jl2', 'dan3', 'dan4'];
      const preferred = preferredIds
        .map(id => RECIPES[id])
        .filter((r): r is NonNullable<typeof r> => !!r && r.reqLv <= Math.max(2, lv + 2));
      if (preferred.length >= 4) picked = preferred;
    }
    const shown = (picked.length ? picked : all).slice(0, 4);

    const recipes: WorkshopRecipeEntry[] = shown.map(rec => {
      const unlocked = lv >= rec.reqLv && mLv >= (rec.reqM || 1);
      const matsEnough = rec.mats.every(m => this.materialCount(m.t) >= m.n);
      const bagOk = bld !== 'alchemy' || InventorySystem.canAccept(s, rec.out);
      const rate = Math.min(
        0.95,
        rec.rate + lv * 0.02 + (mLv - 1) * 0.01 + (bld === 'alchemy' ? dtCraftPct(s) / 100 + fateAlchemyBonus(s) : 0),
      );
      const matsText = rec.mats.map(m => {
        const have = Math.floor(this.materialCount(m.t));
        return `${this.materialName(m.t)} ${have}/${m.n}`;
      }).join(' · ');
      return {
        recipeId: rec.recipeId,
        name: rec.name,
        reqLv: rec.reqLv,
        ratePct: Math.round(rate * 100),
        matsText,
        canCraft: !s.zuo && unlocked && matsEnough && bagOk,
        unlocked,
        note: rec.note || '',
      };
    });

    const headerText = `${bldName} Lv.${lv} · ${bld === 'alchemy' ? '丹道' : '器道'} ${mLv} 阶\n灵石 ${Math.floor(s.stone)} · 青灵草 ${Math.floor(s.herb)} · 玄铁矿 ${Math.floor(s.ore)}`;
    return {
      bld,
      title: bld === 'alchemy' ? '清虚丹鼎谱' : '百炼器道谱',
      headerText,
      upgradeText,
      canUpgrade,
      enhanceText,
      canEnhance,
      recipes,
    };
  }

  private materialName(id: string): string {
    if (id === 'stone') return '灵石';
    if (id === 'herb') return '青灵草';
    if (id === 'ore') return '玄铁矿';
    return ITEMS[id]?.n || id;
  }

  private materialCount(id: string): number {
    if (id === 'stone') return this.state.stone;
    const key = MAT_COUNTERS[id as keyof typeof MAT_COUNTERS];
    return key ? Math.max(0, this.state[key]) : InventorySystem.count(this.state, id);
  }

  private materialTake(id: string, n: number): void {
    if (id === 'stone') {
      this.state.stone = Math.max(0, this.state.stone - n);
      return;
    }
    const key = MAT_COUNTERS[id as keyof typeof MAT_COUNTERS];
    if (key) this.state[key] = Math.max(0, this.state[key] - n);
    else InventorySystem.remove(this.state, id, n);
  }

  private materialGive(id: string, n: number): void {
    if (id === 'stone') {
      this.state.stone += n;
      return;
    }
    const key = MAT_COUNTERS[id as keyof typeof MAT_COUNTERS];
    if (key) this.state[key] += n;
    else InventorySystem.add(this.state, id, ITEMS[id]?.n, n);
  }

  private masteryLevel(bld: 'alchemy' | 'forge'): number {
    return bld === 'alchemy' ? this.state.mastery.alchemyLv : this.state.mastery.forgeLv;
  }

  private masteryExp(bld: 'alchemy' | 'forge'): number {
    return bld === 'alchemy' ? this.state.mastery.alchemyExp : this.state.mastery.forgeExp;
  }

  private gainMasteryExp(bld: 'alchemy' | 'forge', tier: number, success: boolean): void {
    const lvKey = bld === 'alchemy' ? 'alchemyLv' : 'forgeLv';
    const expKey = bld === 'alchemy' ? 'alchemyExp' : 'forgeExp';
    this.state.mastery[expKey] += 10 * (tier || 1) * (success ? 1 : 0.30);
    while (this.state.mastery[lvKey] < MASTERY_MAX && this.state.mastery[expKey] >= MASTERY_EXP[this.state.mastery[lvKey] - 1]) {
      this.state.mastery[expKey] -= MASTERY_EXP[this.state.mastery[lvKey] - 1];
      this.state.mastery[lvKey]++;
    }
    if (this.state.mastery[lvKey] >= MASTERY_MAX) this.state.mastery[expKey] = 0;
  }

  /** 炼丹/炼器共用旧结算；当前 UI 只暴露下品破境丹入口。 */
  craftItem(bld: 'alchemy' | 'forge', recipeId: string): ActionResult {
    const s = this.state;
    const rec = RECIPES[recipeId];
    if (!rec || rec.bld !== bld) return { ok: false, message: '配方有误。' };
    const tier = rec.tier || 1;
    const level = bld === 'alchemy' ? s.dan : s.forge;
    if (level < rec.reqLv) return { ok: false, message: `【${rec.name}】需${bld === 'alchemy' ? '炼丹房' : '炼器坊'} ${rec.reqLv} 级。` };
    if (this.masteryLevel(bld) < (rec.reqM || 1)) return { ok: false, message: `【${rec.name}】需匠道 ${rec.reqM || 1} 阶。` };
    if (rec.soul && Number(s.rv4Souls[rec.out]) > 0) return { ok: false, message: '已持有此兽魂，无需重复炼制。' };
    if (bld === 'forge' && rec.outLv && !rec.rv4 && artSeg(s, (rec.fam || 'lq') as ArtFamily) >= rec.outLv) {
      return { ok: false, message: '已持有同阶或更高法宝，无需回炉。' };
    }
    if (bld === 'alchemy' && !InventorySystem.canAccept(s, rec.out)) return { ok: false, message: '储物袋已满，先腾出位置。' };
    for (const mat of rec.mats) {
      if (this.materialCount(mat.t) < mat.n) return { ok: false, message: `${this.materialName(mat.t)}不足，需要 ${mat.n}。` };
    }
    const rate = Math.min(0.95, rec.rate + level * 0.02 + (this.masteryLevel(bld) - 1) * 0.01 + (bld === 'alchemy' ? dtCraftPct(s) / 100 + fateAlchemyBonus(s) : 0));
    rec.mats.forEach(mat => this.materialTake(mat.t, mat.n));
    const success = this.random() < rate;
    if (success) {
      if (rec.out === 'weapon') {
        s.weapon = rec.outLv || 1;
      } else if (rec.out === 'art') {
        const fam = rec.fam || 'lq';
        if (fam === 'lq') s.weapon = rec.outLv || 1;
        else s.art[fam as keyof typeof s.art] = rec.outLv || 1;
      } else if (rec.soul) {
        s.rv4Souls[rec.out] = 1;
      } else {
        InventorySystem.add(s, rec.out, ITEMS[rec.out]?.n || rec.name, 1);
        if (bld === 'alchemy') s.stats.craftPill = (s.stats.craftPill || 0) + 1;
      }
    } else {
      const refundRate = bld === 'alchemy' ? Math.min(1, 0.30 + dtRefundPct(s) / 100) : 0.30;
      rec.mats.forEach(mat => {
        if (mat.t === 'stone') return;
        const n = Math.floor(mat.n * refundRate);
        if (n > 0) this.materialGive(mat.t, n);
      });
    }
    s.alchemyN = (s.alchemyN || 0) + (bld === 'alchemy' ? 1 : 0);
    if (success) DailySystem.bump(s, 'craft', 1, this.now());
    this.gainMasteryExp(bld, tier, success);
    this.commit();
    return {
      ok: true,
      gold: success,
      message: success ? `炼制成功，获得【${rec.name}】。` : `炼制失败，已返还部分非灵石材料（成功率 ${Math.round(rate * 100)}%）。`,
    };
  }

  private enhanceMaterial(): string | null {
    const lv = this.state.weaponLv;
    if (lv < BAL.enhanceMatFrom) return null;
    if (lv < 10) return 'boss_core';
    if (lv < 15) return 'boss_pearl';
    if (lv < 20) return 'boss_feather';
    return 'boss_heart';
  }

  forgeWeapon(): ActionResult {
    const s = this.state;
    if (s.weapon <= 0) return { ok: false, message: '尚无法宝，请先炼器。' };
    if (s.weaponLv >= BAL.enhanceMax) return { ok: false, message: '法宝已强化至 +20。' };
    const ore = Math.max(1, Math.ceil((BAL.enhanceOreBase + BAL.enhanceOreStep * s.weaponLv) * (1 - dtOreDisc(s) / 100)));
    const stone = Math.floor(needOf(s.rank) * BAL.enhanceStoneK * Math.pow(BAL.enhanceStoneR, s.weaponLv));
    const mat = this.enhanceMaterial();
    if (s.ore < ore || s.stone < stone || (mat && InventorySystem.count(s, mat) < 1)) {
      return { ok: false, message: `强化需矿石 ${ore}、灵石 ${stone}${mat ? `、【${ITEMS[mat]?.n}】1` : ''}。` };
    }
    s.ore -= ore;
    s.stone -= stone;
    if (mat) InventorySystem.remove(s, mat, 1);
    s.stats.enhance = (s.stats.enhance || 0) + 1;
    const guaranteed = s.weaponBless >= BAL.enhanceBlessMax;
    const chance = guaranteed
      ? 1
      : Math.min(1, Math.max(BAL.enhanceMinChance, 1 - s.weaponLv * BAL.enhanceFailPer) + dtEnhPct(s) / 100);
    const success = guaranteed || this.random() < chance;
    if (success) {
      s.weaponLv++;
      s.weaponBless = 0;
    } else {
      s.weaponBless++;
    }
    this.commit();
    return {
      ok: true,
      gold: success,
      message: success ? `强化成功，本命法宝 +${s.weaponLv}。` : `强化失败，祝福 ${s.weaponBless}/${BAL.enhanceBlessMax}，满值必成。`,
    };
  }

  upgradeBuilding(id: 'cave' | 'field' | 'mine' | 'dan' | 'forge'): ActionResult {
    const s = this.state;
    const max = id === 'cave' ? BAL.caveMax : id === 'field' || id === 'mine' ? BAL.fieldMax : 10;
    const cfg = id === 'cave'
      ? { k: BAL.caveK, r: BAL.caveCostR, name: '洞府' }
      : id === 'dan' || id === 'forge'
        ? { k: 0.20, r: 1.35, name: id === 'dan' ? '炼丹房' : '炼器坊', mat: id === 'dan' ? 'herb' : 'ore', base: id === 'dan' ? 25 : 20, step: id === 'dan' ? 30 : 25 }
        : { k: BAL.fieldK, r: BAL.fieldCostR, name: id === 'field' ? '灵田' : '矿脉' };
    if (s[id] >= max) return { ok: false, message: `${cfg.name}已满级。` };
    const cost = Math.floor(needOf(s.rank) * cfg.k * Math.pow(cfg.r, s[id]));
    const matN = 'mat' in cfg ? (cfg.base ?? 0) + (cfg.step ?? 0) * s[id] : 0;
    const mat = 'mat' in cfg ? cfg.mat : '';
    if (s.stone < cost || (mat && this.materialCount(mat) < matN)) {
      return { ok: false, message: `灵石不足（需 ${cost}）${mat ? `，或${this.materialName(mat)}不足（需 ${matN}）` : ''}。` };
    }
    s.stone -= cost;
    if (mat) this.materialTake(mat, matN);
    s[id]++;
    this.commit();
    return { ok: true, gold: true, message: `${cfg.name}升至 ${s[id]} 级。` };
  }

  hatchOrTogglePet(): ActionResult {
    const s = this.state;
    if (s.pets.length > 0) return { ok: true, message: '灵兽正在随行护道。' };
    const r = PetSystem.hatch(s, 0);
    if (!r.ok) return { ok: false, message: this.petFailureText(r.reason) };
    this.commit();
    return { ok: true, gold: true, message: `灵兽【${BEAST_BY_ID[r.bid]?.name || r.bid}】破壳出战，战力 +${r.delta}。` };
  }

  feedPet(index: number): ActionResult {
    const r = PetSystem.feed(this.state, index, this.now());
    if (!r.ok) return { ok: false, message: this.petFailureText(r.reason) };
    this.commit();
    return { ok: true, gold: r.levelUps > 0, message: `喂养灵兽，经验 +${r.expGain}${r.levelUps ? `，升级 +${r.levelUps}` : ''}。` };
  }

  private petFailureText(reason: string): string {
    const messages: Record<string, string> = {
      'missing-egg': '暂无可孵化的妖兽蛋。', 'invalid-egg': '妖兽蛋有误。',
      'pet-slots-full': '灵兽槽位已满。', 'not-enough-stone': '灵石不足。',
      'missing-pet': '灵兽有误。', 'max-level': '灵兽已满级。',
      'not-enough-herb': '灵草不足。', 'max-slots': '灵兽槽位已满。',
    };
    return messages[reason] || '当前无法操作灵兽。';
  }

  /* ===== 城镇模块 ===== */

  towerPower(floor: number): number {
    return floor === 1 ? 12 * POW_K : Math.floor(BAL.towerBase * Math.pow(BAL.towerG, floor - 1));
  }

  startTowerBattle(): BattleState {
    this.battle = { active: true, floor: this.state.towerMax + 1, meHp: 100, foeHp: 100 };
    return this.battle;
  }

  attackTowerFoe(useSkill: boolean): ActionResult {
    if (this.state.zuo) return { ok: false, message: '此身已坐化，当入轮回。' };
    if (!this.battle.active || this.battle.floor !== this.state.towerMax + 1) this.startTowerBattle();
    const floor = this.battle.floor;
    const need = this.towerPower(floor);
    const power = this.getTotalPower();
    if (power < need) {
      this.battle.active = false;
      return { ok: false, message: `第 ${floor} 层守卫战力 ${GameEngine.formatNumber(need)}，你仅 ${GameEngine.formatNumber(power)}。` };
    }
    ensureDay(this.state, this.now());
    this.state.day.dec.risk = 1;
    DailySystem.bump(this.state, 'tower', 1, this.now());
    const mat = floor % 5 === 0 ? 'mat_core' : 'mat_bone';
    const stoneReward = Math.floor(needOf(this.state.rank) * (0.6 + floor * 0.08));
    const times = floor % 10 === 0 ? 2 : 1;
    const stone = stoneReward * times;
    this.state.stone += stone;
    this.state.stats.stoneEarned = (this.state.stats.stoneEarned || 0) + stone;
    let materials = 0;
    for (let i = 0; i < times; i++) {
      if (InventorySystem.add(this.state, mat, ITEMS[mat]?.n, 1).ok) materials++;
    }
    const extras: string[] = [];
    const boss = floor % 10 === 0 ? TOWER_BOSS_DROP[Math.min(5, floor / 10)] : null;
    if (boss) {
      let n = 0;
      for (let i = 0; i < boss.n; i++) if (InventorySystem.add(this.state, boss.id, ITEMS[boss.id]?.n, 1).ok) n++;
      if (n) extras.push(`${ITEMS[boss.id]?.n}×${n}`);
    }
    const first = floor > this.state.towerMax;
    if (first) {
      this.state.towerMax = floor;
      const equip = TOWER_EQUIP_DROP[floor];
      if (equip && !EquipmentSystem.ownsEquip(this.state, equip) && InventorySystem.add(this.state, equip, ITEMS[equip]?.n, 1).ok) {
        extras.push(`首通装备【${ITEMS[equip]?.n}】`);
      }
      NpcSystem.remember(this.state, 'cuijiu', `你登塔破了第 ${floor} 层`, 'combat', this.now());
      NpcSystem.queueVisit(this.state, 'cuijiu', 'congrats_max', '听闻你破了塔中纪录。老朽守塔几十年，少见这样的身手。', this.now());
    }
    this.battle.active = false;
    this.pollGuide();
    this.commit();
    return {
      ok: true,
      gold: true,
      message: `第 ${floor} 层告破，灵石 +${stone}，${ITEMS[mat]?.n}×${materials}${extras.length ? '，' + extras.join('、') : ''}。${useSkill ? `本命绝技「${this.getPathConfig().skill}」镇住塔灵。` : ''}`,
    };
  }

  upgradeGong(): ActionResult {
    return this.upgradeGongById('gong1');
  }

  /** 修习指定功法（引气诀 / 筑基凝神诀 / 金丹大道）。 */
  upgradeGongById(id: 'gong1' | 'gong2' | 'gong3'): ActionResult {
    const s = this.state;
    const gong = GONGS.find(g => g.id === id);
    if (!gong) return { ok: false, message: '功法秘籍有误。' };
    if (s.rank < gong.unlock) {
      return { ok: false, message: `【${gong.name}】需踏入【${RANKS[gong.unlock]}】方可参悟。` };
    }
    if (s[id] >= gong.max) return { ok: false, message: `${gong.name}已臻圆满（Lv.${gong.max}）。` };
    const cost = gongCost(s, id);
    if (s.stone < cost) return { ok: false, message: `灵石不足，参悟【${gong.name}】需 ${cost} 灵石。` };
    s.stone -= cost;
    s[id]++;
    this.commit();
    return { ok: true, gold: true, message: `【${gong.name}】精进至 Lv.${s[id]}（修速与战力乘算提升）！` };
  }

  /** 消耗悟道值参悟悟道三树（锋芒·战力 / 归一·修速 / 地脉·灵石）。 */
  upgradeWuTree(key: 'sword' | 'dan' | 'array'): ActionResult {
    const s = this.state;
    const tree = WU_TREE[key];
    const lv = s.wu[key];
    if (lv >= WU_MAX) return { ok: false, message: `悟道【${tree.name}】已达五重化境！` };
    const cost = wuCostOf(s, key);
    if (s.wisdom < cost) return { ok: false, message: `悟道值不足，参悟【${tree.name}·${tree.name3[lv]}】需 ${cost} 点悟道（当前 ${Math.floor(s.wisdom)}）。` };
    s.wisdom -= cost;
    s.wuPaid[key] = (s.wuPaid[key] || 0) + cost;
    s.wu[key] = lv + 1;
    this.commit();
    return {
      ok: true,
      gold: true,
      message: `大道顿悟！【${tree.name}】踏入第 ${s.wu[key]} 重「${tree.name3[lv]}」，${tree.desc}累计 +${wuPct(s, key)}%！`,
    };
  }

  /** 获取藏经悟道阁完整展示摘要。 */
  getScriptureHallSummary(notice = ''): string {
    const s = this.state;
    const gongLines = GONGS.map(g => {
      const lv = s[g.id];
      const unlocked = s.rank >= g.unlock;
      const tail = !unlocked
        ? `（需${RANKS[g.unlock]}）`
        : lv >= g.max
          ? '（已圆满）'
          : `（升阶需 ${gongCost(s, g.id)} 灵石）`;
      return `·《${g.name}》Lv.${lv}/${g.max} ${tail}`;
    }).join('\n');
    const wuLines = (['sword', 'dan', 'array'] as const).map(k => {
      const t = WU_TREE[k];
      const lv = s.wu[k];
      const stage = lv > 0 ? t.name3[lv - 1] : '未入门';
      const nextCost = lv >= WU_MAX ? '已化境' : `下重需 ${wuCostOf(s, k)} 悟道`;
      return `·【${t.name}·${stage}】(${lv}/${WU_MAX}) ${t.desc}+${wuPct(s, k)}% · ${nextCost}`;
    }).join('\n');
    return `灵石 ${GameEngine.formatNumber(s.stone)} · 悟道 ${Math.floor(s.wisdom)}\n【镇派功法】\n${gongLines}\n【大道三树】\n${wuLines}${notice ? `\n${notice}` : ''}`;
  }

  /** 天机阁兑换三大护道至宝（护心镜 / 护道阵法 / 天机令）。 */
  buyBreakGuard(kind: 'heart_mirror' | 'guard_array' | 'tianji'): ActionResult {
    const s = this.state;
    if (s.zuo) return { ok: false, message: '此身已坐化。' };
    const base = needOf(s.rank);
    const stoneCost = Math.max(
      40,
      Math.floor(base * (kind === 'heart_mirror' ? 0.65 : kind === 'guard_array' ? 1.15 : 2.2)),
    );
    const wisdomCost = kind === 'tianji' ? 80 : 0;
    const meta = BREAK_GUARDS[kind];
    if (s.stone < stoneCost || s.wisdom < wisdomCost) {
      return {
        ok: false,
        message: `兑换【${meta.name}】需灵石 ${stoneCost}${wisdomCost ? `、悟道 ${wisdomCost}` : ''}。`,
      };
    }
    s.stone -= stoneCost;
    s.wisdom -= wisdomCost;
    if (kind === 'heart_mirror') s.guardMirror++;
    else if (kind === 'guard_array') s.guardArray++;
    else s.tianji++;
    this.commit();
    return { ok: true, gold: true, message: `已从天机阁请得【${meta.name}】×1（${meta.desc}）！` };
  }

  /* ===== 完整宗门系统操作入口 ===== */

  joinSect(sectId: SectId): ActionResult {
    const r = SectSystem.joinSect(this.state, sectId, this.now());
    if (r.ok) {
      AdventureSystem.append(this.state, r.message);
      recomputeDerived(this.state);
    }
    return this.result(r.ok, r.message, r.ok);
  }

  worshipSectIncense(): ActionResult {
    const r = SectSystem.worshipIncense(this.state, this.now());
    if (r.ok) AdventureSystem.append(this.state, r.message);
    return this.result(r.ok, r.message, r.ok);
  }

  claimSectSalary(): ActionResult {
    const r = SectSystem.claimDailySalary(this.state, this.now());
    if (r.ok) AdventureSystem.append(this.state, r.message);
    return this.result(r.ok, r.message, r.ok);
  }

  donateSectHall(): ActionResult {
    const r = SectSystem.donateBuildSect(this.state, this.now());
    if (r.ok) {
      AdventureSystem.append(this.state, r.message);
      recomputeDerived(this.state);
    }
    return this.result(r.ok, r.message, r.ok);
  }

  promoteSectRank(): ActionResult {
    const r = SectSystem.promoteRank(this.state);
    if (r.ok) {
      AdventureSystem.append(this.state, r.message);
      recomputeDerived(this.state);
    }
    return this.result(r.ok, r.message, r.ok);
  }

  doSectErrand(errandId: SectErrandId): ActionResult {
    const r = SectSystem.doErrand(this.state, errandId, this.now());
    if (r.ok) AdventureSystem.append(this.state, r.message);
    return this.result(r.ok, r.message, r.ok);
  }

  learnSectSkill(skillId: SectSkillId): ActionResult {
    const r = SectSystem.learnSkill(this.state, skillId);
    if (r.ok) {
      AdventureSystem.append(this.state, r.message);
      recomputeDerived(this.state);
    }
    return this.result(r.ok, r.message, r.ok);
  }

  redeemSectTreasure(treasureId: SectTreasureId): ActionResult {
    const r = SectSystem.redeemTreasure(this.state, treasureId, this.now());
    if (r.ok) AdventureSystem.append(this.state, r.message);
    return this.result(r.ok, r.message, r.ok);
  }

  /** 宗门演武场同门论剑（每日 5 次，赢取灵石、声望、宗门贡献与宗门位阶晋升）。 */
  sparSectArena(): ActionResult {
    const s = this.state;
    if (s.zuo) return { ok: false, message: '此身已坐化。' };
    ensureDay(s, this.now());
    const used = s.acts.train || 0;
    if (used >= BAL.arenaDaily) {
      return { ok: false, message: `今日演武论剑已满 ${BAL.arenaDaily} 场，明日再战。` };
    }
    s.acts.train = used + 1;
    const myPow = this.getTotalPower();
    const rivalPow = Math.floor(10 * POW_K * Math.pow(1.46, s.rank) * (0.85 + s.arena.tier * 0.12));
    const winChance = Math.max(0.2, Math.min(0.92, 0.55 * (myPow / Math.max(1, rivalPow))));
    const win = this.random() < winChance;
    const stone = Math.max(25, Math.floor(needOf(s.rank) * (win ? BAL.arenaWinStoneK : BAL.arenaLoseStoneK)));
    const repGain = win ? BAL.arenaWinRep : BAL.arenaLoseRep;
    if (s.sect.id) s.sect.contrib += win ? 30 : 12;
    s.stone += stone;
    s.stats.stoneEarned = (s.stats.stoneEarned || 0) + stone;
    s.arena.rep += repGain;
    if (win) s.arena.win++;
    else {
      s.arena.lose++;
      s.wisdom += 5;
    }
    s.arena.tier = s.arena.rep >= 250 ? 3 : s.arena.rep >= 100 ? 2 : s.arena.rep >= 30 ? 1 : 0;
    const titles = ['外门弟子', '内门精英', '真传首席', '护法长老'] as const;
    this.commit();
    return {
      ok: true,
      gold: win,
      message: win
        ? `论剑告捷！以「${this.getPathConfig().skill}」胜同门，灵石 +${stone}、声望 +${repGain}（位阶：${titles[s.arena.tier]}）。`
        : `惜败半招，亦有所悟：灵石 +${stone}、声望 +${repGain}、悟道 +5（今日 ${s.acts.train}/${BAL.arenaDaily}）。`,
    };
  }

  /** 镇妖塔每日俸禄扫荡（按已通最高层一键领取灵石、修为与妖兽材料）。 */
  sweepTowerDaily(): ActionResult {
    const s = this.state;
    if (s.zuo) return { ok: false, message: '此身已坐化。' };
    if (s.towerMax <= 0) return { ok: false, message: '尚未通关镇妖塔第 1 层，先去闯塔立威吧。' };
    ensureDay(s, this.now());
    if (s.day.sweepExp > 0) return { ok: false, message: '今日镇塔供奉已领取，明日卯时重置。' };
    const stone = Math.max(30, Math.floor(needOf(s.rank) * (0.45 + s.towerMax * 0.12) * BAL.towerSweepRatio));
    const expGain = Math.max(12, Math.floor(addActiveExp(s, needOf(s.rank) * 0.18, this.now())));
    s.day.sweepExp = expGain;
    s.stone += stone;
    s.stats.stoneEarned = (s.stats.stoneEarned || 0) + stone;
    const matId = s.towerMax >= 5 ? 'mat_core' : 'mat_bone';
    InventorySystem.add(s, matId, ITEMS[matId]?.n, Math.max(1, Math.min(4, Math.ceil(s.towerMax / 3))));
    DailySystem.bump(s, 'tower', 1, this.now());
    this.commit();
    return {
      ok: true,
      gold: true,
      message: `镇塔扫荡（第 ${s.towerMax} 层）毕：灵石 +${stone}、修为 +${expGain}、${ITEMS[matId]?.n}入袋！`,
    };
  }

  /** 获取清虚宗门 · 天机演武殿摘要。 */
  getSectHallSummary(notice = ''): string {
    const s = this.state;
    ensureDay(s, this.now());
    const titles = ['外门弟子', '内门精英', '真传首席', '护法长老'] as const;
    const base = needOf(s.rank);
    const cMirror = Math.max(40, Math.floor(base * 0.65));
    const cArray = Math.max(40, Math.floor(base * 1.15));
    const cTianji = Math.max(40, Math.floor(base * 2.2));
    return [
      `位阶：【${titles[s.arena.tier] ?? '外门弟子'}】 · 声望 ${s.arena.rep}（胜${s.arena.win}/败${s.arena.lose}）`,
      `灵石 ${GameEngine.formatNumber(s.stone)} · 悟道 ${Math.floor(s.wisdom)} · 今日演武 ${s.acts.train || 0}/${BAL.arenaDaily}`,
      `镇妖塔最高 ${s.towerMax} 层 · 今日扫荡：${s.day.sweepExp > 0 ? '已领' : '可领'}`,
      '',
      '【天机护道宝库】（破境/渡劫时自动护持）',
      `· 护心镜 ×${s.guardMirror}（败退返半数修为 · 兑需 ${cMirror} 石）`,
      `· 护道阵 ×${s.guardArray}（破境率 +15% · 兑需 ${cArray} 石）`,
      `· 天机令 ×${s.tianji}（下次破境 100% 必成 · 兑需 ${cTianji} 石 + 80 悟道）`,
      notice ? `\n${notice}` : '',
    ].filter(Boolean).join('\n');
  }

  /** 本命法宝神品词条淬灵洗练（随机生成 3 条增益词条）。 */
  reforgeWeaponAffix(): ActionResult {
    const s = this.state;
    if (s.zuo) return { ok: false, message: '此身已坐化。' };
    if (s.weapon <= 0) return { ok: false, message: '尚未铸造本命法宝，请先在器室铸器。' };
    const stoneCost = Math.max(30, Math.floor(needOf(s.rank) * 0.25));
    const oreCost = 4;
    if (s.stone < stoneCost || s.ore < oreCost) {
      return { ok: false, message: `淬灵洗练需灵石 ${stoneCost}、玄铁矿 ${oreCost}（可先在洞府营造开辟矿脉）。` };
    }
    s.stone -= stoneCost;
    s.ore -= oreCost;
    const nextAffix: Array<{ id: string; val: number }> = [];
    for (let i = 0; i < 3; i++) {
      const def = AFFIX[Math.min(AFFIX.length - 1, Math.floor(this.random() * AFFIX.length))];
      const roll = this.random();
      const val = roll > 0.92 ? 4 : roll > 0.75 ? 3 : roll > 0.5 ? 2 : roll > 0.25 ? 1 : 0;
      nextAffix.push({ id: def.id, val });
    }
    s.affix = nextAffix;
    this.commit();
    const desc = nextAffix.map(x => {
      const d = AFFIX.find(a => a.id === x.id)!;
      return `${d.name}+${d.vals[x.val]}%`;
    }).join('、');
    return { ok: true, gold: true, message: `器灵重铸！洗出词条：${desc}！` };
  }

  /** 获取洞府灵脉营造与法宝词条摘要。 */
  getCaveBuildSummary(notice = ''): string {
    const s = this.state;
    const costOf = (k: number, r: number, lv: number) => Math.floor(needOf(s.rank) * k * Math.pow(r, lv));
    const affixText = s.affix.length
      ? s.affix.map(x => {
          const d = AFFIX.find(a => a.id === x.id);
          return d ? `${d.name}+${d.vals[x.val]}%` : '';
        }).filter(Boolean).join(' · ')
      : '尚未洗练词条';
    return [
      `灵石 ${GameEngine.formatNumber(s.stone)} · 灵草 ${Math.floor(s.herb)} · 矿石 ${Math.floor(s.ore)}`,
      `· 聚灵洞府 Lv.${s.cave}/${BAL.caveMax} 灵石×${Math.pow(BAL.caveR, s.cave).toFixed(2)}（需${costOf(BAL.caveK, BAL.caveCostR, s.cave)}石）`,
      `· 百草灵园 Lv.${s.field}/${BAL.fieldMax} 产草+${(fieldPerSec(s) * 60).toFixed(0)}/分（需${costOf(BAL.fieldK, BAL.fieldCostR, s.field)}石）`,
      `· 玄铁矿脉 Lv.${s.mine}/${BAL.fieldMax} 产矿+${(minePerSec(s, this.now()) * 60).toFixed(0)}/分（需${costOf(BAL.mineK, BAL.fieldCostR, s.mine)}石）`,
      `· 炼丹房 Lv.${s.dan}/10 · 炼器坊 Lv.${s.forge}/10`,
      `· 词条：${affixText}`,
      notice ? `\n${notice}` : '',
    ].filter(Boolean).join('\n');
  }

  /** 切换云渊秘境狩猎目标（在已解锁普通妖兽与 Boss 间轮换）。 */
  cycleHuntTarget(): ActionResult {
    const r = HuntSystem.cycleTarget(this.state, this.getTotalPower());
    if (r.ok) AdventureSystem.append(this.state, r.message);
    return this.result(r.ok, r.message, r.ok);
  }

  /** 挑战照胆心魔镜（轮回后斩灭前世残影，获永久修炼速度加成）。 */
  challengeInnerDemon(): ActionResult {
    const s = this.state;
    if (s.zuo) return { ok: false, message: '此身已坐化。' };
    if (s.legacy.gens <= 0) {
      return { ok: false, message: '尚在第一世，心魔未生；待转世轮回后可照见前世道影。' };
    }
    if (s.mirror.done) {
      return { ok: false, message: `本世前尘心魔已斩灭（累计斩魔 ${s.mirror.wins}/${MIRROR.winCap} 重）。` };
    }
    const needPow = mirrorPower(s);
    const myPow = this.getTotalPower();
    if (myPow < needPow) {
      return {
        ok: false,
        message: `前世道影战力高达 ${GameEngine.formatNumber(needPow)}（你当前 ${GameEngine.formatNumber(myPow)}），贸然问心恐遭反噬。`,
      };
    }
    s.mirror.done = 1;
    s.mirror.wins = Math.min(MIRROR.winCap, (s.mirror.wins || 0) + 1);
    const wisdom = wisdomGainAt(s, 60);
    s.wisdom += wisdom;
    this.commit();
    return {
      ok: true,
      gold: true,
      message: `一剑斩碎前世心魔！永久修炼提速升至 +${Math.round(s.mirror.wins * MIRROR.winK * 100)}%，悟道 +${wisdom}！`,
    };
  }

  /** 开辟或升阶五大洞天福地，并自动设为主洞天（享 1.5 倍灵效）。 */
  upgradeDongtian(id: 'qing' | 'zhu' | 'su' | 'xuan' | 'huang'): ActionResult {
    const s = this.state;
    if (s.zuo) return { ok: false, message: '此身已坐化。' };
    const cfg = DONGTIAN.find(c => c.id === id);
    if (!cfg) return { ok: false, message: '洞天方位有误。' };
    const lv = dtLv(s, id);
    if (lv >= 3) {
      s.dtMain = id;
      this.commit();
      return { ok: true, gold: true, message: `【${cfg.name}】已至三阶圆满，已奉为主洞天（灵效 ×1.5）！` };
    }
    const reqRank = cfg.unlock[lv];
    if (s.rank < reqRank) {
      return { ok: false, message: `开辟【${cfg.name}】第 ${lv + 1} 阶需踏入【${RANKS[reqRank]}】。` };
    }
    const cost = Math.max(200, Math.floor(needOf(s.rank) * (0.8 + lv * 0.6)));
    if (s.stone < cost) {
      return { ok: false, message: `开辟【${cfg.name}】第 ${lv + 1} 阶需灵石 ${GameEngine.formatNumber(cost)}。` };
    }
    s.stone -= cost;
    s.dt[id] = lv + 1;
    s.dtMain = id;
    this.commit();
    return { ok: true, gold: true, message: `洞天初开！【${cfg.name}】升至 ${s.dt[id]} 阶并奉为主洞天（灵效 ×1.5）！` };
  }

  /** 获取问心洞天谱摘要（心魔镜 + 五大洞天福地）。 */
  getDaoSanctumSummary(notice = ''): string {
    const s = this.state;
    const mirrorLine = s.legacy.gens <= 0
      ? '【照胆心魔镜】转世后开启，斩前世巅峰道影可获最高 +10% 永久修速'
      : `【照胆心魔镜】已斩 ${s.mirror.wins}/${MIRROR.winCap} 重（修速 +${Math.round(s.mirror.wins * MIRROR.winK * 100)}%）· 本世${s.mirror.done ? '已斩' : `待战(${GameEngine.formatNumber(mirrorPower(s))}战力)`}`;
    const mainId = dtMainId(s);
    const dtLines = DONGTIAN.map(c => {
      const lv = dtLv(s, c.id as keyof GameStateData['dt']);
      const tag = mainId === c.id && lv > 0 ? '★主' : '';
      const nextHint = lv >= 3 ? '圆满' : `需${RANKS[c.unlock[lv]]}`;
      const eff = Object.entries(dtEff(s, c.id as keyof GameStateData['dt']))
        .filter(([, v]) => v > 0)
        .map(([k, v]) => `${k}+${v}`)
        .join('/');
      return `· ${c.name}${tag} Lv.${lv}/3（${eff || nextHint}）`;
    }).join('\n');
    return `${mirrorLine}\n\n【五大洞天福地】（主洞天享 1.5 倍灵效）\n${dtLines}${notice ? `\n\n${notice}` : ''}`;
  }

  claimBounty(idx: number): ActionResult {
    ensureDay(this.state, this.now());
    const it = TOWN_BOUNTIES[idx];
    if (!it || this.state.townBountyDone[idx]) return { ok: false, message: '该悬赏已领取。' };
    if (this.state.zuo) return { ok: false, message: '此身已坐化，当入轮回。' };
    this.state.townBountyDone[idx] = true;
    this.state.stone += it.stone;
    this.state.stats.stoneEarned = (this.state.stats.stoneEarned || 0) + it.stone;
    if (it.exp) addActiveExp(this.state, it.exp, this.now());
    if (it.herb) this.state.herb += it.herb;
    this.commit();
    return { ok: true, gold: true, message: `悬赏完成，灵石 +${it.stone}。` };
  }

  drinkTea(): ActionResult {
    const s = this.state;
    ensureDay(s, this.now());
    if (s.townTeaDrank) return { ok: false, message: '今日已在松风茶肆品茗。' };
    s.townTeaDrank = true;
    const gain = addActiveExp(s, Math.max(expRate(s, this.now()) * 60, needOf(s.rank) * 0.01), this.now());
    this.commit();
    return { ok: true, gold: true, message: `品清虚云雾茶，修为 +${GameEngine.formatNumber(gain)}。` };
  }

  getMarketView(): MarketRow[] {
    return MarketSystem.view(this.state);
  }

  buyFromMarket(id: string): ActionResult {
    const r = MarketSystem.buy(this.state, id);
    return this.result(r.ok, r.message, r.ok);
  }

  sellToMarket(id: string): ActionResult {
    const r = MarketSystem.sell(this.state, id);
    return this.result(r.ok, r.message, r.ok);
  }

  /* ===== 历练、垫刀与轮回转世 ===== */

  huntBeast(): ActionResult {
    const r = HuntSystem.startStrongest(this.state, this.getTotalPower());
    if (!r.ok) return r;
    DailySystem.bump(this.state, 'train', 1, this.now());
    AdventureSystem.append(this.state, r.message);
    return this.result(true, r.message, true);
  }

  stopHunt(): ActionResult {
    const r = HuntSystem.stop(this.state);
    if (r.ok) AdventureSystem.append(this.state, r.message);
    return this.result(r.ok, r.message);
  }

  padTribulationFail(): ActionResult {
    const s = this.state;
    if (!this.isFree()) return { ok: false, message: '太虚引路尚未结束。' };
    if (s.rank > 8) return { ok: false, message: '淬炼只适用于炼气期。' };
    if (s.failBonus >= WISDOM.failCap) return { ok: false, message: '失败祝福已达三成上限。' };
    s.failBonus = Math.min(WISDOM.failCap, s.failBonus + WISDOM.failStep);
    const message = `道心淬炼，下次渡劫失败祝福 +${Math.round(s.failBonus * 100)}%。`;
    AdventureSystem.append(s, message);
    return this.result(true, message, true);
  }

  getExploreView(): ExploreView {
    const hunt = HuntSystem.view(this.state, this.getTotalPower());
    const fortuneMult = fortuneMultiplier(this.state);
    return {
      ...hunt,
      failBonus: this.state.failBonus,
      canPad: this.isFree() && !this.state.zuo && this.state.rank <= 8 && this.state.failBonus < WISDOM.failCap,
      fortuneMult,
      fortuneText: `气运机缘 ×${fortuneMult.toFixed(2)}`,
      logs: AdventureSystem.getLogs(this.state),
    };
  }

  getDailyView(): DailyOverview {
    return DailySystem.getOverview(this.state, this.now());
  }

  claimDailyTask(taskId: DailyTaskId): ActionResult {
    const r = DailySystem.claimTask(this.state, taskId, this.now());
    if (r.ok) this.commit();
    return { ok: r.ok, gold: r.ok, message: r.message };
  }

  claimDailyAllBonus(): ActionResult {
    const r = DailySystem.claimAllBonus(this.state, this.now());
    if (r.ok) this.commit();
    return { ok: r.ok, gold: r.ok, message: r.message };
  }

  getStoryDetail() {
    return StorySystem.view(this.state, this.now());
  }

  claimStory(): ActionResult {
    const now = this.now();
    const available = StorySystem.available(this.state, now);
    if (!available) return { ok: false, message: '当前章回尚未达到领取条件。' };
    const r = StorySystem.claim(this.state, available.node.id, now);
    if (r.status !== 'claimed') return { ok: false, message: '章回领取失败。' };
    this.commit();
    const rewards = r.rewards.map(x => `${x.name} +${x.n}`).join('、');
    return { ok: true, gold: true, message: `记下【${r.node?.name}】${rewards ? '，' + rewards : ''}。` };
  }

  getStoryView(): StoryView {
    const now = this.now();
    const story = StorySystem.view(this.state, now);
    const current = story.current;
    const life = this.lifecycle.getLifeView(this.state);
    const available = !!current?.canClaim;
    return {
      text: current
        ? `${current.chapter}\n【${current.node.name}】${current.node.text}\n\n${current.status === 'lock' ? '前章未记。' : current.canClaim ? '此段可记。' : current.node.hint || `进度 ${current.progressText}`}`
        : '五卷轮回录已尽，后续山河留待你亲自落笔。',
      lifeText: Number.isFinite(life.max) ? `寿元 ${life.left}/${life.max} 年 · 年庚 ${life.age}` : '仙寿无尽',
      lowLife: life.low,
      generation: this.state.gen,
      dao: this.state.dao,
      lifeProgress: Number.isFinite(life.max) ? Math.max(0, Math.min(1, life.left / life.max)) : 1,
      rankText: `${this.getRankName()} · 修为 ${Math.floor(this.state.exp)} / ${this.state.need}`,
      rankProgress: Math.max(0, Math.min(1, this.state.exp / this.state.need)),
      historyText: this.state.legacy.hist.length
        ? this.state.legacy.hist.slice(0, 3).map(h => `第${h.gen}世 · ${RANKS[h.rank] || '凡俗'} · ${h.age}年`).join('\n')
        : '尚无前世留痕。',
      relicText: this.state.legacy.relic ? `轮回遗物：${ITEMS[this.state.legacy.relic]?.n || this.state.legacy.relic}` : '轮回遗物：尚无',
      canClaim: available,
      claimText: current ? `记下 · ${current.node.name}` : '全卷已记',
      canSitOut: !this.state.zuo && life.on && Number.isFinite(life.max),
      canReincarnate: this.state.rank >= TOP_RANK || !!this.state.zuo,
    };
  }

  sitOut(): ActionResult {
    if (!this.lifecycle.getLifeView(this.state).on || !Number.isFinite(this.lifecycle.getLifeView(this.state).max)) {
      return { ok: false, message: '仙寿无尽，无需坐化。' };
    }
    if (!this.lifecycle.sitOut(this.state, this.now())) return { ok: false, message: '此身已经坐化。' };
    this.dialog = { ...EMPTY_DIALOG, options: [], topics: [] };
    this.commit();
    return { ok: true, gold: true, message: '你安然坐化，可选一件遗物带入下一世。' };
  }

  reincarnate(): ActionResult {
    const active = !this.state.zuo;
    const r = this.lifecycle.reincarnate(this.state, this.now(), active);
    if (!r.ok) {
      return { ok: false, message: r.reason === 'rank-too-low' ? '唯有飞升后方可主动转世。' : '此身尚未坐化。' };
    }
    this.battle.active = false;
    this.state.curTab = 'cave';
    this.dialog = { ...EMPTY_DIALOG, options: [], topics: [] };
    AdventureSystem.clear(this.state);
    AdventureSystem.append(this.state, `前世入册，开启第 ${r.generation} 世修行。`);
    this.commit();
    return {
      ok: true,
      gold: true,
      message: `开启第 ${r.generation} 世修行，灵根【${rootOf(this.state).name}】${r.relic ? `，遗物【${ITEMS[r.relic]?.n || r.relic}】已入袋` : ''}。`,
      modal: {
        stamp: '轮回转世',
        title: `开启第 ${r.generation} 世修行`,
        delta: `永久修炼 +${this.state.legacyPct}%${r.daoGain ? ` · 道韵 +${r.daoGain}` : ''}`,
        body: '前尘入册，法宝与产业归零。你带着一缕印记，再入人间。',
      },
    };
  }

  /* ===== 识人录与装备 ===== */

  private relationshipText(npcId: NpcId, result?: NpcActionResult): string {
    if (npcId === 'taixu') return '太虚真人 · 引路';
    const st = this.state.npcs[npcId];
    return `好感 ${st.rel} · 关系阶 ${st.stage} · 见闻 ${st.heard.length}/${npcId === 'stele' ? 5 : 6}${result?.relDelta != null ? ` · 本次 ${result.relDelta >= 0 ? '+' : ''}${result.relDelta}` : ''}`;
  }

  private applyNpcResult(npcId: NpcId, result: NpcActionResult): void {
    if (!result.ok) {
      this.dialog = { ...this.dialog, npcId, text: result.text.text };
      this.commit();
      return;
    }
    this.dialog = {
      npcId,
      text: result.text.text,
      options: result.options || [],
      topics: result.topics || [],
      event: result.event || null,
      selectedTopicId: result.topicId || null,
      relationshipText: this.relationshipText(npcId, result),
    };
    this.pollGuide();
    this.commit();
  }

  talkToNpc(npcId: NpcId): ActionResult {
    const r = NpcSystem.talk(this.state, npcId, this.now());
    this.applyNpcResult(npcId, r);
    return { ok: r.ok, message: r.text.text, gold: r.ok };
  }

  chooseNpcOption(npcId: NpcId, key: string): ActionResult {
    const r = NpcSystem.choose(this.state, npcId, key, this.now());
    if (r.ok && r.kind === 'first') {
      const next = NpcSystem.talk(this.state, npcId, this.now());
      this.dialog = {
        npcId,
        text: `${r.text.text}\n\n${next.text.text}`,
        options: next.options || [],
        topics: next.topics || [],
        event: next.event || null,
        selectedTopicId: null,
        relationshipText: this.relationshipText(npcId, r),
      };
      this.pollGuide();
      this.commit();
    } else {
      this.applyNpcResult(npcId, r);
    }
    return { ok: r.ok, message: r.text.text, gold: r.ok };
  }

  closeNpcDialog(): void {
    this.dialog = { ...EMPTY_DIALOG, options: [], topics: [] };
    this.commit();
  }

  selectNpcTopic(npcId: NpcId, topicId: string): void {
    const topic = this.dialog.topics.find(x => x.id === topicId);
    if (!topic) return;
    this.dialog = {
      ...this.dialog,
      text: topic.blockHint || topic.lockHint || topic.lines.map(x => x.text).join('\n'),
      options: topic.options,
      event: this.dialog.event,
      selectedTopicId: topicId,
    };
    this.commit();
  }

  activateNpcTopic(npcId: NpcId, topicId: string): ActionResult {
    const topic = this.dialog.topics.find(x => x.id === topicId);
    if (!topic) return { ok: false, message: '当前没有这个话题。' };
    if (!topic.available) {
      this.selectNpcTopic(npcId, topicId);
      return { ok: false, message: topic.blockHint || topic.lockHint || '这个话题尚未开启。' };
    }
    if (npcId === 'cuijiu') return this.chooseNpcOption(npcId, topic.key);
    this.selectNpcTopic(npcId, topicId);
    return { ok: true, message: topic.lines.map(x => x.text).join('\n') };
  }

  equipSlot(slot: EquipSlot): ActionResult {
    const r = EquipmentSystem.slotTap(this.state, slot);
    if (!r.ok) return { ok: false, message: '该槽位没有可穿戴装备。' };
    this.commit();
    return { ok: true, gold: true, message: `${r.delta >= 0 ? '战力 +' : '战力 '}${r.delta}。` };
  }

  getRoleView(): RoleView {
    const s = this.state;
    const equipped = (['weapon', 'armor', 'accessory'] as const).map(slot => {
      const id = s.equipment[slot];
      return `${slot === 'weapon' ? '兵器' : slot === 'armor' ? '护具' : '饰物'}：${id ? ITEMS[id]?.n || id : '空'}`;
    }).join('\n');
    const npcText = `太虚：${s.guide.done || s.guide.skipped ? '已引路' : '引路中'}\n沈碑：好感 ${s.npcs.stele.rel} · 见闻 ${s.npcs.stele.heard.length}/5\n崔九：${s.story.claimed['1-4'] ? `好感 ${s.npcs.cuijiu.rel} · 见闻 ${s.npcs.cuijiu.heard.length}/6` : '尚未结识'}`;
    const fates = s.fateIds
      .map(id => FATE_POOL.find(fate => fate.id === id))
      .filter((fate): fate is (typeof FATE_POOL)[number] => !!fate);
    const apt = calculateAptitudes(s.path, fates);
    return {
      bodyText: `${s.name} · ${this.getPathConfig().name}\n${this.getRankName()} · 灵根【${rootOf(s).name}】\n战力 ${GameEngine.formatNumber(this.getTotalPower())}\n丹田 ${Math.floor(s.exp)} / ${s.need}`,
      equipmentText: `本命法宝 +${s.weaponLv} · 祝福 ${s.weaponBless}/${BAL.enhanceBlessMax}\n${equipped}`,
      npcText,
      aptitudeText: `根骨 ${apt.root} · 悟性 ${apt.comprehension}\n气运 ${apt.fortune} · 道心 ${apt.mind}`,
      fateText: fates.length ? fates.map(fate => `${fate.name}（${fate.desc}）`).join('\n') : '尚无命格',
      npcUnread: NpcSystem.visitQueue(s).length > 0,
      taixuAvailable: true,
      steleAvailable: !s.zuo,
      cuijiuAvailable: !s.zuo && !!s.story.claimed['1-4'],
      dialog: {
        ...this.dialog,
        options: [...this.dialog.options],
        topics: this.dialog.topics.map(t => ({ ...t, options: [...t.options] })),
        event: this.dialog.event ? { ...this.dialog.event, options: [...this.dialog.event.options] } : null,
      },
    };
  }

  getBagCapacity(): number {
    return bagCapacity(this.state);
  }
}
