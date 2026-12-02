import {
  _decorator,
  Button,
  Color,
  Component,
  Label,
  Node,
  Sprite,
  UITransform,
} from 'cc';
import { BEAST_BY_ID, BEASTS, BeastDefinition } from '../data/PetData';
import { GameEngine } from '../core/GameEngine';
import { ART_132 } from './ArtRegistry';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import {
  PACK_COLORS,
  createLabelNode,
  createPillButton,
  resolveItemSpritePath,
  setCustomSprite,
  setSlicedSprite,
  setSubOverlayOpen,
} from './SubViewKit';
import { XianxiaFontManager } from './XianxiaFontManager';

const { ccclass } = _decorator;

export interface ActionBattleRequest {
  title: string;
  beastId: string;
  enemyPower: number;
  allowUnderdog?: boolean;
  onVictory: () => string;
  onDefeat?: () => string;
}

interface Bullet {
  node: Node;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  damage: number;
  life: number;
}

interface WarnZone {
  node: Node;
  x: number;
  y: number;
  radius: number;
  t: number;
  dur: number;
  damage: number;
}

interface FloatDmg {
  node: Node;
  t: number;
  dur: number;
  startY: number;
}

/**
 * 全屏实时可操作「御剑斩妖」弹幕走位实战舞台：
 * 100% 使用新版 132 资产贴图（真实山水/镇妖塔背景 + 主角/妖兽立绘 + skl_jianqizhan/skl_wanjian/skl_lihuo/evt_leijie 技能贴图 + 九宫格控件），严禁用 Graphics 画图。
 */
@ccclass('ActionBattleModal')
export class ActionBattleModal extends Component {
  private static active: ActionBattleModal | null = null;

  private req: ActionBattleRequest | null = null;
  private built = false;
  private running = false;
  private finished = false;
  private autoPilot = false;

  private readonly arenaW = 664;
  private readonly arenaH = 700;

  private heroX = 0;
  private heroY = -210;
  private heroHp = 100;
  private heroMaxHp = 100;
  private heroInvuln = 0;
  private dashCd = 0;
  private swordIntent = 35;
  private fireCd = 0;

  private bossX = 0;
  private bossY = 210;
  private bossVx = 95;
  private bossHp = 100;
  private bossMaxHp = 100;
  private bossSkillCd = 1.2;
  private bossPatternIdx = 0;
  private bossHitFlash = 0;

  private elapsed = 0;
  private shakeTimer = 0;

  private dragging = false;
  private dragTargetX = 0;
  private dragTargetY = -210;
  private keys = new Set<string>();
  private keyDownListener: ((e: { code?: string; key?: string }) => void) | null = null;
  private keyUpListener: ((e: { code?: string; key?: string }) => void) | null = null;

  private bullets: Bullet[] = [];
  private warns: WarnZone[] = [];
  private floats: FloatDmg[] = [];

  private arenaNode: Node | null = null;
  private arenaBgNode: Node | null = null;
  private fxLayer: Node | null = null;
  private dmgLayer: Node | null = null;
  private heroNode: Node | null = null;
  private heroAuraNode: Node | null = null;
  private bossNode: Node | null = null;
  private titleLabel: Label | null = null;
  private bossHpFill: Node | null = null;
  private heroHpFill: Node | null = null;
  private intentFill: Node | null = null;
  private bossHpText: Label | null = null;
  private heroHpText: Label | null = null;
  private ultBtnLabel: Label | null = null;
  private ultBtnSprite: Sprite | null = null;
  private dashBtnLabel: Label | null = null;
  private autoBtnLabel: Label | null = null;
  private resultOverlay: Node | null = null;
  private resultTitle: Label | null = null;
  private resultBody: Label | null = null;

  public static open(parentNode: Node, request: ActionBattleRequest): void {
    if (typeof UITransform !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('ActionBattleModalHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(ActionBattleModal);
    }
    const inst = this.active;
    inst.req = request;
    inst.node.active = true;
    setSubOverlayOpen('action_battle', true);
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.buildOnce();
    inst.startBattle();
    InkMotion.fadeIn(inst.node, 0.16);
  }

  public close(): void {
    this.running = false;
    this.dragging = false;
    this.keys.clear();
    this.clearProjectiles();
    setSubOverlayOpen('action_battle', false);
    this.node.active = false;
  }

  private clearProjectiles(): void {
    for (const b of this.bullets) if (b.node?.isValid) b.node.destroy();
    for (const w of this.warns) if (w.node?.isValid) w.node.destroy();
    for (const f of this.floats) if (f.node?.isValid) f.node.destroy();
    this.bullets = [];
    this.warns = [];
    this.floats = [];
  }

  onEnable(): void {
    const g = globalThis as unknown as {
      addEventListener?: (t: string, fn: (e: { code?: string; key?: string }) => void) => void;
    };
    this.keyDownListener = e => this.onKeyDown(e);
    this.keyUpListener = e => this.onKeyUp(e);
    g.addEventListener?.('keydown', this.keyDownListener);
    g.addEventListener?.('keyup', this.keyUpListener);
  }

  onDisable(): void {
    const g = globalThis as unknown as {
      removeEventListener?: (t: string, fn: (e: { code?: string; key?: string }) => void) => void;
    };
    if (this.keyDownListener) g.removeEventListener?.('keydown', this.keyDownListener);
    if (this.keyUpListener) g.removeEventListener?.('keyup', this.keyUpListener);
    this.keyDownListener = null;
    this.keyUpListener = null;
  }

  private onKeyDown(e: { code?: string; key?: string }): void {
    if (!this.node.active || !this.running) return;
    const code = e.code || e.key || '';
    this.keys.add(code);
    if (code === 'Space' || code === ' ') this.triggerUltimate();
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Shift') this.triggerDash();
  }

  private onKeyUp(e: { code?: string; key?: string }): void {
    const code = e.code || e.key || '';
    this.keys.delete(code);
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;

    const rootUi = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    rootUi.setContentSize(750, 1334);

    const mask = new Node('BattleMask');
    mask.layer = this.node.layer;
    setCustomSprite(mask, ART_132.scenes.zhenyaota, 750, 1520, '#1D2228', 240);
    mask.addComponent(Button);
    this.node.addChild(mask);

    // 1. 顶部墨云战况栏（ui_header_cloud Sliced）
    const topBar = new Node('BattleTopBar');
    topBar.layer = this.node.layer;
    topBar.setPosition(0, 488, 0);
    setSlicedSprite(topBar, ART_132.ui.headerCloud, 696, 122);
    this.node.addChild(topBar);

    this.titleLabel = createLabelNode(topBar, 'Title', '云渊斗法', {
      x: -74,
      y: 30,
      w: 440,
      h: 32,
      fontSize: 21,
      colorHex: PACK_COLORS.WHITE_INK,
    });

    const bHpFrame = new Node('BossHpFrame');
    bHpFrame.layer = topBar.layer;
    bHpFrame.setPosition(-74, -12, 0);
    setSlicedSprite(bHpFrame, ART_132.ui.barFrame, 420, 22);
    topBar.addChild(bHpFrame);

    this.bossHpFill = new Node('BossHpFill');
    this.bossHpFill.layer = topBar.layer;
    this.bossHpFill.setPosition(-74, -12, 0);
    setSlicedSprite(this.bossHpFill, ART_132.ui.barFillCinnabar, 404, 14);
    topBar.addChild(this.bossHpFill);

    this.bossHpText = createLabelNode(topBar, 'BossHpText', '100%', {
      x: -74,
      y: -38,
      w: 420,
      h: 22,
      fontSize: 13,
      colorHex: '#E8D4AE',
    });

    const autoBtn = createPillButton(topBar, 'BtnAutoPilot', '托管:关', {
      x: 192,
      y: 22,
      w: 112,
      h: 40,
      fontSize: 15,
      variant: 'celadon',
      onClick: () => {
        this.autoPilot = !this.autoPilot;
        if (this.autoBtnLabel) this.autoBtnLabel.string = this.autoPilot ? '托管:开' : '托管:关';
      },
    });
    this.autoBtnLabel = autoBtn.label;

    createPillButton(topBar, 'BtnRetreat', '撤退', {
      x: 294,
      y: 22,
      w: 78,
      h: 40,
      fontSize: 15,
      variant: 'cinnabar',
      onClick: () => this.close(),
    });

    // 2. 中央实战战场（真实山水背景 + ui_frame_gold 九宫格金边）
    const arena = new Node('BattleArena');
    arena.layer = this.node.layer;
    arena.addComponent(UITransform).setContentSize(this.arenaW, this.arenaH);
    arena.setPosition(0, 62, 0);
    this.node.addChild(arena);
    this.arenaNode = arena;

    this.arenaBgNode = new Node('ArenaSceneBg');
    this.arenaBgNode.layer = arena.layer;
    setCustomSprite(this.arenaBgNode, ART_132.scenes.yunyuan, this.arenaW - 8, this.arenaH - 8);
    arena.addChild(this.arenaBgNode);

    const frameNode = new Node('ArenaGoldFrame');
    frameNode.layer = arena.layer;
    setSlicedSprite(frameNode, ART_132.ui.frameGold, this.arenaW, this.arenaH);
    arena.addChild(frameNode);

    arena.on('touch-start', this.onArenaTouchStart, this);
    arena.on('touch-move', this.onArenaTouchMove, this);
    arena.on('touch-end', this.onArenaTouchEnd, this);
    arena.on('touch-cancel', this.onArenaTouchEnd, this);

    this.bossNode = new Node('BossActor');
    this.bossNode.layer = arena.layer;
    this.bossNode.setPosition(0, 210, 0);
    setCustomSprite(this.bossNode, ART_132.portraits.mojiao, 150, 150);
    arena.addChild(this.bossNode);

    this.heroAuraNode = new Node('HeroAura');
    this.heroAuraNode.layer = arena.layer;
    this.heroAuraNode.setPosition(0, -210, 0);
    setCustomSprite(this.heroAuraNode, ART_132.vfx.taijiArray, 118, 118, '#FFFFFF', 190);
    arena.addChild(this.heroAuraNode);

    this.heroNode = new Node('HeroActor');
    this.heroNode.layer = arena.layer;
    this.heroNode.setPosition(0, -210, 0);
    setCustomSprite(this.heroNode, ART_132.portraits.male, 102, 126);
    arena.addChild(this.heroNode);

    this.fxLayer = new Node('BattleFxLayer');
    this.fxLayer.layer = arena.layer;
    this.fxLayer.addComponent(UITransform).setContentSize(this.arenaW, this.arenaH);
    arena.addChild(this.fxLayer);

    this.dmgLayer = new Node('BattleDmgLayer');
    this.dmgLayer.layer = arena.layer;
    this.dmgLayer.addComponent(UITransform).setContentSize(this.arenaW, this.arenaH);
    arena.addChild(this.dmgLayer);

    // 3. 底部操控栏（ui_header_cloud Sliced）
    const ctrl = new Node('BattleCtrlBar');
    ctrl.layer = this.node.layer;
    ctrl.setPosition(0, -400, 0);
    setSlicedSprite(ctrl, ART_132.ui.headerCloud, 696, 184);
    this.node.addChild(ctrl);

    createLabelNode(ctrl, 'CtrlHint', '按住战场拖动 / WASD 御剑走位躲避妖雷与弹幕 · 空格释放万剑归宗', {
      y: 66,
      w: 650,
      h: 24,
      fontSize: 14,
      colorHex: '#E8D4AE',
    });

    const hHpFrame = new Node('HeroHpFrame');
    hHpFrame.layer = ctrl.layer;
    hHpFrame.setPosition(-182, 22, 0);
    setSlicedSprite(hHpFrame, ART_132.ui.barFrame, 280, 20);
    ctrl.addChild(hHpFrame);

    this.heroHpFill = new Node('HeroHpFill');
    this.heroHpFill.layer = ctrl.layer;
    this.heroHpFill.setPosition(-182, 22, 0);
    setSlicedSprite(this.heroHpFill, ART_132.ui.barFillCeladon, 268, 12);
    ctrl.addChild(this.heroHpFill);

    this.heroHpText = createLabelNode(ctrl, 'HeroHpTxt', '气血 100%', {
      x: -182,
      y: -4,
      w: 280,
      h: 22,
      fontSize: 13,
      colorHex: '#B6E6D4',
    });

    const intFrame = new Node('IntentFrame');
    intFrame.layer = ctrl.layer;
    intFrame.setPosition(-182, -38, 0);
    setSlicedSprite(intFrame, ART_132.ui.barFrame, 280, 18);
    ctrl.addChild(intFrame);

    this.intentFill = new Node('IntentFill');
    this.intentFill.layer = ctrl.layer;
    this.intentFill.setPosition(-182, -38, 0);
    setSlicedSprite(this.intentFill, ART_132.ui.barFillGold, 100, 10);
    ctrl.addChild(this.intentFill);

    createLabelNode(ctrl, 'IntentLabel', '剑意槽（满 100% 可清屏万剑归宗）', {
      x: -182,
      y: -62,
      w: 280,
      h: 20,
      fontSize: 12,
      colorHex: '#E8D4AE',
    });

    const dashBtn = createPillButton(ctrl, 'BtnDash', '御风闪避', {
      x: 78,
      y: -16,
      w: 148,
      h: 64,
      fontSize: 18,
      variant: 'celadon',
      onClick: () => this.triggerDash(),
    });
    this.dashBtnLabel = dashBtn.label;

    const ultBtn = createPillButton(ctrl, 'BtnUlt', '万剑归宗\n35%', {
      x: 246,
      y: -16,
      w: 158,
      h: 64,
      fontSize: 17,
      variant: 'cinnabar',
      onClick: () => this.triggerUltimate(),
    });
    this.ultBtnLabel = ultBtn.label;
    this.ultBtnSprite = ultBtn.sprite;

    // 4. 战后结算宣纸卷轴浮层（ui_panel_scroll Sliced）
    const res = new Node('BattleResultOverlay');
    res.layer = this.node.layer;
    res.setPosition(0, 40, 0);
    setSlicedSprite(res, ART_132.ui.panelScroll, 580, 380);
    this.resultTitle = createLabelNode(res, 'ResTitle', '斩妖大捷！', {
      y: 112,
      w: 480,
      h: 40,
      fontSize: 27,
      colorHex: PACK_COLORS.CINNABAR,
    });
    this.resultBody = createLabelNode(res, 'ResBody', '', {
      y: 18,
      w: 480,
      h: 120,
      fontSize: 17,
      colorHex: PACK_COLORS.INK,
    });
    createPillButton(res, 'BtnResAgain', '再战一场', {
      x: -112,
      y: -108,
      w: 184,
      h: 48,
      fontSize: 18,
      variant: 'celadon',
      onClick: () => this.startBattle(),
    });
    createPillButton(res, 'BtnResExit', '收剑离开', {
      x: 112,
      y: -108,
      w: 184,
      h: 48,
      fontSize: 18,
      variant: 'cinnabar',
      onClick: () => this.close(),
    });
    res.active = false;
    this.node.addChild(res);
    this.resultOverlay = res;
  }

  private startBattle(): void {
    const engine = GameApp.instance?.engine;
    const req = this.req;
    if (!engine || !req) return;

    this.clearProjectiles();

    const myPow = Math.max(100, engine.getTotalPower());
    const foePow = Math.max(100, req.enemyPower);
    const ratio = myPow / foePow;

    this.heroMaxHp = 100;
    this.heroHp = 100;
    this.bossMaxHp = Math.round(Math.max(160, Math.min(720, 260 / Math.max(0.45, Math.min(2.0, ratio)))));
    this.bossHp = this.bossMaxHp;

    this.heroX = 0;
    this.heroY = -210;
    this.dragTargetX = 0;
    this.dragTargetY = -210;
    this.bossX = 0;
    this.bossY = 210;
    this.bossVx = 105;
    this.heroInvuln = 0.6;
    this.dashCd = 0;
    this.swordIntent = 40;
    this.fireCd = 0.15;
    this.bossSkillCd = 1.0;
    this.bossPatternIdx = 0;
    this.bossHitFlash = 0;
    this.elapsed = 0;
    this.shakeTimer = 0;
    this.running = true;
    this.finished = false;

    if (this.resultOverlay) this.resultOverlay.active = false;

    if (this.arenaBgNode) {
      const bgKey = req.title.includes('镇妖塔')
      ? ART_132.scenes.zhenyaota
      : (req.title.includes('心魔') || req.title.includes('渡劫') || req.title.includes('天劫'))
        ? ART_132.scenes.dujie
        : ART_132.scenes.yunyuan;
      setCustomSprite(this.arenaBgNode, bgKey, this.arenaW - 8, this.arenaH - 8);
    }

    const beast: BeastDefinition = BEAST_BY_ID[req.beastId] ?? BEASTS[0];
    if (this.titleLabel) {
      this.titleLabel.string = `${req.title} · ${beast.name}（战力 ${GameEngine.formatNumber(foePow)}）`;
    }
    if (this.bossNode) {
      const bArt = beast.boss
      ? ART_132.portraits.mojiao
      : req.title.includes('心魔')
        ? ART_132.portraits.xinmo
        : req.title.includes('镇妖塔')
          ? ART_132.portraits.jianling
          : Number(beast.tier ?? 1) >= 4
            ? ART_132.portraits.xinmo
            : Number(beast.tier ?? 1) === 3
              ? ART_132.portraits.jianling
              : Number(beast.tier ?? 1) === 2
                ? ART_132.portraits.shikuilei
                : ART_132.portraits.yaolang;
      setCustomSprite(this.bossNode, bArt, 148, 148);
    }
    if (this.heroNode) {
      const heroArt = engine.state.sex === 'f' ? ART_132.portraits.female : ART_132.portraits.male;
      setCustomSprite(this.heroNode, heroArt, 102, 126);
    }
    this.drawHudBars();
  }

  private onArenaTouchStart(e: { getUILocation?: () => { x: number; y: number } }): void {
    if (!this.running) return;
    this.dragging = true;
    this.updateDragFromEvent(e);
  }

  private onArenaTouchMove(e: { getUILocation?: () => { x: number; y: number } }): void {
    if (!this.running || !this.dragging) return;
    this.updateDragFromEvent(e);
  }

  private onArenaTouchEnd(): void {
    this.dragging = false;
  }

  private updateDragFromEvent(e: { getUILocation?: () => { x: number; y: number } }): void {
    const ui = this.arenaNode?.getComponent(UITransform);
    const loc = e.getUILocation?.();
    if (!ui || !loc) return;
    const local = (ui as unknown as { convertToNodeSpaceAR?: (p: { x: number; y: number; z: number }) => { x: number; y: number } })
      .convertToNodeSpaceAR?.({ x: loc.x, y: loc.y, z: 0 });
    if (local) {
      this.dragTargetX = Math.max(-285, Math.min(285, local.x));
      this.dragTargetY = Math.max(-300, Math.min(120, local.y));
    }
  }

  private spawnBullet(opts: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    fromPlayer: boolean;
    damage: number;
    art: string;
    size: number;
    life: number;
  }): void {
    if (!this.fxLayer) return;
    const node = new Node('Proj');
    node.layer = this.fxLayer.layer;
    node.setPosition(opts.x, opts.y, 0);
    setCustomSprite(node, opts.art, opts.size, opts.size);
    const deg = (Math.atan2(opts.vy, opts.vx) * 180) / Math.PI - 90;
    (node as unknown as { setRotationFromEuler?: (x: number, y: number, z: number) => void }).setRotationFromEuler?.(0, 0, deg);
    this.fxLayer.addChild(node);
    this.bullets.push({
      node,
      x: opts.x,
      y: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      fromPlayer: opts.fromPlayer,
      damage: opts.damage,
      life: opts.life,
    });
  }

  private triggerDash(): void {
    if (!this.running || this.dashCd > 0) return;
    this.dashCd = 2.6;
    this.heroInvuln = 0.65;
    GuqinAudio.playGuqin(4);
    const dx = this.dragTargetX - this.heroX;
    const dy = this.dragTargetY - this.heroY;
    const len = Math.hypot(dx, dy);
    if (len > 10) {
      this.heroX = Math.max(-285, Math.min(285, this.heroX + (dx / len) * 120));
      this.heroY = Math.max(-300, Math.min(120, this.heroY + (dy / len) * 120));
    } else {
      this.heroX = Math.max(-285, Math.min(285, this.heroX + (this.heroX > 0 ? -120 : 120)));
    }
    this.swordIntent = Math.min(100, this.swordIntent + 12);
  }

  private triggerUltimate(): void {
    if (!this.running || this.swordIntent < 100) return;
    this.swordIntent = 0;
    this.heroInvuln = Math.max(this.heroInvuln, 0.9);
    this.shakeTimer = 0.38;
    GuqinAudio.playBell(true);

    for (const b of this.bullets) {
      if (!b.fromPlayer && b.node?.isValid) b.node.destroy();
    }
    this.bullets = this.bullets.filter(b => b.fromPlayer);
    for (const w of this.warns) if (w.node?.isValid) w.node.destroy();
    this.warns = [];

    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16;
      const sx = this.heroX + Math.cos(ang) * 44;
      const sy = this.heroY + Math.sin(ang) * 44;
      const dx = this.bossX - sx;
      const dy = this.bossY - sy;
      const dist = Math.max(1, Math.hypot(dx, dy));
      this.spawnBullet({
        x: sx,
        y: sy,
        vx: (dx / dist) * 620,
        vy: (dy / dist) * 620,
        fromPlayer: true,
        damage: 10,
        art: ART_132.vfx.swordSlash,
        size: 44,
        life: 1.6,
      });
    }
  }

  private spawnFloatDmg(x: number, y: number, dmg: number, crit: boolean): void {
    if (!this.dmgLayer || this.floats.length >= 10) return;
    const node = new Node('DmgNum');
    node.layer = this.dmgLayer.layer;
    node.addComponent(UITransform).setContentSize(120, 32);
    const jx = x + (Math.random() - 0.5) * 44;
    const jy = y + 36 + (Math.random() - 0.5) * 18;
    node.setPosition(jx, jy, 0);
    const lbl = node.addComponent(Label);
    lbl.string = crit ? `暴击 -${dmg}` : `-${dmg}`;
    lbl.fontSize = crit ? 22 : 17;
    lbl.color = crit ? new Color().fromHEX(PACK_COLORS.GOLD) : new Color().fromHEX(PACK_COLORS.WHITE_INK);
    XianxiaFontManager.applyToLabel(lbl);
    this.dmgLayer.addChild(node);
    this.floats.push({ node, t: 0, dur: 0.65, startY: jy });
  }

  update(dt: number): void {
    if (!this.node.active || !this.running) return;
    const step = Math.min(dt, 0.05);
    this.elapsed += step;
    if (this.heroInvuln > 0) this.heroInvuln = Math.max(0, this.heroInvuln - step);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - step);
    if (this.bossHitFlash > 0) this.bossHitFlash = Math.max(0, this.bossHitFlash - step);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - step);

    if (this.autoPilot) {
      let avoidX = 0;
      let avoidY = 0;
      for (const b of this.bullets) {
        if (b.fromPlayer) continue;
        const d = Math.hypot(this.heroX - b.x, this.heroY - b.y);
        if (d < 125 && d > 1) {
          avoidX += ((this.heroX - b.x) / d) * 280;
          avoidY += ((this.heroY - b.y) / d) * 280;
        }
      }
      const targetX = Math.sin(this.elapsed * 1.4) * 190 + avoidX;
      const targetY = -180 + Math.cos(this.elapsed * 1.1) * 60 + avoidY;
      this.heroX += Math.max(-280 * step, Math.min(280 * step, targetX - this.heroX));
      this.heroY += Math.max(-280 * step, Math.min(280 * step, targetY - this.heroY));
      if (this.swordIntent >= 100) this.triggerUltimate();
    } else {
      let kx = 0;
      let ky = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.keys.has('a')) kx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.keys.has('d')) kx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.keys.has('w')) ky += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.keys.has('s')) ky -= 1;
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        this.heroX += (kx / len) * 340 * step;
        this.heroY += (ky / len) * 340 * step;
      } else if (this.dragging) {
        const dx = this.dragTargetX - this.heroX;
        const dy = this.dragTargetY - this.heroY;
        this.heroX += dx * Math.min(1, step * 14);
        this.heroY += dy * Math.min(1, step * 14);
      }
    }
    this.heroX = Math.max(-285, Math.min(285, this.heroX));
    this.heroY = Math.max(-300, Math.min(120, this.heroY));

    this.fireCd -= step;
    if (this.fireCd <= 0) {
      this.fireCd = 0.26;
      const dx = this.bossX - this.heroX;
      const dy = this.bossY - this.heroY;
      const baseAng = Math.atan2(dy, dx);
      for (const spread of [-0.08, 0.08]) {
        const a = baseAng + spread;
        this.spawnBullet({
          x: this.heroX,
          y: this.heroY + 24,
          vx: Math.cos(a) * 560,
          vy: Math.sin(a) * 560,
          fromPlayer: true,
          damage: 7,
          art: ART_132.vfx.swordSlash,
          size: 36,
          life: 1.5,
        });
      }
    }

    this.bossX += this.bossVx * step;
    if (this.bossX > 220) { this.bossX = 220; this.bossVx = -Math.abs(this.bossVx); }
    if (this.bossX < -220) { this.bossX = -220; this.bossVx = Math.abs(this.bossVx); }
    this.bossY = 205 + Math.sin(this.elapsed * 2.1) * 26;

    this.bossSkillCd -= step;
    if (this.bossSkillCd <= 0) {
      this.bossSkillCd = 1.45;
      const pat = this.bossPatternIdx % 3;
      this.bossPatternIdx++;
      const aimAng = Math.atan2(this.heroY - this.bossY, this.heroX - this.bossX);
      if (pat === 0) {
        for (let i = -2; i <= 2; i++) {
          const a = aimAng + i * 0.24;
          this.spawnBullet({
            x: this.bossX,
            y: this.bossY - 24,
            vx: Math.cos(a) * 235,
            vy: Math.sin(a) * 235,
            fromPlayer: false,
            damage: 13,
            art: ART_132.vfx.demonClaw,
            size: 36,
            life: 3.4,
          });
        }
      } else if (pat === 1) {
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * 2 * i) / 8 + this.elapsed;
          this.spawnBullet({
            x: this.bossX,
            y: this.bossY,
            vx: Math.cos(a) * 195,
            vy: Math.sin(a) * 195,
            fromPlayer: false,
            damage: 11,
            art: ART_132.vfx.demonClaw,
            size: 34,
            life: 3.6,
          });
        }
      } else if (this.fxLayer) {
        const wNode = new Node('WarnZone');
        wNode.layer = this.fxLayer.layer;
        wNode.setPosition(this.heroX, this.heroY, 0);
        setCustomSprite(wNode, ART_132.vfx.lightningBolt, 128, 220, '#FFFFFF', 225);
        this.fxLayer.addChild(wNode);
        this.warns.push({
          node: wNode,
          x: this.heroX,
          y: this.heroY,
          radius: 72,
          t: 0,
          dur: 0.95,
          damage: 20,
        });
      }
    }

    const nextBullets: Bullet[] = [];
    for (const b of this.bullets) {
      b.x += b.vx * step;
      b.y += b.vy * step;
      b.life -= step;
      if (b.life <= 0 || Math.abs(b.x) > this.arenaW / 2 + 20 || Math.abs(b.y) > this.arenaH / 2 + 20) {
        if (b.node?.isValid) b.node.destroy();
        continue;
      }
      if (b.node?.isValid) b.node.setPosition(b.x, b.y, 0);

      if (b.fromPlayer) {
        if (Math.hypot(b.x - this.bossX, b.y - this.bossY) < 58) {
          const isCrit = b.damage >= 9 || Math.random() < 0.22;
          const dealt = isCrit ? Math.round(b.damage * 1.5) : b.damage;
          this.bossHp = Math.max(0, this.bossHp - dealt);
          this.bossHitFlash = 0.12;
          this.swordIntent = Math.min(100, this.swordIntent + 2.4);
          if (isCrit || Math.random() < 0.45) this.spawnFloatDmg(b.x, b.y, dealt, isCrit);
          if (b.node?.isValid) b.node.destroy();
          continue;
        }
      } else {
        if (Math.hypot(b.x - this.heroX, b.y - this.heroY) < 28) {
          if (this.heroInvuln <= 0) {
            this.heroHp = Math.max(0, this.heroHp - b.damage);
            this.heroInvuln = 0.45;
            this.shakeTimer = 0.18;
          }
          if (b.node?.isValid) b.node.destroy();
          continue;
        }
      }
      nextBullets.push(b);
    }
    this.bullets = nextBullets;

    const nextWarns: WarnZone[] = [];
    for (const w of this.warns) {
      w.t += step;
      const sc = 0.55 + 0.55 * (w.t / w.dur);
      if (w.node?.isValid) w.node.setScale(sc, sc, 1);
      if (w.t >= w.dur) {
        if (this.heroInvuln <= 0 && Math.hypot(this.heroX - w.x, this.heroY - w.y) < w.radius) {
          this.heroHp = Math.max(0, this.heroHp - w.damage);
          this.heroInvuln = 0.5;
          this.shakeTimer = 0.22;
        }
        if (w.node?.isValid) w.node.destroy();
        continue;
      }
      nextWarns.push(w);
    }
    this.warns = nextWarns;

    this.floats = this.floats.filter(f => {
      f.t += step;
      if (!f.node?.isValid) return false;
      if (f.t >= f.dur) {
        f.node.destroy();
        return false;
      }
      const p = f.node.getPosition();
      f.node.setPosition(p.x, f.startY + f.t * 68, 0);
      return true;
    });

    const sx = this.shakeTimer > 0 ? Math.sin(this.elapsed * 65) * 6 : 0;
    const sy = this.shakeTimer > 0 ? Math.cos(this.elapsed * 58) * 5 : 0;
    if (this.arenaNode) this.arenaNode.setPosition(sx, 62 + sy, 0);
    if (this.heroNode) {
      const bob = Math.sin(this.elapsed * 4.5) * 3;
      this.heroNode.setPosition(this.heroX, this.heroY + bob, 0);
      const sc = 1 + Math.sin(this.elapsed * 3.2) * 0.02;
      this.heroNode.setScale(sc, sc, 1);
    }
    if (this.heroAuraNode) {
      this.heroAuraNode.setPosition(this.heroX, this.heroY - 12, 0);
      (this.heroAuraNode as unknown as { setRotationFromEuler?: (x: number, y: number, z: number) => void }).setRotationFromEuler?.(0, 0, this.elapsed * 45);
      const auraSp = this.heroAuraNode.getComponent(Sprite);
      if (auraSp) {
        auraSp.color = this.heroInvuln > 0 ? new Color(240, 210, 120, 235) : new Color(255, 255, 255, 165);
      }
    }
    if (this.bossNode) {
      const hitJitter = this.bossHitFlash > 0 ? Math.sin(this.elapsed * 90) * 6 : 0;
      this.bossNode.setPosition(this.bossX + hitJitter, this.bossY, 0);
      const bSp = this.bossNode.getComponent(Sprite);
      if (bSp) {
        bSp.color = this.bossHitFlash > 0 ? new Color(255, 165, 148, 255) : new Color(255, 255, 255, 255);
      }
    }

    this.drawHudBars();

    if (this.bossHp <= 0 && !this.finished) {
      this.finishBattle(true);
    } else if (this.heroHp <= 0 && !this.finished) {
      this.finishBattle(false);
    }
  }

  private drawHudBars(): void {
    const syncBar = (fill: Node | null, maxW: number, h: number, centerX: number, y: number, ratio: number): void => {
      if (!fill?.isValid) return;
      const c = Math.max(0.04, Math.min(1, ratio));
      const w = Math.round(maxW * c);
      fill.getComponent(UITransform)?.setContentSize(w, h);
      fill.setPosition(centerX - (maxW - w) / 2, y, 0);
    };

    const bRatio = this.bossHp / Math.max(1, this.bossMaxHp);
    const hRatio = this.heroHp / Math.max(1, this.heroMaxHp);
    syncBar(this.bossHpFill, 404, 14, -74, -12, bRatio);
    syncBar(this.heroHpFill, 268, 12, -182, 22, hRatio);
    syncBar(this.intentFill, 268, 10, -182, -38, this.swordIntent / 100);

    if (this.bossHpText) this.bossHpText.string = `妖兽气血 ${Math.ceil(this.bossHp)} / ${this.bossMaxHp}`;
    if (this.heroHpText) this.heroHpText.string = `道体气血 ${Math.ceil(this.heroHp)} / ${this.heroMaxHp}`;
    if (this.dashBtnLabel) {
      this.dashBtnLabel.string = this.dashCd > 0 ? `冷却 ${this.dashCd.toFixed(1)}s` : '御风闪避';
    }
    if (this.ultBtnLabel) {
      this.ultBtnLabel.string = this.swordIntent >= 100 ? '万剑归宗\n【可释放】' : `万剑归宗\n${Math.floor(this.swordIntent)}%`;
    }
    if (this.ultBtnSprite) {
      this.ultBtnSprite.color = this.swordIntent >= 100 ? new Color(255, 255, 255, 255) : new Color(185, 175, 165, 220);
    }
  }

  private finishBattle(victory: boolean): void {
    this.running = false;
    this.finished = true;
    GuqinAudio.playBell(victory);
    const msg = victory
      ? (this.req?.onVictory() ?? '斩杀妖兽，大获全胜！')
      : (this.req?.onDefeat?.() ?? '气血耗尽，暂避锋芒。可利用「御风闪避」与走位躲开弹幕后再战！');
    if (this.resultTitle) {
      this.resultTitle.string = victory ? '御剑斩妖 · 大捷！' : '气机受损 · 暂退';
      this.resultTitle.color = new Color().fromHEX(victory ? PACK_COLORS.CINNABAR : PACK_COLORS.INK_SUB);
    }
    if (this.resultBody) this.resultBody.string = msg;
    if (this.resultOverlay) {
      this.resultOverlay.active = true;
      InkMotion.fadeIn(this.resultOverlay, 0.2);
    }
  }
}
