import {
  BAL, EGG_RATE, PET_FEED_STONE, PET_LEVEL_STEP, PET_RATE, PET_TOTAL_CAP, POW_K,
} from './ProgressionData';

export { BAL, EGG_RATE, PET_FEED_STONE, PET_LEVEL_STEP, PET_RATE, PET_TOTAL_CAP };

export interface BeastDefinition {
  id: string;
  name: string;
  img: string;
  tier: number;
  power: number;
  rank: number;
  drop: string;
  boss?: boolean;
  bossDrop?: string;
  hue?: number;
}

/** 旧 Web 版 BEASTS 原表；power 在模块初始化时统一 ×POW_K（100）。 */
export const BEASTS: BeastDefinition[] = [
  { id: 'rat', name: '妖鼠', img: 'ui/icons/beast_rat.png', tier: 1, power: 10, rank: 0, drop: 'mat_core' },
  { id: 'crow', name: '妖鸦', img: 'ui/icons/beast_crow.png', tier: 1, power: 15, rank: 0, drop: 'mat_core' },
  { id: 'toad', name: '妖蟾', img: 'ui/icons/beast_toad.png', tier: 1, power: 20, rank: 1, drop: 'mat_core' },
  { id: 'boar', name: '妖豕', img: 'ui/icons/beast_boar.png', tier: 1, power: 30, rank: 1, drop: 'mat_core' },
  { id: 'ox', name: '妖牛', img: 'ui/icons/beast_ox.png', tier: 1, power: 40, rank: 2, drop: 'mat_core' },
  { id: 'croc', name: '妖鳄', img: 'ui/icons/beast_croc.png', tier: 1, power: 55, rank: 3, drop: 'mat_core' },
  { id: 'wolf', name: '妖狼', img: 'ui/icons/beast_wolf.png', tier: 1, power: 70, rank: 4, drop: 'mat_core' },
  { id: 'leopard', name: '妖豹', img: 'ui/icons/beast_leopard.png', tier: 1, power: 90, rank: 5, drop: 'mat_core' },
  { id: 'eagle', name: '妖鹰', img: 'ui/icons/beast_eagle.png', tier: 1, power: 115, rank: 6, drop: 'mat_core' },
  { id: 'bear', name: '妖熊', img: 'ui/icons/beast_bear.png', tier: 1, power: 140, rank: 7, drop: 'mat_core' },
  { id: 'lion', name: '妖狮', img: 'ui/icons/beast_lion.png', tier: 1, power: 170, rank: 8, drop: 'mat_core' },
  { id: 'tiger', name: '妖虎·兽王', img: 'ui/icons/beast_tiger.png', tier: 1, power: 200, rank: 8, drop: 'mat_core', boss: true, bossDrop: 'boss_core' },
  { id: 'horse', name: '妖马', img: 'ui/icons/beast_horse.png', tier: 2, power: 300, rank: 9, drop: 'mat_bone' },
  { id: 'hound', name: '灵犬', img: 'ui/icons/beast_hound.png', tier: 2, power: 380, rank: 9, drop: 'mat_bone' },
  { id: 'monkey', name: '灵猴', img: 'ui/icons/beast_monkey.png', tier: 2, power: 480, rank: 9, drop: 'mat_bone' },
  { id: 'rabbit', name: '玉兔', img: 'ui/icons/beast_rabbit.png', tier: 2, power: 600, rank: 10, drop: 'mat_bone' },
  { id: 'deer', name: '灵鹿', img: 'ui/icons/beast_deer.png', tier: 2, power: 750, rank: 10, drop: 'mat_bone' },
  { id: 'moth', name: '灵蝶', img: 'ui/icons/beast_moth.png', tier: 2, power: 950, rank: 11, drop: 'mat_bone' },
  { id: 'jiao', name: '蛟龙·妖王', img: 'ui/icons/beast_jiao.png', tier: 2, power: 1200, rank: 11, drop: 'mat_bone', boss: true, bossDrop: 'boss_pearl' },
  { id: 'crane', name: '灵鹤', img: 'ui/icons/beast_crane.png', tier: 3, power: 2000, rank: 12, drop: 'mat_feather' },
  { id: 'dragon', name: '妖龙', img: 'ui/icons/beast_dragon.png', tier: 3, power: 3000, rank: 12, drop: 'mat_feather' },
  { id: 'qilin', name: '麒麟', img: 'ui/icons/beast_qilin.png', tier: 3, power: 4500, rank: 13, drop: 'mat_feather' },
  { id: 'tortoise', name: '玄武', img: 'ui/icons/beast_tortoise.png', tier: 3, power: 6800, rank: 13, drop: 'mat_feather' },
  { id: 'phoenix', name: '朱雀·仙灵', img: 'ui/icons/beast_phoenix.png', tier: 3, power: 10000, rank: 14, drop: 'mat_feather', boss: true, bossDrop: 'boss_feather' },
  { id: 'bat', name: '妖蝠', img: 'ui/icons/beast_bat.png', tier: 4, power: 15000, rank: 15, drop: 'mat_eye' },
  { id: 'snake', name: '蛇妖', img: 'ui/icons/beast_snake.png', tier: 4, power: 22000, rank: 16, drop: 'mat_eye' },
  { id: 'spider', name: '妖蛛', img: 'ui/icons/beast_spider.png', tier: 4, power: 33000, rank: 17, drop: 'mat_eye' },
  { id: 'scorpion', name: '妖蝎', img: 'ui/icons/beast_scorpion.png', tier: 4, power: 50000, rank: 18, drop: 'mat_eye' },
  { id: 'rakshasa', name: '罗刹', img: 'ui/icons/beast_rakshasa.png', tier: 4, power: 58000, rank: 19, drop: 'mat_eye' },
  { id: 'ghoul', name: '尸魈', img: 'ui/icons/beast_ghoul.png', tier: 4, power: 66000, rank: 19, drop: 'mat_eye' },
  { id: 'python', name: '蟒妖', img: 'ui/icons/beast_python.png', tier: 4, power: 75000, rank: 20, drop: 'mat_eye' },
  { id: 'bonejiao', name: '骨蛟', img: 'ui/icons/beast_bonejiao.png', tier: 4, power: 95000, rank: 21, drop: 'mat_eye' },
  { id: 'nethpython', name: '幽冥蟒', img: 'ui/icons/beast_nethpython.png', tier: 4, power: 110000, rank: 21, drop: 'mat_eye' },
  { id: 'fox', name: '九尾妖狐', img: 'ui/icons/beast_fox.png', tier: 4, power: 120000, rank: 22, drop: 'mat_eye', boss: true, bossDrop: 'boss_heart' },
  { id: 'goldenCrow', name: '三足金乌', img: 'ui/icons/beast_goldenCrow.png', tier: 5, power: 130000, rank: 22, drop: 'mat_marrow' },
  { id: 'baize', name: '白泽', img: 'ui/icons/beast_baize.png', tier: 5, power: 145000, rank: 22, drop: 'mat_marrow' },
  { id: 'xiezhi', name: '獬豸', img: 'ui/icons/beast_xiezhi.png', tier: 5, power: 240000, rank: 23, drop: 'mat_marrow' },
  { id: 'taotie', name: '饕餮·凶兽王', img: 'ui/icons/beast_taotie.png', tier: 5, power: 320000, rank: 23, drop: 'mat_marrow', boss: true, bossDrop: 'boss_heart' },
  { id: 'zhulong', name: '烛龙', img: 'ui/icons/beast_snake.png', hue: 15, tier: 5, power: 420000, rank: 24, drop: 'mat_marrow' },
  { id: 'kunpeng', name: '鲲鹏', img: 'ui/icons/beast_crane.png', hue: 190, tier: 5, power: 480000, rank: 24, drop: 'mat_marrow' },
  { id: 'yinglong', name: '应龙·祖龙裔', img: 'ui/icons/beast_dragon.png', hue: 130, tier: 5, power: 560000, rank: 24, drop: 'mat_marrow', boss: true, bossDrop: 'boss_heart' },
  { id: 'moqilin', name: '墨玉麒麟', img: 'ui/icons/beast_qilin.png', hue: 160, tier: 5, power: 700000, rank: 25, drop: 'mat_marrow' },
  { id: 'hundun', name: '混沌·凶兽之祖', img: 'ui/icons/beast_fox.png', hue: 275, tier: 5, power: 900000, rank: 25, drop: 'mat_marrow', boss: true, bossDrop: 'boss_heart' },
];

BEASTS.forEach(b => { b.power *= POW_K; });

export const BEAST_BY_ID: Record<string, BeastDefinition> = {};
BEASTS.forEach(b => { BEAST_BY_ID[b.id] = b; });

export const BEAST_TIER_NAME = ['', '妖兽', '灵兽', '仙兽', '魔兽', '神兽'];
export const PET_APT_NAMES = ['凡品', '灵品', '仙品', '神品', '祖品'];
export const PET_APT_LINES = [
  ['根骨单薄', '灵性未开', '凶性潜藏'],
  ['根骨尚可', '灵性初显', '凶性温顺'],
  ['根骨清奇', '灵性通透', '凶性有度'],
  ['根骨如铁', '灵性近道', '凶性慑人'],
  ['根骨通玄', '灵性通神', '凶性如渊'],
];
