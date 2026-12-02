import { _decorator, Button, Color, Label, Node, Sprite, UITransform } from 'cc';
import { ART_132, sf } from './ArtRegistry';
import { applySprite } from './AssetLoader';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { attachAliveFloat } from './InkButtonSkin';
import { InkMotion } from './InkMotion';
import { PaperModalLayer } from './PaperModalLayer';
import { RoleView } from './RoleView';
import { PACK_COLORS, setCustomSprite, setSlicedSprite } from './SubViewKit';
import { XianxiaFontManager } from './XianxiaFontManager';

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
      label.fontSize = 17;
      label.color = new Color().fromHEX(PACK_COLORS.WHITE_INK);
      XianxiaFontManager.applyToLabel(label);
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
      this.bodyLabel.color = new Color().fromHEX(PACK_COLORS.INK);
      XianxiaFontManager.applyToLabel(this.bodyLabel);
    }

    // 4. 右侧 4 枚可视装备/法宝/服饰槽 + 底部双卡（全部采用新版 132 九宫格贴图，严禁 Graphics）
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

    let heroAura = layer.getChildByName('HeroPedestalAura');
    if (!heroAura) {
      heroAura = new Node('HeroPedestalAura');
      heroAura.layer = layer.layer;
      layer.addChild(heroAura);
    }
    heroAura.setPosition(-122, 86, 0);
    setCustomSprite(heroAura, ART_132.skillsArts.sklBaguazhen, 260, 260, '#FFFFFF', 145);

    const ensureBottomCard = (name: string, x: number): void => {
      let card = layer!.getChildByName(name);
      if (!card) {
        card = new Node(name);
        card.layer = layer!.layer;
        layer!.addChild(card);
      }
      card.setPosition(x, -294, 0);
      setSlicedSprite(card, ART_132.ui.bannerScroll, 326, 146);
    };
    ensureBottomCard('AptitudeBannerBg', -175);
    ensureBottomCard('FateBannerBg', 175);

    const slotDefs: Array<{ id: string; tag: string; icon: string; y: number; frame: string }> = [
      { id: 'SlotBenming', tag: '本命法宝', icon: ART_132.weaponsGear.fabaoZhenpan, y: 292, frame: ART_132.ui.frameGold },
      { id: 'SlotWeapon', tag: '神兵武器', icon: ART_132.weaponsGear.wpnFeijian, y: 162, frame: ART_132.ui.frameGold },
      { id: 'SlotArmor', tag: '护体法宝', icon: ART_132.weaponsGear.gearDaopao, y: 32, frame: ART_132.ui.frameBlue },
      { id: 'SlotRobe', tag: '仙衣佩饰', icon: ART_132.weaponsGear.gearYupei, y: -98, frame: ART_132.ui.framePurple },
    ];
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
        sNode.addChild(bg);
      }
      setSlicedSprite(bg, slot.frame, 212, 112);

      let icNode = sNode.getChildByName('SlotIcon');
      if (!icNode) {
        icNode = new Node('SlotIcon');
        icNode.layer = sNode.layer;
        sNode.addChild(icNode);
      }
      icNode.setPosition(-64, 0, 0);
      setCustomSprite(icNode, slot.icon, 62, 62);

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
      tLbl.fontSize = 13;
      tLbl.color = new Color().fromHEX(PACK_COLORS.INK_SUB);
      XianxiaFontManager.applyToLabel(tLbl);

      let valNode = sNode.getChildByName('SlotVal');
      if (!valNode) {
        valNode = new Node('SlotVal');
        valNode.layer = sNode.layer;
        sNode.addChild(valNode);
      }
      (valNode.getComponent(UITransform) ?? valNode.addComponent(UITransform)).setContentSize(124, 38);
      valNode.setPosition(34, -14, 0);
      const vLbl = valNode.getComponent(Label) ?? valNode.addComponent(Label);
      vLbl.fontSize = 18;
      vLbl.color = new Color().fromHEX(PACK_COLORS.INK);
      XianxiaFontManager.applyToLabel(vLbl);
      this.gearLabels[idx] = vLbl;
    });

    if (this.aptitudeLabel?.node) {
      this.aptitudeLabel.node.setPosition(-175, -294, 0);
      this.aptitudeLabel.node.getComponent(UITransform)?.setContentSize(288, 120);
      this.aptitudeLabel.fontSize = 17;
      this.aptitudeLabel.color = new Color().fromHEX(PACK_COLORS.INK);
      XianxiaFontManager.applyToLabel(this.aptitudeLabel);
    }
    if (this.fateLabel?.node) {
      this.fateLabel.node.setPosition(175, -294, 0);
      this.fateLabel.node.getComponent(UITransform)?.setContentSize(288, 120);
      this.fateLabel.fontSize = 17;
      this.fateLabel.color = new Color().fromHEX(PACK_COLORS.GOLD);
      XianxiaFontManager.applyToLabel(this.fateLabel);
    }

    if (this.restartBtnNode) {
      this.restartBtnNode.setPosition(-252, 412, 0);
      setSlicedSprite(this.restartBtnNode, ART_132.ui.btnCinnabar, 144, 42);
      const rLbl = this.restartBtnNode.getChildByName('BtnRestartRoleText')?.getComponent(Label);
      if (rLbl) {
        rLbl.color = new Color().fromHEX(PACK_COLORS.WHITE_INK);
        XianxiaFontManager.applyToLabel(rLbl);
      }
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
      const key = engine.state.sex === 'f' ? sf(ART_132.portraits.female) : sf(ART_132.portraits.male);
      if (this.portraitKey !== key) {
        this.portraitKey = key;
        void applySprite(this.heroPortrait, key);
        InkMotion.fadeIn(this.heroPortrait.node, 0.26);
      }
    }
  }
}
