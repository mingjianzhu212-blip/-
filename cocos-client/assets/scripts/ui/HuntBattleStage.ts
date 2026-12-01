import { _decorator, Color, Component, Graphics, Label, Node, Sprite, UIOpacity, UITransform } from 'cc';
import { ART_PATHS } from '../data/AssetPaths';
import { BEAST_BY_ID, BEAST_TIER_NAME, BEASTS } from '../data/PetData';
import { THEME_COLORS } from '../data/ThemeTokens';
import { applySprite } from './AssetLoader';
import { CocosArtLoader } from './CocosArtLoader';

const { ccclass } = _decorator;

interface SlashArc {
  t: number;
  dur: number;
  startX: number;
  endX: number;
  yOff: number;
  crit: boolean;
  fromBeast?: boolean;
}

interface HitSpark {
  t: number;
  dur: number;
  x: number;
  y: number;
  crit: boolean;
}

interface FloatDmg {
  node: Node;
  t: number;
  dur: number;
  startY: number;
}

function resolveBeastSpritePath(beastId: string): string {
  const def = BEAST_BY_ID[beastId] ?? BEASTS[0];
  const img = def?.img ?? 'ui/icons/beast_wolf.png';
  const base = img.replace(/^.*\//, '').replace(/\.png$/i, '');
  return `art/beasts/${base}/spriteFrame`;
}

/**
 * 云渊猎妖实时剑气战斗舞台（借鉴《一念逍遥》《寻道大千》自动斗法演出）：
 * 左侧主角剑修立绘 + 右侧真实水墨妖兽立绘与血条 + 实时青玉鎏金剑气斩击、受击震动泛红与伤害飘字。
 */
@ccclass('HuntBattleStage')
export class HuntBattleStage extends Component {
  private bgGfx: Graphics | null = null;
  private fxGfx: Graphics | null = null;
  private hpGfx: Graphics | null = null;
  private heroHpGfx: Graphics | null = null;
  private heroNode: Node | null = null;
  private heroSprite: Sprite | null = null;
  private beastNode: Node | null = null;
  private beastSprite: Sprite | null = null;
  private beastNameLabel: Label | null = null;
  private vsBadgeLabel: Label | null = null;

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

  private slashes: SlashArc[] = [];
  private sparks: HitSpark[] = [];
  private floats: FloatDmg[] = [];

  public buildStage(): void {
    if (this.built || typeof UITransform !== 'function') return;
    this.built = true;

    const rootUi = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    rootUi.setContentSize(676, 236);

    // 1. 宣纸云雾斗法台底框
    const bgNode = new Node('BattleStageBg');
    bgNode.layer = this.node.layer;
    bgNode.addComponent(UITransform).setContentSize(676, 236);
    this.bgGfx = bgNode.addComponent(Graphics);
    this.node.addChild(bgNode);
    this.drawStageFrame();

    // 2. 左侧主角剑修立绘
    this.heroNode = new Node('BattleHero');
    this.heroNode.layer = this.node.layer;
    this.heroNode.addComponent(UITransform).setContentSize(156, 204);
    this.heroNode.setPosition(-175, -8, 0);
    this.heroSprite = this.heroNode.addComponent(Sprite);
    const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
    if (sizeModeEnum?.CUSTOM !== undefined) {
      (this.heroSprite as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
    }
    this.heroSprite.type = Sprite.Type.SIMPLE;
    this.node.addChild(this.heroNode);

    // 3. 右侧真实水墨妖兽立绘
    this.beastNode = new Node('BattleBeast');
    this.beastNode.layer = this.node.layer;
    this.beastNode.addComponent(UITransform).setContentSize(166, 166);
    this.beastNode.setPosition(175, -14, 0);
    this.beastSprite = this.beastNode.addComponent(Sprite);
    if (sizeModeEnum?.CUSTOM !== undefined) {
      (this.beastSprite as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
    }
    this.beastSprite.type = Sprite.Type.SIMPLE;
    this.node.addChild(this.beastNode);

    // 4. 妖兽名牌与血条
    const nameNode = new Node('BeastNameTag');
    nameNode.layer = this.node.layer;
    nameNode.addComponent(UITransform).setContentSize(230, 28);
    nameNode.setPosition(175, 92, 0);
    this.beastNameLabel = nameNode.addComponent(Label);
    this.beastNameLabel.fontSize = 20;
    this.beastNameLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    this.node.addChild(nameNode);

    const hpNode = new Node('BeastHpBar');
    hpNode.layer = this.node.layer;
    hpNode.addComponent(UITransform).setContentSize(196, 18);
    hpNode.setPosition(175, 68, 0);
    this.hpGfx = hpNode.addComponent(Graphics);
    this.node.addChild(hpNode);

    // 4b. 主角气血条（双向斗法：主角也会受妖兽反击掉血并运功回气）
    const heroHpNode = new Node('HeroHpBar');
    heroHpNode.layer = this.node.layer;
    heroHpNode.addComponent(UITransform).setContentSize(180, 18);
    heroHpNode.setPosition(-175, 86, 0);
    this.heroHpGfx = heroHpNode.addComponent(Graphics);
    this.node.addChild(heroHpNode);

    // 5. 中央「斗法 / 伺机」篆印标识
    const vsNode = new Node('BattleVsBadge');
    vsNode.layer = this.node.layer;
    vsNode.addComponent(UITransform).setContentSize(110, 32);
    vsNode.setPosition(0, 82, 0);
    this.vsBadgeLabel = vsNode.addComponent(Label);
    this.vsBadgeLabel.fontSize = 18;
    this.vsBadgeLabel.color = new Color().fromHEX(THEME_COLORS.GOLD);
    this.vsBadgeLabel.string = '· 云渊对峙 ·';
    this.node.addChild(vsNode);

    // 6. 顶层剑气与斩击粒子画布
    const fxNode = new Node('BattleFxCanvas');
    fxNode.layer = this.node.layer;
    fxNode.addComponent(UITransform).setContentSize(676, 236);
    this.fxGfx = fxNode.addComponent(Graphics);
    this.node.addChild(fxNode);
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

    // 监测妖兽被斩杀后进度归零 -> 触发斩杀爆发与新妖兽入场
    if (opts.hunting && this.lastProgress > 0.72 && opts.progress < 0.25) {
      this.spawnFloatText('斩杀！灵材入袋', 165, 36, '#A62D26', 24);
      this.sparks.push({ t: 0, dur: 0.48, x: 175, y: -10, crit: true });
      this.beastEnterTimer = 0.45;
    }
    this.lastProgress = opts.progress;
    this.huntProgress = opts.hunting ? Math.max(0, Math.min(1, opts.progress)) : 0;

    if (this.vsBadgeLabel) {
      this.vsBadgeLabel.string = opts.hunting ? '⚔ 御剑斗法中' : '· 云渊对峙 ·';
      this.vsBadgeLabel.color = new Color().fromHEX(opts.hunting ? THEME_COLORS.CINNABAR : THEME_COLORS.GOLD);
    }

    if (this.heroSprite && this.currentSex !== opts.sex) {
      this.currentSex = opts.sex;
      const key = opts.sex === 'f' ? ART_PATHS.ROLE_FEMALE : ART_PATHS.ROLE_MALE;
      void CocosArtLoader.shared.apply(this.heroSprite, key);
    }

    const resolvedId = BEAST_BY_ID[opts.beastId] ? opts.beastId : (BEASTS[0]?.id ?? 'rat');
    if (this.beastSprite && this.currentBeastId !== resolvedId) {
      this.currentBeastId = resolvedId;
      void applySprite(this.beastSprite, resolveBeastSpritePath(resolvedId));
      this.beastEnterTimer = 0.36;
    }

    const def = BEAST_BY_ID[resolvedId] ?? BEASTS[0];
    if (this.beastNameLabel && def) {
      const tierTxt = BEAST_TIER_NAME[def.tier] ?? '妖兽';
      this.beastNameLabel.string = `【${def.name}】· ${tierTxt}`;
      this.beastNameLabel.color = new Color().fromHEX(def.boss ? THEME_COLORS.CINNABAR : THEME_COLORS.INK_PRIMARY);
    }

    this.drawBeastHpBar();
    this.drawHeroHpBar();
  }

  private drawHeroHpBar(): void {
    const g = this.heroHpGfx;
    if (!g) return;
    g.clear();
    const w = 166;
    const h = 11;
    const remain = Math.max(0.18, Math.min(1, this.heroHpRatio));
    g.fillColor = new Color(48, 40, 34, 150);
    g.roundRect(-w / 2, -h / 2, w, h, 5.5);
    g.fill();
    g.fillColor = this.heroHitTimer > 0.08
      ? new Color(245, 166, 150, 255)
      : new Color(46, 142, 128, 245);
    g.roundRect(-w / 2 + 1.5, -h / 2 + 1.5, Math.max(8, (w - 3) * remain), h - 3, 4);
    g.fill();
    g.strokeColor = new Color(207, 160, 72, 195);
    g.lineWidth = 1.3;
    g.roundRect(-w / 2, -h / 2, w, h, 5.5);
    g.stroke();
  }

  private drawStageFrame(): void {
    const g = this.bgGfx;
    if (!g) return;
    g.clear();
    // 柔暖宣纸云雾底板
    g.fillColor = new Color(251, 246, 234, 214);
    g.roundRect(-338, -118, 676, 236, 18);
    g.fill();
    // 外鎏金边框 + 内细墨线
    g.strokeColor = new Color(198, 164, 104, 195);
    g.lineWidth = 2.2;
    g.roundRect(-337, -117, 674, 234, 17);
    g.stroke();
    g.strokeColor = new Color(40, 117, 119, 68);
    g.lineWidth = 1.2;
    g.roundRect(-331, -111, 662, 222, 13);
    g.stroke();

    // 脚下左右对阵灵气圆台
    g.fillColor = new Color(40, 117, 119, 32);
    g.roundRect(-248, -102, 146, 26, 13);
    g.fill();
    g.strokeColor = new Color(40, 117, 119, 95);
    g.lineWidth = 1.3;
    g.roundRect(-248, -102, 146, 26, 13);
    g.stroke();

    g.fillColor = new Color(166, 45, 38, 28);
    g.roundRect(96, -102, 158, 26, 13);
    g.fill();
    g.strokeColor = new Color(166, 45, 38, 90);
    g.lineWidth = 1.3;
    g.roundRect(96, -102, 158, 26, 13);
    g.stroke();
  }

  private drawBeastHpBar(): void {
    const g = this.hpGfx;
    if (!g) return;
    g.clear();
    const w = 186;
    const h = 12;
    const remain = this.activeHunting ? Math.max(0.05, 1 - this.huntProgress) : 1;

    // 槽底
    g.fillColor = new Color(48, 40, 34, 165);
    g.roundRect(-w / 2, -h / 2, w, h, 6);
    g.fill();
    // 朱砂气血条
    g.fillColor = this.beastHitTimer > 0.08
      ? new Color(248, 220, 186, 255)
      : new Color(176, 48, 40, 245);
    g.roundRect(-w / 2 + 1.5, -h / 2 + 1.5, Math.max(8, (w - 3) * remain), h - 3, 4.5);
    g.fill();
    // 鎏金描边
    g.strokeColor = new Color(207, 160, 72, 210);
    g.lineWidth = 1.4;
    g.roundRect(-w / 2, -h / 2, w, h, 6);
    g.stroke();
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

  private triggerSwordAttack(): void {
    const crit = Math.random() < 0.28;
    this.heroLunge = 1.0;
    this.slashes.push({
      t: 0,
      dur: 0.34,
      startX: -115,
      endX: 148,
      yOff: (Math.random() - 0.5) * 42,
      crit,
    });
    this.scheduleOnce?.(() => {
      if (!this.isValid) return;
      this.beastHitTimer = 0.24;
      this.sparks.push({ t: 0, dur: 0.32, x: 168 + (Math.random() - 0.5) * 26, y: -6 + (Math.random() - 0.5) * 32, crit });
      const baseDmg = Math.max(12, Math.round(this.heroPower * (0.14 + Math.random() * 0.08)));
      const dmg = crit ? Math.round(baseDmg * 1.85) : baseDmg;
      const dmgTxt = crit ? `会心 -${dmg}` : `-${dmg}`;
      this.spawnFloatText(
        dmgTxt,
        162 + (Math.random() - 0.5) * 44,
        24 + (Math.random() - 0.5) * 18,
        crit ? '#A62D26' : '#246668',
        crit ? 25 : 21,
      );
    }, 0.22);
  }

  private triggerBeastCounterAttack(): void {
    this.beastLunge = 1.0;
    this.slashes.push({
      t: 0,
      dur: 0.36,
      startX: 118,
      endX: -148,
      yOff: (Math.random() - 0.5) * 38,
      crit: false,
      fromBeast: true,
    });
    this.scheduleOnce?.(() => {
      if (!this.isValid) return;
      this.heroHitTimer = 0.28;
      const dmgPct = 0.08 + Math.random() * 0.07;
      this.heroHpRatio = Math.max(0.28, this.heroHpRatio - dmgPct);
      this.sparks.push({ t: 0, dur: 0.32, x: -168 + (Math.random() - 0.5) * 20, y: -4 + (Math.random() - 0.5) * 26, crit: true });
      const dmg = Math.max(18, Math.round(this.heroPower * (0.04 + Math.random() * 0.03)));
      this.spawnFloatText(`-${dmg}`, -175 + (Math.random() - 0.5) * 30, 34, '#A62D26', 21);
    }, 0.24);
  }

  update(dt: number): void {
    if (!this.built) return;
    const step = Math.min(dt, 0.05);
    this.time += step;

    // 1. 角色呼吸、前冲出剑、受妖兽反击震颤泛红与缓慢运功回血
    if (this.heroNode?.isValid) {
      if (this.heroLunge > 0) this.heroLunge = Math.max(0, this.heroLunge - step * 3.8);
      if (this.heroHitTimer > 0) this.heroHitTimer = Math.max(0, this.heroHitTimer - step);
      if (this.heroHpRatio < 1) this.heroHpRatio = Math.min(1, this.heroHpRatio + step * 0.055);
      const lungeX = Math.sin(this.heroLunge * Math.PI) * 32;
      const hitRecoil = this.heroHitTimer > 0 ? Math.sin(this.heroHitTimer * 65) * 8 - 10 : 0;
      const floatY = Math.sin(this.time * 2.2) * 4.5;
      this.heroNode.setPosition(-175 + lungeX + hitRecoil, -8 + floatY, 0);
      if (this.heroSprite?.isValid) {
        this.heroSprite.color = this.heroHitTimer > 0.06
          ? new Color(255, 160, 148, 255)
          : new Color(255, 255, 255, 255);
      }
      this.drawHeroHpBar();
    }

    // 2. 妖兽游弋呼吸、扑击反击、受击震颤与新怪入场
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
      this.drawBeastHpBar();
    }

    // 3. 猎妖中双方有来有回：主角御剑斩击 + 妖兽妖气反击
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

    // 4. 绘制剑气光弧（右向）与妖气爪痕（左向）
    const g = this.fxGfx;
    if (g) {
      g.clear();
      this.slashes = this.slashes.filter(s => {
        s.t += step;
        if (s.t >= s.dur) return false;
        const p = s.t / s.dur;
        const x = s.startX + (s.endX - s.startX) * p;
        const y = s.yOff;
        const alpha = Math.round(Math.sin(p * Math.PI) * 235);
        if (s.fromBeast) {
          // 妖兽暗红妖气爪弧（自右向左扑击主角）
          g.strokeColor = new Color(176, 42, 46, alpha);
          g.lineWidth = 4.2;
          g.arc(x + 16, y, 26, Math.PI - 0.72, Math.PI + 0.72, false);
          g.stroke();
          g.strokeColor = new Color(62, 30, 38, Math.round(alpha * 0.85));
          g.lineWidth = 2.2;
          g.arc(x + 22, y + 6, 22, Math.PI - 0.6, Math.PI + 0.6, false);
          g.stroke();
          return true;
        }
        // 主剑气月牙弧
        g.strokeColor = s.crit
          ? new Color(218, 152, 52, alpha)
          : new Color(40, 138, 136, alpha);
        g.lineWidth = s.crit ? 5.2 : 3.6;
        g.arc(x - 16, y, 28, -0.78, 0.78, false);
        g.stroke();
        // 内层白金锋芒
        g.strokeColor = new Color(255, 248, 224, Math.round(alpha * 0.85));
        g.lineWidth = 1.8;
        g.arc(x - 13, y, 24, -0.62, 0.62, false);
        g.stroke();
        return true;
      });

      this.sparks = this.sparks.filter(sp => {
        sp.t += step;
        if (sp.t >= sp.dur) return false;
        const p = sp.t / sp.dur;
        const alpha = Math.round((1 - p) * 230);
        const r = 14 + p * (sp.crit ? 42 : 28);
        // 十字水墨朱砂斩痕
        g.strokeColor = sp.crit
          ? new Color(186, 46, 38, alpha)
          : new Color(40, 117, 119, alpha);
        g.lineWidth = sp.crit ? 3.5 : 2.5;
        g.moveTo(sp.x - r, sp.y - r * 0.65);
        g.lineTo(sp.x + r, sp.y + r * 0.65);
        g.moveTo(sp.x - r * 0.7, sp.y + r * 0.7);
        g.lineTo(sp.x + r * 0.7, sp.y - r * 0.7);
        g.stroke();
        // 外扩灵波圈
        g.strokeColor = new Color(207, 160, 72, Math.round(alpha * 0.7));
        g.lineWidth = 1.6;
        g.circle(sp.x, sp.y, r * 0.85);
        g.stroke();
        return true;
      });
    }

    // 5. 飘字上浮淡出
    this.floats = this.floats.filter(f => {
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
