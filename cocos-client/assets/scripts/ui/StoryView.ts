import { _decorator, Component, Button, Label, Node, ProgressBar, Color } from 'cc';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';

const { ccclass, property } = _decorator;

/** 《断天门·五卷轮回录》：剧情领取、寿元、坐化与转世。 */
@ccclass('StoryView')
export class StoryView extends Component {
  @property(Label) storyLabel: Label | null = null;
  @property(Label) lifeLabel: Label | null = null;
  @property(Label) generationLabel: Label | null = null;
  @property(ProgressBar) lifeProgress: ProgressBar | null = null;
  @property(Button) claimButton: Button | null = null;
  @property(Button) sitOutButton: Button | null = null;
  @property(Button) reincarnateButton: Button | null = null;
  @property(Node) storyRedDot: Node | null = null;

  private unsub: (() => void) | null = null;
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];

  onEnable(): void {
    this.unbindEvents();
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
    };
    bind(this.claimButton?.node, () => this.onClickClaim());
    bind(this.sitOutButton?.node, () => this.onClickSitOut());
    bind(this.reincarnateButton?.node, () => this.onClickReincarnate());
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    this.unsub = engine.bus.on('state:changed', () => this.refresh());
    this.refresh();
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
  }

  onClickClaim(): void { GameApp.instance?.engine.claimStory(); }
  onClickSitOut(): void { GameApp.instance?.engine.sitOut(); }
  onClickReincarnate(): void { GameApp.instance?.engine.reincarnate(); }

  protected refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getStoryView();
    if (this.storyLabel) this.storyLabel.string = view.text;
    if (this.lifeLabel) {
      this.lifeLabel.string = view.lifeText;
      this.lifeLabel.color = new Color().fromHEX(view.lowLife ? THEME_COLORS.CINNABAR : THEME_COLORS.INK_PRIMARY);
    }
    if (this.generationLabel) this.generationLabel.string = `第 ${view.generation} 世 · 道韵 ${view.dao}`;
    if (this.lifeProgress) this.lifeProgress.progress = view.lifeProgress;
    if (this.claimButton) {
      this.claimButton.interactable = view.canClaim;
      const label = this.claimButton.node.getComponent(Label);
      if (label) label.string = view.claimText;
    }
    if (this.sitOutButton) this.sitOutButton.interactable = view.canSitOut;
    if (this.reincarnateButton) this.reincarnateButton.interactable = view.canReincarnate;
    if (this.storyRedDot) this.storyRedDot.active = view.canClaim;
  }
}
