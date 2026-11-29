import { _decorator, Component, Button, Label, Node, Sprite, UITransform, Color } from 'cc';
import { GameApp } from './GameApp';
import { ITEMS } from '../data/ItemData';
import { THEME_COLORS } from '../data/ThemeTokens';

const { ccclass, property } = _decorator;

/** 宣纸业务弹窗：只展示 GameEngine 已生成的状态与结果，不自行修改数值。 */
@ccclass('PaperModalLayer')
export class PaperModalLayer extends Component {
  @property(Node) modalRoot: Node | null = null;
  @property(Label) titleLabel: Label | null = null;
  @property(Label) bodyLabel: Label | null = null;
  @property(Button) closeButton: Button | null = null;

  static instance: PaperModalLayer | null = null;

  private mode: 'none' | 'bag' | 'text' | 'market' | 'confirm' = 'none';
  private title = '';
  private body = '';
  private unsub: (() => void) | null = null;
  private eatButton: Button | null = null;
  private bagNotice = '';
  private marketNotice = '';
  private marketActions: Array<{ button: Button; label: Label; id: string; action: 'buy' | 'sell' }> = [];
  private confirmAction: (() => void) | null = null;
  private confirmButtons: Array<{ button: Button; action: 'cancel' | 'confirm' }> = [];

  onLoad(): void {
    PaperModalLayer.instance = this;
    this.ensureEatButton();
    this.ensureMarketButtons();
    this.ensureConfirmButtons();
  }
  onDestroy(): void { if (PaperModalLayer.instance === this) PaperModalLayer.instance = null; }

  onEnable(): void {
    const engine = GameApp.instance?.engine;
    if (engine) this.unsub = engine.bus.on('state:changed', () => this.refresh());
    this.refresh();
  }

  onDisable(): void { this.unsub?.(); this.unsub = null; }

  static show(title: string, body: string): void {
    const modal = PaperModalLayer.instance;
    if (!modal) return;
    modal.mode = 'text';
    modal.title = title;
    modal.body = body;
    modal.refresh();
  }

  static showBag(): void {
    const modal = PaperModalLayer.instance;
    if (!modal) return;
    modal.mode = 'bag';
    modal.title = '乾坤储物袋';
    modal.bagNotice = '';
    modal.refresh();
  }

  static showConfirm(body: string, onConfirm: () => void): void {
    const modal = PaperModalLayer.instance;
    if (!modal) return;
    modal.mode = 'confirm';
    modal.title = '重开仙途';
    modal.body = body;
    modal.confirmAction = onConfirm;
    modal.refresh();
  }

  static showMarket(): void {
    const modal = PaperModalLayer.instance;
    if (!modal) return;
    modal.mode = 'market';
    modal.title = '清虚坊市';
    modal.marketNotice = '';
    modal.refresh();
  }

  onClose(): void {
    this.mode = 'none';
    this.confirmAction = null;
    this.refresh();
  }

  private onConfirmAction(action: 'cancel' | 'confirm'): void {
    if (this.mode !== 'confirm') return;
    const callback = action === 'confirm' ? this.confirmAction : null;
    this.mode = 'none';
    this.confirmAction = null;
    this.refresh();
    callback?.();
  }

  private ensureEatButton(): void {
    if (this.eatButton || !this.modalRoot) return;
    const panel = this.modalRoot.getChildByPath('PaperPanel');
    if (!panel) return;
    let node = panel.getChildByName('BtnEatBreakPill');
    if (!node) {
      node = new Node('BtnEatBreakPill');
      node.addComponent(UITransform).setContentSize(360, 64);
      node.setPosition(0, -250, 0);
      panel.addChild(node);
      const sprite = node.addComponent(Sprite);
      sprite.color = new Color().fromHEX(THEME_COLORS.JADE);
      const label = node.addComponent(Label);
      label.string = '服食下品破境丹';
      label.fontSize = 24;
      label.fontFamily = 'KaiTi';
      label.color = new Color(244, 239, 226, 255);
    }
    this.eatButton = node.getComponent(Button) ?? node.addComponent(Button);
    this.eatButton.node.on('click', this.onEatBreakPill, this);
  }

  private ensureMarketButtons(): void {
    if (this.marketActions.length || !this.modalRoot) return;
    const panel = this.modalRoot.getChildByPath('PaperPanel');
    if (!panel) return;
    const entries: Array<{ id: string; action: 'buy' | 'sell'; text: string }> = [
      { id: 'herb', action: 'buy', text: '买草种' },
      { id: 'ore', action: 'buy', text: '买矿石' },
      { id: 'dan1', action: 'buy', text: '买下品丹' },
      { id: 'dan2', action: 'buy', text: '买中品丹' },
      { id: 'herb', action: 'sell', text: '卖草种' },
      { id: 'dan1', action: 'sell', text: '卖下品丹' },
    ];
    entries.forEach((entry, index) => {
      const node = new Node(`BtnMarket${entry.action}${entry.id}`);
      node.addComponent(UITransform).setContentSize(280, 52);
      node.setPosition(index % 2 === 0 ? -150 : 150, -55 - Math.floor(index / 2) * 62, 0);
      panel.addChild(node);
      const sprite = node.addComponent(Sprite);
      sprite.color = new Color().fromHEX(entry.action === 'buy' ? THEME_COLORS.JADE : THEME_COLORS.GOLD);
      const label = node.addComponent(Label);
      label.string = entry.text;
      label.fontSize = 20;
      label.fontFamily = 'KaiTi';
      label.color = new Color(244, 239, 226, 255);
      const button = node.getComponent(Button) ?? node.addComponent(Button);
      node.on('click', () => this.onMarketAction(entry.id, entry.action));
      this.marketActions.push({ button, label, id: entry.id, action: entry.action });
    });
  }

  private ensureConfirmButtons(): void {
    if (this.confirmButtons.length || !this.modalRoot) return;
    const panel = this.modalRoot.getChildByPath('PaperPanel');
    if (!panel) return;
    const entries: Array<{ action: 'cancel' | 'confirm'; text: string; x: number }> = [
      { action: 'cancel', text: '取消', x: -160 },
      { action: 'confirm', text: '确认重开', x: 160 },
    ];
    entries.forEach(entry => {
      const node = new Node(`BtnConfirm${entry.action}`);
      node.addComponent(UITransform).setContentSize(280, 64);
      node.setPosition(entry.x, -250, 0);
      panel.addChild(node);
      const sprite = node.addComponent(Sprite);
      sprite.color = new Color().fromHEX(entry.action === 'confirm' ? THEME_COLORS.CINNABAR : THEME_COLORS.JADE);
      const label = node.addComponent(Label);
      label.string = entry.text;
      label.fontSize = 24;
      label.fontFamily = 'KaiTi';
      label.color = new Color(244, 239, 226, 255);
      const button = node.getComponent(Button) ?? node.addComponent(Button);
      node.on('click', () => this.onConfirmAction(entry.action));
      this.confirmButtons.push({ button, action: entry.action });
    });
  }

  private onMarketAction(id: string, action: 'buy' | 'sell'): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const result = action === 'buy' ? engine.buyFromMarket(id) : engine.sellToMarket(id);
    this.marketNotice = result.message;
    this.refresh();
  }

  private onEatBreakPill(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const result = engine.eatBreakPill();
    this.bagNotice = result.message;
    this.refresh();
  }

  private refresh(): void {
    if (this.mode === 'bag') {
      const engine = GameApp.instance?.engine;
      if (engine) {
        const lines = engine.state.bag.map(item => `${ITEMS[item.t]?.n || item.n || item.t} ×${item.q ?? 1}`);
        this.body = `${lines.join('\n') || '储物袋尚空。'}\n\n占用 ${engine.state.bag.length}/${engine.getBagCapacity()} 格${this.bagNotice ? `\n\n${this.bagNotice}` : ''}`;
      }
    }
    if (this.mode === 'market') {
      const engine = GameApp.instance?.engine;
      if (engine) {
        const rows = engine.getMarketView();
        const lines = rows.slice(0, 6).map(row => `${row.name} ×${row.amount} · 买 ${row.buyPrice} / 卖 ${row.sellPrice}${row.unlocked ? '' : '（未解锁）'}`);
        this.body = `灵石 ${Math.floor(engine.state.stone)} · 草种 ${engine.state.herb} · 矿石 ${engine.state.ore}\n\n${lines.join('\n')}${this.marketNotice ? `\n\n${this.marketNotice}` : ''}`;
        this.marketActions.forEach(action => {
          const row = rows.find(item => item.id === action.id);
          action.button.node.active = true;
          action.button.interactable = !!row && row.unlocked && (action.action === 'buy' || row.owned >= row.amount);
          if (row) action.label.string = `${action.action === 'buy' ? '买' : '卖'}${row.name} ${action.action === 'buy' ? row.buyPrice : row.sellPrice}`;
        });
      }
    }
    if (this.modalRoot) this.modalRoot.active = this.mode !== 'none';
    if (this.titleLabel) this.titleLabel.string = this.title;
    if (this.bodyLabel) this.bodyLabel.string = this.body;
    if (this.closeButton) {
      this.closeButton.interactable = this.mode !== 'none';
      this.closeButton.node.active = this.mode !== 'confirm';
    }
    if (this.eatButton) {
      const engine = GameApp.instance?.engine;
      const hasDan = !!engine?.state.bag.some(x => x.t === 'dan1');
      this.eatButton.node.active = this.mode === 'bag' && hasDan;
      this.eatButton.interactable = this.mode === 'bag' && hasDan;
    }
    this.marketActions.forEach(action => {
      action.button.node.active = this.mode === 'market';
    });
    this.confirmButtons.forEach(action => {
      action.button.node.active = this.mode === 'confirm';
      action.button.interactable = this.mode === 'confirm';
    });
  }
}
