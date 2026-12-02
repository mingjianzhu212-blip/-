import { _decorator, Component, EditBox, Label, Node, ProgressBar, Sprite } from 'cc';
import { ART_BG, ART_PORTRAITS } from '../data/AssetPaths';
import { PATHS, RANDOM_DAO_NAMES, ROOTS } from '../data/CultivationConfig';
import { Gender, PathId } from '../data/GameTypes';
import { calcAptitudes, getActiveFates, rerollFates, rollRootWeighted } from '../core/CultivationEngine';
import { StateStore } from '../core/StateStore';
import { ArtLoader } from './ArtLoader';

const { ccclass, property } = _decorator;

/**
 * 创角页控制器（750×1334 竖屏淡墨宣纸风）
 * 严格按 ThemeTokens.LAYOUT_750x1334 坐标摆放，反重力仅负责节点绑定。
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

  public bindStore(store: StateStore): void {
    this.store = store;
    void ArtLoader.applySprite(this.bgSprite, ART_BG.creationCloud);
    this.refreshView();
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
    const portraitKey = `${s.sex}_${s.path}` as keyof typeof ART_PORTRAITS;
    void ArtLoader.applySprite(this.portraitSprite, ART_PORTRAITS[portraitKey]);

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
