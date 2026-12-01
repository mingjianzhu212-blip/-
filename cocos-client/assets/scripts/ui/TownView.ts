import { _decorator, Color, Component, Button, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { GameEngine } from '../core/GameEngine';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import { BountySubView } from './BountySubView';
import { LibrarySubView } from './LibrarySubView';
import { MarketSubView } from './MarketSubView';
import { TowerSubView } from './TowerSubView';

const { ccclass, property } = _decorator;

interface SealSpec {
  node: Node | null | undefined;
  x: number;
  y: number;
  char: string;
  label: string;
  key: 'tower' | 'gong' | 'sect' | 'market' | 'bounty' | 'tea' | 'stele';
}

/**
 * 清虚仙镇全景视图（对标《一念逍遥》淡墨仙山楼阁 + 深墨金边单字小圆篆印布局）：
 * 7 处仙镇建筑错落点缀于山水楼阁之上，每处点击皆进入专属可视化子页面或独立主标签页。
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

  /**
   * 对标《一念逍遥》全景山水楼阁布局：
   * - 顶部居中极简书法题名「清虚仙镇」与道历副标，保留大片云雾留白
   * - 7 处建筑采用深墨金边小圆篆印（塔/经/宗/市/榜/茶/碑）错落点缀在画面真实宝塔、飞檐、亭台之上
   */
  private applyTownSkins(): void {
    if (this.styled || typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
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

    // 顶部居中极简题名（对标《一念逍遥》「道历XXX年 / 宗门洞府」）
    let headerNode = this.node.getChildByName('TownTitleHeader');
    if (!headerNode) {
      headerNode = new Node('TownTitleHeader');
      headerNode.layer = this.node.layer;
      headerNode.addComponent(UITransform).setContentSize(320, 90);
      this.node.addChild(headerNode);

      const subNode = new Node('TownSubTitle');
      subNode.layer = headerNode.layer;
      subNode.addComponent(UITransform).setContentSize(280, 26);
      subNode.setPosition(0, 26, 0);
      const sub = subNode.addComponent(Label);
      sub.string = '道历 · 清虚古坊';
      sub.fontSize = 18;
      sub.color = new Color().fromHEX(THEME_COLORS.INK_SECONDARY);
      headerNode.addChild(subNode);
      this.titleSubLabel = sub;

      const mainNode = new Node('TownMainTitle');
      mainNode.layer = headerNode.layer;
      mainNode.addComponent(UITransform).setContentSize(280, 46);
      mainNode.setPosition(0, -14, 0);
      const main = mainNode.addComponent(Label);
      main.string = '清虚仙镇';
      main.fontSize = 36;
      main.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
      headerNode.addChild(mainNode);
    }
    headerNode.setPosition(0, 386, 0);

    // 7 处《一念逍遥》风格深墨金边单字小圆篆印，依 bg_qingxu_town.jpg 真实楼阁宝塔错落点位
    const seals: SealSpec[] = [
      { key: 'tower', node: this.node.getChildByName('BtnTower'), x: 186, y: 120, char: '塔', label: '镇妖塔' },
      { key: 'sect', node: this.sectButton?.node ?? this.node.getChildByName('BtnSect'), x: -16, y: 138, char: '宗', label: '宗门' },
      { key: 'tea', node: this.node.getChildByName('BtnTea'), x: -112, y: -12, char: '茶', label: '松风茶肆' },
      { key: 'gong', node: this.node.getChildByName('BtnGong'), x: -268, y: -74, char: '经', label: '藏经阁' },
      { key: 'bounty', node: this.bountyButton?.node ?? this.node.getChildByName('BtnBounty'), x: 222, y: -102, char: '榜', label: '除妖悬赏' },
      { key: 'market', node: this.marketButton?.node ?? this.node.getChildByName('BtnMarket'), x: 162, y: -292, char: '市', label: '清虚坊市' },
      { key: 'stele', node: this.steleButton?.node ?? this.node.getChildByName('BtnStele'), x: -158, y: -278, char: '碑', label: '问道碑' },
    ];

    this.redDots.clear();
    for (const s of seals) {
      if (!s.node) continue;
      s.node.setPosition(s.x, s.y, 0);
      this.applyXiaoyaoSealStyle(s.node, s.char, s.label, s.key);
    }
  }

  /** 绘制《一念逍遥》标志性深墨金边小圆篆印（r=28px，内嵌纯白单字，下方清雅宣纸微底字标 + 可选朱砂红点）。 */
  private applyXiaoyaoSealStyle(node: Node, char: string, labelText: string, key: string): void {
    const ui = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    ui.setContentSize(116, 100);

    // 禁用旧矩形底图（切勿改 color.a=0 防止级联隐藏子节点）
    const sp = node.getComponent(Sprite);
    if (sp) {
      sp.color = new Color(255, 255, 255, 255);
      sp.spriteFrame = null;
      sp.enabled = false;
    }
    // 隐藏旧 Airy 图标子节点（若存在）
    for (const oldName of ['AiryIconSprite', 'AiryLabelPlate', 'MedallionArtBg', 'MedallionGlyph']) {
      const old = node.getChildByName(oldName);
      if (old) old.active = false;
    }

    // 1. 深墨金边圆印底盘
    let seal = node.getChildByName('XiaoyaoSealDisc');
    if (!seal) {
      seal = new Node('XiaoyaoSealDisc');
      seal.layer = node.layer;
      seal.addComponent(UITransform).setContentSize(68, 68);
      node.addChild(seal);
      (seal as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
    }
    seal.setPosition(0, 14, 0);
    const g = seal.getComponent(Graphics) ?? seal.addComponent(Graphics);
    g.clear();
    // 柔和淡墨投影
    g.fillColor = new Color(20, 16, 12, 72);
    g.circle(0, -2, 30);
    g.fill();
    // 深墨褐圆印主体（还原《一念逍遥》经典深褐墨圆章）
    g.fillColor = new Color(46, 35, 28, 238);
    g.circle(0, 0, 28);
    g.fill();
    // 细鎏金外圈
    g.strokeColor = new Color(218, 184, 118, 235);
    g.lineWidth = 2.0;
    g.circle(0, 0, 28);
    g.stroke();
    // 极细内金线
    g.strokeColor = new Color(188, 152, 92, 130);
    g.lineWidth = 1.0;
    g.circle(0, 0, 23);
    g.stroke();

    // 2. 圆印中央纯白单字篆书
    let charNode = seal.getChildByName('SealChar');
    if (!charNode) {
      charNode = new Node('SealChar');
      charNode.layer = seal.layer;
      charNode.addComponent(UITransform).setContentSize(48, 48);
      seal.addChild(charNode);
    }
    const charLbl = charNode.getComponent(Label) ?? charNode.addComponent(Label);
    charLbl.string = char;
    charLbl.fontSize = 27;
    (charLbl as unknown as { lineHeight?: number }).lineHeight = 32;
    charLbl.color = new Color(252, 246, 232, 255);

    // 3. 右上角朱砂红点提示（按状态显隐）
    let dot = seal.getChildByName('SealRedDot');
    if (!dot) {
      dot = new Node('SealRedDot');
      dot.layer = seal.layer;
      dot.addComponent(UITransform).setContentSize(16, 16);
      dot.setPosition(20, 20, 0);
      const dg = dot.addComponent(Graphics);
      dg.fillColor = new Color(196, 46, 38, 255);
      dg.circle(0, 0, 7);
      dg.fill();
      dg.strokeColor = new Color(252, 246, 232, 240);
      dg.lineWidth = 1.5;
      dg.circle(0, 0, 7);
      dg.stroke();
      seal.addChild(dot);
    }
    dot.active = false;
    this.redDots.set(key, dot);

    // 4. 下方清雅宣纸微底牌 + 建筑名
    let plate = node.getChildByName('XiaoyaoNamePlate');
    if (!plate) {
      plate = new Node('XiaoyaoNamePlate');
      plate.layer = node.layer;
      plate.addComponent(UITransform).setContentSize(102, 26);
      node.addChild(plate);
    }
    plate.setPosition(0, -28, 0);
    const pg = plate.getComponent(Graphics) ?? plate.addComponent(Graphics);
    pg.clear();
    pg.fillColor = new Color(250, 245, 234, 212);
    pg.roundRect(-50, -13, 100, 26, 13);
    pg.fill();

    const lbl = node.getChildByName(`${node.name}Text`)?.getComponent(Label)
      ?? node.children.find(c => c !== seal && c !== plate && c.getComponent(Label))?.getComponent(Label)
      ?? node.getComponent(Label);
    if (lbl) {
      lbl.string = labelText;
      lbl.fontSize = 18;
      (lbl as unknown as { lineHeight?: number }).lineHeight = 22;
      lbl.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
      if (lbl.node !== node) {
        lbl.node.setPosition(0, -28, 0);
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
    // 直接切换至全新独立【宗门】主标签页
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

    // 刷新各建筑朱砂提示红点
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
