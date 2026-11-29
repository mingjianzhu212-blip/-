import { _decorator, Component, EditBox, Label, ProgressBar, Sprite, Color } from 'cc';
import { CreationLogic } from '../core/CreationLogic';
import { ART_PORTRAITS } from '../core/ArtRegistry';
import { PathId, SexId } from '../data/GameConfigs';
import { QUALITY_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { CocosArtLoader } from './CocosArtLoader';

const { ccclass, property } = _decorator;

/**
 * 测灵台一屏创角控制器（乾/坤立绘、随机道号、四大道途、3 槽可锁定先天气运、四维资质条）。
 */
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

  private readonly logic = new CreationLogic();
  private portraitSex = '';

  onEnable(): void {
    this.refreshView();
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
    if (this.mottoLabel) this.mottoLabel.string = p.motto;
    if (this.pathBriefLabel) this.pathBriefLabel.string = p.brief;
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
      if (aptitudeTexts[idx]) label.string = aptitudeTexts[idx];
    });

    this.logic.fates.forEach((f, idx) => {
      const lockMark = this.logic.lockedSlots[idx] ? ' [已锁]' : '';
      if (this.fateNameLabels[idx]) {
        this.fateNameLabels[idx].string = f.name + lockMark;
        this.fateNameLabels[idx].color = new Color().fromHEX(QUALITY_COLORS[f.q]);
      }
      if (this.fateDescLabels[idx]) this.fateDescLabels[idx].string = f.desc;
    });

    const artKey = this.logic.sex === 'f' ? ART_PORTRAITS.female : ART_PORTRAITS.male;
    if (this.portraitSex === artKey) return;
    this.portraitSex = artKey;
    if (this.heroSprite) void CocosArtLoader.shared.apply(this.heroSprite, artKey);
  }
}
