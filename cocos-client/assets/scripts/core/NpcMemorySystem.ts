import type { GameStateData, NpcMemoryEntry } from './GameState';
import {
  NPC_MEMORY_ATTITUDE_MAX,
  NPC_MEMORY_DECAY_PER_DAY,
  NPC_MEMORY_FORGET_STRENGTH,
  NPC_MEMORY_KINDS,
  NPC_MEMORY_MAX,
  NPC_VOICE,
  NpcMemoryKind,
  NpcMemoryKind as NpcMemoryKindId,
} from '../data/NpcData';

export interface NpcMemoryMention {
  knowsPlayer: boolean;
  top: string | null;
  attitude: number;
}

export interface NpcMemoryRecordResult {
  ok: boolean;
  msg?: string;
  refreshed?: boolean;
  count: number;
  /** 新核心只写主存档；true 表示已提交到调用方负责保存的内存状态。 */
  persisted: true;
}

export interface NpcMemoryVoice {
  knowsPlayer: boolean;
  level: 'close' | 'warm' | 'aware' | 'stranger';
  prefix: string;
  suffix: string;
  attitude: number;
}

const own = (value: object, key: string): boolean => Object.prototype.hasOwnProperty.call(value, key);
const finite = (value: unknown, fallback = 0): number => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};
const nowOf = (now?: number): number => {
  const value = finite(now, 0);
  return value > 0 ? Math.floor(value) : Date.now();
};

/** 旧记忆侧车使用本地自然日，不使用主存档的 08:00 日界。 */
export function npcMemoryDayKey(now?: number): string {
  const date = new Date(nowOf(now));
  return date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate();
}

function parseDayKey(key: string): number {
  const parts = String(key).split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getTime();
}

function normalizeKind(kind: unknown): NpcMemoryKindId {
  return NPC_MEMORY_KINDS.includes(kind as NpcMemoryKindId) ? kind as NpcMemoryKindId : 'misc';
}

function trimBucket(bucket: NpcMemoryEntry[]): void {
  while (bucket.length > NPC_MEMORY_MAX) {
    let worst = 0;
    for (let i = 1; i < bucket.length; i++) {
      if (bucket[i].strength < bucket[worst].strength) worst = i;
    }
    bucket.splice(worst, 1);
  }
}

export class NpcMemorySystem {
  static ensureDay(state: GameStateData, now?: number): void {
    const memory = state.npcMemory;
    const today = npcMemoryDayKey(now);
    if (memory.day === today) return;
    for (const npcId of Object.keys(memory.mem)) {
      if (!own(memory.mem, npcId)) continue;
      const bucket = memory.mem[npcId];
      if (!Array.isArray(bucket)) continue;
      for (let i = bucket.length - 1; i >= 0; i--) {
        const entry = bucket[i];
        const anchor = entry.lastTouch || entry.day;
        const elapsed = Math.round((parseDayKey(today) - parseDayKey(anchor)) / 86400000);
        if (elapsed >= 1) {
          entry.strength = Math.round(entry.strength * Math.pow(NPC_MEMORY_DECAY_PER_DAY, elapsed) * 10000) / 10000;
          entry.lastTouch = today;
          if (entry.strength < NPC_MEMORY_FORGET_STRENGTH) bucket.splice(i, 1);
        }
      }
      if (bucket.length === 0) delete memory.mem[npcId];
    }
    memory.day = today;
  }

  static record(state: GameStateData, npcId: string, text: string, kind?: NpcMemoryKind | string, now?: number): NpcMemoryRecordResult {
    const timestamp = nowOf(now);
    this.ensureDay(state, timestamp);
    if (typeof npcId !== 'string' || npcId.trim() === '') return { ok: false, msg: 'npcId 不能为空', count: 0, persisted: true };
    if (typeof text !== 'string' || text.trim() === '') return { ok: false, msg: '记忆内容不能为空', count: 0, persisted: true };
    const cleanText = text.trim();
    const today = npcMemoryDayKey(timestamp);
    const bucket = own(state.npcMemory.mem, npcId) && Array.isArray(state.npcMemory.mem[npcId])
      ? state.npcMemory.mem[npcId]
      : [];
    for (const entry of bucket) {
      if (entry.text.trim() === cleanText) {
        entry.lastTouch = today;
        return { ok: true, refreshed: true, count: bucket.length, persisted: true };
      }
    }
    bucket.push({ text: cleanText, day: today, strength: 1, kind: normalizeKind(kind), lastTouch: today });
    trimBucket(bucket);
    state.npcMemory.mem[npcId] = bucket;
    return { ok: true, count: bucket.length, persisted: true };
  }

  private static sorted(state: GameStateData, npcId: string, now?: number): NpcMemoryEntry[] {
    this.ensureDay(state, now);
    if (typeof npcId !== 'string' || !own(state.npcMemory.mem, npcId) || !Array.isArray(state.npcMemory.mem[npcId])) return [];
    return state.npcMemory.mem[npcId]
      .map((entry, index) => ({ entry, index }))
      .sort((a, b) => b.entry.strength - a.entry.strength || a.index - b.index)
      .map(item => ({ ...item.entry }));
  }

  static sortedPublic(state: GameStateData, npcId: string, now?: number): NpcMemoryEntry[] {
    return this.sorted(state, npcId, now);
  }

  static list(state: GameStateData, npcId: string, now?: number): Array<Omit<NpcMemoryEntry, 'lastTouch'>> {
    return this.sorted(state, npcId, now).map(({ text, day, strength, kind }) => ({ text, day, strength, kind }));
  }

  private static sum(bucket: NpcMemoryEntry[]): number {
    return bucket.reduce((sum, entry) => sum + entry.strength, 0);
  }

  static attitude(state: GameStateData, npcId: string, now?: number): number {
    this.ensureDay(state, now);
    if (typeof npcId !== 'string' || !own(state.npcMemory.mem, npcId) || !Array.isArray(state.npcMemory.mem[npcId])) return 0;
    return Math.min(this.sum(state.npcMemory.mem[npcId]) * 2, NPC_MEMORY_ATTITUDE_MAX);
  }

  static mention(state: GameStateData, npcId: string, now?: number): NpcMemoryMention {
    this.ensureDay(state, now);
    if (typeof npcId !== 'string' || !own(state.npcMemory.mem, npcId) || !Array.isArray(state.npcMemory.mem[npcId]) || !state.npcMemory.mem[npcId].length) {
      return { knowsPlayer: false, top: null, attitude: 0 };
    }
    const bucket = state.npcMemory.mem[npcId];
    let top = bucket[0];
    for (let i = 1; i < bucket.length; i++) {
      if (bucket[i].strength > top.strength) top = bucket[i];
    }
    return { knowsPlayer: true, top: top.text, attitude: Math.min(this.sum(bucket) * 2, NPC_MEMORY_ATTITUDE_MAX) };
  }

  static recall(state: GameStateData, npcId: string, kind?: string, now?: number): NpcMemoryMention {
    const sorted = this.sorted(state, npcId, now);
    if (!sorted.length) return { knowsPlayer: false, top: null, attitude: 0 };
    const target = normalizeKind(kind);
    const top = sorted.find(entry => entry.kind === target) || sorted[0];
    return { knowsPlayer: true, top: top.text, attitude: this.attitude(state, npcId, now) };
  }

  static gate(state: GameStateData, npcId: string, threshold: number, now?: number): boolean {
    if (typeof npcId !== 'string' || npcId.trim() === '') return false;
    if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold < 0) return false;
    if (threshold <= 0) return true;
    if (!own(state.npcMemory.mem, npcId) || !Array.isArray(state.npcMemory.mem[npcId])) return false;
    return this.attitude(state, npcId, now) >= threshold;
  }

  static migrate(state: GameStateData, fromId: string, toId: string, now?: number): { ok: boolean; msg?: string; moved: number; kept: number } {
    if (typeof fromId !== 'string' || fromId.trim() === '' || typeof toId !== 'string' || toId.trim() === '') {
      return { ok: false, msg: '参数无效', moved: 0, kept: 0 };
    }
    if (fromId === toId) return { ok: true, moved: 0, kept: 0 };
    const timestamp = nowOf(now);
    this.ensureDay(state, timestamp);
    const memory = state.npcMemory.mem;
    const fromBucket = own(memory, fromId) && Array.isArray(memory[fromId]) ? memory[fromId] : [];
    const toExisted = own(memory, toId) && Array.isArray(memory[toId]);
    const toBucket = toExisted ? memory[toId] : [];
    const kept = toBucket.length;
    let moved = 0;
    for (const entry of fromBucket) {
      if (toBucket.some(item => item.text.trim() === entry.text.trim())) continue;
      toBucket.push({
        ...entry,
        lastTouch: typeof entry.lastTouch === 'string' && entry.lastTouch ? entry.lastTouch : npcMemoryDayKey(timestamp),
      });
      moved++;
    }
    trimBucket(toBucket);
    if (own(memory, fromId)) delete memory[fromId];
    if (toExisted || moved > 0) memory[toId] = toBucket;
    return { ok: true, moved, kept };
  }

  static voice(state: GameStateData, npcId: string, now?: number): NpcMemoryVoice {
    const mention = this.mention(state, npcId, now);
    let level: NpcMemoryVoice['level'] = 'stranger';
    if (mention.attitude >= NPC_VOICE.close.at) level = 'close';
    else if (mention.attitude >= NPC_VOICE.warm.at) level = 'warm';
    else if (mention.attitude > 0) level = 'aware';
    return {
      knowsPlayer: mention.knowsPlayer,
      level,
      prefix: NPC_VOICE[level].prefix,
      suffix: mention.knowsPlayer && mention.top ? '（像是想起什么：' + mention.top + '）' : '',
      attitude: mention.attitude,
    };
  }

  static latest(state: GameStateData, npcId: string, now?: number): string | null {
    this.ensureDay(state, now);
    if (!own(state.npcMemory.mem, npcId) || !Array.isArray(state.npcMemory.mem[npcId])) return null;
    const bucket = state.npcMemory.mem[npcId];
    return bucket.length ? bucket[bucket.length - 1].text : null;
  }

  static sanitize(state: GameStateData, now?: number): boolean {
    const timestamp = nowOf(now);
    const memory = state.npcMemory;
    let changed = false;
    if (!memory || typeof memory !== 'object' || Array.isArray(memory)) {
      state.npcMemory = { day: npcMemoryDayKey(timestamp), mem: {} };
      return true;
    }
    if (typeof memory.day !== 'string') {
      memory.day = '';
      changed = true;
    }
    if (!memory.mem || typeof memory.mem !== 'object' || Array.isArray(memory.mem)) {
      memory.mem = {};
      changed = true;
    }
    const today = npcMemoryDayKey(timestamp);
    for (const npcId of Object.keys(memory.mem)) {
      if (!own(memory.mem, npcId)) continue;
      const bucket = memory.mem[npcId];
      if (!Array.isArray(bucket)) {
        memory.mem[npcId] = [];
        changed = true;
        continue;
      }
      const seen = Object.create(null) as Record<string, boolean>;
      const clean: NpcMemoryEntry[] = [];
      for (const entry of bucket) {
        if (!entry || typeof entry !== 'object') {
          changed = true;
          continue;
        }
        if (typeof entry.text !== 'string' || entry.text.trim() === '') {
          changed = true;
          continue;
        }
        if (typeof entry.day !== 'string') {
          entry.day = today;
          changed = true;
        }
        if (typeof entry.strength !== 'number' || !Number.isFinite(entry.strength) || entry.strength <= 0) {
          entry.strength = 1;
          changed = true;
        }
        if (normalizeKind(entry.kind) !== entry.kind) {
          entry.kind = 'misc';
          changed = true;
        }
        if (typeof entry.lastTouch !== 'string') {
          entry.lastTouch = today;
          changed = true;
        }
        const key = entry.text.trim();
        if (seen[key]) {
          changed = true;
          continue;
        }
        seen[key] = true;
        clean.push(entry);
      }
      const before = clean.length;
      trimBucket(clean);
      if (clean.length !== before) changed = true;
      if (clean.length !== bucket.length) changed = true;
      memory.mem[npcId] = clean;
    }
    return changed;
  }

  static reset(state: GameStateData, now?: number): { ok: true; persisted: true } {
    state.npcMemory = { day: npcMemoryDayKey(now), mem: {} };
    return { ok: true, persisted: true };
  }
}
