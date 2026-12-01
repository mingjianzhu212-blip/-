import { QUALITY_COLORS, THEME_COLORS } from './ThemeTokens';

export type PathId = 'sword' | 'body' | 'dan' | 'array';
export type SexId = 'm' | 'f';
export type TabId = 'cave' | 'town' | 'explore' | 'story' | 'role';
export type FateQuality = 'q-red' | 'q-gold' | 'q-purple' | 'q-blue';
export type NpcId = 'taixu' | 'stele' | 'cuijiu';

export interface PathConfig {
  id: PathId;
  mark: string;
  name: string;
  color: string;
  motto: string;
  brief: string;
  skill: string;
  skillDesc: string;
  /** [悟性, 气运, 根骨] */
  apt: [number, number, number];
  /** 道心基础派生偏移；仅用于缺少既有 mind 字段时的纯计算。 */
  mindOffset: number;
}

export interface FateConfig {
  id: string;
  name: string;
  desc: string;
  q: FateQuality;
  bonus: [number, number, number];
  /** 可选道心词条修正；未配置时按 0，避免擅自新增数值。 */
  mindBonus?: number;
}

export interface GuideStepConfig {
  index: number;
  id: string;
  stepNo: string;
  tab: TabId;
  who: string;
  text: string;
  cta: string;
  clickBar: boolean;
  targetNode: string | null;
  tabTargetNode?: string;
  after?: string;
  reward?: 'dan1';
}

export interface NpcConfig {
  id: NpcId;
  title: string;
  artKey: 'NPC_TAIXU' | 'NPC_SHENBEI' | 'NPC_CUIJIU';
  btnText: string;
  say: string;
}

export interface BountyConfig {
  id: number;
  title: string;
  desc: string;
  stone: number;
  exp?: number;
  herb?: number;
}

export const RANDOM_NAMES: readonly string[] = [
  '青玄子', '无涯客', '寒山雪', '听竹', '问心', '太乙', '长风', '归墟', '孤鸿', '云间散人',
  '沈砚', '裴照', '谢无咎',
];

export const PATHS: readonly PathConfig[] = [
  { id: 'sword', mark: '剑', name: '剑修', color: THEME_COLORS.JADE, motto: '一剑破万法', brief: '剑修 · 前中段凌厉 · 破军斩', skill: '破军斩', skillDesc: '剑意爆发 ×1.5', apt: [84, 74, 78], mindOffset: 4 },
  { id: 'body',  mark: '岳', name: '体修', color: THEME_COLORS.GOLD, motto: '肉身镇山河', brief: '体修 · 稳健护持 · 护持',   skill: '护持镇岳', skillDesc: '重击并护体',   apt: [66, 76, 94], mindOffset: 6 },
  { id: 'dan',   mark: '炉', name: '丹修', color: THEME_COLORS.CINNABAR, motto: '九转炼长生', brief: '丹修 · 中后段称雄 · 催丹', skill: '丹火焚邪', skillDesc: '灼伤并回气',   apt: [90, 82, 64], mindOffset: 2 },
  { id: 'array', mark: '卦', name: '阵修', color: QUALITY_COLORS['q-purple'], motto: '布阵夺天机', brief: '阵修 · 首尾皆盛 · 点阵',   skill: '星轨点阵', skillDesc: '破甲镇压',     apt: [92, 80, 68], mindOffset: 3 },
];

export const FATE_POOL: readonly FateConfig[] = [
  { id: 'f1', name: '无名之碑', desc: '破境 +8%',  q: 'q-red',    bonus: [6, 8, 4] },
  { id: 'f2', name: '前世残影', desc: '轮回留痕',  q: 'q-red',    bonus: [8, 6, 2] },
  { id: 'f3', name: '天品灵根', desc: '修炼 +25%', q: 'q-gold',   bonus: [5, 7, 6] },
  { id: 'f4', name: '福缘深厚', desc: '奇遇率升',  q: 'q-gold',   bonus: [2, 12, 2] },
  { id: 'f5', name: '道心通明', desc: '悟道 +20%', q: 'q-purple', bonus: [10, 4, 2] },
  { id: 'f6', name: '青莲剑骨', desc: '战力 +12%', q: 'q-purple', bonus: [4, 3, 9] },
  { id: 'f7', name: '药王传人', desc: '炼丹 +15%', q: 'q-blue',   bonus: [6, 4, 2] },
  { id: 'f8', name: '吐纳如鲸', desc: '打坐 +18%', q: 'q-blue',   bonus: [3, 3, 6] },
  { id: 'f9', name: '铁骨铮铮', desc: '反噬减半',  q: 'q-blue',   bonus: [1, 2, 8] },
];

const QI_NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'] as const;

export const RANKS: readonly string[] = [
  ...Array.from({ length: 9 }, (_, i) => `炼气${QI_NUMERALS[i]}层`),
  '筑基初期', '筑基中期', '筑基后期',
  '金丹初期', '金丹中期', '金丹后期',
  '元婴初期', '元婴中期', '元婴后期',
  '化神初期', '化神中期', '化神后期',
  '炼虚境', '合体境', '大乘境', '渡劫期', '飞升',
];

export const TOP_RANK = RANKS.length - 1;
export const BIG_RANKS: readonly number[] = [0, 9, 12, 15, 18, 21, 22, 23, 24, 25];

export const GUIDE_STEPS: readonly GuideStepConfig[] = [
  { index: 0, id: 'create', stepNo: '1/8', tab: 'cave', who: '太虚真人 · 测灵台', text: '择乾坤、定道号、择道途，再摇三槽先天气运。定下道心，便踏入仙途。', cta: '踏入仙途', clickBar: false, targetNode: null },
  { index: 1, id: 'cave', stepNo: '2/8', tab: 'cave', who: '太虚真人 · 入洞府', text: '站住。……测灵台动静不小，是你把古碑惊动的？既入我门便跟紧老道，灵气不咬人，乱练才要命。', cta: '点击此处继续 ▸', clickBar: true, targetNode: null },
  { index: 2, id: 'sit', stepNo: '3/8', tab: 'cave', who: '太虚真人 · 吐纳引气', text: '先点左下角【吐纳打坐】，引山间灵气入丹田（连点两次攒满炼气一层修为）。', cta: '请点击高亮的【吐纳打坐】', clickBar: false, targetNode: 'BtnSit' },
  { index: 3, id: 'brk', stepNo: '4/8', tab: 'cave', who: '太虚真人 · 首次破境', text: '气感已满！点中央朱砂大印【破境】，冲开炼气二层！', cta: '请点击高亮的中央【破境】', clickBar: false, targetNode: 'BtnBreak' },
  { index: 4, id: 'field', stepNo: '5/8', tab: 'cave', who: '太虚真人 · 后山灵田', text: '光枯坐不行，点【灵田】种下第一茬青灵草并收获（之后还能去丹房炼破境丹）。', cta: '请点击高亮的【灵田】', clickBar: false, targetNode: 'BtnField', reward: 'dan1' },
  { index: 5, id: 'bag', stepNo: '6/8', tab: 'cave', who: '太虚真人 · 赠破境丹', text: '老道悄悄往你【储物袋】塞了颗下品破境丹，点开服食涨一波修为。', cta: '请点击高亮的【储物袋】并服食', clickBar: false, targetNode: 'BtnBag' },
  { index: 6, id: 'tower', stepNo: '7/8', tab: 'town', who: '太虚真人 · 镇妖塔', text: '镇妖塔那边有异动！切到底栏【城镇】进【镇妖塔】试手，用上你的本命绝技！', cta: '去【城镇】→ 点击【镇妖塔】', clickBar: false, targetNode: 'BtnTower', tabTargetNode: 'TabBtnTown' },
  { index: 7, id: 'stele', stepNo: '8/8', tab: 'role', who: '太虚真人 · 交棒沈碑', text: '好身手！切到底栏【人物】去识人录拜见后山守碑人【沈碑】，往后的仙途便靠你自己了。', cta: '去【人物】→ 拜见【沈碑】', clickBar: false, targetNode: 'NpcRowStele', tabTargetNode: 'TabBtnRole' },
];

export const NPC_CONFIGS: Record<NpcId, NpcConfig> = {
  taixu: {
    id: 'taixu',
    title: '太虚真人 · 引路老道',
    artKey: 'NPC_TAIXU',
    btnText: '多谢师父',
    say: '「修炼急不得，也懒不得。灵田的草熟了就收，丹房的火别断——至于后山那块碑，等你筑基了再细看。」',
  },
  stele: {
    id: 'stele',
    title: '沈碑 · 后山守碑老吏',
    artKey: 'NPC_SHENBEI',
    btnText: '拱手受教',
    say: '「坐。碑上的字，你先看，看不懂的再问。」他合上墨渍斑斑的拓本，死死盯了你的眼睛一眼：「上一世走到这儿的人，也像你这样。」',
  },
  cuijiu: {
    id: 'cuijiu',
    title: '崔九 · 镇妖塔老卒',
    artKey: 'NPC_CUIJIU',
    btnText: '记下了',
    say: '「往上的人我记着，退下来的人我也记着。你最奇怪——两头我都记不着。后山那位老吏若问起，替我带句话：第三根钉子松了。」',
  },
};

export const TOWN_BOUNTIES: readonly BountyConfig[] = [
  { id: 0, title: '巡查清虚山阶妖雾', desc: '协助外门驱散石阶游魂，赏灵石 +35 · 修为 +25', stone: 35, exp: 25 },
  { id: 1, title: '替崔九送一份旧记数册', desc: '将泛黄账册送至镇妖塔石亭，赏灵石 +45 · 青灵草 ×1', stone: 45, herb: 1 },
];
