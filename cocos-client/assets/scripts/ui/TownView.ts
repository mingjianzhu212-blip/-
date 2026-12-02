import { _decorator, Color, Component, Button, Label, Node, Sprite, UITransform } from 'cc';
import { ART_132 } from './ArtRegistry';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import { BountySubView } from './BountySubView';
import { LibrarySubView } from './LibrarySubView';
import { MarketSubView } from './MarketSubView';
import { PACK_COLORS, setCustomSprite, setSlicedSprite } from './SubViewKit';
import { TowerSubView } from './TowerSubView';
import { XianxiaFontManager } from './XianxiaFontManager';

const { ccclass, property } = _decorator;

interface SealSpec {
  node: Node | null | undefined;
  x: number;
  y: number;
  icon: string;
  label: string;
  key: 'tower' | 'gong' | 'sect' | 'market' | 'bounty' | 'tea' | 'stele';
}

/**
 * 清虚仙镇全景视图（对标《一念逍遥》淡墨仙山楼阁 + 新版水墨建筑印盘）：
 * 7 处仙镇建筑使用新版 132 资产图集（ui_avatar_ring + bld_* + ui_banner_scroll + ui_badge_quest），严禁 Graphics 画图。
 */
@ccclass('TownView')
export class TownView extends Component {
  @property(Label) towerFloorLabel: Label | null = null;
  @property(Label) gongLevelLabel: Label | null = null;
  @property(Label) tickerLabel: Label | null = null;
  @property(Button) bountyButton: Button | null = null;
  @property(Label) bountyLabel: Label | null = null;
  @property(Button) marketButton: Button | null = null;
  @property(Button) sectButton: Button | null = null;
  @property(Button) steleButton: Button | null = null;

  private unsub: (() => void) | null = null;
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];
  private pressUnbinds: Array<() => void> = [];
  private redDots = new Map<string, Node>();
  private titleSubLabel: Label | null = null;
  private styled = false;

  onEnable(): void {
    this.unbindEvents();
    this.applyTownSkins();
    this.scheduleOnce?.(() => {
      this.styled = false;
      this.applyTownSkins();
      this.refresh();
    }, 0);
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
      this.pressUnbinds.push(InkMotion.bindPressScale(node));
    };
    bind(this.node.getChildByName('BtnTower'), () => this.onClickTowerSkill());
    bind(this.node.getChildByName('BtnGong'), () => this.onClickUpgradeGong());
    bind(this.node.getChildByName('BtnTea'), () => this.onClickDrinkTea());
    bind(this.bountyButton?.node ?? this.node.getChildByName('BtnBounty'), () => this.onClickBounty());
    bind(this.marketButton?.node ?? this.node.getChildByName('BtnMarket'), () => this.onClickMarket());
    bind(this.sectButton?.node ?? this.node.getChildByName('BtnSect'), () => this.onClickSect());
    bind(this.steleButton?.node ?? this.node.getChildByName('BtnStele'), () => this.onClickStele());
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    this.unsub = engine.bus.on('state:changed', () => this.refresh());
    this.refresh();
  }

  private getOverlayHost(): Node {
    return this.node.parent?.parent ?? this.node.parent ?? this.node;
  }

  private applyTownSkins(): void {
    if (this.styled || typeof UITransform !== 'function') return;
    this.styled = true;

    for (const hideName of ['CuiJiuPortrait', 'TickerPanel', 'TownScrollFrames']) {
      const n = this.node.getChildByName(hideName);
      if (n) n.active = false;
    }
    for (const child of this.node.children) {
      if (child.name.startsWith('Npc') || child.name.includes('Cuijiu') || child.name.includes('CuiJiu') || child.name.includes('Shenbei')) {
        child.active = false;
      }
    }
    if (this.bountyLabel?.node) this.bountyLabel.node.active = false;
    if (this.tickerLabel?.node) this.tickerLabel.node.active = false;
    if (this.towerFloorLabel?.node) this.towerFloorLabel.node.active = false;
    if (this.gongLevelLabel?.node) this.gongLevelLabel.node.active = false;

    let headerNode = this.node.getChildByName('TownTitleHeader');
    if (!headerNode) {
      headerNode = new Node('TownTitleHeader');
      headerNode.layer = this.node.layer;
      headerNode.addComponent(UITransform).setContentSize(340, 94);
      this.node.addChild(headerNode);

      const bannerBg = new Node('HeaderBanner');
      bannerBg.layer = headerNode.layer;
      bannerBg.setPosition(0, -10, 0);
      setSlicedSprite(bannerBg, ART_132.ui.bannerScroll, 320, 62);
      headerNode.addChild(bannerBg);

      const subNode = new Node('TownSubTitle');
      subNode.layer = headerNode.layer;
      subNode.addComponent(UITransform).setContentSize(300, 26);
      subNode.setPosition(0, 32, 0);
      const sub = subNode.addComponent(Label);
      sub.string = '道历 · 清虚古坊';
      sub.fontSize = 17;
      sub.color = new Color().fromHEX(PACK_COLORS.INK_SUB);
      XianxiaFontManager.applyToLabel(sub);
      headerNode.addChild(subNode);
      this.titleSubLabel = sub;

      const mainNode = new Node('TownMainTitle');
      mainNode.layer = headerNode.layer;
      mainNode.addComponent(UITransform).setContentSize(280, 44);
      mainNode.setPosition(0, -10, 0);
      const main = mainNode.addComponent(Label);
      main.string = '清虚仙镇';
      main.fontSize = 32;
      main.color = new Color().fromHEX(PACK_COLORS.INK);
      XianxiaFontManager.applyToLabel(main);
      headerNode.addChild(mainNode);
    }
    headerNode.setPosition(0, 386, 0);

    const seals: SealSpec[] = [
      { key: 'tower', node: this.node.getChildByName('BtnTower'), x: 186, y: 120, icon: ART_132.navBuildings.bldZhenyaota, label: '镇妖塔' },
      { key: 'sect', node: this.sectButton?.node ?? this.node.getChildByName('BtnSect'), x: -16, y: 138, icon: ART_132.navBuildings.bldYishitang, label: '宗门' },
      { key: 'tea', node: this.node.getChildByName('BtnTea'), x: -112, y: -12, icon: ART_132.navBuildings.bldChasi, label: '松风茶肆' },
      { key: 'gong', node: this.node.getChildByName('BtnGong'), x: -268, y: -74, icon: ART_132.navBuildings.bldCangjingge, label: '藏经阁' },
      { key: 'bounty', node: this.bountyButton?.node ?? this.node.getChildByName('BtnBounty'), x: 222, y: -102, icon: ART_132.navBuildings.bldXuanshang, label: '除妖悬赏' },
      { key: 'market', node: this.marketButton?.node ?? this.node.getChildByName('BtnMarket'), x: 162, y: -292, icon: ART_132.navBuildings.bldFangshi, label: '清虚坊市' },
      { key: 'stele', node: this.steleButton?.node ?? this.node.getChildByName('BtnStele'), x: -158, y: -278, icon: ART_132.navBuildings.sysShirenlu, label: '问道碑' },
    ];

    this.redDots.clear();
    for (const s of seals) {
      if (!s.node) continue;
      s.node.setPosition(s.x, s.y, 0);
      this.applyPackSealStyle(s.node, s.icon, s.label, s.key);
    }
  }

  private applyPackSealStyle(node: Node, iconPath: string, labelText: string, key: string): void {
    const ui = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    ui.setContentSize(118, 108);

    const sp = node.getComponent(Sprite);
    if (sp) {
      sp.color = new Color(255, 255, 255, 255);
      sp.spriteFrame = null;
      sp.enabled = false;
    }
    for (const oldName of ['AiryIconSprite', 'AiryLabelPlate', 'MedallionArtBg', 'MedallionGlyph', 'XiaoyaoSealDisc', 'XiaoyaoNamePlate']) {
      const old = node.getChildByName(oldName);
      if (old) old.active = false;
    }

    let ring = node.getChildByName('PackSealRing');
    if (!ring) {
      ring = new Node('PackSealRing');
      ring.layer = node.layer;
      node.addChild(ring);
      (ring as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
    }
    ring.setPosition(0, 14, 0);
    setCustomSprite(ring, ART_132.ui.avatarRing, 76, 76);

    let icon = node.getChildByName('PackSealIcon');
    if (!icon) {
      icon = new Node('PackSealIcon');
      icon.layer = node.layer;
      node.addChild(icon);
    }
    icon.setPosition(0, 14, 0);
    setCustomSprite(icon, iconPath, 54, 54);

    let dot = node.getChildByName('PackSealBadge');
    if (!dot) {
      dot = new Node('PackSealBadge');
      dot.layer = node.layer;
      dot.setPosition(26, 38, 0);
      setCustomSprite(dot, ART_132.ui.badgeQuest, 26, 26);
      node.addChild(dot);
    }
    dot.active = false;
    this.redDots.set(key, dot);

    let plate = node.getChildByName('PackSealPlate');
    if (!plate) {
      plate = new Node('PackSealPlate');
      plate.layer = node.layer;
      node.addChild(plate);
    }
    plate.setPosition(0, -30, 0);
    setSlicedSprite(plate, ART_132.ui.bannerScroll, 114, 34);

    const lbl = node.getChildByName(`${node.name}Text`)?.getComponent(Label)
      ?? node.children.find(c => c !== ring && c !== icon && c !== dot && c !== plate && c.getComponent(Label))?.getComponent(Label)
      ?? node.getComponent(Label);
    if (lbl) {
      lbl.string = labelText;
      lbl.fontSize = 16;
      (lbl as unknown as { lineHeight?: number }).lineHeight = 20;
      lbl.color = new Color().fromHEX(PACK_COLORS.INK);
      XianxiaFontManager.applyToLabel(lbl);
      if (lbl.node !== node) {
        lbl.node.setPosition(0, -30, 0);
        lbl.node.getComponent(UITransform)?.setContentSize(108, 26);
        (lbl.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(node.children.length - 1);
      }
    }
  }

  onDisable(): void {
    this.unbindEvents();
    this.unsub?.();
    this.unsub = null;
  }

  private unbindEvents(): void {
    for (const { node, handler } of this.boundHandlers) {
      if (node?.isValid) node.off(Button.EventType.CLICK, handler, this);
    }
    this.boundHandlers = [];
    this.pressUnbinds.forEach(fn => fn());
    this.pressUnbinds = [];
  }

  onClickTowerSkill(): void {
    GuqinAudio.playScroll();
    TowerSubView.open(this.getOverlayHost());
  }

  onClickUpgradeGong(): void {
    GuqinAudio.playScroll();
    LibrarySubView.open(this.getOverlayHost());
  }

  onClickDrinkTea(): void {
    GuqinAudio.playScroll();
    BountySubView.open(this.getOverlayHost());
  }

  onClickBounty(): void {
    GuqinAudio.playScroll();
    BountySubView.open(this.getOverlayHost());
  }

  onClickMarket(): void {
    GuqinAudio.playScroll();
    MarketSubView.open(this.getOverlayHost());
  }

  onClickSect(): void {
    GuqinAudio.playScroll();
    GameApp.instance?.engine.switchTab('story');
  }

  onClickStele(): void {
    GuqinAudio.playScroll();
    GameApp.instance?.engine.switchTab('role');
  }

  protected refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const s = engine.state;
    const nextFloor = s.towerMax + 1;
    const canBeatTower = engine.getTotalPower() >= engine.towerPower(nextFloor);
    const pendingBounty = s.townBountyDone.filter(x => !x).length;

    if (this.titleSubLabel) {
      this.titleSubLabel.string = `道历 ${Math.max(1, Math.floor(s.life?.age || 18))} 年 · 已通镇妖塔 ${s.towerMax} 层`;
    }
    if (this.bountyButton) this.bountyButton.interactable = !s.zuo;

    const setDot = (key: string, show: boolean): void => {
      const dot = this.redDots.get(key);
      if (dot?.isValid) dot.active = show;
    };
    setDot('tower', canBeatTower || (s.towerMax > 0 && s.day.sweepExp <= 0));
    setDot('bounty', pendingBounty > 0);
    setDot('tea', !s.townTeaDrank);
    setDot('sect', !s.sect.id || !s.sect.incenseDone || !s.sect.salaryDone);
  }
}
