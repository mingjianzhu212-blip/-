import { Button, Color, Label, Node, Sprite, UITransform } from 'cc';
import { ART_BY_ID, FORGE_RECIPES } from '../data/EquipmentData';
import { DAN_BY_ID, ITEMS, RV4_DAN_BY_ID } from '../data/ItemData';
import { ART_132, sf } from './ArtRegistry';
import { applySprite } from './AssetLoader';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import { XianxiaFontManager } from './XianxiaFontManager';

/** 严格遵循淡墨宣纸风色板规范（#F5F0E6 / #1E242B / #4A7C6F / #B83B2A / #C89D54）。 */
export const PACK_COLORS = {
  PAPER: '#F5F0E6',
  INK: '#1E242B',
  INK_SUB: '#4A525C',
  CELADON: '#4A7C6F',
  CINNABAR: '#B83B2A',
  GOLD: '#C89D54',
  WHITE_INK: '#FAF6EE',
} as const;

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
 * 仅从新版 132 张资产（ART_132）精准映射所有丹药、灵草、矿石、法宝、妖兽与功法图标。
 * 严禁引用任何旧版废弃素材。
 */
export function resolveItemSpritePath(itemIdOrKey: string): string {
  const key = (itemIdOrKey || '').toLowerCase();
  if (key.startsWith('art/')) return sf(itemIdOrKey);

  // 1. 丹药与灵草（16 张）
  if (key === 'dan1' || key === 'dan_juqi') return sf(ART_132.pillsHerbs.pillJuling);
  if (key === 'dan2' || key === 'dan2_core' || key === 'dan2_alt') return sf(ART_132.pillsHerbs.pillZhuji);
  if (key === 'dan3' || key === 'dan3_alt') return sf(ART_132.pillsHerbs.pillPojing);
  if (key === 'dan4' || key === 'dan4_alt') return sf(ART_132.pillsHerbs.pillHuashen);
  if (key === 'dan5' || key === 'dan5_alt' || key === 'dan_jindan' || key === 'dan_kunpeng') return sf(ART_132.pillsHerbs.pillDujie);
  if (key.startsWith('jl')) return sf(ART_132.pillsHerbs.pillJuling);
  if (key.startsWith('ct')) return sf(ART_132.pillsHerbs.pillHuichun);
  if (key.startsWith('fc')) return sf(ART_132.pillsHerbs.pillNingshen);
  if (key.startsWith('dan')) return sf(ART_132.pillsHerbs.pillPojing);

  if (key === 'herb') return sf(ART_132.pillsHerbs.herbLingzhi);
  if (key === 'herb100') return sf(ART_132.pillsHerbs.herbXuanshen);
  if (key === 'herb10000') return sf(ART_132.pillsHerbs.herbWudaocha);
  if (key === 'stone') return sf(ART_132.pillsHerbs.matLingshi);
  if (key === 'ore') return sf(ART_132.pillsHerbs.matXianyu);
  if (key === 'insight_dew') return sf(ART_132.pillsHerbs.herbWudaocha);
  if (key === 'mat_core' || key === 'boss_core' || key === 'boss_heart') return sf(ART_132.pillsHerbs.matYaodan);
  if (key === 'mat_bone' || key === 'mat_feather' || key === 'boss_feather') return sf(ART_132.pillsHerbs.herbZhuguo);
  if (key === 'mat_eye' || key === 'boss_pearl') return sf(ART_132.pillsHerbs.herbQinglian);
  if (key === 'mat_marrow') return sf(ART_132.pillsHerbs.itemYaoping);

  // 2. 法宝与装备（18 张）
  if (key === 'eq_qingfeng' || key === 'wp1') return sf(ART_132.weaponsGear.wpnQingfeng);
  if (key === 'eq_chixiao' || key === 'wp2' || key === 'eq_jiaoji') return sf(ART_132.weaponsGear.wpnFeijian);
  if (key === 'wp3' || key === 'wp4' || key === 'eq_yinglong') return sf(ART_132.weaponsGear.wpnZhongjian);
  if (key === 'eq_huxin') return sf(ART_132.weaponsGear.fabaoBaguajing);
  if (key === 'eq_xuangui' || key === 'eq_mangwen' || key === 'eq_molin') return sf(ART_132.weaponsGear.gearDaopao);
  if (key === 'eq_yupei' || key === 'eq_baize' || key === 'eq_zhusi') return sf(ART_132.weaponsGear.gearYupei);
  if (key === 'eq_lingzhu') return sf(ART_132.weaponsGear.fabaoZhenpan);
  if (key.startsWith('lq')) return sf(ART_132.weaponsGear.wpnFeijian);
  if (key.startsWith('bg')) return sf(ART_132.weaponsGear.wpnZhongjian);
  if (key.startsWith('brk')) return sf(ART_132.weaponsGear.fabaoFantianyin);
  if (key.startsWith('cai')) return sf(ART_132.weaponsGear.fabaoHulu);
  if (key.startsWith('soul_')) return sf(ART_132.weaponsGear.fabaoLingfan);
  if (key.startsWith('eq_') || key.startsWith('wp')) return sf(ART_132.weaponsGear.wpnQingfeng);

  // 3. 妖兽与灵宠
  if (key.includes('fox') || key.includes('linghu')) return sf(ART_132.beastsEvents.beastLinghu);
  if (key.includes('tortoise') || key.includes('xuangui')) return sf(ART_132.beastsEvents.beastXuangui);
  if (key.includes('crane') || key.includes('phoenix') || key.includes('qingluan')) return sf(ART_132.beastsEvents.beastQingluan);
  if (key.includes('tiger') || key.includes('lion') || key.includes('leopard')) return sf(ART_132.beastsEvents.beastBaihu);
  if (key.includes('jiao') || key.includes('dragon') || key.includes('python') || key.includes('snake')) return sf(ART_132.beastsEvents.mobMojiao);
  if (key.includes('wolf') || key.includes('hound') || key.includes('rat') || key.includes('boar')) return sf(ART_132.beastsEvents.mobYaolang);
  if (key.includes('bear') || key.includes('ox') || key.includes('croc')) return sf(ART_132.beastsEvents.mobShikuilei);
  if (key.includes('eagle') || key.includes('crow') || key.includes('moth') || key.includes('bat')) return sf(ART_132.beastsEvents.mobJianling);
  if (key.includes('rakshasa') || key.includes('ghoul') || key.includes('taotie') || key.includes('hundun')) return sf(ART_132.beastsEvents.mobXinmo);
  if (key.includes('egg')) return sf(ART_132.pillsHerbs.pillLingshou);
  if (key.startsWith('matb_')) return sf(ART_132.pillsHerbs.herbXuanshen);

  // 4. 兜底：检查定义类型
  if (DAN_BY_ID[key] || RV4_DAN_BY_ID[key]) return sf(ART_132.pillsHerbs.pillPojing);
  if (ART_BY_ID[key] || FORGE_RECIPES[key]) return sf(ART_132.weaponsGear.wpnQingfeng);
  if (ITEMS[key]?.slot) return sf(ART_132.weaponsGear.gearYupei);
  return sf(ART_132.weaponsGear.itemYujian);
}

/** 按品阶返回新版 132 资产中的九宫格品阶框贴图（ui_frame_gold/purple/blue/green）。 */
export function getTierFrameSprite(tier: number): string {
  if (tier >= 6) return sf(ART_132.ui.frameGold);
  if (tier >= 4) return sf(ART_132.ui.framePurple);
  if (tier >= 2) return sf(ART_132.ui.frameBlue);
  return sf(ART_132.ui.frameGreen);
}

export function getTierBadgeColor(tier: number): string {
  if (tier >= 8) return PACK_COLORS.CINNABAR;
  if (tier >= 6) return PACK_COLORS.GOLD;
  if (tier >= 4) return '#6A4C93';
  if (tier >= 2) return PACK_COLORS.CELADON;
  return PACK_COLORS.INK_SUB;
}

export function setCustomSprite(node: Node, artPath: string, w: number, h: number, colorHex = '#FFFFFF', alpha = 255): Sprite {
  const ui = node.getComponent(UITransform) ?? node.addComponent(UITransform);
  ui.setContentSize(w, h);
  const sp = node.getComponent(Sprite) ?? node.addComponent(Sprite);
  sp.type = Sprite.Type.SIMPLE;
  const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
  if (sizeModeEnum?.CUSTOM !== undefined) {
    (sp as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
  }
  const col = new Color().fromHEX(colorHex);
  col.a = alpha;
  sp.color = col;
  void applySprite(sp, sf(artPath));
  return sp;
}

export function setSlicedSprite(node: Node, artPath: string, w: number, h: number, colorHex = '#FFFFFF', alpha = 255): Sprite {
  const ui = node.getComponent(UITransform) ?? node.addComponent(UITransform);
  ui.setContentSize(w, h);
  const sp = node.getComponent(Sprite) ?? node.addComponent(Sprite);
  sp.type = Sprite.Type.SLICED;
  const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
  if (sizeModeEnum?.CUSTOM !== undefined) {
    (sp as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
  }
  const col = new Color().fromHEX(colorHex);
  col.a = alpha;
  sp.color = col;
  void applySprite(sp, sf(artPath));
  return sp;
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
  lbl.color = new Color().fromHEX(opts.colorHex ?? PACK_COLORS.INK);
  XianxiaFontManager.applyToLabel(lbl);
  parent.addChild(node);
  return lbl;
}

/** 统一使用新版九宫格按钮贴图（ui_btn_cinnabar / ui_btn_celadon），严禁用 Graphics 绘制按钮。 */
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
    variant?: 'cinnabar' | 'celadon' | 'banner';
    enabled?: boolean;
    onClick: () => void;
  },
): { node: Node; sprite: Sprite; label: Label; button: Button } {
  const w = opts.w ?? 156;
  const h = opts.h ?? 48;
  const enabled = opts.enabled ?? true;
  const node = new Node(name);
  node.layer = parent.layer;
  node.setPosition(opts.x ?? 0, opts.y ?? 0, 0);

  const art = opts.variant === 'cinnabar'
    ? ART_132.ui.btnCinnabar
    : opts.variant === 'banner'
      ? ART_132.ui.bannerScroll
      : ART_132.ui.btnCeladon;

  const sprite = setSlicedSprite(node, art, w, h, enabled ? '#FFFFFF' : '#C6BFB2', enabled ? 255 : 210);
  const button = node.addComponent(Button);
  button.interactable = enabled;
  node.on(Button.EventType.CLICK, () => {
    if (!button.interactable) return;
    GuqinAudio.playWoodblock();
    opts.onClick();
  });
  InkMotion.bindPressScale(node);
  const label = createLabelNode(node, 'Label', text, {
    w: w - 18,
    h: h - 6,
    fontSize: opts.fontSize ?? 18,
    colorHex: opts.variant === 'banner'
      ? PACK_COLORS.INK
      : (enabled ? PACK_COLORS.WHITE_INK : '#6D685E'),
  });
  parent.addChild(node);
  return { node, sprite, label, button };
}

/**
 * 创建严格基于新版 132 资产的全屏卷轴子页面底座：
 * - 半透墨雾遮罩（复用深色 scenes 底图或低透明墨纱，无 Graphics）
 * - 主面板：`ui_panel_scroll` Sliced 九宫格宣纸卷轴
 * - 顶匾：`ui_header_cloud` Sliced 墨云标题底框 + `ui_btn_cinnabar` 返回按钮
 * - 底部反馈条：`ui_banner_scroll` Sliced 宣纸横幅
 */
export function buildSubPageShell(
  host: Node,
  title: string,
  subtitle: string,
  onClose: () => void,
  backdropScene: string = ART_132.scenes.yunyuan,
): { panel: Node; titleLabel: Label; subLabel: Label; noticeLabel: Label; bodyRoot: Node } {
  const rootUi = host.getComponent(UITransform) ?? host.addComponent(UITransform);
  rootUi.setContentSize(750, 1334);

  const mask = new Node('SubMask');
  mask.layer = host.layer;
  setCustomSprite(mask, backdropScene, 750, 1500, '#44484E', 225);
  mask.addComponent(Button);
  host.addChild(mask);

  const panel = new Node('SubPanel');
  panel.layer = host.layer;
  panel.setPosition(0, -14, 0);
  setSlicedSprite(panel, ART_132.ui.panelScroll, 720, 1100);
  host.addChild(panel);

  const headerBand = new Node('HeaderBand');
  headerBand.layer = panel.layer;
  headerBand.setPosition(-28, 470, 0);
  setSlicedSprite(headerBand, ART_132.ui.headerCloud, 532, 96);
  panel.addChild(headerBand);

  const titleLabel = createLabelNode(panel, 'TitleLabel', title, {
    x: -28,
    y: 486,
    w: 470,
    h: 36,
    fontSize: 25,
    colorHex: PACK_COLORS.WHITE_INK,
  });
  const subLabel = createLabelNode(panel, 'SubLabel', subtitle, {
    x: -28,
    y: 448,
    w: 490,
    h: 24,
    fontSize: 15,
    colorHex: '#E6D6B8',
  });

  const closeNode = new Node('BtnSubBack');
  closeNode.layer = panel.layer;
  closeNode.setPosition(286, 470, 0);
  setCustomSprite(closeNode, ART_132.ui.btnClose, 64, 64);
  closeNode.addComponent(Button);
  closeNode.on(Button.EventType.CLICK, () => {
    GuqinAudio.playScroll();
    onClose();
  });
  InkMotion.bindPressScale(closeNode);
  panel.addChild(closeNode);

  const bodyRoot = new Node('SubBodyRoot');
  bodyRoot.layer = panel.layer;
  bodyRoot.addComponent(UITransform).setContentSize(650, 840);
  bodyRoot.setPosition(0, -14, 0);
  panel.addChild(bodyRoot);

  const noticeBar = new Node('NoticeBar');
  noticeBar.layer = panel.layer;
  noticeBar.setPosition(0, -490, 0);
  setSlicedSprite(noticeBar, ART_132.ui.bannerScroll, 650, 56);
  panel.addChild(noticeBar);

  const noticeLabel = createLabelNode(noticeBar, 'NoticeLabel', '', {
    w: 600,
    h: 36,
    fontSize: 15,
    colorHex: PACK_COLORS.INK,
  });

  return { panel, titleLabel, subLabel, noticeLabel, bodyRoot };
}

export function clearChildren(node: Node | null): void {
  if (!node) return;
  for (const c of [...node.children]) c.destroy();
}
