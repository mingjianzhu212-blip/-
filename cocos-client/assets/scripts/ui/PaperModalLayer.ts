import { _decorator, Component, Button, Label, Node, Sprite, SpriteFrame, UIOpacity, UITransform, Color, Vec3, Tween, tween, resources } from 'cc';
import { GameApp } from './GameApp';
import { ITEMS } from '../data/ItemData';
import { THEME_COLORS } from '../data/ThemeTokens';

const { ccclass, property } = _decorator;

export interface PaperMenuAction {
  label: string;
  enabled?: boolean;
  run: () => string;
}

export interface PaperMenuSpec {
  title: string;
  body: string;
  actions: PaperMenuAction[];
}

/** 宣纸业务弹窗：只展示 GameEngine 已生成的状态与结果，不自行修改数值。 */
@ccclass('PaperModalLayer')
export class PaperModalLayer extends Component {
  @property(Node) modalRoot: Node | null = null;
  @property(Label) titleLabel: Label | null = null;
  @property(Label) bodyLabel: Label | null = null;
  @property(Button) closeButton: Button | null = null;

  static instance: PaperModalLayer | null = null;

  get isOpen(): boolean {
    return this.mode !== 'none';
  }

  private mode: 'none' | 'bag' | 'text' | 'market' | 'confirm' | 'workshop' | 'menu' = 'none';
  private title = '';
  private body = '';
  private unsub: (() => void) | null = null;
  private eatButton: Button | null = null;
  private eatLabel: Label | null = null;
  private equipButton: Button | null = null;
  private bagNotice = '';
  private marketNotice = '';
  private workshopBld: 'alchemy' | 'forge' = 'alchemy';
  private workshopNotice = '';
  private workshopRecipeButtons: Array<{ button: Button; label: Label; recipeId: string }> = [];
  private workshopUpgradeButton: { button: Button; label: Label } | null = null;
  private workshopEnhanceButton: { button: Button; label: Label } | null = null;
  private menuBuilder: ((notice: string) => PaperMenuSpec) | null = null;
  private menuNotice = '';
  private menuButtons: Array<{ button: Button; label: Label; run: (() => string) | null }> = [];
  private marketActions: Array<{ button: Button; label: Label; id: string; action: 'buy' | 'sell' }> = [];
  private confirmAction: (() => void) | null = null;
  private confirmButtons: Array<{ button: Button; action: 'cancel' | 'confirm' }> = [];

  onLoad(): void {
    PaperModalLayer.instance = this;
    this.decorateModalPanel();
    this.ensureEatButton();
    this.ensureMarketButtons();
    this.ensureConfirmButtons();
    this.ensureWorkshopButtons();
    this.ensureMenuButtons();
  }

  private applyPackSprite(sprite: Sprite | null, resPath: string, sliced = false): void {
    if (!sprite) return;
    const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
    if (sliced && typeof Sprite !== 'undefined' && Sprite.Type) {
      sprite.type = Sprite.Type.SLICED;
      if (sizeModeEnum?.CUSTOM !== undefined) {
        (sprite as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
      }
    }
    const loader = resources as { load?: (p: string, t: unknown, cb: (err: unknown, sf: SpriteFrame | null) => void) => void } | undefined;
    loader?.load?.(`${resPath}/spriteFrame`, SpriteFrame, (err, sf) => {
      if (!err && sf && sprite.isValid) {
        if (sliced && Sprite.Type) {
          sprite.type = Sprite.Type.SLICED;
          if (sizeModeEnum?.CUSTOM !== undefined) {
            (sprite as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
          }
        }
        sprite.spriteFrame = sf;
      }
    });
  }

  /** 为全游二级弹窗绑定新版 132 宣纸卷轴底框与青瓷/朱砂九宫格按钮（严禁 Graphics）。 */
  private decorateModalPanel(): void {
    if (!this.modalRoot) return;
    const panel = this.modalRoot.getChildByPath('PaperPanel');
    if (panel) {
      const panelSp = panel.getComponent(Sprite) ?? panel.addComponent(Sprite);
      panelSp.enabled = true;
      panelSp.color = new Color(255, 255, 255, 255);
      this.applyPackSprite(panelSp, 'art/ui/ui_panel_scroll', true);
    }
    if (this.closeButton?.node) {
      const cn = this.closeButton.node;
      const csp = cn.getComponent(Sprite) ?? cn.addComponent(Sprite);
      csp.enabled = true;
      csp.color = new Color(255, 255, 255, 255);
      this.applyPackSprite(csp, 'art/ui/ui_btn_celadon', true);
    }
  }
  onDestroy(): void { if (PaperModalLayer.instance === this) PaperModalLayer.instance = null; }

  private closeClickHandler: (() => void) | null = null;

  onEnable(): void {
    if (this.closeButton?.node) {
      this.closeClickHandler = () => this.onClose();
      this.closeButton.node.on(Button.EventType.CLICK, this.closeClickHandler, this);
    }
    const engine = GameApp.instance?.engine;
    if (engine) this.unsub = engine.bus.on('state:changed', () => this.refresh());
    this.refresh();
  }

  onDisable(): void {
    if (this.closeButton?.node?.isValid && this.closeClickHandler) {
      this.closeButton.node.off(Button.EventType.CLICK, this.closeClickHandler, this);
    }
    this.closeClickHandler = null;
    this.unsub?.();
    this.unsub = null;
  }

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

  static showWorkshop(bld: 'alchemy' | 'forge'): void {
    const modal = PaperModalLayer.instance;
    if (!modal) return;
    modal.mode = 'workshop';
    modal.workshopBld = bld;
    modal.title = bld === 'alchemy' ? '清虚丹鼎谱' : '百炼器道谱';
    modal.workshopNotice = '';
    modal.refresh();
  }

  static showMenu(builder: (notice: string) => PaperMenuSpec): void {
    const modal = PaperModalLayer.instance;
    if (!modal) return;
    modal.mode = 'menu';
    modal.menuBuilder = builder;
    modal.menuNotice = '';
    modal.refresh();
  }

  onClose(): void {
    this.mode = 'none';
    this.confirmAction = null;
    this.menuBuilder = null;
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

  private makeButton(
    panel: Node,
    name: string,
    text: string,
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    onClick: () => void,
  ): { button: Button; label: Label } {
    const node = new Node(name);
    node.layer = panel.layer;
    node.addComponent(UITransform).setContentSize(width, height);
    node.setPosition(x, y, 0);
    panel.addChild(node);
    const sprite = node.addComponent(Sprite);
    sprite.color = new Color(255, 255, 255, 255);
    const texPath = color === THEME_COLORS.CINNABAR ? 'art/ui/ui_btn_cinnabar' : 'art/ui/ui_btn_celadon';
    this.applyPackSprite(sprite, texPath, true);
    const labelNode = new Node(`${name}Text`);
    labelNode.layer = panel.layer;
    labelNode.addComponent(UITransform).setContentSize(width - 12, height);
    node.addChild(labelNode);
    const label = labelNode.addComponent(Label);
    label.string = text;
    label.fontSize = height >= 60 ? 23 : 19;
    label.fontFamily = 'KaiTi';
    label.color = new Color(250, 246, 236, 255);
    const button = node.addComponent(Button);
    node.on('click', onClick, this);
    return { button, label };
  }

  private ensureEatButton(): void {
    if (this.eatButton || !this.modalRoot) return;
    const panel = this.modalRoot.getChildByPath('PaperPanel');
    if (!panel) return;
    const eatMade = this.makeButton(panel, 'BtnEatBreakPill', '服食灵丹', -150, -245, 276, 58, THEME_COLORS.JADE, () => this.onEatBreakPill());
    this.eatButton = eatMade.button;
    this.eatLabel = eatMade.label;
    const equipMade = this.makeButton(panel, 'BtnAutoEquip', '一键换装', 150, -245, 276, 58, THEME_COLORS.CINNABAR, () => this.onAutoEquip());
    this.equipButton = equipMade.button;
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
      const made = this.makeButton(
        panel,
        `BtnMarket${entry.action}${entry.id}`,
        entry.text,
        index % 2 === 0 ? -150 : 150,
        -55 - Math.floor(index / 2) * 62,
        280,
        52,
        entry.action === 'buy' ? THEME_COLORS.JADE : THEME_COLORS.GOLD,
        () => this.onMarketAction(entry.id, entry.action),
      );
      this.marketActions.push({ button: made.button, label: made.label, id: entry.id, action: entry.action });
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
      const made = this.makeButton(
        panel,
        `BtnConfirm${entry.action}`,
        entry.text,
        entry.x,
        -250,
        280,
        64,
        entry.action === 'confirm' ? THEME_COLORS.CINNABAR : THEME_COLORS.JADE,
        () => this.onConfirmAction(entry.action),
      );
      this.confirmButtons.push({ button: made.button, action: entry.action });
    });
  }

  private ensureWorkshopButtons(): void {
    if (this.workshopRecipeButtons.length || !this.modalRoot) return;
    const panel = this.modalRoot.getChildByPath('PaperPanel');
    if (!panel) return;
    for (let i = 0; i < 4; i++) {
      const idx = i;
      const made = this.makeButton(
        panel,
        `BtnWorkshopRecipe${i}`,
        `开炉配方${i + 1}`,
        i % 2 === 0 ? -150 : 150,
        -118 - Math.floor(i / 2) * 58,
        280,
        50,
        THEME_COLORS.JADE,
        () => this.onWorkshopCraft(idx),
      );
      this.workshopRecipeButtons.push({ button: made.button, label: made.label, recipeId: '' });
    }
    this.workshopUpgradeButton = this.makeButton(
      panel,
      'BtnWorkshopUpgrade',
      '升级工坊',
      -150,
      -242,
      280,
      50,
      THEME_COLORS.GOLD,
      () => this.onWorkshopUpgrade(),
    );
    this.workshopEnhanceButton = this.makeButton(
      panel,
      'BtnWorkshopEnhance',
      '淬炼法宝',
      150,
      -242,
      280,
      50,
      THEME_COLORS.CINNABAR,
      () => this.onWorkshopEnhance(),
    );
  }

  private onWorkshopCraft(slotIdx: number): void {
    const engine = GameApp.instance?.engine;
    const recipeId = this.workshopRecipeButtons[slotIdx]?.recipeId;
    if (!engine || !recipeId) return;
    const res = engine.craftItem(this.workshopBld, recipeId);
    this.workshopNotice = res.message;
    this.refresh();
  }

  private onWorkshopUpgrade(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const id = this.workshopBld === 'alchemy' ? 'dan' : 'forge';
    const res = engine.upgradeBuilding(id);
    this.workshopNotice = res.message;
    this.refresh();
  }

  private onWorkshopEnhance(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const res = engine.forgeWeapon();
    this.workshopNotice = res.message;
    this.refresh();
  }

  private ensureMenuButtons(): void {
    if (this.menuButtons.length || !this.modalRoot) return;
    const panel = this.modalRoot.getChildByPath('PaperPanel');
    if (!panel) return;
    for (let i = 0; i < 6; i++) {
      const idx = i;
      const made = this.makeButton(
        panel,
        `BtnPaperMenu${i}`,
        `选项${i + 1}`,
        i % 2 === 0 ? -150 : 150,
        -118 - Math.floor(i / 2) * 58,
        280,
        48,
        i >= 4 ? THEME_COLORS.CINNABAR : i >= 2 ? THEME_COLORS.GOLD : THEME_COLORS.JADE,
        () => this.onMenuButtonClick(idx),
      );
      this.menuButtons.push({ button: made.button, label: made.label, run: null });
    }
  }

  private onMenuButtonClick(idx: number): void {
    const slot = this.menuButtons[idx];
    if (!slot?.run) return;
    this.menuNotice = slot.run();
    this.refresh();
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
    const result = engine.useBestPill();
    this.bagNotice = result.message;
    this.refresh();
  }

  private onAutoEquip(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const result = engine.autoEquipBest();
    this.bagNotice = result.message;
    this.refresh();
  }

  private refresh(): void {
    if (this.mode === 'bag') {
      const engine = GameApp.instance?.engine;
      if (engine) {
        this.body = engine.getBagSummaryText(this.bagNotice);
      }
    }
    if (this.mode === 'market') {
      const engine = GameApp.instance?.engine;
      if (engine) {
        const rows = engine.getMarketView();
        const lines = rows.slice(0, 6).map(row => `${row.name} ×${row.amount} · 买 ${row.buyPrice} / 卖 ${row.sellPrice}${row.unlocked ? '' : '（未解锁）'}`);
        this.body = `灵石 ${Math.floor(engine.state.stone)} · 草种 ${Math.floor(engine.state.herb)} · 矿石 ${Math.floor(engine.state.ore)}\n\n${lines.join('\n')}${this.marketNotice ? `\n\n${this.marketNotice}` : ''}`;
        this.marketActions.forEach(action => {
          const row = rows.find(item => item.id === action.id);
          action.button.node.active = true;
          action.button.interactable = !!row && row.unlocked && (action.action === 'buy' || row.owned >= row.amount);
          if (row) action.label.string = `${action.action === 'buy' ? '买' : '卖'}${row.name} ${action.action === 'buy' ? row.buyPrice : row.sellPrice}`;
        });
      }
    }
    if (this.mode === 'workshop') {
      const engine = GameApp.instance?.engine;
      if (engine) {
        const ws = engine.getWorkshopView(this.workshopBld);
        this.title = ws.title;
        const lines = ws.recipes.map((r, i) => {
          const lockTag = r.unlocked ? `成丹率 ${r.ratePct}%` : `需 Lv.${r.reqLv}`;
          return `${i + 1}.【${r.name}】(${lockTag})\n   ${r.matsText}`;
        });
        this.body = `${ws.headerText}\n\n${lines.join('\n')}${this.workshopNotice ? `\n\n${this.workshopNotice}` : ''}`;
        this.workshopRecipeButtons.forEach((slot, idx) => {
          const r = ws.recipes[idx];
          slot.recipeId = r?.recipeId ?? '';
          slot.button.node.active = !!r;
          slot.button.interactable = !!r && r.canCraft;
          if (r) slot.label.string = `${r.unlocked ? '炼' : '锁'}·${r.name.slice(0, 6)} ${r.ratePct}%`;
        });
        if (this.workshopUpgradeButton) {
          this.workshopUpgradeButton.button.interactable = ws.canUpgrade;
          this.workshopUpgradeButton.label.string = ws.upgradeText.slice(0, 14);
        }
        if (this.workshopEnhanceButton) {
          this.workshopEnhanceButton.button.interactable = ws.canEnhance;
          this.workshopEnhanceButton.label.string = ws.enhanceText.slice(0, 14);
        }
      }
    }
    if (this.mode === 'menu' && this.menuBuilder) {
      const spec = this.menuBuilder(this.menuNotice);
      this.title = spec.title;
      this.body = spec.body;
      this.menuButtons.forEach((slot, idx) => {
        const act = spec.actions[idx];
        slot.run = act?.run ?? null;
        slot.button.node.active = !!act;
        slot.button.interactable = !!act && (act.enabled ?? true);
        if (act) slot.label.string = act.label;
      });
    }
    const wasOpen = !!this.modalRoot?.active;
    if (this.modalRoot) this.modalRoot.active = this.mode !== 'none';
    if (!wasOpen && this.mode !== 'none' && this.modalRoot) {
      const panel = this.modalRoot.getChildByPath('PaperPanel');
      if (panel && typeof tween === 'function') {
        Tween?.stopAllByTarget?.(panel);
        panel.setScale(0.94, 0.94, 1);
        tween(panel).to(0.18, { scale: new Vec3(1, 1, 1) }, { easing: 'sineOut' }).start();
        const op = panel.getComponent(UIOpacity) ?? panel.addComponent(UIOpacity);
        if (op) {
          Tween?.stopAllByTarget?.(op);
          op.opacity = 120;
          tween(op).to(0.18, { opacity: 255 }, { easing: 'sineOut' }).start();
        }
      }
    }
    if (this.titleLabel) this.titleLabel.string = this.title;
    if (this.bodyLabel) this.bodyLabel.string = this.body;
    if (this.closeButton) {
      this.closeButton.interactable = this.mode !== 'none';
      this.closeButton.node.active = this.mode !== 'confirm';
    }
    if (this.eatButton) {
      const engine = GameApp.instance?.engine;
      const pillId = engine?.findUsablePillId() ?? null;
      const hasDan = !!pillId;
      this.eatButton.node.active = this.mode === 'bag';
      this.eatButton.interactable = this.mode === 'bag' && hasDan;
      if (this.eatLabel) {
        this.eatLabel.string = pillId ? `服食${ITEMS[pillId]?.n || '灵丹'}` : '暂无灵丹';
      }
    }
    if (this.equipButton) {
      const engine = GameApp.instance?.engine;
      const canEquip = !!engine?.hasEquippableUpgrade();
      this.equipButton.node.active = this.mode === 'bag';
      this.equipButton.interactable = this.mode === 'bag' && canEquip;
    }
    this.marketActions.forEach(action => {
      action.button.node.active = this.mode === 'market';
    });
    if (this.mode !== 'workshop') {
      this.workshopRecipeButtons.forEach(slot => { slot.button.node.active = false; });
    }
    if (this.workshopUpgradeButton) {
      this.workshopUpgradeButton.button.node.active = this.mode === 'workshop';
    }
    if (this.workshopEnhanceButton) {
      this.workshopEnhanceButton.button.node.active = this.mode === 'workshop' && this.workshopBld === 'forge';
    }
    if (this.mode !== 'menu') {
      this.menuButtons.forEach(slot => { slot.button.node.active = false; });
    }
    this.confirmButtons.forEach(action => {
      action.button.node.active = this.mode === 'confirm';
      action.button.interactable = this.mode === 'confirm';
    });
  }
}
