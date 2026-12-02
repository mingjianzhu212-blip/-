import { _decorator, Button, Component, Label, Node, Sprite } from 'cc';
import { ASSET_PATHS } from '../data/AssetPaths';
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
  private eventsBound = false;

  private findNode(root: Node, name: string): Node | null {
    if (root.name === name) return root;
    for (const c of root.children) {
      const hit = this.findNode(c, name);
      if (hit) return hit;
    }
    return null;
  }

  public bindStore(store: StateStore): void {
    this.store = store;
    void ArtLoader.applySprite(this.cuijiuPortrait, ASSET_PATHS.portrait_npc_cuijiu);
    void ArtLoader.applySprite(this.shenbeiPortrait, ASSET_PATHS.portrait_npc_shenbei);
    for (const bName of ['BtnChallengeTower', 'BtnSignStele']) {
      const sp = this.findNode(this.node, bName)?.getComponent(Sprite);
      if (sp) void ArtLoader.applySprite(sp, ASSET_PATHS.ui_btn_celadon);
    }
    if (!this.eventsBound) {
      this.eventsBound = true;
      this.findNode(this.node, 'BtnChallengeTower')?.on(Button.EventType.CLICK, () => this.onClickChallengeTower(), this);
      this.findNode(this.node, 'BtnSignStele')?.on(Button.EventType.CLICK, () => this.onClickSignStele(), this);
    }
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
