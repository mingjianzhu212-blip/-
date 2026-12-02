import { _decorator, Component, Label, Node, UITransform } from 'cc';
import { type DailyTaskId } from '../core/DailySystem';
import { ART_132 } from './ArtRegistry';
import { GameApp } from './GameApp';
import {
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  PACK_COLORS,
  setCustomSprite,
  setSlicedSprite,
  setSubOverlayOpen,
} from './SubViewKit';

const { ccclass } = _decorator;

const TASK_ICONS: Record<DailyTaskId, string> = {
  sit: ART_132.skillsArts.sklJianqizhan,
  train: ART_132.navBuildings.navLilian,
  tower: ART_132.navBuildings.bldZhenyaota,
  craft: ART_132.weaponsGear.fabaoDanlu,
};

/**
 * 每日日课与《断天门》主线道途独立子页面（100% 新版 132 资产九宫格与图标，严禁 Graphics 画框）。
 */
@ccclass('DailySubView')
export class DailySubView extends Component {
  private static active: DailySubView | null = null;
  private tab: 'daily' | 'story' = 'daily';
  private notice = '';
  private noticeLbl: Label | null = null;
  private tabBtns: Array<{ id: 'daily' | 'story'; node: Node }> = [];
  private bodyNode: Node | null = null;
  private unsub: (() => void) | null = null;

  public static open(initialTab: 'daily' | 'story' = 'daily'): void {
    const app = GameApp.instance;
    const hostParent = app?.mainGameLayer ?? app?.node;
    if (!hostParent) return;
    if (DailySubView.active?.isValid) {
      DailySubView.active.tab = initialTab;
      DailySubView.active.notice = '';
      DailySubView.active.refresh();
      return;
    }
    const host = new Node('DailySubViewHost');
    host.layer = hostParent.layer;
    hostParent.addChild(host);
    const comp = host.addComponent(DailySubView);
    comp.tab = initialTab;
    DailySubView.active = comp;
    comp.build();
  }

  onDestroy(): void {
    setSubOverlayOpen('DailySubView', false);
    this.unsub?.();
    this.unsub = null;
    if (DailySubView.active === this) DailySubView.active = null;
  }

  private close(): void {
    setSubOverlayOpen('DailySubView', false);
    this.unsub?.();
    this.unsub = null;
    if (DailySubView.active === this) DailySubView.active = null;
    this.node.destroy();
  }

  private build(): void {
    if (typeof UITransform !== 'function') return;
    setSubOverlayOpen('DailySubView', true);
    const shell = buildSubPageShell(
      this.node,
      '每日日课 · 断天道途',
      '卯辰交替刷新日课，每一步修行皆有天道回响',
      () => this.close(),
    );
    this.noticeLbl = shell.noticeLabel;
    this.bodyNode = shell.bodyRoot;

    // 顶部双页签
    const tabs: Array<{ id: 'daily' | 'story'; label: string; x: number }> = [
      { id: 'daily', label: '每日日课', x: -120 },
      { id: 'story', label: '断天门·主线', x: 120 },
    ];
    this.tabBtns = tabs.map((t) => {
      const btn = createPillButton(shell.panel, `Tab_${t.id}`, t.label, {
        x: t.x,
        y: 424,
        w: 210,
        h: 44,
        variant: 'celadon',
        onClick: () => {
          this.tab = t.id;
          this.notice = '';
          this.refresh();
        },
      });
      return { id: t.id, node: btn.node };
    });

    const engine = GameApp.instance?.engine;
    if (engine) this.unsub = engine.bus.on('state:changed', () => this.refresh());
    this.refresh();
  }

  private refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyNode) return;
    if (this.noticeLbl) this.noticeLbl.string = this.notice || '卯辰交替自动刷新日课，每一步修行皆有天道回响。';

    for (const tb of this.tabBtns) {
      const active = tb.id === this.tab;
      setSlicedSprite(tb.node, active ? ART_132.ui.btnCinnabar : ART_132.ui.btnCeladon, 210, 44);
    }

    clearChildren(this.bodyNode);
    if (this.tab === 'daily') this.renderDailyTab();
    else this.renderStoryTab();
  }

  private renderDailyTab(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyNode) return;
    const ov = engine.getDailyView();

    createLabelNode(
      this.bodyNode,
      'DailySummary',
      `日课日期 ${ov.day} · 今日已完成 ${ov.completedCount}/${ov.tasks.length} 项`,
      { x: 0, y: 344, w: 620, h: 28, fontSize: 19, colorHex: PACK_COLORS.INK_SUB },
    );

    ov.tasks.forEach((t, idx) => {
      const y = 248 - idx * 142;
      const card = new Node(`DailyCard_${t.id}`);
      card.layer = this.bodyNode!.layer;
      card.setPosition(0, y, 0);
      setSlicedSprite(card, t.done ? ART_132.ui.frameGold : ART_132.ui.frameBlue, 636, 126);
      this.bodyNode!.addChild(card);

      const iconNode = new Node('Icon');
      iconNode.layer = card.layer;
      iconNode.setPosition(-254, 0, 0);
      setCustomSprite(iconNode, TASK_ICONS[t.id], 72, 72);
      card.addChild(iconNode);

      createLabelNode(card, 'Title', `${t.name}（${t.prog}/${t.goal}）`, {
        x: -58, y: 32, w: 310, h: 28, fontSize: 22, colorHex: PACK_COLORS.INK,
      });
      createLabelNode(card, 'Desc', t.desc, {
        x: -58, y: 4, w: 310, h: 24, fontSize: 17, colorHex: PACK_COLORS.INK_SUB,
      });
      createLabelNode(card, 'Reward', `赏赐：灵石 +${t.rewardStone} · 悟道 +${t.rewardWisdom}`, {
        x: -58, y: -22, w: 310, h: 24, fontSize: 17, colorHex: PACK_COLORS.CELADON,
      });

      // 进度条
      const barFrame = new Node('BarFrame');
      barFrame.layer = card.layer;
      barFrame.setPosition(-68, -44, 0);
      setSlicedSprite(barFrame, ART_132.ui.barFrame, 286, 14);
      card.addChild(barFrame);

      const ratio = Math.max(0.06, Math.min(1, t.prog / Math.max(1, t.goal)));
      const barFill = new Node('BarFill');
      barFill.layer = card.layer;
      barFill.setPosition(-(286 - 278 * ratio) / 2, 0, 0);
      setSlicedSprite(barFill, t.done ? ART_132.ui.btnCinnabar : ART_132.ui.btnCeladon, Math.round(278 * ratio), 8);
      barFrame.addChild(barFill);

      const btnLabel = t.claimed ? '已领取' : t.done ? '领取赏赐' : '未完成';
      createPillButton(card, 'ClaimBtn', btnLabel, {
        x: 214,
        y: 0,
        w: 148,
        h: 48,
        variant: t.done && !t.claimed ? 'cinnabar' : 'celadon',
        enabled: t.done && !t.claimed,
        onClick: () => {
          const res = engine.claimDailyTask(t.id);
          this.notice = res.message;
          this.refresh();
        },
      });
    });

    // 全勤道果礼匣
    const bonusCard = new Node('DailyBonusCard');
    bonusCard.layer = this.bodyNode.layer;
    bonusCard.setPosition(0, -326, 0);
    setSlicedSprite(bonusCard, ART_132.ui.frameGold, 636, 132);
    this.bodyNode.addChild(bonusCard);

    const chestIcon = new Node('ChestIcon');
    chestIcon.layer = bonusCard.layer;
    chestIcon.setPosition(-254, 0, 0);
    setCustomSprite(chestIcon, ART_132.beastsEvents.evtBaoxiang, 78, 78);
    bonusCard.addChild(chestIcon);

    createLabelNode(bonusCard, 'BTitle', '九霄全勤道果礼匣', {
      x: -54, y: 28, w: 320, h: 30, fontSize: 23, colorHex: PACK_COLORS.CINNABAR,
    });
    createLabelNode(bonusCard, 'BDesc', `完成今日全部 ${ov.tasks.length} 项日课可启封`, {
      x: -54, y: 0, w: 320, h: 24, fontSize: 17, colorHex: PACK_COLORS.INK_SUB,
    });
    createLabelNode(bonusCard, 'BReward', `灵石 +${ov.bonusStone} · 悟道 +${ov.bonusWisdom} · 聚灵丹 ×1`, {
      x: -54, y: -28, w: 320, h: 24, fontSize: 17, colorHex: PACK_COLORS.GOLD,
    });

    createPillButton(
      bonusCard,
      'ClaimBonusBtn',
      ov.bonusClaimed ? '已启封' : ov.allDone ? '开启礼匣' : `${ov.completedCount}/${ov.tasks.length}`,
      {
        x: 214,
        y: 0,
        w: 148,
        h: 50,
        variant: ov.allDone && !ov.bonusClaimed ? 'cinnabar' : 'celadon',
        enabled: ov.allDone && !ov.bonusClaimed,
        onClick: () => {
          const res = engine.claimDailyAllBonus();
          this.notice = res.message;
          this.refresh();
        },
      },
    );
  }

  private renderStoryTab(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyNode) return;
    const detail = engine.getStoryDetail();
    const cur = detail.current;

    createLabelNode(
      this.bodyNode,
      'StoryHeader',
      `主线《断天门》 · 已记 ${detail.doneCount}/${detail.entries.length} 段`,
      { x: 0, y: 344, w: 620, h: 28, fontSize: 19, colorHex: PACK_COLORS.INK_SUB },
    );

    // 当前章回主卡
    const mainCard = new Node('StoryCurrentCard');
    mainCard.layer = this.bodyNode.layer;
    mainCard.setPosition(0, 178, 0);
    setSlicedSprite(mainCard, ART_132.ui.frameGold, 636, 276);
    this.bodyNode.addChild(mainCard);

    if (cur) {
      createLabelNode(mainCard, 'Chap', `${cur.chapter} · 【${cur.node.name}】`, {
        x: 0, y: 102, w: 580, h: 30, fontSize: 22, colorHex: PACK_COLORS.CINNABAR,
      });
      const bodyLbl = createLabelNode(mainCard, 'Body', cur.node.text, {
        x: 0, y: 16, w: 570, h: 120, fontSize: 19, colorHex: PACK_COLORS.INK,
      });
      bodyLbl.overflow = Label.Overflow.CLAMP;
      createLabelNode(
        mainCard,
        'Hint',
        cur.canClaim ? '机缘已至，可记入仙册并领受赐福' : `${cur.node.hint || '继续修行'}（${cur.progressText}）`,
        {
          x: 0,
          y: -66,
          w: 570,
          h: 26,
          fontSize: 18,
          colorHex: cur.canClaim ? PACK_COLORS.CELADON : PACK_COLORS.INK_SUB,
        },
      );
      createPillButton(
        mainCard,
        'ClaimStoryBtn',
        cur.canClaim ? '记下章回 · 领赏' : '条件未足',
        {
          x: 0,
          y: -106,
          w: 230,
          h: 46,
          variant: cur.canClaim ? 'cinnabar' : 'celadon',
          enabled: cur.canClaim,
          onClick: () => {
            const res = engine.claimStory();
            this.notice = res.message;
            this.refresh();
          },
        },
      );
    } else {
      createLabelNode(mainCard, 'DoneAll', '五卷轮回录已尽，后续山河留待你亲自落笔。', {
        x: 0, y: 0, w: 560, h: 60, fontSize: 22, colorHex: PACK_COLORS.GOLD,
      });
    }

    // 近期已记章回列表（最多展示最近 4 条）
    createLabelNode(this.bodyNode, 'HistTitle', '· 已记道途章回 ·', {
      x: 0, y: 14, w: 580, h: 26, fontSize: 19, colorHex: PACK_COLORS.INK_SUB,
    });
    const recent = detail.history.slice(-4).reverse();
    if (!recent.length) {
      createLabelNode(this.bodyNode, 'EmptyHist', '暂未记下任何章回，先于洞府吐纳或闯塔试炼吧。', {
        x: 0, y: -56, w: 560, h: 30, fontSize: 18, colorHex: PACK_COLORS.INK_SUB,
      });
      return;
    }
    recent.forEach((item, idx) => {
      const y = -48 - idx * 82;
      const row = new Node(`HistRow_${idx}`);
      row.layer = this.bodyNode!.layer;
      row.setPosition(0, y, 0);
      setSlicedSprite(row, ART_132.ui.bannerScroll, 620, 70);
      this.bodyNode!.addChild(row);
      createLabelNode(row, 'HName', `【${item.node.name}】${item.chapter}`, {
        x: 0, y: 14, w: 560, h: 24, fontSize: 18, colorHex: PACK_COLORS.INK,
      });
      createLabelNode(row, 'HText', item.node.text, {
        x: 0, y: -14, w: 560, h: 24, fontSize: 16, colorHex: PACK_COLORS.INK_SUB,
      });
    });
  }
}
