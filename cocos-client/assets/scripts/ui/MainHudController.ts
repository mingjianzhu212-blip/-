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

    // 2. 极简清雅宣纸顶栏（去繁复双线框、去 4 个厚重胶囊框，仅留淡宣纸底 + 底部细墨金线）
    let hudBg = topBar.getChildByName('HudCompactBg');
    if (!hudBg) {
      hudBg = new Node('HudCompactBg');
      hudBg.layer = topBar.layer;
      hudBg.addComponent(UITransform).setContentSize(726, 92);
      topBar.addChild(hudBg);
      (hudBg as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
    }
    const g = hudBg.getComponent(Graphics) ?? hudBg.addComponent(Graphics);
    g.clear();
    g.fillColor = new Color(250, 246, 237, 232);
    g.roundRect(-362, -44, 724, 88, 16);
    g.fill();
    g.strokeColor = new Color(202, 186, 154, 145);
    g.lineWidth = 1.2;
    g.roundRect(-361.5, -43.5, 723, 87, 15.5);
    g.stroke();
    // 左侧头像外细金圆线（不用厚重铜环）
    g.strokeColor = new Color(192, 160, 102, 195);
    g.lineWidth = 1.8;
    g.circle(-310, 0, 32);
    g.stroke();
    // 中间一条极淡竖向分隔线，区分身份区与资源区
    g.strokeColor = new Color(198, 182, 152, 110);
    g.lineWidth = 1;
    g.moveTo(-124, -26);
    g.lineTo(-124, 26);
    g.stroke();

    // 3. 左侧高清近景圆形人物头像（紧裁脸部，清晰精致）
    const oldRing = topBar.getChildByName('HudAvatarRing');
    if (oldRing) oldRing.active = false;
    let avaNode = topBar.getChildByName('HudAvatarHero');
    if (!avaNode) {
      avaNode = new Node('HudAvatarHero');
      avaNode.layer = topBar.layer;
      topBar.addChild(avaNode);
    }
    const avaUi = avaNode.getComponent(UITransform) ?? avaNode.addComponent(UITransform);
    avaUi.setContentSize(60, 60);
    avaNode.setPosition(-310, 0, 0);
    this.avatarSprite = avaNode.getComponent(Sprite) ?? avaNode.addComponent(Sprite);
    this.avatarSprite.type = Sprite.Type.SIMPLE;
    if (sizeModeEnum?.CUSTOM !== undefined) {
      (this.avatarSprite as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
    }

    // 4. 四个统一青玉工笔风格图标（灵石晶簇 / 青玉飞剑 / 青玉太极 / 绣云乾坤袋）
    makeIcon('HudIconStone', ART_MANIFEST.ui.icStone, -78, 18, 28);
    makeIcon('HudIconPower', ART_MANIFEST.ui.icPower, 118, 18, 28);
    makeIcon('HudIconLife', ART_MANIFEST.ui.tabXiantu, -78, -19, 25);
    makeIcon('HudIconBag', ART_MANIFEST.ui.bag, 118, -19, 27);

    // 5. 舒展留白排布：道号 + 淡朱砂境界，右侧纯图标 + 纯数字
    if (this.nameLabel?.node) {
      this.nameLabel.node.setPosition(-202, 16, 0);
      this.nameLabel.node.getComponent(UITransform)?.setContentSize(136, 30);
      this.nameLabel.fontSize = 22;
      this.nameLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }
    if (this.rankLabel?.node) {
      this.rankLabel.node.setPosition(-202, -18, 0);
      this.rankLabel.node.getComponent(UITransform)?.setContentSize(136, 26);
      this.rankLabel.fontSize = 17;
      this.rankLabel.color = new Color().fromHEX(THEME_COLORS.CINNABAR);
    }
    if (this.stoneLabel?.node) {
      this.stoneLabel.node.setPosition(6, 18, 0);
      this.stoneLabel.node.getComponent(UITransform)?.setContentSize(128, 28);
      this.stoneLabel.fontSize = 20;
    }
    if (this.powerLabel?.node) {
      this.powerLabel.node.setPosition(202, 18, 0);
      this.powerLabel.node.getComponent(UITransform)?.setContentSize(128, 28);
      this.powerLabel.fontSize = 20;
    }
    if (this.lifeLabel?.node) {
      this.lifeLabel.node.setPosition(6, -19, 0);
      this.lifeLabel.node.getComponent(UITransform)?.setContentSize(128, 28);
      this.lifeLabel.fontSize = 19;
    }
    if (this.bagLabel?.node) {
      this.bagLabel.node.setPosition(202, -19, 0);
      this.bagLabel.node.getComponent(UITransform)?.setContentSize(128, 28);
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
      void applySprite(this.avatarSprite, s.sex === 'f' ? ART_MANIFEST.ui.avatarFemale : ART_MANIFEST.ui.avatarMale);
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
