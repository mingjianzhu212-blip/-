import { _decorator, Button, Color, Component, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { applySprite } from './AssetLoader';

const { ccclass } = _decorator;

/** 轻量灵动悬浮/呼吸微动效：让法印图标、建筑立绘与光晕自然起伏，摆脱静态僵硬感。 */
@ccclass('InkAliveFloat')
export class InkAliveFloat extends Component {
  private baseY = 0;
  private ampY = 3;
  private ampScale = 0;
  private speed = 2.0;
  private phase = 0;
  private elapsed = 0;
  private inited = false;

  public configure(opts: { baseY?: number; ampY?: number; ampScale?: number; speed?: number; phase?: number }): void {
    this.baseY = opts.baseY ?? this.node.getPosition().y;
    this.ampY = opts.ampY ?? 3;
    this.ampScale = opts.ampScale ?? 0;
    this.speed = opts.speed ?? 2.0;
    this.phase = opts.phase ?? 0;
    this.inited = true;
  }

  update(dt: number): void {
    if (!this.inited) return;
    this.elapsed += Math.min(dt, 0.05);
    const wave = Math.sin(this.elapsed * this.speed + this.phase);
    if (this.ampY !== 0) {
      const p = this.node.getPosition();
      this.node.setPosition(p.x, this.baseY + wave * this.ampY, p.z);
    }
    if (this.ampScale !== 0) {
      const s = 1 + wave * this.ampScale;
      this.node.setScale(s, s, 1);
    }
  }
}

export function attachAliveFloat(
  node: Node | null | undefined,
  opts: { baseY?: number; ampY?: number; ampScale?: number; speed?: number; phase?: number },
): void {
  if (!node || typeof Component !== 'function') return;
  const comp = node.getComponent(InkAliveFloat) ?? node.addComponent(InkAliveFloat);
  comp.configure(opts);
}

function findButtonLabel(btnNode: Node): Label | null {
  const named = btnNode.getChildByName(`${btnNode.name}Text`)?.getComponent(Label);
  if (named) return named;
  for (const child of btnNode.children) {
    const lbl = child.getComponent(Label);
    if (lbl) return lbl;
  }
  return btnNode.getComponent(Label);
}

function syncLabelNode(
  btnNode: Node,
  opts: { x: number; y: number; w: number; h: number; fontSize?: number; lineHeight?: number; colorHex: string },
): void {
  const lbl = findButtonLabel(btnNode);
  if (!lbl) return;
  if (opts.fontSize) lbl.fontSize = opts.fontSize;
  if (opts.lineHeight) setLabelLineHeight(lbl, opts.lineHeight);
  lbl.color = new Color().fromHEX(opts.colorHex);
  if (lbl.node !== btnNode) {
    lbl.node.setPosition(opts.x, opts.y, 0);
    const lui = lbl.node.getComponent(UITransform);
    lui?.setContentSize(opts.w, opts.h);
    (lbl.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(btnNode.children.length - 1);
  }
}

function setSpriteCustomSimple(sp: Sprite): void {
  const spAny = sp as unknown as { sizeMode?: number };
  const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
  if (sizeModeEnum?.CUSTOM !== undefined) spAny.sizeMode = sizeModeEnum.CUSTOM;
  sp.type = Sprite.Type.SIMPLE;
}

function setButtonScaleTransition(btn: Button | null, zoom = 0.95): void {
  if (!btn) return;
  const btnAny = btn as unknown as { transition?: number; zoomScale?: number };
  const transEnum = (Button as unknown as { Transition?: { SCALE?: number } }).Transition;
  if (transEnum?.SCALE !== undefined) {
    btnAny.transition = transEnum.SCALE;
    btnAny.zoomScale = zoom;
  }
}

function setLabelLineHeight(lbl: Label, lh: number): void {
  (lbl as unknown as { lineHeight?: number }).lineHeight = lh;
}

function hideRectBase(btnNode: Node): void {
  const sp = btnNode.getComponent(Sprite);
  if (sp) {
    // 不可将 color.a 设为 0（Cocos 3.8 会向下级联透明导致子节点全隐身），改为清空贴图并禁用 Sprite
    sp.color = new Color(255, 255, 255, 255);
    sp.spriteFrame = null;
    sp.enabled = false;
  }
  setButtonScaleTransition(btnNode.getComponent(Button), 0.95);
}

function ensureChildSprite(parent: Node, name: string, w: number, h: number, x: number, y: number, siblingIndex?: number): Sprite {
  let node = parent.getChildByName(name);
  if (!node) {
    node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
  }
  const ui = node.getComponent(UITransform) ?? node.addComponent(UITransform);
  ui.setContentSize(w, h);
  node.setPosition(x, y, 0);
  const sp = node.getComponent(Sprite) ?? node.addComponent(Sprite);
  setSpriteCustomSimple(sp);
  sp.color = new Color(255, 255, 255, 255);
  if (typeof siblingIndex === 'number') {
    const anyNode = node as unknown as { setSiblingIndex?: (i: number) => void };
    anyNode.setSiblingIndex?.(siblingIndex);
  }
  return sp;
}

function drawPlaque(parent: Node, name: string, w: number, h: number, x: number, y: number, fillHex: string, borderHex: string, radius = 12, siblingIndex?: number): void {
  if (typeof Graphics !== 'function') return;
  let node = parent.getChildByName(name);
  if (!node) {
    node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
  }
  const ui = node.getComponent(UITransform) ?? node.addComponent(UITransform);
  ui.setContentSize(w, h);
  node.setPosition(x, y, 0);
  const g = node.getComponent(Graphics) ?? node.addComponent(Graphics);
  g.clear();
  // 柔和纸影
  g.fillColor = new Color(46, 38, 28, 42);
  g.roundRect(-w / 2 + 1, -h / 2 - 2, w, h, radius);
  g.fill();
  // 主体宣纸/玉青/朱砂底
  g.fillColor = new Color().fromHEX(fillHex);
  g.roundRect(-w / 2, -h / 2, w, h, radius);
  g.fill();
  // 外鎏金边
  g.strokeColor = new Color().fromHEX(borderHex);
  g.lineWidth = 2;
  g.roundRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, Math.max(4, radius - 1));
  g.stroke();
  // 内细金线
  const inner = new Color().fromHEX(borderHex);
  g.strokeColor = new Color(inner.r, inner.g, inner.b, 95);
  g.lineWidth = 1;
  g.roundRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, Math.max(2, radius - 3));
  g.stroke();
  if (typeof siblingIndex === 'number') {
    const anyNode = node as unknown as { setSiblingIndex?: (i: number) => void };
    anyNode.setSiblingIndex?.(siblingIndex);
  }
}

/**
 * 清雅无框浮空水墨图标（去页游重金属圆环，仅留淡云托与小楷铭文，让山水与留白自由呼吸）。
 */
export function applyAiryInkIconStyle(
  btnNode: Node | null | undefined,
  iconPath: string,
  opts?: { iconSize?: number; labelText?: string },
): void {
  if (!btnNode || typeof UITransform !== 'function') return;
  const iconSize = opts?.iconSize ?? 68;
  hideRectBase(btnNode);
  const ui = btnNode.getComponent(UITransform) ?? btnNode.addComponent(UITransform);
  ui.setContentSize(iconSize + 36, iconSize + 38);

  // 清除旧版重金属底座与白框名牌（若曾切换过样式）
  for (const oldName of ['MedallionBase', 'MedallionPlaque', 'MedallionHalo']) {
    const old = btnNode.getChildByName(oldName);
    if (old) old.active = false;
  }

  // 极淡宣纸云晕（无硬边，衬出彩墨轮廓）
  if (typeof Graphics === 'function') {
    let mist = btnNode.getChildByName('AiryMist');
    if (!mist) {
      mist = new Node('AiryMist');
      mist.layer = btnNode.layer;
      btnNode.addChild(mist);
    }
    mist.setPosition(0, 12, 0);
    const g = mist.getComponent(Graphics) ?? mist.addComponent(Graphics);
    g.clear();
    g.fillColor = new Color(252, 249, 241, 145);
    g.circle(0, 0, iconSize * 0.54);
    g.fill();
    (mist as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
    const pos = btnNode.getPosition();
    attachAliveFloat(mist, { baseY: 12, ampY: 0, ampScale: 0.04, speed: 1.7, phase: (pos.y || 0) * 0.01 });
  }

  const iconSp = ensureChildSprite(btnNode, 'AiryIcon', iconSize, iconSize, 0, 14, 1);
  void applySprite(iconSp, iconPath);
  const posX = btnNode.getPosition().x || 0;
  attachAliveFloat(iconSp.node, { baseY: 14, ampY: 3.0, ampScale: 0.016, speed: 2.0, phase: posX * 0.012 });

  // 底部极轻宣纸墨签（无厚边框，微透融合山水）
  if (typeof Graphics === 'function') {
    let tag = btnNode.getChildByName('AiryTag');
    if (!tag) {
      tag = new Node('AiryTag');
      tag.layer = btnNode.layer;
      btnNode.addChild(tag);
    }
    tag.setPosition(0, -iconSize * 0.48, 0);
    const tg = tag.getComponent(Graphics) ?? tag.addComponent(Graphics);
    tg.clear();
    tg.fillColor = new Color(252, 249, 241, 195);
    tg.roundRect(-42, -12, 84, 24, 12);
    tg.fill();
    (tag as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(2);
  }

  const lbl = findButtonLabel(btnNode);
  if (lbl && opts?.labelText) lbl.string = opts.labelText;
  syncLabelNode(btnNode, {
    x: 0,
    y: -iconSize * 0.48,
    w: 96,
    h: 24,
    fontSize: 18,
    lineHeight: 22,
    colorHex: THEME_COLORS.INK_PRIMARY,
  });
}

/**
 * 圆形青玉鎏金法印按钮（仅保留给核心法印或兼容调用）。
 */
export function applyJadeMedallionStyle(
  btnNode: Node | null | undefined,
  iconPath: string,
  opts?: { size?: number; iconSize?: number; plaqueWidth?: number; accentHex?: string },
): void {
  if (!btnNode || typeof UITransform !== 'function') return;
  const size = opts?.size ?? 84;
  const iconSize = opts?.iconSize ?? 62;
  const plaqueW = opts?.plaqueWidth ?? 120;
  const accentHex = opts?.accentHex ?? '#C6A468';

  hideRectBase(btnNode);
  const ui = btnNode.getComponent(UITransform) ?? btnNode.addComponent(UITransform);
  ui.setContentSize(Math.max(size + 28, plaqueW), size + 32);

  // 底层柔光光晕
  if (typeof Graphics === 'function') {
    let halo = btnNode.getChildByName('MedallionHalo');
    if (!halo) {
      halo = new Node('MedallionHalo');
      halo.layer = btnNode.layer;
      btnNode.addChild(halo);
    }
    halo.setPosition(0, 14, 0);
    const g = halo.getComponent(Graphics) ?? halo.addComponent(Graphics);
    g.clear();
    const c = new Color().fromHEX(accentHex);
    g.fillColor = new Color(c.r, c.g, c.b, 34);
    g.circle(0, 0, size * 0.57);
    g.fill();
    (halo as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
    const btnPos = btnNode.getPosition();
    attachAliveFloat(halo, { baseY: 14, ampY: 0, ampScale: 0.08, speed: 2.1, phase: (btnPos.x || 0) * 0.012 });
  }

  // 青玉鎏金圆座
  const baseSp = ensureChildSprite(btnNode, 'MedallionBase', size, size, 0, 14, 1);
  void applySprite(baseSp, ART_MANIFEST.ui.jadeMedallion);

  // 彩墨主图标（轻盈悬浮呼吸，消除僵硬感）
  const iconSp = ensureChildSprite(btnNode, 'MedallionIcon', iconSize, iconSize, 0, 16, 2);
  void applySprite(iconSp, iconPath);
  const posX = btnNode.getPosition().x || 0;
  attachAliveFloat(iconSp.node, { baseY: 16, ampY: 3.2, ampScale: 0.025, speed: 2.3, phase: posX * 0.015 });

  // 底部精致宣纸名牌
  drawPlaque(btnNode, 'MedallionPlaque', plaqueW, 28, 0, -size * 0.44, '#FCF8EE', accentHex, 13, 3);

  syncLabelNode(btnNode, {
    x: 0,
    y: -size * 0.44,
    w: plaqueW - 8,
    h: 26,
    fontSize: 18,
    lineHeight: 24,
    colorHex: THEME_COLORS.INK_PRIMARY,
  });
}

/**
 * 城镇水墨建筑地标：建筑立绘浮于山水画卷之上，配古风金边铭牌。
 */
export function applyTownBuildingStyle(
  btnNode: Node | null | undefined,
  bldPath: string,
  opts?: { width?: number; height?: number; iconSize?: number; accentHex?: string },
): void {
  if (!btnNode || typeof UITransform !== 'function') return;
  const w = opts?.width ?? 196;
  const h = opts?.height ?? 128;
  const iconSize = opts?.iconSize ?? 102;
  const accentHex = opts?.accentHex ?? '#B99352';

  hideRectBase(btnNode);
  const ui = btnNode.getComponent(UITransform) ?? btnNode.addComponent(UITransform);
  ui.setContentSize(w, h);

  // 建筑背后无边框淡宣纸云晕，与山水自然融为一体
  if (typeof Graphics === 'function') {
    let mist = btnNode.getChildByName('BuildingMist');
    if (!mist) {
      mist = new Node('BuildingMist');
      mist.layer = btnNode.layer;
      btnNode.addChild(mist);
    }
    mist.setPosition(0, 14, 0);
    const g = mist.getComponent(Graphics) ?? mist.addComponent(Graphics);
    g.clear();
    g.fillColor = new Color(252, 248, 238, 132);
    g.circle(0, 0, iconSize * 0.52);
    g.fill();
    (mist as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
    const bp = btnNode.getPosition();
    attachAliveFloat(mist, { baseY: 14, ampY: 0, ampScale: 0.035, speed: 1.6, phase: (bp.y || 0) * 0.012 });
  }

  const bldSp = ensureChildSprite(btnNode, 'BuildingArt', iconSize, iconSize, 0, 18, 1);
  void applySprite(bldSp, bldPath);
  const bPos = btnNode.getPosition();
  attachAliveFloat(bldSp.node, { baseY: 18, ampY: 2.2, ampScale: 0.012, speed: 1.75, phase: (bPos.x || 0) * 0.01 + (bPos.y || 0) * 0.01 });

  // 极简微透宣纸小牌（去厚重金框，仅留一丝细线与朱砂印点）
  if (typeof Graphics === 'function') {
    let plaque = btnNode.getChildByName('BuildingPlaque');
    if (!plaque) {
      plaque = new Node('BuildingPlaque');
      plaque.layer = btnNode.layer;
      btnNode.addChild(plaque);
    }
    const pw = Math.min(w - 30, 134);
    plaque.setPosition(0, -40, 0);
    const pg = plaque.getComponent(Graphics) ?? plaque.addComponent(Graphics);
    pg.clear();
    pg.fillColor = new Color(252, 249, 241, 212);
    pg.roundRect(-pw / 2, -15, pw, 30, 15);
    pg.fill();
    const ac = new Color().fromHEX(accentHex);
    pg.fillColor = new Color(ac.r, ac.g, ac.b, 200);
    pg.circle(-pw / 2 + 13, 0, 3.2);
    pg.fill();
    (plaque as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(2);
  }

  syncLabelNode(btnNode, {
    x: 4,
    y: -40,
    w: Math.min(w - 36, 126),
    h: 28,
    fontSize: 19,
    lineHeight: 24,
    colorHex: THEME_COLORS.INK_PRIMARY,
  });
}

/**
 * 精致图标卷轴按钮：左侧彩墨图标 + 鎏金双线宣纸/玉青/朱砂印牌，用于主要交互操作。
 */
export function applyIconPillStyle(
  btnNode: Node | null | undefined,
  iconPath: string,
  opts?: {
    fillHex?: string;
    borderHex?: string;
    textHex?: string;
    iconSize?: number;
    width?: number;
    height?: number;
  },
): void {
  if (!btnNode || typeof UITransform !== 'function') return;
  const ui = btnNode.getComponent(UITransform) ?? btnNode.addComponent(UITransform);
  const w = opts?.width ?? ui.width ?? 180;
  const h = opts?.height ?? ui.height ?? 60;
  ui.setContentSize(w, h);

  const fillHex = opts?.fillHex ?? '#FCF8EE';
  const borderHex = opts?.borderHex ?? '#C6A468';
  const textHex = opts?.textHex ?? THEME_COLORS.INK_PRIMARY;
  const iconSize = opts?.iconSize ?? Math.min(44, Math.round(h * 0.76));

  hideRectBase(btnNode);
  drawPlaque(btnNode, 'PillBg', w, h, 0, 0, fillHex, borderHex, Math.round(h * 0.42), 0);

  const iconX = -w / 2 + iconSize * 0.62 + 8;
  // 若为深底按钮，在图标背后垫一枚暖玉圆托，让深墨图标层次分明
  if (typeof Graphics === 'function' && textHex.toUpperCase() === '#FAF6EC') {
    let badge = btnNode.getChildByName('PillIconBadge');
    if (!badge) {
      badge = new Node('PillIconBadge');
      badge.layer = btnNode.layer;
      btnNode.addChild(badge);
    }
    badge.setPosition(iconX, 0, 0);
    const bg = badge.getComponent(Graphics) ?? badge.addComponent(Graphics);
    bg.clear();
    bg.fillColor = new Color(252, 247, 234, 230);
    bg.circle(0, 0, iconSize * 0.54);
    bg.fill();
    (badge as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(1);
  }
  const iconSp = ensureChildSprite(btnNode, 'PillIcon', iconSize, iconSize, iconX, 0, 2);
  void applySprite(iconSp, iconPath);

  syncLabelNode(btnNode, {
    x: iconSize * 0.42,
    y: 0,
    w: Math.max(80, w - iconSize - 24),
    h: h - 6,
    colorHex: textHex,
  });
}

/**
 * 鎏金山水卷轴横幅（用于顶栏、洞府信息栏）。
 */
export function applyScrollBannerStyle(node: Node | null | undefined): void {
  if (!node) return;
  const sp = node.getComponent(Sprite);
  if (!sp) return;
  setSpriteCustomSimple(sp);
  sp.color = new Color(255, 255, 255, 245);
  void applySprite(sp, ART_MANIFEST.ui.scrollBanner);
}
