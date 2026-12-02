import { _decorator, Color, Component, Label, Node, Sprite, UITransform } from 'cc';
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
import { SectSystem } from '../core/SectSystem';
import { ART_132 } from './ArtRegistry';
import { GameApp } from './GameApp';
import {
  PACK_COLORS,
  clearChildren,
  createLabelNode,
  createPillButton,
  getTierFrameSprite,
  setCustomSprite,
  setSlicedSprite,
} from './SubViewKit';

const { ccclass } = _decorator;

type SectSubTab = 'hall' | 'errand' | 'skill' | 'treasury' | 'arena' | 'vein';

interface SectCard {
  title: string;
  desc: string;
  icon: string;
  btnText: string;
  enabled: boolean;
  variant?: 'cinnabar' | 'celadon';
  tier?: number;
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
  taixu: ART_132.skillsArts.sklWanjian,
  qingyun: ART_132.weaponsGear.fabaoDanlu,
  tiangong: ART_132.weaponsGear.wpnZhongjian,
  xuanming: ART_132.skillsArts.sklBaguazhen,
};

/**
 * 宗门独立主页面（取代原底部第 4 页签「仙途」）：
 * 全部采用新版 132 资产九宫格卷轴底框、墨云顶匾与品阶玉框，严禁用 Graphics 画框。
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
  private hallBarFill: Node | null = null;
  private noticeLabel: Label | null = null;
  private contentRoot: Node | null = null;
  private tabBtnsRoot: Node | null = null;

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

  private hideLegacyStoryNodes(): void {
    for (const child of this.node.children) {
      if (child.name === 'BG' || child.name === 'SectTabRoot') continue;
      child.active = false;
    }
  }

  private buildOnce(): void {
    if (this.built || typeof UITransform !== 'function') return;
    this.built = true;

    const root = new Node('SectTabRoot');
    root.layer = this.node.layer;
    root.addComponent(UITransform).setContentSize(750, 1200);
    this.node.addChild(root);
    this.rootLayer = root;

    // 1. 顶部墨云宗门匾额卡片（ui_header_cloud Sliced）
    const header = new Node('SectHeaderCard');
    header.layer = root.layer;
    header.setPosition(0, 356, 0);
    setSlicedSprite(header, ART_132.ui.headerCloud, 696, 168);
    root.addChild(header);

    const badgeBg = new Node('SectEmblemRing');
    badgeBg.layer = header.layer;
    badgeBg.setPosition(-276, 8, 0);
    setCustomSprite(badgeBg, ART_132.ui.avatarRing, 102, 102);
    header.addChild(badgeBg);

    this.emblemNode = new Node('SectEmblemIcon');
    this.emblemNode.layer = header.layer;
    this.emblemNode.setPosition(-276, 8, 0);
    setCustomSprite(this.emblemNode, ART_132.navBuildings.bldZongmen, 66, 66);
    header.addChild(this.emblemNode);

    this.titleLabel = createLabelNode(header, 'SectTitle', '九霄仙盟 · 择宗大殿', {
      x: 42,
      y: 48,
      w: 510,
      h: 36,
      fontSize: 25,
      colorHex: PACK_COLORS.WHITE_INK,
    });
    this.metaLabel = createLabelNode(header, 'SectMeta', '', {
      x: 42,
      y: 12,
      w: 510,
      h: 28,
      fontSize: 16,
      colorHex: '#E6D4B2',
    });
    this.bonusLabel = createLabelNode(header, 'SectBonus', '', {
      x: 42,
      y: -22,
      w: 510,
      h: 26,
      fontSize: 15,
      colorHex: '#A7DFC9',
    });

    // 青铜进度条底槽（ui_bar_frame Sliced）
    const barFrame = new Node('HallBarFrame');
    barFrame.layer = header.layer;
    barFrame.setPosition(42, -56, 0);
    setSlicedSprite(barFrame, ART_132.ui.barFrame, 490, 22);
    header.addChild(barFrame);

    this.hallBarFill = new Node('HallBarFill');
    this.hallBarFill.layer = header.layer;
    this.hallBarFill.setPosition(42, -56, 0);
    setSlicedSprite(this.hallBarFill, ART_132.ui.btnCeladon, 200, 14);
    header.addChild(this.hallBarFill);

    // 2. 六枚宗门子页签容器
    this.tabBtnsRoot = new Node('SectSubTabsRoot');
    this.tabBtnsRoot.layer = root.layer;
    this.tabBtnsRoot.addComponent(UITransform).setContentSize(700, 56);
    this.tabBtnsRoot.setPosition(0, 240, 0);
    root.addChild(this.tabBtnsRoot);

    // 3. 主卡片列表区
    this.contentRoot = new Node('SectContentRoot');
    this.contentRoot.layer = root.layer;
    this.contentRoot.addComponent(UITransform).setContentSize(692, 620);
    this.contentRoot.setPosition(0, -102, 0);
    root.addChild(this.contentRoot);

    // 4. 底部宣纸横幅播报条（ui_banner_scroll Sliced）
    const noticeBox = new Node('SectNoticeBox');
    noticeBox.layer = root.layer;
    noticeBox.setPosition(0, -456, 0);
    setSlicedSprite(noticeBox, ART_132.ui.bannerScroll, 692, 54);
    root.addChild(noticeBox);
    this.noticeLabel = createLabelNode(noticeBox, 'NoticeText', '', {
      w: 640,
      h: 36,
      fontSize: 15,
      colorHex: PACK_COLORS.INK,
    });
  }

  public render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.contentRoot || !this.rootLayer || !this.tabBtnsRoot) return;
    const s = engine.state;
    SectSystem.ensureDay(s, Date.now());
    const sec = s.sect;
    const def = sec.id ? SECT_BY_ID[sec.id] : null;
    const rankDef = SECT_RANKS[sec.rank] ?? SECT_RANKS[0];
    const b = SectSystem.getBonuses(s);

    if (this.emblemNode) {
      setCustomSprite(this.emblemNode, def ? SECT_ICON_MAP[def.id] : ART_132.navBuildings.bldZongmen, 66, 66);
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
    if (this.hallBarFill) {
      const ratio = !def
        ? 0.04
        : sec.hallLv >= SECT_MAX_HALL_LV
          ? 1
          : Math.max(0.06, Math.min(1, sec.hallExp / Math.max(1, SectSystem.hallExpNeed(sec.hallLv))));
      const w = Math.round(472 * ratio);
      this.hallBarFill.getComponent(UITransform)?.setContentSize(w, 14);
      this.hallBarFill.setPosition(42 - (472 - w) / 2, -56, 0);
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || (def ? `「${def.motto}」` : '请先择一仙门拜入山门');
    }

    // 刷新 6 枚子页签（全部使用 ui_btn_celadon / ui_banner_scroll Sliced）
    clearChildren(this.tabBtnsRoot);
    SUB_TABS.forEach((t, idx) => {
      const tx = -280 + idx * 112;
      const active = t.id === this.subTab;
      createPillButton(this.tabBtnsRoot!, `SectSubTab_${t.id}`, t.label, {
        x: tx,
        y: 0,
        w: 106,
        h: 44,
        fontSize: 18,
        variant: active ? 'celadon' : 'banner',
        onClick: () => {
          this.subTab = t.id;
          this.choosingSect = false;
          this.render();
        },
      });
    });

    clearChildren(this.contentRoot);
    const cards = this.buildCards();
    const rowH = cards.length >= 6 ? 90 : (cards.length <= 4 ? 124 : 104);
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
      return SECTS.map((item, idx) => ({
        title: `${item.name}${sec.id === item.id ? '（当前）' : ''}`,
        desc: `${item.specialty} · 每日灵草${item.dailyHerb}/矿石${item.dailyOre}`,
        icon: SECT_ICON_MAP[item.id],
        btnText: sec.id === item.id ? '已拜入' : (sec.id ? '改投此宗' : '拜入山门'),
        enabled: sec.id !== item.id,
        variant: 'celadon',
        tier: idx >= 2 ? 4 : 6,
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
          icon: ART_132.navBuildings.bldZongmen,
          btnText: sec.incenseDone ? '已上香' : '免费上香',
          enabled: !sec.incenseDone,
          variant: 'cinnabar',
          tier: 6,
          onClick: () => engine.worshipSectIncense().message,
        },
        {
          title: `每日俸禄 · ${SECT_RANKS[sec.rank]?.title ?? '弟子'}`,
          desc: sec.salaryDone ? '今日宗门俸禄已尽数入袋' : '按宗门职位与大殿等级领取灵石、贡献、灵草与矿石',
          icon: ART_132.pillsHerbs.matLingshi,
          btnText: sec.salaryDone ? '已领取' : '领取俸禄',
          enabled: !sec.salaryDone,
          variant: 'celadon',
          tier: 4,
          onClick: () => engine.claimSectSalary().message,
        },
        {
          title: nextRank ? `职位晋升 → ${nextRank.title}` : '太上宗主 · 位极仙门',
          desc: nextRank ? `需贡献 ${nextRank.needContrib}（晋升永久增加全战力与修炼加成）` : '已居太上宗主之位，执掌一宗气运',
          icon: ART_132.weaponsGear.fabaoFayin,
          btnText: nextRank ? '授印晋升' : '已圆满',
          enabled: !!nextRank && sec.contrib >= nextRank.needContrib && s.rank >= nextRank.needRealm,
          variant: 'cinnabar',
          tier: 6,
          onClick: () => engine.promoteSectRank().message,
        },
        {
          title: `修缮大殿 · Lv.${sec.hallLv}/${SECT_MAX_HALL_LV}`,
          desc: sec.hallLv >= SECT_MAX_HALL_LV
            ? '宗门灵脉已臻十阶大圆满'
            : `捐献 ${donateCost} 灵石得贡献并晋升大殿（${sec.hallExp}/${SectSystem.hallExpNeed(sec.hallLv)}）`,
          icon: ART_132.navBuildings.navDongfu,
          btnText: sec.hallLv >= SECT_MAX_HALL_LV ? '已满级' : '捐石建宗',
          enabled: sec.hallLv < SECT_MAX_HALL_LV && s.stone >= donateCost,
          variant: 'celadon',
          tier: 2,
          onClick: () => engine.donateSectHall().message,
        },
        {
          title: '改投他宗 · 四大仙门',
          desc: '改投保留 70% 贡献与全部传功秘法，职位微降一阶',
          icon: ART_132.beastsEvents.evtXianhe,
          btnText: '查看仙门',
          enabled: true,
          variant: 'celadon',
          tier: 1,
          onClick: () => {
            this.choosingSect = true;
            return '请选择欲改投的仙门。';
          },
        },
      ];
    }

    if (this.subTab === 'errand') {
      const left = SECT_DAILY_ERRAND_LIMIT - sec.errandsDone;
      const icons = [ART_132.beastsEvents.evtShibei, ART_132.pillsHerbs.herbLingzhi, ART_132.beastsEvents.mobYaolang];
      return SECT_ERRANDS.map((e, idx) => {
        const reqTitle = SECT_RANKS[e.minRank]?.title ?? '弟子';
        const unlocked = sec.rank >= e.minRank;
        return {
          title: `${e.name}（今日余 ${left}/${SECT_DAILY_ERRAND_LIMIT}）`,
          desc: `${e.desc} · 奖贡献+${e.contrib}、修为、灵石与炼材`,
          icon: icons[idx % icons.length],
          btnText: !unlocked ? `需${reqTitle}` : (left > 0 ? '接取完成' : '今日已满'),
          enabled: unlocked && left > 0,
          variant: 'celadon',
          tier: (idx + 1) * 2,
          onClick: () => engine.doSectErrand(e.id).message,
        };
      });
    }

    if (this.subTab === 'skill') {
      const icons = [
        ART_132.skillsArts.sklWanjian,
        ART_132.skillsArts.sklTuna,
        ART_132.skillsArts.sklDanhuo,
        ART_132.skillsArts.sklShenshi,
      ];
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
          variant: 'celadon',
          tier: 4,
          onClick: () => engine.learnSectSkill(sk.id).message,
        };
      });
    }

    if (this.subTab === 'treasury') {
      const iconMap: Record<string, string> = {
        heart_mirror: ART_132.weaponsGear.fabaoBaguajing,
        guard_array: ART_132.skillsArts.sklBaguazhen,
        tianji: ART_132.beastsEvents.evtCanye,
        dan2: ART_132.pillsHerbs.pillZhuji,
        insight_dew: ART_132.pillsHerbs.itemLinglu,
        sect_egg: ART_132.pillsHerbs.pillLingshou,
      };
      return SECT_TREASURES.map(tr => {
        const unlocked = sec.rank >= tr.minRank;
        const reqTitle = SECT_RANKS[tr.minRank]?.title ?? '弟子';
        return {
          title: `${tr.name} · ${tr.costContrib} 贡献`,
          desc: tr.desc,
          icon: iconMap[tr.id] ?? ART_132.navBuildings.sysBag,
          btnText: !unlocked ? `需${reqTitle}` : '兑换',
          enabled: unlocked && sec.contrib >= tr.costContrib,
          variant: 'cinnabar',
          tier: 6,
          onClick: () => engine.redeemSectTreasure(tr.id).message,
        };
      });
    }

    if (this.subTab === 'arena') {
      return [
        {
          title: `宗门演武论剑（今日 ${s.acts.train || 0}/5 场）`,
          desc: `声望 ${s.arena.rep} · 胜 ${s.arena.win} 败 ${s.arena.lose}，同门切磋得贡献、灵石与声望`,
          icon: ART_132.skillsArts.sklJianqizhan,
          btnText: (s.acts.train || 0) < 5 ? '上台论剑' : '今日已满',
          enabled: (s.acts.train || 0) < 5,
          variant: 'cinnabar',
          tier: 6,
          onClick: () => engine.sparSectArena().message,
        },
        {
          title: `镇妖塔每日供奉（最高 ${s.towerMax} 层）`,
          desc: s.day.sweepExp > 0 ? '今日镇塔供奉已领取，明日卯时重置' : '按镇妖塔最高层一键扫荡修为、灵石与炼器灵材',
          icon: ART_132.navBuildings.bldZhenyaota,
          btnText: s.day.sweepExp > 0 ? '已扫荡' : '一键扫荡',
          enabled: s.towerMax > 0 && s.day.sweepExp <= 0,
          variant: 'celadon',
          tier: 4,
          onClick: () => engine.sweepTowerDaily().message,
        },
        {
          title: '松风茶肆 · 宗门品茗',
          desc: s.townTeaDrank ? '今日已在松风亭品茗悟道' : '饮一盏清茶，舒缓道心并增进悟性灵气',
          icon: ART_132.pillsHerbs.itemLinglu,
          btnText: s.townTeaDrank ? '已品茗' : '品茗悟道',
          enabled: !s.townTeaDrank,
          variant: 'celadon',
          tier: 2,
          onClick: () => engine.drinkTea().message,
        },
      ];
    }

    return [
      {
        title: `青华洞天 Lv.${s.dt.qing}/3`,
        desc: '滋养灵脉丹田，永久提升离线闭关上限与灵气吸纳',
        icon: ART_132.navBuildings.bldLingtian,
        btnText: s.dt.qing >= 3 ? '已圆满' : '凝脉升级',
        enabled: s.dt.qing < 3,
        variant: 'celadon',
        tier: 2,
        onClick: () => engine.upgradeDongtian('qing').message,
      },
      {
        title: `朱明洞天 Lv.${s.dt.zhu}/3`,
        desc: '南明离火温炉，永久提升丹房成丹率与材料返还',
        icon: ART_132.skillsArts.sklLihuo,
        btnText: s.dt.zhu >= 3 ? '已圆满' : '凝脉升级',
        enabled: s.dt.zhu < 3,
        variant: 'cinnabar',
        tier: 4,
        onClick: () => engine.upgradeDongtian('zhu').message,
      },
      {
        title: `素灵洞天 Lv.${s.dt.su}/3`,
        desc: '庚金之气淬锋，永久降低器室强化矿耗并提升成功率',
        icon: ART_132.realmsRoots.rootMetal,
        btnText: s.dt.su >= 3 ? '已圆满' : '凝脉升级',
        enabled: s.dt.su < 3,
        variant: 'celadon',
        tier: 4,
        onClick: () => engine.upgradeDongtian('su').message,
      },
      {
        title: `玄冥洞天 Lv.${s.dt.xuan}/3`,
        desc: '水脉静心聚气，永久增幅宗门周天吐纳速率',
        icon: ART_132.realmsRoots.rootWater,
        btnText: s.dt.xuan >= 3 ? '已圆满' : '凝脉升级',
        enabled: s.dt.xuan < 3,
        variant: 'celadon',
        tier: 4,
        onClick: () => engine.upgradeDongtian('xuan').message,
      },
      {
        title: `黄庭洞天 Lv.${s.dt.huang}/3`,
        desc: '厚土载物，统筹四方灵脉并增幅宗门整体底蕴',
        icon: ART_132.realmsRoots.rootEarth,
        btnText: s.dt.huang >= 3 ? '已圆满' : '凝脉升级',
        enabled: s.dt.huang < 3,
        variant: 'celadon',
        tier: 6,
        onClick: () => engine.upgradeDongtian('huang').message,
      },
      {
        title: `照胆问心台${s.mirror.done ? '（已斩心魔）' : ''}`,
        desc: s.legacy.gens > 0 ? '凝视前世残影斩除心魔，获永久道心战力加成' : '飞升转世开启前世记忆后可挑战心魔',
        icon: ART_132.beastsEvents.mobXinmo,
        btnText: s.mirror.done ? '已破魔' : '照胆问心',
        enabled: s.legacy.gens > 0 && !s.mirror.done,
        variant: 'cinnabar',
        tier: 6,
        onClick: () => engine.challengeInnerDemon().message,
      },
    ];
  }

  private spawnCard(item: SectCard, cy: number, h: number): void {
    if (!this.contentRoot) return;
    const row = new Node('SectCardRow');
    row.layer = this.contentRoot.layer;
    row.setPosition(0, cy, 0);
    setSlicedSprite(row, ART_132.ui.bannerScroll, 680, h);
    this.contentRoot.addChild(row);

    const iconBg = new Node('IconFrame');
    iconBg.layer = row.layer;
    iconBg.setPosition(-286, 0, 0);
    setSlicedSprite(iconBg, getTierFrameSprite(item.tier ?? 2), 68, 68);
    row.addChild(iconBg);

    const iconNode = new Node('IconSprite');
    iconNode.layer = row.layer;
    iconNode.setPosition(-286, 0, 0);
    setCustomSprite(iconNode, item.icon, 52, 52);
    row.addChild(iconNode);

    createLabelNode(row, 'Title', item.title, {
      x: -44,
      y: h * 0.19,
      w: 400,
      h: 30,
      fontSize: h >= 100 ? 19 : 17,
      colorHex: PACK_COLORS.INK,
    });
    createLabelNode(row, 'Desc', item.desc, {
      x: -40,
      y: -h * 0.18,
      w: 408,
      h: 32,
      fontSize: 13,
      colorHex: PACK_COLORS.INK_SUB,
    });

    createPillButton(row, 'ActionBtn', item.btnText, {
      x: 242,
      y: 0,
      w: 148,
      h: 46,
      fontSize: 17,
      variant: item.variant ?? 'celadon',
      enabled: item.enabled,
      onClick: () => {
        this.notice = item.onClick();
        this.render();
      },
    });
  }
}
