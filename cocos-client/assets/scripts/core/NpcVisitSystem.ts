import type { GameStateData, NpcVisitEntry } from './GameState';
import { NPC_VISIT_MAX } from '../data/NpcData';

export interface NpcVisitPushResult {
  ok: boolean;
  msg?: string;
  dup: boolean;
  count: number;
  /** 队列已进入主存档内存状态，持久化由主存档统一负责。 */
  persisted: true;
}

export interface NpcVisitClearResult {
  ok: true;
  removed: number;
  persisted: true;
}

const copy = (entry: NpcVisitEntry): NpcVisitEntry => ({ npc: entry.npc, id: entry.id, text: entry.text, ts: entry.ts });
const finite = (value: unknown, fallback = 0): number => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};
const nonEmpty = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

export class NpcVisitSystem {
  static push(state: GameStateData, npc: string, id: string, text: string, now?: number): NpcVisitPushResult {
    if (!nonEmpty(npc)) return { ok: false, msg: 'npc 必须是非空字符串', dup: false, count: state.npcVisit.q.length, persisted: true };
    if (!nonEmpty(id)) return { ok: false, msg: 'id 必须是非空字符串', dup: false, count: state.npcVisit.q.length, persisted: true };
    if (!nonEmpty(text)) return { ok: false, msg: 'text 必须是非空字符串', dup: false, count: state.npcVisit.q.length, persisted: true };
    if (now !== undefined && !Number.isFinite(now)) {
      return { ok: false, msg: 'now 必须是有限数', dup: false, count: state.npcVisit.q.length, persisted: true };
    }
    const cleanNpc = npc.trim();
    const cleanId = id.trim();
    const cleanText = text.trim();
    if (state.npcVisit.q.some(entry => entry.npc === cleanNpc && entry.id === cleanId)) {
      return { ok: true, dup: true, count: state.npcVisit.q.length, persisted: true };
    }
    const timestamp = now === undefined ? Date.now() : now;
    state.npcVisit.q.push({ npc: cleanNpc, id: cleanId, text: cleanText, ts: timestamp });
    while (state.npcVisit.q.length > NPC_VISIT_MAX) state.npcVisit.q.shift();
    return { ok: true, dup: false, count: state.npcVisit.q.length, persisted: true };
  }

  static pending(state: GameStateData, npc?: string): NpcVisitEntry[] {
    if (npc !== undefined && typeof npc !== 'string') return [];
    return state.npcVisit.q.filter(entry => npc === undefined || entry.npc === npc).map(copy);
  }

  static take(state: GameStateData, npc?: string): NpcVisitEntry[] {
    if (npc !== undefined && typeof npc !== 'string') return [];
    const taken: NpcVisitEntry[] = [];
    const kept: NpcVisitEntry[] = [];
    for (const entry of state.npcVisit.q) {
      if (npc === undefined || entry.npc === npc) taken.push(copy(entry));
      else kept.push(entry);
    }
    if (taken.length) state.npcVisit.q = kept;
    return taken;
  }

  static clear(state: GameStateData, npc?: string): NpcVisitClearResult {
    if (npc !== undefined && typeof npc !== 'string') return { ok: true, removed: 0, persisted: true };
    const before = state.npcVisit.q.length;
    state.npcVisit.q = npc === undefined ? [] : state.npcVisit.q.filter(entry => entry.npc !== npc);
    return { ok: true, removed: before - state.npcVisit.q.length, persisted: true };
  }

  static sanitize(state: GameStateData): boolean {
    if (!state.npcVisit || !Array.isArray(state.npcVisit.q)) {
      state.npcVisit = { q: [] };
      return true;
    }
    const seen = new Set<string>();
    const clean: NpcVisitEntry[] = [];
    let changed = false;
    for (const entry of state.npcVisit.q) {
      if (!entry || typeof entry !== 'object' || !nonEmpty(entry.npc) || !nonEmpty(entry.id) || !nonEmpty(entry.text) || !Number.isFinite(entry.ts)) {
        changed = true;
        continue;
      }
      const npc = entry.npc.trim();
      const id = entry.id.trim();
      const text = entry.text.trim();
      const key = npc + '\u0000' + id;
      if (seen.has(key)) {
        changed = true;
        continue;
      }
      seen.add(key);
      if (npc !== entry.npc || id !== entry.id || text !== entry.text) changed = true;
      clean.push({ npc, id, text, ts: finite(entry.ts) });
    }
    if (clean.length !== state.npcVisit.q.length) changed = true;
    if (clean.length > NPC_VISIT_MAX) {
      clean.splice(0, clean.length - NPC_VISIT_MAX);
      changed = true;
    }
    if (changed) state.npcVisit.q = clean;
    return changed;
  }
}
