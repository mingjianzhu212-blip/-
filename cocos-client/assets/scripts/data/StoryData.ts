import type { GameStateData } from '../core/GameState';

export type StoryReward =
  | readonly ['wis', number]
  | readonly ['stoneK', number]
  | readonly ['item', 'guardMirror' | 'guardArray' | 'tianji', number]
  | readonly ['dao', number]
  | readonly ['rep', number];

export interface StoryRankContext {
  heroRank(): number;
}

export interface StoryNode {
  id: string;
  ch: number;
  name: string;
  need: number;
  prog(state: GameStateData, rank: StoryRankContext): number;
  hint: string;
  text: string;
  rw: readonly StoryReward[];
}

/** 旧 js/story.js 的章回标题与中文段数，原文迁移。 */
export const STORY_CHAPTERS = [
  '',
  '第一章 · 无碑之人',
  '第二章 · 丹上之纹',
  '第三章 · 劫主',
  '第四章 · 两边都是真的',
  '第五章 · 叩关',
] as const;

export const STORY_CHAPTER_NUMERALS = [
  '', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四',
  '十五', '十六', '十七', '十八', '十九', '二十', '二十一', '二十二', '二十三', '二十四',
] as const;

export const STORY_ITEM_NAMES: Readonly<Record<string, string>> = {
  guardMirror: '护心镜',
  guardArray: '护道阵法',
  tianji: '天机令',
};

/** 旧 js/story.js 中按 RANK_NAMES 实测校准的境界序号。 */
export const STORY_RK = { jindan: 12, yuanying: 15, huashen: 18, dujie: 24, feisheng: 25 } as const;

const farmN = (state: GameStateData): number => (state.stats && state.stats.farmN) || 0;
const secLayers = (state: GameStateData): number => state.secret && Array.isArray(state.secret.prog)
  ? state.secret.prog.reduce((sum, layer) => sum + (layer | 0), 0)
  : 0;
const claimed = (state: GameStateData, id: string): boolean => {
  const ledger = state.story && state.story.claimed;
  return !!ledger && Object.prototype.hasOwnProperty.call(ledger, id);
};

/** 旧 js/story.js 的完整 24 段任务表；条件、奖励、指路与正文均逐项迁移。 */
export const STORY: readonly StoryNode[] = [
  {
    id: '1-1', ch: 1, name: '碑上无名', need: 1, prog: () => 1, hint: '',
    text: '测灵碑照不出你的命数，反而墨色翻涌。暗处传来一声极轻的叹息：「三千年，碑只黑过两次。」',
    rw: [['wis', 50]],
  },
  {
    id: '1-2', ch: 1, name: '后山守碑人', need: 1,
    prog: state => (state.npcs && state.npcs.stele && state.npcs.stele.met === 1) ? 1 : 0,
    hint: '依太虚真人所言，去人物 · 识人页拜见后山守碑人',
    text: '你依言来到后山。守碑老吏沈碑头也不抬：「坐。碑上的字，你先看，看不懂的再问。」他没问你的名字，却死死盯了你的眼睛一眼。',
    rw: [['wis', 60]],
  },
  {
    id: '1-3', ch: 1, name: '气行周天', need: 1, prog: state => state.rank >= 2 ? 1 : 0,
    hint: '突破至炼气三层',
    text: '夜深吐纳时，你听见地底传来沉闷的潮声——不像海，像某个被钉在山底的庞然大物在缓缓呼吸。',
    rw: [['stoneK', 0.5], ['wis', 80]],
  },
  {
    id: '1-4', ch: 1, name: '塔底有异', need: 3, prog: state => state.towerMax || 0,
    hint: '前往城镇 · 镇妖塔通关三层',
    text: '塔里的妖不像妖，越往上越像从「门那边」漏下来的影子。数妖的老卒崔九把长枪靠在墙边：塔不是镇妖的，是钉东西的——你每上一层，钉子松一分。',
    rw: [['item', 'guardMirror', 1]],
  },
  {
    id: '1-4b', ch: 1, name: '塔门口的数', need: 1,
    prog: state => claimed(state, '1-4') ? 1 : 0,
    hint: '去镇妖塔门口看看守塔老卒崔九的记数册',
    text: '崔九翻开泛黄的册子：「往上的人我记着，退下来的人我也记着。你最奇怪——两头我都记不着。后山那位老吏若问起，替我带句话：第三根钉子松了。」',
    rw: [],
  },
  {
    id: '1-5', ch: 1, name: '章回 · 影子慢了半息', need: 1, prog: () => 1, hint: '',
    text: '深夜你回看后山测灵碑：漆黑的碑面上，你的人形影子——比你慢了半息才动。沈碑站在暗影里，破天荒多说了一句：「上一世走到这儿的人，也发现了这件事。」',
    rw: [['wis', 100]],
  },
  {
    id: '2-1', ch: 2, name: '初开丹炉', need: 1,
    prog: state => (state.mastery && state.mastery.alchemyExp > 0) ? 1 : 0,
    hint: '在炼丹房开一炉',
    text: '丹成时丹面有云状细纹，像某种你没见过的字。',
    rw: [['wis', 60]],
  },
  {
    id: '2-2', ch: 2, name: '田里第一茬', need: 5, prog: farmN, hint: '在灵田收满五畦',
    text: '第一茬自己种的灵草，比坊市买的苦，但扎实。',
    rw: [['stoneK', 1]],
  },
  {
    id: '2-3', ch: 2, name: '丹纹成印', need: 1,
    prog: state => state.rank >= STORY_RK.jindan ? 1 : 0, hint: '修为到金丹',
    text: '内视丹田：金丹上有一道极细的纹，像半枚没刻完的印。',
    rw: [['wis', 150]],
  },
  {
    id: '2-4', ch: 2, name: '秘境留言', need: 10, prog: secLayers, hint: '秘境合计探至十层',
    text: '石壁上前人刻字：「别往上修了。越往上，它越看得见你。」落款：天骄榜第七。',
    rw: [['item', 'tianji', 1]],
  },
  {
    id: '2-5', ch: 2, name: '章回 · 锁孔在门这边', need: 1, prog: () => 1, hint: '',
    text: '你梦见天门——门上没有锁。锁孔在门这一侧。有人进去后，把自己和「它」关在了一起。',
    rw: [['wis', 200]],
  },
  {
    id: '3-1', ch: 3, name: '第二封信', need: 1, prog: () => 1, hint: '',
    text: '字条再现：「丹上的纹看见了？那是我斩下来的一缕魂，藏了三千年。」',
    rw: [['wis', 100]],
  },
  {
    id: '3-2', ch: 3, name: '塔是钉', need: 10, prog: state => state.towerMax || 0,
    hint: '镇妖塔通关十层',
    text: '塔是钉，钉住灵脉交汇处的一个巨大影子。你每通关一层，钉子松一分。老卒把那本记数的册子摊给你看：上去没下来的人，十一个。他仍每日划一道。',
    rw: [['item', 'guardArray', 1]],
  },
  {
    id: '3-3', ch: 3, name: '灵兽向北', need: 1,
    prog: state => (state.pets && state.pets.length >= 1) ? 1 : 0, hint: '先孵一只灵兽',
    text: '小兽破壳后不肯看你，冲着北边的天叫了半宿。北边是天门。',
    rw: [['stoneK', 1]],
  },
  {
    id: '3-4', ch: 3, name: '劫主来信', need: 1,
    prog: state => (state.enc && state.enc.lastId) ? 1 : 0,
    hint: '奇遇会自己上门：在洞府待着，等一次事件。',
    text: '一封没有落款的信：「他骗你。是天道要吃我，关了我三千年。你们的机缘，一半是我给的。」',
    rw: [['wis', 150]],
  },
  {
    id: '3-5', ch: 3, name: '章回 · 两半印', need: 1,
    prog: state => state.rank >= STORY_RK.yuanying ? 1 : 0, hint: '修为到元婴',
    text: '你修得越快，门开得越快。渡劫那天，是你开门，还是门开你？',
    rw: [['wis', 300]],
  },
  {
    id: '4-1', ch: 4, name: '论剑异样', need: 3,
    prog: state => (state.arena && state.arena.win) || 0, hint: '论剑台胜三场',
    text: '有对手认输前死死盯着你：「你身上，有两个人的气息。」',
    rw: [['rep', 200]],
  },
  {
    id: '4-2', ch: 4, name: '榜九的灯', need: 1,
    prog: (_state, rank) => {
      try {
        const position = rank.heroRank();
        return position <= 15 ? 16 - position : 0;
      } catch {
        return 0;
      }
    },
    hint: '天骄榜进前十五。灯是榜九的，位置是你的。',
    text: '榜上第九三百年前就死了。可你路过他的旧洞府，门前的灯是亮的。塔门口那老卒说，灯芯换过三回，都是他自己来换的——老卒守塔那年，是他把老卒换上来的。',
    rw: [['wis', 150]],
  },
  {
    id: '4-3', ch: 4, name: '心法取舍', need: 5,
    prog: state => Math.min(state.gong1 || 0, state.gong2 || 0, state.gong3 || 0),
    hint: '三门功法各修到五级——拖后腿的那一门，洞府 · 洞府设施里看得见。',
    text: '两个声音说的可能是同一件事的正反两面。你谁都不敢全信，只能信自己修出来的。',
    rw: [['stoneK', 2]],
  },
  {
    id: '4-4', ch: 4, name: '章回 · 长信', need: 1,
    prog: state => state.rank >= STORY_RK.huashen ? 1 : 0, hint: '修为到化神',
    text: '无名氏绝笔：「他等的不是一个能杀他的人，是一个能重新谈判的人——一个连灵碑都没登上的、清白的人。」',
    rw: [['wis', 500], ['item', 'tianji', 1]],
  },
  {
    id: '5-1', ch: 5, name: '九雷之后', need: 1,
    prog: state => state.rank >= STORY_RK.dujie ? 1 : 0, hint: '修为到渡劫',
    text: '九雷已尽，门上无锁。门里吵了三千年的两个声音，第一次同时安静下来。',
    rw: [['wis', 300]],
  },
  {
    id: '5-2', ch: 5, name: '塔顶断剑', need: 25, prog: state => state.towerMax || 0,
    hint: '镇妖塔通关 25 层',
    text: '塔顶没有妖，只有一把插在石里的断剑，剑下一行字：「最后一里，我替你走完了。」这一回老卒没数你上塔几趟，只把长枪从墙上取了下来。',
    rw: [['item', 'tianji', 1]],
  },
  {
    id: '5-3', ch: 5, name: '登峰', need: 1,
    prog: (_state, rank) => {
      try {
        return rank.heroRank() === 1 ? 1 : 0;
      } catch {
        return 0;
      }
    },
    hint: '天骄榜登顶',
    text: '碑上原来有个空着的「已飞升」栏，在等有人填上它。',
    rw: [['wis', 500]],
  },
  {
    id: '5-4', ch: 5, name: '终章 · 说吧', need: 1,
    prog: state => state.rank >= STORY_RK.feisheng ? 1 : 0, hint: '修为到飞升',
    text: '飞升之后，信匣里最后一封信只有两个字：「说吧。」第一句话，留给你自己。',
    rw: [['dao', 1]],
  },
];

export const STORY_BY_ID: Readonly<Record<string, StoryNode>> = Object.fromEntries(
  STORY.map(node => [node.id, node]),
);

/** 旧 game.js 的 30 位天骄榜 NPC 与各自战力系数。 */
export const HERO_RANK_NPCS: readonly (readonly [string, number])[] = [
  ['青云剑尊', 40], ['太虚道人', 28], ['合欢老魔', 19], ['血河老祖', 13], ['玄阴圣母', 9],
  ['丹霞仙子', 6.5], ['万毒真人', 5], ['御兽天君', 4.2], ['磐石老怪', 3.6], ['白骨道人', 3.1],
  ['紫霄剑仙', 2.7], ['幽冥鬼主', 2.35], ['碧波仙姥', 2.05], ['金身罗汉', 1.8], ['赤炎魔君', 1.6],
  ['静水师太', 1.42], ['雷罚天尊', 1.26], ['灵犀道君', 1.12], ['醉梦散人', 1.0], ['铁算先生', 0.9],
  ['缚魂姥姥', 0.8], ['青莲童子', 0.71], ['断岳狂僧', 0.63], ['摘星楼主', 0.56], ['枯荣道人', 0.5],
  ['落霞仙姝', 0.44], ['千机老人', 0.39], ['独孤剑痴', 0.35], ['混世小妖王', 0.31], ['扫地道童', 0.28],
];

/** 旧 BEASTS 中参与战力计算的 id、品阶与 POW_K 缩放前基础战力。 */
export const RANK_PET_BASE: Readonly<Record<string, readonly [tier: number, power: number]>> = {
  rat: [1, 10], crow: [1, 15], toad: [1, 20], boar: [1, 30], ox: [1, 40],
  croc: [1, 55], wolf: [1, 70], leopard: [1, 90], eagle: [1, 115], bear: [1, 140],
  lion: [1, 170], tiger: [1, 200], horse: [2, 300], hound: [2, 380], monkey: [2, 480],
  rabbit: [2, 600], deer: [2, 750], moth: [2, 950], jiao: [2, 1200], crane: [3, 2000],
  dragon: [3, 3000], qilin: [3, 4500], tortoise: [3, 6800], phoenix: [3, 10000], bat: [4, 15000],
  snake: [4, 22000], spider: [4, 33000], scorpion: [4, 50000], rakshasa: [4, 58000], ghoul: [4, 66000],
  python: [4, 75000], bonejiao: [4, 95000], nethpython: [4, 110000], fox: [4, 120000],
  goldenCrow: [5, 130000], baize: [5, 145000], xiezhi: [5, 240000], taotie: [5, 320000],
  zhulong: [5, 420000], kunpeng: [5, 480000], yinglong: [5, 560000], moqilin: [5, 700000],
  hundun: [5, 900000],
};

/** 旧 ITEMS 与 RV4_EQUIP_ROWS 中三槽装备的加法战力。 */
export const RANK_EQUIPMENT_POWER: Readonly<Record<string, number>> = {
  eq_qingfeng: 500, eq_chixiao: 1800, eq_huxin: 400, eq_xuangui: 1500, eq_yupei: 300, eq_lingzhu: 1200,
  eq_jiaoji: 9731, eq_mangwen: 73895, eq_zhusi: 73895,
  eq_yinglong: 841706, eq_molin: 841706, eq_baize: 841706,
};

/** 旧 RV4_SOUL_ROWS 的族与有效阶位；GameStateData.rv4Souls 中正数表示持有。 */
export const RANK_SOUL_SEGMENTS: readonly (readonly [id: string, fam: 'lq' | 'bg' | 'brk' | 'cai', seg: number])[] = [
  ['soul_wolf', 'bg', 1], ['soul_toad', 'lq', 1], ['soul_horse', 'brk', 3], ['soul_qilin', 'cai', 4],
  ['soul_scorpion', 'bg', 5], ['soul_bat', 'lq', 5], ['soul_crane', 'brk', 6], ['soul_crow', 'bg', 7],
  ['soul_jiao', 'cai', 8], ['soul_kunpeng', 'lq', 9],
];
