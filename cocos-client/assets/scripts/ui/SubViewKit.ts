import { Button, Color, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { ART_BY_ID, FORGE_RECIPES } from '../data/EquipmentData';
import { DAN_BY_ID, ITEMS, RV4_DAN_BY_ID } from '../data/ItemData';
import { BEAST_BY_ID } from '../data/PetData';
import { THEME_COLORS } from '../data/ThemeTokens';
import { applySprite } from './AssetLoader';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import { XianxiaFontManager } from './XianxiaFontManager';

/** 39 张原汁原味手绘水墨透明 PNG（位于 resources/art/items/）。 */
export const ITEM_ART = {
  danlu: 'art/items/danlu/spriteFrame',
  dan1: 'art/items/dan1/spriteFrame',
  dan2: 'art/items/dan2/spriteFrame',
  dan3: 'art/items/dan3/spriteFrame',
  dan4: 'art/items/dan4/spriteFrame',
  dan5: 'art/items/dan5/spriteFrame',
  danJl: 'art/items/dan_jl/spriteFrame',
  danCt: 'art/items/dan_ct/spriteFrame',
  danFc: 'art/items/dan_fc/spriteFrame',
  weapon1: 'art/items/weapon1/spriteFrame',
  weapon2: 'art/items/weapon2/spriteFrame',
  weapon3: 'art/items/weapon3/spriteFrame',
  weapon4: 'art/items/weapon4/spriteFrame',
  herb: 'art/items/herb/spriteFrame',
  herb100: 'art/items/herb100/spriteFrame',
  herb10000: 'art/items/herb10000/spriteFrame',
  ore: 'art/items/ore/spriteFrame',
  stone: 'art/items/stone/spriteFrame',
  matCore: 'art/items/mat_core/spriteFrame',
  matBone: 'art/items/mat_bone/spriteFrame',
  matFeather: 'art/items/mat_feather/spriteFrame',
  matEye: 'art/items/mat_eye/spriteFrame',
  matMarrow: 'art/items/mat_marrow/spriteFrame',
  bossCore: 'art/items/boss_core/spriteFrame',
  bossPearl: 'art/items/boss_pearl/spriteFrame',
  bossFeather: 'art/items/boss_feather/spriteFrame',
  bossHeart: 'art/items/boss_heart/spriteFrame',
  gong1: 'art/items/gong1/spriteFrame',
  gong2: 'art/items/gong2/spriteFrame',
  gong3: 'art/items/gong3/spriteFrame',
  egg: 'art/items/ic_egg/spriteFrame',
  scroll: 'art/items/ic_scroll/spriteFrame',
  swords: 'art/items/ic_swords/spriteFrame',
  blade: 'art/items/ic_blade/spriteFrame',
  taiji: 'art/items/ic_taiji/spriteFrame',
  pagoda: 'art/items/ic_pagoda/spriteFrame',
  cave: 'art/items/ic_cave/spriteFrame',
  beast: 'art/items/ic_beast/spriteFrame',
  train: 'art/items/ic_train/spriteFrame',
} as const;

const KNOWN_ITEM_FILES = new Set<string>([
  'dan1', 'dan2', 'dan3', 'dan4', 'dan5', 'dan_jl', 'dan_ct', 'dan_fc', 'danlu',
  'weapon1', 'weapon2', 'weapon3', 'weapon4',
  'herb', 'herb100', 'herb10000', 'ore', 'stone',
  'mat_core', 'mat_bone', 'mat_feather', 'mat_eye', 'mat_marrow',
  'boss_core', 'boss_pearl', 'boss_feather', 'boss_heart',
  'gong1', 'gong2', 'gong3',
  'ic_egg', 'ic_scroll', 'ic_swords', 'ic_blade', 'ic_taiji', 'ic_pagoda', 'ic_cave', 'ic_beast', 'ic_train',
]);

/** 追踪当前是否有全屏子页面打开，供 FloatTipLayer 自动避让修为飘字。 */
const activeOverlayHosts = new Set<string>();
export function setSubOverlayOpen(key: string, open: boolean): void {
  if (open) activeOverlayHosts.add(key);
  else activeOverlayHosts.delete(key);
}
export function hasActiveSubOverlay(): boolean {
  return activeOverlayHosts.size > 0;
}

/**
 * 精准映射所有丹药、法宝、灵草、矿石、妖兽材料、功法竹简与妖兽立绘至真实手绘水墨 PNG！
 * 彻底杜绝「丹药显示炼丹炉」「法宝显示炼器坊」的错图问题。
 */
export function resolveItemSpritePath(itemIdOrImg: string): string {
  const key = itemIdOrImg || '';
  if (key.startsWith('art/')) return key;

  // 1. 直接匹配 39 张手绘水墨物品名
  if (KNOWN_ITEM_FILES.has(key)) return `art/items/${key}/spriteFrame`;

  // 2. 查 ITEMS / DAN_BY_ID / ART_BY_ID / FORGE_RECIPES 的原始 img 字段
  const img = ITEMS[key]?.img
    ?? DAN_BY_ID[key]?.img
    ?? RV4_DAN_BY_ID[key]?.img
    ?? ART_BY_ID[key]?.img
    ?? FORGE_RECIPES[key]?.img
    ?? key;

  const base = img.replace(/^.*\//, '').replace(/\.png$/i, '');
  if (base.startsWith('beast_')) return `art/beasts/${base}/spriteFrame`;
  if (KNOWN_ITEM_FILES.has(base)) return `art/items/${base}/spriteFrame`;

  // 3. 妖兽 ID 映射至 38 张水墨妖兽立绘
  if (BEAST_BY_ID[key]) {
    const bBase = BEAST_BY_ID[key].img.replace(/^.*\//, '').replace(/\.png$/i, '');
    return `art/beasts/${bBase}/spriteFrame`;
  }

  // 4. 按类型语义精准兜底（丹药给真丹药、武器给真飞剑、兽卵给真灵兽卵）
  if (key.startsWith('jl')) return ITEM_ART.danJl;
  if (key.startsWith('ct')) return ITEM_ART.danCt;
  if (key.startsWith('fc')) return ITEM_ART.danFc;
  if (key.startsWith('dan')) return ITEM_ART.dan2;
  if (key.startsWith('wp') || key.startsWith('lq') || key.startsWith('eq_')) return ITEM_ART.weapon1;
  if (key.startsWith('bg')) return ITEM_ART.weapon2;
  if (key.startsWith('brk')) return ITEM_ART.weapon3;
  if (key.startsWith('cai')) return ITEM_ART.weapon4;
  if (key.startsWith('soul_')) return ITEM_ART.bossCore;
  if (key.includes('egg')) return ITEM_ART.egg;
  return ITEM_ART.scroll;
}

/** 按品阶返回《一念逍遥》水墨品阶框配色（凡墨 / 灵青 / 玄紫 / 仙金 / 圣赤）。 */
export function getTierColors(tier: number): { border: string; tint: string; badge: string } {
  if (tier >= 8) return { border: '#A62D26', tint: '#FBF0EC', badge: '#A62D26' };
  if (tier >= 6) return { border: '#B8842E', tint: '#FCF6E6', badge: '#9E6E20' };
  if (tier >= 4) return { border: '#6A4C93', tint: '#F6F1FA', badge: '#6A4C93' };
  if (tier >= 2) return { border: '#2B6E6E', tint: '#EEF6F5', badge: '#2B6E6E' };
  return { border: '#B7A78B', tint: '#FAF6EC', badge: '#6F6556' };
}

export function setCustomSprite(node: Node, artPath: string, w: number, h: number): Sprite {
  const ui = node.getComponent(UITransform) ?? node.addComponent(UITransform);
  ui.setContentSize(w, h);
  const sp = node.getComponent(Sprite) ?? node.addComponent(Sprite);
  sp.type = Sprite.Type.SIMPLE;
  const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
  if (sizeModeEnum?.CUSTOM !== undefined) {
    (sp as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
  }
  sp.color = new Color(255, 255, 255, 255);
  void applySprite(sp, artPath);
  return sp;
}

export function drawPaperPanel(g: Graphics, w: number, h: number, radius = 18, fillAlpha = 252): void {
  g.clear();
  // 深墨柔和投影
  g.fillColor = new Color(16, 13, 10, 96);
  g.roundRect(-w / 2 + 6, -h / 2 - 7, w, h, radius);
  g.fill();
  // 温润古宣纸卷轴底
  g.fillColor = new Color(249, 244, 232, fillAlpha);
  g.roundRect(-w / 2, -h / 2, w, h, radius);
  g.fill();
  // 顶部与底部极淡茶墨渐变晕染，增加卷轴层次
  g.fillColor = new Color(235, 224, 200, 95);
  g.roundRect(-w / 2 + 6, h / 2 - 140, w - 12, 132, 12);
  g.fill();
  g.fillColor = new Color(235, 224, 200, 75);
  g.roundRect(-w / 2 + 6, -h / 2 + 8, w - 12, 86, 12);
  g.fill();
  // 外深墨线 + 内鎏金双框
  g.strokeColor = new Color(62, 48, 36, 215);
  g.lineWidth = 2.2;
  g.roundRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, Math.max(4, radius - 1));
  g.stroke();
  g.strokeColor = new Color(208, 174, 108, 205);
  g.lineWidth = 1.2;
  g.roundRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, Math.max(3, radius - 5));
  g.stroke();
  // 四角古风回纹金角饰
  const cx = w / 2 - 14;
  const cy = h / 2 - 14;
  g.strokeColor = new Color(196, 158, 92, 220);
  g.lineWidth = 2.0;
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    g.moveTo(sx * cx, sy * (cy - 14));
    g.lineTo(sx * cx, sy * cy);
    g.lineTo(sx * (cx - 14), sy * cy);
  }
  g.stroke();
}

export function drawCardBox(
  g: Graphics,
  w: number,
  h: number,
  opts: { radius?: number; fillHex?: string; fillAlpha?: number; borderHex?: string; borderAlpha?: number; lineWidth?: number } = {},
): void {
  const r = opts.radius ?? 14;
  const fill = new Color().fromHEX(opts.fillHex ?? '#FCF9F1');
  fill.a = opts.fillAlpha ?? 242;
  const stroke = new Color().fromHEX(opts.borderHex ?? '#D2C1A2');
  stroke.a = opts.borderAlpha ?? 195;
  g.clear();
  // 轻柔卡片底部阴影，告别纸片扁平感
  g.fillColor = new Color(36, 28, 20, 26);
  g.roundRect(-w / 2 + 2, -h / 2 - 3, w, h, r);
  g.fill();
  g.fillColor = fill;
  g.roundRect(-w / 2, -h / 2, w, h, r);
  g.fill();
  // 顶部极细高光
  g.fillColor = new Color(255, 255, 255, 60);
  g.roundRect(-w / 2 + 4, h / 2 - 7, w - 8, 5, 3);
  g.fill();
  g.strokeColor = stroke;
  g.lineWidth = opts.lineWidth ?? 1.4;
  g.roundRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, Math.max(3, r - 1));
  g.stroke();
}

export function createLabelNode(
  parent: Node,
  name: string,
  text: string,
  opts: {
    x?: number;
    y?: number;
    w?: number;
    h?: number;
    fontSize?: number;
    colorHex?: string;
    lineHeight?: number;
  } = {},
): Label {
  const node = new Node(name);
  node.layer = parent.layer;
  node.addComponent(UITransform).setContentSize(opts.w ?? 200, opts.h ?? 32);
  node.setPosition(opts.x ?? 0, opts.y ?? 0, 0);
  const lbl = node.addComponent(Label);
  lbl.string = text;
  lbl.fontSize = opts.fontSize ?? 18;
  (lbl as unknown as { lineHeight?: number }).lineHeight = opts.lineHeight ?? Math.round((opts.fontSize ?? 18) * 1.28);
  lbl.color = new Color().fromHEX(opts.colorHex ?? THEME_COLORS.INK_PRIMARY);
  XianxiaFontManager.applyToLabel(lbl);
  parent.addChild(node);
  return lbl;
}

export function createPillButton(
  parent: Node,
  name: string,
  text: string,
  opts: {
    x?: number;
    y?: number;
    w?: number;
    h?: number;
    fontSize?: number;
    fillHex?: string;
    borderHex?: string;
    textHex?: string;
    enabled?: boolean;
    onClick: () => void;
  },
): { node: Node; bg: Graphics; label: Label; button: Button } {
  const w = opts.w ?? 140;
  const h = opts.h ?? 42;
  const enabled = opts.enabled ?? true;
  const node = new Node(name);
  node.layer = parent.layer;
  node.addComponent(UITransform).setContentSize(w, h);
  node.setPosition(opts.x ?? 0, opts.y ?? 0, 0);
  const bg = node.addComponent(Graphics);
  const r = Math.round(h * 0.44);
  const fill = new Color().fromHEX(enabled ? (opts.fillHex ?? '#2B6E6E') : '#E5DEC9');
  // 漆器玉牌质感：柔和底影 + 主色 + 顶部微光 + 细金内框
  if (enabled) {
    bg.fillColor = new Color(20, 16, 12, 56);
    bg.roundRect(-w / 2 + 1, -h / 2 - 2.5, w, h, r);
    bg.fill();
  }
  bg.fillColor = fill;
  bg.roundRect(-w / 2, -h / 2, w, h, r);
  bg.fill();
  if (enabled) {
    bg.fillColor = new Color(255, 255, 255, 42);
    bg.roundRect(-w / 2 + 6, 2, w - 12, Math.max(6, h * 0.36), Math.max(4, r * 0.6));
    bg.fill();
  }
  if (opts.borderHex) {
    bg.strokeColor = new Color().fromHEX(enabled ? opts.borderHex : '#C7BBA4');
    bg.lineWidth = 1.5;
    bg.roundRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, Math.max(4, r - 1));
    bg.stroke();
  }
  const button = node.addComponent(Button);
  button.interactable = enabled;
  node.on(Button.EventType.CLICK, () => {
    if (!button.interactable) return;
    GuqinAudio.playWoodblock();
    opts.onClick();
  });
  InkMotion.bindPressScale(node);
  const label = createLabelNode(node, 'Label', text, {
    w: w - 12,
    h: h - 4,
    fontSize: opts.fontSize ?? 18,
    colorHex: enabled ? (opts.textHex ?? '#FAF6EC') : THEME_COLORS.INK_MUTE,
  });
  parent.addChild(node);
  return { node, bg, label, button };
}

/**
 * 创建《一念逍遥》高对比古风全屏子页面底座：
 * 深墨褐鎏金顶匾（纯白烫金大字 + 淡金副标 + 朱砂返回印）+ 素雅宣纸卷轴主体 + 底部淡墨结果条。
 */
export function buildSubPageShell(
  host: Node,
  title: string,
  subtitle: string,
  onClose: () => void,
): { panel: Node; titleLabel: Label; subLabel: Label; noticeLabel: Label; bodyRoot: Node } {
  const rootUi = host.getComponent(UITransform) ?? host.addComponent(UITransform);
  rootUi.setContentSize(750, 1334);

  const mask = new Node('SubMask');
  mask.layer = host.layer;
  mask.addComponent(UITransform).setContentSize(750, 1500);
  const mg = mask.addComponent(Graphics);
  mg.fillColor = new Color(18, 16, 13, 156);
  mg.roundRect(-375, -750, 750, 1500, 0);
  mg.fill();
  mask.addComponent(Button);
  host.addChild(mask);

  const panel = new Node('SubPanel');
  panel.layer = host.layer;
  panel.addComponent(UITransform).setContentSize(712, 1084);
  panel.setPosition(0, -18, 0);
  drawPaperPanel(panel.addComponent(Graphics), 712, 1084, 20, 254);
  host.addChild(panel);

  // 《一念逍遥》经典深墨褐鎏金顶匾，彻底拉开视觉层次
  const headerBand = new Node('HeaderBand');
  headerBand.layer = panel.layer;
  headerBand.addComponent(UITransform).setContentSize(684, 96);
  headerBand.setPosition(0, 480, 0);
  drawCardBox(headerBand.addComponent(Graphics), 684, 96, {
    radius: 14,
    fillHex: '#2E251E',
    fillAlpha: 248,
    borderHex: '#C9A462',
    borderAlpha: 230,
    lineWidth: 1.8,
  });
  panel.addChild(headerBand);

  const titleLabel = createLabelNode(panel, 'TitleLabel', title, {
    x: -44,
    y: 496,
    w: 470,
    h: 36,
    fontSize: 26,
    colorHex: '#FAF4E4',
  });
  const subLabel = createLabelNode(panel, 'SubLabel', subtitle, {
    x: -44,
    y: 456,
    w: 500,
    h: 26,
    fontSize: 15,
    colorHex: '#D8C59E',
  });

  createPillButton(panel, 'BtnSubBack', '返回', {
    x: 274,
    y: 480,
    w: 102,
    h: 44,
    fontSize: 18,
    fillHex: '#9E3129',
    borderHex: '#DFBC78',
    textHex: '#FAF6EC',
    onClick: () => {
      GuqinAudio.playScroll();
      onClose();
    },
  });

  const bodyRoot = new Node('SubBodyRoot');
  bodyRoot.layer = panel.layer;
  bodyRoot.addComponent(UITransform).setContentSize(684, 860);
  bodyRoot.setPosition(0, -14, 0);
  panel.addChild(bodyRoot);

  const noticeBar = new Node('NoticeBar');
  noticeBar.layer = panel.layer;
  noticeBar.addComponent(UITransform).setContentSize(684, 48);
  noticeBar.setPosition(0, -496, 0);
  drawCardBox(noticeBar.addComponent(Graphics), 684, 48, {
    radius: 12,
    fillHex: '#EFE7D4',
    fillAlpha: 238,
    borderHex: '#CCB790',
    borderAlpha: 180,
  });
  panel.addChild(noticeBar);

  const noticeLabel = createLabelNode(noticeBar, 'NoticeLabel', '', {
    w: 656,
    h: 36,
    fontSize: 16,
    colorHex: '#2B5B5B',
  });

  return { panel, titleLabel, subLabel, noticeLabel, bodyRoot };
}

export function clearChildren(node: Node | null): void {
  if (!node) return;
  for (const c of [...node.children]) c.destroy();
}
