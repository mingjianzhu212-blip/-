import { _decorator, Component, director, sys } from 'cc';
import { GameEngine } from '../core/GameEngine';
import { createInitialState } from '../core/GameState';
import { SaveManager } from '../core/SaveManager';

const { ccclass } = _decorator;

/**
 * 全局常驻入口：持有唯一 GameEngine 实例并管理定时挂机收益与存档持久化。
 * 挂载于 CreationScene.scene 的常驻节点 GameRoot，跨场景保留至 MainGameScene。
 */
@ccclass('GameRoot')
export class GameRoot extends Component {
  private static _instance: GameRoot | null = null;
  public engine!: GameEngine;
  public saveManager!: SaveManager;
  public hasValidSave = false;

  public static get instance(): GameRoot {
    if (!this._instance) {
      throw new Error('GameRoot 尚未初始化，请确保首场景挂载 GameRoot 节点');
    }
    return this._instance;
  }

  public static get current(): GameRoot | null {
    return this._instance;
  }

  onLoad(): void {
    if (GameRoot._instance && GameRoot._instance !== this) {
      this.node.destroy();
      return;
    }
    GameRoot._instance = this;
    this.saveManager = new SaveManager(sys.localStorage);
    const saved = this.saveManager.load();
    this.hasValidSave = !!saved && saved.name.trim().length > 0;
    this.engine = new GameEngine(saved ?? createInitialState());
    this.engine.bus.on('state:changed', () => {
      this.hasValidSave = this.engine.state.name.trim().length > 0;
      this.saveManager.save(this.engine.state);
    });
    director.addPersistRootNode?.(this.node);
    this.schedule?.(() => {
      if (director.getScene()?.name === 'MainGameScene') {
        this.engine.tickIdle(1);
      }
    }, 1.0);
  }

  /** 清空本地存档并重开角色流程，返回测灵台创角场景。 */
  public resetToCreation(): void {
    this.saveManager.clear();
    this.hasValidSave = false;
    this.engine.state = createInitialState();
    director.loadScene('CreationScene');
  }
}
