import { _decorator, Component, Label, Color } from 'cc';
import { TOP_RANK } from '../data/GameConfigs';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { CaveView } from './CaveView';

const { ccclass, property } = _decorator;

/** 洞府页：在既有修炼闭环上补成功率与失败祝福展示。 */
@ccclass('CavePanel')
export class CavePanel extends CaveView {
  @property(Label) breakthroughChanceLabel: Label | null = null;

  protected override refresh(): void {
    super.refresh();
    const engine = GameApp.instance?.engine;
    if (!engine || !this.breakthroughChanceLabel) return;
    const chance = engine.getBreakthroughChance();
    this.breakthroughChanceLabel.string = `破境成功率 ${Math.round(chance * 100)}%`;
    this.breakthroughChanceLabel.color = new Color().fromHEX(chance >= 0.5 ? THEME_COLORS.GOLD : THEME_COLORS.CINNABAR);
    this.breakthroughChanceLabel.node.active = engine.state.rank < TOP_RANK && !engine.state.zuo;
  }
}
