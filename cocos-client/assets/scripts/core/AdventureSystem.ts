import { FATE_POOL } from '../data/GameConfigs';
import type { GameStateData } from './GameState';
import { hasFate } from './ProgressionMath';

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
}
