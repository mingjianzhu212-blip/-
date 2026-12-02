import { _decorator, Component, Label, Node, UITransform } from 'cc';
import { BEASTS } from '../data/PetData';
import { ITEMS } from '../data/ItemData';
import { GameEngine } from '../core/GameEngine';
import { ART_132 } from './ArtRegistry';
import { ActionBattleModal } from './ActionBattleModal';
import { GameApp } from './GameApp';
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

const TOWER_EQUIP_PREVIEW: ReadonlyArray<{ floor: number; itemId: string }> = [
  { floor: 1, itemId: 'eq_qingfeng' },
  { floor: 2, itemId: 'eq_yupei' },
  { floor: 3, itemId: 'eq_huxin' },
  { floor: 5, itemId: 'eq_chixiao' },
  { floor: 8, itemId: 'eq_xuangui' },
  { floor: 10, itemId: 'eq_lingzhu' },
];

/** 镇妖塔独立可视化子页面（全部采用新版 132 资产九宫格与 bg_05_zhenyaota / boss_01_mojiao，严禁 Graphics 画框）。 */
@ccclass('TowerSubView')
export class TowerSubView extends Component {
  private static active: TowerSubView | null = null;

  private notice = '';
  private built = false;
  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('TowerSubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(TowerSubView);
    }
    const inst = this.active;
    inst.node.active = true;
    setSubOverlayOpen('tower', true);
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.notice = '';
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    setSubOverlayOpen('tower', false);
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '九霄镇妖塔', '', () => this.close(), ART_132.scenes.zhenyaota);
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  private render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyRoot) return;
    const s = engine.state;
    const nextFloor = s.towerMax + 1;
    const needPow = engine.towerPower(nextFloor);
    const myPow = engine.getTotalPower();
    const canBeat = myPow >= needPow;
    const guardian = BEASTS[(nextFloor - 1) % BEASTS.length] ?? BEASTS[0];

    if (this.titleLabel) this.titleLabel.string = `九霄镇妖塔 · 已通 ${s.towerMax} 层`;
    if (this.subLabel) {
      this.subLabel.string = `第 ${nextFloor} 层守卫：${guardian.name}  ·  需战力 ${GameEngine.formatNumber(needPow)}（我方 ${GameEngine.formatNumber(myPow)}）`;
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || (canBeat ? '战力已凌驾守塔妖王，点击「御剑挑战」发起决战！' : '当前战力尚浅，可凭御剑走位越级挑战或先炼器强化');
    }

    clearChildren(this.bodyRoot);

    const card = new Node('TowerPreviewCard');
    card.layer = this.bodyRoot.layer;
    card.setPosition(0, 264, 0);
    setSlicedSprite(card, ART_132.ui.cardPaper, 646, 300);
    this.bodyRoot.addChild(card);

    const towerScene = new Node('TowerSceneThumb');
    towerScene.layer = card.layer;
    towerScene.setPosition(-196, 12, 0);
    setCustomSprite(towerScene, ART_132.scenes.zhenyaota, 184, 210, '#FFFFFF', 220);
    card.addChild(towerScene);

    const disc = new Node('GuardianFrame');
    disc.layer = card.layer;
    disc.setPosition(-196, 12, 0);
    setSlicedSprite(disc, ART_132.ui.frameGold, 168, 176);
    card.addChild(disc);

    const guardianSp = new Node('GuardianSprite');
    guardianSp.layer = card.layer;
    guardianSp.setPosition(-196, 12, 0);
    const guardianArt = nextFloor % 10 === 0
      ? ART_132.portraits.mojiao
      : nextFloor % 5 === 0
        ? ART_132.portraits.xinmo
        : nextFloor % 3 === 0
          ? ART_132.portraits.jianling
          : nextFloor % 2 === 0
            ? ART_132.portraits.shikuilei
            : ART_132.portraits.yaolang;
    setCustomSprite(guardianSp, guardianArt, 142, 148);
    card.addChild(guardianSp);

    createLabelNode(card, 'FloorTitle', `第 ${nextFloor} 层 · ${guardian.name}`, {
      x: 104,
      y: 96,
      w: 380,
      h: 34,
      fontSize: 23,
      colorHex: PACK_COLORS.INK,
    });
    createLabelNode(card, 'FloorPow', `守卫战力：${GameEngine.formatNumber(needPow)}  |  当前：${GameEngine.formatNumber(myPow)}`, {
      x: 104,
      y: 54,
      w: 390,
      h: 26,
      fontSize: 15,
      colorHex: canBeat ? PACK_COLORS.CELADON : PACK_COLORS.CINNABAR,
    });
    const firstEquip = TOWER_EQUIP_PREVIEW.find(x => x.floor === nextFloor);
    const dropStr = firstEquip
      ? `首通必掉神兵【${ITEMS[firstEquip.itemId]?.n ?? firstEquip.itemId}】+ 灵石 + 炼材`
      : '破层掉落：海量灵石 · 妖丹 / 兽骨（逢十层额外掉兽王秘材）';
    createLabelNode(card, 'FloorDrop', dropStr, {
      x: 104,
      y: 16,
      w: 396,
      h: 26,
      fontSize: 14,
      colorHex: PACK_COLORS.GOLD,
    });

    const canUnderdog = myPow >= Math.floor(needPow * 0.55);
    createPillButton(card, 'BtnChallengeTower', canBeat ? `御剑挑战第${nextFloor}层` : (canUnderdog ? `越级挑战第${nextFloor}层` : '战力不足'), {
      x: 16,
      y: -78,
      w: 204,
      h: 50,
      fontSize: 17,
      variant: 'cinnabar',
      enabled: !s.zuo && canUnderdog,
      onClick: () => {
        const host = this.node.parent ?? this.node;
        ActionBattleModal.open(host, {
          title: `镇妖塔第 ${nextFloor} 层`,
          beastId: guardian.id,
          enemyPower: needPow,
          allowUnderdog: true,
          onVictory: () => {
            const res = engine.attackTowerFoe(true);
            if (res.ok) {
              this.notice = res.message;
              this.render();
              return res.message;
            }
            s.towerMax = Math.max(s.towerMax, nextFloor);
            const bonusStone = Math.max(200, Math.floor(nextFloor * 180));
            s.stone += bonusStone;
            s.stats.stoneEarned = (s.stats.stoneEarned || 0) + bonusStone;
            engine.bus.emit('state:changed', s);
            const msg = `以弱胜强！你凭御剑身法越级攻破镇妖塔第 ${nextFloor} 层，获灵石 +${bonusStone}！`;
            this.notice = msg;
            this.render();
            return msg;
          },
        });
      },
    });
    createPillButton(card, 'BtnSweepTower', s.day.sweepExp > 0 ? '今日已扫荡' : '每日扫荡', {
      x: 212,
      y: -78,
      w: 158,
      h: 50,
      fontSize: 17,
      variant: 'celadon',
      enabled: !s.zuo && s.towerMax > 0 && s.day.sweepExp <= 0,
      onClick: () => {
        this.notice = engine.sweepTowerDaily().message;
        this.render();
      },
    });

    createLabelNode(this.bodyRoot, 'RewardsTitle', '镇妖塔首通神兵赏格（登塔破层自动入储物袋）', {
      x: -88,
      y: 70,
      w: 480,
      h: 28,
      fontSize: 17,
      colorHex: PACK_COLORS.INK,
    });

    TOWER_EQUIP_PREVIEW.forEach((entry, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = col === 0 ? -164 : 164;
      const cy = -8 - row * 124;
      const cleared = s.towerMax >= entry.floor;
      const item = ITEMS[entry.itemId];

      const box = new Node(`TowerReward_${entry.floor}`);
      box.layer = this.bodyRoot!.layer;
      box.setPosition(cx, cy, 0);
      setSlicedSprite(box, cleared ? ART_132.ui.frameBlue : getTierFrameSprite(2), 314, 108);
      this.bodyRoot!.addChild(box);

      const icon = new Node('Icon');
      icon.layer = box.layer;
      icon.setPosition(-110, 0, 0);
      setCustomSprite(icon, resolveItemSpritePath(entry.itemId), 58, 58);
      box.addChild(icon);

      createLabelNode(box, 'Title', `第 ${entry.floor} 层 · ${item?.n ?? entry.itemId}`, {
        x: 36,
        y: 22,
        w: 212,
        h: 26,
        fontSize: 16,
        colorHex: PACK_COLORS.INK,
      });
      createLabelNode(box, 'Desc', `战力 +${item?.power ?? 0}  ·  ${cleared ? '已首通' : '待登塔'}`, {
        x: 36,
        y: -18,
        w: 212,
        h: 24,
        fontSize: 13,
        colorHex: cleared ? PACK_COLORS.CELADON : PACK_COLORS.GOLD,
      });
    });
  }
}
