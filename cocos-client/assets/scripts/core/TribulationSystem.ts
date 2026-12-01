import { BIG_RANKS, RANKS, TOP_RANK } from '../data/GameConfigs';
import { BAL, BREAK_GUARDS, SHOP_CFG, WISDOM, breakPillMeta, breakTierOf, gateCdMs, needOf } from '../data/ProgressionData';
import { GameStateData, recomputeDerived } from './GameState';
import { artBrkPct, affixBreak, breakImprintK, combatPowerBase, expRate, fateBreakBonus, lifeMax, passiveRate, pillBonus, rootOf, wisdomGainAt } from './ProgressionMath';

export interface BreakChancePart { k: string; n: string; v: number }
export interface BreakChanceInfo {
  parts: BreakChancePart[]; raw: number; knee: number; final: number;
  guarantee: boolean; tier: ReturnType<typeof breakTierOf>;
}
export interface BreakOptions {
  pill?: string | null;
  useArray?: boolean;
  useTianji?: boolean;
  rng?: () => number;
  now?: number;
  sectBonus?: number;
}
export interface BreakResult {
  ok: boolean;
  success: boolean;
  message: string;
  rankBefore: number;
  rankAfter: number;
  chance: number;
  raw: number;
  guarantee: boolean;
  gateMs: number;
  lose: number;
  back: number;
  insightGain: number;
  wisdomGain: number;
  usedArray: boolean;
  usedTianji: boolean;
  usedPill: string | null;
  powerBefore: number;
  powerAfter: number;
  rateBefore: number;
  rateAfter: number;
  lifeBefore: number;
  lifeAfter: number;
}

export function countItem(state: GameStateData, id: string): number {
  return state.bag.reduce((n, x) => n + (x.t === id ? (x.q ?? 1) : 0), 0);
}

export function removeItems(state: GameStateData, id: string, count = 1): number {
  let left = Math.max(0, count | 0);
  for (const item of state.bag) {
    if (left <= 0) break;
    if (item.t !== id) continue;
    const have = item.q ?? 1;
    const take = Math.min(have, left);
    item.q = have - take;
    left -= take;
  }
  state.bag = state.bag.filter(x => (x.q ?? 1) > 0);
  return Math.max(0, count | 0) - left;
}

export function pillValid(state: GameStateData, pillId: string): boolean {
  const want = breakPillMeta(breakTierOf(state.rank).pill);
  const has = breakPillMeta(pillId);
  return has.seg && want.seg ? has.seg >= want.seg : has.tier >= want.tier;
}

export function breakSoftKnee(raw: number): number {
  return raw <= BAL.breakBase ? raw : BAL.breakBase + (raw - BAL.breakBase) * 0.15;
}

export function breakChanceParts(state: GameStateData, opts: Pick<BreakOptions, 'pill' | 'useArray' | 'useTianji' | 'now' | 'sectBonus'> = {}): BreakChanceInfo {
  const now = opts.now ?? Date.now();
  const tier = breakTierOf(state.rank);
  const parts: BreakChancePart[] = [
    { k: 'base', n: '段位基础', v: tier.base },
    { k: 'root', n: '灵根', v: rootOf(state).bonus },
    { k: 'danLv', n: '丹道 · 炉火', v: Math.min(state.dan, 10) * (BAL.danR / 100) },
    { k: 'imprint', n: '转世印记', v: breakImprintK(state) },
    { k: 'pill', n: '已服丹药', v: pillBonus(state, now) },
    { k: 'affix', n: '洗练词条', v: affixBreak(state) },
    { k: 'art', n: '破器', v: artBrkPct(state) },
    { k: 'fail', n: '失败积累', v: Math.min(WISDOM.failCap, state.failBonus || 0) },
    { k: 'fate', n: '先天气运', v: fateBreakBonus(state) },
  ];
  if (opts.pill && pillValid(state, opts.pill)) parts.push({ k: 'pillUse', n: '本次服食', v: breakPillMeta(opts.pill).bonus });
  if (opts.useArray) parts.push({ k: 'array', n: '护道阵法', v: SHOP_CFG.guardArrayBonus });
  const sect = Math.max(0, opts.sectBonus ?? 0);
  if (sect > 0) parts.push({ k: 'sect', n: '宗门护法', v: sect });
  const raw = parts.reduce((a, p) => a + p.v, 0);
  const knee = breakSoftKnee(raw);
  const final = Math.max(BAL.breakMin, Math.min(BAL.breakMax, knee));
  return { parts, raw, knee, final, guarantee: !!opts.useTianji, tier };
}

export function breakChanceFinal(state: GameStateData, opts: Pick<BreakOptions, 'pill' | 'useArray' | 'now' | 'sectBonus'> = {}): number {
  return breakChanceParts(state, opts).final;
}

export function failureLoss(state: GameStateData, now = Date.now()): number {
  const tier = breakTierOf(state.rank);
  const loseRaw = Math.floor(needOf(state.rank) * tier.lose);
  const loseCap = Math.floor(expRate(state, now) * 86400 * BAL.breakLossCapDays);
  return Math.min(loseRaw, loseCap);
}

export function breakthrough(state: GameStateData, opts: BreakOptions = {}): BreakResult {
  const now = opts.now ?? Date.now();
  const rankBefore = state.rank;
  const empty = (message: string): BreakResult => ({
    ok: false, success: false, message, rankBefore, rankAfter: rankBefore,
    chance: breakChanceFinal(state, opts), raw: 0, guarantee: false, gateMs: 0,
    lose: 0, back: 0, insightGain: 0, wisdomGain: 0, usedArray: false,
    usedTianji: false, usedPill: null, powerBefore: combatPowerBase(state), powerAfter: combatPowerBase(state),
    rateBefore: passiveRate(state, now), rateAfter: passiveRate(state, now),
    lifeBefore: lifeMax(state), lifeAfter: lifeMax(state),
  });
  if (rankBefore >= TOP_RANK) return empty('已经飞升，人间再无可破之境。');
  const gateMs = gateCdMs(rankBefore);
  if (gateMs > 0 && state.secludeUntil > now) return empty('境界壁垒未消：上一境初成、气机未固，须待闭关结束方可再破。');
  const need = needOf(rankBefore);
  if (state.exp < need) return empty(`修为不足，先攒到 ${need}。`);
  const pillId = opts.pill || null;
  if (pillId) {
    if (!breakPillMeta(pillId).tier) return empty('此物不可作破境之用。');
    if (countItem(state, pillId) <= 0) return empty(`背包里没有【${breakPillMeta(pillId).name}】。`);
    if (!pillValid(state, pillId)) return empty(`【${RANKS[rankBefore]}】期，需【${breakPillMeta(breakTierOf(rankBefore).pill).name}】以上。`);
  }
  const useArray = !!opts.useArray && state.guardArray > 0;
  const useTianji = !!opts.useTianji && state.tianji > 0;
  if (opts.useArray && !useArray) return empty('没有护道阵法，可去天机阁兑换。');
  if (opts.useTianji && !useTianji) return empty('没有天机令，可去天机阁兑换。');

  const epiphany = state.insight >= WISDOM.full;
  const guarantee = useTianji || epiphany;
  const info = breakChanceParts(state, { ...opts, useArray, useTianji });
  const p = guarantee ? 1 : info.final;
  const powerBefore = combatPowerBase(state);
  const rateBefore = passiveRate(state, now);
  const lifeBefore = lifeMax(state);
  if (useArray) state.guardArray--;

  const success = guarantee || (opts.rng ?? Math.random)() < p;
  let lose = 0;
  let back = 0;
  let insightGain = 0;
  let wisdomGain = 0;
  let message = '';
  if (success) {
    state.exp = Math.max(0, state.exp - need);
    state.rank++;
    if (gateMs > 0) state.secludeUntil = now + gateMs;
    state.life.brk++;
    state.failBonus = 0;
    if (epiphany) state.insight = 0;
    recomputeDerived(state);
    message = `突破成功！踏入【${RANKS[state.rank]}】`;
  } else {
    state.failBonus = Math.min(WISDOM.failCap, state.failBonus + WISDOM.failStep);
    const insightBefore = state.insight;
    state.insight = Math.min(WISDOM.full, insightBefore + WISDOM.perFail);
    insightGain = state.insight - insightBefore;
    wisdomGain = wisdomGainAt(state, WISDOM.wisdomPerFail);
    state.wisdom += wisdomGain;
    lose = failureLoss(state, now);
    if (state.guardMirror > 0) {
      back = Math.floor(lose * 0.5);
      state.exp = Math.max(0, state.exp - lose + back);
      state.guardMirror--;
    } else {
      state.exp = Math.max(0, state.exp - lose);
    }
    message = `突破失败，修为散去 ${lose}（${info.tier.name}段扣 ${Math.round(info.tier.lose * 100)}%）。`;
  }
  if (pillId) removeItems(state, pillId, 1);
  if (useTianji) state.tianji--;
  recomputeDerived(state);
  return {
    ok: true, success, message, rankBefore, rankAfter: state.rank,
    chance: p, raw: info.raw, guarantee, gateMs, lose, back, insightGain, wisdomGain,
    usedArray: useArray, usedTianji: useTianji, usedPill: pillId,
    powerBefore, powerAfter: combatPowerBase(state), rateBefore, rateAfter: passiveRate(state, now),
    lifeBefore, lifeAfter: lifeMax(state),
  };
}

export const guardMeta = (id: keyof typeof BREAK_GUARDS) => ({ id, ...BREAK_GUARDS[id] });

/** 判断当前境界向下一层冲击是否属于跨越式大境界天劫（如炼气九层→筑基、筑基后期→金丹等）。 */
export function isMajorTribulation(currentRank: number): boolean {
  const next = (currentRank | 0) + 1;
  return next > 0 && next <= TOP_RANK && BIG_RANKS.includes(next);
}

export interface TribulationScrollReport {
  stamp: string;
  title: string;
  delta: string;
  body: string;
}

/** 生成大境界渡劫三重天雷战报（纯数据推演，零 cc 依赖）。 */
export function buildMajorTribulationReport(params: {
  targetRank: number;
  success: boolean;
  powerBeforeText: string;
  powerAfterText: string;
  lifeBefore: number;
  lifeAfter: number;
  failBonusPct: number;
  insightGain: number;
}): TribulationScrollReport {
  const realmName = RANKS[Math.min(params.targetRank, RANKS.length - 1)] ?? '新境';
  if (params.success) {
    const lifeAfterText = Number.isFinite(params.lifeAfter) ? `${params.lifeAfter}载` : '仙寿无尽';
    return {
      stamp: '九霄渡劫',
      title: `雷尽云开 · 证道【${realmName}】`,
      delta: `战力 ${params.powerBeforeText} → ${params.powerAfterText} · 寿元上限 ${params.lifeBefore} → ${lifeAfterText}`,
      body: [
        '第一重【玄冥罡风雷】：肉身硬撼雷弧，经脉尽洗凡尘；',
        '第二重【赤霄焚心雷】：丹田真火迎击，灵台澄澈不摇；',
        '第三重【紫微问心雷】：一念斩破迷障，漫天劫云化甘霖倒灌百骸！',
      ].join('\n'),
    };
  }
  return {
    stamp: '渡劫受挫',
    title: `劫雷淬体 · 止步【${realmName}】门前`,
    delta: `下次渡劫祝福累计 +${params.failBonusPct}% · 顿悟 +${params.insightGain}`,
    body: [
      '第一重【玄冥罡风雷】：仗护身气机勉力抵住；',
      '第二重【赤霄焚心雷】：气海翻涌，道基微裂；',
      '第三重【紫微问心雷】：天威浩荡震散灵光，虽未破境，劫雷余韵已淬入骨髓，再聚气机必破此关！',
    ].join('\n'),
  };
}
