import { _decorator, Component, Button, Label, Node, Color } from 'cc';
import { GameEngine } from '../core/GameEngine';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { applyIconPillStyle, applyScrollBannerStyle } from './InkButtonSkin';
import { PaperModalLayer } from './PaperModalLayer';

const { ccclass, property } = _decorator;

/**
 * 顶栏状态（道号/境界/寿元/灵石/战力）与底部红点控制器；页签激活由 TabBarController 负责。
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
  private styled = false;

  onEnable(): void {
    if (!this.styled) {
      this.styled = true;
      applyScrollBannerStyle(this.node);
      applyIconPillStyle(this.bagButton?.node, ART_MANIFEST.ui.bag, {
        fillHex: '#FCF7EA',
        borderHex: '#C6A468',
        textHex: '#22201D',
        width: 124,
        height: 40,
        iconSize: 28,
      });
    }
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

  private refreshHud(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const s = engine.state;
    if (this.nameLabel) {
      this.nameLabel.string = s.name;
      this.nameLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }
    if (this.rankLabel) {
      this.rankLabel.string = `【${engine.getRankName()}】`;
      this.rankLabel.color = new Color().fromHEX(THEME_COLORS.CINNABAR);
    }
    if (this.stoneLabel) {
      this.stoneLabel.string = `灵石 ${GameEngine.formatNumber(s.stone)}`;
      this.stoneLabel.color = new Color().fromHEX(THEME_COLORS.GOLD);
    }
    if (this.powerLabel) {
      this.powerLabel.string = `战力 ${GameEngine.formatNumber(engine.getTotalPower())}`;
      this.powerLabel.color = new Color().fromHEX(THEME_COLORS.JADE);
    }
    if (this.lifeLabel) {
      this.lifeLabel.string = Number.isFinite(s.lifeLeft) ? `寿 ${Math.floor(s.lifeLeft)}/${s.lifeMax}年` : '仙寿无尽';
      this.lifeLabel.color = new Color().fromHEX(
        engine.isLifeWarning() ? THEME_COLORS.CINNABAR : THEME_COLORS.INK_PRIMARY
      );
    }
    if (this.bagLabel) this.bagLabel.string = `袋 ${s.bag.length}/${engine.getBagCapacity()}`;
    if (this.bagButton) this.bagButton.interactable = !s.zuo;

    const explore = engine.getExploreView();
    const story = engine.getStoryView();
    const role = engine.getRoleView();
    if (this.exploreRedDot) this.exploreRedDot.active = explore.canPad;
    if (this.storyRedDot) this.storyRedDot.active = story.canClaim;
    if (this.roleRedDot) this.roleRedDot.active = role.npcUnread;
  }
}
