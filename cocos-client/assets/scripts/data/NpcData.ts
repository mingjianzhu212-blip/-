import type {
  NpcAttitude,
  NpcQuest,
  NpcRuntimeState,
  NpcState,
} from '../core/GameState';
import { BIG_RANKS, GUIDE_STEPS, NpcId, RANKS } from './GameConfigs';

export const NPC_DAY_MS = 86400000;
export const NPC_IDLE_MS = 72 * 3600 * 1000;
export const NPC_REL_MIN = -100;
export const NPC_REL_MAX = 100;
export const NPC_STAGE_MAX = 3;
export const NPC_STELE_HEARD_CAP = 5;
export const NPC_CUIJIU_HEARD_CAP = 6;
export const NPC_LIST_CAP = 16;
export const NPC_ACT_DAILY_MAX = 3;
export const NPC_VISIT_MAX = 5;
export const NPC_MEMORY_MAX = 8;
export const NPC_MEMORY_DECAY_PER_DAY = 0.95;
export const NPC_MEMORY_FORGET_STRENGTH = 0.2;
export const NPC_MEMORY_ATTITUDE_MAX = 16;

export type NpcMemoryKind = 'combat' | 'story' | 'sect' | 'trade' | 'life' | 'misc';
export type NpcAttitudeKind = 'open' | 'guarded' | 'rude' | 'cost';
export type NpcSign = 'pos' | 'neu' | 'neg' | 'none';
export type NpcRuntimeKind = NpcRuntimeState['kind'];
export type NpcQuestState = NpcQuest['state'];

export interface NpcText {
  id: string;
  text: string;
}

export interface NpcContext {
  now?: number;
  gens?: number;
  rank?: number;
  pastRankName?: string;
  pastAge?: number;
  worldFoot?: string;
  towerMax?: number;
  storyClaimed?: Record<string, unknown>;
  dayKey?: string;
  dayNum?: number;
  rankName?: string;
  prevName?: string;
}

export interface NpcUnlock {
  type: 'always' | 'stage' | 'rel' | 'heard';
  min?: number;
}

export interface NpcOption {
  id: string;
  label: string;
  sign?: NpcSign;
  rel?: number;
  stageTo?: number;
  choice?: string;
  reply?: string;
  attitude?: NpcAttitudeKind;
  quest?: string;
  betray?: boolean;
  secludeDays?: number;
}

export interface NpcExpiredRule {
  text: string;
  cond: (st: NpcState, ctx: NpcContext) => boolean;
}

export interface NpcTriTopic {
  id: string;
  repeat?: string[];
  expired?: NpcExpiredRule;
  firstText?: string;
}

export interface NpcTopic extends NpcTriTopic {
  id: string;
  name: string;
  unlock: NpcUnlock;
  lore: string;
  recall: string[];
  lockHint?: string;
  noHear?: boolean;
  options: NpcOption[];
}

export interface NpcRelationEvent {
  line: string;
  when?: (st: NpcState, ctx: NpcContext) => boolean;
  options: NpcOption[];
}

export interface NpcRelationEventConfig {
  order: string[];
  events: Record<string, NpcRelationEvent>;
  quests?: string[];
}

export interface NpcUiOption {
  id: string;
  key: string;
  label: string;
  disabled?: boolean;
}

export interface NpcUiTopic {
  id: string;
  name: string;
  unlocked: boolean;
  available: boolean;
  heard: boolean;
  lines: NpcText[];
  options: NpcUiOption[];
  lockHint: string;
  blockHint?: string;
  key: string;
}

export interface NpcUiEvent {
  id: string;
  line: NpcText;
  options: NpcUiOption[];
}

export interface NpcRelationshipView {
  rel: number;
  stage: number;
  memoryAttitude: number;
  attitude: NpcAttitude;
  trust: number;
  runtime: NpcRuntimeKind;
  coldUntil: number;
  quest: NpcQuest | null;
}

export interface NpcQuestEffect {
  id: string;
  npcId: 'stele' | 'cuijiu';
  state: 'done' | 'failed';
  textId: string;
  text: string;
  relDelta: number;
  rewards: Array<{ kind: 'herb' | 'ore' | 'item'; id?: string; name?: string; count: number; delivered: boolean }>;
}

export type NpcActionError =
  | 'no_state'
  | 'unknown_npc'
  | 'already_met'
  | 'bad_topic'
  | 'bad_key'
  | 'bad_option'
  | 'locked'
  | 'not_met'
  | 'unavailable'
  | 'not_supported';

export interface NpcActionResult {
  ok: boolean;
  id: string;
  npcId: NpcId;
  kind: 'talk' | 'first' | 'topic' | 'event' | 'guide' | 'tick' | 'error';
  text: NpcText;
  lines?: NpcText[];
  options?: NpcUiOption[];
  topics?: NpcUiTopic[];
  event?: NpcUiEvent | null;
  error?: NpcActionError;
  topicId?: string;
  optionId?: string;
  eventId?: string;
  relDelta?: number;
  rel?: number;
  stage?: number;
  firstTime?: boolean;
  tri?: 'new' | 'talked' | 'expired';
  memoryPersisted?: boolean;
  relationship?: NpcRelationshipView;
  memory?: { knowsPlayer: boolean; top: string | null; attitude: number };
  quest?: NpcQuest | null;
  guideStep?: number;
  guideDone?: boolean;
  echo?: NpcText | null;
  settlement?: NpcQuestEffect[];
}

export interface NpcTickResult {
  ok: true;
  id: string;
  npcId: 'stele';
  event: NpcVisitDescriptor | null;
  pending: NpcVisitDescriptor[];
  settlement: NpcQuestEffect[];
}

export interface NpcVisitDescriptor {
  npc: string;
  id: string;
  text: string;
  ts: number;
  kind: string;
  channel: 'visit' | 'meet';
  consumed: boolean;
  data?: Record<string, unknown>;
}

export const NPC_MEMORY_IDS: Record<'stele' | 'cuijiu', string> = {
  stele: 'shen_bei',
  cuijiu: 'cuijiu',
};

export const NPC_MEMORY_KINDS: readonly NpcMemoryKind[] = ['combat', 'story', 'sect', 'trade', 'life', 'misc'];

export const NPC_VOICE = {
  close: { at: 12, prefix: '老朋友，' },
  warm: { at: 6, prefix: '又见面了，' },
  aware: { at: 0, prefix: '是你啊。' },
  stranger: { at: 0, prefix: '这位朋友，' },
} as const;

export const NPC_STELE = {
  id: 'stele',
  name: '沈碑',
  title: '守碑老吏',
  thresholds: {
    relMax: NPC_REL_MAX,
    relMin: NPC_REL_MIN,
    topic3Stage: 1,
    topic4Stage: 2,
    topic5Rel: 15,
    maxStage: NPC_STAGE_MAX,
    repeatGain: 1,
  },
  first: {
    lines: [
      '测灵碑照不出你的命数。三千年，碑只黑过两次。你是第二个。',
      '我不该认得你。可我认得这双眼睛。',
    ],
    options: [
      { id: 'ask_who', label: '你是什么人？', sign: 'pos', rel: 1, reply: '守碑的。碑在，人在。' },
      { id: 'ask_black', label: '碑为什么黑？', sign: 'pos', rel: 2, reply: '黑不是脏。是有人来过。' },
      { id: 'pass_by', label: '我只是路过。', sign: 'neg', rel: -1, reply: '（他没拦你，只把扫帚往旁边挪了挪。）' },
    ] as NpcOption[],
  },
  topics: [
    {
      id: 'stele1', name: '碑', unlock: { type: 'always' },
      lore: '没人知道这碑是谁立的。有这座观之前，碑就在了。',
      repeat: ['碑的事，说过了。老朽不爱翻来覆去。', '看碑就行。字比人稳。',
        '灵田的草熟了不收，炼丹房就空着。等它长的时候，去打坐，别守着。'],
      expired: { text: '碑字磨没了。你不用再听第二遍。', cond: st => st.stage >= 3 },
      recall: ['碑还在那儿。字又淡了些。', '你问过这碑的来历。他没再多说。'],
      options: [
        { id: 'listen', label: '耐心听', sign: 'pos', rel: 3, stageTo: 1, choice: 'listened', reply: '碑面原是有字的。三千年，字一点点磨没了，只剩一道黑。' },
        { id: 'press', label: '追问', sign: 'pos', rel: 2, stageTo: 1, reply: '黑不是磨掉的。是……刻上去的。' },
        { id: 'interrupt', label: '打断', sign: 'neg', rel: -2, reply: '（他不再说话，只低头扫地上的灰。）' },
      ],
    },
    {
      id: 'stele2', name: '我', unlock: { type: 'always' },
      lore: '照不出。所以我不敢给你看剩下的字。',
      repeat: ['你的命数，碑照不出。老朽说过一遍。', '照不出，就是照不出。碑没变，你也没变。'],
      expired: { text: '你的事，碑上没写。写不写，也不由它。', cond: st => st.stage >= 3 },
      recall: ['「照不出」的话，他说过两遍。', '他没再提你剩下的字。'],
      options: [
        { id: 'modest', label: '自谦', sign: 'pos', rel: 2, reply: '命数是自己的，看不看都一样。' },
        { id: 'showoff', label: '炫耀破境', sign: 'neg', rel: -4, choice: 'showoff', reply: '老夫守碑千年，见过的天才，比这碑上的字还多。' },
        { id: 'silent', label: '沉默', sign: 'neu', rel: 0, reply: '（他陪你站了一会儿。）' },
      ],
    },
    {
      id: 'stele3', name: '三千年', unlock: { type: 'stage', min: 1 },
      lockHint: '他还没肯讲这段。再陪他说几次碑的事。',
      lore: '一个和你一样、碑照不出的人。他进了天门，再没出来。',
      repeat: ['三千年的事，讲过。再讲，碑上的字也不会多一道。', '门里锁着什么，老朽说过。碑黑的那一下，就是它。',
        '塔里的骨与羽别扔。器坊缺这个；打不动，先去人物页把法宝穿上。'],
      expired: { text: '塔底你也去过。碑上那道黑，你如今看得懂了。', cond: (st, ctx) => st.stage >= 3 && !!ctx && ctx.worldFoot !== '' },
      recall: ['那个进了天门的人，他没再往下讲。', '三千年里，碑只黑过两次。他是第一个。'],
      options: [
        { id: 'believe', label: '信', sign: 'pos', rel: 3, stageTo: 2, reply: '门里，锁着什么东西。别急着往上修。' },
        { id: 'doubt', label: '存疑', sign: 'neu', rel: 0, reply: '信不信由你。老夫只是守碑的。' },
      ],
    },
    {
      id: 'stele4', name: '山外', unlock: { type: 'stage', min: 2 },
      lockHint: '山外的事他还压着。塔上的事，他还想再看看你能走多远。',
      lore: '塔底有东西。别只想着往上爬。',
      repeat: ['先看脚下。碑座底下的事，老朽说过了。', '山外的事，老朽只看见碑上那一道。剩下的，你自己走。',
        '碑后有条旧路，通上古秘境。秘境里出的料，够你炼一炉丹、打一件器。'],
      expired: { text: '塔底动过了。碑座那块石头，你比老朽清楚。', cond: (_st, ctx) => !!ctx && ctx.worldFoot !== '' },
      recall: ['塔底的事，他提过一次。', '「先看脚下」——他说过。'],
      options: [
        { id: 'note', label: '记下', sign: 'pos', rel: 2, reply: '回头到塔里，先看脚下。' },
        { id: 'shrug', label: '敷衍', sign: 'neg', rel: -1, reply: '（他轻叹，不再言语。）' },
      ],
    },
    {
      id: 'stele5', name: '他为何守着', unlock: { type: 'rel', min: 15 },
      lockHint: '他认你还不够深。多来坐坐，把托付办成。',
      lore: '等人。等第二个碑照不出的人走到这扇门前，把门里的东西说清楚。',
      repeat: ['等谁，老朽说过。碑在这儿，他就还得等。', '守，是守给碑上那些字看的。'],
      expired: { text: '等的那个人，你已经知道了。碑上的字，也快认全了。', cond: st => st.stage >= 3 },
      recall: ['他要等的人，或许就是你。', '「把门里的东西说清楚」——这句你没忘。'],
      options: [
        { id: 'promise', label: '承诺替他留意', sign: 'pos', rel: 8, stageTo: 3, choice: 'promise', reply: '好。有你这句话，老夫再守三千年也值。' },
        { id: 'noncommittal', label: '不置可否', sign: 'neu', rel: 0, reply: '（他点点头，眼神暗了暗。）' },
      ],
    },
    {
      id: 'stele6', name: '道别', unlock: { type: 'always' }, noHear: true,
      lore: '去吧。观前的路，老夫替你扫着。',
      recall: ['观前的路，他一直扫着。'],
      options: [
        { id: 'leave', label: '拱手作别', sign: 'none', rel: 0, reply: '（你拱了拱手，转身去了。）' },
      ],
    },
  ] as NpcTopic[],
  greetings: {
    reunion: [
      '你换了个人。眼睛里的东西，没变。',
      '又换了一副躯壳。可这双眼睛，老夫认得。',
    ],
    pastLife: '「{rank}」，是你上一世走到的地方。碑上的字磨掉了一道，这一世老夫陪你从头扫起。',
    showoff: '又来炫耀了？坐吧，老夫今日不想听。',
    listened: '来了。老夫这儿还有半截没讲完的。',
    idle: '观前的灰，都积了一层。',
    def: '碑还是老样子。你倒是一天一个样。',
  },
  events: {
    breakLine: '你又破了一境。碑面，起了一道极细的纹。',
    evA: '沈碑拄着扫帚立在观前：碑，动了一下。',
    evB: '老夫有桩旧事，想说给你听。',
    evC: '观前的灰都积了一层。',
  },
  attitudeLines: {
    rude: '有些话，老朽记着。',
    open: '你说的，老朽都记着。',
  },
  stateLines: {
    away: '后山。扫碑。',
    seclusion: '碑上的字，你先看。',
    bad: '他今天不想说',
  },
  events2: {
    order: ['ev_brick', 'ev_name', 'ev_deep', 'ev_fail'],
    events: {
      ev_brick: {
        line: '碑后第三块砖，松了。',
        options: [
          { id: 'go', label: '我去看看。', attitude: 'open', quest: 'T1', reply: '嗯。石头不等人。' },
          { id: 'why', label: '为什么是第三块。', attitude: 'guarded', reply: '（他没答，把扫帚往碑后指了指。）' },
          { id: 'none', label: '这与我何干。', attitude: 'rude', betray: false, reply: '记下了。' },
        ],
      },
      ev_name: {
        line: '有个名字，老朽搁了三十年。你想听，就记着。',
        options: [
          { id: 'keep', label: '我记着。', attitude: 'open', quest: 'T2', reply: '那你就记着。别说出去。' },
          { id: 'ask', label: '你不想说，我不问。', attitude: 'guarded', reply: '（他点了点头，把话收回去了。）' },
          { id: 'cut', label: '三十年前的事，与我无关。', attitude: 'rude', reply: '记下了。' },
        ],
      },
      ev_deep: {
        line: '碑上的字，磨掉的那一道，是有人自己抹的。',
        options: [
          { id: 'believe', label: '我信。', attitude: 'open', reply: '信就好。往下的事，你慢慢会懂。' },
          { id: 'how', label: '你怎么知道。', attitude: 'guarded', reply: '（他看了你一会儿，没答。）' },
          { id: 'mock', label: '编得不错。', attitude: 'rude', reply: '记下了。' },
        ],
      },
      ev_fail: {
        line: '〔原话奉还〕——这话，是你说的。',
        options: [
          { id: 'own', label: '是我没做到。', attitude: 'open', reply: '（他不再说了，把碑上的灰又扫了一遍。）' },
          { id: 'silent', label: '（沉默）', attitude: 'guarded', reply: '（他也沉默。风从碑后过去。）' },
          { id: 'deny', label: '我说过吗。', attitude: 'rude', betray: true, reply: '（他看了你很久，转身进了碑后的屋子。）' },
        ],
      },
    },
  } as NpcRelationEventConfig,
};

export interface NpcCuiJiuTopic {
  id: string;
  text: string;
  key: 'climb' | 'chat' | 'listen';
  memKind: NpcMemoryKind;
  unlock: NpcUnlock;
  lockHint?: string;
  lines: string[];
}

export const NPC_CUIJIU = {
  id: 'cuijiu',
  name: '崔九',
  title: '守塔老卒',
  topics: [
    {
      id: 'ct1', text: '守塔与妖兽', key: 'climb', memKind: 'combat', unlock: { type: 'always' }, lines: [
        '塔里的妖兽，老朽守了几十年。白日无妨，夜里莫要轻近。',
        '妖兽喜阴，塔中寒气最盛。你若要上去，火把万不可灭。',
        '守塔第一桩：莫回头。妖兽专挑人回头时扑来。',
        '塔里掉的料，拿去器坊；器打好了，人物页佩上，再回来爬。',
        '秘境十层有王，王掉的是强化料。强化在洞府·法宝强化，别在塔里瞎琢磨。',
        '打不过就看差多少战力——差得多先补装备，差一点就攒修为破境。别硬顶。',
      ],
    },
    {
      id: 'ct2', text: '山下传闻', key: 'chat', memKind: 'life', unlock: { type: 'always' }, lines: [
        '山下的事，老朽听得不多。只知镇上换了新米铺，价钱公道。',
        '传闻么？塔外风大，什么话都吹得进来，也吹得出去。',
        '听人说近日有庙会。真不真，得下山亲眼看。',
      ],
    },
    {
      id: 'ct3', text: '旧年往事', key: 'listen', memKind: 'story', unlock: { type: 'always' }, lines: [
        '当年随师父上山，也是这般年纪。一晃，胡子都白了。',
        '旧事如塔影，日头一斜就拉得老长。不提也罢。',
        '同袍折在塔里的，老朽每年清明都给他们洒一碗酒。',
      ],
    },
    {
      id: 'ct4', text: '塔为什么是钉', key: 'listen', memKind: 'story', unlock: { type: 'rel', min: 8 },
      lockHint: '（这话得等再熟些。先陪老朽说会儿塔上的事。）', lines: [
        '「钉。」老朽把长枪立起来，「塔不是镇妖的，是钉底下那影子的。你每上一层，钉子就松一分。」',
        '「观前那位说得对：别只想着往上爬。」老朽手掌按在塔门底下一块石上，「脚下这块，比他说的还实。」',
        '「你动过它？」他抬眼看了一下，又摇头，「我没问。你也别答。塔里的事，塔知道就够了。」',
      ],
    },
    {
      id: 'ct5', text: '灯下那个人', key: 'chat', memKind: 'life', unlock: { type: 'heard', min: 3 },
      lockHint: '（他还没把你认全。多来几趟，把塔上的事听全了再说。）', lines: [
        '「榜九那盏灯？」老朽笑了一下，「灯芯换过三回，都是他自己来换的。他人都没了三百年，灯没断过。」',
        '「他不是死在塔里，是往上走，没回来。这种人老朽记着十一个，灯只亮着一盏。」',
        '「你要是真碰见他，替老朽行个礼。」他把长枪收了收，「老朽守塔那年，是他把我换上来的。」',
      ],
    },
    {
      id: 'ct6', text: '断剑与最后一里', key: 'climb', memKind: 'combat', unlock: { type: 'rel', min: 20 },
      lockHint: '（塔顶那句话，他等的人不多。你得让他信你，才听得到。）', lines: [
        '「塔顶那把剑不是打输的人留下的。」老朽往上看，「打输的，剑还在手里。它是走完的人插下去的。」',
        '「他说最后一里替他走完了。」老朽点头，「老朽替他数着——从那年起，这塔上再没下来过人。」',
        '「到了那一层，就把剑拔下来。」他说，「插在石里的是碑，握在手里才是路。」',
      ],
    },
  ] as NpcCuiJiuTopic[],
  firstRelGain: 2,
  first: {
    lines: [
      '守塔的老卒把长枪靠上墙，没拦你：「往上的人我记着，退下来的人我也记着。你最奇怪——两头我都记不着。」',
      '「身上这股碑灰味。」他朝观前抬了抬下巴，「观口那位也这样看过你。」',
    ],
    options: [
      { id: 'ask_why', label: '他记这些做什么？', sign: 'pos', reply: '「总得有人记。」他摸出一小截炭，在塔门框上划了一道，「这是我守的第四十年。」' },
      { id: 'ask_friend', label: '观前那位是我朋友。', sign: 'pos', reply: '「不是朋友。」他把炭收回怀里，「他守碑，我守塔。我们这种人不当朋友，只当同一桩差事的两半。」' },
      { id: 'go_up', label: '我要上塔。', sign: 'neg', reply: '（他没拦，只把门口的灯往亮处挪了挪。）「火把别灭。莫回头。这三十年我就学会这一句。」' },
    ] as NpcOption[],
  },
  events3: {
    order: ['cq_e1', 'cq_e2', 'cq_e3'],
    quests: ['CQ_T1'],
    events: {
      cq_e1: {
        line: '他把册子摊在门槛上。「上去没下来的，都在这上头。老朽每日划一道。」',
        when: (_st, ctx) => !!ctx.storyClaimed?.['3-2'],
        options: [
          { id: 'cq_e1_o1', label: '第十一个是谁？', attitude: 'open', stageTo: 1, reply: '「册子上有名字。你要看，就自己翻。」他把册子往你那边推了推。' },
          { id: 'cq_e1_o2', label: '那盏灯，是给谁的？', attitude: 'guarded', stageTo: 1, reply: '「榜九的。人都没了三百年，灯没断过。」他朝塔外看了一眼，没再说。' },
          { id: 'cq_e1_o3', label: '记这些，有什么用？', attitude: 'rude', reply: '他把册子合上，炭收回怀里。「……客自便。」他低头去理火把，不再看你。' },
        ],
      },
      cq_e2: {
        line: '「你去过他旧洞府了？」老卒没抬头，「门前那盏灯，还亮着吧。」',
        when: (_st, ctx) => !!ctx.storyClaimed?.['4-2'],
        options: [
          { id: 'cq_e2_o1', label: '我路过时替你看了。以后也替你看。', attitude: 'open', stageTo: 2, quest: 'CQ_T1', reply: '「不用你添油。」他这才抬头，「路过，看一眼就行。」' },
          { id: 'cq_e2_o2', label: '他人都没了，你为什么还守着他的灯？', attitude: 'guarded', stageTo: 2, reply: '「老朽守塔那年，是他把我换上来的。」他把长枪往墙边靠了靠，「换上来的是我，上去的是他。」' },
          { id: 'cq_e2_o3', label: '守着一盏死人的灯，图什么？', attitude: 'rude', reply: '他停下手里的活，朝塔外看了半晌。「灯的事，不劳你操心。」再开口，只问你要不要拿火把。' },
        ],
      },
      cq_e3: {
        line: '老卒的手搭在枪杆上。「塔顶那把剑，你看见了。」',
        when: (_st, ctx) => !!ctx.storyClaimed?.['5-2'],
        options: [
          { id: 'cq_e3_o1', label: '塔门交给你。我上去。', attitude: 'open', stageTo: 3, secludeDays: 2, reply: '「门我守着。」他把枪往门边一立，又朝塔里看了一眼，「你上去吧。」' },
          { id: 'cq_e3_o2', label: '一起上去看看？', attitude: 'guarded', stageTo: 3, reply: '「这枪是给守门人用的。」他的手没离开枪杆，「你先上去。老朽在这儿。」' },
          { id: 'cq_e3_o3', label: '这塔早该塌了，守它做什么。', attitude: 'rude', reply: '他没接话，把枪从墙上取下，横在门边，背过身去。门框上那道，他没再划。' },
        ],
      },
    },
  } as NpcRelationEventConfig,
  text: {
    away: '今日巡塔。火把在门后，自己拿。',
    bad: '火把在门后。别的，改日再说。',
    seclusion: '（塔门虚掩。灯还亮着，枪立在门边。）',
    reborn: '又走了一遭？塔还在这儿。',
    echoRude: '炭我收起来了。什么时候再拿出来，看人。',
    echoOpen: '门框上，也给你留一道。',
    questOpen: '明天这个时候，再上塔一趟。老朽有事托你。',
    questDone: '册子后头，另起一页。往后这盏灯，你也替我看着。',
    questAddr: '守夜人来了。塔还亮着。',
    questFail: '灯，老朽自己看过了。',
    guide: '先上塔，打到第三层。下来了，老卒就跟你说话。',
  },
  baseGreeting: '老朽崔九，守着这塔。客从何来？',
};

export const NPC_REL_QUESTS = {
  T1: { deadline: 3, failRel: -8, reward: { herb: 3 }, next: 'T2' },
  T2: { deadline: 5, failRel: -10, reward: { ore: 2 }, next: 'T3' },
  T3: { deadline: 7, failRel: -20, reward: { mat_bone: 1 }, next: null },
  CQ_T1: { deadline: 3, failRel: -8, reward: null, next: null },
} as const;

export const NPC_ACT_TEXTS = {
  reborn: '第{gens}世了。碑还在这儿。',
  break: '{rankName}了。上回你走，还停在{prevName}。',
  idle: '有阵子没见你了。碑没挪。',
} as const;

export const NPC_VISIT_TEXTS = {
  cuijiu_multi_first: '听说你带了道友闯那道封门？好，妖物再多，也怕人多。',
  cuijiu_congrats_max: '听闻你破了塔中纪录。老朽守塔几十年，少见这样的身手。',
  cuijiu_back_days: '好些日子没见你上塔了。塔还是那座塔。',
} as const;

export const NPC_TAIXU = {
  id: 'taixu' as const,
  name: '太虚真人',
  title: '引路老道',
  script: GUIDE_STEPS,
  finish: '（太虚真人）去吧。后山那位，记得替我问好。',
  skip: '（太虚真人）罢了罢了，你自己逛吧。',
  rewardClaim: 'taixu_intro_dan_v1',
  rewardItem: 'dan1',
  rewardName: '下品破境丹',
} as const;

export const NPC_CLUE_IDS = ['stele1', 'stele3', 'stele4', 'stele5'] as const;
export const NPC_MAJOR_RANKS = BIG_RANKS;
export const NPC_RANK_NAMES = RANKS;

export function npcText(id: string, text: string): NpcText {
  return { id, text };
}

export function fillNpcText(template: string, ctx: NpcContext): string {
  return String(template ?? '').replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = ctx[key as keyof NpcContext];
    return value == null ? '' : String(value);
  });
}

export function isNpcRuntimeKind(value: unknown): value is NpcRuntimeKind {
  return value === 'in' || value === 'away' || value === 'seclusion' || value === 'bad';
}
