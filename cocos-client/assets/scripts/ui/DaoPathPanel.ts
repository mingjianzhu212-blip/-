import { _decorator, Component, Button, Label, Node, ProgressBar, UITransform, Color } from 'cc';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { StoryView } from './StoryView';
import { PaperModalLayer } from './PaperModalLayer';

const { ccclass, property } = _decorator;

/** 仙途页：寿元、境界、五卷轮回录、转世留痕、问心洞天与回创角。 */
@ccclass('DaoPathPanel')
export class DaoPathPanel extends StoryView {
  @property(Label) rankLabel: Label | null = null;
  @property(ProgressBar) rankProgress: ProgressBar | null = null;
  @property(Label) historyLabel: Label | null = null;
  @property(Label) relicLabel: Label | null = null;
  @property(Button) backToCreationButton: Button | null = null;

  private backClickHandler: (() => void) | null = null;
  private sanctumBtnNode: Node | null = null;
  private sanctumClickHandler: (() => void) | null = null;

  override onEnable(): void {
    super.onEnable();
    if (this.backToCreationButton?.node) {
      this.backClickHandler = () => this.onClickBackToCreation();
      this.backToCreationButton.node.on(Button.EventType.CLICK, this.backClickHandler, this);
    }
    this.ensureSanctumButton();
  }

  override onDisable(): void {
    if (this.backToCreationButton?.node?.isValid && this.backClickHandler) {
      this.backToCreationButton.node.off(Button.EventType.CLICK, this.backClickHandler, this);
    }
    if (this.sanctumBtnNode?.isValid && this.sanctumClickHandler) {
      this.sanctumBtnNode.off(Button.EventType.CLICK, this.sanctumClickHandler, this);
    }
    this.backClickHandler = null;
    this.sanctumClickHandler = null;
    super.onDisable();
  }

  private ensureSanctumButton(): void {
    if (typeof UITransform !== 'function') return;
    let node = this.node.getChildByName?.('BtnDaoSanctum') ?? null;
    if (!node && typeof this.node.addChild === 'function') {
      node = new Node('BtnDaoSanctum');
      node.layer = this.node.layer;
      node.addComponent(UITransform).setContentSize(168, 46);
      node.setPosition(225, 415, 0);
      node.addComponent(Button);
      const lblNode = new Node('BtnDaoSanctumText');
      lblNode.layer = this.node.layer;
      lblNode.addComponent(UITransform).setContentSize(168, 46);
      const lbl = lblNode.addComponent(Label);
      lbl.string = '问心洞天';
      lbl.fontSize = 22;
      lbl.color = new Color().fromHEX(THEME_COLORS.JADE);
      node.addChild(lblNode);
      this.node.addChild(node);
    }
    if (node) {
      this.sanctumBtnNode = node;
      this.sanctumClickHandler = () => this.onClickDaoSanctum();
      node.on(Button.EventType.CLICK, this.sanctumClickHandler, this);
    }
  }

  onClickDaoSanctum(): void {
    PaperModalLayer.showMenu(notice => {
      const engine = GameApp.instance?.engine;
      if (!engine) return { title: '问心洞天谱', body: '', actions: [] };
      const s = engine.state;
      return {
        title: '照胆问心 · 五大洞天谱',
        body: engine.getDaoSanctumSummary(notice),
        actions: [
          { label: '照胆斩心魔', enabled: s.legacy.gens > 0 && !s.mirror.done, run: () => engine.challengeInnerDemon().message },
          { label: `青华洞天(${s.dt.qing}/3)`, enabled: true, run: () => engine.upgradeDongtian('qing').message },
          { label: `朱明洞天(${s.dt.zhu}/3)`, enabled: true, run: () => engine.upgradeDongtian('zhu').message },
          { label: `素灵洞天(${s.dt.su}/3)`, enabled: true, run: () => engine.upgradeDongtian('su').message },
          { label: `玄冥洞天(${s.dt.xuan}/3)`, enabled: true, run: () => engine.upgradeDongtian('xuan').message },
          { label: `黄庭洞天(${s.dt.huang}/3)`, enabled: true, run: () => engine.upgradeDongtian('huang').message },
        ],
      };
    });
  }

  onClickBackToCreation(): void {
    PaperModalLayer.showConfirm('重开仙途将清空当前存档，是否确认？', () => {
      GameApp.instance?.returnToCreation();
    });
  }

  protected override refresh(): void {
    super.refresh();
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getStoryView();
    if (this.rankLabel) this.rankLabel.string = view.rankText;
    if (this.rankProgress) this.rankProgress.progress = view.rankProgress;
    if (this.historyLabel) this.historyLabel.string = `前世留痕\n${view.historyText}`;
    if (this.relicLabel) {
      this.relicLabel.string = view.relicText;
      this.relicLabel.color = new Color().fromHEX(engine.state.legacy.relic ? THEME_COLORS.GOLD : THEME_COLORS.INK_MUTE);
    }
    if (this.backToCreationButton) this.backToCreationButton.interactable = true;
  }
}
