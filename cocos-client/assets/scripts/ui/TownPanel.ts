import { _decorator, Component, Sprite } from 'cc';
import { ART_PORTRAITS } from '../core/ArtRegistry';
import { CocosArtLoader } from './CocosArtLoader';
import { TownView } from './TownView';

const { ccclass, property } = _decorator;

/** 城镇页：清虚观背景、镇妖塔结算、坊市买卖与崔九立绘。 */
@ccclass('TownPanel')
export class TownPanel extends TownView {
  @property(Sprite) cuiJiuPortrait: Sprite | null = null;
  private portraitLoaded = false;

  protected override refresh(): void {
    super.refresh();
    if (this.cuiJiuPortrait && !this.portraitLoaded) {
      this.portraitLoaded = true;
      void CocosArtLoader.shared.apply(this.cuiJiuPortrait, ART_PORTRAITS.cuiJiu);
    }
  }
}
