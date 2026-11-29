import { _decorator, Component, Label, Sprite } from 'cc';
import { ART_PORTRAITS } from '../core/ArtRegistry';
import { GameApp } from './GameApp';
import { CocosArtLoader } from './CocosArtLoader';
import { RoleView } from './RoleView';

const { ccclass, property } = _decorator;

/** 人物页：主角立绘、道途、四维资质、命格与识人录。 */
@ccclass('CharacterPanel')
export class CharacterPanel extends RoleView {
  @property(Sprite) heroPortrait: Sprite | null = null;
  @property(Label) aptitudeLabel: Label | null = null;
  @property(Label) fateLabel: Label | null = null;
  private portraitKey = '';

  protected override refresh(): void {
    super.refresh();
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getRoleView();
    if (this.aptitudeLabel) this.aptitudeLabel.string = view.aptitudeText;
    if (this.fateLabel) this.fateLabel.string = `当前命格\n${view.fateText}`;
    if (this.heroPortrait) {
      const key = engine.state.sex === 'f' ? ART_PORTRAITS.female : ART_PORTRAITS.male;
      if (this.portraitKey !== key) {
        this.portraitKey = key;
        void CocosArtLoader.shared.apply(this.heroPortrait, key);
      }
    }
  }
}
