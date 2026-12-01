import { _decorator, Button, Color, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { ART_PATHS } from '../data/AssetPaths';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { applySprite } from './AssetLoader';
import { GameApp } from './GameApp';
import { CocosArtLoader } from './CocosArtLoader';
import { GuqinAudio } from './GuqinAudio';
import { applyIconPillStyle, attachAliveFloat } from './InkButtonSkin';
import { InkMotion } from './InkMotion';
import { PaperModalLayer } from './PaperModalLayer';
import { RoleView } from './RoleView';

const { ccclass, property } = _decorator;

/**
 * 人物页（严格对标《一念逍遥》人物装备界面）：
 * 彻底移除太虚/沈碑/崔九杂乱 NPC 堆砌；左侧居中大立绘展示角色道姿，右侧纵列 4 枚可视装备/法宝/服饰槽（点击直开储物袋换装），底部精简展示四维资质与先天气运。
 */
@ccclass('CharacterPanel')
export class CharacterPanel extends RoleView {
  @property(Sprite) heroPortrait: Sprite | null = null;
  @property(Label) aptitudeLabel: Label | null = null;
  @property(Label) fateLabel: Label | null = null;

  private portraitKey = '';
  private restartBtnNode: Node | null = null;
  private unbindRestartPress: (() => void) | null = null;
  private gearLayer: Node | null = null;
  private gearLabels: Label[] = [];
  private styled = false;

  override onEnable(): void {
    super.onEnable();
    this.ensureRestartButton();
    this.applyYinianRoleLayout();
    this.scheduleOnce?.(() => {
      this.styled = false;
      this.applyYinianRoleLayout();
      this.refresh();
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

  private ensureRestartButton(): void {
    let btnNode = this.node.getChildByName('BtnRestartRole');
    if (!btnNode) {
      btnNode = new Node('BtnRestartRole');
      btnNode.layer = this.node.layer;
      btnNode.addComponent(UITransform).setContentSize(144, 40);
      btnNode.setPosition(-246, 386, 0);
      btnNode.addComponent(Button);
      const textNode = new Node('BtnRestartRoleText');
      textNode.layer = this.node.layer;
      textNode.addComponent(UITransform).setContentSize(144, 40);
      const label = textNode.addComponent(Label);
      label.string = '重开新档';
      label.fontSize = 18;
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

  private applyYinianRoleLayout(): void {
    if (this.styled || typeof UITransform !== 'function') return;
    this.styled = true;

    // 1. 彻底隐藏旧版杂乱的太虚真人 / 沈碑 / 崔九 NPC 立绘与按钮
    for (const pName of ['NpcTaixu', 'NpcStele', 'NpcCuijiu', 'RolePaperCards']) {
      const n = this.node.getChildByName(pName);
      if (n) n.active = false;
    }
    if (this.npcLabel?.node) this.npcLabel.node.active = false;
    if (this.taixuButton?.node) this.taixuButton.node.active = false;
    if (this.steleButton?.node) this.steleButton.node.active = false;
    if (this.cuijiuButton?.node) this.cuijiuButton.node.active = false;
    if (this.equipmentLabel?.node) this.equipmentLabel.node.active = false;

    // 2. 左侧主角大立绘 C 位（290×395 飘逸悬浮，配淡青莲台背光）
    if (this.heroPortrait?.node) {
      this.heroPortrait.node.setPosition(-122, 92, 0);
      this.heroPortrait.node.getComponent(UITransform)?.setContentSize(288, 392);
      attachAliveFloat(this.heroPortrait.node, { baseY: 92, ampY: 4.5, ampScale: 0.012, speed: 1.9, phase: 0 });
    }

    // 3. 顶部精简道号与战力摘要（留足高度防裁切）
    if (this.bodyLabel?.node) {
      this.bodyLabel.node.setPosition(-112, 314, 0);
      this.bodyLabel.node.getComponent(UITransform)?.setContentSize(360, 140);
      this.bodyLabel.fontSize = 19;
      this.bodyLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }

    // 4. 右侧 4 枚可视装备/法宝/服饰槽（对标《一念逍遥》右侧装备纵列，点击直开储物袋换装）
    if (typeof Graphics === 'function') {
      let layer = this.node.getChildByName('YinianGearColumn');
      if (!layer) {
        layer = new Node('YinianGearColumn');
        layer.layer = this.node.layer;
        layer.addComponent(UITransform).setContentSize(750, 1000);
        this.node.addChild(layer);
        const bgIdx = this.node.children.findIndex(c => c.name === 'BG');
        (layer as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(bgIdx >= 0 ? bgIdx + 1 : 1);
      }
      this.gearLayer = layer;
      const g = layer.getComponent(Graphics) ?? layer.addComponent(Graphics);
      g.clear();
      // 主角脚下极淡青玉光环
      g.fillColor = new Color(40, 117, 119, 26);
      g.circle(-122, 86, 136);
      g.fill();
      g.strokeColor = new Color(198, 164, 104, 110);
      g.lineWidth = 1.4;
      g.circle(-122, 86, 136);
      g.stroke();

      // 底部双卡（四维资质 + 先天气运）
      g.fillColor = new Color(252, 248, 238, 224);
      g.roundRect(-338, -365, 326, 142, 14);
      g.fill();
      g.roundRect(12, -365, 326, 142, 14);
      g.fill();
      g.strokeColor = new Color(198, 164, 104, 165);
      g.lineWidth = 1.4;
      g.roundRect(-337, -364, 324, 140, 13);
      g.stroke();
      g.roundRect(13, -364, 324, 140, 13);
      g.stroke();

      // 右侧 4 个装备/服饰槽按钮
      const slotDefs: Array<{ id: string; tag: string; icon: string; y: number; border: string }> = [
        { id: 'SlotBenming', tag: '本命法宝', icon: ART_MANIFEST.ui.qishi, y: 292, border: '#C68B3A' },
        { id: 'SlotWeapon', tag: '神兵武器', icon: ART_MANIFEST.ui.icPower, y: 162, border: '#A62D26' },
        { id: 'SlotArmor', tag: '护体法宝', icon: ART_MANIFEST.ui.tabRenwu, y: 32, border: '#287577' },
        { id: 'SlotRobe', tag: '仙衣佩饰', icon: ART_MANIFEST.ui.bag, y: -98, border: '#6A4C93' },
      ];
      const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
      this.gearLabels = [];
      slotDefs.forEach((slot, idx) => {
        let sNode = layer!.getChildByName(slot.id);
        if (!sNode) {
          sNode = new Node(slot.id);
          sNode.layer = layer!.layer;
          sNode.addComponent(UITransform).setContentSize(210, 112);
          sNode.addComponent(Button);
          sNode.on(Button.EventType.CLICK, () => {
            GuqinAudio.playScroll();
            PaperModalLayer.showBag();
          }, this);
          InkMotion.bindPressScale(sNode);
          layer!.addChild(sNode);
        }
        sNode.setPosition(222, slot.y, 0);

        let bg = sNode.getChildByName('SlotBg');
        if (!bg) {
          bg = new Node('SlotBg');
          bg.layer = sNode.layer;
          bg.addComponent(UITransform).setContentSize(210, 112);
          sNode.addChild(bg);
        }
        const sg = bg.getComponent(Graphics) ?? bg.addComponent(Graphics);
        sg.clear();
        sg.fillColor = new Color(252, 248, 238, 232);
        sg.roundRect(-105, -56, 210, 112, 14);
        sg.fill();
        sg.strokeColor = new Color().fromHEX(slot.border);
        sg.lineWidth = 1.6;
        sg.roundRect(-104, -55, 208, 110, 13);
        sg.stroke();

        // 左侧装备图标
        let icNode = sNode.getChildByName('SlotIcon');
        if (!icNode) {
          icNode = new Node('SlotIcon');
          icNode.layer = sNode.layer;
          sNode.addChild(icNode);
        }
        (icNode.getComponent(UITransform) ?? icNode.addComponent(UITransform)).setContentSize(62, 62);
        icNode.setPosition(-64, 0, 0);
        const icSp = icNode.getComponent(Sprite) ?? icNode.addComponent(Sprite);
        icSp.type = Sprite.Type.SIMPLE;
        if (sizeModeEnum?.CUSTOM !== undefined) (icSp as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
        void applySprite(icSp, slot.icon);

        // 右侧槽位分类小字 + 装备名
        let tagNode = sNode.getChildByName('SlotTag');
        if (!tagNode) {
          tagNode = new Node('SlotTag');
          tagNode.layer = sNode.layer;
          sNode.addChild(tagNode);
        }
        (tagNode.getComponent(UITransform) ?? tagNode.addComponent(UITransform)).setContentSize(116, 24);
        tagNode.setPosition(34, 22, 0);
        const tLbl = tagNode.getComponent(Label) ?? tagNode.addComponent(Label);
        tLbl.string = slot.tag;
        tLbl.fontSize = 14;
        tLbl.color = new Color().fromHEX(THEME_COLORS.INK_MUTE);

        let valNode = sNode.getChildByName('SlotVal');
        if (!valNode) {
          valNode = new Node('SlotVal');
          valNode.layer = sNode.layer;
          sNode.addChild(valNode);
        }
        (valNode.getComponent(UITransform) ?? valNode.addComponent(UITransform)).setContentSize(124, 38);
        valNode.setPosition(34, -14, 0);
        const vLbl = valNode.getComponent(Label) ?? valNode.addComponent(Label);
        vLbl.fontSize = 19;
        vLbl.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
        this.gearLabels[idx] = vLbl;
      });
    }

    // 5. 底部四维资质 & 先天气运双卡排版
    if (this.aptitudeLabel?.node) {
      this.aptitudeLabel.node.setPosition(-175, -294, 0);
      this.aptitudeLabel.node.getComponent(UITransform)?.setContentSize(300, 124);
      this.aptitudeLabel.fontSize = 18;
      this.aptitudeLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }
    if (this.fateLabel?.node) {
      this.fateLabel.node.setPosition(175, -294, 0);
      this.fateLabel.node.getComponent(UITransform)?.setContentSize(300, 124);
      this.fateLabel.fontSize = 18;
      this.fateLabel.color = new Color().fromHEX(THEME_COLORS.GOLD);
    }

    // 6. 左上角精致重开新档小印
    if (this.restartBtnNode) {
      this.restartBtnNode.setPosition(-252, 412, 0);
      applyIconPillStyle(this.restartBtnNode, ART_MANIFEST.ui.tabXiantu, {
        fillHex: '#FAF6EC',
        borderHex: '#A62D26',
        textHex: '#A62D26',
        width: 142,
        height: 38,
        iconSize: 24,
      });
    }
  }

  protected override refresh(): void {
    super.refresh();
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getRoleView();
    const inDialog = view.dialog.npcId !== null;
    // 始终隐藏三个 NPC 立绘与按钮
    for (const pName of ['NpcTaixu', 'NpcStele', 'NpcCuijiu']) {
      const n = this.node.getChildByName(pName);
      if (n) n.active = false;
    }
    if (this.npcLabel?.node) this.npcLabel.node.active = false;
    if (this.equipmentLabel?.node) this.equipmentLabel.node.active = false;
    if (this.taixuButton?.node) this.taixuButton.node.active = false;
    if (this.steleButton?.node) this.steleButton.node.active = false;
    if (this.cuijiuButton?.node) this.cuijiuButton.node.active = false;

    if (this.gearLayer?.isValid) this.gearLayer.active = !inDialog;
    if (this.restartBtnNode?.isValid) this.restartBtnNode.active = !inDialog;

    // 同步右侧 4 枚可视装备/服饰槽文本
    const eqLines = view.equipmentText.split('\n').map(l => l.trim()).filter(Boolean);
    const s = engine.state;
    const parseSlot = (prefix: string, fallback: string): string => {
      const hit = eqLines.find(l => l.startsWith(prefix));
      return hit ? hit.replace(prefix, '').trim() || fallback : fallback;
    };
    const slotTexts = [
      `法宝 +${s.weaponLv}`,
      parseSlot('兵器：', '未佩剑'),
      parseSlot('护具：', '未佩护具'),
      parseSlot('饰物：', s.sex === 'f' ? '青霓仙衣' : '青莲道袍'),
    ];
    this.gearLabels.forEach((lbl, i) => {
      if (lbl?.isValid) lbl.string = slotTexts[i] ?? '空';
    });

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
