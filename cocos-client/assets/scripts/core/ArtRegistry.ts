/**
 * 资源路径注册表（对应 assets/resources/art/...，用于 resources.load(path + '/spriteFrame', SpriteFrame)）
 */
export const ART_SCENES = {
  creationClouds: 'art/scenes/bg_creation_clouds',
  caveCultivation: 'art/scenes/bg_cave_cultivation',
  qingxuTown: 'art/scenes/bg_qingxu_town',
  exploreSecretRealm: 'art/scenes/bg_explore_secret_realm',
  storyScroll: 'art/scenes/bg_story_scroll',
  roleHall: 'art/scenes/bg_role_hall',
  tribulationSky: 'art/scenes/bg_tribulation_sky',
  demonTower: 'art/scenes/bg_demon_tower',
  sectPeak: 'art/scenes/bg_sect_peak',
} as const;

export const ART_PORTRAITS = {
  male: 'art/portraits/char_male',
  female: 'art/portraits/char_female',
  taixu: 'art/portraits/npc_taixu',
  shenBei: 'art/portraits/npc_shen_bei',
  cuiJiu: 'art/portraits/npc_cui_jiu',
} as const;

export const ART_ICONS = {
  foeDemon: 'art/icons/foe_demon',
  foeBoss: 'art/icons/foe_boss',
  beastPhoenix: 'art/icons/beast_phoenix',
  beastFox: 'art/icons/beast_fox',
  beastEgg: 'art/icons/beast_egg',
  sword: 'art/icons/item_sword',
  mirror: 'art/icons/item_mirror',
  pill: 'art/icons/item_pill',
  herb: 'art/icons/item_herb',
  array: 'art/icons/item_array',
  scroll: 'art/icons/item_scroll',
  furnace: 'art/icons/item_furnace',
  bag: 'art/icons/item_bag',
  stone: 'art/icons/item_stone',
  tower: 'art/icons/item_tower',
} as const;
