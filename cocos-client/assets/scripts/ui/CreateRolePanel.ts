import { _decorator, Component, EditBox, Label, Node, ProgressBar, Sprite, Button, Color } from 'cc';
import { CreationLogic } from '../core/CreationLogic';
import { ART_PATHS } from '../data/AssetPaths';
import { PathId, SexId } from '../data/GameConfigs';
import { QUALITY_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { CocosArtLoader } from './CocosArtLoader';

const { ccclass, property } = _decorator;
const CREATE_COLORS = {
  ink: '#2B2620',
  paper: '#FAF6EC',
  paperDeep: '#F1E9D6',
  track: '#E5DEC9',
  jade: '#2F6F62',
  cinnabar: '#9E2A2B',
  gold: '#C6A15B',
};

/** 测灵台一屏创角控制器：透明立绘舞台、三段式面板与完整选中态。 */
@ccclass('CreateRolePanel')
export class CreateRolePanel extends Component {
  @property(Sprite) heroSprite: Sprite | null = null;
  @property(EditBox) nameInput: EditBox | null = null;
  @property(Label) mottoLabel: Label | null = null;
  @property(Label) pathBriefLabel: Label | null = null;
  @property(ProgressBar) barWuxing: ProgressBar | null = null;
  @property(ProgressBar) barQiyun: ProgressBar | null = null;
  @property(ProgressBar) barGengu: ProgressBar | null = null;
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
  private portraitSex = '';
  private initialized = false;
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];

  onEnable(): void {
    this.bindEvents();
    if (!this.initialized) {
      this.logic.rollRandomName();
      this.initialized = true;
    }
    this.refreshView();
    this.syncNameInput();
    this.scheduleOnce?.(() => {
      this.syncNameInput();
      this.refreshSelectionStates();
    }, 0);
    this.scheduleOnce?.(() => {
      this.syncNameInput();
      this.refreshSelectionStates();
    }, 0.3);
  }

  onDisable(): void {
    this.unbindEvents();
  }

  private bindEvents(): void {
    this.unbindEvents();
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
    };
    this.sexButtons.forEach((btn, idx) => bind(btn?.node, () => this.onSelectSex(null, idx === 1 ? 'f' : 'm')));
    const pathOrder: PathId[] = ['sword', 'body', 'dan', 'array'];
    this.pathButtons.forEach((btn, idx) => bind(btn?.node, () => this.onSelectPath(null, pathOrder[idx] ?? 'sword')));
    this.fateLockButtons.forEach((btn, idx) => bind(btn?.node, () => this.onClickToggleFateLock(null, String(idx))));
    bind(this.rerollButton?.node, () => this.onClickRerollFates());
    bind(this.enterButton?.node, () => this.onClickEnterCave());
    const diceNode = this.findDescendantByName(this.node, 'BtnDice');
    bind(diceNode, () => this.onClickRollName());
  }

  private unbindEvents(): void {
    for (const { node, handler } of this.boundHandlers) {
      if (node?.isValid) node.off(Button.EventType.CLICK, handler, this);
    }
    this.boundHandlers = [];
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

  onSelectSex(_ev: unknown, sex: string): void {
    this.logic.setSex((sex === 'f' ? 'f' : 'm') as SexId);
    this.refreshView();
  }

  onSelectPath(_ev: unknown, pathId: string): void {
    this.logic.setPath(pathId as PathId);
    this.refreshView();
  }

  onClickRollName(): void {
    const name = this.logic.rollRandomName();
    if (this.nameInput) this.nameInput.string = name;
    this.syncNameInput();
  }

  onClickToggleFateLock(_ev: unknown, slotStr: string): void {
    this.logic.toggleLock(Number(slotStr));
    this.refreshView();
  }

  onClickRerollFates(): void {
    this.logic.rerollFates();
    this.refreshView();
  }

  onClickEnterCave(): void {
    if (this.nameInput && this.nameInput.string.trim()) {
      this.logic.name = this.nameInput.string.trim();
    }
    GameApp.instance?.startNewCharacter(this.logic.toCreationPayload());
  }

  private refreshView(): void {
    const p = this.logic.getPathConfig();
    if (this.mottoLabel) {
      this.mottoLabel.string = Array.from(p.motto).join('\n');
      this.mottoLabel.color = new Color().fromHEX(CREATE_COLORS.paper);
    }
    if (this.pathBriefLabel) {
      this.pathBriefLabel.string = p.brief;
      this.pathBriefLabel.color = new Color().fromHEX(CREATE_COLORS.ink);
    }
    if (this.nameInput && !this.nameInput.string) this.nameInput.string = this.logic.name;

    const apt = this.logic.getAptitudes();
    if (this.barWuxing) this.barWuxing.progress = apt.comprehension / 100;
    if (this.barQiyun) this.barQiyun.progress = apt.fortune / 100;
    if (this.barGengu) this.barGengu.progress = apt.root / 100;
    if (this.barMind) this.barMind.progress = apt.mind / 100;
    const aptitudeTexts = [
      `悟性 ${apt.comprehension}`,
      `气运 ${apt.fortune}`,
      `根骨 ${apt.root}`,
      `道心 ${apt.mind}`,
    ];
    this.aptitudeLabels.forEach((label, idx) => {
      if (aptitudeTexts[idx]) {
        label.string = aptitudeTexts[idx];
        label.color = new Color().fromHEX(CREATE_COLORS.ink);
      }
    });

    this.logic.fates.forEach((f, idx) => {
      const locked = this.logic.lockedSlots[idx];
      if (this.fateNameLabels[idx]) {
        this.fateNameLabels[idx].string = f.name + (locked ? ' · 已锁' : '');
        this.fateNameLabels[idx].color = new Color().fromHEX(QUALITY_COLORS[f.q]);
      }
      if (this.fateDescLabels[idx]) {
        this.fateDescLabels[idx].string = f.desc;
        this.fateDescLabels[idx].color = new Color().fromHEX(CREATE_COLORS.ink);
      }
      this.setButtonVisual(this.fateLockButtons[idx], locked, CREATE_COLORS.cinnabar);
      const lockLabel = this.findLabel(this.fateLockButtons[idx]?.node);
      if (lockLabel) lockLabel.string = locked ? '已锁' : '锁定';
    });

    this.refreshSelectionStates();

    const artKey = this.logic.sex === 'f' ? ART_PATHS.ROLE_FEMALE : ART_PATHS.ROLE_MALE;
    if (this.portraitSex === artKey) return;
    this.portraitSex = artKey;
    if (this.heroSprite) void CocosArtLoader.shared.apply(this.heroSprite, artKey);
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
      this.setButtonVisual(button, this.logic.sex === (idx === 0 ? 'm' : 'f'), CREATE_COLORS.ink);
    });
    const pathOrder: PathId[] = ['sword', 'body', 'dan', 'array'];
    this.pathButtons.forEach((button, idx) => {
      this.setButtonVisual(button, this.logic.path === pathOrder[idx], CREATE_COLORS.ink);
    });
    this.setButtonVisual(this.rerollButton, false, CREATE_COLORS.ink);
    this.setButtonVisual(this.enterButton, true, CREATE_COLORS.cinnabar);
  }

  private setButtonVisual(button: Button | null, selected: boolean, selectedBackground: string): void {
    if (!button) return;
    const baseHex = selected ? selectedBackground : CREATE_COLORS.paperDeep;
    const baseColor = new Color().fromHEX(baseHex);
    const sprite = button.node.getComponent(Sprite);
    if (sprite) {
      sprite.color = baseColor.clone();
    }
    // 同步 Button.Transition.COLOR 各态色值，避免悬停/移出时被默认纯白 normalColor 覆盖导致白字隐身
    button.normalColor = baseColor.clone();
    button.hoverColor = new Color(
      Math.min(255, Math.round(baseColor.r * 1.06)),
      Math.min(255, Math.round(baseColor.g * 1.06)),
      Math.min(255, Math.round(baseColor.b * 1.06)),
      baseColor.a,
    );
    button.pressedColor = new Color(
      Math.max(0, Math.round(baseColor.r * 0.88)),
      Math.max(0, Math.round(baseColor.g * 0.88)),
      Math.max(0, Math.round(baseColor.b * 0.88)),
      baseColor.a,
    );
    button.disabledColor = new Color(baseColor.r, baseColor.g, baseColor.b, 140);
    const label = this.findLabel(button.node);
    if (label) label.color = new Color().fromHEX(selected ? CREATE_COLORS.paper : CREATE_COLORS.ink);
  }

  private findLabel(node: Node | null): Label | null {
    if (!node) return null;
    return node.getComponent(Label)
      ?? node.getChildByName(`${node.name}Text`)?.getComponent(Label)
      ?? node.children.map(child => child.getComponent(Label)).find((label): label is Label => !!label)
      ?? null;
  }
}
