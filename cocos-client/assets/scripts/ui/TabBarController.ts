import { _decorator, Component, Button, Graphics, Label, Node, Sprite, UITransform, Color } from 'cc';
import { ART_SCENES } from '../core/ArtRegistry';
import type { ArtResourceKey } from '../data/AssetPaths';
import { TabId } from '../data/GameConfigs';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { applySprite } from './AssetLoader';
import { GameApp } from './GameApp';
import { CocosArtLoader } from './CocosArtLoader';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import { SectTabView } from './SectTabView';
import { XianxiaFontManager } from './XianxiaFontManager';

const { ccclass, property } = _decorator;

export const TAB_BAR_ITEMS: ReadonlyArray<{ id: TabId; name: string; art: ArtResourceKey; icon: string }> = [
  { id: 'cave', name: '洞府', art: ART_SCENES.caveCultivation, icon: ART_MANIFEST.ui.tabDongfu },
  { id: 'town', name: '城镇', art: ART_SCENES.qingxuTown, icon: ART_MANIFEST.ui.tabChengzhen },
  { id: 'explore', name: '历练', art: ART_SCENES.exploreSecretRealm, icon: ART_MANIFEST.ui.tabLilian },
  { id: 'story', name: '宗门', art: ART_SCENES.sectPeak, icon: ART_MANIFEST.ui.bldZong },
  { id: 'role', name: '人物', art: ART_SCENES.roleHall, icon: ART_MANIFEST.ui.tabRenwu },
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

  /** 清雅宣纸底栏（去除厚重棕金页游雕花框），仅留细金上线与统一青玉工笔五图标。 */
  private setupNavDockAndIcons(): void {
    if (this.styled || typeof UITransform !== 'function') return;
    this.styled = true;
    const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
    const transEnum = (Button as unknown as { Transition?: { SCALE?: number } }).Transition;
    const dockSp = this.node.getComponent(Sprite);
    if (dockSp) {
      dockSp.color = new Color(255, 255, 255, 255);
      dockSp.spriteFrame = null;
      dockSp.enabled = false;
    }
    if (typeof Graphics === 'function') {
      let cleanDock = this.node.getChildByName('CleanPaperDock');
      if (!cleanDock) {
        cleanDock = new Node('CleanPaperDock');
        cleanDock.layer = this.node.layer;
        cleanDock.addComponent(UITransform).setContentSize(750, 114);
        this.node.addChild(cleanDock);
        (cleanDock as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
      }
      const g = cleanDock.getComponent(Graphics) ?? cleanDock.addComponent(Graphics);
      g.clear();
      // 底部自然延伸向下覆盖异形屏安全区，防止底栏下方漏出背景缝隙
      g.fillColor = new Color(250, 246, 237, 248);
      g.roundRect(-375, -160, 750, 216, 0);
      g.fill();
      g.strokeColor = new Color(204, 188, 156, 165);
      g.lineWidth = 1.4;
      g.moveTo(-375, 55);
      g.lineTo(375, 55);
      g.stroke();
    }
    this.tabIcons = [];
    TAB_BAR_ITEMS.forEach((item, index) => {
      const btn = this.tabButtons[index];
      const node = btn?.node;
      if (!node) return;
      // 隐藏原始长方形底框，改用彩墨图标 + 下方篆书名（切勿设 color.a=0 否则会级联隐藏子节点）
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
      const iconUi = iconNode.getComponent(UITransform) ?? iconNode.addComponent(UITransform);
      iconUi.setContentSize(54, 54);
      iconNode.setPosition(0, 14, 0);
      const iconSp = iconNode.getComponent(Sprite) ?? iconNode.addComponent(Sprite);
      iconSp.type = Sprite.Type.SIMPLE;
      if (sizeModeEnum?.CUSTOM !== undefined) (iconSp as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
      iconSp.color = new Color(255, 255, 255, 255);
      void applySprite(iconSp, item.icon);
      this.tabIcons[index] = iconNode;

      const label = this.tabLabels[index];
      if (label) {
        label.string = item.name;
        label.fontSize = 18;
        (label as unknown as { lineHeight?: number }).lineHeight = 22;
        if (label.node !== node) {
          label.node.setPosition(0, -25, 0);
        }
      }
    });

    // 将第 4 页签面板（原仙途）彻底切换为独立完整【宗门】主页面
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
      if (label) label.color = new Color().fromHEX(item.id === current ? THEME_COLORS.CINNABAR : THEME_COLORS.INK_PRIMARY);
      const iconNode = this.tabIcons[index];
      if (iconNode?.isValid) {
        const sc = item.id === current ? 1.14 : 0.94;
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
          void CocosArtLoader.shared.apply(background, item.art).then(stretchBg);
        }
      }
      if (item.id === current && this.tabButtons[index]?.node) {
        this.updateActiveIndicator(this.tabButtons[index].node);
      }
    });
  }

  /** 在当前选中页签下方绘制一枚精致朱砂鎏金底标指示条，并在图标背后添青玉柔光。 */
  private updateActiveIndicator(activeBtnNode: Node): void {
    if (typeof Graphics !== 'function') return;
    if (!this.activeGlow || !this.activeGlow.isValid) {
      const glow = new Node('ActiveTabGlow');
      glow.layer = this.node.layer;
      glow.addComponent(UITransform).setContentSize(76, 76);
      const gg = glow.addComponent(Graphics);
      gg.fillColor = new Color(207, 160, 72, 54);
      gg.circle(0, 0, 34);
      gg.fill();
      gg.strokeColor = new Color(207, 160, 72, 130);
      gg.lineWidth = 1.6;
      gg.circle(0, 0, 34);
      gg.stroke();
      this.node.addChild(glow);
      (glow as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
      this.activeGlow = glow;
    }
    if (!this.activeIndicator || !this.activeIndicator.isValid) {
      const bar = new Node('ActiveTabIndicator');
      bar.layer = this.node.layer;
      bar.addComponent(UITransform).setContentSize(76, 8);
      const g = bar.addComponent(Graphics);
      g.fillColor = new Color().fromHEX(THEME_COLORS.CINNABAR);
      g.roundRect(-30, -3, 60, 5, 2.5);
      g.fill();
      g.fillColor = new Color().fromHEX(THEME_COLORS.GOLD_BRIGHT);
      g.circle(0, -0.5, 2.5);
      g.fill();
      this.node.addChild(bar);
      this.activeIndicator = bar;
    }
    const p = activeBtnNode.getPosition();
    this.activeGlow.setPosition(p.x, p.y + 14, 0);
    this.activeIndicator.setPosition(p.x, p.y - 40, 0);
    InkMotion.fadeIn(this.activeIndicator, 0.16);
  }
}
