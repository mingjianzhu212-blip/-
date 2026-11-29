import type { NpcState } from '../core/GameState';
import { NPC_LIST_CAP, NpcContext, NpcTriTopic } from './NpcData';

export type NpcTriState = 'new' | 'talked' | 'expired';

export interface NpcTriPick {
  kind: NpcTriState;
  text: string;
  mark: boolean;
}

/** FNV-1a 32-bit，与旧 npc.js/npc_tri.js 的确定性散列一致。 */
export function npcHash(value: unknown): number {
  const str = String(value == null ? '' : value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = (hash + ((hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24))) >>> 0;
  }
  return hash >>> 0;
}

export class NpcTri {
  static stateOf(topic: NpcTriTopic | null | undefined, st: NpcState | null | undefined, ctx: NpcContext = {}): NpcTriState {
    if (!topic?.id || !st) return 'new';
    const heard = Array.isArray(st.heard) ? st.heard : [];
    if (!heard.includes(topic.id)) return 'new';
    const expired = topic.expired;
    if (expired?.cond) {
      let hit = false;
      try {
        hit = !!expired.cond(st, ctx);
      } catch {
        hit = false;
      }
      const told = Array.isArray(st.told) ? st.told : [];
      if (hit && !told.includes(topic.id)) return 'expired';
    }
    return 'talked';
  }

  static pick(
    topic: NpcTriTopic | null | undefined,
    st: NpcState | null | undefined,
    ctx: NpcContext = {},
    optionReply: string | null = null,
  ): NpcTriPick {
    if (!topic) return { kind: 'new', text: optionReply || '', mark: false };
    const kind = this.stateOf(topic, st, ctx);
    if (kind === 'new') {
      return { kind, text: optionReply != null ? optionReply : (topic.firstText || ''), mark: false };
    }
    if (kind === 'expired') {
      return { kind, text: String(topic.expired?.text || ''), mark: true };
    }
    const pool = Array.isArray(topic.repeat) ? topic.repeat : [];
    if (!pool.length) return { kind, text: optionReply || '', mark: false };
    const talk = st?.cur && typeof st.cur.talk === 'number' ? st.cur.talk : 0;
    const index = (talk + npcHash(topic.id)) % pool.length;
    return { kind, text: String(pool[index] || ''), mark: false };
  }

  static markTold(st: NpcState, id: string): boolean {
    if (!st || typeof st !== 'object' || typeof id !== 'string' || !id) return false;
    if (!Array.isArray(st.told)) st.told = [];
    if (st.told.includes(id)) return false;
    st.told.push(id);
    if (st.told.length > NPC_LIST_CAP) st.told = st.told.slice(-NPC_LIST_CAP);
    return true;
  }
}
