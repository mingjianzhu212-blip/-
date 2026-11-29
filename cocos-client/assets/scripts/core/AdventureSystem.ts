import { FATE_POOL } from '../data/GameConfigs';
import type { GameStateData } from './GameState';
import { hasFate } from './ProgressionMath';

export const ADVENTURE_LOG_LIMIT = 30;
const logs = new WeakMap<GameStateData, string[]>();

/** 福缘词条已给出气运 +12；历练掉落沿用该既有数值，不新增平衡常数。 */
export function fortuneMultiplier(state: GameStateData): number {
  if (!hasFate(state, 'f4')) return 1;
  const fate = FATE_POOL.find(item => item.id === 'f4');
  return 1 + (fate?.bonus[1] ?? 0) / 100;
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
}
