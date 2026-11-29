import { BAL, BREAK_PILLS } from './ProgressionData';
import {
  EQUIPMENT_ROWS, LEGACY_ART_RECIPES, MaterialRequirement, NEW_FORGE_RECIPES,
  RecipeDefinition,
} from './EquipmentData';
import { BEAST_BY_ID } from './PetData';

export type { MaterialRequirement, RecipeDefinition } from './EquipmentData';

export interface ItemDefinition {
  n: string;
  img: string;
  cls: string;
  usage?: string;
  source?: string;
  description?: string;
  sell?: number;
  slot?: 'weapon' | 'armor' | 'accessory';
  power?: number;
  type?: string;
  rv4Equip?: boolean;
}

export const MAT_COUNTERS = { stone: 'stone', herb: 'herb', ore: 'ore', herb100: 'herb100', herb10000: 'herb10000' } as const;
export const MAT_NAMES: Record<string, string> = {
  stone: '灵石', herb: '灵草', ore: '矿石', herb100: '百年灵草', herb10000: '万年灵草',
};

/** 旧 ITEMS 基础项 + 旧/RV4 装备；后续丹药与妖兽材料在模块末尾按旧顺序补齐。 */
export const ITEMS: Record<string, ItemDefinition> = {
  dan1: { n: '下品破境丹', img: 'ui/icons/dan1.png', cls: '',
    usage: '突破专用丹药：服食后自身突破成功率 +5%（10 分钟），并立得修为',
    source: '炼丹房炼就（灵草 5 + 灵石 20）或坊市购入',
    description: '草庐散修最常服食的寻常丹药，蕴一丝草木灵气，凡夫俗子食之可延年益寿，初入道者食之可添几分修为。' },
  dan_juqi: { n: '下品聚气丹', img: 'ui/icons/dan1.png', cls: '',
    usage: '旧日入门纪念丹药（现已不可服食，仅可丢弃）',
    source: '太虚真人旧日相赠（新档已改赠下品破境丹）',
    description: '一枚温润的青色丹丸，裹着极淡的草木清气。太虚真人说路上捡的，让你留着——尤其别跟后山那位提。' },
  dan2: { n: '中品破境丹', img: 'ui/icons/dan2.png', cls: 'good',
    usage: '突破专用丹药：服食后自身突破成功率 +10%（10 分钟），并立得修为',
    source: '炼丹房炼就（灵草 15 + 百年灵草 1 + 灵石 80），亦可猎妖得妖丹代灵草炼出',
    description: '丹成之时有淡淡灵光流转，入口即化，药力绵长。筑基期修士服之，可固本培元，于破境之时多添三分把握。' },
  dan3: { n: '上品破境丹', img: 'ui/icons/dan3.png', cls: 'gold',
    usage: '突破专用丹药：服食后自身突破成功率 +15%（10 分钟），并立得大量修为',
    source: '炼丹房炼就（灵草 40 + 百年灵草 2 + 灵石 300），亦可签到周大奖、坊市购入',
    description: '上品丹药出炉之际，常有异象伴生。药性醇厚雄浑，金丹期修士服之，可壮神魂、培道基，于闭关破境前服下，事半功倍。' },
  dan4: { n: '极品破境丹', img: 'ui/icons/dan4.png', cls: 'gold',
    usage: '突破专用丹药：服食后自身突破成功率 +30%（10 分钟），并立得修为',
    source: '丹房炼就（万年灵草 1 + 魔晶 1 + 灵石 2000）',
    description: '取万年灵草之精，辅以高阶魔晶炼成，出炉时满室生辉。炼虚期修士服之，可抵数十年苦修，破境之机大增。' },
  dan5: { n: '大乘破境丹', img: 'ui/icons/dan5.png', cls: 'gold',
    usage: '突破专用丹药：服食后自身突破成功率 +35%（10 分钟），并立得修为',
    source: '丹房炼就（万年灵草 2 + 九尾心 1 + 灵石 8000）',
    description: '此丹已成通灵之物，丹成之日有九霄雷鸣相助。大乘期真人闭关破境，非此丹不可，一枚可抵一世机缘。' },
  herb100: { n: '百年灵草', img: 'ui/icons/herb100.png', cls: 'good',
    usage: '高阶炼丹材料，极品以上破境丹之基',
    source: '宗门探索秘境概率采得',
    description: '生于灵脉深处的百年老药，根须已如玉。散修偶得，便可换得数年修行资源。' },
  herb10000: { n: '万年灵草', img: 'ui/icons/herb10000.png', cls: 'gold',
    usage: '顶级炼丹材料，极品/大乘破境丹必用',
    source: '高境界探索秘境或大乘期秘境产出',
    description: '一株灵草吸尽一方灵脉之气，万年方成，有价无市。得之者，往往便是一段仙缘的开端。' },
  mat_core: { n: '妖丹', img: 'ui/icons/mat_core.png', cls: '', sell: 30,
    usage: '炼丹材料（可代灵草炼中品丹药），亦可于坊市寄售换取灵石',
    source: '镇妖塔/灵兽园猎妖所得（炼气期低阶妖兽）',
    description: '低阶妖兽体内凝结的内丹，尚存一丝未散的灵气。可入丹入药，亦可直接变卖——是散修最易得的家当。' },
  mat_bone: { n: '兽骨', img: 'ui/icons/mat_bone.png', cls: '', sell: 80,
    usage: '炼器/炼丹辅材，亦可寄售换灵石',
    source: '镇妖塔/灵兽园猎妖所得（筑基期灵兽）',
    description: '灵兽之骨，坚硬胜铁，内蕴精元。可为炼器添几分灵性，亦可入药为引，于坊市之中颇受散修青睐。' },
  mat_feather: { n: '仙羽', img: 'ui/icons/mat_feather.png', cls: 'good', sell: 200,
    usage: '炼器/炼丹珍稀辅材，亦可寄售',
    source: '镇妖塔/秘境挑战所得（金丹期灵禽）',
    description: '金丹期灵禽脱落的羽毛，轻若无物，浮而不沉。落入手中有清风拂面之感，乃炼器炼丹之上品辅材。' },
  mat_eye: { n: '魔晶', img: 'ui/icons/mat_eye.png', cls: 'gold', sell: 500,
    usage: '炼器/炼丹极珍辅材，亦可寄售（高价）',
    source: '镇妖塔高阶/九霄天域秘境（元婴期以上大妖）',
    description: '大妖目中所凝之晶，幽光内敛，望之令人神魂一凛。一枚可抵寻常散修半岁之资，炼器炼丹皆为上品。' },
  boss_core: { n: '兽王精魄', img: 'ui/icons/boss_core.png', cls: 'gold', sell: 200,
    usage: '法宝强化 +5 起必用，亦可法宝洗练替代材料',
    source: '击杀炼气期 Boss「妖虎·兽王」首通掉落',
    description: '妖虎兽王身殒后残余的一缕精魄，犹带百兽之王之威。入器可令法宝灵性大增，炼化之难非寻常修士能解。' },
  boss_pearl: { n: '蛟龙珠', img: 'ui/icons/boss_pearl.png', cls: 'gold', sell: 800,
    usage: '法宝强化 +10 起必用，亦可法宝洗练替代材料',
    source: '击杀筑基期 Boss「蛟龙·妖王」首通掉落',
    description: '蛟龙千年道行所凝之珠，内蕴水泽精华。持之可感江海之息，炼入法宝可使器物自生寒霜，灵异非常。' },
  boss_feather: { n: '朱雀羽', img: 'ui/icons/boss_feather.png', cls: 'gold', sell: 3000,
    usage: '法宝强化 +15 起必用，亦可法宝洗练替代材料',
    source: '击杀金丹期 Boss「朱雀·仙灵」首通掉落',
    description: '南方朱雀一族之翎羽，色如朝霞，触之生温。炼入法宝可令器身自生南明离火之势，乃金丹修士梦寐以求之物。' },
  boss_heart: { n: '九尾心', img: 'ui/icons/boss_heart.png', cls: 'gold', sell: 10000,
    usage: '法宝强化 +20 顶级材料，亦可法宝洗练替代材料',
    source: '击杀元婴期 Boss「九尾妖狐」首通掉落',
    description: '九尾妖狐千年修行之心，蕴含幻化万象之道。炼入法宝可使器物通灵，攻防之间自有神鬼莫测之机。' },
  mat_marrow: { n: '神兽之髓', img: 'ui/icons/mat_marrow.png', cls: 'gold', sell: 25000,
    usage: '法宝洗练顶级替代材料（1 抵 5 魔晶），亦可寄售（高价）',
    source: '猎杀合体期以上神兽掉落（镇妖塔深处）',
    description: '神兽骨髓中凝出的本源精华，温润如玉、坚逾金铁。握之可闻龙吟隐隐，一滴便可令顽铁生灵，乃炼器师梦寐以求的顶级宝材。' },
};

EQUIPMENT_ROWS.forEach(e => {
  ITEMS[e.id] = {
    n: e.name, img: e.img, cls: e.cls, slot: e.slot, power: e.power, sell: e.sell,
    usage: e.usage, source: e.source, description: e.description,
    ...(e.rv4Equip ? { rv4Equip: true } : {}),
  };
});

export const SELL_K: Record<string, number> = {
  dan1: 0.20, dan2: 0.50, dan3: 1.20,
  mat_core: 0.30, mat_bone: 0.60, mat_feather: 1.50, mat_eye: 3.00, mat_marrow: 8.00,
  boss_core: 1.00, boss_pearl: 2.50, boss_feather: 6.00, boss_heart: 12.0,
};

/* ================= 丹药四族九阶 ================= */
export const DAN_FAMS = ['po', 'jl', 'ct', 'fc'] as const;
export type DanFamily = typeof DAN_FAMS[number];
export const DAN_FAM = {
  po: { name: '破境', img: 'ui/icons/dan1.png', lead: '一次闭关之用：突破成功率 + 立得修为' },
  jl: { name: '聚灵', img: 'ui/icons/dan_jl.png', lead: '一段时间内修炼速度倍率（与奇遇、洞天叠乘）' },
  ct: { name: '淬体', img: 'ui/icons/dan_ct.png', lead: '一段时间内战力百分比（猎妖 / 论剑 / 秘境都吃这一档）' },
  fc: { name: '丰产', img: 'ui/icons/dan_fc.png', lead: '一段时间内采药与矿脉产出百分比' },
};
export const DAN_SEG_NAME = ['炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫'];
export const DAN_CURVE = {
  tier: [1, 2, 2, 3, 3, 4, 4, 5, 5],
  reqLv: [1, 2, 2, 3, 3, 5, 5, 7, 7],
  reqM: [1, 1, 1, 2, 2, 3, 3, 5, 5],
  rate: [0.90, 0.75, 0.68, 0.60, 0.50, 0.40, 0.32, 0.25, 0.18],
};
export const DAN_FX = {
  po: {
    buff: [0.05, 0.10, 0.12, 0.15, 0.20, 0.30, 0.32, 0.35, 0.40],
    exp: [60, 300, 700, 1200, 3000, 6000, 15000, 30000, 60000],
  },
  jl: { mult: [0.10, 0.14, 0.18, 0.24, 0.30, 0.36, 0.44, 0.52, 0.60] },
  ct: { pct: [0.06, 0.09, 0.13, 0.18, 0.24, 0.30, 0.38, 0.46, 0.55] },
  fc: { pct: [0.30, 0.40, 0.55, 0.70, 0.90, 1.10, 1.35, 1.60, 2.00] },
};
export const DAN_STONE = [25, 100, 180, 350, 750, 2200, 4200, 8500, 16000];
export const DAN_MAIN: [string, number][][] = [
  [['herb', 8]], [['herb', 18]],
  [['herb', 28], ['herb100', 1]], [['herb', 45], ['herb100', 2]], [['herb', 70], ['herb100', 3]],
  [['herb10000', 1]], [['herb10000', 1], ['herb100', 6]],
  [['herb10000', 2]], [['herb10000', 3]],
];
export const DAN_MATS = {
  jl: { sig: 'mat_core', n: [1, 2, 3, 4, 6, 8, 12, 16, 24], boss: 'boss_pearl' },
  ct: { sig: 'mat_bone', n: [2, 4, 6, 8, 12, 20, 24, 30, 40], boss: 'boss_core' },
  fc: { sig: 'mat_feather', n: [1, 1, 2, 2, 3, 4, 5, 6, 8], boss: 'boss_feather',
    aux: 'ore', auxN: [10, 25, 40, 60, 90, 150, 220, 300, 500] },
};
export const DAN_BOSS_N = [0, 0, 0, 0, 0, 0, 0, 1, 2];
export const DAN_ROWS = {
  jl: [
    ['引气丹', '一阶聚灵，药力最浅，胜在便宜。服后行功，一个周天顶别半个周天。'],
    ['聚灵丹', '丹身有雾气绕着不散，凑近了能听见极细的风声。'],
    ['灵犀丹', '气有灵犀，心亦有灵犀。修道路上第一枚真正讲究「聚」字的丹。'],
    ['纳元丹', '纳元气于方寸之间。服下后行功，丹田里像有人替你扇风。'],
    ['朝真丹', '朝真一炷香，胜过枯坐半日。药力已能压住气脉，不至于散在周天里。'],
    ['灵海丹', '丹成之刻满室灵气倒卷，如百川归海。六阶以上，炼一炉要守一炉。'],
    ['太虚丹', '太虚之中一气可化万物。七阶聚灵罕有流通，多是闭关冲境前的储备。'],
    ['天泉丹', '一丸入腹，气脉如天泉灌注，源源不绝。'],
    ['九霄聚灵丹', '聚九霄清气于一炉。此丹不为破境，只为把这一场闭关最值钱的部分留在自己身上。'],
  ],
  ct: [
    ['淬体丹', '粗淬散的丸子，武夫打底常用，修士拿来挨妖兽一爪。'],
    ['铁骨丹', '服后筋骨作响，像有人在里头敲铁。'],
    ['铜皮丹', '铜皮铁骨，先求挨得住，再谈打得狠。'],
    ['龙筋丹', '以兽骨熬筋。服下周身发热，出手比往日沉三分。'],
    ['玄骨丹', '骨色转玄，隐有铁光。硬接筑基期妖兽一击而筋骨无损。'],
    ['金刚丹', '丹如金石，掷地有声。体修以之护身，敢与法宝争锋。'],
    ['洗髓丹', '易髓换骨，脱一层旧皮。药性烈，服后三日不能停功。'],
    ['九淬丹', '九次淬炼方得一枚，骨相已变，寻常刀剑不能伤。'],
    ['天雷淬体丹', '引雷入体，以天威锻血肉。服下时九窍生烟，渡劫期体修非此不入门。'],
  ],
  fc: [
    ['丰产丹', '农家用肥，丹房用这一枚。洒在药圃上，三日内草色尤青。'],
    ['百草丹', '百草得气则长。一趟采药，多摘近三分之一。'],
    ['催生丹', '催芽催生，夺天工之一线。'],
    ['灵雨丹', '丹成时室内生潮，像刚下过一场细雨。'],
    ['厚土丹', '土厚则药肥，脉静则矿生。'],
    ['万物生丹', '一阶之上更有九阶，此丹已能让废矿重新挂霜。'],
    ['甘霖丹', '甘霖普降，田垄与矿脉同时受益，庄头人家重金难求。'],
    ['地脉丹', '循地脉而行，矿气自涌。一枚可抵半个矿洞。'],
    ['天降琼浆丹', '琼浆自天而降，草木矿石皆得滋养——丹房里最不打眼、也最来钱的一枚。'],
  ],
};
export const DAN_PO_NEW = [
  { id: 'dan_jindan', seg: 3, img: 'ui/icons/dan2.png', name: '九转金丹', add: [] as [string, number][],
    desc: '九转方成一丹，丹身有细金游走。金丹期道基未稳，服之如以铁水灌缝。' },
  { id: 'dan_huashen', seg: 5, img: 'ui/icons/dan3.png', name: '紫霄还神丹', add: [] as [string, number][],
    desc: '取紫霄雷气凝神，丹成时隐见人影端坐。化神期神魂将离体，非此丹不能安座。' },
  { id: 'dan_heti', seg: 7, img: 'ui/icons/dan4.png', name: '归真丹', add: [['mat_eye', 2]] as [string, number][],
    desc: '丹香不散，久视如临深渊。合体要将身与道合为一物，这枚就是那根缝线。' },
  { id: 'dan_dujie', seg: 9, img: 'ui/icons/dan5.png', name: '九霄雷髓丹', add: [['boss_heart', 1], ['mat_marrow', 1]] as [string, number][],
    desc: '以神兽之髓引九霄之雷。渡劫头一道天雷，此丹替修士挨下。' },
];
export const DAN_PO_LEG: Record<number, string> = { 1: 'dan1', 2: 'dan2', 4: 'dan3', 6: 'dan4', 8: 'dan5' };
export const DAN_SELL_TIER: Record<number, number> = { 1: 0.20, 2: 0.50, 3: 1.20, 4: 0, 5: 0 };

export const ALCHEMY_BASE_RECIPES: Record<string, RecipeDefinition> = {
  dan1: { recipeId: 'dan1', bld: 'alchemy', name: '下品破境丹', tier: 1, reqLv: 1, rate: 0.90,
    out: 'dan1', img: 'ui/icons/dan1.png', cls: '', mats: [{ t: 'herb', n: 5 }, { t: 'stone', n: 20 }],
    note: '炼气期破境之用，亦可在突破前服食，小幅提升破境之机' },
  dan2: { recipeId: 'dan2', bld: 'alchemy', name: '中品破境丹', tier: 2, reqLv: 2, rate: 0.75,
    out: 'dan2', img: 'ui/icons/dan2.png', cls: 'good', mats: [{ t: 'herb', n: 15 }, { t: 'herb100', n: 1 }, { t: 'stone', n: 80 }],
    note: '筑基/金丹期破境之用，需百年灵草入药' },
  dan2_core: { recipeId: 'dan2_core', bld: 'alchemy', name: '中品破境丹 · 妖丹方', tier: 2, reqLv: 2, rate: 0.80,
    out: 'dan2', img: 'ui/icons/dan2.png', cls: 'good', mats: [{ t: 'herb', n: 5 }, { t: 'mat_core', n: 2 }, { t: 'stone', n: 20 }],
    note: '以妖丹代百年灵草，更省灵草，体现猎妖材料的价值' },
  dan3: { recipeId: 'dan3', bld: 'alchemy', name: '上品破境丹', tier: 3, reqLv: 3, reqM: 2, rate: 0.60,
    out: 'dan3', img: 'ui/icons/dan3.png', cls: 'gold', mats: [{ t: 'herb', n: 40 }, { t: 'herb100', n: 2 }, { t: 'stone', n: 300 }],
    note: '元婴/化神期破境之用，需百年灵草二株、丹师二阶' },
  dan4: { recipeId: 'dan4', bld: 'alchemy', name: '极品破境丹', tier: 4, reqLv: 5, reqM: 3, rate: 0.40,
    out: 'dan4', img: 'ui/icons/dan4.png', cls: 'gold', mats: [{ t: 'herb10000', n: 1 }, { t: 'mat_eye', n: 1 }, { t: 'stone', n: 2000 }],
    note: '炼虚/合体期破境专用，需炼丹房 5 级 + 丹师三阶，万年灵草 + 魔晶' },
  dan5: { recipeId: 'dan5', bld: 'alchemy', name: '大乘破境丹', tier: 5, reqLv: 7, reqM: 5, rate: 0.25,
    out: 'dan5', img: 'ui/icons/dan5.png', cls: 'gold', mats: [{ t: 'herb10000', n: 2 }, { t: 'boss_heart', n: 1 }, { t: 'stone', n: 8000 }],
    note: '大乘/渡劫期破境专用，需炼丹房 7 级 + 丹师五阶，万年灵草二株 + 九尾心' },
};

export interface DanDefinition {
  id: string; fam: DanFamily; seg: number; tier: number; name: string; img: string; cls: string;
  desc?: string; mats: MaterialRequirement[]; rate: number; reqLv: number; reqM: number;
  buff: number; exp: number; mult: number; pct: number; brk: number; legacy: boolean; rv4?: boolean;
}

const danCls = (tier: number): string => tier <= 1 ? '' : tier === 2 ? 'good' : 'gold';
const danPct = (v: number): string => Math.round(v * 100) + '%';
function danMatsOf(fam: DanFamily, seg: number, extra: [string, number][]): MaterialRequirement[] {
  const list = DAN_MAIN[seg - 1].map(m => ({ t: m[0], n: m[1] }));
  if (fam !== 'po') {
    const cfg = DAN_MATS[fam];
    list.push({ t: cfg.sig, n: cfg.n[seg - 1] });
    if (fam === 'fc') {
      const fc = DAN_MATS.fc;
      list.push({ t: fc.aux, n: fc.auxN[seg - 1] });
    }
    if (DAN_BOSS_N[seg - 1]) list.push({ t: cfg.boss, n: DAN_BOSS_N[seg - 1] });
  }
  (extra || []).forEach(m => list.push({ t: m[0], n: m[1] }));
  list.push({ t: 'stone', n: DAN_STONE[seg - 1] });
  return list;
}
export function danEffectText(d: DanDefinition): string {
  const min = Math.round(BAL.pillDur / 60);
  if (d.fam === 'po') return '破境成功率 +' + danPct(d.brk) + '；服食立得修为（约 ' + d.exp + ' 秒修炼量，按当时修炼速度折算），' + min + ' 分钟内破境再 +' + danPct(d.buff);
  if (d.fam === 'jl') return min + ' 分钟内修炼速度 +' + danPct(d.mult);
  if (d.fam === 'ct') return min + ' 分钟内战力 +' + danPct(d.pct);
  return min + ' 分钟内采药与矿脉产出 +' + danPct(d.pct);
}

export const DAN_BY_ID: Record<string, DanDefinition> = {};
export const DAN_IDS: Record<DanFamily, string[]> = { po: [], jl: [], ct: [], fc: [] };
export const DAN_LIST: DanDefinition[] = [];
export const GENERATED_DAN_RECIPES: Record<string, RecipeDefinition> = {};

DAN_FAMS.forEach(fam => {
  for (let seg = 1; seg <= 9; seg++) {
    const tier = DAN_CURVE.tier[seg - 1];
    const d: DanDefinition = { id: '', fam, seg, tier, name: '', img: '', cls: danCls(tier), mats: [],
      rate: DAN_CURVE.rate[seg - 1], reqLv: DAN_CURVE.reqLv[seg - 1], reqM: DAN_CURVE.reqM[seg - 1],
      buff: 0, exp: 0, mult: 0, pct: 0, brk: 0, legacy: false };
    if (fam === 'po') { d.buff = DAN_FX.po.buff[seg - 1]; d.exp = DAN_FX.po.exp[seg - 1]; }
    if (fam === 'jl') d.mult = DAN_FX.jl.mult[seg - 1];
    if (fam === 'ct') d.pct = DAN_FX.ct.pct[seg - 1];
    if (fam === 'fc') d.pct = DAN_FX.fc.pct[seg - 1];
    const leg = fam === 'po' ? DAN_PO_LEG[seg] : null;
    if (leg) {
      const rec = ALCHEMY_BASE_RECIPES[leg];
      d.id = leg; d.legacy = true; d.name = rec.name; d.img = rec.img; d.cls = rec.cls || danCls(tier);
      d.mats = rec.mats; rec.fam = fam; rec.seg = seg;
    } else {
      const row: { id: string; seg: number; name: string; desc: string; add: [string, number][]; img?: string } = fam === 'po'
        ? DAN_PO_NEW.filter(x => x.seg === seg)[0]
        : { id: fam + seg, seg, name: DAN_ROWS[fam][seg - 1][0], add: [], desc: DAN_ROWS[fam][seg - 1][1] };
      d.id = row.id; d.name = row.name; d.img = row.img || DAN_FAM[fam].img;
      d.desc = row.desc;
      d.mats = danMatsOf(fam, seg, row.add);
      GENERATED_DAN_RECIPES[d.id] = { recipeId: d.id, bld: 'alchemy', fam, seg, tier, name: d.name,
        reqLv: d.reqLv, reqM: d.reqM, rate: d.rate, out: d.id, img: d.img, cls: d.cls,
        mats: d.mats, note: row.desc || '' };
    }
    if (fam === 'po') {
      const bp = BREAK_PILLS.find(p => p.id === d.id);
      d.brk = (bp && bp.bonus) || 0;
    }
    DAN_IDS[fam].push(d.id);
    DAN_BY_ID[d.id] = d;
    DAN_LIST.push(d);
  }
});

export interface Rv4DanRow {
  id: string; name: string; fam: DanFamily; seg: number;
  mats: [string, number][]; desc: string;
}
export const RV4_DAN_ROWS: Rv4DanRow[] = [
  { id: 'dan_chansu', name: '蟾酥丹', fam: 'jl', seg: 1, mats: [['matb_ox', 1], ['matb_croc', 1]],
    desc: '丹名取蟾酥，丹成却带一股苦气。服后心神先定，气脉后顺。' },
  { id: 'dan_bodan', name: '豹胆丹', fam: 'ct', seg: 1, mats: [['matb_wolf', 1], ['matb_leopard', 1]],
    desc: '一味豹胆入炉，苦到极处便是回甘。武夫服之，敢挨妖兽一爪。' },
  { id: 'dan_lurong', name: '鹿茸丹', fam: 'po', seg: 2, mats: [['matb_lion', 1], ['matb_tiger', 1]],
    desc: '丹色温润，如嫩角未骨化时。服后精血先温，行功不至发寒。' },
  { id: 'dan_jungu', name: '骏骨丹', fam: 'fc', seg: 2, mats: [['matb_eagle', 1], ['matb_bear', 1]],
    desc: '丹气轻清，像一节轻骨里自有去路。古人千金买骏骨，买的也是这份认路。' },
  { id: 'dan_hurong', name: '狐绒丹', fam: 'jl', seg: 3, mats: [['matb_monkey', 2], ['matb_rabbit', 2]],
    desc: '丹名取狐绒，服之幻中生真。此丹要久坐方得，多用于闭关守神。' },
  { id: 'dan_nilin', name: '逆鳞丹', fam: 'ct', seg: 3, mats: [['matb_deer', 2], ['matb_moth', 2]],
    desc: '丹性最烈，如逆鳞连着魂，入喉先要镇住它的怒。服后皮骨如锻。' },
  { id: 'dan_xiewei', name: '蝎尾丹', fam: 'fc', seg: 4, mats: [['matb_jiao', 4], ['matb_horse', 4]],
    desc: '以毒攻毒，药性如蝎尾针之烈，可祛三尸风；炼成一炉，丹房三日有腥。' },
  { id: 'dan_linxie', name: '麟竭丹', fam: 'po', seg: 4, mats: [['matb_qilin', 3], ['matb_tortoise', 3]],
    desc: '仁兽之血凝成的赤块，续骨接脉。破境前后各服一丸，道基不至裂处。' },
  { id: 'dan_baize', name: '白泽通玄丹', fam: 'jl', seg: 5, mats: [['matb_phoenix', 8], ['matb_crane', 8]],
    desc: '白泽毛端那一字，一味可抵半卷谱。此丹不增力气，只增清明。' },
  { id: 'dan_jinwu', name: '金乌丹', fam: 'ct', seg: 5, mats: [['matb_python', 6], ['matb_bonejiao', 6]],
    desc: '翎影中另有一日，一炉要添三炉炭。合体期服它，如吞一粒小太阳。' },
  { id: 'dan_heding', name: '鹤顶丹', fam: 'fc', seg: 6, mats: [['matb_nethpython', 15], ['matb_fox', 15]],
    desc: '丹色如鹤顶朝日。此丹不为战阵，只为浮阳得降、关隘可叩；所获灵石随同段旧例。' },
  { id: 'dan_kunpeng', name: '鲲鹏丹', fam: 'po', seg: 8, mats: [['matb_yinglong', 39], ['matb_moqilin', 39]],
    desc: '一羽压舟，非风不能举；此丹亦非大风关不可服。渡劫期闭关，多半就为等它。' },
];

export const RV4_DAN_LIST: DanDefinition[] = [];
export const RV4_DAN_BY_ID: Record<string, DanDefinition> = {};
RV4_DAN_ROWS.forEach(row => {
  const std = DAN_BY_ID[DAN_IDS[row.fam][row.seg - 1]];
  const mats = row.mats.map(m => ({ t: m[0], n: m[1] }));
  mats.push({ t: 'stone', n: DAN_STONE[row.seg - 1] });
  const d: DanDefinition = { id: row.id, fam: row.fam, seg: row.seg, tier: std.tier, name: row.name,
    img: std.img, cls: std.cls, desc: row.desc, mats, rate: std.rate, reqLv: std.reqLv,
    reqM: std.reqM, buff: std.buff, exp: std.exp, mult: std.mult, pct: std.pct, brk: std.brk,
    legacy: false, rv4: true };
  GENERATED_DAN_RECIPES[d.id] = { recipeId: d.id, bld: 'alchemy', fam: d.fam, seg: d.seg, tier: d.tier,
    name: d.name, reqLv: d.reqLv, reqM: d.reqM, rate: d.rate, out: d.id, img: d.img,
    cls: d.cls, mats: d.mats, note: d.desc || '', rv4: true };
  RV4_DAN_LIST.push(d);
  RV4_DAN_BY_ID[d.id] = d;
});

export interface DanVariantDefinition {
  recipeId: string; of: string; name: string; tier: number; reqLv: number; rate: number; need: number;
  out: string; img: string; cls: string; mats: MaterialRequirement[]; note: string;
  reqM?: number; bld?: 'alchemy'; fam?: DanFamily; seg?: number;
}
export const DAN_VARIANTS: Record<string, DanVariantDefinition> = {
  dan1: { recipeId: 'dan1_alt', of: 'dan1', name: '下品破境丹 · 妖丹方', tier: 1, reqLv: 1, rate: 0.90, need: 5,
    out: 'dan1', img: 'ui/icons/dan1.png', cls: '', mats: [{ t: 'mat_core', n: 1 }, { t: 'stone', n: 20 }],
    note: '以妖丹代灵草，猎妖所得也能入炉' },
  dan2: { recipeId: 'dan2_alt', of: 'dan2', name: '中品破境丹 · 骨引方', tier: 2, reqLv: 2, rate: 0.75, need: 4,
    out: 'dan2', img: 'ui/icons/dan2.png', cls: 'good', mats: [{ t: 'herb', n: 10 }, { t: 'mat_bone', n: 2 }, { t: 'stone', n: 80 }],
    note: '兽骨为引，省下一株百年灵草' },
  dan3: { recipeId: 'dan3_alt', of: 'dan3', name: '上品破境丹 · 羽炼方', tier: 3, reqLv: 3, reqM: 2, rate: 0.60, need: 3,
    out: 'dan3', img: 'ui/icons/dan3.png', cls: 'gold', mats: [{ t: 'herb', n: 40 }, { t: 'mat_feather', n: 2 }, { t: 'stone', n: 300 }],
    note: '仙羽入药，两根金丹灵禽羽换两株百年灵草' },
  dan4: { recipeId: 'dan4_alt', of: 'dan4', name: '极品破境丹 · 珠还方', tier: 4, reqLv: 5, reqM: 3, rate: 0.40, need: 2,
    out: 'dan4', img: 'ui/icons/dan4.png', cls: 'gold', mats: [{ t: 'herb10000', n: 1 }, { t: 'boss_pearl', n: 2 }, { t: 'stone', n: 3000 }],
    note: '两枚蛟龙珠代魔晶，海底千年道行也是药引' },
  dan5: { recipeId: 'dan5_alt', of: 'dan5', name: '大乘破境丹 · 涅槃方', tier: 5, reqLv: 7, reqM: 5, rate: 0.25, need: 1,
    out: 'dan5', img: 'ui/icons/dan5.png', cls: 'gold', mats: [{ t: 'herb10000', n: 2 }, { t: 'boss_feather', n: 4 }, { t: 'stone', n: 8000 }],
    note: '四根朱雀羽代九尾心，火中涅槃，药性更烈' },
};
export const DAN_VARIANT_LIST = Object.keys(DAN_VARIANTS).map(k => DAN_VARIANTS[k]);
export const DAN_VARIANT_COUNT = DAN_VARIANT_LIST.length;
export const DAN_VARIANT_BY_ID: Record<string, DanVariantDefinition> = {};
DAN_VARIANT_LIST.forEach(v => {
  v.bld = 'alchemy';
  DAN_VARIANT_BY_ID[v.recipeId] = v;
});

/* ================= RV4 妖兽专属材料 ================= */
export interface Rv4MaterialDefinition {
  id: string; beast: string; tier: number; n: string; img: string; rate: number; sellK: number; desc: string;
}
export const RV4_MATS: Rv4MaterialDefinition[] = [
  { id: 'matb_rat', beast: 'rat', tier: 1, n: '鼠须', img: 'ui/icons/beast_rat.png', rate: 0.06, sellK: 0.18,
    desc: '妖鼠颊边两根长须，夜行不触一物。分捻入药，可行气于精微之处。' },
  { id: 'matb_crow', beast: 'crow', tier: 1, n: '鸦翎', img: 'ui/icons/beast_crow.png', rate: 0.06, sellK: 0.18,
    desc: '妖鸦尾上一根黑翎，向日不反光。修士用它扫丹炉浮灰，也用它写没人认得的符。' },
  { id: 'matb_toad', beast: 'toad', tier: 1, n: '蟾酥', img: 'ui/icons/mat_core.png', rate: 0.06, sellK: 0.18,
    desc: '妖蟾眉间凝出的一层白霜，舔之舌麻。入药能镇心安神，用多了便是毒。' },
  { id: 'matb_boar', beast: 'boar', tier: 1, n: '豕牙', img: 'ui/icons/beast_boar.png', rate: 0.06, sellK: 0.18,
    desc: '妖豕拱山的两颗獠牙，牙根还带着泥。磨粉可引气下行，入器添一分蛮力。' },
  { id: 'matb_ox', beast: 'ox', tier: 1, n: '牛黄', img: 'ui/icons/beast_ox.png', rate: 0.06, sellK: 0.18,
    desc: '妖牛胆囊里结成的一块黄垢，一具只得一指许。镇惊开窍，是低阶丹里最稳的佐使。' },
  { id: 'matb_croc', beast: 'croc', tier: 1, n: '鳄甲', img: 'ui/icons/beast_croc.png', rate: 0.06, sellK: 0.18,
    desc: '妖鳄脊上脱落的一片冷甲，纹路如水。炼入器胎可挡一击，入药取其沉。' },
  { id: 'matb_wolf', beast: 'wolf', tier: 1, n: '狼毫', img: 'ui/icons/beast_wolf.png', rate: 0.06, sellK: 0.18,
    desc: '妖狼颈后一撮硬毫，月满时最盛。束而为笔能画符，入药可提气破滞。' },
  { id: 'matb_leopard', beast: 'leopard', tier: 1, n: '豹胆', img: 'ui/icons/beast_leopard.png', rate: 0.06, sellK: 0.18,
    desc: '妖豹一身精气聚在一只胆上，小如豆，苦入骨。服之胆壮，出手也沉。' },
  { id: 'matb_eagle', beast: 'eagle', tier: 1, n: '鹰爪', img: 'ui/icons/beast_eagle.png', rate: 0.06, sellK: 0.18,
    desc: '妖鹰搏石留下的四枚爪尖，风干了仍带腥。研末可强筋，炼器取其透。' },
  { id: 'matb_bear', beast: 'bear', tier: 1, n: '熊髓', img: 'ui/icons/beast_bear.png', rate: 0.06, sellK: 0.18,
    desc: '妖熊冬眠一季养出的白髓，一具刮得数滴。最善淬体，也最脏手。' },
  { id: 'matb_lion', beast: 'lion', tier: 1, n: '狮鬃', img: 'ui/icons/beast_lion.png', rate: 0.06, sellK: 0.18,
    desc: '妖狮颈间一圈鬃毛，吼时根根倒竖。编为索可缚低阶妖物，入药取其威。' },
  { id: 'matb_tiger', beast: 'tiger', tier: 1, n: '虎斑皮', img: 'ui/icons/beast_tiger.png', rate: 0.09, sellK: 0.18,
    desc: '兽王额后一片斑纹皮，「王」字天成。与稀有料「兽王精魄」是两物：魄存其威，皮存其形。' },
  { id: 'matb_horse', beast: 'horse', tier: 2, n: '骏骨', img: 'ui/icons/beast_horse.png', rate: 0.06, sellK: 0.36,
    desc: '妖马跑到底后留下的一节腿骨，轻如竹、坚如铁。古来千金买它，只为寻得同类。' },
  { id: 'matb_hound', beast: 'hound', tier: 2, n: '犬牙', img: 'ui/icons/beast_hound.png', rate: 0.06, sellK: 0.36,
    desc: '灵犬守主一生只换一次的那颗牙，牙尖已钝。含之行路不迷，入药可安神。' },
  { id: 'matb_monkey', beast: 'monkey', tier: 2, n: '猴枣', img: 'ui/icons/beast_monkey.png', rate: 0.06, sellK: 0.36,
    desc: '灵猴咽下不化的果核结成的结石，纹如小桃。清热化痰，亦解低阶丹毒。' },
  { id: 'matb_rabbit', beast: 'rabbit', tier: 2, n: '兔毫', img: 'ui/icons/beast_rabbit.png', rate: 0.06, sellK: 0.36,
    desc: '玉兔身上落下的一根细毫，软得立不住。蘸朱砂写符最灵，制笔之人名之为紫毫。' },
  { id: 'matb_deer', beast: 'deer', tier: 2, n: '鹿茸', img: 'ui/icons/beast_deer.png', rate: 0.06, sellK: 0.36,
    desc: '灵鹿初生的一对嫩角，尚未骨化，按之温热。大补精血，淬体一类丹方常用。' },
  { id: 'matb_moth', beast: 'moth', tier: 2, n: '蝶粉', img: 'ui/icons/beast_moth.png', rate: 0.06, sellK: 0.36,
    desc: '灵蝶翅上抖落的一层鳞粉，见光即散。掺入药里可引神，落在纸上能封住一行字。' },
  { id: 'matb_jiao', beast: 'jiao', tier: 2, n: '蛟脊鳞', img: 'ui/icons/beast_jiao.png', rate: 0.09, sellK: 0.36,
    desc: '蛟龙脊上一列倒生的鳞，取之必遭其反噬。与稀有料「蛟龙珠」是两物：珠是其千年道行，鳞是其护身之硬。' },
  { id: 'matb_crane', beast: 'crane', tier: 3, n: '鹤顶砂', img: 'ui/icons/beast_crane.png', rate: 0.06, sellK: 0.90,
    desc: '灵鹤顶上一点丹红，凝成细砂。服之轻身，亦是丹房里最不打眼的一味镇浮阳之药。' },
  { id: 'matb_dragon', beast: 'dragon', tier: 3, n: '龙须', img: 'ui/icons/beast_dragon.png', rate: 0.06, sellK: 0.90,
    desc: '妖龙颔下两根长须，离体犹自动。研粉可通灵窍，入药最能引气上行。' },
  { id: 'matb_qilin', beast: 'qilin', tier: 3, n: '麒麟竭', img: 'ui/icons/beast_qilin.png', rate: 0.06, sellK: 0.90,
    desc: '麒麟行走所伤之血凝成的赤块，旧名血竭。仁兽之血不作杀伐，反能续筋接骨。' },
  { id: 'matb_tortoise', beast: 'tortoise', tier: 3, n: '玄武屏', img: 'ui/icons/beast_tortoise.png', rate: 0.06, sellK: 0.90,
    desc: '玄武千年一换的一片腹甲，展开如水纹屏山。与防具「玄龟甲」并非一物：此为材，彼为器。' },
  { id: 'matb_phoenix', beast: 'phoenix', tier: 3, n: '离火砂', img: 'ui/icons/beast_phoenix.png', rate: 0.09, sellK: 0.90,
    desc: '朱雀浴火落灰中拣出的一粒赤砂，握久不退温。与稀有料「朱雀羽」是两物：羽取其势，砂取其温。' },
  { id: 'matb_bat', beast: 'bat', tier: 4, n: '蝠齿', img: 'ui/icons/beast_bat.png', rate: 0.06, sellK: 1.80,
    desc: '妖蝠口内一排细齿，齿根中空。古方称其类为伏翼，入药多用它散瘀通窍。' },
  { id: 'matb_snake', beast: 'snake', tier: 4, n: '蛇蜕', img: 'ui/icons/beast_snake.png', rate: 0.06, sellK: 1.80,
    desc: '蛇妖蜕下的一张整皮，连眼膜也在。洗净后白如绢，贴疮生肌，入药退翳。' },
  { id: 'matb_spider', beast: 'spider', tier: 4, n: '蛛丝', img: 'ui/icons/beast_spider.png', rate: 0.06, sellK: 1.80,
    desc: '妖蛛结网时最粗的那一根丝，韧得能吊起一人。织可为索，入药取其收摄。' },
  { id: 'matb_scorpion', beast: 'scorpion', tier: 4, n: '蝎尾针', img: 'ui/icons/beast_scorpion.png', rate: 0.06, sellK: 1.80,
    desc: '妖蝎尾末那节毒针，离体犹自蜷。以毒攻毒，是破幻祛风的一味猛药。' },
  { id: 'matb_rakshasa', beast: 'rakshasa', tier: 4, n: '罗刹角', img: 'ui/icons/beast_rakshasa.png', rate: 0.06, sellK: 1.80,
    desc: '罗刹额间独角，皮糙如老树。此兽不识药性，其角却被修士奉为定惊之品。' },
  { id: 'matb_ghoul', beast: 'ghoul', tier: 4, n: '魈骨', img: 'ui/icons/beast_ghoul.png', rate: 0.06, sellK: 1.80,
    desc: '尸魈指上的一节黑骨，阴气所钟。入药必先以火炼，否则反噬其身。' },
  { id: 'matb_python', beast: 'python', tier: 4, n: '蟒胆', img: 'ui/icons/beast_python.png', rate: 0.06, sellK: 1.80,
    desc: '蟒妖一吞一化养出的胆，大如鸡子。俗传胆有「斗」量，服之可壮气力。' },
  { id: 'matb_bonejiao', beast: 'bonejiao', tier: 4, n: '骨蛟逆鳞', img: 'ui/icons/beast_bonejiao.png', rate: 0.06, sellK: 1.80,
    desc: '骨蛟身上一片逆生之鳞，肉连着骨、骨连着魂。取鳞者必为其所噬，故价高。' },
  { id: 'matb_nethpython', beast: 'nethpython', tier: 4, n: '冥蟒涎', img: 'ui/icons/beast_nethpython.png', rate: 0.06, sellK: 1.80,
    desc: '幽冥蟒咽下的涎，入器即凝成黑筋。此物不见光，须以玉瓶盛，不可与阳药同炉。' },
  { id: 'matb_fox', beast: 'fox', tier: 4, n: '狐绒', img: 'ui/icons/beast_fox.png', rate: 0.09, sellK: 1.80,
    desc: '狐尾尖端一撮白绒，幻术自此处生。与稀有料「九尾心」是两物：心主其道行，绒主其幻。' },
  { id: 'matb_goldencrow', beast: 'goldenCrow', tier: 5, n: '金乌翎', img: 'ui/icons/beast_goldenCrow.png', rate: 0.04, sellK: 4.80,
    desc: '金乌振翅坠下的一根赤翎，翎影之中另有一日。炼入火器可增其烈，寒体者入药须辨。' },
  { id: 'matb_baize', beast: 'baize', tier: 5, n: '白泽毛', img: 'ui/icons/beast_baize.png', rate: 0.04, sellK: 4.80,
    desc: '白泽身上一寸之毛，毛端自然成文，识兽者争之——据说认全一册谱，靠的就是它。' },
  { id: 'matb_xiezhi', beast: 'xiezhi', tier: 5, n: '獬豸角', img: 'ui/icons/beast_xiezhi.png', rate: 0.04, sellK: 4.80,
    desc: '獬豸额上一角，能触不直者。修士佩之不为增力，只为心口那点不敢妄语的忌。' },
  { id: 'matb_taotie', beast: 'taotie', tier: 5, n: '饕餮齿', img: 'ui/icons/beast_taotie.png', rate: 0.06, sellK: 4.80,
    desc: '凶兽王口中一枚齿，齿纹如古鼎之饕。它掉落的稀有料仍是「九尾心」，此齿另是一物。' },
  { id: 'matb_zhulong', beast: 'zhulong', tier: 5, n: '烛龙睛', img: 'ui/icons/beast_snake.png', rate: 0.04, sellK: 4.80,
    desc: '烛龙一睁为昼、一闭为夜，其睛离体仍明。入药可安神魂之游，切勿多服。' },
  { id: 'matb_kunpeng', beast: 'kunpeng', tier: 5, n: '鲲鹏之羽', img: 'ui/icons/beast_crane.png', rate: 0.04, sellK: 4.80,
    desc: '鲲鹏徙南冥时振落的一羽，落地便堆成丘。此羽不受轻，反压舟——非风不能举。' },
  { id: 'matb_yinglong', beast: 'yinglong', tier: 5, n: '应龙鳞', img: 'ui/icons/beast_dragon.png', rate: 0.06, sellK: 4.80,
    desc: '应龙行雨时褪下的一鳞，鳞背犹带水痕。祖龙之裔，最善引水中之气。' },
  { id: 'matb_moqilin', beast: 'moqilin', tier: 5, n: '墨玉麟甲', img: 'ui/icons/beast_qilin.png', rate: 0.04, sellK: 4.80,
    desc: '墨玉麒麟身上一片甲，色如墨而温润胜玉。仁兽之甲不伤兵，只堪镇器、安神。' },
  { id: 'matb_hundun', beast: 'hundun', tier: 5, n: '混沌胚壳', img: 'ui/icons/beast_fox.png', rate: 0.06, sellK: 4.80,
    desc: '混沌无面目，七窍未开，其壳如卵膜。此物不受纹饰，炼之每坏三炉。' },
];
export const RV4_MAT_BY_ID: Record<string, Rv4MaterialDefinition> = {};
export const RV4_MAT_BY_BEAST: Record<string, Rv4MaterialDefinition> = {};
RV4_MATS.forEach(m => {
  RV4_MAT_BY_ID[m.id] = m;
  RV4_MAT_BY_BEAST[m.beast] = m;
  const beast = BEAST_BY_ID[m.beast];
  ITEMS[m.id] = {
    n: m.n, img: m.img, cls: m.tier >= 4 ? 'gold' : (m.tier === 3 ? 'good' : ''),
    usage: '妖兽专属材料：可堆叠、可寄售卖出；坊市买入货架不收录',
    source: '猎杀【' + (beast ? beast.name : m.beast) + '】所得，与同段通用料并行掉落',
    description: m.desc,
  };
  SELL_K[m.id] = m.sellK;
});

export const RV4_BESTIARY_TIERS = [
  { id: 't1', name: '妖兽卷', K: 3 }, { id: 't2', name: '灵兽卷', K: 5 },
  { id: 't3', name: '仙兽卷', K: 8 }, { id: 't4', name: '魔兽卷', K: 12 },
  { id: 't5', name: '神兽卷', K: 20 },
];

DAN_LIST.concat(RV4_DAN_LIST).forEach(d => {
  if (d.legacy) return;
  ITEMS[d.id] = {
    n: d.name, img: d.img, cls: d.cls,
    usage: DAN_FAM[d.fam].name + '族第 ' + d.seg + ' 阶丹：' + danEffectText(d),
    source: '炼丹房炼就 · ' + DAN_FAM[d.fam].name + '族第 ' + d.seg + ' 阶（需丹房 ' + d.reqLv + ' 级 / 丹师 ' + d.reqM + ' 阶）',
    description: d.desc,
  };
  if (DAN_SELL_TIER[d.tier]) SELL_K[d.id] = DAN_SELL_TIER[d.tier];
});

/* 最终 RECIPES 顺序与旧版一致：旧丹方/旧法器 → 新丹 → 新法器/兽魂/RV4 装备。 */
export const RECIPES: Record<string, RecipeDefinition> = {
  ...ALCHEMY_BASE_RECIPES,
  ...LEGACY_ART_RECIPES,
  ...GENERATED_DAN_RECIPES,
  ...NEW_FORGE_RECIPES,
};
Object.keys(RECIPES).forEach(k => {
  const rec = RECIPES[k];
  if (rec.bld !== 'alchemy' || rec.fam) return;
  const d = DAN_BY_ID[rec.out];
  if (d) { rec.fam = d.fam; rec.seg = d.seg; }
});
DAN_VARIANT_LIST.forEach(v => {
  const d = DAN_BY_ID[v.out];
  if (d) { v.fam = d.fam; v.seg = d.seg; }
});

export function recipeById(recipeId: string): RecipeDefinition | DanVariantDefinition | null {
  return RECIPES[recipeId] || DAN_VARIANT_BY_ID[recipeId] || null;
}

export const ITEM_DATA = ITEMS;
