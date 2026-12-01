import { _decorator, Component, Button, Graphics, Label, Node, Sprite, UITransform, Color } from 'cc';
import { GameEngine } from '../core/GameEngine';
import { ART_PATHS } from '../data/AssetPaths';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { applySprite } from './AssetLoader';
import { CocosArtLoader } from './CocosArtLoader';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { PaperModalLayer } from './PaperModalLayer';

const { ccclass, property } = _decorator;

/**
 * 顶栏状态控制器（对标《一念逍遥》《寻道大千》）：
 * 左侧角色头像圆徽 + 道号境界；右侧纯【图标 + 数字】鎏金胶囊，去除冗长纯文字堆砌。
 */
@ccclass('MainHudController')
export class MainHudController extends Component {
  @property(Label) nameLabel: Label | null = null;
  @property(Label) rankLabel: Label | null = null;
  @property(Label) stoneLabel: Label | null = null;
  @property(Label) powerLabel: Label | null = null;
  @property(Label) lifeLabel: Label | null = null;
  @property(Label) bagLabel: Label | null = null;
  @property(Button) bagButton: Button | null = null;

  @property(Node) exploreRedDot: Node | null = null;
  @property(Node) storyRedDot: Node | null = null;
  @property(Node) roleRedDot: Node | null = null;

  private unsub: (() => void) | null = null;
  private bagClickHandler: (() => void) | null = null;
  private avatarSprite: Sprite | null = null;
  private avatarSex = '';
  private styled = false;

  onEnable(): void {
    this.setupCompactIconHud();
    this.scheduleOnce?.(() => {
      this.styled = false;
      this.setupCompactIconHud();
      this.refreshHud();
    }, 0);
    if (this.bagButton?.node) {
      this.bagClickHandler = () => this.onClickBag();
      this.bagButton.node.on(Button.EventType.CLICK, this.bagClickHandler, this);
    }
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    this.unsub = engine.bus.on('state:changed', () => this.refreshHud());
    this.refreshHud();
  }

  onDisable(): void {
    if (this.bagButton?.node?.isValid && this.bagClickHandler) {
      this.bagButton.node.off(Button.EventType.CLICK, this.bagClickHandler, this);
    }
    this.bagClickHandler = null;
    this.unsub?.();
    this.unsub = null;
  }

  onClickBag(): void {
    GuqinAudio.playScroll();
    PaperModalLayer.showBag();
  }

  private setupCompactIconHud(): void {
    if (this.styled || typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    this.styled = true;

    // 关键：MainHudController 挂在 Canvas/根节点，真正的顶栏容器是 nameLabel 的父节点 TopBar
    const topBar = this.nameLabel?.node?.parent ?? this.node;

    // 1. 隐藏旧版臃肿长条贴图（切勿设 color.a=0，防子节点级联透明）
    const oldSp = topBar.getComponent(Sprite);
    if (oldSp) {
      oldSp.color = new Color(255, 255, 255, 255);
      oldSp.spriteFrame = null;
      oldSp.enabled = false;
    }

    const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
    const makeIcon = (name: string, art: string, x: number, y: number, sz: number): Sprite => {
      let n = topBar.getChildByName(name);
      if (!n) {
        n = new Node(name);
        n.layer = topBar.layer;
        topBar.addChild(n);
      }
      const ui = n.getComponent(UITransform) ?? n.addComponent(UITransform);
      ui.setContentSize(sz, sz);
      n.setPosition(x, y, 0);
      const sp = n.getComponent(Sprite) ?? n.addComponent(Sprite);
      sp.type = Sprite.Type.SIMPLE;
      if (sizeModeEnum?.CUSTOM !== undefined) (sp as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
      sp.color = new Color(255, 255, 255, 255);
      void applySprite(sp, art);
      return sp;
    };

    // 2. 顶部轻透宣纸底栏 + 4 枚图标数字胶囊底托
    let hudBg = topBar.getChildByName('HudCompactBg');
    if (!hudBg) {
      hudBg = new Node('HudCompactBg');
      hudBg.layer = topBar.layer;
      hudBg.addComponent(UITransform).setContentSize(716, 106);
      topBar.addChild(hudBg);
      (hudBg as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
    }
    const g = hudBg.getComponent(Graphics) ?? hudBg.addComponent(Graphics);
    g.clear();
    // 顶部宣纸半透长条
    g.fillColor = new Color(252, 248, 238, 236);
    g.roundRect(-356, -50, 712, 100, 18);
    g.fill();
    g.strokeColor = new Color(198, 164, 104, 215);
    g.lineWidth = 2;
    g.roundRect(-355, -49, 710, 98, 17);
    g.stroke();

    // 左侧境界朱砂小徽章底
    g.fillColor = new Color(166, 45, 38, 230);
    g.roundRect(-248, -36, 118, 28, 14);
    g.fill();

    // 右侧 2×2 资源胶囊底托（灵石、战力、寿元、储物袋）
    const drawChip = (cx: number, cy: number, w: number, borderHex: string): void => {
      g.fillColor = new Color(245, 238, 222, 242);
      g.roundRect(cx - w / 2, cy - 18, w, 36, 18);
      g.fill();
      g.strokeColor = new Color().fromHEX(borderHex);
      g.lineWidth = 1.6;
      g.roundRect(cx - w / 2 + 1, cy - 17, w - 2, 34, 17);
      g.stroke();
    };
    drawChip(-12, 20, 164, '#C68B3A');  // 灵石
    drawChip(172, 20, 164, '#287577');  // 战力
    drawChip(-12, -20, 164, '#8A7045'); // 寿元
    drawChip(172, -20, 164, '#A62D26'); // 背包

    // 3. 左侧主角头像圆徽（青玉鎏金环 + 人物立绘）
    makeIcon('HudAvatarRing', ART_MANIFEST.ui.jadeMedallion, -304, 0, 78);
    let avaNode = topBar.getChildByName('HudAvatarHero');
    if (!avaNode) {
      avaNode = new Node('HudAvatarHero');
      avaNode.layer = topBar.layer;
      topBar.addChild(avaNode);
    }
    const avaUi = avaNode.getComponent(UITransform) ?? avaNode.addComponent(UITransform);
    avaUi.setContentSize(52, 66);
    avaNode.setPosition(-304, 2, 0);
    this.avatarSprite = avaNode.getComponent(Sprite) ?? avaNode.addComponent(Sprite);
    this.avatarSprite.type = Sprite.Type.SIMPLE;
    if (sizeModeEnum?.CUSTOM !== undefined) {
      (this.avatarSprite as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
    }

    // 4. 四个纯图标（灵石 / 剑锋战力 / 太极寿元 / 储物袋）
    makeIcon('HudIconStone', ART_MANIFEST.ui.icStone, -72, 20, 30);
    makeIcon('HudIconPower', ART_MANIFEST.ui.icPower, 112, 20, 28);
    makeIcon('HudIconLife', ART_MANIFEST.ui.tabXiantu, -72, -20, 26);
    makeIcon('HudIconBag', ART_MANIFEST.ui.bag, 112, -20, 28);

    // 5. 精准排布文字数字，彻底去除冗余汉字
    if (this.nameLabel?.node) {
      this.nameLabel.node.setPosition(-189, 18, 0);
      this.nameLabel.node.getComponent(UITransform)?.setContentSize(130, 32);
      this.nameLabel.fontSize = 23;
      this.nameLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }
    if (this.rankLabel?.node) {
      this.rankLabel.node.setPosition(-189, -22, 0);
      this.rankLabel.node.getComponent(UITransform)?.setContentSize(116, 26);
      this.rankLabel.fontSize = 18;
      this.rankLabel.color = new Color().fromHEX('#FAF6EC');
    }
    if (this.stoneLabel?.node) {
      this.stoneLabel.node.setPosition(8, 20, 0);
      this.stoneLabel.node.getComponent(UITransform)?.setContentSize(116, 30);
      this.stoneLabel.fontSize = 20;
    }
    if (this.powerLabel?.node) {
      this.powerLabel.node.setPosition(192, 20, 0);
      this.powerLabel.node.getComponent(UITransform)?.setContentSize(116, 30);
      this.powerLabel.fontSize = 20;
    }
    if (this.lifeLabel?.node) {
      this.lifeLabel.node.setPosition(8, -20, 0);
      this.lifeLabel.node.getComponent(UITransform)?.setContentSize(116, 30);
      this.lifeLabel.fontSize = 19;
    }
    if (this.bagLabel?.node) {
      this.bagLabel.node.setPosition(192, -20, 0);
      this.bagLabel.node.getComponent(UITransform)?.setContentSize(116, 30);
      this.bagLabel.fontSize = 19;
    }

    // 6. 让右下背包胶囊本身可点击（隐藏旧版重叠的独立「背包」文字按钮）
    if (this.bagButton?.node) {
      const bn = this.bagButton.node;
      bn.setPosition(172, -20, 0);
      bn.getComponent(UITransform)?.setContentSize(164, 38);
      const bsp = bn.getComponent(Sprite);
      if (bsp) {
        bsp.color = new Color(255, 255, 255, 255);
        bsp.spriteFrame = null;
        bsp.enabled = false;
      }
      const bLbl = bn.getChildByName(`${bn.name}Text`)?.getComponent(Label)
        ?? bn.children.find(c => c.getComponent(Label))?.getComponent(Label)
        ?? bn.getComponent(Label);
      if (bLbl) bLbl.string = '';
    }
  }

  private refreshHud(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const s = engine.state;
    if (this.avatarSprite && this.avatarSex !== s.sex) {
      this.avatarSex = s.sex;
      void CocosArtLoader.shared.apply(this.avatarSprite, s.sex === 'f' ? ART_PATHS.ROLE_FEMALE : ART_PATHS.ROLE_MALE);
    }
    if (this.nameLabel) this.nameLabel.string = s.name;
    if (this.rankLabel) this.rankLabel.string = engine.getRankName();
    if (this.stoneLabel) {
      this.stoneLabel.string = GameEngine.formatNumber(s.stone);
      this.stoneLabel.color = new Color().fromHEX(THEME_COLORS.GOLD);
    }
    if (this.powerLabel) {
      this.powerLabel.string = GameEngine.formatNumber(engine.getTotalPower());
      this.powerLabel.color = new Color().fromHEX(THEME_COLORS.JADE);
    }
    if (this.lifeLabel) {
      this.lifeLabel.string = Number.isFinite(s.lifeLeft) ? `${Math.floor(s.lifeLeft)}年` : '无尽';
      this.lifeLabel.color = new Color().fromHEX(
        engine.isLifeWarning() ? THEME_COLORS.CINNABAR : THEME_COLORS.INK_PRIMARY
      );
    }
    if (this.bagLabel) {
      this.bagLabel.string = `${s.bag.length}/${engine.getBagCapacity()}`;
      this.bagLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }
    if (this.bagButton) this.bagButton.interactable = !s.zuo;

    const explore = engine.getExploreView();
    const story = engine.getStoryView();
    const role = engine.getRoleView();
    if (this.exploreRedDot) this.exploreRedDot.active = explore.canPad;
    if (this.storyRedDot) this.storyRedDot.active = story.canClaim;
    if (this.roleRedDot) this.roleRedDot.active = role.npcUnread;
  }
}
