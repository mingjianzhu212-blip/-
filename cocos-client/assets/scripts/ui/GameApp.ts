import { _decorator, assetManager, Canvas, Component, director, Label, Layers, Node, profiler, Sprite, SpriteFrame, sys, UITransform } from 'cc';
import { GameEngine } from '../core/GameEngine';
import { AdventureSystem } from '../core/AdventureSystem';
import { SaveManager } from '../core/SaveManager';
import { createInitialState } from '../core/GameState';
import { PathId, SexId } from '../data/GameConfigs';
import { ArtLoaderController } from './ArtLoaderController';
import { GameRoot } from './GameRoot';
import { PaperModalLayer } from './PaperModalLayer';
import { SafeAreaController } from './SafeAreaController';
import { XianxiaFontManager } from './XianxiaFontManager';

const { ccclass, property } = _decorator;

/**
 * 《九霄问道》全局入口组件，挂载在 Canvas 根节点。
 */
@ccclass('GameApp')
export class GameApp extends Component {
  public static instance: GameApp | null = null;

  @property(Node) createRoleLayer: Node | null = null;
  @property(Node) mainGameLayer: Node | null = null;

  public engine!: GameEngine;
  public saveManager!: SaveManager;
  private idleAcc = 0;
  private unsubSave: (() => void) | null = null;

  __preload(): void {
    this.repairSceneBindings();
  }

  onLoad(): void {
    GameApp.instance = this;
    this.hideProfiler();
    const curScene = director.getScene();
    if (curScene) XianxiaFontManager.preloadAndApply(curScene);
    [0.5, 1.5, 3].forEach(delay => this.scheduleOnce?.(() => this.refreshSpriteRenderers(), delay));
    [0.5, 1.5, 3].forEach(delay => this.scheduleOnce?.(() => {
      const s = director.getScene();
      if (s) XianxiaFontManager.applyTree(s);
    }, delay));
    [0.5, 1.5, 3].forEach(delay => this.scheduleOnce?.(() => this.hideProfiler(), delay));
    if (!this.node.getComponent(ArtLoaderController)) this.node.addComponent(ArtLoaderController);
    if (!this.node.getComponent(SafeAreaController)) this.node.addComponent(SafeAreaController);
    const persistRoot = GameRoot.current;
    this.saveManager = persistRoot?.saveManager ?? new SaveManager(sys.localStorage);
    const saved = this.saveManager.load();
    const sceneName = director.getScene()?.name ?? '';
    const isCreationScene = sceneName === 'CreateRoleScene' || sceneName === 'CreationScene';
    if (!saved && !isCreationScene) {
      director.loadScene('CreationScene');
      return;
    }
    if (saved && isCreationScene) {
      director.loadScene('MainGameScene');
      return;
    }
    this.engine = persistRoot?.engine ?? new GameEngine(saved ?? createInitialState());
    if (saved && persistRoot) {
      this.engine.state = saved;
    }

    if (!persistRoot) {
      this.unsubSave = this.engine.bus.on('state:changed', () => {
        if (this.saveManager && this.engine) this.saveManager.save(this.engine.state);
      });
    }

    if (saved) {
      this.showMainGame();
      const offline = this.engine.settleOffline();
      if (offline.settled) {
        this.saveManager.save(this.engine.state);
        this.scheduleOnce?.(() => {
          PaperModalLayer.show('闭关出定 · 周天收益', offline.summary);
        }, 0.35);
      }
    } else this.showCreateRole();
  }

  onDestroy(): void {
    this.unsubSave?.();
    this.unsubSave = null;
    if (GameApp.instance === this) GameApp.instance = null;
  }

  private hideProfiler(): void {
    profiler._showFPS = false;
    const root = (profiler as unknown as { _rootNode?: Node })._rootNode;
    if (root) root.active = false;
  }

  /** 编辑器预览可能只下发场景 JSON、不带依赖包；启动时补齐缺失贴图并校 UI 摄像机。 */
  private repairSceneBindings(): void {
    const scene = director.getScene();
    if (!scene) return;

    const canvas = scene.getChildByName('Canvas')?.getComponent(Canvas);
    if (canvas?.cameraComponent) {
      canvas.cameraComponent.visibility |= Layers.Enum.UI_2D;
      canvas.cameraComponent.near = 0;
    }

    const pending = new Map<string, Sprite[]>();
    const movedLabels = new Map<Label, Label>();
    const walk = (node: Node): void => {
      const sprite = node.getComponent(Sprite);
      const label = node.getComponent(Label);
      if (sprite && label) movedLabels.set(label, this.moveLabelToChild(node, label));

      for (const item of node.getComponents(Sprite)) {
        const frame = item.spriteFrame as unknown as { __uuid?: string; uv?: unknown[] } | null;
        if (!frame || Array.isArray(frame.uv) || !frame.__uuid) continue;
        (item as unknown as { sizeMode: number }).sizeMode = 0;
        item.enabled = false;
        (item as unknown as { _spriteFrame: SpriteFrame | null })._spriteFrame = null;
        const list = pending.get(frame.__uuid) ?? [];
        list.push(item);
        pending.set(frame.__uuid, list);
      }
      node.children.forEach(walk);
    };
    walk(scene);
    if (movedLabels.size) this.rewriteLabelRefs(scene, movedLabels);

    pending.forEach((sprites, uuid) => {
      assetManager.loadAny({ uuid }, (error, asset) => {
        if (error || !(asset instanceof SpriteFrame)) return;
        sprites.forEach(sprite => {
          if (!sprite.isValid) return;
          sprite.spriteFrame = asset;
          this.scheduleOnce?.(() => {
            if (!sprite.isValid) return;
            sprite.enabled = true;
            sprite.markForUpdateRenderData?.(true);
          }, 0.2);
        });
      });
    });
  }

  private refreshSpriteRenderers(): void {
    const scene = director.getScene();
    if (!scene) return;
    const walk = (node: Node): void => {
      const sprite = node.getComponent(Sprite);
      if (sprite?.spriteFrame) {
        const frame = sprite.spriteFrame;
        sprite.enabled = false;
        sprite.spriteFrame = null;
        sprite.spriteFrame = frame;
        sprite.enabled = true;
        sprite.markForUpdateRenderData?.(true);
      }
      node.children.forEach(walk);
    };
    walk(scene);
  }

  private moveLabelToChild(node: Node, label: Label): Label {
    const textNode = new Node(`${node.name}Text`);
    textNode.layer = node.layer;
    node.addChild(textNode);
    textNode.setPosition(0, 0, 0);

    const sourceTransform = node.getComponent(UITransform);
    const textTransform = textNode.addComponent(UITransform);
    if (sourceTransform) textTransform.setContentSize(sourceTransform.width, sourceTransform.height);

    const textLabel = textNode.addComponent(Label);
    const source = label as unknown as Record<string, unknown>;
    const target = textLabel as unknown as Record<string, unknown>;
    ['string', 'fontSize', 'fontFamily', 'lineHeight', 'overflow', 'horizontalAlign', 'verticalAlign', 'enableWrapText', 'useSystemFont', 'isBold'].forEach(key => {
      target[key] = source[key];
    });
    const color = (label as unknown as { color?: { clone?: () => unknown } }).color;
    if (color) target.color = color.clone ? color.clone() : color;
    label.destroy();
    return textLabel;
  }

  private rewriteLabelRefs(node: Node, moved: Map<Label, Label>): void {
    for (const component of node.components) {
      const record = component as unknown as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (key === 'node') continue;
        const value = record[key];
        const replacement = moved.get(value as Label);
        if (replacement) record[key] = replacement;
        else if (Array.isArray(value)) {
          value.forEach((entry, index) => {
            const next = moved.get(entry as Label);
            if (next) value[index] = next;
          });
        }
      }
    }
    node.children.forEach(child => this.rewriteLabelRefs(child, moved));
  }

  startNewCharacter(payload: { sex: SexId; name: string; path: PathId; fateIds: [string, string, string] }): void {
    if (!this.saveManager) this.saveManager = GameRoot.current?.saveManager ?? new SaveManager(sys.localStorage);
    if (!this.engine) this.engine = GameRoot.current?.engine ?? new GameEngine(createInitialState(payload));
    this.engine.state = createInitialState(payload);
    this.saveManager.save(this.engine.state);
    this.engine.bus.emit('state:changed', this.engine.state);
    if (director.getScene()?.name === 'CreateRoleScene' || director.getScene()?.name === 'CreationScene') {
      director.loadScene('MainGameScene');
    } else this.showMainGame();
  }

  showCreateRole(): void {
    if (this.createRoleLayer) this.createRoleLayer.active = true;
    if (this.mainGameLayer) this.mainGameLayer.active = false;
  }

  /** 回创角会清除当前独立存档；确认入口位于仙途页与人物页，避免误触旧档。 */
  returnToCreation(): void {
    if (!this.engine) return;
    AdventureSystem.clear(this.engine.state);
    const persistRoot = GameRoot.current;
    if (persistRoot) {
      persistRoot.resetToCreation();
      return;
    }
    this.engine.state = createInitialState();
    this.saveManager.clear();
    director.loadScene('CreationScene');
  }

  showMainGame(): void {
    if (this.createRoleLayer) this.createRoleLayer.active = false;
    if (this.mainGameLayer) this.mainGameLayer.active = true;
  }

  update(dt: number): void {
    if (!this.engine || !this.mainGameLayer?.active) return;
    this.idleAcc += dt;
    if (this.idleAcc >= 1.0) {
      const secs = Math.floor(this.idleAcc);
      this.idleAcc -= secs;
      this.engine.tickIdle(secs);
    }
  }
}
