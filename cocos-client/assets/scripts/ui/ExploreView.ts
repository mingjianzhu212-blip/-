import { _decorator, Component, Button, Label, Node, ProgressBar, Color } from 'cc';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';

const { ccclass, property } = _decorator;

/** 云渊秘境：猎妖耗时、材料收益与炼气垫刀均由 GameEngine 状态驱动。 */
@ccclass('ExploreView')
export class ExploreView extends Component {
  @property(Label) summaryLabel: Label | null = null;
  @property(Label) failBonusLabel: Label | null = null;
  @property(Label) huntLabel: Label | null = null;
  @property(ProgressBar) huntProgress: ProgressBar | null = null;
  @property(Button) huntButton: Button | null = null;
  @property(Button) stopHuntButton: Button | null = null;
  @property(Button) padButton: Button | null = null;
  @property(Node) padRedDot: Node | null = null;

  private unsub: (() => void) | null = null;
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];

  onEnable(): void {
    this.unbindEvents();
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
    };
    bind(this.huntButton?.node, () => this.onClickHunt());
    bind(this.stopHuntButton?.node, () => this.onClickStopHunt());
    bind(this.padButton?.node, () => this.onClickPad());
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

  onClickHunt(): void { GameApp.instance?.engine.huntBeast(); }
  onClickStopHunt(): void { GameApp.instance?.engine.stopHunt(); }
  onClickPad(): void { GameApp.instance?.engine.padTribulationFail(); }

  protected refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getExploreView();
    if (this.summaryLabel) this.summaryLabel.string = view.summary;
    if (this.failBonusLabel) {
      this.failBonusLabel.string = `垫刀祝福 +${Math.round(view.failBonus * 100)}%`;
      this.failBonusLabel.color = new Color().fromHEX(view.failBonus > 0 ? THEME_COLORS.GOLD : THEME_COLORS.INK_MUTE);
    }
    if (this.huntLabel) this.huntLabel.string = view.huntText;
    if (this.huntProgress) this.huntProgress.progress = view.huntProgress;
    if (this.huntButton) this.huntButton.interactable = view.canHunt && !engine.state.huntBeast;
    if (this.stopHuntButton) this.stopHuntButton.interactable = !!engine.state.huntBeast && !engine.state.zuo;
    if (this.padButton) this.padButton.interactable = view.canPad;
    if (this.padRedDot) this.padRedDot.active = view.canPad;
  }
}
