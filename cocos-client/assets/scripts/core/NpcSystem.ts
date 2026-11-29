import type { GameStateData, NpcMemoryEntry, NpcState, NpcVisitEntry } from './GameState';
import { NpcId, RANKS } from '../data/GameConfigs';
import {
  NPC_ACT_TEXTS,
  NPC_CUIJIU,
  NPC_CUIJIU_HEARD_CAP,
  NPC_DAY_MS,
  NPC_IDLE_MS,
  NPC_MEMORY_IDS,
  NPC_REL_MAX,
  NPC_REL_MIN,
  NPC_STAGE_MAX,
  NPC_STELE,
  NPC_STELE_HEARD_CAP,
  NPC_TAIXU,
  NPC_VISIT_TEXTS,
  NpcActionError,
  NpcActionResult,
  NpcContext,
  NpcOption,
  NpcQuestEffect,
  NpcRelationshipView,
  NpcTickResult,
  NpcTopic,
  NpcUiEvent,
  NpcUiOption,
  NpcUiTopic,
  NpcVisitDescriptor,
  fillNpcText,
  npcText,
} from '../data/NpcData';
import { NpcTri, npcHash } from '../data/NpcTri';
import { NpcActSystem } from './NpcActSystem';
import { InventorySystem } from './InventorySystem';
import { NpcMemorySystem } from './NpcMemorySystem';
import { NpcRelationSystem } from './NpcRelationSystem';
import { NpcVisitSystem } from './NpcVisitSystem';

interface SteleTickResult {
  fired: NpcVisitDescriptor | null;
  pending: NpcVisitDescriptor[];
}

const finite = (value: unknown, fallback = 0): number => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};
const clampInt = (value: unknown, min: number, max: number, fallback = min): number =>
  Math.max(min, Math.min(max, Math.floor(finite(value, fallback))));
const clampRel = (value: unknown): number => clampInt(value, NPC_REL_MIN, NPC_REL_MAX, 0);
const nowOf = (now?: number): number => {
  const value = finite(now, 0);
  return value > 0 ? Math.floor(value) : Date.now();
};
const copyQuest = (quest: NpcState['quest']): NpcState['quest'] => quest ? { ...quest } : null;
const noReply = npcText('npc.error.no_reply', '（他没有接这句话。）');

function pickVariant(lines: string[], seed: string): string {
  if (!lines.length) return '';
  return lines[npcHash(seed) % lines.length];
}

function cuijiuHashPick(lines: string[], seed: string): string {
  if (!lines.length) return '';
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash + seed.charCodeAt(i)) >>> 0;
  return lines[hash % lines.length];
}

function isUnlocked(unlock: NpcTopic['unlock'], st: NpcState): boolean {
  if (!unlock) return false;
  if (unlock.type === 'always') return true;
  if (unlock.type === 'stage') return st.stage >= ((unlock.min || 0) | 0);
  if (unlock.type === 'rel') return clampRel(st.rel) >= ((unlock.min || 0) | 0);
  if (unlock.type === 'heard') {
    const heard = Array.isArray(st.heard) ? st.heard : [];
    return heard.filter(value => typeof value === 'string' && value).length >= ((unlock.min || 0) | 0);
  }
  return false;
}

function cuijiuLockHint(topic: typeof NPC_CUIJIU.topics[number], st: NpcState): string {
  const unlock = topic.unlock;
  if (!unlock || unlock.type === 'always' || isUnlocked(unlock, st)) return '';
  const current = unlock.type === 'rel'
    ? clampRel(st.rel)
    : (Array.isArray(st.heard) ? st.heard.filter(value => typeof value === 'string' && value).length : 0);
  const difference = Math.max(0, ((unlock.min || 0) | 0) - current);
  const heardCount = Array.isArray(st.heard) ? st.heard.filter(value => typeof value === 'string' && value).length : 0;
  return String(topic.lockHint || '')
    .replace(/\{d\}/g, String(difference))
    .replace(/\{n\}/g, String(heardCount))
    .replace(/\{min\}/g, String((unlock.min || 0) | 0));
}

function optionView(option: NpcOption, prefix: string): NpcUiOption {
  return { id: option.id, key: prefix + option.id, label: option.label };
}

/** NPC 纯 TS 核心。所有时间均由 now 注入；不依赖 Cocos、DOM 或游戏引擎。 */
export class NpcSystem {
  static context(state: GameStateData, now?: number): NpcContext {
    const timestamp = nowOf(now);
    const history = state.legacy.hist[0] || null;
    const shifted = new Date(timestamp - 8 * 3600 * 1000);
    const pad = (value: number): string => value < 10 ? '0' + value : String(value);
    const fallbackDayKey = shifted.getFullYear() + '-' + pad(shifted.getMonth() + 1) + '-' + pad(shifted.getDate());
    const dayKey = state.day.key || fallbackDayKey;
    const dayMatch = /^\d{4}-\d{2}-\d{2}$/.exec(dayKey);
    return {
      now: timestamp,
      gens: state.legacy.gens,
      rank: state.rank,
      pastRankName: history ? (RANKS[history.rank] || '') : '',
      pastAge: history ? history.age : 0,
      worldFoot: state.worldFoot || '',
      towerMax: state.towerMax | 0,
      storyClaimed: state.story.claimed,
      dayKey,
      dayNum: dayMatch ? parseInt(dayKey.slice(8), 10) : 0,
      rankName: RANKS[state.rank] || '',
      prevName: RANKS[state.npcs.stele.cur.lastRank] || '',
    };
  }

  private static error(npcId: NpcId, error: NpcActionError, id = 'npc.error.' + error): NpcActionResult {
    return {
      ok: false,
      id,
      npcId,
      kind: 'error',
      error,
      text: error === 'unknown_npc' ? npcText(id, '') : { ...noReply },
    };
  }

  private static relationship(state: GameStateData, st: NpcState, ctx: NpcContext): NpcRelationshipView {
    return {
      rel: st.rel,
      stage: st.stage,
      memoryAttitude: NpcMemorySystem.attitude(state, NPC_MEMORY_IDS[st === state.npcs.stele ? 'stele' : 'cuijiu'], ctx.now),
      attitude: NpcRelationSystem.snapshotAttitude(st),
      trust: st.trust || 0,
      runtime: NpcRelationSystem.stateOf(st, ctx),
      coldUntil: st.coldUntil,
      quest: copyQuest(st.quest),
    };
  }

  private static addBoneReward(state: GameStateData): boolean {
    return InventorySystem.add(state, 'mat_bone', '兽骨', 1).ok;
  }

  private static settleRelationships(state: GameStateData, now: number, npcId?: 'stele' | 'cuijiu'): NpcQuestEffect[] {
    NpcMemorySystem.ensureDay(state, now);
    const ctx = this.context(state, now);
    const effects: NpcQuestEffect[] = [];
    if (!npcId || npcId === 'stele') {
      NpcRelationSystem.migrateStage(state.npcs.stele);
      NpcRelationSystem.decay(state.npcs.stele, ctx);
      const before = state.npcs.stele.rel;
      const quest = NpcRelationSystem.questTick(state.npcs.stele, ctx);
      for (const id of quest.done) {
        const rewards: NpcQuestEffect['rewards'] = [];
        if (id === 'T1') {
          state.herb += 3;
          rewards.push({ kind: 'herb', count: 3, delivered: true });
        } else if (id === 'T2') {
          state.ore += 2;
          rewards.push({ kind: 'ore', count: 2, delivered: true });
        } else if (id === 'T3') {
          const delivered = this.addBoneReward(state);
          rewards.push({ kind: 'item', id: 'mat_bone', name: '兽骨', count: 1, delivered });
        }
        const text = id === 'T1' ? '托付办成 · 灵草 +3' : id === 'T2' ? '托付办成 · 矿石 +2' : '托付办成 · 兽骨 +1';
        effects.push({ id: 'stele.quest.' + id + '.done', npcId: 'stele', state: 'done', textId: 'stele.quest.' + id + '.done', text, relDelta: 0, rewards });
      }
      for (const id of quest.failed) {
        effects.push({
          id: 'stele.quest.' + id + '.failed', npcId: 'stele', state: 'failed',
          textId: 'stele.quest.' + id + '.failed', text: '托付失约 · 他记住了。',
          relDelta: state.npcs.stele.rel - before, rewards: [],
        });
      }
    }

    if (!npcId || npcId === 'cuijiu') {
      NpcRelationSystem.decay(state.npcs.cuijiu, ctx);
      const before = state.npcs.cuijiu.rel;
      const quest = NpcRelationSystem.questTick(state.npcs.cuijiu, ctx);
      for (const id of quest.done) {
        effects.push({
          id: 'cuijiu.quest.' + id + '.done', npcId: 'cuijiu', state: 'done',
          textId: 'cuijiu.quest.' + id + '.done', text: '托付办成 · 他在册子后头另起了一页',
          relDelta: 0, rewards: [],
        });
      }
      for (const id of quest.failed) {
        NpcRelationSystem.reprimand(state.npcs.cuijiu, 'rude', ctx);
        effects.push({
          id: 'cuijiu.quest.' + id + '.failed', npcId: 'cuijiu', state: 'failed',
          textId: 'cuijiu.quest.' + id + '.failed', text: '托付失约 · 他记住了。',
          relDelta: state.npcs.cuijiu.rel - before, rewards: [],
        });
      }
    }
    return effects;
  }

  private static baseOptions(options: NpcOption[], prefix: string): NpcUiOption[] {
    return options.map(option => optionView(option, prefix));
  }

  private static steleGreeting(st: NpcState, ctx: NpcContext): string {
    if (ctx.gens! > st.seenGens) {
      if (ctx.pastRankName) return NPC_STELE.greetings.pastLife.replace('{rank}', ctx.pastRankName);
      const index = Math.max(0, Math.min((ctx.gens || 0) - 1, NPC_STELE.greetings.reunion.length - 1));
      return NPC_STELE.greetings.reunion[index];
    }
    if (st.choice.showoff >= 1) return NPC_STELE.greetings.showoff;
    if (st.choice.listened >= 3) return NPC_STELE.greetings.listened;
    if (st.lastSeen > 0 && ctx.now! - st.lastSeen > NPC_IDLE_MS) return NPC_STELE.greetings.idle;
    return NPC_STELE.greetings.def;
  }

  private static steleTopics(state: GameStateData, st: NpcState, ctx: NpcContext): NpcUiTopic[] {
    const runtime = NpcRelationSystem.stateOf(st, ctx);
    return NPC_STELE.topics.map(topic => {
      const unlocked = isUnlocked(topic.unlock, st);
      const badBlock = runtime === 'bad' && (topic.id === 'stele3' || topic.id === 'stele5');
      const unavailable = runtime === 'away' || runtime === 'seclusion';
      const available = unlocked && !badBlock && !unavailable;
      const heard = st.heard.includes(topic.id);
      const line = heard ? pickVariant(topic.recall, topic.id + ':' + st.stage) : topic.lore;
      return {
        id: topic.id,
        name: topic.name,
        unlocked,
        available,
        heard,
        lines: [npcText('stele.topic.' + topic.id + (heard ? '.recall' : '.lore'), line)],
        options: available ? this.baseOptions(topic.options, topic.id + ':') : [],
        lockHint: unlocked ? '' : String(topic.lockHint || ''),
        blockHint: badBlock ? NPC_STELE.stateLines.bad : unavailable ? NPC_STELE.stateLines[runtime] : '',
        key: topic.id,
      };
    });
  }

  private static cuijiuGreeting(state: GameStateData, st: NpcState, ctx: NpcContext): string {
    const memoryId = NPC_MEMORY_IDS.cuijiu;
    const memory = NpcMemorySystem.mention(state, memoryId, ctx.now);
    const voice = NpcMemorySystem.voice(state, memoryId, ctx.now);
    const doneQuest = st.quest?.id === 'CQ_T1' && st.quest.state === 'done';
    let greeting = doneQuest ? NPC_CUIJIU.text.questAddr : NPC_CUIJIU.baseGreeting;
    if (!doneQuest) greeting = voice.prefix + greeting;
    if (memory.knowsPlayer && memory.top) {
      const isTower = /登塔|镇妖塔|第\s*\d+\s*层/.test(memory.top);
      if (!isTower) greeting += '（他顿了顿，像是又想起了' + memory.top + '。）';
      if (typeof ctx.towerMax === 'number' && ctx.towerMax > 0) {
        greeting += '（他看了看塔：你已经登到第 ' + ctx.towerMax + ' 层了。）';
      }
    }
    return greeting;
  }

  private static cuijiuTopics(st: NpcState, ctx: NpcContext): NpcUiTopic[] {
    const runtime = NpcRelationSystem.stateOf(st, ctx);
    if (runtime === 'away' || runtime === 'seclusion') return [];
    return NPC_CUIJIU.topics.map(topic => {
      const unlocked = isUnlocked(topic.unlock, st);
      const badBlock = runtime === 'bad' && (topic.id === 'ct3' || topic.id === 'ct6');
      const available = unlocked && !badBlock && st.met >= 1;
      return {
        id: topic.id,
        name: topic.text,
        unlocked,
        available,
        heard: st.heard.includes(topic.id),
        lines: [npcText('cuijiu.topic.' + topic.id + '.lore', topic.lines[0])],
        options: [],
        lockHint: badBlock ? NPC_CUIJIU.text.bad : cuijiuLockHint(topic, st),
        blockHint: badBlock ? NPC_CUIJIU.text.bad : st.met < 1 ? NPC_CUIJIU.text.guide : '',
        key: topic.id,
      };
    });
  }

  private static eventView(event: { id: string; line: string; options: NpcOption[] }, npcId: 'stele' | 'cuijiu'): NpcUiEvent {
    return {
      id: event.id,
      line: npcText(npcId + '.event.' + event.id + '.line', event.line),
      options: this.baseOptions(event.options, '__event:' + event.id + ':'),
    };
  }

  private static talkView(state: GameStateData, npcId: 'stele' | 'cuijiu', ctx: NpcContext, echo: string | null, settlement: NpcQuestEffect[]): NpcActionResult {
    const st = npcId === 'stele' ? state.npcs.stele : state.npcs.cuijiu;
    const memoryId = NPC_MEMORY_IDS[npcId];
    const memory = NpcMemorySystem.mention(state, memoryId, ctx.now);
    const relationship = this.relationship(state, st, ctx);
    const name = npcId === 'stele' ? NPC_STELE.name : NPC_CUIJIU.name;
    const prefix = 'npc.talk.' + npcId;
    if (npcId === 'stele') {
      if (!st.met) {
        const lines = NPC_STELE.first.lines.map((text, index) => npcText(prefix + '.first.' + index, text));
        return {
          ok: true, id: prefix, npcId, kind: 'talk', text: lines[0], lines,
          options: this.baseOptions(NPC_STELE.first.options, 'first:'), topics: [], event: null,
          relationship, memory, quest: copyQuest(st.quest), echo: null, settlement, firstTime: true,
        };
      }
      const voice = NpcMemorySystem.voice(state, memoryId, ctx.now);
      const greeting = voice.prefix + this.steleGreeting(st, ctx);
      const lines = [npcText(prefix + '.greeting', greeting)];
      if (memory.knowsPlayer && memory.top) lines.push(npcText(prefix + '.memory', '（他顿了顿，像是想起了' + memory.top + '。）'));
      if (echo) lines.push(npcText('stele.event.echo.reborn', echo));
      if (st.attitude.rude > 0) lines.push(npcText('stele.attitude.rude', NPC_STELE.attitudeLines.rude));
      else if (st.attitude.open >= 2) lines.push(npcText('stele.attitude.open', NPC_STELE.attitudeLines.open));
      const runtime = NpcRelationSystem.stateOf(st, ctx);
      const next = runtime === 'in' ? NpcRelationSystem.nextEvent(st, ctx, NPC_STELE.events2) : null;
      return {
        ok: true, id: prefix, npcId, kind: 'talk', text: lines[0], lines,
        options: [], topics: this.steleTopics(state, st, ctx), event: next ? this.eventView(next, npcId) : null,
        relationship, memory, quest: copyQuest(st.quest), echo: echo ? npcText('stele.event.echo.reborn', echo) : null, settlement,
      };
    }

    const firstOn = st.met === 0 && !!ctx.storyClaimed?.['1-4'];
    if (firstOn) {
      const lines = NPC_CUIJIU.first.lines.map((text, index) => npcText(prefix + '.first.' + index, text));
      return {
        ok: true, id: prefix, npcId, kind: 'talk', text: lines[0], lines,
        options: this.baseOptions(NPC_CUIJIU.first.options, 'first:'), topics: [], event: null,
        relationship, memory, quest: copyQuest(st.quest), echo: null, settlement, firstTime: true,
      };
    }
    const runtime = NpcRelationSystem.stateOf(st, ctx);
    const gate = st.met >= 1 ? runtime : 'in';
    const lines: Array<{ id: string; text: string }> = [];
    if (gate === 'away') lines.push(npcText(prefix + '.away', NPC_CUIJIU.text.away));
    else if (gate === 'seclusion') lines.push(npcText(prefix + '.seclusion', NPC_CUIJIU.text.seclusion));
    else if (gate === 'bad') lines.push(npcText(prefix + '.bad', NPC_CUIJIU.text.bad));
    else lines.push(npcText(prefix + '.greeting', this.cuijiuGreeting(state, st, ctx)));
    if (gate === 'in') {
      if (echo) lines.push(npcText('cuijiu.event.echo.reborn', echo));
      if (st.attitude.rude > 0) lines.push(npcText('cuijiu.attitude.rude', NPC_CUIJIU.text.echoRude));
      else if (st.attitude.open >= 2) lines.push(npcText('cuijiu.attitude.open', NPC_CUIJIU.text.echoOpen));
      if (st.met < 1) lines.push(npcText(prefix + '.guide', NPC_CUIJIU.text.guide));
      if (st.quest?.id === 'CQ_T1' && st.quest.state === 'open') lines.push(npcText('cuijiu.quest.CQ_T1.open', NPC_CUIJIU.text.questOpen));
      const done = settlement.find(item => item.npcId === 'cuijiu' && item.state === 'done');
      const failed = settlement.find(item => item.npcId === 'cuijiu' && item.state === 'failed');
      if (done) lines.push(npcText('cuijiu.quest.CQ_T1.done.line', NPC_CUIJIU.text.questDone));
      if (failed) lines.push(npcText('cuijiu.quest.CQ_T1.failed.line', NPC_CUIJIU.text.questFail));
    }
    const next = gate === 'in' ? NpcRelationSystem.nextEvent(st, ctx, NPC_CUIJIU.events3) : null;
    return {
      ok: true, id: prefix, npcId, kind: 'talk', text: lines[0], lines,
      options: [], topics: this.cuijiuTopics(st, ctx), event: next ? this.eventView(next, npcId) : null,
      relationship, memory, quest: copyQuest(st.quest), echo: echo ? npcText('cuijiu.event.echo.reborn', echo) : null, settlement,
    };
  }

  static talk(state: GameStateData, id: string, now?: number): NpcActionResult {
    const npcId = id as NpcId;
    if (npcId === 'taixu') {
      const guide = state.guide;
      const done = guide.done || guide.skipped || guide.step >= NPC_TAIXU.script.length;
      const step = NPC_TAIXU.script[guide.step];
      const text = guide.skipped ? NPC_TAIXU.skip : done ? NPC_TAIXU.finish : (step?.text || NPC_TAIXU.finish);
      const textId = guide.skipped ? 'taixu.guide.skip' : done ? 'taixu.guide.finish' : 'taixu.guide.' + (step?.id || 'done');
      return {
        ok: true, id: 'npc.talk.taixu', npcId, kind: 'guide', text: npcText(textId, text), lines: [npcText(textId, text)],
        options: [], topics: [], event: null, guideStep: guide.step, guideDone: done,
      };
    }
    if (npcId !== 'stele' && npcId !== 'cuijiu') return this.error('stele', 'unknown_npc');
    const timestamp = nowOf(now);
    const settlement = this.settleRelationships(state, timestamp, npcId);
    const ctx = this.context(state, timestamp);
    const st = npcId === 'stele' ? state.npcs.stele : state.npcs.cuijiu;
    const echo = NpcRelationSystem.rebornEcho(
      st,
      ctx,
      npcId === 'cuijiu' ? { field: 'heard', text: NPC_CUIJIU.text.reborn } : undefined,
    );
    const view = this.talkView(state, npcId, ctx, echo, settlement);
    if (npcId === 'stele') NpcSystem.markReunion(state, timestamp);
    else if (echo) st.seenGens = ctx.gens || 0;
    if (npcId === 'cuijiu' && st.lastSeen > 0 && timestamp - st.lastSeen >= 3 * NPC_DAY_MS) {
      NpcVisitSystem.push(state, 'cuijiu', 'back_days', NPC_VISIT_TEXTS.cuijiu_back_days, timestamp);
    }
    this.arrive(state, npcId, timestamp);
    return view;
  }

  static choose(state: GameStateData, id: string, key: string, now?: number): NpcActionResult {
    const npcId = id as NpcId;
    if (npcId === 'taixu') return this.error(npcId, 'not_supported');
    if (npcId !== 'stele' && npcId !== 'cuijiu') return this.error('stele', 'unknown_npc');
    if (typeof key !== 'string' || !key) return this.error(npcId, 'bad_key');
    const timestamp = nowOf(now);
    const settlement = this.settleRelationships(state, timestamp, npcId);
    const ctx = this.context(state, timestamp);
    const st = npcId === 'stele' ? state.npcs.stele : state.npcs.cuijiu;
    const runtime = NpcRelationSystem.stateOf(st, ctx);
    const config = npcId === 'stele' ? NPC_STELE.events2 : NPC_CUIJIU.events3;

    if (key.startsWith('__event:')) {
      const parts = key.split(':');
      const next = runtime === 'in' ? NpcRelationSystem.nextEvent(st, ctx, config) : null;
      const eventId = parts.length >= 3 ? parts[1] : next?.id || '';
      const optionId = parts.length >= 3 ? parts[2] : parts[1] || '';
      if (!next || next.id !== eventId) return this.error(npcId, 'bad_option', 'npc.error.event_unavailable');
      const result = NpcRelationSystem.applyEvent(st, config, eventId, optionId, ctx);
      if (!result) return this.error(npcId, 'bad_option');
      if (npcId === 'stele') state.day.dec.social = 1;
      return {
        ok: true, id: npcId + '.event.' + eventId + '.' + optionId, npcId, kind: 'event',
        eventId, optionId, text: npcText(npcId + '.event.' + eventId + '.' + optionId + '.reply', result.text),
        relDelta: result.relDelta, rel: st.rel, stage: st.stage,
        relationship: this.relationship(state, st, ctx), quest: copyQuest(st.quest), memoryPersisted: true, settlement,
      };
    }

    if (key.startsWith('first:')) {
      const optionId = key.slice('first:'.length);
      if (st.met) return this.error(npcId, 'already_met');
      if (npcId === 'cuijiu' && !ctx.storyClaimed?.['1-4']) return this.error(npcId, 'locked');
      const first = npcId === 'stele' ? NPC_STELE.first : NPC_CUIJIU.first;
      const option = first.options.find(item => item.id === optionId);
      if (!option) return this.error(npcId, 'bad_option');
      const before = clampRel(st.rel);
      st.met = 1;
      st.rel = clampRel(before + (npcId === 'stele' ? (option.rel || 0) : NPC_CUIJIU.firstRelGain));
      st.cur.talk = (finite(st.cur.talk, 0) + 1) | 0;
      st.lastSeen = timestamp;
      if (npcId === 'stele') {
        state.day.dec.social = 1;
        NpcMemorySystem.record(state, NPC_MEMORY_IDS.stele, '初见你那日', 'misc', timestamp);
      }
      return {
        ok: true, id: npcId + '.first.' + optionId, npcId, kind: 'first', topicId: 'first', optionId,
        text: npcText(npcId + '.first.' + optionId + '.reply', option.reply || ''),
        relDelta: st.rel - before, rel: st.rel, stage: st.stage, firstTime: true,
        relationship: this.relationship(state, st, ctx), quest: copyQuest(st.quest), memoryPersisted: true, settlement,
      };
    }

    if (runtime === 'away' || runtime === 'seclusion') return this.error(npcId, 'unavailable');
    const separator = key.indexOf(':');
    const topicId = separator >= 0 ? key.slice(0, separator) : key;
    const optionId = separator >= 0 ? key.slice(separator + 1) : '';
    if (!st.met) return this.error(npcId, 'not_met');
    const result = npcId === 'cuijiu'
      ? this.chooseCuijiuTopic(state, st, ctx, topicId, optionId, timestamp)
      : this.chooseSteleTopic(state, st, ctx, topicId, optionId, timestamp);
    return { ...result, settlement };
  }

  private static chooseSteleTopic(
    state: GameStateData,
    st: NpcState,
    ctx: NpcContext,
    topicId: string,
    optionId: string,
    now: number,
  ): NpcActionResult {
    const topic = NPC_STELE.topics.find(item => item.id === topicId);
    if (!topic) return this.error('stele', 'bad_topic');
    const runtime = NpcRelationSystem.stateOf(st, ctx);
    if (!isUnlocked(topic.unlock, st)) return this.error('stele', 'locked');
    if (runtime === 'bad' && (topic.id === 'stele3' || topic.id === 'stele5')) return this.error('stele', 'unavailable');
    const option = topic.options.find(item => item.id === optionId);
    if (!option) return this.error('stele', 'bad_option');
    const before = clampRel(st.rel);
    const firstTime = !st.heard.includes(topic.id) && !topic.noHear;
    const delta = firstTime ? (option.rel || 0) : ((option.sign === 'pos' || option.sign === 'neu') ? NPC_STELE.thresholds.repeatGain : 0);
    st.rel = clampRel(before + delta);
    if (option.stageTo) NpcRelationSystem.setStage(st, option.stageTo);
    if (option.choice === 'listened' || option.choice === 'showoff' || option.choice === 'promise') {
      st.choice[option.choice] = clampInt(st.choice[option.choice] + 1, 0, 999, 0);
    }
    const tri = NpcTri.pick(topic, st, ctx, firstTime ? (option.reply || '') : null);
    if (tri.mark && !firstTime) NpcTri.markTold(st, topic.id);
    if (firstTime && st.heard.length < NPC_STELE_HEARD_CAP && !st.heard.includes(topic.id)) st.heard.push(topic.id);
    st.cur.talk = clampInt(st.cur.talk + 1, 0, 9999, 0);
    st.lastSeen = now;
    state.day.dec.social = 1;
    NpcMemorySystem.record(state, NPC_MEMORY_IDS.stele, '你问过他「' + topic.name + '」', 'misc', now);
    return {
      ok: true, id: 'stele.topic.' + topic.id + '.' + option.id, npcId: 'stele', kind: 'topic',
      topicId: topic.id, optionId: option.id, text: npcText('stele.topic.' + topic.id + '.' + option.id + '.reply', tri.text),
      relDelta: st.rel - before, rel: st.rel, stage: st.stage, firstTime, tri: tri.kind,
      relationship: this.relationship(state, st, ctx), quest: copyQuest(st.quest), memoryPersisted: true,
    };
  }

  private static chooseCuijiuTopic(
    state: GameStateData,
    st: NpcState,
    ctx: NpcContext,
    topicId: string,
    optionId: string,
    now: number,
  ): NpcActionResult {
    if (optionId) return this.error('cuijiu', 'bad_option');
    const topic = NPC_CUIJIU.topics.find(item => item.id === topicId);
    if (!topic) return this.error('cuijiu', 'bad_topic');
    const runtime = NpcRelationSystem.stateOf(st, ctx);
    if (!isUnlocked(topic.unlock, st)) return this.error('cuijiu', 'locked');
    if (runtime === 'bad' && (topic.id === 'ct3' || topic.id === 'ct6')) return this.error('cuijiu', 'unavailable');
    st.met = 1;
    const heard = Array.isArray(st.heard) ? st.heard.filter(value => typeof value === 'string') : [];
    const index = heard.indexOf(topic.id);
    const isNew = index < 0;
    if (isNew) heard.push(topic.id);
    else {
      heard.splice(index, 1);
      heard.push(topic.id);
    }
    while (heard.length > NPC_CUIJIU_HEARD_CAP) heard.shift();
    st.heard = heard;
    const before = clampRel(st.rel);
    st.rel = clampRel(before + (isNew ? 2 : 1));
    if (!st.choice || typeof st.choice !== 'object') st.choice = { climb: 0, chat: 0, listen: 0 };
    const count = finite(st.choice[topic.key], 0);
    st.choice[topic.key] = count + 1;
    if (!st.cur || typeof st.cur !== 'object') st.cur = { talk: 0 };
    st.cur.talk = finite(st.cur.talk, 0) + 1;
    st.lastSeen = now;
    const reply = cuijiuHashPick(topic.lines, 'cuijiu|' + topic.id + '|' + st.cur.talk + '|' + now);
    NpcMemorySystem.record(state, NPC_MEMORY_IDS.cuijiu, '「' + topic.text + '」那些旧话', topic.memKind, now);
    return {
      ok: true, id: 'cuijiu.topic.' + topic.id, npcId: 'cuijiu', kind: 'topic', topicId: topic.id,
      text: npcText('cuijiu.topic.' + topic.id + '.reply', reply), relDelta: st.rel - before, rel: st.rel,
      stage: st.stage, firstTime: isNew, relationship: this.relationship(state, st, ctx),
      quest: copyQuest(st.quest), memoryPersisted: true,
    };
  }

  private static legacySteleTick(st: NpcState, ctx: NpcContext): SteleTickResult {
    const ready: Record<'break' | 'tale' | 'idle', Record<string, unknown> | null> = { break: null, tale: null, idle: null };
    const lastRank = clampInt(st.cur.lastRank, 0, 25, 0);
    const rank = clampInt(ctx.rank, 0, 25, 0);
    if (rank > lastRank && NpcActSystem.tierOf(rank) > NpcActSystem.tierOf(lastRank)) ready.break = { rank, prevRank: lastRank };
    if (st.cur.promptTale === 0 && st.stage >= 1 && !st.heard.includes('stele3')) ready.tale = { stage: st.stage };
    const now = ctx.now || 0;
    if (st.lastSeen > 0 && now - st.lastSeen > NPC_IDLE_MS && now - (st.nudgeAt || 0) > NPC_IDLE_MS) {
      ready.idle = { lastSeen: st.lastSeen, nudgeAt: st.nudgeAt, gapMs: now - st.lastSeen };
    }
    const list: NpcVisitDescriptor[] = [];
    for (const kind of ['break', 'tale', 'idle'] as const) {
      const data = ready[kind];
      if (!data) continue;
      const text = kind === 'break' ? NPC_STELE.events.evA : kind === 'tale' ? NPC_STELE.events.evB : NPC_STELE.events.evC;
      list.push({ npc: 'stele', id: 'stele.tick.' + kind, text, ts: now, kind, channel: kind === 'idle' ? 'meet' : 'visit', consumed: false, data });
    }
    if (!list.length) return { fired: null, pending: [] };
    const fired = list[0];
    if (fired.kind === 'break') st.cur.lastRank = fired.data!.rank as number;
    else if (fired.kind === 'tale') st.cur.promptTale = 1;
    else st.nudgeAt = now;
    fired.consumed = true;
    return { fired, pending: list.slice(1) };
  }

  static tick(state: GameStateData, now?: number): NpcTickResult {
    const timestamp = nowOf(now);
    const settlement = this.settleRelationships(state, timestamp);
    const ctx = this.context(state, timestamp);
    const st = state.npcs.stele;
    let event: NpcVisitDescriptor | null = null;
    let pending: NpcVisitDescriptor[] = [];
    const act = NpcActSystem.pick(st, ctx, state.npcAct);
    if (act) {
      NpcActSystem.mark(st, state.npcAct, act, ctx);
      event = { npc: 'stele', id: act.id, text: act.text, ts: timestamp, kind: act.kind, channel: act.channel, consumed: true };
    } else {
      const legacy = this.legacySteleTick(st, ctx);
      event = legacy.fired;
      pending = legacy.pending;
    }
    // 与旧 Web 相同：fired 是本次投递结果，pending 仅是本拍未消费的派生描述；
    // 二者都不写入持久来访队列。崔九的 back_days 等队列项由 queueVisit 显式写入。
    return { ok: true, id: 'npc.tick.stele', npcId: 'stele', event, pending, settlement };
  }

  static visitQueue(state: GameStateData, npcId?: string): NpcVisitEntry[] {
    return NpcVisitSystem.pending(state, npcId);
  }

  static queueVisit(state: GameStateData, npcId: string, id: string, text?: string, now?: number): ReturnType<typeof NpcVisitSystem.push> {
    const known = NPC_VISIT_TEXTS[id as keyof typeof NPC_VISIT_TEXTS];
    return NpcVisitSystem.push(state, npcId, id, text ?? known ?? '', now);
  }

  static takeVisits(state: GameStateData, npcId?: string): NpcVisitEntry[] {
    return NpcVisitSystem.take(state, npcId);
  }

  static clearVisits(state: GameStateData, npcId?: string): ReturnType<typeof NpcVisitSystem.clear> {
    return NpcVisitSystem.clear(state, npcId);
  }

  static remember(state: GameStateData, npcId: string, text: string, kind: string = 'misc', now?: number): ReturnType<typeof NpcMemorySystem.record> {
    return NpcMemorySystem.record(state, npcId, text, kind, now);
  }

  static memory(state: GameStateData, npcId: string, now?: number): ReturnType<typeof NpcMemorySystem.mention> {
    return NpcMemorySystem.mention(state, npcId, now);
  }

  static arrive(state: GameStateData, id: string, now?: number): boolean {
    if (id !== 'stele' && id !== 'cuijiu') return false;
    const timestamp = nowOf(now);
    if (!(timestamp > 0)) return false;
    const st = id === 'stele' ? state.npcs.stele : state.npcs.cuijiu;
    st.lastSeen = timestamp;
    return true;
  }

  static markReunion(state: GameStateData, now?: number): boolean {
    const gens = state.legacy.gens;
    if (gens > state.npcs.stele.seenGens) {
      state.npcs.stele.seenGens = gens;
      return true;
    }
    void now;
    return false;
  }

  static relationshipState(state: GameStateData, id: string, now?: number): NpcRelationshipView | null {
    if (id !== 'stele' && id !== 'cuijiu') return null;
    const ctx = this.context(state, now);
    const st = id === 'stele' ? state.npcs.stele : state.npcs.cuijiu;
    return this.relationship(state, st, ctx);
  }

  static npcState(id: string, st: NpcState): Record<string, unknown> {
    if (id !== 'stele' && id !== 'cuijiu') return {};
    return {
      met: st.met ? 1 : 0,
      rel: clampRel(st.rel),
      stage: clampInt(st.stage, 0, NPC_STAGE_MAX, 0),
      seenGens: clampInt(st.seenGens, 0, 1e9, 0),
      lastSeen: clampInt(st.lastSeen, 0, Number.MAX_SAFE_INTEGER, 0),
      nudgeAt: clampInt(st.nudgeAt, 0, Number.MAX_SAFE_INTEGER, 0),
      heard: st.heard.slice(0, id === 'stele' ? NPC_STELE_HEARD_CAP : NPC_CUIJIU_HEARD_CAP),
      told: Array.isArray(st.told) ? st.told.slice() : [],
      keyLogged: Array.isArray(st.keyLogged) ? st.keyLogged.slice() : [],
      choice: { ...st.choice },
      cur: { ...st.cur },
      trust: st.trust || 0,
      attitude: NpcRelationSystem.snapshotAttitude(st),
      events: Array.isArray(st.events) ? st.events.slice() : [],
      coldUntil: st.coldUntil,
      lastDecayAt: st.lastDecayAt,
      quest: copyQuest(st.quest),
      state: { ...st.state },
    };
  }

  static clues(st: NpcState): Array<{ id: string; topicId: string; name: string; line: string; open: boolean }> {
    const ids = ['stele1', 'stele3', 'stele4', 'stele5'];
    return ids.map((id, index) => {
      const topic = NPC_STELE.topics.find(item => item.id === id)!;
      return { id: 'clue' + (index + 1), topicId: id, name: topic.name, line: topic.lore, open: st.heard.includes(id) };
    });
  }

  static memoryEntries(state: GameStateData, npcId: string, now?: number): NpcMemoryEntry[] {
    return NpcMemorySystem.sortedPublic(state, npcId, now);
  }
}
