import { _decorator, Color, Component, Graphics, Label, Node, UITransform } from 'cc';
import { BEASTS } from '../data/PetData';
import { ITEMS } from '../data/ItemData';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameEngine } from '../core/GameEngine';
import { ActionBattleModal } from './ActionBattleModal';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { HuntBattleStage } from './HuntBattleStage';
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

const TOWER_EQUIP_PREVIEW: ReadonlyArray<{ floor: number; itemId: string }> = [
  { floor: 1, itemId: 'eq_qingfeng' },
  { floor: 2, itemId: 'eq_yupei' },
  { floor: 3, itemId: 'eq_huxin' },
  { floor: 5, itemId: 'eq_chixiao' },
  { floor: 8, itemId: 'eq_xuangui' },
  { floor: 10, itemId: 'eq_lingzhu' },
];

/**
 * 镇妖塔独立可视化子页面：
 * 默认展示守塔妖兽水墨立绘与战力对比；点击「挑战本层」拉起双向剑气战斗舞台并结算首通奖励。
 */
@ccclass('TowerSubView')
export class TowerSubView extends Component {
  private static active: TowerSubView | null = null;

  private notice = '';
  private built = false;
  private fighting = false;
  private fightTimer = 0;
  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;
  private stage: HuntBattleStage | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('TowerSubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(TowerSubView);
    }
    const inst = this.active;
    inst.node.active = true;
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.notice = '';
    inst.fighting = false;
    inst.fightTimer = 0;
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    this.fighting = false;
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '九霄镇妖塔', '', () => this.close());
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  update(dt: number): void {
    if (!this.node.active || !this.fighting) return;
    this.fightTimer += dt;
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const nextFloor = engine.state.towerMax + 1;
    const guardian = BEASTS[(nextFloor - 1) % BEASTS.length] ?? BEASTS[0];
    this.stage?.syncState({
      sex: engine.state.sex,
      beastId: guardian.id,
      hunting: true,
      progress: Math.min(1, this.fightTimer / 1.35),
      power: engine.getTotalPower(),
    });
    if (this.fightTimer >= 1.35) {
      this.fighting = false;
      const res = engine.attackTowerFoe(true);
      if (res.gold) GuqinAudio.playBell(false);
      this.notice = res.message;
      this.render();
    }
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
      this.noticeLabel.string = this.notice || (canBeat ? '战力已凌驾守塔妖王，点击「挑战本层」发起决战！' : '当前战力尚浅，可先修炼破境或炼器强化后再来登塔');
    }

    clearChildren(this.bodyRoot);
    this.stage = null;

    if (this.fighting) {
      const stageNode = new Node('TowerBattleStage');
      stageNode.layer = this.bodyRoot.layer;
      stageNode.setPosition(0, 260, 0);
      this.bodyRoot.addChild(stageNode);
      this.stage = stageNode.addComponent(HuntBattleStage);
      this.stage.buildStage();
      this.stage.syncState({
        sex: s.sex,
        beastId: guardian.id,
        hunting: true,
        progress: 0.05,
        power: myPow,
      });
      createLabelNode(this.bodyRoot, 'FightTip', `正在与第 ${nextFloor} 层镇塔妖兽【${guardian.name}】激烈斗法…`, {
        y: 112,
        w: 580,
        h: 30,
        fontSize: 18,
        colorHex: THEME_COLORS.CINNABAR,
      });
    } else {
      const card = new Node('TowerPreviewCard');
      card.layer = this.bodyRoot.layer;
      card.addComponent(UITransform).setContentSize(674, 300);
      card.setPosition(0, 264, 0);
      drawCardBox(card.addComponent(Graphics), 674, 300, {
        radius: 16,
        fillHex: '#F9F3E4',
        borderHex: '#C6A468',
        lineWidth: 1.8,
      });
      this.bodyRoot.addChild(card);

      const disc = new Node('GuardianDisc');
      disc.layer = card.layer;
      disc.addComponent(UITransform).setContentSize(192, 192);
      disc.setPosition(-202, 12, 0);
      const dg = disc.addComponent(Graphics);
      dg.fillColor = new Color(166, 45, 38, 28);
      dg.circle(0, 0, 88);
      dg.fill();
      dg.strokeColor = new Color(198, 164, 104, 195);
      dg.lineWidth = 1.8;
      dg.circle(0, 0, 88);
      dg.stroke();
      card.addChild(disc);

      const guardianSp = new Node('GuardianSprite');
      guardianSp.layer = card.layer;
      guardianSp.setPosition(-202, 12, 0);
      setCustomSprite(guardianSp, resolveItemSpritePath(guardian.id), 164, 164);
      card.addChild(guardianSp);

      createLabelNode(card, 'FloorTitle', `第 ${nextFloor} 层 · ${guardian.name}`, {
        x: 108,
        y: 96,
        w: 390,
        h: 34,
        fontSize: 24,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      createLabelNode(card, 'FloorPow', `守卫战力：${GameEngine.formatNumber(needPow)}   |   当前：${GameEngine.formatNumber(myPow)}`, {
        x: 108,
        y: 54,
        w: 400,
        h: 26,
        fontSize: 16,
        colorHex: canBeat ? THEME_COLORS.JADE : THEME_COLORS.CINNABAR,
      });
      const firstEquip = TOWER_EQUIP_PREVIEW.find(x => x.floor === nextFloor);
      const dropStr = firstEquip
        ? `首通必掉神兵【${ITEMS[firstEquip.itemId]?.n ?? firstEquip.itemId}】+ 灵石 + 炼材`
        : '破层掉落：海量灵石 · 妖丹 / 兽骨（逢十层额外掉兽王秘材）';
      createLabelNode(card, 'FloorDrop', dropStr, {
        x: 108,
        y: 16,
        w: 404,
        h: 26,
        fontSize: 14,
        colorHex: THEME_COLORS.GOLD,
      });

      const canUnderdog = myPow >= Math.floor(needPow * 0.55);
      createPillButton(card, 'BtnChallengeTower', canBeat ? `御剑挑战第${nextFloor}层` : (canUnderdog ? `越级挑战第${nextFloor}层` : '战力不足'), {
        x: 18,
        y: -78,
        w: 214,
        h: 50,
        fontSize: 18,
        fillHex: '#A62D26',
        borderHex: '#DFB66E',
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
              // 凭风骚操作越级通关：手动破层发放奖励！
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
        x: 218,
        y: -78,
        w: 164,
        h: 50,
        fontSize: 18,
        fillHex: '#2B6E6E',
        borderHex: '#C6A468',
        enabled: !s.zuo && s.towerMax > 0 && s.day.sweepExp <= 0,
        onClick: () => {
          this.notice = engine.sweepTowerDaily().message;
          this.render();
        },
      });
    }

    createLabelNode(this.bodyRoot, 'RewardsTitle', '镇妖塔首通神兵赏格（登塔破层自动入储物袋）', {
      x: -88,
      y: 70,
      w: 480,
      h: 28,
      fontSize: 18,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });

    TOWER_EQUIP_PREVIEW.forEach((entry, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = col === 0 ? -172 : 172;
      const cy = -8 - row * 124;
      const cleared = s.towerMax >= entry.floor;
      const item = ITEMS[entry.itemId];

      const box = new Node(`TowerReward_${entry.floor}`);
      box.layer = this.bodyRoot!.layer;
      box.addComponent(UITransform).setContentSize(328, 108);
      box.setPosition(cx, cy, 0);
      drawCardBox(box.addComponent(Graphics), 328, 108, {
        radius: 13,
        fillHex: cleared ? '#EFF7F4' : '#FFFDF7',
        borderHex: cleared ? '#2B6E6E' : '#D5C09A',
      });
      this.bodyRoot!.addChild(box);

      const icon = new Node('Icon');
      icon.layer = box.layer;
      icon.setPosition(-116, 0, 0);
      setCustomSprite(icon, resolveItemSpritePath(entry.itemId), 58, 58);
      box.addChild(icon);

      createLabelNode(box, 'Title', `第 ${entry.floor} 层 · ${item?.n ?? entry.itemId}`, {
        x: 36,
        y: 22,
        w: 226,
        h: 26,
        fontSize: 17,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      createLabelNode(box, 'Desc', `战力 +${item?.power ?? 0}  ·  ${cleared ? '已首通' : '待登塔'}`, {
        x: 36,
        y: -18,
        w: 226,
        h: 24,
        fontSize: 14,
        colorHex: cleared ? THEME_COLORS.JADE : THEME_COLORS.GOLD,
      });
    });
  }
}
