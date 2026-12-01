import { _decorator, Component, Graphics, Label, Node, UITransform } from 'cc';
import { TOWN_BOUNTIES } from '../data/GameConfigs';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import {
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  drawCardBox,
  setCustomSprite,
} from './SubViewKit';

const { ccclass } = _decorator;

/** 除妖悬赏榜与松风茶肆可视化子页面。 */
@ccclass('BountySubView')
export class BountySubView extends Component {
  private static active: BountySubView | null = null;

  private notice = '';
  private built = false;
  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('BountySubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(BountySubView);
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
    const shell = buildSubPageShell(this.node, '清虚悬赏榜 · 除妖济世', '', () => this.close());
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  private render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyRoot) return;
    const s = engine.state;
    const pending = s.townBountyDone.filter(x => !x).length;

    if (this.titleLabel) this.titleLabel.string = `清虚悬赏榜 · 待领 ${pending}/${TOWN_BOUNTIES.length}`;
    if (this.subLabel) {
      this.subLabel.string = `灵石 ${Math.floor(s.stone)}  ·  今日松风茶肆：${s.townTeaDrank ? '已品茗' : '可免费品茗'}`;
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || '完成清虚仙镇每日除妖悬赏，立得丰厚灵石与青灵草奖赏';
    }

    clearChildren(this.bodyRoot);

    TOWN_BOUNTIES.forEach((b, idx) => {
      const done = !!s.townBountyDone[idx];
      const cy = 286 - idx * 144;
      const card = new Node(`BountyCard_${idx}`);
      card.layer = this.bodyRoot!.layer;
      card.addComponent(UITransform).setContentSize(674, 124);
      card.setPosition(0, cy, 0);
      drawCardBox(card.addComponent(Graphics), 674, 124, {
        radius: 15,
        fillHex: done ? '#EFF7F4' : '#FFFDF7',
        borderHex: done ? '#2B6E6E' : '#C6A468',
      });
      this.bodyRoot!.addChild(card);

      const icon = new Node('Icon');
      icon.layer = card.layer;
      icon.setPosition(-282, 0, 0);
      setCustomSprite(icon, ART_MANIFEST.ui.bldArena, 64, 64);
      card.addChild(icon);

      createLabelNode(card, 'Title', b.title, {
        x: -44,
        y: 26,
        w: 380,
        h: 30,
        fontSize: 21,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      createLabelNode(card, 'Reward', `赏格：灵石 +${b.stone}  ·  青灵草 +${b.herb}`, {
        x: -44,
        y: -18,
        w: 380,
        h: 26,
        fontSize: 15,
        colorHex: THEME_COLORS.GOLD,
      });

      createPillButton(card, 'BtnClaimBounty', done ? '已领赏' : '揭榜领赏', {
        x: 242,
        y: 0,
        w: 148,
        h: 48,
        fontSize: 18,
        fillHex: '#A62D26',
        borderHex: '#DFB66E',
        enabled: !s.zuo && !done,
        onClick: () => {
          const r = engine.claimBounty(idx);
          if (r.gold) GuqinAudio.playBell(false);
          this.notice = r.message;
          this.render();
        },
      });
    });

    const teaCard = new Node('TeaBonusCard');
    teaCard.layer = this.bodyRoot.layer;
    teaCard.addComponent(UITransform).setContentSize(674, 134);
    teaCard.setPosition(0, -184, 0);
    drawCardBox(teaCard.addComponent(Graphics), 674, 134, {
      radius: 15,
      fillHex: '#F9F3E4',
      borderHex: '#C6A468',
    });
    this.bodyRoot.addChild(teaCard);

    const teaIcon = new Node('TeaIcon');
    teaIcon.layer = teaCard.layer;
    teaIcon.setPosition(-282, 0, 0);
    setCustomSprite(teaIcon, ART_MANIFEST.ui.bldVault, 66, 66);
    teaCard.addChild(teaIcon);

    createLabelNode(teaCard, 'TeaTitle', '松风茶肆 · 每日清茶悟道', {
      x: -44,
      y: 26,
      w: 380,
      h: 30,
      fontSize: 20,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });
    createLabelNode(teaCard, 'TeaDesc', s.townTeaDrank ? '今日已饮松风清茶，道心澄明' : '免费饮一盏山泉灵茶，增进修为与道心悟性', {
      x: -44,
      y: -18,
      w: 390,
      h: 26,
      fontSize: 15,
      colorHex: THEME_COLORS.JADE,
    });
    createPillButton(teaCard, 'BtnDrinkTea', s.townTeaDrank ? '已品茗' : '品茗悟道', {
      x: 242,
      y: 0,
      w: 148,
      h: 48,
      fontSize: 18,
      fillHex: '#2B6E6E',
      enabled: !s.zuo && !s.townTeaDrank,
      onClick: () => {
        this.notice = engine.drinkTea().message;
        this.render();
      },
    });
  }
}
