import { _decorator, Component, Button, Graphics, Label, Node, ProgressBar, UITransform, Color } from 'cc';
import { HuntSystem } from '../core/HuntSystem';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { HuntBattleStage } from './HuntBattleStage';
import { applyIconPillStyle } from './InkButtonSkin';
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
  private battleStage: HuntBattleStage | null = null;
  private styled = false;

  onEnable(): void {
    this.unbindEvents();
    this.ensureBattleStage();
    this.ensureEncounterButton();
    this.applyExploreSkins();
    this.scheduleOnce?.(() => {
      this.styled = false;
      this.applyExploreSkins();
    }, 0);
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

  private ensureBattleStage(): void {
    if (this.battleStage?.isValid || typeof UITransform !== 'function') return;
    let stageNode = this.node.getChildByName('HuntBattleStage');
    if (!stageNode) {
      stageNode = new Node('HuntBattleStage');
      stageNode.layer = this.node.layer;
      stageNode.setPosition(0, 215, 0);
      this.node.addChild(stageNode);
      const bgIdx = this.node.children.findIndex(c => c.name === 'BG');
      (stageNode as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(bgIdx >= 0 ? bgIdx + 1 : 1);
    }
    this.battleStage = stageNode.getComponent(HuntBattleStage) ?? stageNode.addComponent(HuntBattleStage);
    this.battleStage.buildStage();
  }

  private applyExploreSkins(): void {
    if (this.styled || typeof UITransform !== 'function') return;
    this.styled = true;
    // 顶部概要与进度重新排布，给中央实时剑气斗法台留出 C 位
    const fortune = this.node.getChildByName('FortuneLabel');
    if (fortune) fortune.setPosition(0, 410, 0);
    if (this.summaryLabel?.node) this.summaryLabel.node.setPosition(0, 368, 0);
    if (this.huntLabel?.node) this.huntLabel.node.setPosition(0, 74, 0);
    if (this.huntProgress?.node) this.huntProgress.node.setPosition(0, 46, 0);

    if (this.huntButton?.node) this.huntButton.node.setPosition(-138, -8, 0);
    if (this.stopHuntButton?.node) this.stopHuntButton.node.setPosition(138, -8, 0);
    applyIconPillStyle(this.huntButton?.node, ART_MANIFEST.ui.tabLilian, {
      fillHex: '#246668',
      borderHex: '#D4A84E',
      textHex: '#FAF6EC',
      width: 244,
      height: 60,
      iconSize: 40,
    });
    applyIconPillStyle(this.stopHuntButton?.node, ART_MANIFEST.ui.qishi, {
      fillHex: '#FCF7EA',
      borderHex: '#C6A468',
      textHex: '#22201D',
      width: 244,
      height: 60,
      iconSize: 40,
    });
    if (this.padButton?.node) this.padButton.node.setPosition(0, -78, 0);
    applyIconPillStyle(this.padButton?.node, ART_MANIFEST.ui.tabXiantu, {
      fillHex: '#A62D26',
      borderHex: '#E0B866',
      textHex: '#FAF6EC',
      width: 440,
      height: 58,
      iconSize: 40,
    });
    if (this.encounterButton?.node) this.encounterButton.node.setPosition(-138, -144, 0);
    if (this.cycleTargetButton?.node) this.cycleTargetButton.node.setPosition(138, -144, 0);
    applyIconPillStyle(this.encounterButton?.node, ART_MANIFEST.ui.bldSecret, {
      fillHex: '#FCF7EA',
      borderHex: '#287577',
      textHex: '#236E7B',
      width: 244,
      height: 52,
      iconSize: 36,
    });
    applyIconPillStyle(this.cycleTargetButton?.node, ART_MANIFEST.ui.lingshou, {
      fillHex: '#FCF7EA',
      borderHex: '#C6A468',
      textHex: '#8C5E1F',
      width: 244,
      height: 52,
      iconSize: 36,
    });
    if (this.failBonusLabel?.node) {
      this.failBonusLabel.node.setPosition(0, -186, 0);
    }

    // 底部奇遇见闻：铺一层半透宣纸卷轴底卡，告别浮在山水上的散乱文字
    const logNode = this.node.getChildByName('AdventureLogLabel');
    if (logNode && typeof Graphics === 'function') {
      logNode.setPosition(0, -308, 0);
      let card = this.node.getChildByName('ExploreLogCard');
      if (!card) {
        card = new Node('ExploreLogCard');
        card.layer = this.node.layer;
        card.addComponent(UITransform).setContentSize(672, 184);
        this.node.addChild(card);
        const logIdx = this.node.children.indexOf(logNode);
        if (logIdx >= 0) (card as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(logIdx);
      }
      card.setPosition(0, -308, 0);
      const g = card.getComponent(Graphics) ?? card.addComponent(Graphics);
      g.clear();
      g.fillColor = new Color(252, 248, 238, 224);
      g.roundRect(-336, -92, 672, 184, 14);
      g.fill();
      g.strokeColor = new Color(198, 164, 104, 180);
      g.lineWidth = 1.8;
      g.roundRect(-335, -91, 670, 182, 13);
      g.stroke();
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
    const activeBeastId = engine.state.huntBeast
      || HuntSystem.strongest(engine.state, engine.getTotalPower())?.id
      || 'wolf';
    this.battleStage?.syncState({
      sex: engine.state.sex,
      beastId: activeBeastId,
      hunting: !!engine.state.huntBeast,
      progress: view.huntProgress,
      power: engine.getTotalPower(),
    });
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
