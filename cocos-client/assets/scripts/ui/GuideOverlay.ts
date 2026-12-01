import { _decorator, Button, Component, Label, Node, Sprite, UITransform, Vec3, director } from 'cc';
import { GuideSystem } from '../core/GuideSystem';
import { ART_PATHS } from '../data/AssetPaths';
import { GameApp } from './GameApp';
import { CocosArtLoader } from './CocosArtLoader';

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
  private portraitLoaded = false;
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
      const skipHandler = () => this.onClickSkip();
      skip.on(Button.EventType.CLICK, skipHandler, this);
      this.boundHandlers.push({ node: skip, handler: skipHandler });
    }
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
  }

  onClickBar(): void {
    GameApp.instance?.engine.clickGuideBar();
  }

  onClickSkip(): void {
    GameApp.instance?.engine.skipGuide();
  }

  update(dt: number): void {
    if (!this.highlightFrame?.active) return;
    this.pulseTime += dt;
    const scale = 1 + Math.sin(this.pulseTime * 3.2) * 0.012;
    this.highlightFrame.setScale(scale, scale, 1);
  }

  private loadTaixu(): void {
    if (this.portraitLoaded || !this.taixuPortrait) return;
    this.portraitLoaded = true;
    void CocosArtLoader.shared.apply(this.taixuPortrait, ART_PATHS.NPC_TAIXU);
  }

  private refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const skip = this.sceneRoot?.getChildByPath('GuideOverlayLayer/GuideBarRoot/SkipButton');
    if (skip) skip.active = false;
    this.loadTaixu();
    const view = GuideSystem.getViewState(engine.state);
    // 创角页只负责建角，踏入仙途后再展示引导与遮罩，避免遮挡输入和入场按钮。
    const mainActive = GameApp.instance?.mainGameLayer?.active
      ?? director.getScene()?.name === 'MainGameScene';
    const visible = view.visible && mainActive;
    if (this.shadeBackdrop) this.shadeBackdrop.active = visible;
    if (this.pillLabel) this.pillLabel.string = view.pillText;
    if (this.barRoot) this.barRoot.active = visible;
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
