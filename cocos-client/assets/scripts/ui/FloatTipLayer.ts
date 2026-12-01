import { _decorator, Component, Label, Node, Sprite, Color } from 'cc';
import { GameApp } from './GameApp';
import { GameEngine } from '../core/GameEngine';
import { RANKS } from '../data/GameConfigs';
import { THEME_COLORS } from '../data/ThemeTokens';
import { InkMotion } from './InkMotion';
import { PaperModalLayer } from './PaperModalLayer';
import { hasActiveSubOverlay } from './SubViewKit';

const { ccclass, property } = _decorator;

/** 状态增量飘字与灵气粒子：覆盖打坐修为、灵石、破境晋阶与失败垫刀提示。 */
@ccclass('FloatTipLayer')
export class FloatTipLayer extends Component {
  @property(Node) tipRoot: Node | null = null;
  @property(Label) tipLabel: Label | null = null;
  @property([Node]) particleNodes: Node[] = [];

  private unsub: (() => void) | null = null;
  private lastExp = 0;
  private lastStone = 0;
  private lastRank = 0;
  private lastFailBonus = 0;
  private elapsed = 1;

  onEnable(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    this.lastExp = engine.state.exp;
    this.lastStone = engine.state.stone;
    this.lastRank = engine.state.rank;
    this.lastFailBonus = engine.state.failBonus;
    this.unsub = engine.bus.on('state:changed', state => {
      const rankGain = state.rank - this.lastRank;
      const failGain = state.failBonus - this.lastFailBonus;
      const expGain = Math.max(0, state.exp - this.lastExp);
      const stoneGain = Math.max(0, state.stone - this.lastStone);
      this.lastExp = state.exp;
      this.lastStone = state.stone;
      this.lastRank = state.rank;
      this.lastFailBonus = state.failBonus;
      if (rankGain > 0) {
        this.show(`破境成功 · 晋入【${RANKS[state.rank] ?? ''}】`, THEME_COLORS.CINNABAR);
      } else if (failGain > 0) {
        this.show(`气机受阻 · 下次破境 +${Math.round(state.failBonus * 100)}%`, THEME_COLORS.GOLD);
      } else if (expGain > 0 && state.curTab === 'cave' && !hasActiveSubOverlay()) {
        this.show(`修为 +${GameEngine.formatNumber(expGain)}`, THEME_COLORS.JADE);
      } else if (stoneGain > 0 && state.curTab === 'cave' && !hasActiveSubOverlay()) {
        this.show(`灵石 +${GameEngine.formatNumber(stoneGain)}`, THEME_COLORS.GOLD);
      }
    });
  }

  onDisable(): void { this.unsub?.(); this.unsub = null; }

  update(dt: number): void {
    if (!this.tipRoot?.active) return;
    if (PaperModalLayer.instance?.isOpen || hasActiveSubOverlay()) {
      this.tipRoot.active = false;
      return;
    }
    this.elapsed += dt;
    this.particleNodes.forEach((node, i) => {
      node.active = this.elapsed < 0.9;
      node.setPosition((i - 1) * 22 + Math.sin(this.elapsed * 5 + i) * 7, this.elapsed * 95 + i * 7, 0);
      const sprite = node.getComponent(Sprite);
      if (sprite) sprite.color = new Color().fromHEX(THEME_COLORS.JADE);
    });
    if (this.elapsed >= 1.15) this.tipRoot.active = false;
  }

  private show(text: string, colorHex: string): void {
    if (!this.tipRoot || PaperModalLayer.instance?.isOpen) return;
    this.elapsed = 0;
    this.tipRoot.active = true;
    if (this.tipLabel) {
      this.tipLabel.string = text;
      this.tipLabel.color = new Color().fromHEX(colorHex);
    }
    InkMotion.fadeIn(this.tipRoot, 0.16, 10);
  }
}
