import { FATE_POOL } from '../data/GameConfigs';
import { ITEMS } from '../data/ItemData';
import { needOf } from '../data/ProgressionData';
import type { GameStateData } from './GameState';
import { InventorySystem } from './InventorySystem';
import { addActiveExp, hasFate, wisdomGainAt } from './ProgressionMath';

export const ADVENTURE_LOG_LIMIT = 30;
/** 「福缘深厚」(f4) 历练奇遇触发率与稀有事件权重乘算加成（P1 定稿值）。 */
export const FORTUNE_ENCOUNTER_RATE_BONUS = 0.15;
export const FORTUNE_RARE_WEIGHT_BONUS = 0.20;
const logs = new WeakMap<GameStateData, string[]>();

/** 福缘词条基础气运掉落倍率（兼容既有 bonus[1] = +12%）。 */
export function fortuneMultiplier(state: GameStateData): number {
  if (!hasFate(state, 'f4')) return 1;
  const fate = FATE_POOL.find(item => item.id === 'f4');
  return 1 + (fate?.bonus[1] ?? 0) / 100;
}

/** 福缘深厚：历练奇遇触发率乘算加成（+15%，重复槽位不叠乘）。 */
export function fortuneEncounterRateMult(state: GameStateData): number {
  return hasFate(state, 'f4') ? 1 + FORTUNE_ENCOUNTER_RATE_BONUS : 1;
}

/** 福缘深厚：高阶/稀有奇遇事件权重乘算加成（+20%，重复槽位不叠乘）。 */
export function fortuneRareWeightMult(state: GameStateData): number {
  return hasFate(state, 'f4') ? 1 + FORTUNE_RARE_WEIGHT_BONUS : 1;
}

export interface EncounterRollResult {
  triggered: boolean;
  isRare: boolean;
  effectiveRate: number;
  effectiveRareWeight: number;
}

/** 会话内奇遇日志：不写入旧存档结构，最多保留最近 30 条。 */
export class AdventureSystem {
  static append(state: GameStateData, message: string): void {
    const text = message.trim();
    if (!text) return;
    const current = logs.get(state) ?? [];
    current.push(text);
    if (current.length > ADVENTURE_LOG_LIMIT) current.splice(0, current.length - ADVENTURE_LOG_LIMIT);
    logs.set(state, current);
  }

  static appendMany(state: GameStateData, messages: readonly string[]): void {
    messages.forEach(message => this.append(state, message));
  }

  static getLogs(state: GameStateData): string[] {
    return [...(logs.get(state) ?? [])];
  }

  static clear(state: GameStateData): void {
    logs.delete(state);
  }

  /**
   * 历练奇遇判定：应用「福缘深厚」触发率 +15% 与稀有事件权重 +20% 乘算加成。
   * @param baseRate 基础触发率 [0, 1]
   * @param baseRareWeight 基础稀有事件权重（相对于总权重 totalWeight，默认 1）
   */
  static rollEncounter(
    state: GameStateData,
    baseRate: number,
    baseRareWeight: number,
    random: () => number = Math.random,
    baseNormalWeight = 1,
  ): EncounterRollResult {
    const safeRate = Math.max(0, Math.min(1, Number(baseRate) || 0));
    const safeRare = Math.max(0, Number(baseRareWeight) || 0);
    const safeNormal = Math.max(0, Number(baseNormalWeight) || 0);
    const effectiveRate = Math.min(1, safeRate * fortuneEncounterRateMult(state));
    const effectiveRareWeight = safeRare * fortuneRareWeightMult(state);
    const triggered = random() < effectiveRate;
    if (!triggered) {
      return { triggered: false, isRare: false, effectiveRate, effectiveRareWeight };
    }
    const totalWeight = safeNormal + effectiveRareWeight;
    const isRare = totalWeight > 0 && effectiveRareWeight > 0 && random() * totalWeight < effectiveRareWeight;
    return { triggered: true, isRare, effectiveRate, effectiveRareWeight };
  }

  /**
   * 云渊秘境山水奇遇结算（含 5 项寻常机缘 + 3 项天机奇遇，受「福缘深厚」双重加成）。
   */
  static triggerWildEncounter(
    state: GameStateData,
    baseRate = 0.65,
    random: () => number = Math.random,
    now = Date.now(),
  ): { triggered: boolean; rare: boolean; message: string } {
    const roll = this.rollEncounter(state, baseRate, 0.25, random, 1);
    if (!roll.triggered) {
      const miss = '云雾深锁，行遍三岭未遇异象，唯闻松涛入怀。';
      this.append(state, miss);
      return { triggered: false, rare: false, message: miss };
    }

    const baseNeed = Math.max(20, needOf(state.rank));
    if (roll.isRare) {
      const idx = Math.min(2, Math.floor(random() * 3));
      if (idx === 0) {
        const added = InventorySystem.add(state, 'dan1', ITEMS.dan1?.n ?? '下品破境丹', 1);
        const stone = Math.max(30, Math.floor(baseNeed * 0.45));
        if (!added.ok) state.stone += stone;
        const msg = added.ok
          ? '【天机奇遇】古修丹室余温尚存，拾得【下品破境丹】×1！'
          : `【天机奇遇】古修石匣化灵，折得灵石 +${stone}！`;
        this.append(state, msg);
        return { triggered: true, rare: true, message: msg };
      }
      if (idx === 1) {
        const expGain = Math.max(10, Math.floor(addActiveExp(state, baseNeed * 0.28, now)));
        const wisdom = wisdomGainAt(state, 18);
        state.wisdom += wisdom;
        const msg = `【天机奇遇】绝壁残剑铮鸣，静观半日顿悟，修为 +${expGain}，悟道 +${wisdom}！`;
        this.append(state, msg);
        return { triggered: true, rare: true, message: msg };
      }
      const stone = Math.max(50, Math.floor(baseNeed * 0.6));
      state.stone += stone;
      state.herb += 3;
      const msg = `【天机奇遇】偶遇灵狐引路入幽谷，获灵石 +${stone}、青灵草 ×3！`;
      this.append(state, msg);
      return { triggered: true, rare: true, message: msg };
    }

    const idx = Math.min(4, Math.floor(random() * 5));
    let msg = '';
    if (idx === 0) {
      state.herb += 2;
      msg = '【山水机缘】溪畔云雾凝露，采得青灵草 ×2。';
    } else if (idx === 1) {
      state.ore += 2;
      msg = '【山水机缘】寒潭石缝微光闪烁，掘得玄铁矿 ×2。';
    } else if (idx === 2) {
      const expGain = Math.max(6, Math.floor(addActiveExp(state, baseNeed * 0.14, now)));
      msg = `【山水机缘】古松下饮一掬灵泉，修为 +${expGain}。`;
    } else if (idx === 3) {
      const stone = Math.max(20, Math.floor(baseNeed * 0.25));
      state.stone += stone;
      msg = `【山水机缘】破败山神庙拾得散修遗囊，灵石 +${stone}。`;
    } else {
      const wisdom = wisdomGainAt(state, 8);
      state.wisdom += wisdom;
      msg = `【山水机缘】摩挲断崖古碑残纹，悟道 +${wisdom}。`;
    }
    this.append(state, msg);
    return { triggered: true, rare: false, message: msg };
  }
}
