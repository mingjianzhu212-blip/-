import { _decorator, Button, Component, Label, Node, Sprite, sys } from 'cc';
import { ART_BG, ART_PORTRAITS, ART_UI } from '../data/AssetPaths';
import { RANKS } from '../data/CultivationConfig';
import { TabId } from '../data/GameTypes';
import { calcCombatPower, tickCultivation } from '../core/CultivationEngine';
import { advanceGuide, getCurrentGuideStep } from '../core/GuideEngine';
import { StateStore } from '../core/StateStore';
import { ArtLoader } from './ArtLoader';
import { CavePanel } from './CavePanel';
import { CreationScene } from './CreationScene';
import { ProgressionPanels } from './ProgressionPanels';
import { TownPanel } from './TownPanel';

const { ccclass, property } = _decorator;

/**
 * 主界面总控：顶栏修为/灵石/寿元 + 太虚八步引导浮层 + 五大模块底栏切换
 */
@ccclass('MainGameController')
export class MainGameController extends Component {
  @property(CreationScene) creationScene: CreationScene | null = null;
  @property(CavePanel) cavePanel: CavePanel | null = null;
  @property(TownPanel) townPanel: TownPanel | null = null;
  @property(ProgressionPanels) progressionPanels: ProgressionPanels | null = null;
  @property(Node) mainHudRoot: Node | null = null;
  @property(Sprite) sceneBg: Sprite | null = null;
  @property(Sprite) navDockBg: Sprite | null = null;
  @property(Label) nameRankLabel: Label | null = null;
  @property(Label) resourceLabel: Label | null = null;
  @property(Node) guideBarNode: Node | null = null;
  @property(Sprite) guidePortrait: Sprite | null = null;
  @property(Label) guideWhoLabel: Label | null = null;
  @property(Label) guideTextLabel: Label | null = null;
  @property(Node) cavePanelNode: Node | null = null;
  @property(Node) townPanelNode: Node | null = null;
  @property(Node) explorePanelNode: Node | null = null;
  @property(Node) storyPanelNode: Node | null = null;
  @property(Node) rolePanelNode: Node | null = null;

  public store!: StateStore;

  protected onLoad(): void {
    this.store = new StateStore(sys.localStorage);
    this.store.subscribe(() => this.refreshAll());
    void ArtLoader.applySprite(this.navDockBg, ART_UI.navDock);
    void ArtLoader.applySprite(this.guidePortrait, ART_PORTRAITS.npc_taixu);

    if (this.creationScene) {
      this.creationScene.bindStore(this.store);
      this.creationScene.node.active = !this.store.state.created;
    }
    this.cavePanel?.bindStore(this.store);
    this.townPanel?.bindStore(this.store);
    this.progressionPanels?.bindStore(this.store);
    if (this.mainHudRoot) {
      this.mainHudRoot.active = this.store.state.created;
      const topSp = this.mainHudRoot.getChildByName('TopHudBar')?.getComponent(Sprite);
      if (topSp) void ArtLoader.applySprite(topSp, ART_UI.scrollBanner);
      const guideSp = this.guideBarNode?.getComponent(Sprite);
      if (guideSp) void ArtLoader.applySprite(guideSp, ART_UI.scrollBanner);
      this.guideBarNode?.on(Button.EventType.CLICK, () => this.onGuideBarClick(), this);
      const nav = this.mainHudRoot.getChildByName('BottomNavDock');
      const tabs: Array<[string, TabId, string]> = [
        ['TabCave', 'cave', ART_UI.navDongfu],
        ['TabTown', 'town', ART_UI.navChengzhen],
        ['TabExplore', 'explore', ART_UI.navLilian],
        ['TabStory', 'story', ART_UI.navXiantu],
        ['TabRole', 'role', ART_UI.navDongfu],
      ];
      for (const [nName, tid, art] of tabs) {
        const tn = nav?.getChildByName(nName);
        if (tn) {
          const sp = tn.getComponent(Sprite);
          if (sp) void ArtLoader.applySprite(sp, art);
          tn.on(Button.EventType.CLICK, () => this.switchTab(tid), this);
        }
      }
    }
    this.refreshAll();
  }

  protected update(dt: number): void {
    if (!this.store?.state.created) return;
    tickCultivation(this.store.state, dt);
    this.refreshTopHud();
  }

  public switchTab(tabOrEvent: TabId | unknown, customData?: string): void {
    const tab = (typeof customData === 'string' && customData ? customData : tabOrEvent) as TabId;
    this.store.state.curTab = tab;
    this.store.notify();
  }

  public onGuideBarClick(): void {
    if (advanceGuide(this.store.state, 'bar_click')) {
      this.store.notify();
    }
  }

  private refreshAll(): void {
    const s = this.store.state;
    this.refreshTopHud();

    const bgMap: Record<TabId, string> = {
      cave: ART_BG.caveCultivation,
      town: ART_BG.townQingxu,
      explore: ART_BG.exploreYunyuan,
      story: ART_BG.storyReincarnation,
      role: ART_BG.roleProfile,
    };
    void ArtLoader.applySprite(this.sceneBg, bgMap[s.curTab]);

    if (this.cavePanelNode) this.cavePanelNode.active = s.curTab === 'cave';
    if (this.townPanelNode) this.townPanelNode.active = s.curTab === 'town';
    if (this.explorePanelNode) this.explorePanelNode.active = s.curTab === 'explore';
    if (this.storyPanelNode) this.storyPanelNode.active = s.curTab === 'story';
    if (this.rolePanelNode) this.rolePanelNode.active = s.curTab === 'role';

    const step = getCurrentGuideStep(s);
    if (this.guideBarNode) this.guideBarNode.active = Boolean(step);
    if (step) {
      if (this.guideWhoLabel) this.guideWhoLabel.string = `${step.who} [${step.stepNo}]`;
      if (this.guideTextLabel) this.guideTextLabel.string = `${step.text}\n${step.cta}`;
    }
  }

  private refreshTopHud(): void {
    const s = this.store.state;
    if (this.nameRankLabel) {
      this.nameRankLabel.string = `${s.name} · ${RANKS[s.rank]}（第${s.gen}世）`;
    }
    if (this.resourceLabel) {
      this.resourceLabel.string = `灵石 ${s.stone} ｜ 悟性 ${s.wisdom} ｜ 战力 ${calcCombatPower(s)} ｜ 寿元 ${Math.floor(s.lifeLeft)}/${s.lifeMax}`;
    }
  }
}
