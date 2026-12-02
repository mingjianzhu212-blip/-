import { _decorator, Component, Button, Label, Node, Sprite, UITransform, Color } from 'cc';
import type { ArtResourceKey } from '../data/AssetPaths';
import { TabId } from '../data/GameConfigs';
import { ART_132, sf } from './ArtRegistry';
import { applySprite } from './AssetLoader';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import { SectTabView } from './SectTabView';
import { PACK_COLORS, setCustomSprite, setSlicedSprite } from './SubViewKit';
import { XianxiaFontManager } from './XianxiaFontManager';

const { ccclass, property } = _decorator;

export const TAB_BAR_ITEMS: ReadonlyArray<{ id: TabId; name: string; art: string; icon: string }> = [
  { id: 'cave', name: '洞府', art: sf(ART_132.scenes.dongfu), icon: sf(ART_132.navBuildings.navDongfu) },
  { id: 'town', name: '城镇', art: sf(ART_132.scenes.qingxuzhen), icon: sf(ART_132.navBuildings.navChengzhen) },
  { id: 'explore', name: '历练', art: sf(ART_132.scenes.yunyuan), icon: sf(ART_132.navBuildings.navLilian) },
  { id: 'story', name: '宗门', art: sf(ART_132.scenes.cangjingge), icon: sf(ART_132.navBuildings.bldZongmen) },
  { id: 'role', name: '人物', art: sf(ART_132.scenes.lunhui), icon: sf(ART_132.navBuildings.navRenwu) },
];

/** 底部五页签：使用新版 ui_bottom_bar 九宫格底座与五枚水墨导航图标，严禁用 Graphics 画框。 */
@ccclass('TabBarController')
export class TabBarController extends Component {
  @property([Button]) tabButtons: Button[] = [];
  @property([Label]) tabLabels: Label[] = [];
  @property([Node]) tabPanels: Node[] = [];
  @property([Sprite]) tabBackgrounds: Sprite[] = [];

  private unsub: (() => void) | null = null;
  private readonly loaded = new Map<Sprite, string>();
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];
  private pressUnbinds: Array<() => void> = [];
  private lastTab: TabId | null = null;
  private activeGlow: Node | null = null;
  private tabIcons: Node[] = [];
  private styled = false;

  onEnable(): void {
    this.unbindEvents();
    this.setupNavDockAndIcons();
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

  private setupNavDockAndIcons(): void {
    if (this.styled || typeof UITransform !== 'function') return;
    this.styled = true;
    const transEnum = (Button as unknown as { Transition?: { SCALE?: number } }).Transition;

    const dockSp = this.node.getComponent(Sprite);
    if (dockSp) {
      dockSp.color = new Color(255, 255, 255, 255);
      dockSp.spriteFrame = null;
      dockSp.enabled = false;
    }

    let dockImg = this.node.getChildByName('ArtBottomDock');
    if (!dockImg) {
      dockImg = new Node('ArtBottomDock');
      dockImg.layer = this.node.layer;
      dockImg.setPosition(0, -14, 0);
      this.node.addChild(dockImg);
      (dockImg as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
    }
    setSlicedSprite(dockImg, ART_132.ui.bottomBar, 750, 146);

    this.tabIcons = [];
    TAB_BAR_ITEMS.forEach((item, index) => {
      const btn = this.tabButtons[index];
      const node = btn?.node;
      if (!node) return;
      const sp = node.getComponent(Sprite);
      if (sp) {
        sp.color = new Color(255, 255, 255, 255);
        sp.spriteFrame = null;
        sp.enabled = false;
      }
      if (btn && transEnum?.SCALE !== undefined) {
        const btnAny = btn as unknown as { transition?: number; zoomScale?: number };
        btnAny.transition = transEnum.SCALE;
        btnAny.zoomScale = 0.94;
      }
      const ui = node.getComponent(UITransform);
      ui?.setContentSize(128, 92);

      let iconNode = node.getChildByName('TabIcon');
      if (!iconNode) {
        iconNode = new Node('TabIcon');
        iconNode.layer = node.layer;
        node.addChild(iconNode);
      }
      iconNode.setPosition(0, 14, 0);
      setCustomSprite(iconNode, item.icon, 56, 56);
      this.tabIcons[index] = iconNode;

      const label = this.tabLabels[index];
      if (label) {
        label.string = item.name;
        label.fontSize = 18;
        (label as unknown as { lineHeight?: number }).lineHeight = 22;
        XianxiaFontManager.applyToLabel(label);
        if (label.node !== node) {
          label.node.setPosition(0, -24, 0);
        }
      }
    });

    const sectPane = this.tabPanels[3];
    if (sectPane) {
      const paneAny = sectPane as unknown as { getComponent: (name: string) => Component | null };
      const legacyDao = paneAny.getComponent('DaoPathPanel');
      if (legacyDao) legacyDao.enabled = false;
      const legacyStory = paneAny.getComponent('StoryView');
      if (legacyStory) legacyStory.enabled = false;
      if (!sectPane.getComponent(SectTabView)) {
        sectPane.addComponent(SectTabView);
      }
    }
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
        if (item.id === current) XianxiaFontManager.applyTree(panel);
        if (switched && item.id === current) InkMotion.fadeIn(panel, 0.2, 6);
      }
      const label = this.tabLabels[index];
      if (label) label.color = new Color().fromHEX(item.id === current ? PACK_COLORS.CINNABAR : PACK_COLORS.INK);
      const iconNode = this.tabIcons[index];
      if (iconNode?.isValid) {
        const sc = item.id === current ? 1.15 : 0.94;
        iconNode.setScale(sc, sc, 1);
      }
      const background = this.tabBackgrounds[index];
      if (background) {
        const stretchBg = (): void => {
          if (!background.isValid) return;
          const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
          if (sizeModeEnum?.CUSTOM !== undefined) {
            (background as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
          }
          background.node.getComponent(UITransform)?.setContentSize(750, 1480);
        };
        stretchBg();
        if (item.id === current && this.loaded.get(background) !== item.art) {
          this.loaded.set(background, item.art);
          void applySprite(background, item.art as unknown as ArtResourceKey).then(stretchBg);
        }
      }
      if (item.id === current && this.tabButtons[index]?.node) {
        this.updateActiveIndicator(this.tabButtons[index].node);
      }
    });
  }

  private updateActiveIndicator(activeBtnNode: Node): void {
    if (!this.activeGlow || !this.activeGlow.isValid) {
      const glow = new Node('ActiveTabFrame');
      glow.layer = this.node.layer;
      this.node.addChild(glow);
      (glow as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(1);
      setSlicedSprite(glow, ART_132.ui.bannerScroll, 118, 44);
      this.activeGlow = glow;
    }
    const p = activeBtnNode.getPosition();
    this.activeGlow.setPosition(p.x, p.y - 24, 0);
  }
}
