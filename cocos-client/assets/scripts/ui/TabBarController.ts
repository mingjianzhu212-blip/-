import { _decorator, Component, Button, Graphics, Label, Node, Sprite, UITransform, Color } from 'cc';
import { ART_SCENES } from '../core/ArtRegistry';
import type { ArtResourceKey } from '../data/AssetPaths';
import { TabId } from '../data/GameConfigs';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { CocosArtLoader } from './CocosArtLoader';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';

const { ccclass, property } = _decorator;

export const TAB_BAR_ITEMS: ReadonlyArray<{ id: TabId; name: string; art: ArtResourceKey }> = [
  { id: 'cave', name: '洞府', art: ART_SCENES.caveCultivation },
  { id: 'town', name: '城镇', art: ART_SCENES.qingxuTown },
  { id: 'explore', name: '历练', art: ART_SCENES.exploreSecretRealm },
  { id: 'story', name: '仙途', art: ART_SCENES.storyScroll },
  { id: 'role', name: '人物', art: ART_SCENES.roleHall },
];

/** 底部五页签：只激活当前面板，并按页签联动宣纸背景。 */
@ccclass('TabBarController')
export class TabBarController extends Component {
  @property([Button]) tabButtons: Button[] = [];
  @property([Label]) tabLabels: Label[] = [];
  @property([Node]) tabPanels: Node[] = [];
  @property([Sprite]) tabBackgrounds: Sprite[] = [];

  private unsub: (() => void) | null = null;
  private readonly loaded = new Map<Sprite, ArtResourceKey>();
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];
  private pressUnbinds: Array<() => void> = [];
  private lastTab: TabId | null = null;
  private activeIndicator: Node | null = null;

  onEnable(): void {
    this.unbindEvents();
    TAB_BAR_ITEMS.forEach((item, index) => {
      const node = this.tabButtons[index]?.node;
      if (!node) return;
      const handler = () => this.onSwitchTab(null, item.id);
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
      this.pressUnbinds.push(InkMotion.bindPressScale(node));
    });
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    this.unsub = engine.bus.on('state:changed', () => this.refresh());
    this.refresh();
  }

  onDisable(): void {
    this.unbindEvents();
    this.unsub?.();
    this.unsub = null;
  }

  private unbindEvents(): void {
    for (const { node, handler } of this.boundHandlers) {
      if (node?.isValid) node.off(Button.EventType.CLICK, handler, this);
    }
    this.boundHandlers = [];
    this.pressUnbinds.forEach(fn => fn());
    this.pressUnbinds = [];
  }

  onSwitchTab(_ev: unknown, tab: string): void {
    const idx = TAB_BAR_ITEMS.findIndex(item => item.id === tab);
    GuqinAudio.playGuqin(idx >= 0 ? idx : 0);
    GameApp.instance?.engine.switchTab(tab as TabId);
  }

  private refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const current = engine.state.curTab;
    const switched = this.lastTab !== null && this.lastTab !== current;
    this.lastTab = current;
    TAB_BAR_ITEMS.forEach((item, index) => {
      const panel = this.tabPanels[index];
      if (panel) {
        panel.active = item.id === current;
        if (switched && item.id === current) InkMotion.fadeIn(panel, 0.2, 6);
      }
      const label = this.tabLabels[index];
      if (label) label.color = new Color().fromHEX(item.id === current ? THEME_COLORS.CINNABAR : THEME_COLORS.INK_MUTE);
      const background = this.tabBackgrounds[index];
      if (background && item.id === current && this.loaded.get(background) !== item.art) {
        this.loaded.set(background, item.art);
        void CocosArtLoader.shared.apply(background, item.art);
      }
      if (item.id === current && this.tabButtons[index]?.node) {
        this.updateActiveIndicator(this.tabButtons[index].node);
      }
    });
  }

  /** 在当前选中页签下方绘制一枚精致朱砂鎏金底标指示条。 */
  private updateActiveIndicator(activeBtnNode: Node): void {
    if (typeof Graphics !== 'function') return;
    if (!this.activeIndicator || !this.activeIndicator.isValid) {
      const bar = new Node('ActiveTabIndicator');
      bar.layer = this.node.layer;
      bar.addComponent(UITransform).setContentSize(76, 8);
      const g = bar.addComponent(Graphics);
      g.fillColor = new Color().fromHEX(THEME_COLORS.CINNABAR);
      g.roundRect(-34, -3, 68, 6, 3);
      g.fill();
      g.fillColor = new Color().fromHEX(THEME_COLORS.GOLD_BRIGHT);
      g.circle(0, 0, 2.5);
      g.fill();
      this.node.addChild(bar);
      this.activeIndicator = bar;
    }
    const p = activeBtnNode.getPosition();
    this.activeIndicator.setPosition(p.x, p.y - 31, 0);
    InkMotion.fadeIn(this.activeIndicator, 0.16);
  }
}
