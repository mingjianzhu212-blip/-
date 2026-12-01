import { _decorator, Button, Color, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { ART_PATHS } from '../data/AssetPaths';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { CocosArtLoader } from './CocosArtLoader';
import { applyIconPillStyle, attachAliveFloat } from './InkButtonSkin';
import { InkMotion } from './InkMotion';
import { PaperModalLayer } from './PaperModalLayer';
import { RoleView } from './RoleView';

const { ccclass, property } = _decorator;

/** 人物页：对标成熟水墨修仙手游“左图右档 + 装备法宝卡 + 资质气运双卡 + 红尘识人画卷”。 */
@ccclass('CharacterPanel')
export class CharacterPanel extends RoleView {
  @property(Sprite) heroPortrait: Sprite | null = null;
  @property(Label) aptitudeLabel: Label | null = null;
  @property(Label) fateLabel: Label | null = null;
  private portraitKey = '';
  private restartBtnNode: Node | null = null;
  private unbindRestartPress: (() => void) | null = null;
  private cardLayer: Node | null = null;
  private styled = false;

  override onEnable(): void {
    super.onEnable();
    this.ensureRestartButton();
    this.applyRoleLayoutAndSkins();
    this.scheduleOnce?.(() => {
      this.styled = false;
      this.applyRoleLayoutAndSkins();
    }, 0);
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

  /** 在人物页右上角提供淡墨朱砂「重开新档」入口，方便反复体验创角与引导。 */
  private ensureRestartButton(): void {
    let btnNode = this.node.getChildByName('BtnRestartRole');
    if (!btnNode) {
      btnNode = new Node('BtnRestartRole');
      btnNode.layer = this.node.layer;
      const ut = btnNode.addComponent(UITransform);
      ut.setContentSize(156, 46);
      btnNode.setPosition(235, 396, 0);
      btnNode.addComponent(Button);

      const textNode = new Node('BtnRestartRoleText');
      textNode.layer = this.node.layer;
      textNode.addComponent(UITransform).setContentSize(156, 46);
      const label = textNode.addComponent(Label);
      label.string = '重开新档';
      label.fontSize = 20;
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

  private applyRoleLayoutAndSkins(): void {
    if (this.styled || typeof UITransform !== 'function') return;
    this.styled = true;

    // 1. 宣纸鎏金卡片底层（左图右档 + 资质气运双联卡 + 红尘识人画卷卡）
    if (typeof Graphics === 'function') {
      let layer = this.node.getChildByName('RolePaperCards');
      if (!layer) {
        layer = new Node('RolePaperCards');
        layer.layer = this.node.layer;
        layer.addComponent(UITransform).setContentSize(750, 1000);
        this.node.addChild(layer);
        const bgIdx = this.node.children.findIndex(c => c.name === 'BG');
        (layer as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(bgIdx >= 0 ? bgIdx + 1 : 1);
      }
      this.cardLayer = layer;
      const g = layer.getComponent(Graphics) ?? layer.addComponent(Graphics);
      g.clear();

      const drawCard = (cx: number, cy: number, w: number, h: number, borderHex = '#C6A468', fillAlpha = 232): void => {
        g.fillColor = new Color(46, 38, 28, 34);
        g.roundRect(cx - w / 2 + 2, cy - h / 2 - 3, w, h, 16);
        g.fill();
        g.fillColor = new Color(252, 248, 238, fillAlpha);
        g.roundRect(cx - w / 2, cy - h / 2, w, h, 16);
        g.fill();
        g.strokeColor = new Color().fromHEX(borderHex);
        g.lineWidth = 2;
        g.roundRect(cx - w / 2 + 1, cy - h / 2 + 1, w - 2, h - 2, 15);
        g.stroke();
        const b = new Color().fromHEX(borderHex);
        g.strokeColor = new Color(b.r, b.g, b.b, 85);
        g.lineWidth = 1;
        g.roundRect(cx - w / 2 + 5, cy - h / 2 + 5, w - 10, h - 10, 12);
        g.stroke();
      };

      // 上区：主角档案大卡
      drawCard(0, 246, 680, 324, '#C6A468', 228);
      // 左侧人物背后青玉莲台光环
      g.fillColor = new Color(40, 117, 119, 24);
      g.circle(-198, 244, 108);
      g.fill();
      g.strokeColor = new Color(198, 164, 104, 120);
      g.lineWidth = 1.6;
      g.circle(-198, 244, 108);
      g.stroke();
      // 右侧内嵌：装备法宝分隔底槽
      g.fillColor = new Color(242, 234, 216, 185);
      g.roundRect(-52, 102, 376, 118, 10);
      g.fill();
      g.strokeColor = new Color(198, 164, 104, 140);
      g.lineWidth = 1.2;
      g.roundRect(-52, 102, 376, 118, 10);
      g.stroke();

      // 中区：四维资质（左） + 先天气运（右）双联卡
      drawCard(-174, 4, 330, 134, '#287577', 232);
      drawCard(174, 4, 330, 134, '#C68B3A', 232);

      // 下区：红尘识人录大卡 + 三位仙友独立画框
      drawCard(0, -242, 680, 326, '#C6A468', 228);
      for (const nx of [-214, 0, 214]) {
        g.fillColor = new Color(246, 240, 226, 220);
        g.roundRect(nx - 96, -388, 192, 214, 12);
        g.fill();
        g.strokeColor = new Color(198, 164, 104, 145);
        g.lineWidth = 1.4;
        g.roundRect(nx - 96, -388, 192, 214, 12);
        g.stroke();
      }
    }

    // 2. 放大主角剑修立绘到左侧 C 位，并加轻盈呼吸悬浮
    if (this.heroPortrait?.node) {
      this.heroPortrait.node.setPosition(-198, 242, 0);
      const hui = this.heroPortrait.node.getComponent(UITransform);
      hui?.setContentSize(214, 286);
      attachAliveFloat(this.heroPortrait.node, { baseY: 242, ampY: 3.5, ampScale: 0.012, speed: 2.0, phase: 0 });
    }

    // 3. 右侧道体 & 法宝装备文字精排
    if (this.bodyLabel?.node) {
      this.bodyLabel.node.setPosition(136, 312, 0);
      this.bodyLabel.node.getComponent(UITransform)?.setContentSize(360, 138);
      this.bodyLabel.fontSize = 21;
      this.bodyLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }
    if (this.equipmentLabel?.node) {
      this.equipmentLabel.node.setPosition(136, 160, 0);
      this.equipmentLabel.node.getComponent(UITransform)?.setContentSize(356, 108);
      this.equipmentLabel.fontSize = 19;
      this.equipmentLabel.color = new Color().fromHEX(THEME_COLORS.INK_SECONDARY);
    }

    // 4. 四维资质 & 先天气运双联卡排版
    if (this.aptitudeLabel?.node) {
      this.aptitudeLabel.node.setPosition(-174, 4, 0);
      this.aptitudeLabel.node.getComponent(UITransform)?.setContentSize(304, 118);
      this.aptitudeLabel.fontSize = 19;
      this.aptitudeLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }
    if (this.fateLabel?.node) {
      this.fateLabel.node.setPosition(174, 4, 0);
      this.fateLabel.node.getComponent(UITransform)?.setContentSize(304, 118);
      this.fateLabel.fontSize = 18;
      this.fateLabel.color = new Color().fromHEX(THEME_COLORS.GOLD);
    }

    // 5. 红尘识人录：顶部状态摘要 + 三位仙友立绘与精致鎏金按钮
    if (this.npcLabel?.node) {
      this.npcLabel.node.setPosition(0, -124, 0);
      this.npcLabel.node.getComponent(UITransform)?.setContentSize(636, 68);
      this.npcLabel.fontSize = 18;
    }
    const npcPortraits: Array<{ name: string; x: number }> = [
      { name: 'NpcTaixu', x: -214 },
      { name: 'NpcStele', x: 0 },
      { name: 'NpcCuijiu', x: 214 },
    ];
    for (const p of npcPortraits) {
      const n = this.node.getChildByName(p.name);
      if (n) {
        n.setPosition(p.x, -252, 0);
        n.getComponent(UITransform)?.setContentSize(134, 152);
      }
    }
    const npcBtns: Array<{ btn: Button | null; x: number; fill: string; border: string; text: string }> = [
      { btn: this.taixuButton, x: -214, fill: '#246668', border: '#D4A84E', text: '#FAF6EC' },
      { btn: this.steleButton, x: 0, fill: '#FCF7EA', border: '#C6A468', text: '#22201D' },
      { btn: this.cuijiuButton, x: 214, fill: '#FCF7EA', border: '#A62D26', text: '#A62D26' },
    ];
    for (const b of npcBtns) {
      if (!b.btn?.node) continue;
      b.btn.node.setPosition(b.x, -356, 0);
      applyIconPillStyle(b.btn.node, ART_MANIFEST.ui.tabRenwu, {
        fillHex: b.fill,
        borderHex: b.border,
        textHex: b.text,
        width: 172,
        height: 46,
        iconSize: 28,
      });
    }

    // 6. 右上角重开新档按钮美化为朱砂鎏金印牌
    if (this.restartBtnNode) {
      this.restartBtnNode.setPosition(235, 384, 0);
      applyIconPillStyle(this.restartBtnNode, ART_MANIFEST.ui.tabXiantu, {
        fillHex: '#FCF7EA',
        borderHex: '#A62D26',
        textHex: '#A62D26',
        width: 152,
        height: 40,
        iconSize: 26,
      });
    }
  }

  protected override refresh(): void {
    super.refresh();
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getRoleView();
    const inDialog = view.dialog.npcId !== null;
    if (this.cardLayer?.isValid) this.cardLayer.active = !inDialog;
    if (this.restartBtnNode?.isValid) this.restartBtnNode.active = !inDialog;
    for (const pName of ['NpcTaixu', 'NpcStele', 'NpcCuijiu']) {
      const n = this.node.getChildByName(pName);
      if (n) n.active = !inDialog;
    }
    if (this.taixuButton?.node) this.taixuButton.node.active = !inDialog;
    if (this.steleButton?.node) this.steleButton.node.active = !inDialog;
    if (this.cuijiuButton?.node) this.cuijiuButton.node.active = !inDialog;
    if (this.aptitudeLabel) {
      this.aptitudeLabel.string = `【四维资质】\n${view.aptitudeText}`;
      this.aptitudeLabel.node.active = !inDialog;
    }
    if (this.fateLabel) {
      this.fateLabel.string = `【先天气运】\n${view.fateText}`;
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
