import {
  _decorator,
  Button,
  Color,
  Component,
  Graphics,
  Label,
  Node,
  Sprite,
  UITransform,
} from 'cc';
import { ART_SCENES } from '../core/ArtRegistry';
import { ART_PATHS } from '../data/AssetPaths';
import { BEAST_BY_ID, BEASTS, BeastDefinition } from '../data/PetData';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameEngine } from '../core/GameEngine';
import { CocosArtLoader } from './CocosArtLoader';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import {
  createLabelNode,
  createPillButton,
  drawCardBox,
  resolveItemSpritePath,
  setCustomSprite,
  setSubOverlayOpen,
} from './SubViewKit';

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
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  fromPlayer: boolean;
  damage: number;
  color: Color;
  life: number;
  pierce?: boolean;
}

interface WarnZone {
  x: number;
  y: number;
  radius: number;
  t: number;
  dur: number;
  damage: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  dur: number;
  color: Color;
  size: number;
}

interface RingVfx {
  x: number;
  y: number;
  t: number;
  dur: number;
  maxR: number;
  color: Color;
}

interface FloatDmg {
  node: Node;
  t: number;
  dur: number;
  startY: number;
}

/**
 * 全屏实时可操作「御剑斩妖」弹幕走位实战舞台：
 * - 手机单指拖动 / 电脑鼠标按住拖动 或 WASD/方向键 自由御剑走位
 * - 主角自动发射青玉飞剑；妖兽发射扇形妖风弹幕、追踪血珠与红色预警扑击圈
 * - 闪避与命中积攒「剑意」，满值释放「万剑归宗」全屏清弹幕 + 18 道鎏金剑雨
 * - 支持「御风闪避」短暂无敌冲刺，亦支持一键切换「托管御剑」轻松刷怪
 * - 操作风骚可越级反杀（战力达标 55% 即可凭操作斩杀！）
 */
@ccclass('ActionBattleModal')
export class ActionBattleModal extends Component {
  private static active: ActionBattleModal | null = null;

  private req: ActionBattleRequest | null = null;
  private built = false;
  private running = false;
  private finished = false;
  private autoPilot = false;

  // 战场逻辑尺寸（中心为 0,0）
  private readonly arenaW = 664;
  private readonly arenaH = 700;

  // 角色与妖兽实时状态
  private heroX = 0;
  private heroY = -210;
  private heroHp = 100;
  private heroMaxHp = 100;
  private heroInvuln = 0;
  private dashCd = 0;
  private swordIntent = 35; // 0..100 剑意，满 100 放万剑归宗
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
  private ultFlashTimer = 0;

  // 输入状态（触摸拖动 + 键盘 WASD）
  private dragging = false;
  private dragTargetX = 0;
  private dragTargetY = -210;
  private keys = new Set<string>();
  private keyDownListener: ((e: { code?: string; key?: string }) => void) | null = null;
  private keyUpListener: ((e: { code?: string; key?: string }) => void) | null = null;

  private bullets: Bullet[] = [];
  private warns: WarnZone[] = [];
  private sparks: Spark[] = [];
  private rings: RingVfx[] = [];
  private floats: FloatDmg[] = [];
  private dmgLayer: Node | null = null;

  // UI 节点引用
  private arenaNode: Node | null = null;
  private arenaBgSprite: Sprite | null = null;
  private fxGfx: Graphics | null = null;
  private heroNode: Node | null = null;
  private bossNode: Node | null = null;
  private titleLabel: Label | null = null;
  private bossHpGfx: Graphics | null = null;
  private heroHpGfx: Graphics | null = null;
  private intentGfx: Graphics | null = null;
  private bossHpText: Label | null = null;
  private heroHpText: Label | null = null;
  private ultBtnLabel: Label | null = null;
  private ultBtnBg: Graphics | null = null;
  private dashBtnLabel: Label | null = null;
  private autoBtnLabel: Label | null = null;
  private resultOverlay: Node | null = null;
  private resultTitle: Label | null = null;
  private resultBody: Label | null = null;

  public static open(parentNode: Node, request: ActionBattleRequest): void {
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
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
    setSubOverlayOpen('action_battle', false);
    this.node.active = false;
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

    // 1. 全屏深墨底遮罩
    const mask = new Node('BattleMask');
    mask.layer = this.node.layer;
    mask.addComponent(UITransform).setContentSize(750, 1520);
    const mg = mask.addComponent(Graphics);
    mg.fillColor = new Color(18, 16, 14, 212);
    mg.roundRect(-375, -760, 750, 1520, 0);
    mg.fill();
    mask.addComponent(Button);
    this.node.addChild(mask);

    // 2. 顶部深墨鎏金战况栏（妖兽名 + 妖兽血条 + 托管切换 + 撤退按钮）
    const topBar = new Node('BattleTopBar');
    topBar.layer = this.node.layer;
    topBar.addComponent(UITransform).setContentSize(692, 118);
    topBar.setPosition(0, 488, 0);
    drawCardBox(topBar.addComponent(Graphics), 692, 118, {
      radius: 16,
      fillHex: '#2C231C',
      fillAlpha: 248,
      borderHex: '#C9A462',
      borderAlpha: 230,
      lineWidth: 1.8,
    });
    this.node.addChild(topBar);

    this.titleLabel = createLabelNode(topBar, 'Title', '云渊斗法', {
      x: -74,
      y: 30,
      w: 440,
      h: 32,
      fontSize: 22,
      colorHex: '#FAF4E4',
    });

    const bHpNode = new Node('BossHpBar');
    bHpNode.layer = topBar.layer;
    bHpNode.addComponent(UITransform).setContentSize(420, 20);
    bHpNode.setPosition(-74, -14, 0);
    this.bossHpGfx = bHpNode.addComponent(Graphics);
    topBar.addChild(bHpNode);

    this.bossHpText = createLabelNode(topBar, 'BossHpText', '100%', {
      x: -74,
      y: -38,
      w: 420,
      h: 22,
      fontSize: 14,
      colorHex: '#E0C79A',
    });

    const autoBtn = createPillButton(topBar, 'BtnAutoPilot', '托管:关', {
      x: 190,
      y: 24,
      w: 112,
      h: 38,
      fontSize: 15,
      fillHex: '#3D4C4A',
      borderHex: '#C9A462',
      onClick: () => {
        this.autoPilot = !this.autoPilot;
        if (this.autoBtnLabel) this.autoBtnLabel.string = this.autoPilot ? '托管:开' : '托管:关';
      },
    });
    this.autoBtnLabel = autoBtn.label;

    createPillButton(topBar, 'BtnRetreat', '撤退', {
      x: 294,
      y: 24,
      w: 76,
      h: 38,
      fontSize: 15,
      fillHex: '#8E2D26',
      borderHex: '#DFBC78',
      onClick: () => this.close(),
    });

    // 3. 中央可操控水墨实战战场（664×700，铺设真实山水/镇妖塔水墨画卷底图 + 暗金阵纹氛围罩）
    const arena = new Node('BattleArena');
    arena.layer = this.node.layer;
    const arenaUi = arena.addComponent(UITransform);
    arenaUi.setContentSize(this.arenaW, this.arenaH);
    arena.setPosition(0, 62, 0);
    this.node.addChild(arena);
    this.arenaNode = arena;

    // 真实水墨场景底图（随镇妖塔/秘境自动切换）
    const bgImgNode = new Node('ArenaSceneBg');
    bgImgNode.layer = arena.layer;
    bgImgNode.addComponent(UITransform).setContentSize(this.arenaW - 4, this.arenaH - 4);
    const bgSp = bgImgNode.addComponent(Sprite);
    bgSp.type = Sprite.Type.SIMPLE;
    const sizeModeEnumBg = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
    if (sizeModeEnumBg?.CUSTOM !== undefined) {
      (bgSp as unknown as { sizeMode?: number }).sizeMode = sizeModeEnumBg.CUSTOM;
    }
    bgSp.color = new Color(224, 218, 206, 255);
    arena.addChild(bgImgNode);
    this.arenaBgSprite = bgSp;

    // 暗墨氛围压暗罩 + 鎏金战台边框 + 淡淡八卦法阵
    const frameNode = new Node('ArenaFrameOverlay');
    frameNode.layer = arena.layer;
    frameNode.addComponent(UITransform).setContentSize(this.arenaW, this.arenaH);
    const ag = frameNode.addComponent(Graphics);
    ag.fillColor = new Color(22, 24, 28, 92);
    ag.roundRect(-this.arenaW / 2 + 2, -this.arenaH / 2 + 2, this.arenaW - 4, this.arenaH - 4, 16);
    ag.fill();
    ag.strokeColor = new Color(214, 178, 112, 110);
    ag.lineWidth = 1.4;
    ag.circle(0, 0, 140);
    ag.circle(0, 0, 246);
    ag.stroke();
    ag.strokeColor = new Color(204, 168, 102, 235);
    ag.lineWidth = 2.6;
    ag.roundRect(-this.arenaW / 2 + 1, -this.arenaH / 2 + 1, this.arenaW - 2, this.arenaH - 2, 17);
    ag.stroke();
    arena.addChild(frameNode);

    // 战场触摸/鼠标拖动监听
    arena.on('touch-start', this.onArenaTouchStart, this);
    arena.on('touch-move', this.onArenaTouchMove, this);
    arena.on('touch-end', this.onArenaTouchEnd, this);
    arena.on('touch-cancel', this.onArenaTouchEnd, this);

    // 妖兽节点
    this.bossNode = new Node('BossActor');
    this.bossNode.layer = arena.layer;
    this.bossNode.setPosition(0, 210, 0);
    setCustomSprite(this.bossNode, resolveItemSpritePath('wolf'), 148, 148);
    arena.addChild(this.bossNode);

    // 主角剑修节点
    this.heroNode = new Node('HeroActor');
    this.heroNode.layer = arena.layer;
    this.heroNode.setPosition(0, -210, 0);
    const hUi = this.heroNode.addComponent(UITransform);
    hUi.setContentSize(96, 124);
    const hSp = this.heroNode.addComponent(Sprite);
    hSp.type = Sprite.Type.SIMPLE;
    const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
    if (sizeModeEnum?.CUSTOM !== undefined) {
      (hSp as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
    }
    arena.addChild(this.heroNode);

    // 顶层弹幕、预警圈、剑气特效画布
    const fxNode = new Node('BattleFxCanvas');
    fxNode.layer = arena.layer;
    fxNode.addComponent(UITransform).setContentSize(this.arenaW, this.arenaH);
    this.fxGfx = fxNode.addComponent(Graphics);
    arena.addChild(fxNode);

    // 伤害飘字层
    this.dmgLayer = new Node('BattleDmgLayer');
    this.dmgLayer.layer = arena.layer;
    this.dmgLayer.addComponent(UITransform).setContentSize(this.arenaW, this.arenaH);
    arena.addChild(this.dmgLayer);

    // 4. 底部操作栏（主角气血条 + 剑意槽 +「御风闪避」+「万剑归宗」大招）
    const ctrl = new Node('BattleCtrlBar');
    ctrl.layer = this.node.layer;
    ctrl.addComponent(UITransform).setContentSize(692, 184);
    ctrl.setPosition(0, -400, 0);
    drawCardBox(ctrl.addComponent(Graphics), 692, 184, {
      radius: 16,
      fillHex: '#2C231C',
      fillAlpha: 248,
      borderHex: '#C9A462',
      borderAlpha: 225,
      lineWidth: 1.8,
    });
    this.node.addChild(ctrl);

    createLabelNode(ctrl, 'CtrlHint', '按住战场拖动 / WASD 御剑走位躲避红圈与弹幕 · 空格释放万剑归宗', {
      y: 66,
      w: 650,
      h: 24,
      fontSize: 14,
      colorHex: '#DFCAA0',
    });

    const hHpNode = new Node('HeroHpBar');
    hHpNode.layer = ctrl.layer;
    hHpNode.addComponent(UITransform).setContentSize(280, 18);
    hHpNode.setPosition(-182, 22, 0);
    this.heroHpGfx = hHpNode.addComponent(Graphics);
    ctrl.addChild(hHpNode);

    this.heroHpText = createLabelNode(ctrl, 'HeroHpTxt', '气血 100%', {
      x: -182,
      y: -4,
      w: 280,
      h: 22,
      fontSize: 14,
      colorHex: '#A7DEC8',
    });

    const intNode = new Node('IntentBar');
    intNode.layer = ctrl.layer;
    intNode.addComponent(UITransform).setContentSize(280, 16);
    intNode.setPosition(-182, -38, 0);
    this.intentGfx = intNode.addComponent(Graphics);
    ctrl.addChild(intNode);

    createLabelNode(ctrl, 'IntentLabel', '剑意槽（满 100% 可清屏万剑归宗）', {
      x: -182,
      y: -62,
      w: 280,
      h: 20,
      fontSize: 13,
      colorHex: '#E5C67E',
    });

    const dashBtn = createPillButton(ctrl, 'BtnDash', '御风闪避', {
      x: 78,
      y: -16,
      w: 148,
      h: 64,
      fontSize: 19,
      fillHex: '#2B6E6E',
      borderHex: '#C9A462',
      onClick: () => this.triggerDash(),
    });
    this.dashBtnLabel = dashBtn.label;

    const ultBtn = createPillButton(ctrl, 'BtnUlt', '万剑归宗\n35%', {
      x: 246,
      y: -16,
      w: 158,
      h: 64,
      fontSize: 18,
      fillHex: '#A62D26',
      borderHex: '#F0C878',
      onClick: () => this.triggerUltimate(),
    });
    this.ultBtnLabel = ultBtn.label;
    this.ultBtnBg = ultBtn.bg;

    // 5. 战后结算浮层
    const res = new Node('BattleResultOverlay');
    res.layer = this.node.layer;
    res.addComponent(UITransform).setContentSize(560, 340);
    res.setPosition(0, 40, 0);
    drawCardBox(res.addComponent(Graphics), 560, 340, {
      radius: 18,
      fillHex: '#FCF7EA',
      fillAlpha: 254,
      borderHex: '#C9A462',
      lineWidth: 2.2,
    });
    this.resultTitle = createLabelNode(res, 'ResTitle', '斩妖大捷！', {
      y: 112,
      w: 480,
      h: 40,
      fontSize: 28,
      colorHex: THEME_COLORS.CINNABAR,
    });
    this.resultBody = createLabelNode(res, 'ResBody', '', {
      y: 18,
      w: 480,
      h: 120,
      fontSize: 17,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });
    createPillButton(res, 'BtnResAgain', '再战一场', {
      x: -112,
      y: -108,
      w: 184,
      h: 48,
      fontSize: 18,
      fillHex: '#2B6E6E',
      borderHex: '#C9A462',
      onClick: () => this.startBattle(),
    });
    createPillButton(res, 'BtnResExit', '收剑离开', {
      x: 112,
      y: -108,
      w: 184,
      h: 48,
      fontSize: 18,
      fillHex: '#A62D26',
      borderHex: '#DFBC78',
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

    const myPow = Math.max(100, engine.getTotalPower());
    const foePow = Math.max(100, req.enemyPower);
    const ratio = myPow / foePow;

    // 战力比影响双方血量与输出：操作风骚时即使 0.55x 战力也能越级反杀！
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
    this.ultFlashTimer = 0;
    this.bullets = [];
    this.warns = [];
    this.sparks = [];
    this.rings = [];
    for (const f of this.floats) if (f.node?.isValid) f.node.destroy();
    this.floats = [];
    this.running = true;
    this.finished = false;

    if (this.resultOverlay) this.resultOverlay.active = false;

    if (this.arenaBgSprite) {
      const bgKey = req.title.includes('镇妖塔') ? ART_SCENES.demonTower : ART_SCENES.exploreSecretRealm;
      void CocosArtLoader.shared.apply(this.arenaBgSprite, bgKey);
    }

    const beast: BeastDefinition = BEAST_BY_ID[req.beastId] ?? BEASTS[0];
    if (this.titleLabel) {
      this.titleLabel.string = `${req.title} · ${beast.name}（战力 ${GameEngine.formatNumber(foePow)}）`;
    }
    if (this.bossNode) {
      setCustomSprite(this.bossNode, resolveItemSpritePath(beast.id), 138, 138);
    }
    if (this.heroNode) {
      const sp = this.heroNode.getComponent(Sprite);
      const artKey = engine.state.sex === 'f' ? ART_PATHS.ROLE_FEMALE : ART_PATHS.ROLE_MALE;
      if (sp) void CocosArtLoader.shared.apply(sp, artKey);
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

  private triggerDash(): void {
    if (!this.running || this.dashCd > 0) return;
    this.dashCd = 2.6;
    this.heroInvuln = 0.65;
    GuqinAudio.playGuqin(4);
    // 冲刺远离最近的敌方弹幕或向当前移动方向位移
    const dx = this.dragTargetX - this.heroX;
    const dy = this.dragTargetY - this.heroY;
    const len = Math.hypot(dx, dy);
    if (len > 10) {
      this.heroX = Math.max(-285, Math.min(285, this.heroX + (dx / len) * 120));
      this.heroY = Math.max(-300, Math.min(120, this.heroY + (dy / len) * 120));
    } else {
      this.heroX = Math.max(-285, Math.min(285, this.heroX + (this.heroX > 0 ? -120 : 120)));
    }
    this.spawnBurst(this.heroX, this.heroY, new Color(80, 224, 210, 255), 14);
    this.rings.push({ x: this.heroX, y: this.heroY, t: 0, dur: 0.36, maxR: 78, color: new Color(96, 232, 218, 255) });
    this.swordIntent = Math.min(100, this.swordIntent + 12);
  }

  private triggerUltimate(): void {
    if (!this.running || this.swordIntent < 100) return;
    this.swordIntent = 0;
    this.heroInvuln = Math.max(this.heroInvuln, 0.9);
    this.shakeTimer = 0.38;
    this.ultFlashTimer = 0.42;
    GuqinAudio.playBell(true);
    this.rings.push({ x: this.heroX, y: this.heroY, t: 0, dur: 0.55, maxR: 320, color: new Color(246, 206, 98, 255) });

    // 清空场上所有敌方弹幕（转化为金色剑意火花！）
    for (const b of this.bullets) {
      if (!b.fromPlayer) this.spawnBurst(b.x, b.y, new Color(235, 192, 92, 255), 4);
    }
    this.bullets = this.bullets.filter(b => b.fromPlayer);
    this.warns = [];

    // 召唤 18 道鎏金飞剑齐射妖兽！
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18;
      const sx = this.heroX + Math.cos(ang) * 44;
      const sy = this.heroY + Math.sin(ang) * 44;
      const dx = this.bossX - sx;
      const dy = this.bossY - sy;
      const dist = Math.max(1, Math.hypot(dx, dy));
      this.bullets.push({
        x: sx,
        y: sy,
        vx: (dx / dist) * 620,
        vy: (dy / dist) * 620,
        radius: 9,
        fromPlayer: true,
        damage: 9,
        color: new Color(238, 188, 72, 255),
        life: 1.6,
      });
    }
  }

  private spawnBurst(x: number, y: number, color: Color, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 160;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        t: 0,
        dur: 0.35 + Math.random() * 0.25,
        color,
        size: 3 + Math.random() * 4,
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
    lbl.color = crit ? new Color(255, 224, 112, 255) : new Color(250, 246, 232, 255);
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
    if (this.ultFlashTimer > 0) this.ultFlashTimer = Math.max(0, this.ultFlashTimer - step);

    // 1. 主角走位（托管 / 键盘 WASD / 触摸鼠标拖动）
    if (this.autoPilot) {
      // 智能走位：躲避最近弹幕，同时绕妖兽盘旋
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

    // 2. 主角自动发射青玉飞剑
    this.fireCd -= step;
    if (this.fireCd <= 0) {
      this.fireCd = 0.24;
      const dx = this.bossX - this.heroX;
      const dy = this.bossY - this.heroY;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const baseAng = Math.atan2(dy, dx);
      for (const spread of [-0.08, 0.08]) {
        const a = baseAng + spread;
        this.bullets.push({
          x: this.heroX,
          y: this.heroY + 22,
          vx: Math.cos(a) * 560,
          vy: Math.sin(a) * 560,
          radius: 7,
          fromPlayer: true,
          damage: 7,
          color: new Color(38, 152, 146, 255),
          life: 1.5,
        });
      }
      void dist;
    }

    // 3. 妖兽巡游与三段轮换弹幕技能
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
        // 五道扇形妖风弹幕
        for (let i = -2; i <= 2; i++) {
          const a = aimAng + i * 0.24;
          this.bullets.push({
            x: this.bossX,
            y: this.bossY - 24,
            vx: Math.cos(a) * 235,
            vy: Math.sin(a) * 235,
            radius: 10,
            fromPlayer: false,
            damage: 13,
            color: new Color(188, 52, 46, 255),
            life: 3.4,
          });
        }
      } else if (pat === 1) {
        // 环状八方妖火
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * 2 * i) / 8 + this.elapsed;
          this.bullets.push({
            x: this.bossX,
            y: this.bossY,
            vx: Math.cos(a) * 195,
            vy: Math.sin(a) * 195,
            radius: 9,
            fromPlayer: false,
            damage: 11,
            color: new Color(152, 58, 128, 255),
            life: 3.6,
          });
        }
      } else {
        // 主角脚下红色蓄力妖雷预警圈（走开即无伤）
        this.warns.push({
          x: this.heroX,
          y: this.heroY,
          radius: 72,
          t: 0,
          dur: 0.95,
          damage: 20,
        });
      }
    }

    // 4. 更新弹幕与碰撞检测
    const nextBullets: Bullet[] = [];
    for (const b of this.bullets) {
      b.x += b.vx * step;
      b.y += b.vy * step;
      b.life -= step;
      if (b.life <= 0 || Math.abs(b.x) > this.arenaW / 2 + 20 || Math.abs(b.y) > this.arenaH / 2 + 20) continue;

      if (b.fromPlayer) {
        if (Math.hypot(b.x - this.bossX, b.y - this.bossY) < 58) {
          const isCrit = b.damage >= 9 || Math.random() < 0.22;
          const dealt = isCrit ? Math.round(b.damage * 1.5) : b.damage;
          this.bossHp = Math.max(0, this.bossHp - dealt);
          this.bossHitFlash = 0.12;
          this.swordIntent = Math.min(100, this.swordIntent + 2.4);
          this.spawnBurst(b.x, b.y, b.color, isCrit ? 6 : 3);
          if (isCrit) {
            this.rings.push({ x: b.x, y: b.y, t: 0, dur: 0.28, maxR: 48, color: new Color(246, 206, 98, 255) });
          }
          if (isCrit || Math.random() < 0.45) {
            this.spawnFloatDmg(b.x, b.y, dealt, isCrit);
          }
          continue;
        }
      } else {
        if (Math.hypot(b.x - this.heroX, b.y - this.heroY) < 28) {
          if (this.heroInvuln <= 0) {
            this.heroHp = Math.max(0, this.heroHp - b.damage);
            this.heroInvuln = 0.45;
            this.shakeTimer = 0.18;
            this.spawnBurst(this.heroX, this.heroY, new Color(210, 48, 42, 255), 8);
          }
          continue;
        }
      }
      nextBullets.push(b);
    }
    this.bullets = nextBullets;

    // 5. 更新预警妖雷圈
    const nextWarns: WarnZone[] = [];
    for (const w of this.warns) {
      w.t += step;
      if (w.t >= w.dur) {
        this.spawnBurst(w.x, w.y, new Color(196, 54, 42, 255), 14);
        if (this.heroInvuln <= 0 && Math.hypot(this.heroX - w.x, this.heroY - w.y) < w.radius) {
          this.heroHp = Math.max(0, this.heroHp - w.damage);
          this.heroInvuln = 0.5;
          this.shakeTimer = 0.22;
        }
        continue;
      }
      nextWarns.push(w);
    }
    this.warns = nextWarns;

    // 6. 更新火花粒子、冲击波圆环、伤害飘字
    this.sparks = this.sparks.filter(s => {
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.t += step;
      return s.t < s.dur;
    });
    this.rings = this.rings.filter(r => {
      r.t += step;
      return r.t < r.dur;
    });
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

    // 7. 同步角色位置、呼吸浮空与受击泛红/震动
    const sx = this.shakeTimer > 0 ? Math.sin(this.elapsed * 65) * 6 : 0;
    const sy = this.shakeTimer > 0 ? Math.cos(this.elapsed * 58) * 5 : 0;
    if (this.arenaNode) this.arenaNode.setPosition(sx, 62 + sy, 0);
    if (this.heroNode) {
      const bob = Math.sin(this.elapsed * 4.5) * 3;
      this.heroNode.setPosition(this.heroX, this.heroY + bob, 0);
      const sc = 1 + Math.sin(this.elapsed * 3.2) * 0.02;
      this.heroNode.setScale(sc, sc, 1);
    }
    if (this.bossNode) {
      const hitJitter = this.bossHitFlash > 0 ? Math.sin(this.elapsed * 90) * 6 : 0;
      this.bossNode.setPosition(this.bossX + hitJitter, this.bossY, 0);
      const bSp = this.bossNode.getComponent(Sprite);
      if (bSp) {
        bSp.color = this.bossHitFlash > 0 ? new Color(255, 165, 148, 255) : new Color(255, 255, 255, 255);
      }
    }

    this.drawBattleFx();
    this.drawHudBars();

    // 8. 胜负结算
    if (this.bossHp <= 0 && !this.finished) {
      this.finishBattle(true);
    } else if (this.heroHp <= 0 && !this.finished) {
      this.finishBattle(false);
    }
  }

  private drawBattleFx(): void {
    const g = this.fxGfx;
    if (!g) return;
    g.clear();

    // 0. 角色脚下柔和墨影 + 主角御剑青玉光阵（闪避无敌时泛鎏金护盾）
    g.fillColor = new Color(14, 16, 20, 82);
    g.circle(this.bossX, this.bossY - 58, 42);
    g.fill();
    g.fillColor = this.heroInvuln > 0 ? new Color(246, 202, 92, 82) : new Color(56, 188, 178, 48);
    g.circle(this.heroX, this.heroY - 8, 36);
    g.fill();
    g.strokeColor = this.heroInvuln > 0 ? new Color(252, 218, 120, 245) : new Color(92, 224, 212, 205);
    g.lineWidth = 2.2;
    g.circle(this.heroX, this.heroY - 8, 36);
    g.stroke();

    // 1. 冲击波扩散光环（闪避 / 暴击 / 万剑归宗）
    for (const r of this.rings) {
      const p = Math.min(1, r.t / r.dur);
      const rad = 14 + r.maxR * p;
      const alpha = Math.max(0, Math.round(235 * (1 - p)));
      g.strokeColor = new Color(r.color.r, r.color.g, r.color.b, alpha);
      g.lineWidth = Math.max(1.2, 4.2 * (1 - p));
      g.circle(r.x, r.y, rad);
      g.stroke();
    }

    // 2. 红色预警妖雷阵圈（外圈双环 + 内部充能脉动）
    for (const w of this.warns) {
      const p = Math.min(1, w.t / w.dur);
      g.fillColor = new Color(214, 46, 38, Math.round(40 + p * 82));
      g.circle(w.x, w.y, w.radius * p);
      g.fill();
      g.strokeColor = new Color(255, 118, 96, 235);
      g.lineWidth = 2.4;
      g.circle(w.x, w.y, w.radius);
      g.stroke();
      g.strokeColor = new Color(255, 224, 160, 170);
      g.lineWidth = 1.2;
      g.circle(w.x, w.y, w.radius * 0.72);
      g.stroke();
    }

    // 3. 锐利发光飞剑剑气（告别绿色棒棒糖！）+ 多层妖火灵弹（告别平涂红点！）
    for (const b of this.bullets) {
      const ang = Math.atan2(b.vy, b.vx);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      if (b.fromPlayer) {
        const len = b.damage >= 9 ? 34 : 26;
        const wid = b.damage >= 9 ? 6.5 : 5.0;
        const tailLen = b.damage >= 9 ? 44 : 30;
        // 渐变剑气拖尾
        g.strokeColor = new Color(b.color.r, b.color.g, b.color.b, 95);
        g.lineWidth = wid * 1.45;
        g.moveTo(b.x, b.y);
        g.lineTo(b.x - cos * tailLen, b.y - sin * tailLen);
        g.stroke();
        // 外层剑芒菱形剑刃
        const tipX = b.x + cos * (len * 0.65);
        const tipY = b.y + sin * (len * 0.65);
        const backX = b.x - cos * (len * 0.45);
        const backY = b.y - sin * (len * 0.45);
        const px = -sin * wid;
        const py = cos * wid;
        g.fillColor = new Color(b.color.r, b.color.g, b.color.b, 215);
        g.moveTo(tipX, tipY);
        g.lineTo(b.x + px, b.y + py);
        g.lineTo(backX, backY);
        g.lineTo(b.x - px, b.y - py);
        g.lineTo(tipX, tipY);
        g.fill();
        // 内层雪白高亮剑脊
        const inTipX = b.x + cos * (len * 0.52);
        const inTipY = b.y + sin * (len * 0.52);
        g.fillColor = new Color(248, 255, 252, 248);
        g.moveTo(inTipX, inTipY);
        g.lineTo(b.x + px * 0.42, b.y + py * 0.42);
        g.lineTo(b.x - cos * (len * 0.25), b.y - sin * (len * 0.25));
        g.lineTo(b.x - px * 0.42, b.y - py * 0.42);
        g.lineTo(inTipX, inTipY);
        g.fill();
      } else {
        // 多层发光妖火球：外层赤紫烟晕 + 火焰拖尾 + 炽白内核
        g.strokeColor = new Color(b.color.r, b.color.g, b.color.b, 105);
        g.lineWidth = b.radius * 1.4;
        g.moveTo(b.x, b.y);
        g.lineTo(b.x - cos * 22, b.y - sin * 22);
        g.stroke();
        g.fillColor = new Color(b.color.r, b.color.g, b.color.b, 85);
        g.circle(b.x, b.y, b.radius * 1.55);
        g.fill();
        g.fillColor = b.color;
        g.circle(b.x, b.y, b.radius);
        g.fill();
        g.fillColor = new Color(255, 238, 198, 245);
        g.circle(b.x + cos * 2, b.y + sin * 2, b.radius * 0.46);
        g.fill();
      }
    }

    // 4. 火花粒子
    for (const s of this.sparks) {
      const a = Math.max(0, Math.round(255 * (1 - s.t / s.dur)));
      g.fillColor = new Color(s.color.r, s.color.g, s.color.b, a);
      g.circle(s.x, s.y, s.size * (1 - (s.t / s.dur) * 0.5));
      g.fill();
    }

    // 5. 万剑归宗全屏鎏金剑意闪光
    if (this.ultFlashTimer > 0) {
      const a = Math.round(92 * (this.ultFlashTimer / 0.42));
      g.fillColor = new Color(252, 224, 134, a);
      g.roundRect(-this.arenaW / 2, -this.arenaH / 2, this.arenaW, this.arenaH, 16);
      g.fill();
    }
  }

  private drawHudBars(): void {
    const drawBar = (g: Graphics | null, w: number, h: number, ratio: number, fillHex: string): void => {
      if (!g) return;
      g.clear();
      g.fillColor = new Color(64, 54, 44, 220);
      g.roundRect(-w / 2, -h / 2, w, h, h / 2);
      g.fill();
      const clamped = Math.max(0, Math.min(1, ratio));
      if (clamped > 0.01) {
        g.fillColor = new Color().fromHEX(fillHex);
        g.roundRect(-w / 2, -h / 2, Math.max(h, w * clamped), h, h / 2);
        g.fill();
      }
    };

    const bRatio = this.bossHp / Math.max(1, this.bossMaxHp);
    const hRatio = this.heroHp / Math.max(1, this.heroMaxHp);
    drawBar(this.bossHpGfx, 420, 18, bRatio, '#C43B33');
    drawBar(this.heroHpGfx, 280, 16, hRatio, '#2E9E7B');
    drawBar(this.intentGfx, 280, 14, this.swordIntent / 100, this.swordIntent >= 100 ? '#F2BE54' : '#C68B3A');

    if (this.bossHpText) this.bossHpText.string = `妖兽气血 ${Math.ceil(this.bossHp)} / ${this.bossMaxHp}`;
    if (this.heroHpText) this.heroHpText.string = `道体气血 ${Math.ceil(this.heroHp)} / ${this.heroMaxHp}`;
    if (this.dashBtnLabel) {
      this.dashBtnLabel.string = this.dashCd > 0 ? `冷却 ${this.dashCd.toFixed(1)}s` : '御风闪避';
    }
    if (this.ultBtnLabel) {
      this.ultBtnLabel.string = this.swordIntent >= 100 ? '万剑归宗\n【可释放】' : `万剑归宗\n${Math.floor(this.swordIntent)}%`;
    }
    if (this.ultBtnBg) {
      this.ultBtnBg.clear();
      this.ultBtnBg.fillColor = new Color().fromHEX(this.swordIntent >= 100 ? '#B83228' : '#5E4B3E');
      this.ultBtnBg.roundRect(-79, -32, 158, 64, 28);
      this.ultBtnBg.fill();
      this.ultBtnBg.strokeColor = new Color().fromHEX(this.swordIntent >= 100 ? '#F4CD7A' : '#8C7A68');
      this.ultBtnBg.lineWidth = 1.8;
      this.ultBtnBg.roundRect(-78, -31, 156, 62, 27);
      this.ultBtnBg.stroke();
    }
  }

  private finishBattle(victory: boolean): void {
    this.running = false;
    this.finished = true;
    GuqinAudio.playBell(victory);
    const msg = victory
      ? (this.req?.onVictory() ?? '斩杀妖兽，大获全胜！')
      : (this.req?.onDefeat?.() ?? '气血耗尽，暂避锋芒。可利用「御风闪避」与走位躲开红圈弹幕后再战！');
    if (this.resultTitle) {
      this.resultTitle.string = victory ? '御剑斩妖 · 大捷！' : '气机受损 · 暂退';
      this.resultTitle.color = new Color().fromHEX(victory ? THEME_COLORS.CINNABAR : THEME_COLORS.INK_SECONDARY);
    }
    if (this.resultBody) this.resultBody.string = msg;
    if (this.resultOverlay) {
      this.resultOverlay.active = true;
      InkMotion.fadeIn(this.resultOverlay, 0.2);
    }
  }
}
