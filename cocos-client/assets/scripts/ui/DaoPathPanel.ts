import { _decorator, Component, Button, Label, ProgressBar, Color } from 'cc';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { StoryView } from './StoryView';
import { PaperModalLayer } from './PaperModalLayer';

const { ccclass, property } = _decorator;

/** 仙途页：寿元、境界、五卷轮回录、转世留痕与回创角。 */
@ccclass('DaoPathPanel')
export class DaoPathPanel extends StoryView {
  @property(Label) rankLabel: Label | null = null;
  @property(ProgressBar) rankProgress: ProgressBar | null = null;
  @property(Label) historyLabel: Label | null = null;
  @property(Label) relicLabel: Label | null = null;
  @property(Button) backToCreationButton: Button | null = null;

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
