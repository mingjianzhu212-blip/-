import { GameStateData } from './GameState';
import { InventorySystem } from './InventorySystem';

export type DailyTaskId = 'sit' | 'train' | 'tower' | 'craft';

export interface DailyTaskDef {
  id: DailyTaskId;
  name: string;
  desc: string;
  goal: number;
  stoneK: number;
  wisdom: number;
}

export interface DailyStateData {
  day: string;
  prog: Record<string, number>;
  claimed: string[];
  bonusClaimed?: boolean;
}

export interface DailyTaskView {
  id: DailyTaskId;
  name: string;
  desc: string;
  goal: number;
  prog: number;
  done: boolean;
  claimed: boolean;
  rewardStone: number;
  rewardWisdom: number;
}

export interface DailyOverview {
  day: string;
  tasks: DailyTaskView[];
  completedCount: number;
  claimableCount: number;
  allDone: boolean;
  bonusClaimed: boolean;
  bonusStone: number;
  bonusWisdom: number;
}

/** 每日日课配置表（承袭前身 js/daily.js，按当前境界经济曲线锚定灵石与悟道收益）。 */
export const DAILY_TASKS: ReadonlyArray<DailyTaskDef> = [
  { id: 'sit', name: '打坐练气', desc: '在洞府吐纳打坐 10 次', goal: 10, stoneK: 0.8, wisdom: 50 },
  { id: 'train', name: '外出历练', desc: '云渊猎妖、寻访奇遇或秘境探幽 3 次', goal: 3, stoneK: 1.2, wisdom: 50 },
  { id: 'tower', name: '通关镇妖塔', desc: '于镇妖塔斩妖胜出或扫荡 1 次', goal: 1, stoneK: 2.0, wisdom: 80 },
  { id: 'craft', name: '丹器开炉', desc: '在丹房炼丹或器室铸器 2 次', goal: 2, stoneK: 1.0, wisdom: 60 },
];

const DAY_RESET_HOUR = 8;

function pad2(n: number): string {
  return (n < 10 ? '0' : '') + n;
}

function dayStamp(nowMs: number): { y: number; m: number; d: number } {
  const d = new Date(nowMs - DAY_RESET_HOUR * 3600 * 1000);
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
}

function dayNo(dayStr: string): number {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(dayStr || ''));
  if (!m) return 0;
  return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
}

function todayKey(nowMs: number): string {
  const t = dayStamp(nowMs);
  return `${t.y}-${pad2(t.m)}-${pad2(t.d)}`;
}

function todayNo(nowMs: number): number {
  const t = dayStamp(nowMs);
  return t.y * 10000 + t.m * 100 + t.d;
}

function calcStoneBase(state: GameStateData): number {
  const need = Math.max(100, Number(state.need) || 100);
  return Math.max(20, Math.round(need * 0.12));
}

function calcWisdomMult(state: GameStateData): number {
  return Math.max(1, 1 + state.rank * 0.18);
}

/**
 * 每日日课系统（纯核心模块，无 cc/DOM 依赖，以本地 08:00 为日界且防系统时间回拨刷奖）。
 */
export class DailySystem {
  static ensureDay(state: GameStateData, nowMs: number): DailyStateData {
    const tk = todayKey(nowMs);
    const tn = todayNo(nowMs);
    const raw = (state as GameStateData & { daily?: DailyStateData }).daily;
    if (!raw || typeof raw !== 'object') {
      const fresh: DailyStateData = {
        day: tk,
        prog: { sit: 0, train: 0, tower: 0, craft: 0 },
        claimed: [],
        bonusClaimed: false,
      };
      (state as GameStateData & { daily?: DailyStateData }).daily = fresh;
      return fresh;
    }
    const sd = dayNo(raw.day);
    if (sd === 0) {
      raw.day = tk;
    } else if (tn > sd) {
      raw.day = tk;
      raw.prog = { sit: 0, train: 0, tower: 0, craft: 0 };
      raw.claimed = [];
      raw.bonusClaimed = false;
    }
    if (!raw.prog || typeof raw.prog !== 'object') raw.prog = {};
    if (!Array.isArray(raw.claimed)) raw.claimed = [];
    for (const t of DAILY_TASKS) {
      const v = raw.prog[t.id];
      raw.prog[t.id] = typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(t.goal, Math.floor(v)) : 0;
    }
    return raw;
  }

  static bump(state: GameStateData, kind: DailyTaskId, count = 1, nowMs = Date.now()): void {
    const def = DAILY_TASKS.find((t) => t.id === kind);
    if (!def) return;
    const d = this.ensureDay(state, nowMs);
    const add = Number.isFinite(count) && count > 0 ? Math.floor(count) : 1;
    d.prog[kind] = Math.min(def.goal, (d.prog[kind] ?? 0) + add);
  }

  static getOverview(state: GameStateData, nowMs = Date.now()): DailyOverview {
    const d = this.ensureDay(state, nowMs);
    const stoneBase = calcStoneBase(state);
    const wMult = calcWisdomMult(state);
    const tasks: DailyTaskView[] = DAILY_TASKS.map((t) => {
      const prog = Math.min(t.goal, d.prog[t.id] ?? 0);
      const done = prog >= t.goal;
      const claimed = d.claimed.includes(t.id);
      return {
        id: t.id,
        name: t.name,
        desc: t.desc,
        goal: t.goal,
        prog,
        done,
        claimed,
        rewardStone: Math.max(15, Math.round(stoneBase * t.stoneK)),
        rewardWisdom: Math.max(20, Math.round(t.wisdom * wMult)),
      };
    });
    const completedCount = tasks.filter((t) => t.done).length;
    const allDone = completedCount === tasks.length;
    const bonusClaimed = Boolean(d.bonusClaimed);
    const claimableCount =
      tasks.filter((t) => t.done && !t.claimed).length + (allDone && !bonusClaimed ? 1 : 0);
    return {
      day: d.day,
      tasks,
      completedCount,
      claimableCount,
      allDone,
      bonusClaimed,
      bonusStone: Math.max(50, Math.round(stoneBase * 3.0)),
      bonusWisdom: Math.max(60, Math.round(120 * wMult)),
    };
  }

  static claimTask(
    state: GameStateData,
    taskId: DailyTaskId,
    nowMs = Date.now(),
  ): { ok: boolean; stone: number; wisdom: number; message: string } {
    const d = this.ensureDay(state, nowMs);
    const ov = this.getOverview(state, nowMs);
    const item = ov.tasks.find((t) => t.id === taskId);
    if (!item) return { ok: false, stone: 0, wisdom: 0, message: '未找到该日课任务。' };
    if (!item.done) return { ok: false, stone: 0, wisdom: 0, message: `【${item.name}】尚未完成（${item.prog}/${item.goal}）。` };
    if (item.claimed) return { ok: false, stone: 0, wisdom: 0, message: `【${item.name}】今日奖励已领取。` };
    d.claimed.push(taskId);
    state.stone += item.rewardStone;
    state.wisdom += item.rewardWisdom;
    return {
      ok: true,
      stone: item.rewardStone,
      wisdom: item.rewardWisdom,
      message: `完成日课【${item.name}】：灵石 +${item.rewardStone}，悟道 +${item.rewardWisdom}！`,
    };
  }

  static claimAllBonus(
    state: GameStateData,
    nowMs = Date.now(),
  ): { ok: boolean; stone: number; wisdom: number; message: string } {
    const d = this.ensureDay(state, nowMs);
    const ov = this.getOverview(state, nowMs);
    if (!ov.allDone) {
      return { ok: false, stone: 0, wisdom: 0, message: `需完成今日全部 ${ov.tasks.length} 项日课方可开启全勤礼匣。` };
    }
    if (ov.bonusClaimed) return { ok: false, stone: 0, wisdom: 0, message: '今日九霄全勤礼匣已领取。' };
    d.bonusClaimed = true;
    state.stone += ov.bonusStone;
    state.wisdom += ov.bonusWisdom;
    InventorySystem.add(state, 'dan1', '下品聚灵丹', 1);
    return {
      ok: true,
      stone: ov.bonusStone,
      wisdom: ov.bonusWisdom,
      message: `开启九霄日课礼匣：灵石 +${ov.bonusStone}，悟道 +${ov.bonusWisdom}，下品聚灵丹 ×1！`,
    };
  }
}
