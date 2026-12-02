import { _decorator, Color, Component, Label, Node, Sprite, UIOpacity, UITransform } from 'cc';
import { BEAST_BY_ID, BEAST_TIER_NAME, BEASTS } from '../data/PetData';
import { ART_132 } from './ArtRegistry';
import { PACK_COLORS, setCustomSprite, setSlicedSprite } from './SubViewKit';

const { ccclass } = _decorator;

interface SlashFx {
  node: Node;
  t: number;
  dur: number;
  startX: number;
  endX: number;
  yOff: number;
  crit: boolean;
  fromBeast?: boolean;
}

interface HitSparkFx {
  node: Node;
  t: number;
  dur: number;
  crit: boolean;
}

interface FloatDmg {
  node: Node;
  t: number;
  dur: number;
  startY: number;
}

function resolveBeastArt132Path(beastId: string): string {
  const def = BEAST_BY_ID[beastId] ?? BEASTS[0];
  if (def?.boss) return ART_132.portraits.mojiao;
  const tier = Number(def?.tier ?? 1);
  if (tier >= 5) return ART_132.portraits.linghu;
  if (tier >= 4) return ART_132.beastsEvents.mobMojiao;
  if (tier === 3) return ART_132.beastsEvents.mobXinmo;
  if (tier === 2) return ART_132.beastsEvents.mobShikuilei;
  return ART_132.beastsEvents.mobYaolang;
}

/**
 * 云渊猎妖实时剑气战斗舞台（100% 新版 132 资产贴图，严禁 Graphics 画图）：
 * 左侧主角立绘 + 右侧妖兽/魔修贴图 + 九宫格血条 + 飞剑/雷劫贴图弹道与伤害飘字。
 */
@ccclass('HuntBattleStage')
export class HuntBattleStage extends Component {
  private heroNode: Node | null = null;
  private heroSprite: Sprite | null = null;
  private beastNode: Node | null = null;
  private beastSprite: Sprite | null = null;
  private beastNameLabel: Label | null = null;
  private vsBadgeLabel: Label | null = null;
  private heroHpFillNode: Node | null = null;
  private beastHpFillNode: Node | null = null;
  private fxLayer: Node | null = null;

  private built = false;
  private time = 0;
  private attackTimer = 0.6;
  private beastAttackTimer = 1.6;
  private heroLunge = 0;
  private beastLunge = 0;
  private heroHitTimer = 0;
  private heroHpRatio = 1.0;
  private beastHitTimer = 0;
  private beastEnterTimer = 0;
  private lastProgress = 0;

  private activeHunting = false;
  private huntProgress = 0;
  private heroPower = 1000;
  private currentSex = '';
  private currentBeastId = '';

  private slashes: SlashFx[] = [];
  private sparks: HitSparkFx[] = [];
  private floats: FloatDmg[] = [];

  public buildStage(): void {
    if (this.built || typeof UITransform !== 'function') return;
    this.built = true;

    const rootUi = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    rootUi.setContentSize(676, 236);

    // 1. 宣纸卷轴底框 + 云渊实景微缩背景
    const bgNode = new Node('BattleStageBg');
    bgNode.layer = this.node.layer;
    setSlicedSprite(bgNode, ART_132.ui.panelScroll, 676, 236);
    this.node.addChild(bgNode);

    const sceneNode = new Node('BattleSceneInset');
    sceneNode.layer = this.node.layer;
    setCustomSprite(sceneNode, ART_132.scenes.yunyuan, 624, 192, '#FFFFFF', 118);
    this.node.addChild(sceneNode);

    // 2. 左侧主角剑修立绘
    this.heroNode = new Node('BattleHero');
    this.heroNode.layer = this.node.layer;
    this.heroNode.addComponent(UITransform).setContentSize(150, 190);
    this.heroNode.setPosition(-175, -10, 0);
    this.heroSprite = this.heroNode.addComponent(Sprite);
    this.node.addChild(this.heroNode);

    // 3. 右侧妖兽贴图
    this.beastNode = new Node('BattleBeast');
    this.beastNode.layer = this.node.layer;
    this.beastNode.addComponent(UITransform).setContentSize(154, 154);
    this.beastNode.setPosition(175, -14, 0);
    this.beastSprite = this.beastNode.addComponent(Sprite);
    this.node.addChild(this.beastNode);

    // 4. 妖兽名牌与血条（九宫格 ui_bar_frame + ui_btn_cinnabar）
    const nameNode = new Node('BeastNameTag');
    nameNode.layer = this.node.layer;
    nameNode.addComponent(UITransform).setContentSize(230, 28);
    nameNode.setPosition(175, 92, 0);
    this.beastNameLabel = nameNode.addComponent(Label);
    this.beastNameLabel.fontSize = 20;
    this.beastNameLabel.color = new Color().fromHEX(PACK_COLORS.INK);
    this.node.addChild(nameNode);

    this.beastHpFillNode = this.createHpBar('BeastHpBar', 175, 68, 186, 16, ART_132.ui.btnCinnabar);
    this.heroHpFillNode = this.createHpBar('HeroHpBar', -175, 86, 170, 16, ART_132.ui.btnCeladon);

    // 5. 中央「斗法 / 对峙」横幅
    const vsBg = new Node('BattleVsBanner');
    vsBg.layer = this.node.layer;
    vsBg.setPosition(0, 82, 0);
    setSlicedSprite(vsBg, ART_132.ui.bannerScroll, 166, 36);
    this.node.addChild(vsBg);

    const vsNode = new Node('BattleVsBadge');
    vsNode.layer = this.node.layer;
    vsNode.addComponent(UITransform).setContentSize(150, 30);
    vsNode.setPosition(0, 82, 0);
    this.vsBadgeLabel = vsNode.addComponent(Label);
    this.vsBadgeLabel.fontSize = 18;
    this.vsBadgeLabel.color = new Color().fromHEX(PACK_COLORS.GOLD);
    this.vsBadgeLabel.string = '· 云渊对峙 ·';
    this.node.addChild(vsNode);

    // 6. 顶层剑气/法术贴图特效层
    this.fxLayer = new Node('BattleFxLayer');
    this.fxLayer.layer = this.node.layer;
    this.fxLayer.addComponent(UITransform).setContentSize(676, 236);
    this.node.addChild(this.fxLayer);
  }

  private createHpBar(name: string, x: number, y: number, w: number, h: number, fillTex: string): Node {
    const frame = new Node(name);
    frame.layer = this.node.layer;
    frame.setPosition(x, y, 0);
    setSlicedSprite(frame, ART_132.ui.barFrame, w, h);
    this.node.addChild(frame);

    const fill = new Node(`${name}Fill`);
    fill.layer = this.node.layer;
    setSlicedSprite(fill, fillTex, w - 8, h - 6);
    frame.addChild(fill);
    return fill;
  }

  public syncState(opts: {
    sex: string;
    beastId: string;
    hunting: boolean;
    progress: number;
    power: number;
  }): void {
    this.buildStage();
    this.heroPower = Math.max(100, opts.power);
    this.activeHunting = opts.hunting;

    if (opts.hunting && this.lastProgress > 0.72 && opts.progress < 0.25) {
      this.spawnFloatText('斩杀！灵材入袋', 165, 36, PACK_COLORS.CINNABAR, 24);
      this.spawnHitSpark(175, -10, true);
      this.beastEnterTimer = 0.45;
    }
    this.lastProgress = opts.progress;
    this.huntProgress = opts.hunting ? Math.max(0, Math.min(1, opts.progress)) : 0;

    if (this.vsBadgeLabel) {
      this.vsBadgeLabel.string = opts.hunting ? '御剑斗法中' : '· 云渊对峙 ·';
      this.vsBadgeLabel.color = new Color().fromHEX(opts.hunting ? PACK_COLORS.CINNABAR : PACK_COLORS.GOLD);
    }

    if (this.heroNode && this.currentSex !== opts.sex) {
      this.currentSex = opts.sex;
      const key = opts.sex === 'f' ? ART_132.portraits.female : ART_132.portraits.male;
      setCustomSprite(this.heroNode, key, 150, 190);
    }

    const resolvedId = BEAST_BY_ID[opts.beastId] ? opts.beastId : (BEASTS[0]?.id ?? 'rat');
    if (this.beastNode && this.currentBeastId !== resolvedId) {
      this.currentBeastId = resolvedId;
      setCustomSprite(this.beastNode, resolveBeastArt132Path(resolvedId), 154, 154);
      this.beastEnterTimer = 0.36;
    }

    const def = BEAST_BY_ID[resolvedId] ?? BEASTS[0];
    if (this.beastNameLabel && def) {
      const tierTxt = BEAST_TIER_NAME[def.tier] ?? '妖兽';
      this.beastNameLabel.string = `【${def.name}】· ${tierTxt}`;
      this.beastNameLabel.color = new Color().fromHEX(def.boss ? PACK_COLORS.CINNABAR : PACK_COLORS.INK);
    }

    this.updateHpBars();
  }

  private updateHpBars(): void {
    if (this.heroHpFillNode?.isValid) {
      const remain = Math.max(0.12, Math.min(1, this.heroHpRatio));
      this.heroHpFillNode.setScale(remain, 1, 1);
    }
    if (this.beastHpFillNode?.isValid) {
      const remain = this.activeHunting ? Math.max(0.06, 1 - this.huntProgress) : 1;
      this.beastHpFillNode.setScale(remain, 1, 1);
    }
  }

  private spawnFloatText(text: string, x: number, y: number, hex: string, fontSize = 22): void {
    if (typeof UITransform !== 'function') return;
    const node = new Node('DmgFloat');
    node.layer = this.node.layer;
    node.addComponent(UITransform).setContentSize(180, 34);
    node.setPosition(x, y, 0);
    const lbl = node.addComponent(Label);
    lbl.string = text;
    lbl.fontSize = fontSize;
    lbl.color = new Color().fromHEX(hex);
    node.addComponent(UIOpacity).opacity = 255;
    this.node.addChild(node);
    this.floats.push({ node, t: 0, dur: 0.9, startY: y });
  }

  private spawnSlashSprite(startX: number, endX: number, yOff: number, crit: boolean, fromBeast: boolean): void {
    if (!this.fxLayer?.isValid) return;
    const node = new Node(fromBeast ? 'BeastFx' : 'SwordFx');
    node.layer = this.fxLayer.layer;
    const size = crit ? 66 : 52;
    node.setPosition(startX, yOff, 0);
    const tex = fromBeast
      ? ART_132.skillsArts.sklLihuo
      : (crit ? ART_132.skillsArts.sklWanjian : ART_132.skillsArts.sklJianqizhan);
    setCustomSprite(node, tex, size, size);
    node.addComponent(UIOpacity).opacity = 240;
    this.fxLayer.addChild(node);
    this.slashes.push({ node, t: 0, dur: 0.34, startX, endX, yOff, crit, fromBeast });
  }

  private spawnHitSpark(x: number, y: number, crit: boolean): void {
    if (!this.fxLayer?.isValid) return;
    const node = new Node('HitSparkFx');
    node.layer = this.fxLayer.layer;
    const size = crit ? 74 : 54;
    node.setPosition(x, y, 0);
    setCustomSprite(node, crit ? ART_132.beastsEvents.evtLeijie : ART_132.skillsArts.sklBaguazhen, size, size);
    node.addComponent(UIOpacity).opacity = 235;
    this.fxLayer.addChild(node);
    this.sparks.push({ node, t: 0, dur: 0.34, crit });
  }

  private triggerSwordAttack(): void {
    const crit = Math.random() < 0.28;
    this.heroLunge = 1.0;
    const yOff = (Math.random() - 0.5) * 42;
    this.spawnSlashSprite(-115, 148, yOff, crit, false);
    this.scheduleOnce?.(() => {
      if (!this.isValid) return;
      this.beastHitTimer = 0.24;
      this.spawnHitSpark(168 + (Math.random() - 0.5) * 26, -6 + (Math.random() - 0.5) * 32, crit);
      const baseDmg = Math.max(12, Math.round(this.heroPower * (0.14 + Math.random() * 0.08)));
      const dmg = crit ? Math.round(baseDmg * 1.85) : baseDmg;
      this.spawnFloatText(
        crit ? `会心 -${dmg}` : `-${dmg}`,
        162 + (Math.random() - 0.5) * 44,
        24 + (Math.random() - 0.5) * 18,
        crit ? PACK_COLORS.CINNABAR : PACK_COLORS.CELADON,
        crit ? 25 : 21,
      );
    }, 0.22);
  }

  private triggerBeastCounterAttack(): void {
    this.beastLunge = 1.0;
    const yOff = (Math.random() - 0.5) * 38;
    this.spawnSlashSprite(118, -148, yOff, false, true);
    this.scheduleOnce?.(() => {
      if (!this.isValid) return;
      this.heroHitTimer = 0.28;
      const dmgPct = 0.08 + Math.random() * 0.07;
      this.heroHpRatio = Math.max(0.28, this.heroHpRatio - dmgPct);
      this.spawnHitSpark(-168 + (Math.random() - 0.5) * 20, -4 + (Math.random() - 0.5) * 26, true);
      const dmg = Math.max(18, Math.round(this.heroPower * (0.04 + Math.random() * 0.03)));
      this.spawnFloatText(`-${dmg}`, -175 + (Math.random() - 0.5) * 30, 34, PACK_COLORS.CINNABAR, 21);
    }, 0.24);
  }

  update(dt: number): void {
    if (!this.built) return;
    const step = Math.min(dt, 0.05);
    this.time += step;

    if (this.heroNode?.isValid) {
      if (this.heroLunge > 0) this.heroLunge = Math.max(0, this.heroLunge - step * 3.8);
      if (this.heroHitTimer > 0) this.heroHitTimer = Math.max(0, this.heroHitTimer - step);
      if (this.heroHpRatio < 1) this.heroHpRatio = Math.min(1, this.heroHpRatio + step * 0.055);
      const lungeX = Math.sin(this.heroLunge * Math.PI) * 32;
      const hitRecoil = this.heroHitTimer > 0 ? Math.sin(this.heroHitTimer * 65) * 8 - 10 : 0;
      const floatY = Math.sin(this.time * 2.2) * 4.5;
      this.heroNode.setPosition(-175 + lungeX + hitRecoil, -10 + floatY, 0);
      if (this.heroSprite?.isValid) {
        this.heroSprite.color = this.heroHitTimer > 0.06
          ? new Color(255, 160, 148, 255)
          : new Color(255, 255, 255, 255);
      }
    }

    if (this.beastNode?.isValid) {
      if (this.beastLunge > 0) this.beastLunge = Math.max(0, this.beastLunge - step * 3.6);
      if (this.beastHitTimer > 0) this.beastHitTimer = Math.max(0, this.beastHitTimer - step);
      if (this.beastEnterTimer > 0) this.beastEnterTimer = Math.max(0, this.beastEnterTimer - step);
      const enterSlide = this.beastEnterTimer > 0 ? (this.beastEnterTimer / 0.45) * 85 : 0;
      const lungeLeft = -Math.sin(this.beastLunge * Math.PI) * 34;
      const shakeX = this.beastHitTimer > 0 ? Math.sin(this.beastHitTimer * 65) * 9 + 10 : 0;
      const prowlY = Math.sin(this.time * 2.7 + 1.2) * 5;
      this.beastNode.setPosition(175 + enterSlide + lungeLeft + shakeX, -14 + prowlY, 0);
      if (this.beastSprite?.isValid) {
        this.beastSprite.color = this.beastHitTimer > 0.06
          ? new Color(255, 168, 154, 255)
          : new Color(255, 255, 255, 255);
      }
    }

    this.updateHpBars();

    if (this.activeHunting) {
      this.attackTimer -= step;
      if (this.attackTimer <= 0) {
        this.attackTimer = 1.25 + Math.random() * 0.4;
        this.triggerSwordAttack();
      }
      this.beastAttackTimer -= step;
      if (this.beastAttackTimer <= 0) {
        this.beastAttackTimer = 2.05 + Math.random() * 0.65;
        this.triggerBeastCounterAttack();
      }
    }

    this.slashes = this.slashes.filter((s) => {
      s.t += step;
      if (s.t >= s.dur || !s.node?.isValid) {
        s.node?.destroy();
        return false;
      }
      const p = s.t / s.dur;
      const x = s.startX + (s.endX - s.startX) * p;
      s.node.setPosition(x, s.yOff, 0);
      const sc = 0.9 + Math.sin(p * Math.PI) * 0.35;
      s.node.setScale(s.fromBeast ? -sc : sc, sc, 1);
      const op = s.node.getComponent(UIOpacity);
      if (op) op.opacity = Math.round(Math.sin(p * Math.PI) * 245);
      return true;
    });

    this.sparks = this.sparks.filter((sp) => {
      sp.t += step;
      if (sp.t >= sp.dur || !sp.node?.isValid) {
        sp.node?.destroy();
        return false;
      }
      const p = sp.t / sp.dur;
      const sc = 0.75 + p * (sp.crit ? 0.8 : 0.55);
      sp.node.setScale(sc, sc, 1);
      const op = sp.node.getComponent(UIOpacity);
      if (op) op.opacity = Math.round((1 - p) * 235);
      return true;
    });

    this.floats = this.floats.filter((f) => {
      f.t += step;
      if (f.t >= f.dur || !f.node?.isValid) {
        f.node?.destroy();
        return false;
      }
      const p = f.t / f.dur;
      const curPos = f.node.getPosition();
      f.node.setPosition(curPos.x, f.startY + p * 46, 0);
      const op = f.node.getComponent(UIOpacity);
      if (op) op.opacity = Math.round((1 - p * p) * 255);
      return true;
    });
  }
}
