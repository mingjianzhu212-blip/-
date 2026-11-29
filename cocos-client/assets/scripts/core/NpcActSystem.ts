import type { NpcActState, NpcState } from './GameState';
import {
  NPC_ACT_DAILY_MAX,
  NPC_ACT_TEXTS,
  NPC_IDLE_MS,
  NPC_MAJOR_RANKS,
  NpcContext,
  fillNpcText,
} from '../data/NpcData';

export interface NpcActDescriptor {
  id: string;
  kind: 'reborn' | 'break' | 'idle';
  channel: 'visit' | 'meet';
  text: string;
}

const finite = (value: unknown, fallback = 0): number => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

export class NpcActSystem {
  static tierOf(rank: number): number {
    let tier = 0;
    const value = Math.floor(finite(rank, 0));
    for (let i = 0; i < NPC_MAJOR_RANKS.length; i++) {
      if (value >= NPC_MAJOR_RANKS[i]) tier = i;
    }
    return tier;
  }

  static quotaUsed(act: NpcActState, ctx: NpcContext): boolean {
    return !!(act && typeof act === 'object' && act.day && ctx.dayKey && act.day === ctx.dayKey && (act.n | 0) >= NPC_ACT_DAILY_MAX);
  }

  static pick(st: NpcState, ctx: NpcContext, act: NpcActState): NpcActDescriptor | null {
    if (!st || typeof st !== 'object' || !ctx || this.quotaUsed(act, ctx)) return null;
    if (((ctx.gens || 0) | 0) > (st.seenGens | 0)) {
      return { id: 'stele.act.reborn', kind: 'reborn', channel: 'visit', text: fillNpcText(NPC_ACT_TEXTS.reborn, ctx) };
    }
    const last = st.cur && typeof st.cur.lastRank === 'number' ? st.cur.lastRank | 0 : 0;
    const rank = typeof ctx.rank === 'number' ? ctx.rank | 0 : 0;
    if (this.tierOf(rank) > this.tierOf(last)) {
      return { id: 'stele.act.break', kind: 'break', channel: 'visit', text: fillNpcText(NPC_ACT_TEXTS.break, ctx) };
    }
    const now = typeof ctx.now === 'number' ? ctx.now : 0;
    if (st.lastSeen > 0 && now - st.lastSeen > NPC_IDLE_MS && now - (st.nudgeAt || 0) > NPC_IDLE_MS) {
      return { id: 'stele.act.idle', kind: 'idle', channel: 'meet', text: NPC_ACT_TEXTS.idle };
    }
    return null;
  }

  static mark(st: NpcState, act: NpcActState, descriptor: NpcActDescriptor, ctx: NpcContext): boolean {
    if (!st || !descriptor || !ctx) return false;
    if (descriptor.kind === 'reborn') st.seenGens = (ctx.gens || 0) | 0;
    else if (descriptor.kind === 'break') {
      if (!st.cur || typeof st.cur !== 'object') st.cur = {};
      st.cur.lastRank = (ctx.rank || 0) | 0;
    } else if (descriptor.kind === 'idle') st.nudgeAt = ctx.now || 0;
    else return false;
    if (act && typeof act === 'object') {
      if (act.day !== (ctx.dayKey || '')) {
        act.day = ctx.dayKey || '';
        act.n = 0;
      }
      act.n = (act.n | 0) + 1;
    }
    return true;
  }
}
