import { _decorator, Component, Button, Graphics, Label, Node, ProgressBar, UITransform, Color } from 'cc';
import { BEASTS, BEAST_TIER_NAME, BeastDefinition } from '../data/PetData';
import { ITEMS } from '../data/ItemData';
import { GameEngine } from '../core/GameEngine';
import { InventorySystem } from '../core/InventorySystem';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { ActionBattleModal } from './ActionBattleModal';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { HuntBattleStage } from './HuntBattleStage';
import { applyAiryInkIconStyle, applyIconPillStyle } from './InkButtonSkin';
import { InkMotion } from './InkMotion';
import { SecretRealmModal } from './SecretRealmModal';
import {
  clearChildren,
  createLabelNode,
  createPillButton,
  drawCardBox,
  resolveItemSpritePath,
  setCustomSprite,
} from './SubViewKit';

const { ccclass, property } = _decorator;

const TIER_TABS: ReadonlyArray<{ tier: number; label: string }> = [
  { tier: 1, label: '妖兽卷' },
  { tier: 2, label: '灵兽卷' },
  { tier: 3, label: '仙兽卷' },
  { tier: 4, label: '魔兽卷' },
  { tier: 5, label: '神兽卷' },
];

/**
 * 云渊秘境（历练页）：
 * - 默认呈现清爽的五卷妖兽图鉴卡片列表（不自动开打、不出现多余火光特效）
 * - 点击任意妖兽的「击杀妖兽」按钮后，才展开实时双向剑气战斗舞台（HuntBattleStage）
 * - 点击「收剑返回」结束战斗并回到妖兽选关图鉴。
 */
@ccclass('ExploreView')
export class ExploreView extends Component {
  @property(Label) summaryLabel: Label | null = null;
  @property(Label) failBonusLabel: Label | null = null;
  @property(Label) huntLabel: Label | null = null;
  @property(ProgressBar) huntProgress: ProgressBar | null = null;
  @property(Button) huntButton: Button | null = null;
  @property(Button) stopHuntButton: Button | null = null;
  @property(Button) padButton: Button | null = null;
  @property(Node) padRedDot: Node | null = null;

  private unsub: (() => void) | null = null;
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];
  private encounterButton: Button | null = null;
  private battleStage: HuntBattleStage | null = null;
  private listLayer: Node | null = null;
  private battleOverlay: Node | null = null;
  private noticeLabel: Label | null = null;

  private selectedTier = 1;
  private page = 0;
  private notice = '';
  private styled = false;
  private lastHunting: boolean | null = null;

  onEnable(): void {
    this.unbindEvents();
    this.ensureLayers();
    this.applyExploreSkins();
    this.scheduleOnce?.(() => {
      this.styled = false;
      this.applyExploreSkins();
      this.refresh();
    }, 0);
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
    };
    bind(this.huntButton?.node, () => this.onClickHunt());
    bind(this.stopHuntButton?.node, () => this.onClickStopHunt());
    bind(this.padButton?.node, () => this.onClickPad());
    bind(this.encounterButton?.node, () => this.onClickEncounter());
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    this.unsub = engine.bus.on('state:changed', () => this.refresh());
    this.refresh();
  }

  onDisable(): void {
    this.unbindEvents();
    this.unsub?.();
    this.unsub = null;
  }

  private unbindEvents(): void {
    for (const { node, handler } of this.boundHandlers) {
      if (node?.isValid) node.off(Button.EventType.CLICK, handler, this);
    }
    this.boundHandlers = [];
  }

  private ensureLayers(): void {
    if (typeof UITransform !== 'function') return;

    if (!this.listLayer || !this.listLayer.isValid) {
      let n = this.node.getChildByName('ExploreBeastListLayer');
      if (!n) {
        n = new Node('ExploreBeastListLayer');
        n.layer = this.node.layer;
        n.addComponent(UITransform).setContentSize(710, 860);
        n.setPosition(0, 26, 0);
        this.node.addChild(n);
      }
      this.listLayer = n;
    }

    if (!this.battleOverlay || !this.battleOverlay.isValid) {
      let b = this.node.getChildByName('ExploreBattleOverlay');
      if (!b) {
        b = new Node('ExploreBattleOverlay');
        b.layer = this.node.layer;
        b.addComponent(UITransform).setContentSize(710, 600);
        b.setPosition(0, 120, 0);
        this.node.addChild(b);
      }
      this.battleOverlay = b;
    }

    if (!this.battleStage?.isValid) {
      let stageNode = this.battleOverlay.getChildByName('HuntBattleStage') ?? this.node.getChildByName('HuntBattleStage');
      if (!stageNode) {
        stageNode = new Node('HuntBattleStage');
        stageNode.layer = this.battleOverlay.layer;
        this.battleOverlay.addChild(stageNode);
      } else if (stageNode.parent !== this.battleOverlay) {
        stageNode.parent = this.battleOverlay;
      }
      stageNode.setPosition(0, 96, 0);
      this.battleStage = stageNode.getComponent(HuntBattleStage) ?? stageNode.addComponent(HuntBattleStage);
      this.battleStage.buildStage();
    }

    // 寻访机缘按钮
    if (!this.encounterButton) {
      let enc = this.node.getChildByName('BtnSeekEncounter');
      if (!enc) {
        enc = new Node('BtnSeekEncounter');
        enc.layer = this.node.layer;
        enc.addComponent(UITransform).setContentSize(110, 96);
        enc.addComponent(Button);
        const lblNode = new Node('BtnSeekEncounterText');
        lblNode.layer = this.node.layer;
        lblNode.addComponent(UITransform).setContentSize(110, 26);
        const lbl = lblNode.addComponent(Label);
        lbl.string = '机缘';
        lbl.fontSize = 16;
        enc.addChild(lblNode);
        this.node.addChild(enc);
        InkMotion.bindPressScale(enc);
      }
      this.encounterButton = enc.getComponent(Button) ?? enc.addComponent(Button);
    }

    // 底部提示条
    if (!this.noticeLabel || !this.noticeLabel.isValid) {
      let nNode = this.node.getChildByName('ExploreNoticeLabel');
      if (!nNode) {
        nNode = new Node('ExploreNoticeLabel');
        nNode.layer = this.node.layer;
        nNode.addComponent(UITransform).setContentSize(640, 32);
        nNode.setPosition(0, -334, 0);
        const lbl = nNode.addComponent(Label);
        lbl.fontSize = 16;
        lbl.color = new Color().fromHEX(THEME_COLORS.JADE);
        this.node.addChild(nNode);
      }
      this.noticeLabel = nNode.getComponent(Label);
    }
  }

  private applyExploreSkins(): void {
    if (this.styled || typeof UITransform !== 'function') return;
    this.styled = true;

    // 隐藏旧版多余文字墙和冗余按钮
    for (const hideName of ['AdventureLogLabel', 'ExploreLogCard', 'FortuneLabel', 'BtnCycleHuntTarget']) {
      const n = this.node.getChildByName(hideName);
      if (n) n.active = false;
    }
    if (this.failBonusLabel?.node) this.failBonusLabel.node.active = false;
    if (this.summaryLabel?.node) this.summaryLabel.node.active = false;
    if (this.huntButton?.node) this.huntButton.node.active = false;

    if (this.huntLabel?.node) {
      this.huntLabel.node.setPosition(0, -48, 0);
      this.huntLabel.fontSize = 18;
      this.huntLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }
    if (this.huntProgress?.node) {
      this.huntProgress.node.setPosition(0, -80, 0);
    }
    if (this.stopHuntButton?.node) {
      this.stopHuntButton.node.setPosition(0, -148, 0);
      applyIconPillStyle(this.stopHuntButton.node, ART_MANIFEST.ui.qishi, {
        fillHex: '#A62D26',
        borderHex: '#DFB66E',
        textHex: '#FAF6EC',
        width: 224,
        height: 54,
        iconSize: 34,
      });
      const lbl = this.stopHuntButton.node.getChildByName(`${this.stopHuntButton.node.name}Text`)?.getComponent(Label)
        ?? this.stopHuntButton.node.getComponent(Label);
      if (lbl) lbl.string = '收剑返回';
    }

    // 底部两枚清爽小圆辅助图标（秘境探索 / 垫刀）
    if (this.encounterButton?.node) {
      this.encounterButton.node.setPosition(-120, -412, 0);
      applyAiryInkIconStyle(this.encounterButton.node, ART_MANIFEST.ui.bldSecret, { iconSize: 56, labelText: '秘境探索' });
    }
    if (this.padButton?.node) {
      this.padButton.node.setPosition(120, -412, 0);
      applyAiryInkIconStyle(this.padButton.node, ART_MANIFEST.ui.tabXiantu, { iconSize: 56, labelText: '垫刀' });
    }
  }

  onClickHunt(): void { GameApp.instance?.engine.huntBeast(); }
  onClickStopHunt(): void {
    GuqinAudio.playScroll();
    GameApp.instance?.engine.stopHunt();
  }
  onClickPad(): void {
    const r = GameApp.instance?.engine.padTribulationFail();
    if (r) this.notice = r.message;
    this.refresh();
  }
  onClickEncounter(): void {
    GuqinAudio.playScroll();
    const host = this.node.parent?.parent ?? this.node.parent ?? this.node;
    SecretRealmModal.open(host);
  }

  private startFightBeast(beast: BeastDefinition): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    if (engine.state.zuo) {
      this.notice = '此身已坐化，无法出战。';
      this.refresh();
      return;
    }
    const myPow = engine.getTotalPower();
    const minPow = Math.floor(beast.power * 0.55);
    if (myPow < minPow) {
      this.notice = `【${beast.name}】过于凶险（至少需战力 ${GameEngine.formatNumber(minPow)} 才可越级挑战）！`;
      this.refresh();
      return;
    }
    GuqinAudio.playBell(false);
    const host = this.node.parent?.parent ?? this.node.parent ?? this.node;
    ActionBattleModal.open(host, {
      title: '云渊御剑斩妖',
      beastId: beast.id,
      enemyPower: beast.power,
      allowUnderdog: true,
      onVictory: () => {
        const s = engine.state;
        const dropName = ITEMS[beast.drop]?.n ?? beast.drop;
        InventorySystem.add(s, beast.drop, dropName, 2);
        const stone = Math.max(80, Math.floor(beast.tier * 140 + s.rank * 35));
        s.stone += stone;
        s.stats.stoneEarned = (s.stats.stoneEarned || 0) + stone;
        const extras: string[] = [];
        if (beast.bossDrop && Math.random() < 0.65) {
          const bName = ITEMS[beast.bossDrop]?.n ?? beast.bossDrop;
          InventorySystem.add(s, beast.bossDrop, bName, 1);
          extras.push(`首领稀宝【${bName}】×1`);
        }
        if (Math.random() < 0.28) {
          s.eggs.push(beast.id);
          extras.push(`灵兽卵【${beast.name}】×1`);
        }
        engine.bus.emit('state:changed', s);
        const msg = `亲手御剑斩杀【${beast.name}】！\n获得：灵石 +${stone}、${dropName} ×2${extras.length ? `\n额外掉落：${extras.join('、')}` : ''}`;
        this.notice = `斩杀【${beast.name}】，灵石 +${stone}、${dropName} ×2！`;
        this.renderBeastList();
        return msg;
      },
    });
  }

  private renderBeastList(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.listLayer) return;
    const myPow = engine.getTotalPower();
    clearChildren(this.listLayer);

    // 1. 顶部五卷品阶页签（妖兽卷 / 灵兽卷 / 仙兽卷 / 魔兽卷 / 神兽卷）
    TIER_TABS.forEach((t, idx) => {
      const tx = -264 + idx * 132;
      const active = t.tier === this.selectedTier;
      createPillButton(this.listLayer!, `TierTab_${t.tier}`, t.label, {
        x: tx,
        y: 382,
        w: 122,
        h: 42,
        fontSize: 17,
        fillHex: active ? '#2B6E6E' : '#FAF5E8',
        borderHex: active ? '#D6B06C' : '#D0BEA0',
        textHex: active ? '#FAF6EC' : THEME_COLORS.INK_PRIMARY,
        onClick: () => {
          GuqinAudio.playGuqin(idx);
          this.selectedTier = t.tier;
          this.page = 0;
          this.renderBeastList();
        },
      });
    });

    // 2. 当前品阶妖兽列表（每页 4 张水墨妖兽大卡片）
    const allInTier = BEASTS.filter(b => b.tier === this.selectedTier);
    const perPage = 4;
    const totalPages = Math.max(1, Math.ceil(allInTier.length / perPage));
    this.page = Math.max(0, Math.min(totalPages - 1, this.page));
    const slice = allInTier.slice(this.page * perPage, this.page * perPage + perPage);

    createLabelNode(this.listLayer, 'TierSummary', `云渊秘境 · ${BEAST_TIER_NAME[this.selectedTier]}（当前战力 ${GameEngine.formatNumber(myPow)}）`, {
      x: -96,
      y: 326,
      w: 440,
      h: 28,
      fontSize: 17,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });
    if (totalPages > 1) {
      createPillButton(this.listLayer, 'BtnBeastPrev', '上页', {
        x: 204,
        y: 326,
        w: 76,
        h: 32,
        fontSize: 15,
        fillHex: '#F3EBD8',
        borderHex: '#C6A468',
        textHex: THEME_COLORS.INK_PRIMARY,
        enabled: this.page > 0,
        onClick: () => { this.page--; this.renderBeastList(); },
      });
      createPillButton(this.listLayer, 'BtnBeastNext', '下页', {
        x: 292,
        y: 326,
        w: 76,
        h: 32,
        fontSize: 15,
        fillHex: '#F3EBD8',
        borderHex: '#C6A468',
        textHex: THEME_COLORS.INK_PRIMARY,
        enabled: this.page < totalPages - 1,
        onClick: () => { this.page++; this.renderBeastList(); },
      });
    }

    slice.forEach((beast, idx) => {
      const cy = 224 - idx * 144;
      const canBeat = myPow >= beast.power;
      const canUnderdog = myPow >= Math.floor(beast.power * 0.55);
      const dropName = ITEMS[beast.drop]?.n ?? beast.drop;
      const bossExtra = beast.bossDrop ? ` · 稀掉【${ITEMS[beast.bossDrop]?.n ?? beast.bossDrop}】` : '';

      const card = new Node(`BeastCard_${beast.id}`);
      card.layer = this.listLayer!.layer;
      card.addComponent(UITransform).setContentSize(684, 130);
      card.setPosition(0, cy, 0);
      drawCardBox(card.addComponent(Graphics), 684, 130, {
        radius: 15,
        fillHex: beast.boss ? '#FDF6E7' : '#FFFDF7',
        fillAlpha: 244,
        borderHex: beast.boss ? '#C68B3A' : (canBeat ? '#B5CFC5' : '#D5C5AA'),
        lineWidth: beast.boss ? 2.0 : 1.4,
      });
      this.listLayer!.addChild(card);

      // 左侧真实水墨妖兽立绘圆框
      const frame = new Node('BeastFrame');
      frame.layer = card.layer;
      frame.addComponent(UITransform).setContentSize(102, 102);
      frame.setPosition(-276, 0, 0);
      const fg = frame.addComponent(Graphics);
      fg.fillColor = new Color(244, 238, 224, 235);
      fg.circle(0, 0, 48);
      fg.fill();
      fg.strokeColor = beast.boss ? new Color(198, 139, 58, 225) : new Color(192, 174, 140, 185);
      fg.lineWidth = 1.6;
      fg.circle(0, 0, 48);
      fg.stroke();
      card.addChild(frame);

      const portrait = new Node('BeastSprite');
      portrait.layer = card.layer;
      portrait.setPosition(-276, 0, 0);
      setCustomSprite(portrait, resolveItemSpritePath(beast.id), 92, 92);
      card.addChild(portrait);

      createLabelNode(card, 'Name', `${beast.name}${beast.boss ? '  [首领]' : ''}`, {
        x: -34,
        y: 32,
        w: 360,
        h: 30,
        fontSize: 21,
        colorHex: beast.boss ? THEME_COLORS.CINNABAR : THEME_COLORS.INK_PRIMARY,
      });
      createLabelNode(card, 'Pow', `需求战力：${GameEngine.formatNumber(beast.power)}（${canBeat ? '可斩杀' : '战力不足'}）`, {
        x: -34,
        y: -2,
        w: 360,
        h: 24,
        fontSize: 15,
        colorHex: canBeat ? THEME_COLORS.JADE : THEME_COLORS.CINNABAR,
      });
      createLabelNode(card, 'Drop', `掉落：${dropName} · 妖兽卵${bossExtra}`, {
        x: -34,
        y: -32,
        w: 370,
        h: 24,
        fontSize: 14,
        colorHex: THEME_COLORS.INK_SECONDARY,
      });

      createPillButton(card, 'BtnFight', canBeat ? '御剑斩妖' : (canUnderdog ? '越级挑战' : '战力不足'), {
        x: 248,
        y: 0,
        w: 146,
        h: 48,
        fontSize: 18,
        fillHex: beast.boss ? '#A62D26' : (canBeat ? '#2B6E6E' : '#8C5E1F'),
        borderHex: '#DFB66E',
        enabled: canUnderdog && !engine.state.zuo,
        onClick: () => this.startFightBeast(beast),
      });
    });
  }

  protected refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getExploreView();
    const isHunting = !!engine.state.huntBeast;

    // 核心切换：未点击击杀妖兽时，彻底隐藏战斗舞台，展示清爽妖兽图鉴卡片！
    if (this.listLayer) this.listLayer.active = !isHunting;
    if (this.battleOverlay) this.battleOverlay.active = isHunting;
    if (this.huntLabel?.node) this.huntLabel.node.active = isHunting;
    if (this.huntProgress?.node) this.huntProgress.node.active = isHunting;
    if (this.stopHuntButton?.node) this.stopHuntButton.node.active = isHunting;

    if (isHunting) {
      this.battleStage?.syncState({
        sex: engine.state.sex,
        beastId: engine.state.huntBeast || 'rat',
        hunting: true,
        progress: view.huntProgress,
        power: engine.getTotalPower(),
      });
      if (this.huntLabel) this.huntLabel.string = view.huntText;
      if (this.huntProgress) this.huntProgress.progress = view.huntProgress;
      if (this.stopHuntButton) this.stopHuntButton.interactable = !engine.state.zuo;
    } else if (this.lastHunting !== false) {
      this.renderBeastList();
    }
    this.lastHunting = isHunting;

    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || (isHunting ? '实时剑气斗法中，击杀妖兽自动拾取材料与灵兽卵' : '点击任意妖兽的「击杀妖兽」按钮即可发起实战');
    }
    if (this.padButton) this.padButton.interactable = view.canPad;
    if (this.padRedDot) this.padRedDot.active = view.canPad;
  }
}
