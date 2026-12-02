import { _decorator, Component, Sprite } from 'cc';
import { ART_132, sf } from './ArtRegistry';
import { applySprite } from './AssetLoader';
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
      void applySprite(this.cuiJiuPortrait, sf(ART_132.portraits.cuijiu));
    }
  }
}
