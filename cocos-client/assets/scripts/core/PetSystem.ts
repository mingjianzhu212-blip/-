import type { GameStateData, PetState } from './GameState';
import {
  BEAST_BY_ID, PET_APT_LINES, PET_APT_NAMES, PET_FEED_STONE, PET_LEVEL_STEP,
  PET_RATE, PET_TOTAL_CAP, type BeastDefinition,
} from '../data/PetData';
import {
  BAL, BREAK_TIERS, POW_K, breakTierOf, needOf,
} from '../data/ProgressionData';

export interface PetAptitude {
  grade: number;
  name: string;
  score: number;
  lines: string[];
  tier: number;
  lv: number;
  beast: BeastDefinition;
}
export interface PetFailure {
  ok: false;
  reason: 'missing-egg' | 'invalid-egg' | 'pet-slots-full' | 'not-enough-stone' |
    'missing-pet' | 'max-level' | 'not-enough-herb' | 'max-slots';
}
export interface HatchResult {
  ok: true;
  bid: string;
  pet: PetState;
  cost: number;
  power: number;
  before: number;
  after: number;
  delta: number;
}
export interface FeedResult {
  ok: true;
  bid: string;
  herbCost: number;
  stoneCost: number;
  expGain: number;
  levelUps: number;
  before: number;
  after: number;
  delta: number;
}
export interface ReleaseResult {
  ok: true;
  pet: PetState;
  before: number;
  after: number;
  delta: number;
}
export interface PetSlotResult {
  ok: true;
  cost: number;
  slots: number;
}

const DAY_RESET_HOUR = 8;
const zeroDayDec = () => ({ res: 0, risk: 0, grow: 0, social: 0 });

function dayNo(value: string): number {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value == null ? '' : value));
  return match ? ((+match[1]) * 10000 + (+match[2]) * 100 + (+match[3])) : 0;
}

function todayKeyAt(ts: number): string {
  const date = new Date(Number(ts) - DAY_RESET_HOUR * 3600 * 1000);
  const pad = (n: number): string => (n < 10 ? '0' : '') + n;
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

function todayNoAt(ts: number): number {
  const date = new Date(Number(ts) - DAY_RESET_HOUR * 3600 * 1000);
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

function eggBid(egg: unknown): string {
  if (typeof egg === 'string') return egg;
  if (egg && typeof egg === 'object') {
    const bid = (egg as { bid?: unknown }).bid;
    return typeof bid === 'string' ? bid : '';
  }
  return '';
}

/** 灵兽孵化、自动参战、喂养升级、放生与槽位购买。 */
export class PetSystem {
  static expNeed(level: number): number {
    return BAL.petExpBase * level;
  }

  static hatchCost(state: GameStateData): number {
    return Math.floor(needOf(state.rank) * BAL.petHatchK);
  }

  static feedStoneCost(state: GameStateData): number {
    const index = BREAK_TIERS.indexOf(breakTierOf(state.rank));
    return PET_FEED_STONE[Math.max(0, Math.min(PET_FEED_STONE.length - 1, index))];
  }

  static powerOf(pet: PetState): number {
    const beast = BEAST_BY_ID[pet.bid];
    if (!beast) return 0;
    const level = pet.lv || 1;
    const rate = PET_RATE[(beast.tier | 0) - 1] || PET_RATE[0];
    return Math.floor(beast.power * rate * (1 + PET_LEVEL_STEP * level));
  }

  static totalPower(state: GameStateData): number {
    const sum = state.pets.reduce((total, pet) => total + this.powerOf(pet), 0);
    const cap = Math.floor(PET_TOTAL_CAP * 10 * POW_K * Math.pow(1.5, state.rank));
    return Math.min(sum, cap);
  }

  /** 旧版没有单只开关：已孵化灵兽全部自动参战。 */
  static getBattlePets(state: GameStateData): PetState[] {
    return [...state.pets];
  }

  static isDeployed(state: GameStateData, index: number): boolean {
    return index >= 0 && index < state.pets.length;
  }

  static hatch(state: GameStateData, index: number): HatchResult | PetFailure {
    const egg = state.eggs[index];
    if (!egg) return { ok: false, reason: 'missing-egg' };
    const bid = eggBid(egg);
    if (!bid) return { ok: false, reason: 'invalid-egg' };
    if (state.pets.length >= state.petSlots) return { ok: false, reason: 'pet-slots-full' };
    const cost = this.hatchCost(state);
    if (state.stone < cost) return { ok: false, reason: 'not-enough-stone' };

    const before = this.totalPower(state);
    state.stone -= cost;
    state.eggs.splice(index, 1);
    const pet: PetState = { bid, lv: 1, exp: 0 };
    state.pets.push(pet);
    state.petOut = state.pets.length > 0;
    const after = this.totalPower(state);
    return { ok: true, bid, pet, cost, power: this.powerOf(pet), before, after, delta: after - before };
  }

  static feed(state: GameStateData, index: number, now = Date.now()): FeedResult | PetFailure {
    const pet = state.pets[index];
    if (!pet) return { ok: false, reason: 'missing-pet' };
    if (pet.lv >= BAL.petMaxLv) return { ok: false, reason: 'max-level' };
    const herbCost = BAL.petFeedHerb;
    const stoneCost = this.feedStoneCost(state);
    if (state.herb < herbCost) return { ok: false, reason: 'not-enough-herb' };
    if (state.stone < stoneCost) return { ok: false, reason: 'not-enough-stone' };

    const before = this.totalPower(state);
    state.herb -= herbCost;
    state.stone -= stoneCost;
    pet.exp += BAL.petExpPerFeed;
    let levelUps = 0;
    while (pet.exp >= this.expNeed(pet.lv) && pet.lv < BAL.petMaxLv) {
      pet.exp -= this.expNeed(pet.lv);
      pet.lv++;
      levelUps++;
    }
    this.markDayDec(state, 'grow', now);
    const after = this.totalPower(state);
    return {
      ok: true, bid: pet.bid, herbCost, stoneCost, expGain: BAL.petExpPerFeed, levelUps,
      before, after, delta: after - before,
    };
  }

  static release(state: GameStateData, index: number): ReleaseResult | PetFailure {
    const pet = state.pets[index];
    if (!pet) return { ok: false, reason: 'missing-pet' };
    const before = this.totalPower(state);
    state.pets.splice(index, 1);
    state.petOut = state.pets.length > 0;
    const after = this.totalPower(state);
    return { ok: true, pet, before, after, delta: after - before };
  }

  static buySlot(state: GameStateData): PetSlotResult | PetFailure {
    const slots = state.petSlots;
    if (slots >= BAL.petMaxSlots) return { ok: false, reason: 'max-slots' };
    const cost = Math.floor(needOf(state.rank) * BAL.petSlotCost[slots - 1]);
    if (state.stone < cost) return { ok: false, reason: 'not-enough-stone' };
    state.stone -= cost;
    state.petSlots += 1;
    return { ok: true, cost, slots: state.petSlots };
  }

  static aptitude(pet: PetState): PetAptitude | null {
    const beast = pet && BEAST_BY_ID[pet.bid];
    if (!beast) return null;
    const level = Math.max(1, pet.lv | 0);
    const tier = beast.tier | 0;
    const score = (tier - 1) * 2 + Math.floor((level - 1) / 6);
    const grade = score >= 10 ? 4 : score >= 8 ? 3 : score >= 6 ? 2 : score >= 4 ? 1 : 0;
    return { grade, name: PET_APT_NAMES[grade], score, lines: PET_APT_LINES[grade], tier, lv: level, beast };
  }

  /** 旧版每日决策：当地 08:00 翻篇；喂食成功记 grow=1。 */
  static markDayDec(state: GameStateData, key: 'res' | 'risk' | 'grow' | 'social', now = Date.now()): void {
    if (['res', 'risk', 'grow', 'social'].indexOf(key) < 0) return;
    this.ensureDay(state, now);
    const dec = state.day.dec;
    if (dec[key] !== 1) dec[key] = 1;
  }

  private static ensureDay(state: GameStateData, now: number): void {
    if (!state.day || typeof state.day !== 'object' || Array.isArray(state.day)) {
      state.day = { key: '', expGain: 0, sweepExp: 0, dec: zeroDayDec() };
    }
    const dec = state.day.dec;
    if (!dec || typeof dec !== 'object' || Array.isArray(dec)) state.day.dec = zeroDayDec();
    else (['res', 'risk', 'grow', 'social'] as const).forEach(k => {
      if (state.day.dec[k] !== 1) state.day.dec[k] = 0;
    });
    if (dayNo(state.day.key) < todayNoAt(now)) {
      state.day = { key: todayKeyAt(now), expGain: 0, sweepExp: 0, dec: zeroDayDec() };
    } else if (!state.day.key) {
      state.day.key = todayKeyAt(now);
    }
  }
}
