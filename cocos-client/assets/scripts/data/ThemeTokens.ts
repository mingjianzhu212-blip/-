/**
 * 《九霄问道》淡墨宣纸风唯一权威视觉令牌（750×1334 竖屏）
 * 严禁反重力(Antigravity)私自修改配色、字号或排版坐标。
 */
export const THEME_COLORS = {
  xuanBg: '#F4EFE2',
  xuanCard: '#FBF8F0',
  xuanCardAlpha: 240,
  inkPrimary: '#1C2127',
  inkSecondary: '#464E56',
  inkMuted: '#757D84',
  jade: '#287577',
  gold: '#9A6E28',
  goldBright: '#CFA048',
  cinnabar: '#A62D26',
  hairline: '#3A3022',
  hairlineAlpha: 41,
  qualityRed: '#A62D26',
  qualityGold: '#B37B1E',
  qualityPurple: '#6A469B',
  qualityBlue: '#2A6B8F',
} as const;

export const TYPOGRAPHY = {
  titleCalliSize: 44,
  sectionTitleSize: 30,
  cardTitleSize: 26,
  bodySize: 24,
  captionSize: 20,
  badgeSize: 18,
} as const;

/**
 * 750×1334 设计分辨率精确锚点与区域尺寸（原点为中心 0,0）
 */
export const LAYOUT_750x1334 = {
  designWidth: 750,
  designHeight: 1334,
  safeTopInset: 88,
  topHudHeight: 112,
  bottomDockHeight: 126,
  guideBarHeight: 176,
  creation: {
    topHeaderY: 575,
    portraitPos: { x: 0, y: 175, width: 460, height: 620 },
    panelPos: { x: 0, y: -330, width: 702, height: 600 },
    ctaButtonSize: { width: 640, height: 84 },
  },
  cave: {
    meditatePos: { x: 0, y: 80, width: 460, height: 520 },
    breakSealPos: { x: 0, y: -230, width: 176, height: 176 },
    leftDockX: -292,
    rightDockX: 292,
    sideBtnSize: 104,
  },
  town: {
    gridWidth: 690,
    cardHeight: 156,
    cardGap: 18,
  },
} as const;
