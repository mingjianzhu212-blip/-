import { BEASTS, BEAST_BY_ID, type BeastDefinition } from '../data/PetData';
import { ITEMS, RV4_MAT_BY_BEAST } from '../data/ItemData';
import { BAL, EGG_RATE, STAGE_NAMES, lifeStageOf, needOf } from '../data/ProgressionData';
import type { GameStateData } from './GameState';
import { AdventureSystem, fortuneEncounterRateMult, fortuneMultiplier, fortuneRareWeightMult } from './AdventureSystem';
import { InventorySystem } from './InventorySystem';
import { affixHuntMult } from './ProgressionMath';

export interface HuntView {
  summary: string;
  huntText: string;
  huntProgress: number;
  canHunt: boolean;
}

export interface HuntTickResult {
  changed: boolean;
  stopped: boolean;
  messages: string[];
}

export interface HuntStartResult {
  ok: boolean;
  message: string;
}

/** 旧 Web 自动猎妖纯核心；不包含已下线的妖踪浮片与信匣满溢托管。 */
export class HuntSystem {
  static killTime(beast: BeastDefinition, power: number): number {
    const ratio = power / beast.power;
    if (ratio < 1) return Infinity;
    return Math.max(1, Math.round(30 / ratio));
  }

  static strongest(state: GameStateData, power: number): BeastDefinition | null {
    let best: BeastDefinition | null = null;
    BEASTS.forEach(beast => {
      if (state.rank >= beast.rank && power >= beast.power && (!best || beast.power > best.power)) best = beast;
    });
    return best;
  }

  /** 获取当前境界与战力可狩猎的全部妖兽列表（按所需战力升序）。 */
  static availableBeasts(state: GameStateData, power: number): BeastDefinition[] {
    return BEASTS
      .filter(b => state.rank >= b.rank && power >= b.power)
      .sort((a, b) => a.power - b.power);
  }

  /** 在可狩猎妖兽（含普通妖兽与秘境 Boss）之间轮换锁定目标。 */
  static cycleTarget(state: GameStateData, power: number): HuntStartResult {
    const list = this.availableBeasts(state, power);
    if (list.length === 0) {
      return { ok: false, message: '暂无战力可敌的妖兽，先回洞府提升修为与法宝吧。' };
    }
    const curIdx = state.huntBeast ? list.findIndex(b => b.id === state.huntBeast) : -1;
    const next = list[(curIdx + 1) % list.length];
    state.huntBeast = next.id;
    state.huntProg = 0;
    const dropName = ITEMS[next.boss && next.bossDrop ? next.bossDrop : next.drop]?.n || next.drop;
    const tag = next.boss ? '【首领】' : '';
    return {
      ok: true,
      message: `已锁定猎场：${tag}【${next.name}】（主产：${dropName}）。`,
    };
  }

  static start(state: GameStateData, beastId: string, power: number): HuntStartResult {
    const beast = BEAST_BY_ID[beastId];
    if (!beast) return { ok: false, message: '妖兽有误，未开始猎杀。' };
    if (power < beast.power) return { ok: false, message: `战力不足，尚不能猎杀【${beast.name}】。` };
    state.huntBeast = beast.id;
    state.huntProg = 0;
    return { ok: true, message: `开始历练，狩猎【${beast.name}】。` };
  }

  static startStrongest(state: GameStateData, power: number): HuntStartResult {
    const beast = this.strongest(state, power);
    if (!beast) return { ok: false, message: '暂无战力可打的妖兽，先去修炼提升境界吧。' };
    return this.start(state, beast.id, power);
  }

  static stop(state: GameStateData): HuntStartResult {
    if (!state.huntBeast) return { ok: false, message: '当前并未猎杀。' };
    state.huntBeast = null;
    state.huntProg = 0;
    return { ok: true, message: '收功，结束历练。' };
  }

  static view(state: GameStateData, power: number): HuntView {
    const beast = state.huntBeast ? BEAST_BY_ID[state.huntBeast] : null;
    const strongest = this.strongest(state, power);
    const summary = `战力 ${Math.floor(power).toLocaleString('en-US')} · ${STAGE_NAMES[lifeStageOf(state.rank)]}`;
    if (!beast) {
      return {
        summary,
        huntText: strongest ? `尚未选猎场。一键最强可猎【${strongest.name}】。` : '尚无可用猎场。',
        huntProgress: 0,
        canHunt: !!strongest,
      };
    }
    const killTime = this.killTime(beast, power);
    return {
      summary,
      huntText: power < beast.power
        ? `战力不足，【${beast.name}】已自动停猎。`
        : `正在猎杀【${beast.name}】 · 每次约 ${killTime} 秒`,
      huntProgress: Number.isFinite(killTime) && killTime > 0
        ? Math.max(0, Math.min(1, state.huntProg / killTime))
        : 0,
      canHunt: true,
    };
  }

  static tick(
    state: GameStateData,
    seconds: number,
    power: number,
    random: () => number = Math.random,
  ): HuntTickResult {
    const empty = (): HuntTickResult => ({ changed: false, stopped: false, messages: [] });
    if (!state.huntBeast || !Number.isFinite(seconds) || seconds <= 0) return empty();
    const beast = BEAST_BY_ID[state.huntBeast];
    if (!beast) {
      state.huntBeast = null;
      state.huntProg = 0;
      return { changed: true, stopped: true, messages: ['猎场已失效，自动停猎。'] };
    }
    if (power < beast.power) {
      state.huntBeast = null;
      state.huntProg = 0;
      return { changed: true, stopped: true, messages: [`战力已不足以猎杀【${beast.name}】，自动停猎。`] };
    }

    state.huntProg += seconds * affixHuntMult(state);
    const killTime = this.killTime(beast, power);
    let killed = 0;
    while (state.huntProg >= killTime) {
      state.huntProg -= killTime;
      killed++;
    }
    if (killed <= 0) return { changed: true, stopped: false, messages: [] };

    const messages: string[] = [];
    let bossCount = 0;
    let added = 0;
    if (beast.boss && beast.bossDrop) {
      for (let i = 0; i < killed; i++) {
        const result = InventorySystem.add(state, beast.bossDrop, ITEMS[beast.bossDrop]?.n, 1);
        if (!result.ok) break;
        bossCount++;
      }
    }
    for (let i = 0; i < killed; i++) {
      const result = InventorySystem.add(state, beast.drop, ITEMS[beast.drop]?.n, 1);
      if (!result.ok) break;
      added++;
    }

    let eggsGot = 0;
    const fortune = fortuneMultiplier(state);
    const encounterMult = fortuneEncounterRateMult(state);
    const rareMult = fortuneRareWeightMult(state);
    const fortuneBonusRate = Math.max(0, fortune - 1);
    if (!beast.boss) {
      const rate = Math.min(1, (EGG_RATE[beast.tier as keyof typeof EGG_RATE] || 0.05) * encounterMult);
      for (let i = 0; i < killed && state.eggs.length < BAL.petEggMax; i++) {
        if (random() < rate) {
          state.eggs.push(beast.id);
          eggsGot++;
        }
      }
    }

    let first = false;
    if (beast.boss && !state.bossKilled[beast.id]) {
      state.bossKilled[beast.id] = 1;
      first = true;
    }

    // 专属料可入包；当前 Cocos 独立存档无信匣与万兽谱发现账，不伪造 mail/found。
    const rv4 = RV4_MAT_BY_BEAST[beast.id];
    let rv4Got = 0;
    if (rv4) {
      for (let i = 0; i < killed; i++) {
        if (random() >= Math.min(1, rv4.rate * rareMult)) continue;
        const result = InventorySystem.add(state, rv4.id, rv4.n, 1);
        if (result.ok) rv4Got++;
      }
    }

    let fortuneGot = 0;
    if (fortuneBonusRate > 0) {
      for (let i = 0; i < killed; i++) {
        if (random() >= fortuneBonusRate) continue;
        const id = beast.boss && beast.bossDrop ? beast.bossDrop : beast.drop;
        if (InventorySystem.add(state, id, ITEMS[id]?.n, 1).ok) fortuneGot++;
      }
    }

    let stopped = false;
    if (added > 0 || bossCount > 0) {
      state.stats.hunt = (state.stats.hunt || 0) + killed;
      if (bossCount > 0) {
        messages.push(`猎杀【${beast.name}】×${killed}，稀有料【${ITEMS[beast.bossDrop!]?.n || beast.bossDrop}】×${bossCount}。`);
      } else {
        messages.push(`猎杀【${beast.name}】×${added}，【${ITEMS[beast.drop]?.n || beast.drop}】×${added}。`);
      }
    } else {
      state.huntBeast = null;
      state.huntProg = 0;
      stopped = true;
      messages.push('背包满了，妖兽材料放不下，自动停猎。');
    }

    if (first) {
      const bonus = needOf(state.rank) * 5;
      state.stone += bonus;
      state.stats.stoneEarned = (state.stats.stoneEarned || 0) + bonus;
      messages.push(`首次击杀【${beast.name}】，灵石 +${bonus}。`);
      if (state.eggs.length < BAL.petEggMax) {
        state.eggs.push(beast.id);
        eggsGot++;
      }
    }
    if (rv4Got > 0) messages.push(`拾得专属料【${rv4.n}】×${rv4Got}。`);
    if (fortuneGot > 0) messages.push(`福缘加持，额外拾得材料 ×${fortuneGot}。`);
    if (eggsGot > 0) messages.push(`拾得【${beast.name}】妖兽蛋 ×${eggsGot}。`);
    return { changed: true, stopped, messages };
  }
}
