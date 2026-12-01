import { _decorator, Button, Color, Label, Node, Sprite, UITransform } from 'cc';
import { ART_PATHS } from '../data/AssetPaths';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { CocosArtLoader } from './CocosArtLoader';
import { InkMotion } from './InkMotion';
import { PaperModalLayer } from './PaperModalLayer';
import { RoleView } from './RoleView';

const { ccclass, property } = _decorator;

/** 人物页：主角立绘、道途、四维资质、命格、识人录与重开新档入口。 */
@ccclass('CharacterPanel')
export class CharacterPanel extends RoleView {
  @property(Sprite) heroPortrait: Sprite | null = null;
  @property(Label) aptitudeLabel: Label | null = null;
  @property(Label) fateLabel: Label | null = null;
  private portraitKey = '';
  private restartBtnNode: Node | null = null;
  private unbindRestartPress: (() => void) | null = null;

  override onEnable(): void {
    super.onEnable();
    this.ensureRestartButton();
  }

  override onDisable(): void {
    this.unbindRestartPress?.();
    this.unbindRestartPress = null;
    super.onDisable();
  }

  public onClickRestartRole(): void {
    PaperModalLayer.showConfirm('重开新档将清空当前角色存档并回到测灵台，是否确认？', () => {
      GameApp.instance?.returnToCreation();
    });
  }

  /** 在人物页右上角提供淡墨「重开新档」入口，方便反复体验创角与引导。 */
  private ensureRestartButton(): void {
    let btnNode = this.node.getChildByName('BtnRestartRole');
    if (!btnNode) {
      btnNode = new Node('BtnRestartRole');
      btnNode.layer = this.node.layer;
      const ut = btnNode.addComponent(UITransform);
      ut.setContentSize(156, 46);
      btnNode.setPosition(230, 415, 0);
      btnNode.addComponent(Button);

      const textNode = new Node('Label');
      textNode.layer = this.node.layer;
      textNode.addComponent(UITransform).setContentSize(156, 46);
      const label = textNode.addComponent(Label);
      label.string = '重开新档';
      label.fontSize = 22;
      label.color = new Color().fromHEX(THEME_COLORS.CINNABAR);
      btnNode.addChild(textNode);
      this.node.addChild(btnNode);
    }
    if (this.restartBtnNode !== btnNode) {
      this.restartBtnNode = btnNode;
      btnNode.on(Button.EventType.CLICK, () => this.onClickRestartRole(), this);
    }
    this.unbindRestartPress?.();
    this.unbindRestartPress = InkMotion.bindPressScale(btnNode);
  }

  protected override refresh(): void {
    super.refresh();
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getRoleView();
    const inDialog = view.dialog.npcId !== null;
    if (this.aptitudeLabel) {
      this.aptitudeLabel.string = view.aptitudeText;
      this.aptitudeLabel.node.active = !inDialog;
    }
    if (this.fateLabel) {
      this.fateLabel.string = `当前命格\n${view.fateText}`;
      this.fateLabel.node.active = !inDialog;
    }
    if (this.heroPortrait) {
      this.heroPortrait.node.active = !inDialog;
      const key = engine.state.sex === 'f' ? ART_PATHS.ROLE_FEMALE : ART_PATHS.ROLE_MALE;
      if (this.portraitKey !== key) {
        this.portraitKey = key;
        void CocosArtLoader.shared.apply(this.heroPortrait, key);
        InkMotion.fadeIn(this.heroPortrait.node, 0.26);
      }
    }
  }
}
