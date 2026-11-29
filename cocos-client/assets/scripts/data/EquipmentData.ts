import { ART_FX, BAL } from './ProgressionData';

export { ART_FX };

export type EquipSlot = 'weapon' | 'armor' | 'accessory';
export type ArtFamily = 'lq' | 'bg' | 'brk' | 'cai';
export type MaterialTuple = [string, number];

export interface MaterialRequirement { t: string; n: number }
export interface RecipeDefinition {
  recipeId: string;
  bld: 'alchemy' | 'forge';
  name: string;
  tier?: number;
  reqLv: number;
  reqM?: number;
  rate: number;
  out: string;
  outLv?: number;
  mult?: number;
  img: string;
  cls?: string;
  mats: MaterialRequirement[];
  note: string;
  fam?: string;
  famOf?: string;
  seg?: number;
  rv4?: boolean;
  rv4Equip?: boolean;
  soul?: boolean;
}

export interface EquipmentDefinition {
  id: string;
  name: string;
  img: string;
  cls: string;
  slot: EquipSlot;
  power: number;
  sell: number;
  usage: string;
  source: string;
  description: string;
  rv4Equip?: boolean;
}

export const EQUIP_SLOTS: EquipSlot[] = ['weapon', 'armor', 'accessory'];
export const SLOT_NAME: Record<EquipSlot, string> = { weapon: '武器', armor: '防具', accessory: '饰品' };
export const SLOT_GLYPH: Record<EquipSlot, string> = {
  weapon: 'eq_qingfeng', armor: 'eq_huxin', accessory: 'eq_yupei',
};

/** 旧六件装备，字段与 ITEMS 中的最终元数据一致。 */
export const LEGACY_EQUIP_ROWS: EquipmentDefinition[] = [
  { id: 'eq_qingfeng', name: '青锋剑', img: 'ui/icons/weapon1.png', cls: '', slot: 'weapon', power: 500, sell: 200,
    usage: '装备后总战力 +500（武器槽）',
    source: '匠道炼器所出，坊市亦有售',
    description: '寻常制式的青钢长剑，剑脊一道血槽，寒光凛凛。虽非神兵利器，却是散修行路防身的第一件家当。' },
  { id: 'eq_chixiao', name: '赤霄剑', img: 'ui/icons/weapon2.png', cls: 'good', slot: 'weapon', power: 1800, sell: 900,
    usage: '装备后总战力 +1800（武器槽）',
    source: '匠道高阶炼制，需赤铁精英',
    description: '剑身隐隐透出赤色纹路，出鞘时有低沉龙吟。据说此剑曾斩过一头筑基期妖鳄，锋芒至今未减。' },
  { id: 'eq_huxin', name: '照胆镜', img: 'ui/icons/mat_eye.png', cls: '', slot: 'armor', power: 400, sell: 180,
    usage: '装备后总战力 +400（防具槽）',
    source: '镇妖塔第 3 层首通掉落；历练亦有几率拾得',
    description: '一面巴掌大的铜镜，悬于胸前护住心口。镜面磨得发亮，据说能照出妖物原形，关键时刻可挡致命一击。' },
  { id: 'eq_xuangui', name: '玄龟甲', img: 'ui/icons/ore.png', cls: 'good', slot: 'armor', power: 1500, sell: 800,
    usage: '装备后总战力 +1500（防具槽）',
    source: '取千年玄龟背甲炼制',
    description: '漆黑厚重的龟甲胸镜，表面天然生着水波纹路。披在身上沉如山岳，寻常刀剑砍上去只留一道白痕。' },
  { id: 'eq_yupei', name: '养元玉佩', img: 'ui/icons/stone.png', cls: '', slot: 'accessory', power: 300, sell: 150,
    usage: '装备后总战力 +300（饰品槽）',
    source: '宗门长老所赐，坊市亦有售',
    description: '一枚温润的白玉佩，贴身佩戴久了会随体温微微发热。出入山野时可定心神，不至为瘴气所侵。' },
  { id: 'eq_lingzhu', name: '聚灵珠', img: 'ui/icons/mat_feather.png', cls: 'good', slot: 'accessory', power: 1200, sell: 700,
    usage: '装备后总战力 +1200（饰品槽）',
    source: '灵兽内丹辅以聚灵阵炼成',
    description: '鸽卵大小的一颗灵珠，内里似有云雾流转不息。携之打坐，周遭灵气自会缓缓向体内汇聚，事半功倍。' },
];

export const LEGACY_EQUIP_BY_ID: Record<string, EquipmentDefinition> = {};
LEGACY_EQUIP_ROWS.forEach(e => { LEGACY_EQUIP_BY_ID[e.id] = e; });

/* ================= 法器四族九阶 ================= */
export const ART_FAMS: ArtFamily[] = ['lq', 'bg', 'brk', 'cai'];
export const ART_FAM = {
  lq: { name: '灵器', img: 'ui/icons/weapon1.png', lead: '常佩不卸：修炼速度' },
  bg: { name: '战器', img: 'ui/icons/weapon2.png', lead: '常佩不卸：战力百分比' },
  brk: { name: '破器', img: 'ui/icons/weapon3.png', lead: '常佩不卸：突破成功率' },
  cai: { name: '财器', img: 'ui/icons/weapon4.png', lead: '常佩不卸：灵石产出' },
};
export const ART_CURVE = {
  tier: [1, 2, 3, 4, 4, 5, 5, 5, 5],
  reqLv: [1, 2, 3, 5, 6, 7, 8, 9, 10],
  reqM: [1, 1, 2, 3, 3, 4, 5, 6, 7],
  rate: [0.90, 0.75, 0.60, 0.35, 0.30, 0.27, 0.24, 0.21, 0.18],
};
export const ART_ORE = [10, 30, 80, 200, 320, 480, 700, 1000, 1500];
export const ART_STONE = [40, 120, 300, 700, 1500, 3200, 6000, 12000, 24000];
export const ART_MATS = {
  lq: { sig: 'mat_eye', n: [1, 2, 3, 5, 8, 12, 16, 22, 30], aux: null, an: [0, 0, 0, 0, 0, 0, 0, 0, 0], boss: 'boss_heart' },
  bg: { sig: 'mat_bone', n: [3, 6, 12, 24, 36, 52, 72, 96, 130], aux: 'mat_eye', an: [1, 1, 2, 3, 4, 6, 8, 10, 14], boss: 'boss_core' },
  brk: { sig: 'mat_core', n: [2, 4, 8, 16, 26, 40, 58, 80, 110], aux: 'mat_eye', an: [1, 1, 2, 3, 4, 5, 7, 9, 12], boss: 'boss_pearl' },
  cai: { sig: 'mat_feather', n: [1, 2, 3, 5, 8, 12, 16, 22, 30], aux: 'mat_core', an: [1, 1, 2, 3, 4, 6, 8, 10, 14], boss: 'boss_feather' },
};
export const ART_BOSS_N = [0, 0, 0, 0, 0, 0, 1, 1, 2];
export const ART_ROWS = {
  lq: [
    ['', ''], ['', ''], ['', ''], ['', ''],
    ['玄光剑', '剑身不映人影，只映灵气流转。'],
    ['承露剑', '晨露凝于剑脊，一夜不落。'],
    ['太虚剑', '出鞘无声，收鞘无痕。'],
    ['紫宸剑', '紫气东来，剑上一线帝星。'],
    ['九霄灵枢剑', '九霄之灵皆在此枢，佩之则天地替你行功。'],
  ],
  bg: [
    ['铁锋刃', '粗铁开锋，胜在顺手。'],
    ['青钢戟', '戟沉三分，出手也重三分。'],
    ['玄铁重剑', '重剑无锋，大巧不工。'],
    ['龙筋弓', '以蛟龙之筋为弦，一箭穿石。'],
    ['破军刀', '刀名破军，见血则鸣。'],
    ['斩星剑', '剑落如星坠，夜空要少一颗。'],
    ['天罡斧', '三十六天罡，尽数压在斧背。'],
    ['诛邪枪', '枪出如龙，专挑邪祟的七寸。'],
    ['九霄斩仙剑', '斩的不是人，是这一境的天花板。'],
  ],
  brk: [
    ['引雷锥', '一道细雷，专破气机滞涩。'],
    ['定神珠', '掌中一丸，心不散则境不散。'],
    ['破障铃', '铃响三声，关隘自开。'],
    ['问心镜', '先照见自己，再照见那道门。'],
    ['玄门针', '针尖一点，天门也得分缝。'],
    ['断障梭', '来去如梭，把劫云织成布。'],
    ['渡厄幡', '幡影一展，替你挡一瞬天威。'],
    ['问天圭', '持圭问天，天意稍缓。'],
    ['九霄破境玦', '玦口对着劫云——这一境，本就该过。'],
  ],
  cai: [
    ['招财铃', '铃一响，路上就多两枚灵石。'],
    ['聚宝盘', '盘心微凹，自己往下沉的都是钱。'],
    ['金蟾铃', '金蟾不鸣，鸣则财至。'],
    ['落宝金钱', '钱落有声，落谁手里看缘分。'],
    ['泉涌珠', '一线石泉，从珠里渗出来。'],
    ['金玉斗', '斗小量大，量的是这一方的财气。'],
    ['四方来财印', '印一盖，四方的财路就算你一份。'],
    ['天禄鼎', '鼎中常有物自生，取之不尽。'],
    ['九霄聚宝盆', '九霄的零碎，落地都归这只盆。'],
  ],
};

export const LEGACY_ART_RECIPES: Record<string, RecipeDefinition> = {
  wp1: { recipeId: 'wp1', bld: 'forge', name: '下品法宝', tier: 1, reqLv: 1, rate: 0.90,
    out: 'weapon', outLv: 1, mult: 1.05, img: 'ui/icons/weapon1.png',
    mats: [{ t: 'ore', n: 10 }, { t: 'stone', n: 40 }],
    note: '初出炼器之手的寻常法宝，装备后永久提升修炼速度' },
  wp2: { recipeId: 'wp2', bld: 'forge', name: '中品法宝', tier: 2, reqLv: 2, rate: 0.75,
    out: 'weapon', outLv: 2, mult: 1.10, img: 'ui/icons/weapon2.png',
    mats: [{ t: 'ore', n: 30 }, { t: 'stone', n: 120 }],
    note: '宝光内蕴，已能引天地灵气缓缓入体' },
  wp3: { recipeId: 'wp3', bld: 'forge', name: '上品法宝', tier: 3, reqLv: 3, reqM: 2, rate: 0.60,
    out: 'weapon', outLv: 3, mult: 1.20, img: 'ui/icons/weapon3.png',
    mats: [{ t: 'ore', n: 80 }, { t: 'stone', n: 300 }],
    note: '出炉时常有雷火淬炼之象，需器师二阶，器身隐有符文流转' },
  wp4: { recipeId: 'wp4', bld: 'forge', name: '极品法宝', tier: 4, reqLv: 5, reqM: 3, rate: 0.35,
    out: 'weapon', outLv: 4, mult: 1.35, img: 'ui/icons/weapon4.png',
    mats: [{ t: 'ore', n: 200 }, { t: 'boss_core', n: 1 }, { t: 'stone', n: 700 }],
    note: '炼成之日天地共鸣，需炼器坊 5 级 + 器师三阶 + 兽王精魄，元婴期老怪方能驾驭' },
};

export interface ArtDefinition {
  id: string; fam: ArtFamily; seg: number; tier: number; name: string; desc?: string;
  img: string; cls: string; mats: MaterialRequirement[]; rate: number; reqLv: number; reqM: number;
  legacy: boolean;
}

const artCls = (tier: number): string => tier <= 1 ? '' : tier === 2 ? 'good' : 'gold';
export function artMatsOf(fam: ArtFamily, seg: number): MaterialRequirement[] {
  const cfg = ART_MATS[fam];
  const list: MaterialRequirement[] = [
    { t: 'ore', n: ART_ORE[seg - 1] },
    { t: cfg.sig, n: cfg.n[seg - 1] },
    { t: 'stone', n: ART_STONE[seg - 1] },
  ];
  if (cfg.aux && seg >= 5) list.push({ t: cfg.aux, n: cfg.an[seg - 1] });
  if (ART_BOSS_N[seg - 1]) list.push({ t: cfg.boss, n: ART_BOSS_N[seg - 1] });
  return list;
}

export const ART_BY_ID: Record<string, ArtDefinition> = {};
export const ART_IDS: Record<ArtFamily, string[]> = { lq: [], bg: [], brk: [], cai: [] };
export const ART_LIST: ArtDefinition[] = [];
export const NEW_ART_RECIPES: Record<string, RecipeDefinition> = {};

ART_FAMS.forEach(fam => {
  for (let seg = 1; seg <= 9; seg++) {
    const tier = ART_CURVE.tier[seg - 1];
    const legacyId = fam === 'lq' && seg <= 4 ? 'wp' + seg : null;
    let d: ArtDefinition;
    if (legacyId) {
      const rec = LEGACY_ART_RECIPES[legacyId];
      d = { id: legacyId, fam, seg, tier, name: rec.name, img: rec.img, cls: rec.cls || artCls(tier),
        mats: rec.mats, rate: rec.rate, reqLv: rec.reqLv, reqM: rec.reqM || 1, legacy: true };
      rec.fam = fam;
      rec.famOf = fam;
      rec.seg = seg;
      if (!rec.outLv) rec.outLv = seg;
    } else {
      const row = ART_ROWS[fam][seg - 1];
      const id = fam + seg;
      d = { id, fam, seg, tier, name: row[0], desc: row[1], cls: artCls(tier),
        img: fam === 'lq' ? 'ui/icons/weapon' + Math.min(4, seg) + '.png' : ART_FAM[fam].img,
        mats: artMatsOf(fam, seg), rate: ART_CURVE.rate[seg - 1],
        reqLv: ART_CURVE.reqLv[seg - 1], reqM: ART_CURVE.reqM[seg - 1], legacy: false };
      NEW_ART_RECIPES[id] = { recipeId: id, bld: 'forge', fam, famOf: fam, seg, tier, name: d.name,
        reqLv: d.reqLv, reqM: d.reqM, rate: d.rate, out: 'art', outLv: seg,
        img: d.img, cls: d.cls, mats: d.mats, note: d.desc || '' };
    }
    ART_IDS[fam].push(d.id);
    ART_BY_ID[d.id] = d;
    ART_LIST.push(d);
  }
});

export function artById(fam: ArtFamily, seg: number): ArtDefinition | null {
  return seg > 0 ? ART_BY_ID[(ART_IDS[fam] || [])[seg - 1]] || null : null;
}

export function artEffectText(fam: ArtFamily, seg: number): string {
  if (!seg) return '未佩';
  if (fam === 'lq') return '修炼速度 ×' + (BAL.weaponMult[seg] || 1).toFixed(2);
  if (fam === 'bg') return '战力 +' + Math.round(ART_FX.bg[seg] * 100) + '%';
  if (fam === 'brk') return '突破成功率 +' + Math.round(ART_FX.brk[seg] * 100) + '%';
  return '灵石产出 ×' + (1 + ART_FX.cai[seg]).toFixed(2);
}

/* ================= RV4 六件装备 ================= */
interface Rv4EquipRaw {
  id: string; name: string; slot: EquipSlot; power: number; sell: number;
  reqLv: number; reqM: number; rate: number; ore: number; stone: number;
  img: string; cls: string; mats: MaterialTuple[]; desc: string;
}
export interface Rv4EquipmentDefinition extends Omit<Rv4EquipRaw, 'mats'> {
  mats: MaterialRequirement[]; tier: number; recipeId: string;
}

const RV4_EQUIP_RAW: Rv4EquipRaw[] = [
  { id: 'eq_jiaoji', name: '蛟脊枪', slot: 'weapon', power: 9731, sell: 4866, reqLv: 5, reqM: 3, rate: 0.35, ore: 200, stone: 700,
    img: 'ui/icons/weapon2.png', cls: 'good', mats: [['matb_dragon', 3], ['matb_qilin', 3]], desc: '蛟脊为杆，麒麟竭为锋，沉稳处自见杀意。' },
  { id: 'eq_mangwen', name: '蟒纹甲', slot: 'armor', power: 73895, sell: 36948, reqLv: 5, reqM: 3, rate: 0.35, ore: 200, stone: 700,
    img: 'ui/icons/ore.png', cls: 'good', mats: [['matb_bat', 3], ['matb_snake', 3]], desc: '蝠齿扣合，蛇蜕织纹，贴身如一层无声水幕。' },
  { id: 'eq_zhusi', name: '蛛丝绦', slot: 'accessory', power: 73895, sell: 36948, reqLv: 5, reqM: 3, rate: 0.35, ore: 200, stone: 700,
    img: 'ui/icons/mat_feather.png', cls: 'good', mats: [['matb_spider', 3], ['matb_scorpion', 3]], desc: '蛛丝为经，蝎针为坠，束住周身浮动的灵气。' },
  { id: 'eq_yinglong', name: '应龙戟', slot: 'weapon', power: 841706, sell: 420853, reqLv: 8, reqM: 5, rate: 0.24, ore: 700, stone: 6000,
    img: 'ui/icons/weapon3.png', cls: 'gold', mats: [['matb_hundun', 10], ['matb_goldencrow', 10]], desc: '混沌胚壳藏于戟脊，金乌翎燃起一线赤金。' },
  { id: 'eq_molin', name: '墨麟铠', slot: 'armor', power: 841706, sell: 420853, reqLv: 8, reqM: 5, rate: 0.24, ore: 700, stone: 6000,
    img: 'ui/icons/weapon1.png', cls: 'gold', mats: [['matb_baize', 8], ['matb_xiezhi', 8]], desc: '白泽毛理气息，獬豸角断邪祟，墨纹层层如夜山。' },
  { id: 'eq_baize', name: '白泽佩', slot: 'accessory', power: 841706, sell: 420853, reqLv: 8, reqM: 5, rate: 0.24, ore: 700, stone: 6000,
    img: 'ui/icons/stone.png', cls: 'gold', mats: [['matb_taotie', 10], ['matb_zhulong', 10]], desc: '饕餮齿为骨，烛龙睛为魂，通灵而不外露。' },
];

const legacyFmt = (n: number): string => {
  n = Math.floor(n || 0);
  if (n < 10000) return String(n);
  if (n < 1e8) return (n / 1e4).toFixed(n < 1e6 ? 2 : 1) + '万';
  return (n / 1e8).toFixed(2) + '亿';
};

export const RV4_EQUIP_ROWS: Rv4EquipmentDefinition[] = RV4_EQUIP_RAW.map(e => ({
  ...e,
  mats: [{ t: 'ore', n: e.ore }, ...e.mats.map(m => ({ t: m[0], n: m[1] })), { t: 'stone', n: e.stone }],
  tier: e.reqLv >= 8 ? 4 : 3,
  recipeId: e.id,
}));
export const RV4_EQUIP_BY_ID: Record<string, Rv4EquipmentDefinition> = {};
export const RV4_EQUIP_RECIPES: Record<string, RecipeDefinition> = {};
RV4_EQUIP_ROWS.forEach(e => {
  RV4_EQUIP_BY_ID[e.id] = e;
  RV4_EQUIP_RECIPES[e.id] = { recipeId: e.id, bld: 'forge', name: e.name,
    reqLv: e.reqLv, reqM: e.reqM, rate: e.rate, out: e.id, img: e.img, cls: e.cls,
    mats: e.mats, note: e.desc, tier: e.tier, rv4: true, rv4Equip: true };
});

export const EQUIPMENT_ROWS: EquipmentDefinition[] = [
  ...LEGACY_EQUIP_ROWS,
  ...RV4_EQUIP_ROWS.map(e => ({
    id: e.id, name: e.name, img: e.img, cls: e.cls, slot: e.slot, power: e.power, sell: e.sell,
    usage: '装备后总战力 +' + legacyFmt(e.power) + '（' + SLOT_NAME[e.slot] + '槽）',
    source: '炼器坊专属配方所出；可寄售，不进转世遗物候选', description: e.desc, rv4Equip: true,
  })),
];

/* ================= RV4 十件兽魂 ================= */
interface Rv4SoulRaw {
  id: string; name: string; fam: ArtFamily; seg: number; reqLv: number; reqM: number; rate: number;
  ore: number; stone: number; boss: string | null; mats: MaterialTuple[]; desc: string;
}
export interface Rv4SoulDefinition extends Omit<Rv4SoulRaw, 'mats'> {
  mats: MaterialRequirement[]; tier: number; img: string; cls: string; recipeId: string;
}

const RV4_SOUL_RAW: Rv4SoulRaw[] = [
  { id: 'soul_wolf', name: '狼毫哨', fam: 'bg', seg: 1, reqLv: 1, reqM: 1, rate: 0.90, ore: 10, stone: 40, boss: null,
    mats: [['matb_rat', 1], ['matb_crow', 1], ['mat_bone', 3]], desc: '狼毫凝哨，兽魂镇于战器族，只取本族最高阶。' },
  { id: 'soul_toad', name: '蟾骨笛', fam: 'lq', seg: 1, reqLv: 1, reqM: 1, rate: 0.90, ore: 10, stone: 40, boss: null,
    mats: [['matb_toad', 1], ['matb_boar', 1], ['mat_eye', 1]], desc: '蟾骨作笛，兽魂镇于灵器族，修炼只取本族最高阶。' },
  { id: 'soul_horse', name: '骏影鞭', fam: 'brk', seg: 3, reqLv: 3, reqM: 2, rate: 0.60, ore: 80, stone: 300, boss: null,
    mats: [['matb_horse', 1], ['matb_hound', 1], ['mat_core', 8]], desc: '骏影入鞭，破境只取本族最高阶。' },
  { id: 'soul_qilin', name: '麟趾印', fam: 'cai', seg: 4, reqLv: 5, reqM: 3, rate: 0.35, ore: 200, stone: 700, boss: null,
    mats: [['matb_crane', 1], ['matb_dragon', 1], ['mat_feather', 5]], desc: '麟趾落印，灵石产出只取本族最高阶。' },
  { id: 'soul_scorpion', name: '蝎尾铃', fam: 'bg', seg: 5, reqLv: 6, reqM: 3, rate: 0.30, ore: 320, stone: 1500, boss: null,
    mats: [['matb_bat', 2], ['matb_snake', 2], ['mat_bone', 36]], desc: '尾铃镇魂，与旧战器共同比阶，不叠加。' },
  { id: 'soul_bat', name: '蝠影冕', fam: 'lq', seg: 5, reqLv: 6, reqM: 3, rate: 0.30, ore: 320, stone: 1500, boss: null,
    mats: [['matb_spider', 1], ['matb_scorpion', 1], ['mat_eye', 8]], desc: '蝠影藏冕，与旧灵器共同比阶，不叠加。' },
  { id: 'soul_crane', name: '鹤翎冠', fam: 'brk', seg: 6, reqLv: 7, reqM: 4, rate: 0.27, ore: 480, stone: 3200, boss: null,
    mats: [['matb_rakshasa', 2], ['matb_ghoul', 2], ['mat_core', 40]], desc: '鹤翎护顶，与旧破器共同比阶，不叠加。' },
  { id: 'soul_crow', name: '乌羽灯', fam: 'bg', seg: 7, reqLv: 8, reqM: 5, rate: 0.24, ore: 700, stone: 6000, boss: 'boss_core',
    mats: [['matb_goldencrow', 4], ['matb_baize', 4], ['mat_bone', 72], ['boss_core', 1]], desc: '乌羽照夜，七阶兽魂只替代同族较低效果。' },
  { id: 'soul_jiao', name: '蛟脊索', fam: 'cai', seg: 8, reqLv: 9, reqM: 6, rate: 0.21, ore: 1000, stone: 12000, boss: 'boss_feather',
    mats: [['matb_xiezhi', 1], ['matb_taotie', 1], ['mat_feather', 22], ['boss_feather', 1]], desc: '蛟脊为索，八阶财魂只替代同族较低效果。' },
  { id: 'soul_kunpeng', name: '鲲鹏翼', fam: 'lq', seg: 9, reqLv: 10, reqM: 7, rate: 0.18, ore: 1500, stone: 24000, boss: 'boss_heart',
    mats: [['matb_zhulong', 2], ['matb_kunpeng', 2], ['mat_eye', 30], ['boss_heart', 2]], desc: '鲲鹏展翼，九阶灵魂只替代同族较低效果。' },
];

export const RV4_SOUL_ROWS: Rv4SoulDefinition[] = RV4_SOUL_RAW.map(s => {
  const tier = s.seg <= 2 ? 1 : s.seg <= 4 ? 2 : s.seg <= 6 ? 3 : 4;
  return {
    ...s,
    tier,
    img: ART_FAM[s.fam].img,
    cls: artCls(tier),
    mats: [{ t: 'ore', n: s.ore }, ...s.mats.map(m => ({ t: m[0], n: m[1] })), { t: 'stone', n: s.stone }],
    recipeId: s.id,
  };
});
export const RV4_SOUL_BY_ID: Record<string, Rv4SoulDefinition> = {};
export const RV4_SOUL_RECIPES: Record<string, RecipeDefinition> = {};
RV4_SOUL_ROWS.forEach(s => {
  RV4_SOUL_BY_ID[s.id] = s;
  RV4_SOUL_RECIPES[s.id] = { recipeId: s.id, bld: 'forge', fam: s.fam, famOf: s.fam,
    seg: s.seg, tier: s.tier, name: s.name, reqLv: s.reqLv, reqM: s.reqM, rate: s.rate,
    out: s.id, outLv: s.seg, img: s.img, cls: s.cls, mats: s.mats, note: s.desc, rv4: true, soul: true };
});

export const NEW_FORGE_RECIPES: Record<string, RecipeDefinition> = {
  ...NEW_ART_RECIPES,
  ...RV4_SOUL_RECIPES,
  ...RV4_EQUIP_RECIPES,
};

export const FORGE_RECIPES: Record<string, RecipeDefinition> = {
  ...LEGACY_ART_RECIPES,
  ...NEW_FORGE_RECIPES,
};
