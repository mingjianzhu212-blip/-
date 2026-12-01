import { _decorator, Component, Button, Graphics, Label, Node, ProgressBar, UITransform, Color } from 'cc';
import { HuntSystem } from '../core/HuntSystem';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { HuntBattleStage } from './HuntBattleStage';
import { applyAiryInkIconStyle, applyIconPillStyle } from './InkButtonSkin';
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
    // 彻底去掉底部无用「奇遇见闻」大段文本墙和多余标签，让云渊斗法台与山水留白成为主角
    const logNode = this.node.getChildByName('AdventureLogLabel');
    if (logNode) logNode.active = false;
    const oldLogCard = this.node.getChildByName('ExploreLogCard');
    if (oldLogCard) oldLogCard.active = false;
    const fortune = this.node.getChildByName('FortuneLabel');
    if (fortune) fortune.active = false;
    if (this.failBonusLabel?.node) this.failBonusLabel.node.active = false;

    if (this.summaryLabel?.node) this.summaryLabel.node.setPosition(0, 392, 0);
    const stageNode = this.node.getChildByName('HuntBattleStage');
    if (stageNode) stageNode.setPosition(0, 178, 0);
    if (this.huntLabel?.node) this.huntLabel.node.setPosition(0, 26, 0);
    if (this.huntProgress?.node) this.huntProgress.node.setPosition(0, -4, 0);

    // 主按钮精简为一对并排圆润主操作（开始/收剑）
    if (this.huntButton?.node) this.huntButton.node.setPosition(-128, -94, 0);
    if (this.stopHuntButton?.node) this.stopHuntButton.node.setPosition(128, -94, 0);
    applyIconPillStyle(this.huntButton?.node, ART_MANIFEST.ui.tabLilian, {
      fillHex: '#2B6E6E',
      borderHex: '#C6A86C',
      textHex: '#FAF6EC',
      width: 220,
      height: 58,
      iconSize: 38,
    });
    applyIconPillStyle(this.stopHuntButton?.node, ART_MANIFEST.ui.qishi, {
      fillHex: '#FAF6EC',
      borderHex: '#C6A86C',
      textHex: '#22201D',
      width: 220,
      height: 58,
      iconSize: 38,
    });

    // 三个辅助功能全部改为无框清雅小圆图标（彻底告别 5 个长方形按钮堆砌！）
    if (this.encounterButton?.node) {
      this.encounterButton.node.setPosition(-190, -252, 0);
      applyAiryInkIconStyle(this.encounterButton.node, ART_MANIFEST.ui.bldSecret, { iconSize: 60, labelText: '机缘' });
    }
    if (this.cycleTargetButton?.node) {
      this.cycleTargetButton.node.setPosition(0, -252, 0);
      applyAiryInkIconStyle(this.cycleTargetButton.node, ART_MANIFEST.ui.lingshou, { iconSize: 60, labelText: '换妖' });
    }
    if (this.padButton?.node) {
      this.padButton.node.setPosition(190, -252, 0);
      applyAiryInkIconStyle(this.padButton.node, ART_MANIFEST.ui.tabXiantu, { iconSize: 60, labelText: '垫刀' });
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
