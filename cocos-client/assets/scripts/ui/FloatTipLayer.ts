import { _decorator, Component, Label, Node, Sprite, Color } from 'cc';
import { GameApp } from './GameApp';
import { GameEngine } from '../core/GameEngine';
import { THEME_COLORS } from '../data/ThemeTokens';

const { ccclass, property } = _decorator;

/** 状态增量飘字与灵气粒子：只读取 GameEngine，不修改数值。 */
@ccclass('FloatTipLayer')
export class FloatTipLayer extends Component {
  @property(Node) tipRoot: Node | null = null;
  @property(Label) tipLabel: Label | null = null;
  @property([Node]) particleNodes: Node[] = [];

  private unsub: (() => void) | null = null;
  private lastExp = 0;
  private lastStone = 0;
  private elapsed = 1;

  onEnable(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    this.lastExp = engine.state.exp;
    this.lastStone = engine.state.stone;
    this.unsub = engine.bus.on('state:changed', state => {
      const expGain = Math.max(0, state.exp - this.lastExp);
      const stoneGain = Math.max(0, state.stone - this.lastStone);
      this.lastExp = state.exp;
      this.lastStone = state.stone;
      if (expGain > 0) this.show(`修为 +${GameEngine.formatNumber(expGain)}`, true);
      else if (stoneGain > 0) this.show(`灵石 +${GameEngine.formatNumber(stoneGain)}`, false);
    });
  }

  onDisable(): void { this.unsub?.(); this.unsub = null; }

  update(dt: number): void {
    if (!this.tipRoot?.active) return;
    this.elapsed += dt;
    this.particleNodes.forEach((node, i) => {
      node.active = this.elapsed < 0.9;
      node.setPosition((i - 1) * 22 + Math.sin(this.elapsed * 5 + i) * 7, this.elapsed * 95 + i * 7, 0);
      const sprite = node.getComponent(Sprite);
      if (sprite) sprite.color = new Color().fromHEX(THEME_COLORS.JADE);
    });
    if (this.elapsed >= 1.1) this.tipRoot.active = false;
  }

  private show(text: string, jade: boolean): void {
    if (!this.tipRoot) return;
    this.elapsed = 0;
    this.tipRoot.active = true;
    if (this.tipLabel) {
      this.tipLabel.string = text;
      this.tipLabel.color = new Color().fromHEX(jade ? THEME_COLORS.JADE : THEME_COLORS.GOLD);
    }
  }
}
