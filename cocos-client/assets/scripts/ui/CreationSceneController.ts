import { _decorator, Button, Color, Component, director, EditBox, Label, Node, ProgressBar, Sprite, UITransform } from 'cc';
import { CreationLogic } from '../core/CreationLogic';
import { createInitialState } from '../core/GameState';
import { PathId, SexId } from '../data/GameConfig';
import { QUALITY_COLORS, STARTER_THEME_COLORS } from '../data/ThemeTokens';
import { ART_132, sf } from './ArtRegistry';
import { applySprite } from './AssetLoader';
import { setSlicedSprite } from './SubViewKit';
import { CreationStageVFX } from './CreationStageVFX';
import { GameApp } from './GameApp';
import { GameRoot } from './GameRoot';
import { InkMotion } from './InkMotion';

const { ccclass, property } = _decorator;

/**
 * 测灵台一屏式 30 秒创角控制器（合入 starter 套件规范）
 * 对应场景：assets/scenes/CreationScene.scene（750×1334，淡墨宣纸工笔风）
 */
@ccclass('CreationSceneController')
export class CreationSceneController extends Component {
  @property(Sprite) bgSprite: Sprite | null = null;
  @property(Sprite) portraitSprite: Sprite | null = null;
  @property(EditBox) nameInput: EditBox | null = null;
  @property(Label) mottoLabel: Label | null = null;
  @property(Label) pathBriefLabel: Label | null = null;

  @property(ProgressBar) barWu: ProgressBar | null = null;
  @property(ProgressBar) barQi: ProgressBar | null = null;
  @property(ProgressBar) barGu: ProgressBar | null = null;
  @property(ProgressBar) barMind: ProgressBar | null = null;

  @property([Label]) aptitudeLabels: Label[] = [];
  @property([Label]) fateNameLabels: Label[] = [];
  @property([Label]) fateDescLabels: Label[] = [];
  @property([Button]) sexButtons: Button[] = [];
  @property([Button]) pathButtons: Button[] = [];
  @property([Button]) fateLockButtons: Button[] = [];
  @property(Button) rerollButton: Button | null = null;
  @property(Button) enterButton: Button | null = null;

  private readonly logic = new CreationLogic();
  private portraitKey = '';
  private initialized = false;
  private transitioning = false;
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];
  private pressUnbinds: Array<() => void> = [];
  private stageVfx: CreationStageVFX | null = null;

  onEnable(): void {
    // 读档续玩闭环：若本地已有有效角色存档，自动直达主场景
    if (GameRoot.current?.hasValidSave) {
      director.loadScene('MainGameScene');
      return;
    }
    this.transitioning = false;
    this.bindEvents();
    this.ensureStageVfx();
    if (!this.initialized) {
      this.logic.rollRandomName();
      this.initialized = true;
    }
    void applySprite(this.bgSprite, sf(ART_132.scenes.celingtai));
    const diceSp = this.findDescendantByName(this.node, 'BtnDice')?.getComponent(Sprite);
    if (diceSp) void applySprite(diceSp, sf(ART_132.ui.iconDice));
    InkMotion.fadeIn(this.node, 0.25);
    this.refreshUI();
    this.syncNameInput();
    this.scheduleOnce?.(() => {
      this.syncNameInput();
      this.refreshSelectionStates();
    }, 0);
  }

  onDisable(): void {
    this.unbindEvents();
  }

  public onSelectMale(): void {
    this.logic.setSex('m');
    this.refreshUI();
  }

  public onSelectFemale(): void {
    this.logic.setSex('f');
    this.refreshUI();
  }

  public onRollName(): void {
    const name = this.logic.rollRandomName();
    if (this.nameInput) this.nameInput.string = name;
    this.syncNameInput();
    InkMotion.popElastic(this.findDescendantByName(this.node, 'BtnDice'));
  }

  public onSelectPath(_event: unknown, pathId: string): void {
    this.logic.setPath(pathId as PathId);
    this.refreshUI();
    InkMotion.fadeIn(this.portraitSprite?.node, 0.24);
    InkMotion.popElastic(this.mottoLabel?.node?.parent ?? this.mottoLabel?.node, 0.97, 1.02, 0.16);
  }

  public onToggleFateLock(_event: unknown, slotIndex: string): void {
    this.logic.toggleLock(Number(slotIndex));
    this.refreshUI();
    InkMotion.popElastic(this.fateLockButtons[Number(slotIndex)]?.node, 0.95, 1.03, 0.14);
  }

  public onRerollFates(): void {
    this.logic.rerollFates();
    this.refreshUI();
    this.fateNameLabels.forEach((lbl) => InkMotion.popElastic(lbl?.node?.parent ?? lbl?.node, 0.97, 1.02, 0.18));
  }

  public onEnterWorld(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    if (this.nameInput && this.nameInput.string.trim()) {
      this.logic.name = this.nameInput.string.trim();
    }
    const payload = this.logic.toCreationPayload();
    const enter = (): void => {
      const root = GameRoot.current;
      if (root) {
        root.engine.state = createInitialState(payload);
        root.hasValidSave = true;
        root.saveManager.save(root.engine.state);
        root.engine.bus.emit('state:changed', root.engine.state);
        director.loadScene('MainGameScene');
        return;
      }
      GameApp.instance?.startNewCharacter(payload);
    };
    InkMotion.fadeOut(this.node, 0.2, enter);
  }

  private bindEvents(): void {
    this.unbindEvents();
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
      this.pressUnbinds.push(InkMotion.bindPressScale(node));
    };
    this.sexButtons.forEach((btn, idx) =>
      bind(btn?.node, () => (idx === 1 ? this.onSelectFemale() : this.onSelectMale())),
    );
    const pathOrder: PathId[] = ['sword', 'body', 'dan', 'array'];
    this.pathButtons.forEach((btn, idx) =>
      bind(btn?.node, () => this.onSelectPath(null, pathOrder[idx] ?? 'sword')),
    );
    this.fateLockButtons.forEach((btn, idx) =>
      bind(btn?.node, () => this.onToggleFateLock(null, String(idx))),
    );
    bind(this.rerollButton?.node, () => this.onRerollFates());
    bind(this.enterButton?.node, () => this.onEnterWorld());
    bind(this.findDescendantByName(this.node, 'BtnDice'), () => this.onRollName());
  }

  private unbindEvents(): void {
    for (const { node, handler } of this.boundHandlers) {
      if (node?.isValid) node.off(Button.EventType.CLICK, handler, this);
    }
    this.boundHandlers = [];
    this.pressUnbinds.forEach(fn => fn());
    this.pressUnbinds = [];
  }

  private findDescendantByName(root: Node | null, name: string): Node | null {
    if (!root) return null;
    if (root.name === name) return root;
    for (const child of root.children) {
      const found = this.findDescendantByName(child, name);
      if (found) return found;
    }
    return null;
  }

  private ensureStageVfx(): void {
    if (this.stageVfx?.isValid) return;
    let vfxNode = this.node.getChildByName('CreationStageVfxLayer');
    if (!vfxNode) {
      vfxNode = new Node('CreationStageVfxLayer');
      vfxNode.layer = this.node.layer;
      this.node.addChild(vfxNode);
      const bgIdx = this.node.children.findIndex(c => c.name === 'BG');
      const nodeAny = vfxNode as unknown as { setSiblingIndex?: (idx: number) => void };
      nodeAny.setSiblingIndex?.(bgIdx >= 0 ? bgIdx + 1 : 1);
    }
    this.stageVfx = vfxNode.getComponent(CreationStageVFX) ?? vfxNode.addComponent(CreationStageVFX);
    this.stageVfx.configure(this.portraitSprite?.node ?? null, this.enterButton?.node ?? null);
  }

  private refreshUI(): void {
    const p = this.logic.getPathConfig();
    this.stageVfx?.setAccentHex(p.color);
    if (this.mottoLabel) {
      this.mottoLabel.string = Array.from(p.motto).join('\n');
      this.mottoLabel.color = new Color().fromHEX('#FAF6EC');
      const stampBg = this.mottoLabel.node.parent?.getComponent(Sprite);
      if (stampBg) stampBg.color = new Color().fromHEX('#8E2320');
    }
    if (this.pathBriefLabel) {
      this.pathBriefLabel.string = p.brief;
      this.pathBriefLabel.color = new Color().fromHEX(STARTER_THEME_COLORS.inkPrimary);
    }
    if (this.nameInput && !this.nameInput.string) this.nameInput.string = this.logic.name;

    const apt = this.logic.getAptitudes();
    const aptVals = [apt.comprehension, apt.fortune, apt.root, apt.mind];
    const bars = [this.barWu, this.barQi, this.barGu, this.barMind];
    bars.forEach((bar, i) => {
      if (!bar) return;
      const val = aptVals[i] ?? 50;
      bar.progress = val / 100;
      const fillHex = val >= 92 ? '#B83B2A' : val >= 82 ? '#C68B3A' : val >= 70 ? '#287577' : '#8C7A5B';
      const barSprite = (bar as unknown as { barSprite?: Sprite | null }).barSprite
        ?? bar.node.getChildByName('Bar')?.getComponent(Sprite);
      if (barSprite) barSprite.color = new Color().fromHEX(fillHex);
    });

    const texts = [
      `悟性 ${apt.comprehension}`,
      `气运 ${apt.fortune}`,
      `根骨 ${apt.root}`,
      `道心 ${apt.mind}`,
    ];
    this.aptitudeLabels.forEach((label, idx) => {
      if (texts[idx]) {
        const val = aptVals[idx] ?? 50;
        label.string = texts[idx];
        label.color = new Color().fromHEX(val >= 92 ? STARTER_THEME_COLORS.cinnabarRed : STARTER_THEME_COLORS.inkPrimary);
      }
    });

    const rarityTag: Record<'q-red' | 'q-gold' | 'q-purple' | 'q-blue', string> = {
      'q-red': '【红·仙品】',
      'q-gold': '【金·绝品】',
      'q-purple': '【紫·灵品】',
      'q-blue': '【青·上品】',
    };
    this.logic.fates.forEach((f, idx) => {
      const locked = this.logic.lockedSlots[idx];
      if (this.fateNameLabels[idx]) {
        this.fateNameLabels[idx].string = `${rarityTag[f.q] ?? ''}${f.name}${locked ? ' · 已锁' : ''}`;
        this.fateNameLabels[idx].color = new Color().fromHEX(QUALITY_COLORS[f.q]);
      }
      if (this.fateDescLabels[idx]) {
        this.fateDescLabels[idx].string = f.desc;
        this.fateDescLabels[idx].color = new Color().fromHEX(STARTER_THEME_COLORS.inkPrimary);
      }
      this.setButtonVisual(this.fateLockButtons[idx], locked, STARTER_THEME_COLORS.cinnabarRed);
      const lockLabel = this.findLabel(this.fateLockButtons[idx]?.node);
      if (lockLabel) lockLabel.string = locked ? '已锁' : '锁定';
    });

    this.refreshSelectionStates();

    const targetPortrait =
      this.logic.sex === 'f' ? sf(ART_132.portraits.female) : sf(ART_132.portraits.male);
    if (this.portraitKey !== targetPortrait) {
      this.portraitKey = targetPortrait;
      void applySprite(this.portraitSprite, targetPortrait);
      InkMotion.fadeIn(this.portraitSprite?.node, 0.28);
    }
  }

  private syncNameInput(): void {
    if (!this.nameInput) return;
    const name = this.nameInput.string.trim();
    if (this.nameInput.textLabel) {
      this.nameInput.textLabel.string = name;
      this.nameInput.textLabel.node.setPosition(0, 0, 0);
    }
    if (this.nameInput.placeholderLabel) {
      this.nameInput.placeholderLabel.node.active = !name;
      this.nameInput.placeholderLabel.node.setPosition(0, 0, 0);
    }
  }

  private refreshSelectionStates(): void {
    this.sexButtons.forEach((button, idx) => {
      const selected = this.logic.sex === ((idx === 1 ? 'f' : 'm') as SexId);
      this.setButtonVisual(button, selected, STARTER_THEME_COLORS.inkPrimary);
    });
    const pathOrder: PathId[] = ['sword', 'body', 'dan', 'array'];
    this.pathButtons.forEach((button, idx) => {
      this.setButtonVisual(button, this.logic.path === pathOrder[idx], STARTER_THEME_COLORS.inkPrimary);
    });
    this.setButtonVisual(this.rerollButton, false, STARTER_THEME_COLORS.inkPrimary);
    this.setButtonVisual(this.enterButton, true, STARTER_THEME_COLORS.cinnabarRed);
  }

  private setButtonVisual(button: Button | null, selected: boolean, selectedBg: string): void {
    if (!button) return;
    const isCinnabar = selected && selectedBg.toUpperCase() === STARTER_THEME_COLORS.cinnabarRed.toUpperCase();
    const texPath = isCinnabar ? ART_132.ui.btnCinnabar : ART_132.ui.btnCeladon;
    const sprite = button.node.getComponent(Sprite);
    if (sprite) {
      const ui = button.node.getComponent(UITransform);
      setSlicedSprite(button.node, texPath, ui?.width || 132, ui?.height || 48);
      sprite.color = selected ? new Color(255, 255, 255, 255) : new Color(242, 236, 224, 235);
    }
    const baseColor = selected ? new Color(255, 255, 255, 255) : new Color(242, 236, 224, 235);
    button.normalColor = baseColor.clone();
    button.hoverColor = new Color(255, 255, 255, 255);
    button.pressedColor = new Color(224, 218, 206, 255);
    button.disabledColor = new Color(200, 194, 182, 160);
    const label = this.findLabel(button.node);
    if (label) {
      label.color = new Color().fromHEX(
        selected ? STARTER_THEME_COLORS.paperCard : STARTER_THEME_COLORS.inkPrimary,
      );
    }
  }

  private findLabel(node: Node | null): Label | null {
    if (!node) return null;
    return node.getComponent(Label)
      ?? node.getChildByName(`${node.name}Text`)?.getComponent(Label)
      ?? node.children.map(child => child.getComponent(Label)).find((label): label is Label => !!label)
      ?? null;
  }
}
