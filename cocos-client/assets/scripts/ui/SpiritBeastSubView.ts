import { _decorator, Button, Color, Component, Graphics, Label, Node, UITransform } from 'cc';
import { BEAST_BY_ID, BEAST_TIER_NAME, PET_APT_NAMES } from '../data/PetData';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { PetSystem } from '../core/PetSystem';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import {
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  drawCardBox,
  resolveItemSpritePath,
  setCustomSprite,
} from './SubViewKit';

const { ccclass } = _decorator;

/**
 * 灵兽独立可视化子页面：
 * - 上半区：御兽台主立绘展示（直接复用真实水墨妖兽 PNG 立绘！）、品阶资质、等级经验条、喂养灵兽提升战力
 * - 下半区：出战灵兽栏位切换 + 灵兽卵孵化区（可视化灵兽卵卡片，点击立即破壳）。
 */
@ccclass('SpiritBeastSubView')
export class SpiritBeastSubView extends Component {
  private static active: SpiritBeastSubView | null = null;

  private selectedPetIdx = 0;
  private notice = '';
  private built = false;
  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('SpiritBeastSubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(SpiritBeastSubView);
    }
    const inst = this.active;
    inst.node.active = true;
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.notice = '';
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '御兽灵苑 · 护道灵兽', '', () => this.close());
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  private render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyRoot) return;
    const s = engine.state;
    const pets = s.pets || [];
    const eggs = s.eggs || [];
    if (this.selectedPetIdx >= pets.length) this.selectedPetIdx = Math.max(0, pets.length - 1);

    if (this.titleLabel) this.titleLabel.string = `御兽灵苑 · 灵兽 ${pets.length}/${s.petSlots} · 兽卵 ${eggs.length}`;
    if (this.subLabel) {
      this.subLabel.string = `灵石 ${Math.floor(s.stone)}  ·  青灵草 ${Math.floor(s.herb)}  ·  历练猎妖与宗门宝库皆可获灵兽卵`;
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || '孵化灵兽卵可得护道灵兽，喂养灵兽可大幅提升全队战力';
    }

    clearChildren(this.bodyRoot);

    // 1. 上半区：灵兽主展示台（大尺寸水墨妖兽立绘 + 资质品阶 + 经验条 + 喂养按钮）
    const stage = new Node('BeastMainStage');
    stage.layer = this.bodyRoot.layer;
    stage.addComponent(UITransform).setContentSize(674, 336);
    stage.setPosition(0, 248, 0);
    drawCardBox(stage.addComponent(Graphics), 674, 336, {
      radius: 16,
      fillHex: '#F9F3E4',
      borderHex: '#C6A468',
      lineWidth: 1.8,
    });
    this.bodyRoot.addChild(stage);

    const curPet = pets[this.selectedPetIdx];
    if (curPet) {
      const def = BEAST_BY_ID[curPet.bid];
      const tierName = BEAST_TIER_NAME[def?.tier ?? 1] ?? '灵兽';
      const aptName = PET_APT_NAMES[Math.min(PET_APT_NAMES.length - 1, Math.max(0, (def?.tier ?? 1) - 1))] ?? '灵品';
      const petPower = PetSystem.powerOf(curPet);

      // 左侧圆形云雾光座 + 高清水墨妖兽立绘
      const disc = new Node('PetDisc');
      disc.layer = stage.layer;
      disc.addComponent(UITransform).setContentSize(210, 210);
      disc.setPosition(-200, 12, 0);
      const dg = disc.addComponent(Graphics);
      dg.fillColor = new Color(43, 118, 114, 34);
      dg.circle(0, 0, 96);
      dg.fill();
      dg.strokeColor = new Color(198, 164, 104, 185);
      dg.lineWidth = 1.8;
      dg.circle(0, 0, 96);
      dg.stroke();
      stage.addChild(disc);

      const spriteNode = new Node('PetPortrait');
      spriteNode.layer = stage.layer;
      spriteNode.setPosition(-200, 12, 0);
      setCustomSprite(spriteNode, resolveItemSpritePath(curPet.bid), 178, 178);
      stage.addChild(spriteNode);

      createLabelNode(stage, 'PetName', `${def?.name ?? curPet.bid}  Lv.${curPet.lv}`, {
        x: 112,
        y: 112,
        w: 380,
        h: 34,
        fontSize: 24,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      createLabelNode(stage, 'PetTags', `${tierName} · ${aptName}资质 · 随行护道中`, {
        x: 112,
        y: 74,
        w: 380,
        h: 26,
        fontSize: 16,
        colorHex: THEME_COLORS.GOLD,
      });
      createLabelNode(stage, 'PetPow', `护道战力加成：+${petPower}`, {
        x: 112,
        y: 36,
        w: 380,
        h: 28,
        fontSize: 18,
        colorHex: THEME_COLORS.JADE,
      });
      createLabelNode(stage, 'PetExp', `当前灵兽经验：${Math.floor(curPet.exp || 0)}`, {
        x: 112,
        y: -2,
        w: 380,
        h: 24,
        fontSize: 15,
        colorHex: THEME_COLORS.INK_SECONDARY,
      });

      createPillButton(stage, 'BtnFeedPet', '喂养灵兽', {
        x: 24,
        y: -86,
        w: 184,
        h: 48,
        fontSize: 19,
        fillHex: '#2B6E6E',
        borderHex: '#C6A468',
        enabled: !s.zuo,
        onClick: () => {
          const r = engine.feedPet(this.selectedPetIdx);
          if (r.gold) GuqinAudio.playBell(false);
          this.notice = r.message;
          this.render();
        },
      });
      createPillButton(stage, 'BtnHatchMore', eggs.length > 0 ? `孵化兽卵(${eggs.length})` : '暂无兽卵', {
        x: 214,
        y: -86,
        w: 164,
        h: 48,
        fontSize: 17,
        fillHex: '#C68B3A',
        enabled: !s.zuo && eggs.length > 0 && pets.length < s.petSlots,
        onClick: () => {
          const r = PetSystem.hatch(s, 0);
          if (r.ok) {
            GuqinAudio.playBell(false);
            this.notice = `灵兽【${BEAST_BY_ID[r.bid]?.name || r.bid}】破壳而出，战力 +${r.delta}！`;
            engine.bus.emit('state:changed', s);
          } else {
            this.notice = r.reason === 'pet-slots-full' ? '灵兽栏位已满！' : '孵化灵兽卵灵石或条件不足。';
          }
          this.render();
        },
      });
    } else {
      const emptyIcon = new Node('EmptyBeastIcon');
      emptyIcon.layer = stage.layer;
      emptyIcon.setPosition(-190, 0, 0);
      setCustomSprite(emptyIcon, ART_MANIFEST.ui.lingshou, 118, 118);
      stage.addChild(emptyIcon);

      createLabelNode(stage, 'EmptyTitle', '尚未孵化护道灵兽', {
        x: 96,
        y: 54,
        w: 380,
        h: 32,
        fontSize: 22,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      createLabelNode(stage, 'EmptyDesc', '前往「历练」击杀妖兽或在「宗门宝库」兑换镇宗灵兽卵，\n即可在此处孵化强力护道灵兽！', {
        x: 96,
        y: -6,
        w: 400,
        h: 56,
        fontSize: 15,
        colorHex: THEME_COLORS.INK_SECONDARY,
      });
      createPillButton(stage, 'BtnFirstHatch', eggs.length > 0 ? `孵化首只灵兽 (${eggs.length}卵)` : '去历练猎妖获卵', {
        x: 96,
        y: -92,
        w: 228,
        h: 48,
        fontSize: 18,
        fillHex: eggs.length > 0 ? '#A62D26' : '#2B6E6E',
        borderHex: '#DFB66E',
        enabled: !s.zuo,
        onClick: () => {
          if (eggs.length > 0) {
            const r = engine.hatchOrTogglePet();
            if (r.gold) GuqinAudio.playBell(false);
            this.notice = r.message;
            this.render();
          } else {
            this.close();
            engine.switchTab('explore');
          }
        },
      });
    }

    // 2. 中部：已出战灵兽列表（点击切换查看/喂养）
    createLabelNode(this.bodyRoot, 'PetListTitle', `已契约灵兽栏（${pets.length}/${s.petSlots}）`, {
      x: -180,
      y: 44,
      w: 300,
      h: 28,
      fontSize: 18,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });

    if (pets.length === 0) {
      createLabelNode(this.bodyRoot, 'NoPetsHint', '当前暂无契约灵兽，孵化下方兽卵即可出战。', {
        y: -26,
        w: 580,
        h: 28,
        fontSize: 15,
        colorHex: THEME_COLORS.INK_MUTE,
      });
    } else {
      pets.slice(0, 4).forEach((p, idx) => {
        const def = BEAST_BY_ID[p.bid];
        const cx = -246 + idx * 164;
        const selected = idx === this.selectedPetIdx;
        const card = new Node(`PetSlot_${idx}`);
        card.layer = this.bodyRoot!.layer;
        card.addComponent(UITransform).setContentSize(152, 148);
        card.setPosition(cx, -54, 0);
        drawCardBox(card.addComponent(Graphics), 152, 148, {
          radius: 13,
          fillHex: selected ? '#FBF0D9' : '#FFFDF7',
          borderHex: selected ? '#A62D26' : '#D2C2A6',
          lineWidth: selected ? 2.2 : 1.3,
        });
        card.addComponent(Button);
        card.on(Button.EventType.CLICK, () => {
          GuqinAudio.playWoodblock();
          this.selectedPetIdx = idx;
          this.render();
        });
        InkMotion.bindPressScale(card);
        this.bodyRoot!.addChild(card);

        const icon = new Node('Icon');
        icon.layer = card.layer;
        icon.setPosition(0, 22, 0);
        setCustomSprite(icon, resolveItemSpritePath(p.bid), 76, 76);
        card.addChild(icon);

        createLabelNode(card, 'Name', `${def?.name ?? p.bid}`, {
          y: -32,
          w: 140,
          h: 22,
          fontSize: 15,
          colorHex: THEME_COLORS.INK_PRIMARY,
        });
        createLabelNode(card, 'Lv', `Lv.${p.lv}`, {
          y: -54,
          w: 140,
          h: 20,
          fontSize: 13,
          colorHex: THEME_COLORS.JADE,
        });
      });
    }

    // 3. 下半区：待孵化灵兽卵列表
    createLabelNode(this.bodyRoot, 'EggListTitle', `灵兽孵化巢（待孵兽卵 ${eggs.length} 枚）`, {
      x: -160,
      y: -164,
      w: 340,
      h: 28,
      fontSize: 18,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });

    if (eggs.length === 0) {
      const box = new Node('EmptyEggBox');
      box.layer = this.bodyRoot.layer;
      box.addComponent(UITransform).setContentSize(674, 118);
      box.setPosition(0, -250, 0);
      drawCardBox(box.addComponent(Graphics), 674, 118, {
        radius: 14,
        fillHex: '#F9F5EB',
        borderHex: '#D5C5A8',
      });
      this.bodyRoot.addChild(box);
      createLabelNode(box, 'Hint', '暂无待孵化灵兽卵\n提示：在「宗门 → 宝库」可直接以宗门贡献兑换镇宗灵兽卵，或在「历练」猎妖掉落。', {
        w: 620,
        h: 72,
        fontSize: 15,
        colorHex: THEME_COLORS.INK_SECONDARY,
      });
    } else {
      eggs.slice(0, 3).forEach((eggBid, idx) => {
        const def = BEAST_BY_ID[eggBid];
        const cy = -224 - idx * 82;
        const row = new Node(`EggRow_${idx}`);
        row.layer = this.bodyRoot!.layer;
        row.addComponent(UITransform).setContentSize(674, 72);
        row.setPosition(0, cy, 0);
        drawCardBox(row.addComponent(Graphics), 674, 72, {
          radius: 12,
          fillHex: '#FFFDF7',
          borderHex: '#D5C09A',
        });
        this.bodyRoot!.addChild(row);

        const icon = new Node('EggIcon');
        icon.layer = row.layer;
        icon.setPosition(-292, 0, 0);
        setCustomSprite(icon, resolveItemSpritePath(eggBid), 52, 52);
        row.addChild(icon);

        createLabelNode(row, 'Title', `${def?.name ?? eggBid} · 灵兽卵`, {
          x: -56,
          y: 12,
          w: 360,
          h: 24,
          fontSize: 17,
          colorHex: THEME_COLORS.INK_PRIMARY,
        });
        createLabelNode(row, 'Desc', `${BEAST_TIER_NAME[def?.tier ?? 1] ?? '灵兽'}血脉 · 点击立即孵化契约`, {
          x: -56,
          y: -14,
          w: 360,
          h: 22,
          fontSize: 14,
          colorHex: THEME_COLORS.INK_MUTE,
        });

        createPillButton(row, 'BtnHatchRow', '孵化破壳', {
          x: 246,
          y: 0,
          w: 136,
          h: 40,
          fontSize: 16,
          fillHex: '#C68B3A',
          enabled: !s.zuo && pets.length < s.petSlots,
          onClick: () => {
            const r = PetSystem.hatch(s, idx);
            if (r.ok) {
              GuqinAudio.playBell(false);
              this.notice = `灵兽【${BEAST_BY_ID[r.bid]?.name || r.bid}】破壳而出，战力 +${r.delta}！`;
              engine.bus.emit('state:changed', s);
            } else {
              this.notice = r.reason === 'pet-slots-full' ? '灵兽栏位已满！' : '孵化条件不足。';
            }
            this.render();
          },
        });
      });
    }
  }
}
