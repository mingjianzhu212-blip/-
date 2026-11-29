import { _decorator, Component, Label, Color } from 'cc';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { ExploreView } from './ExploreView';

const { ccclass, property } = _decorator;

/** 历练页：云渊秘境推进、气运机缘与最近 30 条奇遇日志的滚动摘要。 */
@ccclass('AdventurePanel')
export class AdventurePanel extends ExploreView {
  @property(Label) fortuneLabel: Label | null = null;
  @property(Label) adventureLogLabel: Label | null = null;

  protected override refresh(): void {
    super.refresh();
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getExploreView();
    if (this.fortuneLabel) {
      this.fortuneLabel.string = view.fortuneText;
      this.fortuneLabel.color = new Color().fromHEX(view.fortuneMult > 1 ? THEME_COLORS.GOLD : THEME_COLORS.INK_MUTE);
    }
    if (this.adventureLogLabel) {
      const recent = view.logs.slice(-8);
      this.adventureLogLabel.string = recent.length ? `奇遇见闻\n${recent.join('\n')}` : '奇遇见闻\n秘境寂静，尚未有奇遇留下。';
    }
  }
}
