import { _decorator, Button, Color, Component, Graphics, Label, Node, UITransform } from 'cc';
import {
  SECT_BY_ID,
  SECT_DAILY_ERRAND_LIMIT,
  SECT_ERRANDS,
  SECT_MAX_HALL_LV,
  SECT_RANKS,
  SECT_SKILLS,
  SECT_TREASURES,
  SECTS,
  SectId,
} from '../data/SectData';
import { THEME_COLORS } from '../data/ThemeTokens';
import { SectSystem } from '../core/SectSystem';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';

const { ccclass } = _decorator;

type SectTabId = 'hall' | 'errand' | 'skill' | 'treasury' | 'arena';

interface SectCardItem {
  title: string;
  desc: string;
  btnText: string;
  enabled: boolean;
  accent?: string;
  onClick: () => string;
}

const SECT_TABS: ReadonlyArray<{ id: SectTabId; label: string }> = [
  { id: 'hall', label: '大殿' },
  { id: 'errand', label: '差事' },
  { id: 'skill', label: '传功' },
  { id: 'treasury', label: '宝库' },
  { id: 'arena', label: '演武' },
];

/**
 * 独立多页签宗门大殿弹窗（大殿 / 差事 / 传功 / 宝库 / 演武），
 * 淡墨宣纸工笔风，彻底告别拥挤纯文字菜单。
 */
@ccclass('SectHallModal')
export class SectHallModal extends Component {
  private static activeInstance: SectHallModal | null = null;

  private tab: SectTabId = 'hall';
  private choosingSect = false;
  private notice = '';
  private titleLabel: Label | null = null;
  private metaLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private contentRoot: Node | null = null;
  private tabBtns: Array<{ id: SectTabId; bg: Graphics; label: Label }> = [];
  private built = false;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    if (!this.activeInstance || !this.activeInstance.isValid) {
      const host = new Node('SectHallModalHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.activeInstance = host.addComponent(SectHallModal);
    }
    const inst = this.activeInstance;
    inst.node.active = true;
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.tab = 'hall';
    inst.choosingSect = false;
    inst.notice = '';
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.2);
  }

  public close(): void {
    GuqinAudio.playScroll();
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;

    const rootUi = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    rootUi.setContentSize(750, 1334);

    // 1. 全屏淡墨半透遮罩（拦截底层点击）
    const mask = new Node('SectMask');
    mask.layer = this.node.layer;
    mask.addComponent(UITransform).setContentSize(750, 1480);
    const mg = mask.addComponent(Graphics);
    mg.fillColor = new Color(24, 22, 18, 128);
    mg.roundRect(-375, -740, 750, 1480, 0);
    mg.fill();
    mask.addComponent(Button);
    this.node.addChild(mask);

    // 2. 主宣纸大殿面板（688×920）
    const panel = new Node('SectPanel');
    panel.layer = this.node.layer;
    panel.addComponent(UITransform).setContentSize(688, 920);
    panel.setPosition(0, -10, 0);
    this.node.addChild(panel);

    const pg = panel.addComponent(Graphics);
    // 阴影与宣纸主体
    pg.fillColor = new Color(28, 22, 16, 65);
    pg.roundRect(-340, -464, 688, 920, 18);
    pg.fill();
    pg.fillColor = new Color(252, 248, 238, 250);
    pg.roundRect(-344, -460, 688, 920, 18);
    pg.fill();
    pg.strokeColor = new Color(198, 164, 104, 225);
    pg.lineWidth = 2.2;
    pg.roundRect(-343, -459, 686, 918, 17);
    pg.stroke();
    // 顶部宗门匾额区底带
    pg.fillColor = new Color(244, 237, 220, 235);
    pg.roundRect(-326, 318, 652, 124, 14);
    pg.fill();
    pg.strokeColor = new Color(198, 164, 104, 150);
    pg.lineWidth = 1.2;
    pg.roundRect(-325, 319, 650, 122, 13);
    pg.stroke();

    // 标题 & 状态摘要
    const titleNode = new Node('SectTitle');
    titleNode.layer = panel.layer;
    titleNode.addComponent(UITransform).setContentSize(560, 42);
    titleNode.setPosition(0, 408, 0);
    this.titleLabel = titleNode.addComponent(Label);
    this.titleLabel.fontSize = 28;
    this.titleLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    panel.addChild(titleNode);

    const metaNode = new Node('SectMeta');
    metaNode.layer = panel.layer;
    metaNode.addComponent(UITransform).setContentSize(624, 64);
    metaNode.setPosition(0, 354, 0);
    this.metaLabel = metaNode.addComponent(Label);
    this.metaLabel.fontSize = 17;
    this.metaLabel.color = new Color().fromHEX(THEME_COLORS.INK_SECONDARY);
    panel.addChild(metaNode);

    // 3. 顶部 5 枚页签（大殿 / 差事 / 传功 / 宝库 / 演武）
    this.tabBtns = [];
    SECT_TABS.forEach((t, idx) => {
      const tx = -248 + idx * 124;
      const btnNode = new Node(`SectTab_${t.id}`);
      btnNode.layer = panel.layer;
      btnNode.addComponent(UITransform).setContentSize(114, 44);
      btnNode.setPosition(tx, 276, 0);
      const bg = btnNode.addComponent(Graphics);
      btnNode.addComponent(Button);
      btnNode.on(Button.EventType.CLICK, () => {
        GuqinAudio.playGuqin(idx);
        this.tab = t.id;
        this.choosingSect = false;
        this.render();
      }, this);
      InkMotion.bindPressScale(btnNode);

      const lblNode = new Node('Label');
      lblNode.layer = panel.layer;
      lblNode.addComponent(UITransform).setContentSize(110, 38);
      const lbl = lblNode.addComponent(Label);
      lbl.string = t.label;
      lbl.fontSize = 20;
      btnNode.addChild(lblNode);
      panel.addChild(btnNode);
      this.tabBtns.push({ id: t.id, bg, label: lbl });
    });

    // 4. 内容卡片容器
    this.contentRoot = new Node('SectContentRoot');
    this.contentRoot.layer = panel.layer;
    this.contentRoot.addComponent(UITransform).setContentSize(650, 560);
    this.contentRoot.setPosition(0, -16, 0);
    panel.addChild(this.contentRoot);

    // 5. 底部实时结果播报 + 退出大殿按钮
    const noticeNode = new Node('SectNotice');
    noticeNode.layer = panel.layer;
    noticeNode.addComponent(UITransform).setContentSize(624, 52);
    noticeNode.setPosition(0, -342, 0);
    this.noticeLabel = noticeNode.addComponent(Label);
    this.noticeLabel.fontSize = 17;
    this.noticeLabel.color = new Color().fromHEX(THEME_COLORS.JADE);
    panel.addChild(noticeNode);

    const closeBtn = new Node('BtnCloseSect');
    closeBtn.layer = panel.layer;
    closeBtn.addComponent(UITransform).setContentSize(200, 50);
    closeBtn.setPosition(0, -408, 0);
    const cg = closeBtn.addComponent(Graphics);
    cg.fillColor = new Color(248, 240, 224, 245);
    cg.roundRect(-100, -25, 200, 50, 25);
    cg.fill();
    cg.strokeColor = new Color(166, 45, 38, 210);
    cg.lineWidth = 1.8;
    cg.roundRect(-99, -24, 198, 48, 24);
    cg.stroke();
    closeBtn.addComponent(Button);
    closeBtn.on(Button.EventType.CLICK, () => this.close(), this);
    InkMotion.bindPressScale(closeBtn);
    const clNode = new Node('Label');
    clNode.layer = panel.layer;
    clNode.addComponent(UITransform).setContentSize(180, 40);
    const cl = clNode.addComponent(Label);
    cl.string = '退出宗门';
    cl.fontSize = 21;
    cl.color = new Color().fromHEX(THEME_COLORS.CINNABAR);
    closeBtn.addChild(clNode);
    panel.addChild(closeBtn);
  }

  private render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.contentRoot) return;
    const s = engine.state;
    SectSystem.ensureDay(s, Date.now());
    const sec = s.sect;
    const def = sec.id ? SECT_BY_ID[sec.id] : null;
    const rankDef = SECT_RANKS[sec.rank] ?? SECT_RANKS[0];
    const b = SectSystem.getBonuses(s);

    if (this.titleLabel) {
      this.titleLabel.string = def ? `【${def.name}】· Lv.${sec.hallLv}` : '九霄仙盟 · 择宗大殿';
    }
    if (this.metaLabel) {
      this.metaLabel.string = def
        ? `${rankDef.title}  ·  宗门贡献 ${sec.contrib}  ·  声望 ${s.arena.rep}\n加成：战力 +${Math.round((b.powerMult - 1) * 100)}% · 修炼 +${Math.round((b.expMult - 1) * 100)}% · 破境 +${Math.round(b.breakBonus * 1000) / 10}%`
        : '择一仙门拜入山门，享镇宗加成、每日俸禄、传功秘法与藏宝阁珍宝';
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || (def ? `「${def.motto}」` : '请选择心仪的仙门拜入');
    }

    // 刷新顶部 5 页签样式
    for (const tb of this.tabBtns) {
      const active = tb.id === this.tab;
      tb.bg.clear();
      tb.bg.fillColor = active ? new Color(43, 110, 110, 238) : new Color(246, 240, 226, 220);
      tb.bg.roundRect(-57, -22, 114, 44, 22);
      tb.bg.fill();
      tb.bg.strokeColor = active ? new Color(214, 174, 96, 230) : new Color(198, 176, 140, 160);
      tb.bg.lineWidth = 1.5;
      tb.bg.roundRect(-56, -21, 112, 42, 21);
      tb.bg.stroke();
      tb.label.color = new Color().fromHEX(active ? '#FAF6EC' : THEME_COLORS.INK_PRIMARY);
    }

    // 重建当前页签卡片列表
    for (const c of [...this.contentRoot.children]) c.destroy();
    const cards = this.buildCardsForCurrentTab();
    const rowH = cards.length >= 6 ? 74 : (cards.length <= 4 ? 114 : 86);
    const gap = cards.length >= 6 ? 8 : (cards.length <= 4 ? 14 : 10);
    const totalH = cards.length * rowH + Math.max(0, cards.length - 1) * gap;
    const startY = totalH / 2 - rowH / 2 - 4;

    cards.forEach((item, idx) => {
      const cy = startY - idx * (rowH + gap);
      this.spawnCardRow(item, cy, rowH);
    });
  }

  private buildCardsForCurrentTab(): SectCardItem[] {
    const engine = GameApp.instance?.engine;
    if (!engine) return [];
    const s = engine.state;
    const sec = s.sect;

    if (!sec.id || (this.tab === 'hall' && this.choosingSect)) {
      return SECTS.map(item => ({
        title: `${item.name}${sec.id === item.id ? '（当前）' : ''}`,
        desc: `${item.specialty} · 每日灵草${item.dailyHerb}/矿石${item.dailyOre}`,
        btnText: sec.id === item.id ? '已拜入' : (sec.id ? '改投此宗' : '拜入山门'),
        enabled: sec.id !== item.id,
        accent: '#2B6E6E',
        onClick: () => {
          const r = engine.joinSect(item.id as SectId);
          if (r.ok) this.choosingSect = false;
          return r.message;
        },
      }));
    }

    if (this.tab === 'hall') {
      const nextRank = SECT_RANKS[sec.rank + 1];
      const donateCost = SectSystem.getDonateCost(s);
      return [
        {
          title: '晨昏上香 · 祖师供奉',
          desc: sec.incenseDone ? '今日已奉三炷清香，香火长明' : '每日免费上香，获宗门贡献、灵石与宗门灵脉经验',
          btnText: sec.incenseDone ? '已上香' : '免费上香',
          enabled: !sec.incenseDone,
          accent: '#C68B3A',
          onClick: () => engine.worshipSectIncense().message,
        },
        {
          title: `每日俸禄 · ${SECT_RANKS[sec.rank]?.title ?? '弟子'}`,
          desc: sec.salaryDone ? '今日宗门俸禄已入袋' : '按宗门职位与大殿等级领取灵石、贡献、灵草与矿石',
          btnText: sec.salaryDone ? '已领取' : '领取俸禄',
          enabled: !sec.salaryDone,
          accent: '#2B6E6E',
          onClick: () => engine.claimSectSalary().message,
        },
        {
          title: nextRank ? `职位晋升 → ${nextRank.title}` : '太上宗主 · 位极仙门',
          desc: nextRank ? `需贡献 ${nextRank.needContrib}（晋升永久提升战力与修炼加成）` : '已达宗门最高位阶，享全宗 +25% 加成',
          btnText: nextRank ? '授印晋升' : '已圆满',
          enabled: !!nextRank && sec.contrib >= nextRank.needContrib && s.rank >= nextRank.needRealm,
          accent: '#A62D26',
          onClick: () => engine.promoteSectRank().message,
        },
        {
          title: `修缮大殿 · 当前 Lv.${sec.hallLv}/${SECT_MAX_HALL_LV}`,
          desc: sec.hallLv >= SECT_MAX_HALL_LV
            ? '宗门灵脉已臻十阶大圆满'
            : `捐献 ${donateCost} 灵石得贡献并提升大殿灵脉（${sec.hallExp}/${SectSystem.hallExpNeed(sec.hallLv)}）`,
          btnText: sec.hallLv >= SECT_MAX_HALL_LV ? '已满级' : '捐石建宗',
          enabled: sec.hallLv < SECT_MAX_HALL_LV && s.stone >= donateCost,
          accent: '#8C5E1F',
          onClick: () => engine.donateSectHall().message,
        },
        {
          title: '改投他宗 · 四大仙门',
          desc: '改投保留 70% 贡献与全部传功秘法，职位微降一阶',
          btnText: '查看仙门',
          enabled: true,
          accent: '#5B5349',
          onClick: () => {
            this.choosingSect = true;
            return '请选择欲改投的仙门。';
          },
        },
      ];
    }

    if (this.tab === 'errand') {
      const left = SECT_DAILY_ERRAND_LIMIT - sec.errandsDone;
      return SECT_ERRANDS.map(e => {
        const reqTitle = SECT_RANKS[e.minRank]?.title ?? '弟子';
        const unlocked = sec.rank >= e.minRank;
        return {
          title: `${e.name}（今日余 ${left}/${SECT_DAILY_ERRAND_LIMIT}）`,
          desc: `${e.desc} · 奖贡献+${e.contrib}、修为、灵石与灵材`,
          btnText: !unlocked ? `需${reqTitle}` : (left > 0 ? '接取完成' : '今日已满'),
          enabled: unlocked && left > 0,
          accent: '#2B6E6E',
          onClick: () => engine.doSectErrand(e.id).message,
        };
      });
    }

    if (this.tab === 'skill') {
      return SECT_SKILLS.map(sk => {
        const lv = sec.skills[sk.id] ?? 0;
        const cost = SectSystem.getSkillCost(s, sk.id);
        return {
          title: `${sk.name}  Lv.${lv}/${sk.maxLv}`,
          desc: `${sk.desc}${lv < sk.maxLv ? ` · 参悟需 ${cost} 贡献` : ' · 已大圆满'}`,
          btnText: lv >= sk.maxLv ? '已圆满' : `参悟(${cost})`,
          enabled: lv < sk.maxLv && sec.contrib >= cost,
          accent: '#2B6E6E',
          onClick: () => engine.learnSectSkill(sk.id).message,
        };
      });
    }

    if (this.tab === 'treasury') {
      return SECT_TREASURES.map(tr => {
        const unlocked = sec.rank >= tr.minRank;
        const reqTitle = SECT_RANKS[tr.minRank]?.title ?? '弟子';
        return {
          title: `${tr.name} · ${tr.costContrib} 贡献`,
          desc: tr.desc,
          btnText: !unlocked ? `需${reqTitle}` : '兑换',
          enabled: unlocked && sec.contrib >= tr.costContrib,
          accent: '#C68B3A',
          onClick: () => engine.redeemSectTreasure(tr.id).message,
        };
      });
    }

    // 演武页签
    return [
      {
        title: `宗门演武论剑（今日 ${s.acts.train || 0}/5 场）`,
        desc: `当前声望 ${s.arena.rep} · 胜 ${s.arena.win} 败 ${s.arena.lose}，切磋得贡献、灵石与声望`,
        btnText: (s.acts.train || 0) < 5 ? '上台论剑' : '今日已满',
        enabled: (s.acts.train || 0) < 5,
        accent: '#A62D26',
        onClick: () => engine.sparSectArena().message,
      },
      {
        title: `镇妖塔每日供奉（最高 ${s.towerMax} 层）`,
        desc: s.day.sweepExp > 0 ? '今日镇塔供奉已领取，明日卯时重置' : '按镇妖塔最高层一键扫荡修为、灵石与炼器灵材',
        btnText: s.day.sweepExp > 0 ? '已扫荡' : '一键扫荡',
        enabled: s.towerMax > 0 && s.day.sweepExp <= 0,
        accent: '#2B6E6E',
        onClick: () => engine.sweepTowerDaily().message,
      },
      {
        title: '松风茶肆 · 宗门品茗',
        desc: s.townTeaDrank ? '今日已在松风亭品茗悟道' : '饮一盏清茶，舒缓道心并增进些许悟性灵气',
        btnText: s.townTeaDrank ? '已品茗' : '品茗悟道',
        enabled: !s.townTeaDrank,
        accent: '#4F6B4F',
        onClick: () => engine.drinkTea().message,
      },
    ];
  }

  private spawnCardRow(item: SectCardItem, cy: number, h: number): void {
    if (!this.contentRoot) return;
    const row = new Node('SectCardRow');
    row.layer = this.contentRoot.layer;
    row.addComponent(UITransform).setContentSize(636, h);
    row.setPosition(0, cy, 0);
    this.contentRoot.addChild(row);

    const g = row.addComponent(Graphics);
    g.fillColor = new Color(255, 252, 245, 240);
    g.roundRect(-318, -h / 2, 636, h, 14);
    g.fill();
    g.strokeColor = new Color(204, 184, 148, 175);
    g.lineWidth = 1.4;
    g.roundRect(-317, -h / 2 + 1, 634, h - 2, 13);
    g.stroke();

    // 左侧标题 + 描述
    const tNode = new Node('Title');
    tNode.layer = row.layer;
    tNode.addComponent(UITransform).setContentSize(430, 30);
    tNode.setPosition(-88, h * 0.2, 0);
    const tl = tNode.addComponent(Label);
    tl.string = item.title;
    tl.fontSize = h >= 100 ? 21 : 19;
    tl.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    row.addChild(tNode);

    const dNode = new Node('Desc');
    dNode.layer = row.layer;
    dNode.addComponent(UITransform).setContentSize(438, 36);
    dNode.setPosition(-84, -h * 0.18, 0);
    const dl = dNode.addComponent(Label);
    dl.string = item.desc;
    dl.fontSize = 15;
    dl.color = new Color().fromHEX(THEME_COLORS.INK_MUTE);
    row.addChild(dNode);

    // 右侧动作印牌按钮
    const btn = new Node('ActionBtn');
    btn.layer = row.layer;
    btn.addComponent(UITransform).setContentSize(148, 44);
    btn.setPosition(226, 0, 0);
    const bg = btn.addComponent(Graphics);
    const fillHex = item.enabled ? (item.accent ?? '#2B6E6E') : '#E4DCCA';
    bg.fillColor = new Color().fromHEX(fillHex);
    bg.roundRect(-74, -22, 148, 44, 22);
    bg.fill();
    const bComp = btn.addComponent(Button);
    bComp.interactable = item.enabled;
    btn.on(Button.EventType.CLICK, () => {
      GuqinAudio.playWoodblock();
      this.notice = item.onClick();
      this.render();
    }, this);
    InkMotion.bindPressScale(btn);
    row.addChild(btn);

    const blNode = new Node('BtnLabel');
    blNode.layer = row.layer;
    blNode.addComponent(UITransform).setContentSize(140, 36);
    const bl = blNode.addComponent(Label);
    bl.string = item.btnText;
    bl.fontSize = 18;
    bl.color = new Color().fromHEX(item.enabled ? '#FAF6EC' : THEME_COLORS.INK_MUTE);
    btn.addChild(blNode);
  }
}
