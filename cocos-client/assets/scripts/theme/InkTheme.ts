/**
 * 《九霄问道》淡墨宣纸工笔画风设计令牌
 * 统一用于 Cocos Creator 3.8 Label / Sprite / Graphics 配色，杜绝暗黑黑碑与荧光网游色。
 */
export const INK_HEX = {
  xuan: '#F4EFE2',        // 宣纸底色
  xuanCard: '#FBF8F0',    // 浮层宣纸卡片
  ink: '#1C2127',         // 主墨色正文
  ink2: '#464E56',        // 次墨色说明
  inkMute: '#757D84',     // 淡墨辅助字
  jade: '#287577',        // 天青石绿（主交互/灵气）
  gold: '#9A6E28',        // 泥金（境界/地品）
  goldBright: '#CFA048',  // 亮金描边
  cinnabar: '#A62D26',    // 朱砂印章（天品/破境/警示）
  purple: '#5B4298',      // 玄紫（阵修/玄品）
  hairline: '#3A3022',    // 细线描边（配合 16% 透明度）
} as const;

export const QUALITY_HEX: Record<'q-red' | 'q-gold' | 'q-purple' | 'q-blue' | 'q-gray' | '', string> = {
  'q-red': '#A62D26',
  'q-gold': '#9A6E28',
  'q-purple': '#5B4298',
  'q-blue': '#287577',
  'q-gray': '#757D84',
  '': '#464E56',
};

export const DESIGN_RESOLUTION = {
  width: 750,
  height: 1334,
} as const;
