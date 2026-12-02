import { NpcProfileConfig, StoryNodeConfig } from './GameTypes';

export const STORY_CHAPTERS: readonly string[] = [
  '',
  '第一章 · 无碑之人',
  '第二章 · 丹上之纹',
  '第三章 · 劫主',
  '第四章 · 两边都是真的',
  '第五章 · 叩关',
];

export const STORY_NODES: readonly StoryNodeConfig[] = [
  { id: '1-1', chapter: 1, name: '碑上无名', need: 1, hint: '', text: '测灵碑照不出你的命数，反而墨色翻涌。暗处传来一声极轻的叹息：「三千年，碑只黑过两次。」', rewards: [{ kind: 'wis', amount: 50 }] },
  { id: '1-2', chapter: 1, name: '后山守碑人', need: 1, hint: '去城镇 · 问道古碑留下你的道号印记', text: '你依言来到后山。守碑老吏沈碑头也不抬：「坐。碑上的字，你先看，看不懂的再问。」他没问你的名字，却死死盯了你的眼睛一眼。', rewards: [{ kind: 'wis', amount: 60 }] },
  { id: '1-3', chapter: 1, name: '气行周天', need: 1, hint: '突破至炼气三层', text: '夜深吐纳时，你听见地底传来沉闷的潮声——不像海，像某个被钉在山底的庞然大物在缓缓呼吸。', rewards: [{ kind: 'stone', amount: 60 }, { kind: 'wis', amount: 80 }] },
  { id: '1-4', chapter: 1, name: '塔底有异', need: 3, hint: '前往城镇 · 镇妖塔通关三层', text: '塔里的妖不像妖，越往上越像从「门那边」漏下来的影子。数妖的老卒崔九把长枪靠在墙边：塔不是镇妖的，是钉东西的——你每上一层，钉子松一分。', rewards: [{ kind: 'item', amount: 1, itemKey: 'mirror', itemLabel: '护心镜' }] },
  { id: '1-4b', chapter: 1, name: '塔门口的数', need: 1, hint: '去镇妖塔门口看看守塔老卒崔九的记数册', text: '崔九翻开泛黄的册子：「往上的人我记着，退下来的人我也记着。你最奇怪——两头我都记不着。后山那位老吏若问起，替我带句话：第三根钉子松了。」', rewards: [] },
  { id: '1-5', chapter: 1, name: '章回 · 影子慢了半息', need: 1, hint: '', text: '深夜你回看后山测灵碑：漆黑的碑面上，你的人形影子——比你慢了半息才动。沈碑站在暗影里，破天荒多说了一句：「上一世走到这儿的人，也发现了这件事。」', rewards: [{ kind: 'wis', amount: 100 }] },
  { id: '2-1', chapter: 2, name: '初开丹炉', need: 1, hint: '在洞府 · 丹房开一炉炼丹', text: '丹成时丹面有云状细纹，像某种你没见过的字。', rewards: [{ kind: 'wis', amount: 60 }] },
  { id: '2-2', chapter: 2, name: '田里第一茬', need: 5, hint: '在洞府 · 灵田累计采摘五畦青灵草', text: '第一茬自己种的灵草，比坊市买的苦，但扎实。', rewards: [{ kind: 'stone', amount: 120 }] },
  { id: '2-3', chapter: 2, name: '丹纹成印', need: 1, hint: '修为突破至金丹期', text: '内视丹田：金丹上有一道极细的纹，像半枚没刻完的印。', rewards: [{ kind: 'wis', amount: 150 }] },
  { id: '2-4', chapter: 2, name: '秘境留言', need: 10, hint: '在历练 · 云渊秘境合计探至十层', text: '石壁上前人刻字：「别往上爬了。越往上，它越看得见你。」落款：天骄榜第七。', rewards: [{ kind: 'item', amount: 1, itemKey: 'tianji', itemLabel: '天机令' }] },
  { id: '2-5', chapter: 2, name: '章回 · 锁孔在门这边', need: 1, hint: '', text: '你梦见天门——门上没有锁。锁孔在门这一侧。有人进去后，把自己和「它」关在了一起。', rewards: [{ kind: 'wis', amount: 200 }] },
  { id: '3-1', chapter: 3, name: '第二封信', need: 1, hint: '', text: '字条再现：「丹上的纹看见了？那是我斩下来的一缕魂，藏了三千年。」', rewards: [{ kind: 'wis', amount: 100 }] },
  { id: '3-2', chapter: 3, name: '塔是钉', need: 10, hint: '镇妖塔通关十层', text: '塔是钉，钉住灵脉交汇处的一个巨大影子。你每通关一层，钉子松一分。老卒把那本记数的册子摊给你看：上去没下来的人，十一个。他仍每日划一道。', rewards: [{ kind: 'item', amount: 1, itemKey: 'arrayItem', itemLabel: '护道阵法' }] },
  { id: '3-3', chapter: 3, name: '灵兽向北', need: 1, hint: '在洞府 · 灵兽园孵化一只护道灵兽', text: '小兽破壳后不肯看你，冲着北边的天叫了半宿。北边是天门。', rewards: [{ kind: 'stone', amount: 180 }] },
  { id: '3-4', chapter: 3, name: '劫主来信', need: 1, hint: '触发一次山门奇遇或历经轮回照镜', text: '一封没有落款的信：「他骗你。是天道要吃我，关了我三千年。你们的机缘，一半是我给的。」', rewards: [{ kind: 'wis', amount: 150 }] },
  { id: '3-5', chapter: 3, name: '章回 · 两半印', need: 1, hint: '修为突破至元婴期', text: '你修得越快，门开得越快。渡劫那天，是你开门，还是门开你？', rewards: [{ kind: 'wis', amount: 300 }] },
  { id: '4-1', chapter: 4, name: '论剑异样', need: 3, hint: '论剑台或云渊历练胜三场', text: '有对手认输前死死盯着你：「你身上，有两个人的气息。」', rewards: [{ kind: 'rep', amount: 200 }] },
  { id: '4-2', chapter: 4, name: '榜九的灯', need: 1, hint: '镇妖塔通关十二层', text: '榜上第九三百年前就死了。可你路过他的旧洞府，门前的灯是亮的。塔门口那老卒说，灯芯换过三回，都是他自己来换的。', rewards: [{ kind: 'wis', amount: 150 }] },
  { id: '4-3', chapter: 4, name: '心法取舍', need: 5, hint: '藏经阁三门功法各修至五级', text: '两个声音说的可能是同一件事的正反两面。你谁都不敢全信，只能信自己修出来的。', rewards: [{ kind: 'stone', amount: 320 }] },
  { id: '4-4', chapter: 4, name: '章回 · 长信', need: 1, hint: '修为突破至化神期', text: '无名氏绝笔：「他等的不是一个能杀他的人，是一个能重新谈判的人——一个连灵碑都没登上的、清白的人。」', rewards: [{ kind: 'wis', amount: 500 }, { kind: 'item', amount: 1, itemKey: 'tianji', itemLabel: '天机令' }] },
  { id: '5-1', chapter: 5, name: '九雷之后', need: 1, hint: '修为突破至渡劫期', text: '九雷已尽，门上无锁。耳畔吵了三千年的两个声音，第一次同时安静下来。', rewards: [{ kind: 'wis', amount: 300 }] },
  { id: '5-2', chapter: 5, name: '塔顶断剑', need: 25, hint: '镇妖塔通关 25 层', text: '塔顶没有妖，只有一把插在石里的断剑，剑下一行字：「最后一里，我替你走完了。」', rewards: [{ kind: 'item', amount: 1, itemKey: 'tianji', itemLabel: '天机令' }] },
  { id: '5-3', chapter: 5, name: '登峰', need: 1, hint: '镇妖塔通关 25 层登顶天骄榜', text: '碑上原来有个空着的「已飞升」栏，在等有人填上它。', rewards: [{ kind: 'wis', amount: 500 }] },
  { id: '5-4', chapter: 5, name: '终章 · 说吧', need: 1, hint: '渡劫飞升', text: '飞升之后，信匣里最后一封信只有两个字：「说吧。」第一句话，留给你自己。', rewards: [{ kind: 'dao', amount: 1 }] },
];

export const NPC_PROFILES: readonly NpcProfileConfig[] = [
  {
    id: 'taixu',
    name: '太虚真人',
    title: '清虚观引路长老',
    portraitKey: 'npc_taixu',
    quote: '「既入我门便跟紧老道，灵气不咬人，乱练才要命。」',
    bio: '负责测灵台接引与新弟子八步筑基引路，看似散漫，实则暗中看护无碑之人。',
  },
  {
    id: 'shenbei',
    name: '沈碑',
    title: '后山守碑老吏',
    portraitKey: 'npc_shenbei',
    quote: '「坐。碑上的字，你先看，看不懂的再问。」',
    bio: '独守后山问道古碑三百年，记录每一世无碑之人留下的残影与道号。',
  },
  {
    id: 'cuijiu',
    name: '崔九',
    title: '镇妖塔守塔老卒',
    portraitKey: 'npc_cuijiu',
    quote: '「塔不是镇妖的，是钉东西的——你每上一层，钉子松一分。」',
    bio: '手持旧长枪与记数册，每日在塔门口记录上去与退下来的修士。',
  },
];
