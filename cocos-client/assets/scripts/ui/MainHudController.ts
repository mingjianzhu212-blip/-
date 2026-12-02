import { _decorator, Component, Button, Label, Node, Sprite, UITransform, Color } from 'cc';
import { GameEngine } from '../core/GameEngine';
import { ART_132, sf } from './ArtRegistry';
import { applySprite } from './AssetLoader';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { PaperModalLayer } from './PaperModalLayer';
import { PACK_COLORS, setCustomSprite, setSlicedSprite } from './SubViewKit';
import { XianxiaFontManager } from './XianxiaFontManager';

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
    if (this.styled || typeof UITransform !== 'function') return;
    this.styled = true;

    const topBar = this.nameLabel?.node?.parent ?? this.node;
    if (topBar !== this.node) {
      topBar.setPosition(0, 588, 0);
      if (topBar.parent) {
        const idx = Math.max(0, topBar.parent.children.length - 1);
        (topBar as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(idx);
      }
    }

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
      n.setPosition(x, y, 0);
      return setCustomSprite(n, art, sz, sz);
    };

    // 2. 新版宣纸横幅底座（ui_banner_scroll 九宫格，严禁 Graphics）
    let hudBg = topBar.getChildByName('HudCompactBg');
    if (!hudBg) {
      hudBg = new Node('HudCompactBg');
      hudBg.layer = topBar.layer;
      topBar.addChild(hudBg);
      (hudBg as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
    }
    setSlicedSprite(hudBg, ART_132.ui.bannerScroll, 730, 96);

    // 3. 左侧主角立绘头像 + 青铜玉佩头像框（ui_avatar_ring）
    let avaNode = topBar.getChildByName('HudAvatarHero');
    if (!avaNode) {
      avaNode = new Node('HudAvatarHero');
      avaNode.layer = topBar.layer;
      topBar.addChild(avaNode);
    }
    avaNode.setPosition(-310, 0, 0);
    this.avatarSprite = avaNode.getComponent(Sprite) ?? avaNode.addComponent(Sprite);
    (avaNode.getComponent(UITransform) ?? avaNode.addComponent(UITransform)).setContentSize(58, 58);
    this.avatarSprite.type = Sprite.Type.SIMPLE;
    if (sizeModeEnum?.CUSTOM !== undefined) {
      (this.avatarSprite as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
    }

    let ringNode = topBar.getChildByName('HudAvatarRing');
    if (!ringNode) {
      ringNode = new Node('HudAvatarRing');
      ringNode.layer = topBar.layer;
      topBar.addChild(ringNode);
    }
    ringNode.active = true;
    ringNode.setPosition(-310, 0, 0);
    setCustomSprite(ringNode, ART_132.ui.avatarRing, 76, 76);

    // 4. 四大资源/属性使用新版 132 资产图集图标
    makeIcon('HudIconStone', ART_132.pillsHerbs.matLingshi, -88, 18, 28);
    makeIcon('HudIconPower', ART_132.skillsArts.sklJianqizhan, 110, 18, 28);
    makeIcon('HudIconLife', ART_132.ui.statLifespan, -88, -19, 26);
    makeIcon('HudIconBag', ART_132.navBuildings.sysBag, 110, -19, 28);

    const makeMicroTag = (name: string, text: string, x: number, y: number): void => {
      let n = topBar.getChildByName(name);
      if (!n) {
        n = new Node(name);
        n.layer = topBar.layer;
        topBar.addChild(n);
      }
      (n.getComponent(UITransform) ?? n.addComponent(UITransform)).setContentSize(42, 20);
      n.setPosition(x, y, 0);
      const lbl = n.getComponent(Label) ?? n.addComponent(Label);
      lbl.string = text;
      lbl.fontSize = 13;
      lbl.color = new Color().fromHEX(PACK_COLORS.INK_SUB);
      XianxiaFontManager.applyToLabel(lbl);
    };
    makeMicroTag('HudTagStone', '灵石', -52, 18);
    makeMicroTag('HudTagPower', '战力', 146, 18);
    makeMicroTag('HudTagLife', '寿元', -52, -19);
    makeMicroTag('HudTagBag', '储物', 146, -19);

    if (this.nameLabel?.node) {
      this.nameLabel.node.setPosition(-202, 16, 0);
      this.nameLabel.node.getComponent(UITransform)?.setContentSize(136, 30);
      this.nameLabel.fontSize = 21;
      this.nameLabel.color = new Color().fromHEX(PACK_COLORS.INK);
      XianxiaFontManager.applyToLabel(this.nameLabel);
    }
    if (this.rankLabel?.node) {
      this.rankLabel.node.setPosition(-202, -18, 0);
      this.rankLabel.node.getComponent(UITransform)?.setContentSize(136, 26);
      this.rankLabel.fontSize = 16;
      this.rankLabel.color = new Color().fromHEX(PACK_COLORS.CINNABAR);
      XianxiaFontManager.applyToLabel(this.rankLabel);
    }
    if (this.stoneLabel?.node) {
      this.stoneLabel.node.setPosition(24, 18, 0);
      this.stoneLabel.node.getComponent(UITransform)?.setContentSize(112, 28);
      this.stoneLabel.fontSize = 19;
    }
    if (this.powerLabel?.node) {
      this.powerLabel.node.setPosition(222, 18, 0);
      this.powerLabel.node.getComponent(UITransform)?.setContentSize(112, 28);
      this.powerLabel.fontSize = 19;
    }
    if (this.lifeLabel?.node) {
      this.lifeLabel.node.setPosition(24, -19, 0);
      this.lifeLabel.node.getComponent(UITransform)?.setContentSize(112, 28);
      this.lifeLabel.fontSize = 18;
    }
    if (this.bagLabel?.node) {
      this.bagLabel.node.setPosition(222, -19, 0);
      this.bagLabel.node.getComponent(UITransform)?.setContentSize(112, 28);
      this.bagLabel.fontSize = 18;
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
      void applySprite(this.avatarSprite, s.sex === 'f' ? sf(ART_132.portraits.female) : sf(ART_132.portraits.male));
    }
    if (this.nameLabel) this.nameLabel.string = s.name;
    if (this.rankLabel) this.rankLabel.string = engine.getRankName();
    if (this.stoneLabel) {
      this.stoneLabel.string = GameEngine.formatNumber(s.stone);
      this.stoneLabel.color = new Color().fromHEX(PACK_COLORS.GOLD);
    }
    if (this.powerLabel) {
      this.powerLabel.string = GameEngine.formatNumber(engine.getTotalPower());
      this.powerLabel.color = new Color().fromHEX(PACK_COLORS.CELADON);
    }
    if (this.lifeLabel) {
      this.lifeLabel.string = Number.isFinite(s.lifeLeft) ? `${Math.floor(s.lifeLeft)}年` : '无尽';
      this.lifeLabel.color = new Color().fromHEX(
        engine.isLifeWarning() ? PACK_COLORS.CINNABAR : PACK_COLORS.INK
      );
    }
    if (this.bagLabel) {
      this.bagLabel.string = `${s.bag.length}/${engine.getBagCapacity()}`;
      this.bagLabel.color = new Color().fromHEX(PACK_COLORS.INK);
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
