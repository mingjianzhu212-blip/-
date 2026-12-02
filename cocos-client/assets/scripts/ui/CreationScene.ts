import { _decorator, Button, Color, Component, EditBox, Label, Node, ProgressBar, Sprite } from 'cc';
import { ASSET_PATHS } from '../data/AssetPaths';
import { PATHS, RANDOM_DAO_NAMES, ROOTS } from '../data/CultivationConfig';
import { Gender, PathId } from '../data/GameTypes';
import { THEME_COLORS } from '../data/ThemeTokens';
import { calcAptitudes, getActiveFates, rerollFates, rollRootWeighted } from '../core/CultivationEngine';
import { StateStore } from '../core/StateStore';
import { ArtLoader } from './ArtLoader';

const { ccclass, property } = _decorator;

/**
 * 创角页控制器（750×1334 竖屏淡墨宣纸风）
 * 严格按 ThemeTokens.LAYOUT_750x1334 坐标摆放。
 */
@ccclass('CreationScene')
export class CreationScene extends Component {
  @property(Sprite) bgSprite: Sprite | null = null;
  @property(Sprite) portraitSprite: Sprite | null = null;
  @property(EditBox) nameInput: EditBox | null = null;
  @property(Label) rootLabel: Label | null = null;
  @property(Label) pathBriefLabel: Label | null = null;
  @property([Label]) fateLabels: Label[] = [];
  @property([ProgressBar]) aptBars: ProgressBar[] = []; // [悟性, 福缘, 根骨]
  @property(Node) mainGameRoot: Node | null = null;

  private store!: StateStore;
  private lockedFates: [boolean, boolean, boolean] = [false, false, false];
  private eventsBound = false;

  private findNode(root: Node, name: string): Node | null {
    if (root.name === name) return root;
    for (const c of root.children) {
      const hit = this.findNode(c, name);
      if (hit) return hit;
    }
    return null;
  }

  public bindStore(store: StateStore): void {
    this.store = store;
    void ArtLoader.applySprite(this.bgSprite, ASSET_PATHS.bg_creation_cloud);
    this.skinAndBindControls();
    this.refreshView();
  }

  private skinAndBindControls(): void {
    const panelSp = this.findNode(this.node, 'CreationPanel')?.getComponent(Sprite);
    if (panelSp) {
      panelSp.color = new Color().fromHEX(THEME_COLORS.xuanCard);
      void ArtLoader.applySprite(panelSp, ASSET_PATHS.ui_panel_scroll);
    }
    const nameSp = this.findNode(this.node, 'NameInput')?.getComponent(Sprite);
    if (nameSp) void ArtLoader.applySprite(nameSp, ASSET_PATHS.ui_banner_scroll);

    const btnSkins: Array<[string, string, string]> = [
      ['BtnRollName', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnGenderM', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnGenderF', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnPathSword', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnPathBody', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnPathDan', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnPathArray', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnLock0', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnLock1', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnLock2', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnRerollDestiny', ASSET_PATHS.ui_btn_celadon, '#FFFFFF'],
      ['BtnConfirmEnter', ASSET_PATHS.ui_btn_cinnabar, '#FFFFFF'],
    ];
    for (const [bName, art, tint] of btnSkins) {
      const sp = this.findNode(this.node, bName)?.getComponent(Sprite);
      if (sp) {
        sp.color = new Color().fromHEX(tint);
        void ArtLoader.applySprite(sp, art);
      }
    }

    if (this.eventsBound) return;
    this.eventsBound = true;
    const bind = (name: string, fn: () => void): void => {
      const n = this.findNode(this.node, name);
      if (n) n.on(Button.EventType.CLICK, fn, this);
    };
    bind('BtnRollName', () => this.onRollName());
    bind('BtnGenderM', () => this.onSelectGender('m'));
    bind('BtnGenderF', () => this.onSelectGender('f'));
    bind('BtnPathSword', () => this.onSelectPath('sword'));
    bind('BtnPathBody', () => this.onSelectPath('body'));
    bind('BtnPathDan', () => this.onSelectPath('dan'));
    bind('BtnPathArray', () => this.onSelectPath('array'));
    bind('BtnLock0', () => this.onToggleFateLock(0));
    bind('BtnLock1', () => this.onToggleFateLock(1));
    bind('BtnLock2', () => this.onToggleFateLock(2));
    bind('BtnRerollDestiny', () => this.onRerollDestiny());
    bind('BtnConfirmEnter', () => this.onConfirmEnter());
  }

  public onSelectGender(sexOrEvent: Gender | unknown, customData?: string): void {
    const sex = (typeof customData === 'string' && customData ? customData : sexOrEvent) as Gender;
    this.store.state.sex = sex === 'f' ? 'f' : 'm';
    this.refreshView();
  }

  public onSelectPath(pathOrEvent: PathId | unknown, customData?: string): void {
    const path = (typeof customData === 'string' && customData ? customData : pathOrEvent) as PathId;
    this.store.state.path = path || 'sword';
    this.refreshView();
  }

  public onRollName(): void {
    const idx = Math.floor(Math.random() * RANDOM_DAO_NAMES.length);
    this.store.state.name = RANDOM_DAO_NAMES[idx];
    if (this.nameInput) this.nameInput.string = this.store.state.name;
  }

  public onToggleFateLock(slotOrEvent: number | unknown, customData?: string): void {
    const slotIndex = typeof customData === 'string' && customData !== '' ? Number(customData) : Number(slotOrEvent);
    if (slotIndex < 0 || slotIndex > 2) return;
    this.lockedFates[slotIndex] = !this.lockedFates[slotIndex];
    this.refreshView();
  }

  public onRerollDestiny(): void {
    this.store.state.fateIds = rerollFates(this.store.state.fateIds, this.lockedFates);
    this.store.state.rootIdx = rollRootWeighted();
    this.refreshView();
  }

  public onConfirmEnter(): void {
    const typed = this.nameInput?.string?.trim();
    if (typed) this.store.state.name = typed;
    this.store.state.created = true;
    this.store.notify();
    this.node.active = false;
    if (this.mainGameRoot) this.mainGameRoot.active = true;
  }

  private refreshView(): void {
    const s = this.store.state;
    const portraitKey = `portrait_${s.sex}_${s.path}` as keyof typeof ASSET_PATHS;
    void ArtLoader.applySprite(this.portraitSprite, ASSET_PATHS[portraitKey]);

    if (this.nameInput && !this.nameInput.string) this.nameInput.string = s.name;
    const root = ROOTS[s.rootIdx] ?? ROOTS[1];
    if (this.rootLabel) this.rootLabel.string = `${root.name}（修炼 ×${root.mult.toFixed(2)}）`;

    const pathObj = PATHS.find((p) => p.id === s.path) ?? PATHS[0];
    if (this.pathBriefLabel) this.pathBriefLabel.string = `${pathObj.motto} · ${pathObj.brief}`;

    const fates = getActiveFates(s);
    fates.forEach((f, i) => {
      if (this.fateLabels[i]) {
        const lockTag = this.lockedFates[i] ? ' [锁]' : '';
        this.fateLabels[i].string = `${f.name}${lockTag}\n${f.desc}`;
      }
    });

    const apts = calcAptitudes(s);
    apts.forEach((v, i) => {
      if (this.aptBars[i]) this.aptBars[i].progress = v / 100;
    });
  }
}
