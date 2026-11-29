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
} as const;
