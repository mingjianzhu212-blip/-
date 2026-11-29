/**
 * 《九霄问道》淡墨宣纸工笔风设计令牌（Cocos Creator 3.8 / 750x1334 竖屏）
 * 严格对齐 reference/jiuxiao-full-game-preview.html 已定稿画风，严禁使用黑底霓虹或廉价3D页游风格。
 */
export const DESIGN_RESOLUTION = {
  width: 750,
  height: 1334,
  fitWidth: true,
  fitHeight: false,
} as const;

export const PALETTE = {
  xuanBg: '#F4EFE2',        // 宣纸主底色
  xuanCard: '#FBF8F0',      // 卡片宣纸底（94%不透明度）
  xuanCardAlpha: 240,
  inkPrimary: '#1C2127',    // 浓墨主字
  inkSecondary: '#464E56',  // 淡墨正文
  inkMuted: '#757D84',      // 灰墨次要说明
  jade: '#287577',          // 青玉强调（修为/灵气/正向）
  gold: '#9A6E28',          // 古金强调（法宝/灵石/品质）
  goldBright: '#CFA048',    // 亮金点缀（高阶边框/星辉）
  cinnabar: '#A62D26',      // 朱砂印章（主按钮/突破/警示）
  hairline: '#3A3022',      // 细线边框（16%不透明度）
  hairlineAlpha: 41,
} as const;

export const FONT_HINTS = {
  calligraphy: 'Ma Shan Zheng / 楷体（大标题、境界印章、卷首）',
  serifBody: 'Noto Serif SC / 宋体（正文、对白、数值面板）',
} as const;
