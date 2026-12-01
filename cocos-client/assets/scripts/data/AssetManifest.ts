/**
 * Cocos Creator 3.8 resources.load(..., SpriteFrame) 资源路径清单
 * 约定：所有路径均以 `art/...` 相对 `assets/resources/`，加载 SpriteFrame 时需追加 `/spriteFrame`。
 */
export const ART_BG = {
  creation: 'art/bg/bg_creation',
  cave: 'art/bg/bg_cave',
  town: 'art/bg/bg_town',
  explore: 'art/bg/bg_explore',
  story: 'art/bg/bg_story',
  role: 'art/bg/bg_role',
  tribulation: 'art/bg/bg_tribulation',
  towerBattle: 'art/bg/bg_tower_battle',
  sectBanner: 'art/bg/bg_sect_banner',
} as const;

export const ART_PORTRAITS = {
  male: 'art/portraits/char_male',
  female: 'art/portraits/char_female',
  taixu: 'art/portraits/npc_taixu',
  shenbei: 'art/portraits/npc_shenbei',
  cuijiu: 'art/portraits/npc_cuijiu',
} as const;

export const ART_ICONS = {
  demon: 'art/icons/icon_demon',
  phoenix: 'art/icons/icon_phoenix',
  sword: 'art/icons/icon_sword',
  mirror: 'art/icons/icon_mirror',
  pill: 'art/icons/icon_pill',
  herb: 'art/icons/icon_herb',
  egg: 'art/icons/icon_egg',
  array: 'art/icons/icon_array',
  scroll: 'art/icons/icon_scroll',
  furnace: 'art/icons/icon_furnace',
  bag: 'art/icons/icon_bag',
  stone: 'art/icons/icon_stone',
  tower: 'art/icons/icon_tower',
  fox: 'art/icons/icon_fox',
  boss: 'art/icons/icon_boss',
} as const;

export const ART_UI = {
  navDock: 'art/ui/ui_nav_dock',
  scrollBanner: 'art/ui/ui_scroll_banner',
  jadeMedallion: 'art/ui/ui_jade_medallion',
  tabCave: 'art/ui/icon_dongfu',
  tabTown: 'art/ui/icon_chengzhen',
  tabExplore: 'art/ui/icon_lilian',
  tabStory: 'art/ui/icon_xiantu',
  subField: 'art/ui/icon_lingtian',
  subDan: 'art/ui/icon_danfang',
  subForge: 'art/ui/icon_qishi',
  subPet: 'art/ui/icon_lingshou',
} as const;

export function toSpriteFramePath(resourcePath: string): string {
  return resourcePath.endsWith('/spriteFrame') ? resourcePath : `${resourcePath}/spriteFrame`;
}
