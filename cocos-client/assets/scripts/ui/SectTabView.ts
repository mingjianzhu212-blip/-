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
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { SectSystem } from '../core/SectSystem';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import {
  clearChildren,
  createLabelNode,
  createPillButton,
  drawCardBox,
  setCustomSprite,
} from './SubViewKit';

const { ccclass } = _decorator;

type SectSubTab = 'hall' | 'errand' | 'skill' | 'treasury' | 'arena' | 'vein';

interface SectCard {
  title: string;
  desc: string;
  icon: string;
  btnText: string;
  enabled: boolean;
  accent?: string;
  onClick: () => string;
}

const SUB_TABS: ReadonlyArray<{ id: SectSubTab; label: string }> = [
  { id: 'hall', label: '大殿' },
  { id: 'errand', label: '差事' },
  { id: 'skill', label: '传功' },
  { id: 'treasury', label: '宝库' },
  { id: 'arena', label: '演武' },
  { id: 'vein', label: '灵脉' },
];

const SECT_ICON_MAP: Record<SectId, string> = {
  taixu: ART_MANIFEST.ui.qishi,
  qingyun: ART_MANIFEST.ui.danfang,
  tiangong: ART_MANIFEST.ui.icOre,
  xuanming: ART_MANIFEST.ui.bldZong,
};

/**
 * 宗门独立主页面（取代原底部第 4 页签「仙途」）：
 * 大殿 / 差事 / 传功 / 宝库 / 演武 / 灵脉 六大子模块全图形化卡片呈现。
 */
@ccclass('SectTabView')
export class SectTabView extends Component {
  private subTab: SectSubTab = 'hall';
  private choosingSect = false;
  private notice = '';
  private unsub: (() => void) | null = null;
  private built = false;

  private rootLayer: Node | null = null;
  private emblemNode: Node | null = null;
  private titleLabel: Label | null = null;
  private metaLabel: Label | null = null;
  private bonusLabel: Label | null = null;
  private hallBarGfx: Graphics | null = null;
  private noticeLabel: Label | null = null;
  private contentRoot: Node | null = null;
  private tabBtns: Array<{ id: SectSubTab; bg: Graphics; label: Label }> = [];

  onEnable(): void {
    this.hideLegacyStoryNodes();
    this.buildOnce();
    this.scheduleOnce?.(() => {
      this.hideLegacyStoryNodes();
      this.render();
    }, 0);
    const engine = GameApp.instance?.engine;
    if (engine) {
      this.unsub?.();
      this.unsub = engine.bus.on('state:changed', () => this.render());
    }
    this.render();
  }

  onDisable(): void {
    this.unsub?.();
    this.unsub = null;
  }

  /** 彻底隐藏原「仙途」面板的所有旧文字/按钮节点，仅保留背景 BG 与全新的宗门主页面。 */
  private hideLegacyStoryNodes(): void {
    for (const child of this.node.children) {
      if (child.name === 'BG' || child.name === 'SectTabRoot') continue;
      child.active = false;
    }
  }

  private buildOnce(): void {
    if (this.built || typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    this.built = true;

    const root = new Node('SectTabRoot');
    root.layer = this.node.layer;
    root.addComponent(UITransform).setContentSize(750, 1200);
    this.node.addChild(root);
    this.rootLayer = root;

    // 1. 顶部宗门山门匾额卡片（带宗门徽标、灵脉进度条、贡献/声望与属性加成）
    const header = new Node('SectHeaderCard');
    header.layer = root.layer;
    header.addComponent(UITransform).setContentSize(692, 168);
    header.setPosition(0, 356, 0);
    drawCardBox(header.addComponent(Graphics), 692, 168, {
      radius: 18,
      fillHex: '#FCF8EE',
      fillAlpha: 244,
      borderHex: '#C6A468',
      borderAlpha: 220,
      lineWidth: 1.8,
    });
    root.addChild(header);

    // 左侧宗门徽标圆框
    const badgeBg = new Node('SectEmblemBg');
    badgeBg.layer = header.layer;
    badgeBg.addComponent(UITransform).setContentSize(96, 96);
    badgeBg.setPosition(-278, 8, 0);
    const bgG = badgeBg.addComponent(Graphics);
    bgG.fillColor = new Color(243, 235, 216, 240);
    bgG.circle(0, 0, 44);
    bgG.fill();
    bgG.strokeColor = new Color(198, 164, 104, 220);
    bgG.lineWidth = 2;
    bgG.circle(0, 0, 44);
    bgG.stroke();
    header.addChild(badgeBg);

    this.emblemNode = new Node('SectEmblemIcon');
    this.emblemNode.layer = header.layer;
    this.emblemNode.setPosition(-278, 8, 0);
    setCustomSprite(this.emblemNode, ART_MANIFEST.ui.bldZong, 68, 68);
    header.addChild(this.emblemNode);

    this.titleLabel = createLabelNode(header, 'SectTitle', '九霄仙盟 · 择宗大殿', {
      x: 42,
      y: 48,
      w: 520,
      h: 36,
      fontSize: 25,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });
    this.metaLabel = createLabelNode(header, 'SectMeta', '', {
      x: 42,
      y: 12,
      w: 520,
      h: 28,
      fontSize: 16,
      colorHex: THEME_COLORS.INK_SECONDARY,
    });
    this.bonusLabel = createLabelNode(header, 'SectBonus', '', {
      x: 42,
      y: -22,
      w: 520,
      h: 26,
      fontSize: 15,
      colorHex: THEME_COLORS.JADE,
    });

    const barNode = new Node('HallExpBar');
    barNode.layer = header.layer;
    barNode.addComponent(UITransform).setContentSize(510, 14);
    barNode.setPosition(42, -56, 0);
    this.hallBarGfx = barNode.addComponent(Graphics);
    header.addChild(barNode);

    // 2. 六枚宗门子页签（大殿 / 差事 / 传功 / 宝库 / 演武 / 灵脉）
    this.tabBtns = [];
    SUB_TABS.forEach((t, idx) => {
      const tx = -280 + idx * 112;
      const btn = new Node(`SectSubTab_${t.id}`);
      btn.layer = root.layer;
      btn.addComponent(UITransform).setContentSize(104, 44);
      btn.setPosition(tx, 240, 0);
      const bg = btn.addComponent(Graphics);
      btn.addComponent(Button);
      btn.on(Button.EventType.CLICK, () => {
        GuqinAudio.playGuqin(idx % 5);
        this.subTab = t.id;
        this.choosingSect = false;
        this.render();
      }, this);
      InkMotion.bindPressScale(btn);
      const label = createLabelNode(btn, 'Label', t.label, {
        w: 98,
        h: 36,
        fontSize: 19,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      root.addChild(btn);
      this.tabBtns.push({ id: t.id, bg, label });
    });

    // 3. 主卡片列表区
    this.contentRoot = new Node('SectContentRoot');
    this.contentRoot.layer = root.layer;
    this.contentRoot.addComponent(UITransform).setContentSize(692, 620);
    this.contentRoot.setPosition(0, -102, 0);
    root.addChild(this.contentRoot);

    // 4. 底部实时宗门播报条
    const noticeBox = new Node('SectNoticeBox');
    noticeBox.layer = root.layer;
    noticeBox.addComponent(UITransform).setContentSize(692, 48);
    noticeBox.setPosition(0, -456, 0);
    drawCardBox(noticeBox.addComponent(Graphics), 692, 48, {
      radius: 12,
      fillHex: '#FAF5E8',
      fillAlpha: 235,
      borderHex: '#D5C09A',
      borderAlpha: 175,
    });
    root.addChild(noticeBox);
    this.noticeLabel = createLabelNode(noticeBox, 'NoticeText', '', {
      w: 660,
      h: 36,
      fontSize: 16,
      colorHex: THEME_COLORS.JADE,
    });
  }

  public render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.contentRoot || !this.rootLayer) return;
    const s = engine.state;
    SectSystem.ensureDay(s, Date.now());
    const sec = s.sect;
    const def = sec.id ? SECT_BY_ID[sec.id] : null;
    const rankDef = SECT_RANKS[sec.rank] ?? SECT_RANKS[0];
    const b = SectSystem.getBonuses(s);

    if (this.emblemNode) {
      setCustomSprite(this.emblemNode, def ? SECT_ICON_MAP[def.id] : ART_MANIFEST.ui.bldZong, 66, 66);
    }
    if (this.titleLabel) {
      this.titleLabel.string = def ? `${def.name} · 大殿 Lv.${sec.hallLv}` : '九霄仙盟 · 择宗入门';
    }
    if (this.metaLabel) {
      this.metaLabel.string = def
        ? `${rankDef.title}  ·  宗门贡献 ${sec.contrib}  ·  演武声望 ${s.arena.rep}`
        : '拜入四大仙门之一，解锁传功秘法、每日俸禄、宗门宝库与灵脉加成';
    }
    if (this.bonusLabel) {
      this.bonusLabel.string = def
        ? `全战力 +${Math.round((b.powerMult - 1) * 100)}%  ·  修炼 +${Math.round((b.expMult - 1) * 100)}%  ·  破境 +${Math.round(b.breakBonus * 1000) / 10}%`
        : '「一入仙门深似海，同门共证长生道」';
    }
    if (this.hallBarGfx) {
      const g = this.hallBarGfx;
      g.clear();
      const ratio = !def
        ? 0
        : sec.hallLv >= SECT_MAX_HALL_LV
          ? 1
          : Math.min(1, sec.hallExp / Math.max(1, SectSystem.hallExpNeed(sec.hallLv)));
      g.fillColor = new Color(224, 214, 194, 220);
      g.roundRect(-255, -5, 510, 10, 5);
      g.fill();
      if (ratio > 0.01) {
        g.fillColor = new Color(43, 110, 110, 235);
        g.roundRect(-255, -5, Math.max(12, 510 * ratio), 10, 5);
        g.fill();
      }
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || (def ? `「${def.motto}」` : '请先择一仙门拜入山门');
    }

    // 刷新 6 枚子页签
    for (const tb of this.tabBtns) {
      const active = tb.id === this.subTab;
      tb.bg.clear();
      tb.bg.fillColor = active ? new Color(43, 110, 110, 240) : new Color(250, 245, 233, 232);
      tb.bg.roundRect(-52, -22, 104, 44, 22);
      tb.bg.fill();
      tb.bg.strokeColor = active ? new Color(218, 178, 98, 235) : new Color(204, 184, 148, 175);
      tb.bg.lineWidth = 1.5;
      tb.bg.roundRect(-51, -21, 102, 42, 21);
      tb.bg.stroke();
      tb.label.color = new Color().fromHEX(active ? '#FAF6EC' : THEME_COLORS.INK_PRIMARY);
    }

    // 渲染当前页签卡片列表
    clearChildren(this.contentRoot);
    const cards = this.buildCards();
    const rowH = cards.length >= 6 ? 88 : (cards.length <= 4 ? 124 : 104);
    const gap = cards.length >= 6 ? 10 : 12;
    const totalH = cards.length * rowH + Math.max(0, cards.length - 1) * gap;
    const startY = Math.min(286 - rowH / 2, totalH / 2 - rowH / 2);

    cards.forEach((item, idx) => {
      this.spawnCard(item, startY - idx * (rowH + gap), rowH);
    });
  }

  private buildCards(): SectCard[] {
    const engine = GameApp.instance?.engine;
    if (!engine) return [];
    const s = engine.state;
    const sec = s.sect;

    if (!sec.id || (this.subTab === 'hall' && this.choosingSect)) {
      return SECTS.map(item => ({
        title: `${item.name}${sec.id === item.id ? '（当前）' : ''}`,
        desc: `${item.specialty} · 每日灵草${item.dailyHerb}/矿石${item.dailyOre}`,
        icon: SECT_ICON_MAP[item.id],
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

    if (this.subTab === 'hall') {
      const nextRank = SECT_RANKS[sec.rank + 1];
      const donateCost = SectSystem.getDonateCost(s);
      return [
        {
          title: '晨昏上香 · 祖师供奉',
          desc: sec.incenseDone ? '今日已奉三炷清香，明日卯时再敬' : '每日免费上香，得宗门贡献、灵石与大殿灵脉经验',
          icon: ART_MANIFEST.ui.bldZong,
          btnText: sec.incenseDone ? '已上香' : '免费上香',
          enabled: !sec.incenseDone,
          accent: '#C68B3A',
          onClick: () => engine.worshipSectIncense().message,
        },
        {
          title: `每日俸禄 · ${SECT_RANKS[sec.rank]?.title ?? '弟子'}`,
          desc: sec.salaryDone ? '今日宗门俸禄已尽数入袋' : '按宗门职位与大殿等级领取灵石、贡献、灵草与矿石',
          icon: ART_MANIFEST.ui.icStone,
          btnText: sec.salaryDone ? '已领取' : '领取俸禄',
          enabled: !sec.salaryDone,
          accent: '#2B6E6E',
          onClick: () => engine.claimSectSalary().message,
        },
        {
          title: nextRank ? `职位晋升 → ${nextRank.title}` : '太上宗主 · 位极仙门',
          desc: nextRank ? `需贡献 ${nextRank.needContrib}（晋升永久增加全战力与修炼加成）` : '已居太上宗主之位，执掌一宗气运',
          icon: ART_MANIFEST.ui.bldRank,
          btnText: nextRank ? '授印晋升' : '已圆满',
          enabled: !!nextRank && sec.contrib >= nextRank.needContrib && s.rank >= nextRank.needRealm,
          accent: '#A62D26',
          onClick: () => engine.promoteSectRank().message,
        },
        {
          title: `修缮大殿 · Lv.${sec.hallLv}/${SECT_MAX_HALL_LV}`,
          desc: sec.hallLv >= SECT_MAX_HALL_LV
            ? '宗门灵脉已臻十阶大圆满'
            : `捐献 ${donateCost} 灵石得贡献并晋升大殿（${sec.hallExp}/${SectSystem.hallExpNeed(sec.hallLv)}）`,
          icon: ART_MANIFEST.ui.tabDongfu,
          btnText: sec.hallLv >= SECT_MAX_HALL_LV ? '已满级' : '捐石建宗',
          enabled: sec.hallLv < SECT_MAX_HALL_LV && s.stone >= donateCost,
          accent: '#8C5E1F',
          onClick: () => engine.donateSectHall().message,
        },
        {
          title: '改投他宗 · 四大仙门',
          desc: '改投保留 70% 贡献与全部传功秘法，职位微降一阶',
          icon: ART_MANIFEST.ui.bldSecret,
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

    if (this.subTab === 'errand') {
      const left = SECT_DAILY_ERRAND_LIMIT - sec.errandsDone;
      const icons = [ART_MANIFEST.ui.bldArena, ART_MANIFEST.ui.icHerb, ART_MANIFEST.ui.tabLilian];
      return SECT_ERRANDS.map((e, idx) => {
        const reqTitle = SECT_RANKS[e.minRank]?.title ?? '弟子';
        const unlocked = sec.rank >= e.minRank;
        return {
          title: `${e.name}（今日余 ${left}/${SECT_DAILY_ERRAND_LIMIT}）`,
          desc: `${e.desc} · 奖贡献+${e.contrib}、修为、灵石与炼材`,
          icon: icons[idx % icons.length],
          btnText: !unlocked ? `需${reqTitle}` : (left > 0 ? '接取完成' : '今日已满'),
          enabled: unlocked && left > 0,
          accent: '#2B6E6E',
          onClick: () => engine.doSectErrand(e.id).message,
        };
      });
    }

    if (this.subTab === 'skill') {
      const icons = [ART_MANIFEST.ui.qishi, ART_MANIFEST.ui.sit, ART_MANIFEST.ui.danfang, ART_MANIFEST.ui.bldXiu];
      return SECT_SKILLS.map((sk, idx) => {
        const lv = sec.skills[sk.id] ?? 0;
        const cost = SectSystem.getSkillCost(s, sk.id);
        const stars = '★'.repeat(lv) + '☆'.repeat(Math.max(0, sk.maxLv - lv));
        return {
          title: `${sk.name}  ${stars}`,
          desc: `${sk.desc}${lv < sk.maxLv ? ` · 参悟需 ${cost} 贡献` : ' · 已大圆满'}`,
          icon: icons[idx % icons.length],
          btnText: lv >= sk.maxLv ? '已圆满' : `参悟(${cost})`,
          enabled: lv < sk.maxLv && sec.contrib >= cost,
          accent: '#2B6E6E',
          onClick: () => engine.learnSectSkill(sk.id).message,
        };
      });
    }

    if (this.subTab === 'treasury') {
      const iconMap: Record<string, string> = {
        heart_mirror: ART_MANIFEST.ui.bldXiu,
        guard_array: ART_MANIFEST.ui.bldSecret,
        tianji: ART_MANIFEST.ui.bldRank,
        dan2: ART_MANIFEST.ui.danfang,
        insight_dew: ART_MANIFEST.ui.icHerb,
        sect_egg: ART_MANIFEST.ui.lingshou,
      };
      return SECT_TREASURES.map(tr => {
        const unlocked = sec.rank >= tr.minRank;
        const reqTitle = SECT_RANKS[tr.minRank]?.title ?? '弟子';
        return {
          title: `${tr.name} · ${tr.costContrib} 贡献`,
          desc: tr.desc,
          icon: iconMap[tr.id] ?? ART_MANIFEST.ui.bag,
          btnText: !unlocked ? `需${reqTitle}` : '兑换',
          enabled: unlocked && sec.contrib >= tr.costContrib,
          accent: '#C68B3A',
          onClick: () => engine.redeemSectTreasure(tr.id).message,
        };
      });
    }

    if (this.subTab === 'arena') {
      return [
        {
          title: `宗门演武论剑（今日 ${s.acts.train || 0}/5 场）`,
          desc: `声望 ${s.arena.rep} · 胜 ${s.arena.win} 败 ${s.arena.lose}，同门切磋得贡献、灵石与声望`,
          icon: ART_MANIFEST.ui.bldArena,
          btnText: (s.acts.train || 0) < 5 ? '上台论剑' : '今日已满',
          enabled: (s.acts.train || 0) < 5,
          accent: '#A62D26',
          onClick: () => engine.sparSectArena().message,
        },
        {
          title: `镇妖塔每日供奉（最高 ${s.towerMax} 层）`,
          desc: s.day.sweepExp > 0 ? '今日镇塔供奉已领取，明日卯时重置' : '按镇妖塔最高层一键扫荡修为、灵石与炼器灵材',
          icon: ART_MANIFEST.ui.bldPagoda,
          btnText: s.day.sweepExp > 0 ? '已扫荡' : '一键扫荡',
          enabled: s.towerMax > 0 && s.day.sweepExp <= 0,
          accent: '#2B6E6E',
          onClick: () => engine.sweepTowerDaily().message,
        },
        {
          title: '松风茶肆 · 宗门品茗',
          desc: s.townTeaDrank ? '今日已在松风亭品茗悟道' : '饮一盏清茶，舒缓道心并增进悟性灵气',
          icon: ART_MANIFEST.ui.bldVault,
          btnText: s.townTeaDrank ? '已品茗' : '品茗悟道',
          enabled: !s.townTeaDrank,
          accent: '#4F6B4F',
          onClick: () => engine.drinkTea().message,
        },
      ];
    }

    // 灵脉页签：五大洞天福地 + 照胆问心
    return [
      {
        title: `青华洞天 Lv.${s.dt.qing}/3`,
        desc: '滋养灵脉丹田，永久提升离线闭关上限与灵气吸纳',
        icon: ART_MANIFEST.ui.lingtian,
        btnText: s.dt.qing >= 3 ? '已圆满' : '凝脉升级',
        enabled: s.dt.qing < 3,
        accent: '#2B6E6E',
        onClick: () => engine.upgradeDongtian('qing').message,
      },
      {
        title: `朱明洞天 Lv.${s.dt.zhu}/3`,
        desc: '南明离火温炉，永久提升丹房成丹率与材料返还',
        icon: ART_MANIFEST.ui.danfang,
        btnText: s.dt.zhu >= 3 ? '已圆满' : '凝脉升级',
        enabled: s.dt.zhu < 3,
        accent: '#A62D26',
        onClick: () => engine.upgradeDongtian('zhu').message,
      },
      {
        title: `素灵洞天 Lv.${s.dt.su}/3`,
        desc: '庚金之气淬锋，永久降低器室强化矿耗并提升成功率',
        icon: ART_MANIFEST.ui.qishi,
        btnText: s.dt.su >= 3 ? '已圆满' : '凝脉升级',
        enabled: s.dt.su < 3,
        accent: '#8C5E1F',
        onClick: () => engine.upgradeDongtian('su').message,
      },
      {
        title: `玄冥洞天 Lv.${s.dt.xuan}/3`,
        desc: '水脉静心聚气，永久增幅宗门周天吐纳速率',
        icon: ART_MANIFEST.ui.sit,
        btnText: s.dt.xuan >= 3 ? '已圆满' : '凝脉升级',
        enabled: s.dt.xuan < 3,
        accent: '#2E5C8A',
        onClick: () => engine.upgradeDongtian('xuan').message,
      },
      {
        title: `黄庭洞天 Lv.${s.dt.huang}/3`,
        desc: '厚土载物，统筹四方灵脉并增幅宗门整体底蕴',
        icon: ART_MANIFEST.ui.tabDongfu,
        btnText: s.dt.huang >= 3 ? '已圆满' : '凝脉升级',
        enabled: s.dt.huang < 3,
        accent: '#C68B3A',
        onClick: () => engine.upgradeDongtian('huang').message,
      },
      {
        title: `照胆问心台${s.mirror.done ? '（已斩心魔）' : ''}`,
        desc: s.legacy.gens > 0 ? '凝视前世残影斩除心魔，获永久道心战力加成' : '飞升转世开启前世记忆后可挑战心魔',
        icon: ART_MANIFEST.ui.bldSecret,
        btnText: s.mirror.done ? '已破魔' : '照胆问心',
        enabled: s.legacy.gens > 0 && !s.mirror.done,
        accent: '#6A4C93',
        onClick: () => engine.challengeInnerDemon().message,
      },
    ];
  }

  private spawnCard(item: SectCard, cy: number, h: number): void {
    if (!this.contentRoot) return;
    const row = new Node('SectCardRow');
    row.layer = this.contentRoot.layer;
    row.addComponent(UITransform).setContentSize(678, h);
    row.setPosition(0, cy, 0);
    drawCardBox(row.addComponent(Graphics), 678, h, {
      radius: 14,
      fillHex: '#FFFDF7',
      fillAlpha: 242,
      borderHex: '#D5C09A',
      borderAlpha: 185,
    });
    this.contentRoot.addChild(row);

    // 左侧工笔图标圆座
    const iconBg = new Node('IconBg');
    iconBg.layer = row.layer;
    iconBg.addComponent(UITransform).setContentSize(62, 62);
    iconBg.setPosition(-292, 0, 0);
    const ig = iconBg.addComponent(Graphics);
    ig.fillColor = new Color(244, 237, 222, 235);
    ig.circle(0, 0, 30);
    ig.fill();
    ig.strokeColor = new Color(204, 180, 134, 180);
    ig.lineWidth = 1.2;
    ig.circle(0, 0, 30);
    ig.stroke();
    row.addChild(iconBg);

    const iconNode = new Node('IconSprite');
    iconNode.layer = row.layer;
    iconNode.setPosition(-292, 0, 0);
    setCustomSprite(iconNode, item.icon, 48, 48);
    row.addChild(iconNode);

    createLabelNode(row, 'Title', item.title, {
      x: -44,
      y: h * 0.2,
      w: 404,
      h: 30,
      fontSize: h >= 100 ? 20 : 18,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });
    createLabelNode(row, 'Desc', item.desc, {
      x: -40,
      y: -h * 0.19,
      w: 412,
      h: 34,
      fontSize: 14,
      colorHex: THEME_COLORS.INK_MUTE,
    });

    createPillButton(row, 'ActionBtn', item.btnText, {
      x: 244,
      y: 0,
      w: 148,
      h: 44,
      fontSize: 18,
      fillHex: item.accent ?? '#2B6E6E',
      enabled: item.enabled,
      onClick: () => {
        this.notice = item.onClick();
        this.render();
      },
    });
  }
}
