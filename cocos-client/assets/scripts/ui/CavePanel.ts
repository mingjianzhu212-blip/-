import { _decorator, Button, Component, Label, Node, ProgressBar, Sprite } from 'cc';
import { ART_ICONS, ART_PORTRAITS, ART_UI } from '../data/AssetPaths';
import {
  attemptBreakthrough,
  calcBreakChance,
  consumePillForExp,
  harvestOrPlantPlot,
  meditateOnce,
  refineBreakPill,
} from '../core/CultivationEngine';
import { advanceGuide } from '../core/GuideEngine';
import { StateStore } from '../core/StateStore';
import { ArtLoader } from './ArtLoader';

const { ccclass, property } = _decorator;

/**
 * 洞府页控制器：吐纳打坐、朱砂破境大印、灵田、丹房、储物袋服丹
 */
@ccclass('CavePanel')
export class CavePanel extends Component {
  @property(Sprite) meditateSprite: Sprite | null = null;
  @property(ProgressBar) expBar: ProgressBar | null = null;
  @property(Label) expLabel: Label | null = null;
  @property(Label) breakChanceLabel: Label | null = null;
  @property(Label) toastLabel: Label | null = null;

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
    this.skinAndBindControls();
    this.store.subscribe(() => this.refresh());
    this.refresh();
  }

  private skinAndBindControls(): void {
    const skins: Array<[string, string]> = [
      ['BtnBreakSeal', ART_UI.jadeMedallion],
      ['BtnSit', ART_UI.facilityLingtian],
      ['BtnPlot0', ART_UI.facilityLingtian],
      ['BtnPlot1', ART_UI.facilityLingtian],
      ['BtnPlot2', ART_UI.facilityLingtian],
      ['BtnRefinePill', ART_UI.facilityDanfang],
      ['BtnEatPill', ART_ICONS.bag],
    ];
    for (const [bName, art] of skins) {
      const sp = this.findNode(this.node, bName)?.getComponent(Sprite);
      if (sp) void ArtLoader.applySprite(sp, art);
    }
    if (this.eventsBound) return;
    this.eventsBound = true;
    const bind = (name: string, fn: () => void): void => {
      const n = this.findNode(this.node, name);
      if (n) n.on(Button.EventType.CLICK, fn, this);
    };
    bind('BtnBreakSeal', () => this.onClickBreak(true));
    bind('BtnSit', () => this.onClickSit());
    bind('BtnPlot0', () => this.onClickPlot(0));
    bind('BtnPlot1', () => this.onClickPlot(1));
    bind('BtnPlot2', () => this.onClickPlot(2));
    bind('BtnRefinePill', () => this.onClickRefinePill());
    bind('BtnEatPill', () => this.onClickEatPill());
  }

  public onClickSit(): void {
    const gain = meditateOnce(this.store.state);
    advanceGuide(this.store.state, 'sit');
    this.setToast(`吐纳引气 +${gain} 修为`);
    this.store.notify();
  }

  public onClickBreak(usePillOrEvent: boolean | unknown = false, customData?: string): void {
    const usePill = typeof customData === 'string' ? customData === 'true' : Boolean(usePillOrEvent);
    const res = attemptBreakthrough(this.store.state, usePill);
    if (res.success) advanceGuide(this.store.state, 'break');
    this.setToast(res.message);
    this.store.notify();
  }

  public onClickPlot(slotOrEvent: number | unknown, customData?: string): void {
    const slotIndex = typeof customData === 'string' && customData !== '' ? Number(customData) : Number(slotOrEvent);
    const res = harvestOrPlantPlot(this.store.state, slotIndex);
    if (res.action === 'harvest') {
      advanceGuide(this.store.state, 'harvest');
      this.setToast(`收获青灵草 +${res.gainedHerb}`);
    } else {
      this.setToast('已播下青灵草灵种');
    }
    this.store.notify();
  }

  public onClickRefinePill(): void {
    const res = refineBreakPill(this.store.state);
    this.setToast(res.message);
    this.store.notify();
  }

  public onClickEatPill(): void {
    const res = consumePillForExp(this.store.state);
    if (res.ok) {
      advanceGuide(this.store.state, 'eat_pill');
      this.setToast(`服食破境丹，修为 +${res.gainedExp}`);
      this.store.notify();
    } else {
      this.setToast('储物袋暂无破境丹');
    }
  }

  private setToast(msg: string): void {
    if (this.toastLabel) this.toastLabel.string = msg;
  }

  private refresh(): void {
    const s = this.store.state;
    const key = s.sex === 'm' ? ART_PORTRAITS.m_meditate : ART_PORTRAITS.f_meditate;
    void ArtLoader.applySprite(this.meditateSprite, key);
    if (this.expBar) this.expBar.progress = Math.min(1, s.exp / Math.max(1, s.need));
    if (this.expLabel) this.expLabel.string = `丹田 ${Math.floor(s.exp)} / ${s.need}`;
    if (this.breakChanceLabel) {
      const pct = Math.round(calcBreakChance(s, s.dan > 0) * 100);
      this.breakChanceLabel.string = `破境成功率 ${pct}%（垫刀 +${Math.round(s.failBonus * 100)}%）`;
    }
  }
}
