import { _decorator, Button, Color, Component, Label, Node, Sprite, UIOpacity, UITransform, Vec3, director } from 'cc';
import { GuideSystem } from '../core/GuideSystem';
import { ART_132, sf } from './ArtRegistry';
import { applySprite } from './AssetLoader';
import { setSlicedSprite } from './SubViewKit';
import { GameApp } from './GameApp';
import { InkMotion } from './InkMotion';

const { ccclass, property } = _decorator;

/**
 * 太虚真人八步引导卷轴条：绑定 GuideSystem，随游戏状态自动推进与显隐。
 */
@ccclass('GuideOverlay')
export class GuideOverlay extends Component {
  @property(Node) barRoot: Node | null = null;
  @property(Label) pillLabel: Label | null = null;
  @property(Label) whoLabel: Label | null = null;
  @property(Label) textLabel: Label | null = null;
  @property(Label) ctaLabel: Label | null = null;
  @property(Sprite) taixuPortrait: Sprite | null = null;
  @property(Node) sceneRoot: Node | null = null;
  @property(Node) shadeBackdrop: Node | null = null;
  @property(Node) highlightFrame: Node | null = null;

  private unsub: (() => void) | null = null;
  private pulseTime = 0;
  private portraitKey = '';
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];

  onEnable(): void {
    this.unbindEvents();
    if (this.barRoot) {
      const barHandler = () => this.onClickBar();
      this.barRoot.on(Button.EventType.CLICK, barHandler, this);
      this.boundHandlers.push({ node: this.barRoot, handler: barHandler });
    }
    const skip = this.sceneRoot?.getChildByPath('GuideOverlayLayer/GuideBarRoot/SkipButton');
    if (skip) {
      skip.active = false;
      const skipHandler = () => this.onClickSkip();
      skip.on(Button.EventType.CLICK, skipHandler, this);
      this.boundHandlers.push({ node: skip, handler: skipHandler });
    }
    const engine = GameApp.instance?.engine;
    if (!engine) {
      if (this.barRoot) this.barRoot.active = false;
      if (this.shadeBackdrop) this.shadeBackdrop.active = false;
      if (this.highlightFrame) this.highlightFrame.active = false;
      this.scheduleOnce?.(() => {
        const delayed = GameApp.instance?.engine;
        if (delayed && !this.unsub) {
          this.unsub = delayed.bus.on('state:changed', () => this.refresh());
          this.refresh();
        }
      }, 0.15);
      return;
    }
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
  }

  onClickBar(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) {
      if (this.barRoot) this.barRoot.active = false;
      if (this.shadeBackdrop) this.shadeBackdrop.active = false;
      return;
    }
    engine.clickGuideBar();
  }

  onClickSkip(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) {
      if (this.barRoot) this.barRoot.active = false;
      if (this.shadeBackdrop) this.shadeBackdrop.active = false;
      return;
    }
    engine.skipGuide();
  }

  update(dt: number): void {
    if (!this.highlightFrame?.active) return;
    this.pulseTime += dt;
    const wave = Math.sin(this.pulseTime * 3.2);
    const scale = 1 + wave * 0.018;
    this.highlightFrame.setScale(scale, scale, 1);
    const op = this.highlightFrame.getComponent(UIOpacity) ?? this.highlightFrame.addComponent(UIOpacity);
    if (op) op.opacity = Math.round(220 + wave * 35);
  }

  private syncSpeakerPortrait(whoText: string): void {
    if (!this.taixuPortrait) return;
    const key = whoText.includes('沈碑')
      ? ART_132.portraits.shenbei
      : whoText.includes('崔九')
        ? ART_132.portraits.cuijiu
        : ART_132.portraits.taixu;
    if (this.portraitKey === key) return;
    this.portraitKey = key;
    void applySprite(this.taixuPortrait, sf(key));
  }

  private refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const skip = this.sceneRoot?.getChildByPath('GuideOverlayLayer/GuideBarRoot/SkipButton');
    if (skip) skip.active = false;
    const view = GuideSystem.getViewState(engine.state);
    this.syncSpeakerPortrait(view.step?.who ?? '');
    // 创角页只负责建角，踏入仙途后再展示引导与遮罩，避免遮挡输入和入场按钮。
    const mainActive = GameApp.instance?.mainGameLayer?.active
      ?? director.getScene()?.name === 'MainGameScene';
    const visible = view.visible && mainActive;
    if (this.shadeBackdrop) {
      this.shadeBackdrop.active = visible;
      const shadeSp = this.shadeBackdrop.getComponent(Sprite);
      if (shadeSp) shadeSp.color = new Color(34, 30, 24, 24);
    }
    if (this.pillLabel) this.pillLabel.string = view.pillText;
    if (this.barRoot) {
      this.barRoot.active = visible;
      const barUi = this.barRoot.getComponent(UITransform);
      setSlicedSprite(this.barRoot, ART_132.ui.panelScroll, barUi?.width || 690, barUi?.height || 176);
    }
    if (view.step) {
      if (this.whoLabel) this.whoLabel.string = view.step.who;
      if (this.textLabel) this.textLabel.string = view.afterText ?? view.step.text;
      if (this.ctaLabel) this.ctaLabel.string = view.afterText ? '点击此处继续 ▸' : view.step.cta;
    }
    if (this.highlightFrame) {
      const target = this.resolveHighlight(view.highlightNode);
      this.highlightFrame.active = visible && !!target;
      if (target) {
        const pos = target.getWorldPosition(new Vec3());
        this.highlightFrame.setPosition(pos.x, pos.y, 0);
        const transform = target.getComponent(UITransform);
        this.highlightFrame.getComponent(UITransform)?.setContentSize(
          (transform?.width ?? 120) + 18,
          (transform?.height ?? 56) + 18,
        );
      }
    }
  }

  private resolveHighlight(name: string | null): Node | null {
    if (!name || !this.sceneRoot) return null;
    const paths: Record<string, string> = {
      BtnSit: 'MainGameLayer/TabPages/CavePane/BtnSit',
      BtnBreak: 'MainGameLayer/TabPages/CavePane/BtnBreak',
      BtnField: 'MainGameLayer/TabPages/CavePane/BtnField',
      BtnBag: 'MainGameLayer/TabPages/CavePane/BtnBag',
      BtnTower: 'MainGameLayer/TabPages/TownPane/BtnTower',
      NpcRowStele: 'MainGameLayer/TabPages/RolePane/NpcRowStele',
      TabBtnTown: 'MainGameLayer/BottomTabBar/TabBtnTown',
      TabBtnRole: 'MainGameLayer/BottomTabBar/TabBtnRole',
    };
    return this.sceneRoot.getChildByPath(paths[name] || name);
  }
}
