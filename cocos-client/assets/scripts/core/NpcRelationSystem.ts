import type { NpcAttitude, NpcQuest, NpcState } from './GameState';
import {
  NPC_DAY_MS,
  NPC_LIST_CAP,
  NPC_REL_MAX,
  NPC_REL_MIN,
  NPC_REL_QUESTS,
  NPC_STAGE_MAX,
  NpcAttitudeKind,
  NpcContext,
  NpcRuntimeKind,
  NpcRelationEvent,
  NpcRelationEventConfig,
} from '../data/NpcData';

export interface NpcQuestTickResult {
  done: string[];
  failed: string[];
}

export interface NpcRelationEventResult {
  eventId: string;
  optionId: string;
  text: string;
  kind: NpcAttitudeKind;
  relDelta: number;
  stageChanged: boolean;
  questOpened: string | null;
  seclusionDays: number;
}

const has = (values: unknown, id: string): boolean => Array.isArray(values) && values.includes(id);
const finite = (value: unknown, fallback = 0): number => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};
const clampInt = (value: unknown, min: number, max: number, fallback = min): number =>
  Math.max(min, Math.min(max, Math.floor(finite(value, fallback))));
const nowOf = (ctx: NpcContext | undefined): number => {
  const now = finite(ctx?.now, 0);
  return now > 0 ? Math.floor(now) : Date.now();
};

function ensureObject(st: NpcState, key: 'attitude' | 'cur'): Record<string, number> {
  const value = st[key];
  if (!value || typeof value !== 'object' || Array.isArray(value)) st[key] = {} as never;
  return st[key] as unknown as Record<string, number>;
}

export class NpcRelationSystem {
  static relFloor(rel: number): number {
    const value = finite(rel, 0);
    if (value >= 60) return 3;
    if (value >= 30) return 2;
    if (value >= 15) return 1;
    return 0;
  }

  static setStage(st: NpcState, stage: number): boolean {
    if (!st || typeof st !== 'object') return false;
    const current = clampInt(st.stage, 0, NPC_STAGE_MAX, 0);
    const next = Math.max(0, Math.min(NPC_STAGE_MAX, Math.floor(finite(stage, 0))));
    if (next <= current) return false;
    st.stage = next;
    return true;
  }

  static migrateStage(st: NpcState): boolean {
    if (!st || typeof st !== 'object') return false;
    return this.setStage(st, this.relFloor(st.rel));
  }

  static addRel(st: NpcState, delta: number): number {
    if (!st || typeof st !== 'object') return 0;
    const before = finite(st.rel, 0);
    st.rel = Math.max(NPC_REL_MIN, Math.min(NPC_REL_MAX, before + finite(delta, 0)));
    return st.rel - before;
  }

  private static mark(st: NpcState, id: string): void {
    if (!Array.isArray(st.events)) st.events = [];
    if (!st.events.includes(id)) {
      st.events.push(id);
      if (st.events.length > NPC_LIST_CAP) st.events = st.events.slice(-NPC_LIST_CAP);
    }
  }

  static isTrustBroken(st: NpcState): boolean {
    return has(st?.events, 'trust_broken');
  }

  static milestone(st: NpcState, kind: 'trust' | 'open' | 'cost', _ctx: NpcContext = {}): boolean {
    if (!st || typeof st !== 'object') return false;
    const attitude = ensureObject(st, 'attitude');
    if (kind === 'trust') {
      const trust = clampInt((st.trust || 0) + 1, 0, 3, 0);
      st.trust = trust;
      return this.setStage(st, Math.min(3, 1 + trust));
    }
    if (kind === 'open') {
      attitude.open = clampInt((attitude.open | 0) + 1, 0, 99, 0);
      if (attitude.open % 2 === 0) {
        return this.setStage(st, Math.min(3, (st.stage | 0) + 1));
      }
      return false;
    }
    attitude.cost = clampInt((attitude.cost | 0) + 1, 0, 99, 0);
    return this.setStage(st, Math.min(3, (st.stage | 0) + 1));
  }

  static chill(st: NpcState, days: number, ctx: NpcContext = {}): void {
    if (!st) return;
    const until = nowOf(ctx) + days * NPC_DAY_MS;
    st.coldUntil = Math.max(finite(st.coldUntil, 0), until);
  }

  static reprimand(st: NpcState, kind: 'rude' | 'fail' | 'betray', ctx: NpcContext = {}): number {
    if (!st) return 0;
    if (kind === 'rude') {
      const delta = this.addRel(st, -8);
      this.chill(st, 1, ctx);
      return delta;
    }
    if (kind === 'fail') {
      const delta = this.addRel(st, -10);
      this.chill(st, 1, ctx);
      return delta;
    }
    const delta = this.addRel(st, -30);
    this.chill(st, 3, ctx);
    this.mark(st, 'trust_broken');
    return delta;
  }

  static decay(st: NpcState, ctx: NpcContext = {}): boolean {
    if (!st || !ctx) return false;
    const now = nowOf(ctx);
    const lastSeen = finite(st.lastSeen, 0);
    if (!lastSeen) return false;
    if (now - lastSeen < 30 * NPC_DAY_MS) return false;
    if (now - finite(st.lastDecayAt, 0) < 30 * NPC_DAY_MS) return false;
    st.lastDecayAt = now;
    this.addRel(st, -5);
    return true;
  }

  static stateOf(st: NpcState, ctx: NpcContext = {}): NpcRuntimeKind {
    if (!st || !ctx) return 'in';
    const now = nowOf(ctx);
    const runtime = st.state;
    if (runtime?.kind === 'seclusion' && finite(runtime.until, 0) > now) return 'seclusion';
    if (ctx.dayNum && ctx.dayNum % 7 === 0) return 'away';
    if (finite(st.coldUntil, 0) > now) return 'bad';
    return 'in';
  }

  static setSeclusion(st: NpcState, days: number, ctx: NpcContext = {}): void {
    if (!st) return;
    st.state = { kind: 'seclusion', until: nowOf(ctx) + days * NPC_DAY_MS };
  }

  static questOpen(st: NpcState, id: string, ctx: NpcContext = {}): void {
    if (!st) return;
    st.quest = { id, state: 'open', at: nowOf(ctx) };
  }

  static questState(st: NpcState): NpcQuest['state'] | '' {
    return st?.quest?.id ? st.quest.state : '';
  }

  static questTick(st: NpcState, ctx: NpcContext = {}): NpcQuestTickResult {
    const out: NpcQuestTickResult = { done: [], failed: [] };
    if (!st?.quest?.id || st.quest.state !== 'open') return out;
    const quest = st.quest;
    const config = NPC_REL_QUESTS[quest.id as keyof typeof NPC_REL_QUESTS];
    if (!config) return out;

    if (quest.id === 'CQ_T1') {
      const at = finite(quest.at, 0);
      if (!(at > 0)) return out;
      const age = (nowOf(ctx) - at) / NPC_DAY_MS;
      // 崔九旧实现先判失约：第 3 天 done，第 4 天 failed。
      if (age > 3) {
        quest.state = 'failed';
        out.failed.push(quest.id);
      } else if (age >= 1) {
        quest.state = 'done';
        out.done.push(quest.id);
      }
      return out;
    }

    const age = (nowOf(ctx) - finite(quest.at, 0)) / NPC_DAY_MS;
    let done = false;
    if (quest.id === 'T1') done = !!ctx && ctx.worldFoot !== '';
    else if (quest.id === 'T2') done = age >= 1;
    else if (quest.id === 'T3') done = !!ctx && (ctx.worldFoot === 'open' || ctx.worldFoot === 'self' || ctx.worldFoot === 'seal');

    if (done) {
      quest.state = 'done';
      out.done.push(quest.id);
      this.milestone(st, 'trust', ctx);
      return out;
    }
    if (age > config.deadline) {
      quest.state = 'failed';
      this.addRel(st, config.failRel);
      this.chill(st, quest.id === 'T3' ? 2 : 1, ctx);
      if (quest.id === 'T3') this.mark(st, 'trust_broken');
      out.failed.push(quest.id);
    }
    return out;
  }

  static nextEvent(
    st: NpcState,
    ctx: NpcContext,
    config: NpcRelationEventConfig | null | undefined,
  ): NpcRelationEvent & { id: string } | null {
    if (!st || !config || this.stateOf(st, ctx) !== 'in') return null;
    const order = Array.isArray(config.order) ? config.order : ['ev_brick', 'ev_name', 'ev_deep', 'ev_fail'];
    for (const id of order) {
      const event = config.events[id];
      if (!event || has(st.events, id)) continue;
      let hit = false;
      try {
        hit = event.when ? !!event.when(st, ctx) : this.evalSteleCondition(id, st, ctx);
      } catch {
        hit = false;
      }
      if (hit) return { id, ...event };
    }
    return null;
  }

  private static evalSteleCondition(id: string, st: NpcState, ctx: NpcContext): boolean {
    const stage = st.stage | 0;
    if (id === 'ev_brick') return stage >= 1 && !st.quest && !this.isTrustBroken(st);
    if (id === 'ev_name') return st.quest?.id === 'T1' && st.quest.state === 'done' && !this.isTrustBroken(st);
    if (id === 'ev_deep') {
      if (st.quest?.id !== 'T2' || st.quest.state !== 'done') return false;
      return ctx.worldFoot === 'open' || ctx.worldFoot === 'self' || ctx.worldFoot === 'seal';
    }
    if (id === 'ev_fail') return st.quest?.state === 'failed';
    return false;
  }

  static applyEvent(
    st: NpcState,
    config: NpcRelationEventConfig | null | undefined,
    eventId: string,
    optionId: string,
    ctx: NpcContext = {},
  ): NpcRelationEventResult | null {
    if (!st || !config?.events[eventId]) return null;
    const event = config.events[eventId];
    const option = event.options.find(item => item.id === optionId);
    if (!option || has(st.events, eventId)) return null;
    const relBefore = finite(st.rel, 0);
    const stageBefore = clampInt(st.stage, 0, NPC_STAGE_MAX, 0);
    this.mark(st, eventId);
    if (option.stageTo) this.setStage(st, option.stageTo);
    const kind = option.attitude || 'guarded';
    if (kind === 'open') this.milestone(st, 'open', ctx);
    else if (kind === 'cost') this.milestone(st, 'cost', ctx);
    else if (kind === 'rude') {
      const attitude = ensureObject(st, 'attitude');
      attitude.rude = clampInt((attitude.rude | 0) + 1, 0, 99, 0);
      this.reprimand(st, option.betray ? 'betray' : 'rude', ctx);
    } else {
      const attitude = ensureObject(st, 'attitude');
      attitude.guarded = clampInt((attitude.guarded | 0) + 1, 0, 99, 0);
    }

    let questOpened: string | null = null;
    if (option.quest && (config.quests?.includes(option.quest) || option.quest in NPC_REL_QUESTS)) {
      this.questOpen(st, option.quest, ctx);
      questOpened = option.quest;
    }
    if (option.secludeDays) this.setSeclusion(st, option.secludeDays, ctx);
    return {
      eventId,
      optionId,
      text: option.reply || '',
      kind,
      relDelta: finite(st.rel, 0) - relBefore,
      stageChanged: clampInt(st.stage, 0, NPC_STAGE_MAX, 0) !== stageBefore,
      questOpened,
      seclusionDays: option.secludeDays || 0,
    };
  }

  static rebornEcho(
    st: NpcState,
    ctx: NpcContext,
    options?: { field: 'told' | 'heard'; text: string },
  ): string | null {
    if (!st || !ctx) return null;
    if (((ctx.gens || 0) | 0) <= (st.seenGens | 0)) return null;
    const field = options?.field === 'heard' ? 'heard' : 'told';
    const said = Array.isArray(st[field]) ? st[field] : [];
    if (!said.length) return null;
    const id = 'echo_' + ((ctx.gens || 0) | 0);
    if (has(st.events, id)) return null;
    this.mark(st, id);
    return options?.text || '上回那句，老朽换个说法。碑记得的，比人记得的久。';
  }

  static snapshotAttitude(st: NpcState): NpcAttitude {
    return {
      open: clampInt(st.attitude?.open, 0, 99, 0),
      guarded: clampInt(st.attitude?.guarded, 0, 99, 0),
      rude: clampInt(st.attitude?.rude, 0, 99, 0),
      cost: clampInt(st.attitude?.cost, 0, 99, 0),
    };
  }
}
