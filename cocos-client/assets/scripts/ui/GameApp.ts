import { _decorator, Component, Node, director, sys } from 'cc';
import { GameEngine } from '../core/GameEngine';
import { AdventureSystem } from '../core/AdventureSystem';
import { SaveManager } from '../core/SaveManager';
import { createInitialState } from '../core/GameState';
import { PathId, SexId } from '../data/GameConfigs';
import { ArtLoaderController } from './ArtLoaderController';
import { SafeAreaController } from './SafeAreaController';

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

  onLoad(): void {
    GameApp.instance = this;
    if (!this.node.getComponent(ArtLoaderController)) this.node.addComponent(ArtLoaderController);
    if (!this.node.getComponent(SafeAreaController)) this.node.addComponent(SafeAreaController);
    this.saveManager = new SaveManager(sys.localStorage);
    const saved = this.saveManager.load();
    const sceneName = director.getScene()?.name ?? '';
    if (!saved && sceneName !== 'CreateRoleScene') {
      director.loadScene('CreateRoleScene');
      return;
    }
    if (saved && sceneName === 'CreateRoleScene') {
      director.loadScene('MainGameScene');
      return;
    }
    this.engine = new GameEngine(saved ?? createInitialState());

    this.engine.bus.on('state:changed', () => {
      this.saveManager.save(this.engine.state);
    });

    if (saved) this.showMainGame();
    else this.showCreateRole();
  }

  startNewCharacter(payload: { sex: SexId; name: string; path: PathId; fateIds: [string, string, string] }): void {
    this.engine.state = createInitialState(payload);
    this.saveManager.save(this.engine.state);
    this.engine.bus.emit('state:changed', this.engine.state);
    if (director.getScene()?.name === 'CreateRoleScene') director.loadScene('MainGameScene');
    else this.showMainGame();
  }

  showCreateRole(): void {
    if (this.createRoleLayer) this.createRoleLayer.active = true;
    if (this.mainGameLayer) this.mainGameLayer.active = false;
  }

  /** 回创角会清除当前独立存档；确认入口位于仙途页，避免误触旧档。 */
  returnToCreation(): void {
    if (!this.engine) return;
    AdventureSystem.clear(this.engine.state);
    this.engine.state = createInitialState();
    this.saveManager.clear();
    director.loadScene('CreateRoleScene');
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
