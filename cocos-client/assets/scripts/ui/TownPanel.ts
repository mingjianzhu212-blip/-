import { _decorator, Component, Label, Sprite } from 'cc';
import { ART_PORTRAITS } from '../data/AssetPaths';
import { challengeTowerFloor } from '../core/CultivationEngine';
import { advanceGuide } from '../core/GuideEngine';
import { StateStore } from '../core/StateStore';
import { ArtLoader } from './ArtLoader';

const { ccclass, property } = _decorator;

/**
 * 清虚观仙镇控制器：镇妖塔（崔九）、问道古碑（沈碑）、藏经阁、坊市
 */
@ccclass('TownPanel')
export class TownPanel extends Component {
  @property(Sprite) cuijiuPortrait: Sprite | null = null;
  @property(Sprite) shenbeiPortrait: Sprite | null = null;
  @property(Label) towerProgressLabel: Label | null = null;
  @property(Label) townToastLabel: Label | null = null;

  private store!: StateStore;

  public bindStore(store: StateStore): void {
    this.store = store;
    void ArtLoader.applySprite(this.cuijiuPortrait, ART_PORTRAITS.npc_cuijiu);
    void ArtLoader.applySprite(this.shenbeiPortrait, ART_PORTRAITS.npc_shenbei);
    this.store.subscribe(() => this.refresh());
    this.refresh();
  }

  public onClickChallengeTower(): void {
    const res = challengeTowerFloor(this.store.state);
    if (res.victory) advanceGuide(this.store.state, 'tower_win');
    if (this.townToastLabel) this.townToastLabel.string = res.message;
    this.store.notify();
  }

  public onClickSignStele(): void {
    this.store.state.steleMet = true;
    advanceGuide(this.store.state, 'stele_sign');
    if (this.townToastLabel) {
      this.townToastLabel.string = `已在问道古碑刻下道号【${this.store.state.name}】，沈碑抬眼望了你一眼。`;
    }
    this.store.notify();
  }

  private refresh(): void {
    if (this.towerProgressLabel) {
      this.towerProgressLabel.string = `镇妖塔当前最高：第 ${this.store.state.towerMax} 层`;
    }
  }
}
