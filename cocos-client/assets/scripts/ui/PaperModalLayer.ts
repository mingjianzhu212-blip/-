import { _decorator, Component, Button, Graphics, Label, Node, Sprite, UIOpacity, UITransform, Color, Vec3, Tween, tween } from 'cc';
import { GameApp } from './GameApp';
import { ITEMS } from '../data/ItemData';
import { ART_PATHS } from '../data/AssetPaths';
import { THEME_COLORS } from '../data/ThemeTokens';
import { CocosArtLoader } from './CocosArtLoader';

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

  /** 为全游二级弹窗绘制古木画轴 + 双线鎏金宣纸框 + 标题朱砂纹饰，告别素白方框。 */
  private decorateModalPanel(): void {
    if (!this.modalRoot || typeof Graphics !== 'function') return;
    const panel = this.modalRoot.getChildByPath('PaperPanel');
    if (!panel || panel.getChildByName('ModalScrollDecor')) return;
    const ui = panel.getComponent(UITransform);
    const w = ui?.width || 650;
    const h = ui?.height || 760;

    // 隐藏原始平庸矩形贴图（不设 color.a=0，防子节点级联透明）
    const oldSp = panel.getComponent(Sprite);
    if (oldSp) {
      oldSp.color = new Color(255, 255, 255, 255);
      oldSp.spriteFrame = null;
      oldSp.enabled = false;
    }

    const decor = new Node('ModalScrollDecor');
    decor.layer = panel.layer;
    decor.addComponent(UITransform).setContentSize(w + 24, h + 28);
    panel.addChild(decor);
    (decor as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);

    const g = decor.getComponent(Graphics) ?? decor.addComponent(Graphics);
    g.clear();
    // 柔和宣纸浮影
    g.fillColor = new Color(36, 28, 20, 62);
    g.roundRect(-w / 2 + 4, -h / 2 - 5, w, h, 18);
    g.fill();
    // 宣纸主体
    g.fillColor = new Color(252, 248, 238, 248);
    g.roundRect(-w / 2, -h / 2, w, h, 18);
    g.fill();
    // 顶/底古木画轴滚筒
    g.fillColor = new Color(156, 120, 72, 235);
    g.roundRect(-w / 2 - 10, h / 2 - 10, w + 20, 16, 8);
    g.fill();
    g.roundRect(-w / 2 - 10, -h / 2 - 6, w + 20, 16, 8);
    g.fill();
    // 鎏金轴头
    g.fillColor = new Color(214, 174, 96, 255);
    g.roundRect(-w / 2 - 14, h / 2 - 12, 16, 20, 5);
    g.fill();
    g.roundRect(w / 2 - 2, h / 2 - 12, 16, 20, 5);
    g.fill();
    g.roundRect(-w / 2 - 14, -h / 2 - 8, 16, 20, 5);
    g.fill();
    g.roundRect(w / 2 - 2, -h / 2 - 8, 16, 20, 5);
    g.fill();
    // 外鎏金边框与内细线
    g.strokeColor = new Color(198, 164, 104, 225);
    g.lineWidth = 2.4;
    g.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 16);
    g.stroke();
    g.strokeColor = new Color(198, 164, 104, 100);
    g.lineWidth = 1.2;
    g.roundRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 12);
    g.stroke();
    // 标题卷眉底带与分割线
    g.fillColor = new Color(242, 234, 214, 220);
    g.roundRect(-w / 2 + 20, h / 2 - 78, w - 40, 52, 10);
    g.fill();
    g.strokeColor = new Color(198, 164, 104, 165);
    g.lineWidth = 1.4;
    g.moveTo(-w / 2 + 28, h / 2 - 86);
    g.lineTo(w / 2 - 28, h / 2 - 86);
    g.stroke();
    // 标题两侧朱砂印点
    g.fillColor = new Color(166, 45, 38, 220);
    g.circle(-w / 2 + 42, h / 2 - 52, 5);
    g.fill();
    g.circle(w / 2 - 42, h / 2 - 52, 5);
    g.fill();

    // 美化关闭按钮「合上」为精致朱砂鎏金印牌
    if (this.closeButton?.node) {
      const cn = this.closeButton.node;
      const cui = cn.getComponent(UITransform);
      const cw = cui?.width || 168;
      const ch = cui?.height || 50;
      const csp = cn.getComponent(Sprite);
      if (csp) {
        csp.color = new Color(255, 255, 255, 255);
        csp.spriteFrame = null;
        csp.enabled = false;
      }
      if (!cn.getChildByName('ClosePillBg')) {
        const cbg = new Node('ClosePillBg');
        cbg.layer = cn.layer;
        cbg.addComponent(UITransform).setContentSize(cw, ch);
        cn.addChild(cbg);
        (cbg as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
        const cg = cbg.addComponent(Graphics);
        cg.fillColor = new Color(248, 240, 224, 245);
        cg.roundRect(-cw / 2, -ch / 2, cw, ch, Math.round(ch * 0.45));
        cg.fill();
        cg.strokeColor = new Color(166, 45, 38, 210);
        cg.lineWidth = 2;
        cg.roundRect(-cw / 2 + 1, -ch / 2 + 1, cw - 2, ch - 2, Math.round(ch * 0.43));
        cg.stroke();
      }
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
    if (typeof Graphics === 'function') {
      const bgNode = new Node(`${name}PillBg`);
      bgNode.layer = panel.layer;
      bgNode.addComponent(UITransform).setContentSize(width, height);
      node.addChild(bgNode);
      const g = bgNode.addComponent(Graphics);
      const r = Math.round(height * 0.44);
      g.fillColor = new Color(36, 28, 20, 42);
      g.roundRect(-width / 2 + 1, -height / 2 - 2, width, height, r);
      g.fill();
      g.fillColor = new Color().fromHEX(color);
      g.roundRect(-width / 2, -height / 2, width, height, r);
      g.fill();
      g.strokeColor = new Color(222, 184, 108, 225);
      g.lineWidth = 2;
      g.roundRect(-width / 2 + 1, -height / 2 + 1, width - 2, height - 2, Math.max(4, r - 1));
      g.stroke();
    } else {
      const sprite = node.addComponent(Sprite);
      sprite.color = new Color().fromHEX(color);
      const template = this.closeButton?.node.getComponent(Sprite);
      if (template?.spriteFrame) sprite.spriteFrame = template.spriteFrame;
      else void CocosArtLoader.shared.apply(sprite, ART_PATHS.UI_PAPER_BUTTON);
    }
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
