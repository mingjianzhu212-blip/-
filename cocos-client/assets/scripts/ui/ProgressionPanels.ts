import { _decorator, Component, Label } from 'cc';
import { NPC_PROFILES, STORY_CHAPTERS, STORY_NODES } from '../data/StoryConfig';
import { reincarnate } from '../core/CultivationEngine';
import { StateStore } from '../core/StateStore';

const { ccclass, property } = _decorator;

/**
 * 历练（云渊秘境）、仙途（五卷轮回录与坐化转世）、人物（识人录）统一面板控制器
 */
@ccclass('ProgressionPanels')
export class ProgressionPanels extends Component {
  @property(Label) storySummaryLabel: Label | null = null;
  @property(Label) npcRosterLabel: Label | null = null;
  @property(Label) statusToastLabel: Label | null = null;

  private store!: StateStore;

  public bindStore(store: StateStore): void {
    this.store = store;
    this.store.subscribe(() => this.refresh());
    this.refresh();
  }

  public onExploreYunyuan(): void {
    this.store.state.secLayers += 1;
    this.store.state.arenaWins += 1;
    this.store.state.stone += 35;
    this.store.state.wisdom += 25;
    if (this.statusToastLabel) {
      this.statusToastLabel.string = `云渊秘境探至第 ${this.store.state.secLayers} 层：灵石 +35，悟性 +25`;
    }
    this.store.notify();
  }

  public onReincarnate(): void {
    const res = reincarnate(this.store.state);
    if (this.statusToastLabel) {
      this.statusToastLabel.string = `坐化转世！开启第 ${res.newGen} 世，留存道韵 +${res.gainedDao}`;
    }
    this.store.notify();
  }

  private refresh(): void {
    if (this.storySummaryLabel) {
      const ch1Count = STORY_NODES.filter((n) => n.chapter === 1).length;
      this.storySummaryLabel.string = `${STORY_CHAPTERS[1]}（共 ${STORY_NODES.length} 卷节点，第一章 ${ch1Count} 节）`;
    }
    if (this.npcRosterLabel) {
      this.npcRosterLabel.string = NPC_PROFILES.map((n) => `${n.name} · ${n.title}`).join('\n');
    }
  }
}
