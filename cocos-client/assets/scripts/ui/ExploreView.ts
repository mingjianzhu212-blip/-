import { _decorator, Component, Button, Label, Node, ProgressBar, UITransform, Color } from 'cc';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { InkMotion } from './InkMotion';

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
  private encounterButton: Button | null = null;
  private cycleTargetButton: Button | null = null;

  onEnable(): void {
    this.unbindEvents();
    this.ensureEncounterButton();
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
    };
    bind(this.huntButton?.node, () => this.onClickHunt());
    bind(this.stopHuntButton?.node, () => this.onClickStopHunt());
    bind(this.padButton?.node, () => this.onClickPad());
    bind(this.encounterButton?.node, () => this.onClickEncounter());
    bind(this.cycleTargetButton?.node, () => this.onClickCycleTarget());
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
  onClickEncounter(): void {
    GameApp.instance?.engine.exploreEncounter();
  }
  onClickCycleTarget(): void {
    GameApp.instance?.engine.cycleHuntTarget();
  }

  private ensureEncounterButton(): void {
    const makeSubBtn = (name: string, text: string, x: number, color: string): Button => {
      let node = this.node.getChildByName(name);
      if (!node) {
        node = new Node(name);
        node.layer = this.node.layer;
        node.addComponent(UITransform).setContentSize(210, 50);
        node.setPosition(x, -78, 0);
        const btn = node.addComponent(Button);
        const lblNode = new Node(`${name}Text`);
        lblNode.layer = this.node.layer;
        lblNode.addComponent(UITransform).setContentSize(210, 50);
        const lbl = lblNode.addComponent(Label);
        lbl.string = text;
        lbl.fontSize = 21;
        lbl.color = new Color().fromHEX(color);
        node.addChild(lblNode);
        this.node.addChild(node);
        InkMotion.bindPressScale(node);
        return btn;
      }
      node.setPosition(x, -78, 0);
      return node.getComponent(Button) ?? node.addComponent(Button);
    };
    if (!this.encounterButton) {
      this.encounterButton = makeSubBtn('BtnSeekEncounter', '寻访山水机缘', -130, THEME_COLORS.JADE);
    }
    if (!this.cycleTargetButton) {
      this.cycleTargetButton = makeSubBtn('BtnCycleHuntTarget', '切换狩猎妖兽', 130, THEME_COLORS.GOLD);
    }
  }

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
