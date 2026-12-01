import {
  SECT_BY_ID,
  SECT_DAILY_ERRAND_LIMIT,
  SECT_ERRANDS,
  SECT_MAX_HALL_LV,
  SECT_RANKS,
  SECT_SKILLS,
  SECT_TREASURES,
  SECTS,
  SectErrandId,
  SectId,
  SectSkillId,
  SectTreasureId,
} from '../data/SectData';
import { needOf } from '../data/ProgressionData';
import { addActiveExp } from './ProgressionMath';
import type { GameStateData, SectState } from './GameState';

export interface SectActionResult {
  ok: boolean;
  message: string;
}

export interface SectBonuses {
  powerMult: number;
  expMult: number;
  alchemyMult: number;
  breakBonus: number;
}

function dayKey(now: number): string {
  const d = new Date(now);
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
}

export function createDefaultSectState(): SectState {
  return {
    id: null,
    rank: 0,
    contrib: 0,
    hallLv: 1,
    hallExp: 0,
    dayKey: '',
    incenseDone: false,
    salaryDone: false,
    errandsDone: 0,
    skills: { sword_art: 0, qi_art: 0, dan_art: 0, heart_art: 0 },
  };
}

export function normalizeSectState(raw: unknown): SectState {
  const def = createDefaultSectState();
  if (!raw || typeof raw !== 'object') return def;
  const o = raw as Record<string, unknown>;
  const validId = typeof o.id === 'string' && Object.prototype.hasOwnProperty.call(SECT_BY_ID, o.id)
    ? (o.id as SectId)
    : null;
  const sk = (o.skills && typeof o.skills === 'object' ? o.skills : {}) as Record<string, unknown>;
  const clampInt = (v: unknown, fb: number, min: number, max: number): number => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.max(min, Math.min(max, Math.floor(n)));
  };
  return {
    id: validId,
    rank: clampInt(o.rank, 0, 0, SECT_RANKS.length - 1),
    contrib: Math.max(0, Math.floor(Number(o.contrib) || 0)),
    hallLv: clampInt(o.hallLv, 1, 1, SECT_MAX_HALL_LV),
    hallExp: Math.max(0, Math.floor(Number(o.hallExp) || 0)),
    dayKey: typeof o.dayKey === 'string' ? o.dayKey : '',
    incenseDone: Boolean(o.incenseDone),
    salaryDone: Boolean(o.salaryDone),
    errandsDone: clampInt(o.errandsDone, 0, 0, SECT_DAILY_ERRAND_LIMIT),
    skills: {
      sword_art: clampInt(sk.sword_art, 0, 0, 5),
      qi_art: clampInt(sk.qi_art, 0, 0, 5),
      dan_art: clampInt(sk.dan_art, 0, 0, 5),
      heart_art: clampInt(sk.heart_art, 0, 0, 5),
    },
  };
}

/** 完整宗门系统纯逻辑（零 cc 依赖）：择宗、上香、俸禄、晋升、建宗、差事、传功、藏宝阁。 */
export class SectSystem {
  static ensureDay(state: GameStateData, now: number): void {
    const key = dayKey(now);
    if (state.sect.dayKey !== key) {
      state.sect.dayKey = key;
      state.sect.incenseDone = false;
      state.sect.salaryDone = false;
      state.sect.errandsDone = 0;
    }
  }

  static getBonuses(state: GameStateData): SectBonuses {
    const sect = state.sect;
    const def = sect.id ? SECT_BY_ID[sect.id] : null;
    const rankDef = SECT_RANKS[sect.rank] ?? SECT_RANKS[0];
    const hallBonus = (sect.hallLv - 1) * 0.025;
    const sk = sect.skills;
    const powerAdd = (def?.powerBonus ?? 0) + (def ? rankDef.passiveBonus : 0) + hallBonus + sk.sword_art * 0.05;
    const expAdd = (def?.expBonus ?? 0) + (def ? rankDef.passiveBonus : 0) + hallBonus + sk.qi_art * 0.06;
    const alchemyAdd = (def?.alchemyBonus ?? 0) + sk.dan_art * 0.06;
    const breakAdd = (def?.breakBonus ?? 0) + sk.heart_art * 0.015;
    return {
      powerMult: 1 + powerAdd,
      expMult: 1 + expAdd,
      alchemyMult: 1 + alchemyAdd,
      breakBonus: breakAdd,
    };
  }

  static joinSect(state: GameStateData, sectId: SectId, now: number): SectActionResult {
    if (state.zuo) return { ok: false, message: '此身已坐化。' };
    this.ensureDay(state, now);
    const def = SECT_BY_ID[sectId];
    if (!def) return { ok: false, message: '未查到此仙门山门。' };
    if (state.sect.id === sectId) return { ok: false, message: `你已是【${def.name}】门下弟子。` };
    const switched = state.sect.id !== null;
    state.sect.id = sectId;
    if (!switched) {
      state.sect.contrib += 60;
      return { ok: true, message: `拜入【${def.name}】山门！获入门贡献 +60（${def.specialty}）。` };
    }
    // 改投他宗保留 70% 贡献与秘法，职位微降一阶
    state.sect.contrib = Math.floor(state.sect.contrib * 0.7);
    state.sect.rank = Math.max(0, state.sect.rank - 1);
    return { ok: true, message: `改投【${def.name}】门下！秘法完整保留，现为${SECT_RANKS[state.sect.rank].title}。` };
  }

  static worshipIncense(state: GameStateData, now: number): SectActionResult {
    if (state.zuo) return { ok: false, message: '此身已坐化。' };
    if (!state.sect.id) return { ok: false, message: '尚未拜入仙门，请先在大殿择宗入门。' };
    this.ensureDay(state, now);
    if (state.sect.incenseDone) return { ok: false, message: '今日已向祖师上过清香，明日卯时再来。' };
    state.sect.incenseDone = true;
    const contrib = 55 + state.sect.hallLv * 8;
    const stone = 120 + state.rank * 45;
    state.sect.contrib += contrib;
    state.sect.hallExp += 25;
    state.stone += stone;
    state.stats.stoneEarned = (state.stats.stoneEarned || 0) + stone;
    this.tryLevelUpHall(state);
    return { ok: true, message: `敬奉三炷清香！得宗门贡献 +${contrib}、灵石 +${stone}，宗门香火更盛。` };
  }

  static claimDailySalary(state: GameStateData, now: number): SectActionResult {
    if (state.zuo) return { ok: false, message: '此身已坐化。' };
    if (!state.sect.id) return { ok: false, message: '尚未拜入仙门，无俸禄可领。' };
    this.ensureDay(state, now);
    if (state.sect.salaryDone) return { ok: false, message: '今日宗门俸禄已领，明日卯时重置。' };
    const def = SECT_BY_ID[state.sect.id];
    const rankDef = SECT_RANKS[state.sect.rank] ?? SECT_RANKS[0];
    const hallMult = 1 + (state.sect.hallLv - 1) * 0.12;
    const stone = Math.round(rankDef.salaryStone * hallMult);
    const contrib = Math.round(rankDef.salaryContrib * hallMult);
    const herb = def.dailyHerb + state.sect.rank * 3;
    const ore = def.dailyOre + state.sect.rank * 4;
    state.sect.salaryDone = true;
    state.stone += stone;
    state.stats.stoneEarned = (state.stats.stoneEarned || 0) + stone;
    state.sect.contrib += contrib;
    state.herb += herb;
    state.ore += ore;
    return {
      ok: true,
      message: `领取【${rankDef.title}】俸禄：灵石 +${stone}、贡献 +${contrib}、灵草 +${herb}、矿石 +${ore}！`,
    };
  }

  static getDonateCost(state: GameStateData): number {
    return Math.round(280 * Math.pow(1.45, state.sect.hallLv - 1));
  }

  static donateBuildSect(state: GameStateData, now: number): SectActionResult {
    if (state.zuo) return { ok: false, message: '此身已坐化。' };
    if (!state.sect.id) return { ok: false, message: '尚未拜入仙门。' };
    this.ensureDay(state, now);
    if (state.sect.hallLv >= SECT_MAX_HALL_LV) return { ok: false, message: '宗门灵脉已臻十阶圆满！' };
    const cost = this.getDonateCost(state);
    if (state.stone < cost) return { ok: false, message: `添砖加瓦需 ${cost} 灵石，当前灵石不足。` };
    state.stone -= cost;
    const contrib = 65 + state.sect.hallLv * 12;
    state.sect.contrib += contrib;
    state.sect.hallExp += 50;
    const leveled = this.tryLevelUpHall(state);
    return {
      ok: true,
      message: leveled
        ? `捐献 ${cost} 灵石！宗门大殿晋升至 Lv.${state.sect.hallLv}，全宗灵脉与战力再涨，得贡献 +${contrib}！`
        : `捐献 ${cost} 灵石修缮山门，得贡献 +${contrib}（宗门灵脉 ${state.sect.hallExp}/${this.hallExpNeed(state.sect.hallLv)}）。`,
    };
  }

  static hallExpNeed(lv: number): number {
    return lv * 100;
  }

  private static tryLevelUpHall(state: GameStateData): boolean {
    let up = false;
    while (state.sect.hallLv < SECT_MAX_HALL_LV) {
      const need = this.hallExpNeed(state.sect.hallLv);
      if (state.sect.hallExp < need) break;
      state.sect.hallExp -= need;
      state.sect.hallLv += 1;
      up = true;
    }
    return up;
  }

  static promoteRank(state: GameStateData): SectActionResult {
    if (state.zuo) return { ok: false, message: '此身已坐化。' };
    if (!state.sect.id) return { ok: false, message: '尚未拜入仙门。' };
    const next = SECT_RANKS[state.sect.rank + 1];
    if (!next) return { ok: false, message: '你已贵为太上宗主，位极仙门！' };
    if (state.rank < next.needRealm) {
      return { ok: false, message: `晋升【${next.title}】需更高修为境界（当前修为尚浅）。` };
    }
    if (state.sect.contrib < next.needContrib) {
      return { ok: false, message: `晋升【${next.title}】需消耗 ${next.needContrib} 宗门贡献（当前 ${state.sect.contrib}）。` };
    }
    state.sect.contrib -= next.needContrib;
    state.sect.rank = next.level;
    return {
      ok: true,
      message: `宗门授印！你晋升为【${next.title}】，宗门修炼与战力加成永久提升至 +${Math.round(next.passiveBonus * 100)}%！`,
    };
  }

  static doErrand(state: GameStateData, errandId: SectErrandId, now: number): SectActionResult {
    if (state.zuo) return { ok: false, message: '此身已坐化。' };
    if (!state.sect.id) return { ok: false, message: '尚未拜入仙门，无法领取宗门差事。' };
    this.ensureDay(state, now);
    if (state.sect.errandsDone >= SECT_DAILY_ERRAND_LIMIT) {
      return { ok: false, message: `今日 ${SECT_DAILY_ERRAND_LIMIT} 次宗门差事已圆满，明日卯时重置。` };
    }
    const errand = SECT_ERRANDS.find(e => e.id === errandId);
    if (!errand) return { ok: false, message: '未知宗门差事。' };
    if (state.sect.rank < errand.minRank) {
      const reqTitle = SECT_RANKS[errand.minRank]?.title ?? '内门弟子';
      return { ok: false, message: `【${errand.name}】需晋升至【${reqTitle}】方可接取。` };
    }
    state.sect.errandsDone += 1;
    const hallMult = 1 + (state.sect.hallLv - 1) * 0.1;
    const contrib = Math.round(errand.contrib * hallMult);
    const stone = Math.round((errand.stoneBase + state.rank * 42) * hallMult);
    const expGain = Math.max(15, Math.floor(addActiveExp(state, needOf(state.rank) * errand.expRatio, now)));
    state.sect.contrib += contrib;
    state.stone += stone;
    state.stats.stoneEarned = (state.stats.stoneEarned || 0) + stone;
    state.bag.push({ t: errand.matId });
    return {
      ok: true,
      message: `完成【${errand.name}】（${state.sect.errandsDone}/${SECT_DAILY_ERRAND_LIMIT}）：贡献 +${contrib}、修为 +${expGain}、灵石 +${stone}！`,
    };
  }

  static getSkillCost(state: GameStateData, skillId: SectSkillId): number {
    const def = SECT_SKILLS.find(s => s.id === skillId);
    if (!def) return 9999;
    const lv = state.sect.skills[skillId] ?? 0;
    return def.baseContrib + lv * def.stepContrib;
  }

  static learnSkill(state: GameStateData, skillId: SectSkillId): SectActionResult {
    if (state.zuo) return { ok: false, message: '此身已坐化。' };
    if (!state.sect.id) return { ok: false, message: '尚未拜入仙门，无法入传功阁参悟。' };
    const def = SECT_SKILLS.find(s => s.id === skillId);
    if (!def) return { ok: false, message: '未知镇宗秘法。' };
    const lv = state.sect.skills[skillId] ?? 0;
    if (lv >= def.maxLv) return { ok: false, message: `【${def.name}】已参悟至 ${def.maxLv} 重圆满！` };
    const cost = this.getSkillCost(state, skillId);
    if (state.sect.contrib < cost) {
      return { ok: false, message: `参悟【${def.name}】第 ${lv + 1} 重需 ${cost} 宗门贡献（当前 ${state.sect.contrib}）。` };
    }
    state.sect.contrib -= cost;
    state.sect.skills[skillId] = lv + 1;
    return { ok: true, message: `传功阁参悟成功！【${def.name}】晋升至第 ${lv + 1} 重（${def.desc}）！` };
  }

  static redeemTreasure(state: GameStateData, treasureId: SectTreasureId, now: number): SectActionResult {
    if (state.zuo) return { ok: false, message: '此身已坐化。' };
    if (!state.sect.id) return { ok: false, message: '尚未拜入仙门，无权开启藏宝阁。' };
    const def = SECT_TREASURES.find(t => t.id === treasureId);
    if (!def) return { ok: false, message: '藏宝阁无此宝物。' };
    if (state.sect.rank < def.minRank) {
      return { ok: false, message: `兑换【${def.name}】需宗门职位达到【${SECT_RANKS[def.minRank].title}】。` };
    }
    if (state.sect.contrib < def.costContrib) {
      return { ok: false, message: `兑换【${def.name}】需 ${def.costContrib} 宗门贡献（当前 ${state.sect.contrib}）。` };
    }
    state.sect.contrib -= def.costContrib;
    if (treasureId === 'heart_mirror') state.guardMirror += 1;
    else if (treasureId === 'guard_array') state.guardArray += 1;
    else if (treasureId === 'tianji') state.tianji += 1;
    else if (treasureId === 'dan2') state.bag.push({ t: 'dan2' });
    else if (treasureId === 'insight_dew') {
      const expGain = Math.max(25, Math.floor(addActiveExp(state, needOf(state.rank) * 0.25, now)));
      state.insight += 2;
      return { ok: true, message: `服下【洗髓悟道露】！修为 +${expGain}、悟道值 +2！` };
    } else if (treasureId === 'sect_egg') {
      state.eggs.push(state.rank >= 9 ? 'crane' : 'fox');
      return { ok: true, message: `请得【镇宗灵兽卵】×1，已入灵兽栏待孵化！` };
    }
    return { ok: true, message: `以 ${def.costContrib} 宗门贡献请得【${def.name}】×1！` };
  }

  static getOverviewLines(state: GameStateData, now: number): string {
    this.ensureDay(state, now);
    const s = state.sect;
    if (!s.id) {
      return [
        '尚未拜入仙门 · 四大仙门虚席以待：',
        ...SECTS.map(sec => `· ${sec.name}：${sec.specialty}`),
      ].join('\n');
    }
    const def = SECT_BY_ID[s.id];
    const rankDef = SECT_RANKS[s.rank] ?? SECT_RANKS[0];
    const nextRank = SECT_RANKS[s.rank + 1];
    const b = this.getBonuses(state);
    return [
      `【${def.name}】Lv.${s.hallLv}  ·  ${rankDef.title}  ·  贡献 ${s.contrib}`,
      `「${def.motto}」`,
      `宗门总加成：战力 +${Math.round((b.powerMult - 1) * 100)}% · 修炼 +${Math.round((b.expMult - 1) * 100)}% · 破境 +${Math.round(b.breakBonus * 1000) / 10}%`,
      `今日香火：${s.incenseDone ? '已上香' : '可免费上香'}  ·  俸禄：${s.salaryDone ? '已领' : '可领'}  ·  差事：${s.errandsDone}/${SECT_DAILY_ERRAND_LIMIT}`,
      nextRank ? `晋升【${nextRank.title}】：需贡献 ${nextRank.needContrib}（建宗需 ${this.getDonateCost(state)} 灵石）` : '已居太上宗主之位，执掌一宗气运！',
    ].join('\n');
  }
}
