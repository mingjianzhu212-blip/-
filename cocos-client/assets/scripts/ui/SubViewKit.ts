import { Button, Color, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { ITEMS } from '../data/ItemData';
import { BEAST_BY_ID } from '../data/PetData';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { applySprite } from './AssetLoader';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';

/** 将旧 Web 路径（如 ui/icons/dan1.png、ui/icons/beast_wolf.png）映射到 Cocos resources 真实图集路径。 */
export function resolveItemSpritePath(itemIdOrImg: string): string {
  const key = itemIdOrImg || '';
  if (key.startsWith('art/')) return key;
  const item = ITEMS[key];
  const img = item?.img ?? key;

  // 1. 妖兽立绘与妖兽专属材料直接复用 38 张真实水墨妖兽 PNG
  const beastMatch = img.match(/beast_([a-zA-Z0-9_]+)\.png$/i);
  if (beastMatch) return `art/beasts/beast_${beastMatch[1]}/spriteFrame`;
  if (BEAST_BY_ID[key]) {
    const bImg = BEAST_BY_ID[key].img.replace(/^.*\//, '').replace(/\.png$/i, '');
    return `art/beasts/${bImg}/spriteFrame`;
  }

  // 2. 常见资源与装备/丹药/材料图标映射至已裁切的青玉鎏金工笔图标
  if (key === 'stone' || img.includes('stone')) return ART_MANIFEST.ui.icStone;
  if (key === 'herb' || key === 'herb100' || key === 'herb10000' || img.includes('herb')) return ART_MANIFEST.ui.icHerb;
  if (key === 'ore' || img.includes('ore')) return ART_MANIFEST.ui.icOre;
  if (key.startsWith('dan') || key.startsWith('jl') || key.startsWith('ct') || key.startsWith('fc') || img.includes('dan')) {
    return ART_MANIFEST.ui.danfang;
  }
  if (key.startsWith('eq_') || key.startsWith('wp') || key.startsWith('lq') || key.startsWith('bg') || key.startsWith('brk') || key.startsWith('cai') || img.includes('weapon')) {
    return ART_MANIFEST.ui.qishi;
  }
  if (key.startsWith('soul_') || key.includes('egg')) return ART_MANIFEST.ui.lingshou;
  if (key === 'mat_core' || key === 'boss_core') return ART_MANIFEST.ui.icPower;
  if (key === 'mat_bone' || key === 'mat_feather' || key === 'boss_feather') return ART_MANIFEST.ui.bldArena;
  if (key === 'mat_eye' || key === 'boss_pearl' || key === 'boss_heart' || key === 'mat_marrow') return ART_MANIFEST.ui.bldSecret;
  return ART_MANIFEST.ui.bag;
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

export function drawPaperPanel(g: Graphics, w: number, h: number, radius = 16, fillAlpha = 250): void {
  g.clear();
  g.fillColor = new Color(26, 22, 16, 62);
  g.roundRect(-w / 2 + 4, -h / 2 - 4, w, h, radius);
  g.fill();
  g.fillColor = new Color(252, 248, 238, fillAlpha);
  g.roundRect(-w / 2, -h / 2, w, h, radius);
  g.fill();
  g.strokeColor = new Color(198, 164, 104, 225);
  g.lineWidth = 2;
  g.roundRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, Math.max(4, radius - 1));
  g.stroke();
}

export function drawCardBox(
  g: Graphics,
  w: number,
  h: number,
  opts: { radius?: number; fillHex?: string; fillAlpha?: number; borderHex?: string; borderAlpha?: number; lineWidth?: number } = {},
): void {
  const r = opts.radius ?? 14;
  const fill = new Color().fromHEX(opts.fillHex ?? '#FFFBF2');
  fill.a = opts.fillAlpha ?? 242;
  const stroke = new Color().fromHEX(opts.borderHex ?? '#D2BC96');
  stroke.a = opts.borderAlpha ?? 195;
  g.clear();
  g.fillColor = fill;
  g.roundRect(-w / 2, -h / 2, w, h, r);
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
  const r = Math.round(h * 0.45);
  const fill = new Color().fromHEX(enabled ? (opts.fillHex ?? '#2B6E6E') : '#E4DCCA');
  bg.fillColor = fill;
  bg.roundRect(-w / 2, -h / 2, w, h, r);
  bg.fill();
  if (opts.borderHex) {
    bg.strokeColor = new Color().fromHEX(enabled ? opts.borderHex : '#C8BCA6');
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

/** 创建全屏模态子页面底座（拦截底层点击 + 宣纸主框架 + 标题栏 + 返回按钮）。 */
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
  mg.fillColor = new Color(22, 20, 16, 136);
  mg.roundRect(-375, -750, 750, 1500, 0);
  mg.fill();
  mask.addComponent(Button);
  host.addChild(mask);

  const panel = new Node('SubPanel');
  panel.layer = host.layer;
  panel.addComponent(UITransform).setContentSize(710, 1080);
  panel.setPosition(0, -18, 0);
  drawPaperPanel(panel.addComponent(Graphics), 710, 1080, 20, 252);
  host.addChild(panel);

  // 顶部题额底带
  const headerBand = new Node('HeaderBand');
  headerBand.layer = panel.layer;
  headerBand.addComponent(UITransform).setContentSize(674, 92);
  headerBand.setPosition(0, 478, 0);
  drawCardBox(headerBand.addComponent(Graphics), 674, 92, {
    radius: 14,
    fillHex: '#F3EBD8',
    fillAlpha: 240,
    borderHex: '#C6A468',
    borderAlpha: 185,
  });
  panel.addChild(headerBand);

  const titleLabel = createLabelNode(panel, 'TitleLabel', title, {
    x: -40,
    y: 494,
    w: 440,
    h: 36,
    fontSize: 27,
    colorHex: THEME_COLORS.INK_PRIMARY,
  });
  const subLabel = createLabelNode(panel, 'SubLabel', subtitle, {
    x: -40,
    y: 454,
    w: 480,
    h: 28,
    fontSize: 16,
    colorHex: THEME_COLORS.INK_SECONDARY,
  });

  createPillButton(panel, 'BtnSubBack', '返回', {
    x: 266,
    y: 478,
    w: 112,
    h: 44,
    fontSize: 19,
    fillHex: '#FAF4E6',
    borderHex: '#A62D26',
    textHex: THEME_COLORS.CINNABAR,
    onClick: () => {
      GuqinAudio.playScroll();
      onClose();
    },
  });

  const bodyRoot = new Node('SubBodyRoot');
  bodyRoot.layer = panel.layer;
  bodyRoot.addComponent(UITransform).setContentSize(678, 860);
  bodyRoot.setPosition(0, -14, 0);
  panel.addChild(bodyRoot);

  // 底部实时反馈条
  const noticeBar = new Node('NoticeBar');
  noticeBar.layer = panel.layer;
  noticeBar.addComponent(UITransform).setContentSize(674, 50);
  noticeBar.setPosition(0, -492, 0);
  drawCardBox(noticeBar.addComponent(Graphics), 674, 50, {
    radius: 12,
    fillHex: '#F5EFE0',
    fillAlpha: 230,
    borderHex: '#D5C29E',
    borderAlpha: 160,
  });
  panel.addChild(noticeBar);

  const noticeLabel = createLabelNode(noticeBar, 'NoticeLabel', '', {
    w: 646,
    h: 40,
    fontSize: 16,
    colorHex: THEME_COLORS.JADE,
  });

  return { panel, titleLabel, subLabel, noticeLabel, bodyRoot };
}

export function clearChildren(node: Node | null): void {
  if (!node) return;
  for (const c of [...node.children]) c.destroy();
}
