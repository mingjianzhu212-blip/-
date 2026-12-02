import { _decorator, Button, Component, Label, Node, UITransform } from 'cc';
import { BEAST_BY_ID, BEAST_TIER_NAME, PET_APT_NAMES } from '../data/PetData';
import { PetSystem } from '../core/PetSystem';
import { ART_132 } from './ArtRegistry';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import {
  PACK_COLORS,
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  getTierFrameSprite,
  resolveItemSpritePath,
  setCustomSprite,
  setSlicedSprite,
  setSubOverlayOpen,
} from './SubViewKit';

const { ccclass } = _decorator;

/** 灵兽独立可视化子页面（全部采用新版 132 资产九宫格与 pet_01_linghu 灵兽立绘，严禁 Graphics 画框）。 */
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
    if (typeof UITransform !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('SpiritBeastSubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(SpiritBeastSubView);
    }
    const inst = this.active;
    inst.node.active = true;
    setSubOverlayOpen('beast', true);
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.notice = '';
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    setSubOverlayOpen('beast', false);
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '御兽灵苑 · 护道灵兽', '', () => this.close(), ART_132.scenes.lingshou);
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
      this.subLabel.string = `灵石 ${Math.floor(s.stone)}  ·  青灵草 ${Math.floor(s.herb)}  ·  历练与宗门宝库皆可得灵兽卵`;
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || '孵化灵兽卵可得护道灵兽，喂养灵兽可大幅提升全队战力';
    }

    clearChildren(this.bodyRoot);

    const stage = new Node('BeastMainStage');
    stage.layer = this.bodyRoot.layer;
    stage.setPosition(0, 248, 0);
    setSlicedSprite(stage, ART_132.ui.cardPaper, 646, 332);
    this.bodyRoot.addChild(stage);

    const curPet = pets[this.selectedPetIdx];
    if (curPet) {
      const def = BEAST_BY_ID[curPet.bid];
      const tierName = BEAST_TIER_NAME[def?.tier ?? 1] ?? '灵兽';
      const aptName = PET_APT_NAMES[Math.min(PET_APT_NAMES.length - 1, Math.max(0, (def?.tier ?? 1) - 1))] ?? '灵品';
      const petPower = PetSystem.powerOf(curPet);

      const disc = new Node('PetFrame');
      disc.layer = stage.layer;
      disc.setPosition(-194, 12, 0);
      setSlicedSprite(disc, getTierFrameSprite((def?.tier ?? 1) * 2), 192, 206);
      stage.addChild(disc);

      const spriteNode = new Node('PetPortrait');
      spriteNode.layer = stage.layer;
      spriteNode.setPosition(-194, 12, 0);
      const bid = curPet.bid.toLowerCase();
      const art = (bid.includes('tortoise') || bid.includes('xuangui') || bid.includes('turtle'))
        ? ART_132.portraits.xuangui
        : (bid.includes('crane') || bid.includes('phoenix') || bid.includes('qingluan') || bid.includes('bird') || bid.includes('eagle'))
          ? ART_132.portraits.qingluan
          : (bid.includes('tiger') || bid.includes('baihu') || bid.includes('lion') || bid.includes('wolf') || bid.includes('leopard'))
            ? ART_132.portraits.baihu
            : ART_132.portraits.linghu;
      setCustomSprite(spriteNode, art, 162, 184);
      stage.addChild(spriteNode);

      createLabelNode(stage, 'PetName', `${def?.name ?? curPet.bid}  Lv.${curPet.lv}`, {
        x: 112,
        y: 110,
        w: 370,
        h: 34,
        fontSize: 23,
        colorHex: PACK_COLORS.INK,
      });
      createLabelNode(stage, 'PetTags', `${tierName} · ${aptName}资质 · 随行护道中`, {
        x: 112,
        y: 72,
        w: 370,
        h: 26,
        fontSize: 16,
        colorHex: PACK_COLORS.GOLD,
      });
      createLabelNode(stage, 'PetPow', `护道战力加成：+${petPower}`, {
        x: 112,
        y: 34,
        w: 370,
        h: 28,
        fontSize: 18,
        colorHex: PACK_COLORS.CELADON,
      });
      createLabelNode(stage, 'PetExp', `当前灵兽经验：${Math.floor(curPet.exp || 0)}`, {
        x: 112,
        y: -4,
        w: 370,
        h: 24,
        fontSize: 15,
        colorHex: PACK_COLORS.INK_SUB,
      });

      createPillButton(stage, 'BtnFeedPet', '喂养灵兽', {
        x: 24,
        y: -86,
        w: 178,
        h: 48,
        fontSize: 18,
        variant: 'celadon',
        enabled: !s.zuo,
        onClick: () => {
          const r = engine.feedPet(this.selectedPetIdx);
          if (r.gold) GuqinAudio.playBell(false);
          this.notice = r.message;
          this.render();
        },
      });
      createPillButton(stage, 'BtnHatchMore', eggs.length > 0 ? `孵化兽卵(${eggs.length})` : '暂无兽卵', {
        x: 212,
        y: -86,
        w: 162,
        h: 48,
        fontSize: 16,
        variant: 'cinnabar',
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
      setCustomSprite(emptyIcon, ART_132.portraits.linghu, 152, 200);
      stage.addChild(emptyIcon);

      createLabelNode(stage, 'EmptyTitle', '尚未孵化护道灵兽', {
        x: 96,
        y: 54,
        w: 370,
        h: 32,
        fontSize: 22,
        colorHex: PACK_COLORS.INK,
      });
      createLabelNode(stage, 'EmptyDesc', '前往「历练」御剑斩妖或在「宗门宝库」兑换镇宗灵兽卵，\n即可在此处孵化强力护道灵兽！', {
        x: 96,
        y: -6,
        w: 380,
        h: 56,
        fontSize: 15,
        colorHex: PACK_COLORS.INK_SUB,
      });
      createPillButton(stage, 'BtnFirstHatch', eggs.length > 0 ? `孵化首只灵兽 (${eggs.length}卵)` : '去历练猎妖获卵', {
        x: 96,
        y: -92,
        w: 224,
        h: 48,
        fontSize: 17,
        variant: eggs.length > 0 ? 'cinnabar' : 'celadon',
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

    createLabelNode(this.bodyRoot, 'PetListTitle', `已契约灵兽栏（${pets.length}/${s.petSlots}）`, {
      x: -180,
      y: 44,
      w: 300,
      h: 28,
      fontSize: 17,
      colorHex: PACK_COLORS.INK,
    });

    if (pets.length === 0) {
      createLabelNode(this.bodyRoot, 'NoPetsHint', '当前暂无契约灵兽，孵化下方兽卵即可出战。', {
        y: -26,
        w: 580,
        h: 28,
        fontSize: 15,
        colorHex: PACK_COLORS.INK_SUB,
      });
    } else {
      pets.slice(0, 4).forEach((p, idx) => {
        const def = BEAST_BY_ID[p.bid];
        const cx = -234 + idx * 156;
        const selected = idx === this.selectedPetIdx;
        const card = new Node(`PetSlot_${idx}`);
        card.layer = this.bodyRoot!.layer;
        card.setPosition(cx, -54, 0);
        setSlicedSprite(card, selected ? ART_132.ui.frameGold : getTierFrameSprite((def?.tier ?? 1) * 2), 146, 146);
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
        setCustomSprite(icon, resolveItemSpritePath(p.bid), 72, 72);
        card.addChild(icon);

        createLabelNode(card, 'Name', `${def?.name ?? p.bid}`, {
          y: -30,
          w: 132,
          h: 22,
          fontSize: 15,
          colorHex: PACK_COLORS.INK,
        });
        createLabelNode(card, 'Lv', `Lv.${p.lv}`, {
          y: -52,
          w: 132,
          h: 20,
          fontSize: 13,
          colorHex: PACK_COLORS.CELADON,
        });
      });
    }

    createLabelNode(this.bodyRoot, 'EggListTitle', `灵兽孵化巢（待孵兽卵 ${eggs.length} 枚）`, {
      x: -160,
      y: -164,
      w: 340,
      h: 28,
      fontSize: 17,
      colorHex: PACK_COLORS.INK,
    });

    if (eggs.length === 0) {
      const box = new Node('EmptyEggBox');
      box.layer = this.bodyRoot.layer;
      box.setPosition(0, -250, 0);
      setSlicedSprite(box, ART_132.ui.cardPaper, 646, 118);
      this.bodyRoot.addChild(box);
      createLabelNode(box, 'Hint', '暂无待孵化灵兽卵\n提示：在「宗门 → 宝库」可兑换镇宗灵兽卵，或在「历练」斩妖掉落。', {
        w: 600,
        h: 72,
        fontSize: 15,
        colorHex: PACK_COLORS.INK_SUB,
      });
    } else {
      eggs.slice(0, 3).forEach((eggBid, idx) => {
        const def = BEAST_BY_ID[eggBid];
        const cy = -224 - idx * 82;
        const row = new Node(`EggRow_${idx}`);
        row.layer = this.bodyRoot!.layer;
        row.setPosition(0, cy, 0);
        setSlicedSprite(row, ART_132.ui.cardPaper, 646, 72);
        this.bodyRoot!.addChild(row);

        const icon = new Node('EggIcon');
        icon.layer = row.layer;
        icon.setPosition(-270, 0, 0);
        setCustomSprite(icon, ART_132.pillsHerbs.pillLingshou, 50, 50);
        row.addChild(icon);

        createLabelNode(row, 'Title', `${def?.name ?? eggBid} · 灵兽卵`, {
          x: -46,
          y: 12,
          w: 350,
          h: 24,
          fontSize: 17,
          colorHex: PACK_COLORS.INK,
        });
        createLabelNode(row, 'Desc', `${BEAST_TIER_NAME[def?.tier ?? 1] ?? '灵兽'}血脉 · 点击立即孵化契约`, {
          x: -46,
          y: -14,
          w: 350,
          h: 22,
          fontSize: 14,
          colorHex: PACK_COLORS.INK_SUB,
        });

        createPillButton(row, 'BtnHatchRow', '孵化破壳', {
          x: 230,
          y: 0,
          w: 136,
          h: 42,
          fontSize: 16,
          variant: 'cinnabar',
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
