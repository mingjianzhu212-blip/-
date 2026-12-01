/**
 * 《九霄问道》淡墨宣纸工笔风设计系统色板与排版规范
 * 供 Cocos Creator UI 节点 Color / Label 统一引用，禁止随意使用纯黑或高饱和霓虹色。
 */
import { PALETTE } from '../core/DesignTokens';

export const THEME_COLORS = {
  /** 宣纸主底色 */
  XUAN_BG: PALETTE.xuanBg,
  /** 卡片宣纸半透底色 */
  XUAN_CARD: `${PALETTE.xuanCard}${PALETTE.xuanCardAlpha.toString(16).toUpperCase()}`,
  /** 主墨色（正文、标题） */
  INK_PRIMARY: PALETTE.inkPrimary,
  /** 次墨色（副标题、说明） */
  INK_SECONDARY: PALETTE.inkSecondary,
  /** 淡墨色（辅助标签、次要数值） */
  INK_MUTE: PALETTE.inkMuted,
  /** 玉青色（默认灵气环、次按钮） */
  JADE: PALETTE.jade,
  /** 鎏金色（满溢高亮、灵石、金品气运） */
  GOLD: PALETTE.gold,
  GOLD_BRIGHT: PALETTE.goldBright,
  /** 朱砂红（破境大印、寿元预警、红品气运） */
  CINNABAR: PALETTE.cinnabar,
  /** 淡金线框 */
  HAIRLINE: `${PALETTE.hairline}${PALETTE.hairlineAlpha.toString(16).toUpperCase()}`,
} as const;

export const QUALITY_COLORS: Record<'q-red' | 'q-gold' | 'q-purple' | 'q-blue', string> = {
  'q-red': '#A62D26',
  'q-gold': '#9A6E28',
  'q-purple': '#6A4C93',
  'q-blue': '#287577',
};

export const DESIGN_RESOLUTION = {
  WIDTH: 750,
  HEIGHT: 1334,
  width: 750,
  height: 1334,
} as const;

/** Starter 套件淡墨宣纸工笔扩展色板（宣纸底 #F7F3EA、墨字 #22201D、朱砂印 #A62D26） */
export const STARTER_THEME_COLORS = {
  paperBg: '#F7F3EA',
  paperCard: '#FCF9F2',
  paperPanelAlpha: 'rgba(252, 249, 242, 0.92)',
  inkPrimary: '#22201D',
  inkSecondary: '#5B5349',
  inkMuted: '#8B8175',
  borderHairline: '#DDD2BE',
  borderGold: '#C6A468',
  cinnabarRed: '#A62D26',
  jadeCyan: '#236E7B',
  amberGold: '#8C5E1F',
  violetInk: '#5B4298',
  indigoBlue: '#2E5C8A',
} as const;

export const ART_MANIFEST = {
  bg: {
    creation: 'art/bg/bg_creation_cloud/spriteFrame',
    cave: 'art/bg/bg_cave/spriteFrame',
    town: 'art/bg/bg_town/spriteFrame',
    explore: 'art/bg/bg_explore/spriteFrame',
    story: 'art/bg/bg_story/spriteFrame',
    role: 'art/bg/bg_role/spriteFrame',
    tribulation: 'art/bg/bg_tribulation/spriteFrame',
    tower: 'art/bg/bg_tower/spriteFrame',
    sect: 'art/bg/bg_sect/spriteFrame',
  },
  portraits: {
    male: 'art/portraits/role_male/spriteFrame',
    female: 'art/portraits/role_female/spriteFrame',
    taixu: 'art/portraits/npc_taixu/spriteFrame',
    shenbei: 'art/portraits/npc_shenbei/spriteFrame',
    cuijiu: 'art/portraits/npc_cuijiu/spriteFrame',
  },
  icons: {
    demon: 'art/icons/icon_demon/spriteFrame',
    phoenix: 'art/icons/icon_phoenix/spriteFrame',
    sword: 'art/icons/icon_sword/spriteFrame',
    mirror: 'art/icons/icon_mirror/spriteFrame',
    pill: 'art/icons/icon_pill/spriteFrame',
    herb: 'art/icons/icon_herb/spriteFrame',
    egg: 'art/icons/icon_egg/spriteFrame',
    array: 'art/icons/icon_array/spriteFrame',
    scroll: 'art/icons/icon_scroll/spriteFrame',
    furnace: 'art/icons/icon_furnace/spriteFrame',
    bag: 'art/icons/icon_bag/spriteFrame',
    stone: 'art/icons/icon_stone/spriteFrame',
    tower: 'art/icons/icon_tower/spriteFrame',
    fox: 'art/icons/icon_fox/spriteFrame',
    boss: 'art/icons/icon_boss/spriteFrame',
  },
  ui: {
    jadeMedallion: 'art/ui/ui_jade_medallion/spriteFrame',
    navDock: 'art/ui/ui_nav_dock/spriteFrame',
    scrollBanner: 'art/ui/ui_scroll_banner/spriteFrame',
    tabDongfu: 'art/ui/icon_dongfu/spriteFrame',
    tabChengzhen: 'art/ui/icon_chengzhen/spriteFrame',
    tabLilian: 'art/ui/icon_lilian/spriteFrame',
    tabXiantu: 'art/ui/icon_xiantu/spriteFrame',
    tabRenwu: 'art/ui/icon_renwu/spriteFrame',
    danfang: 'art/ui/icon_danfang/spriteFrame',
    qishi: 'art/ui/icon_qishi/spriteFrame',
    lingtian: 'art/ui/icon_lingtian/spriteFrame',
    lingshou: 'art/ui/icon_lingshou/spriteFrame',
    bag: 'art/ui/icon_bag/spriteFrame',
    sit: 'art/ui/icon_sit/spriteFrame',
    icStone: 'art/ui/ic_stone/spriteFrame',
    icHerb: 'art/ui/ic_herb/spriteFrame',
    icOre: 'art/ui/ic_ore/spriteFrame',
    icPower: 'art/ui/ic_power/spriteFrame',
    avatarFemale: 'art/ui/avatar_female/spriteFrame',
    avatarMale: 'art/ui/avatar_male/spriteFrame',
    bldPagoda: 'art/ui/bld_pagoda/spriteFrame',
    bldXiu: 'art/ui/bld_xiu/spriteFrame',
    bldMarket: 'art/ui/bld_market/spriteFrame',
    bldZong: 'art/ui/bld_zong/spriteFrame',
    bldArena: 'art/ui/bld_arena/spriteFrame',
    bldVault: 'art/ui/bld_vault/spriteFrame',
    bldRank: 'art/ui/bld_rank/spriteFrame',
    bldSecret: 'art/ui/bld_secret/spriteFrame',
  },
} as const;
