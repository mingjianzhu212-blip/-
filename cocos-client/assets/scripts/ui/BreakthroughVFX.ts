import { _decorator, Color, Component, Graphics, Label, Node, UIOpacity, UITransform } from 'cc';

const { ccclass } = _decorator;

interface BurstParticle {
  angle: number;
  speed: number;
  size: number;
  isGold: boolean;
}

/**
 * 全屏震撼破境 / 渡劫雷劫演出层：
 * 阶段1（0~0.45s）聚灵涡旋内收 + 屏幕微震；
 * 阶段2（0.45~1.05s）九霄多道分叉天雷劈落 + 白金闪屏 + 冲击波莲环 + 48道灵火四射 + 强震屏；
 * 阶段3（1.05~2.4s）鎏金大篆「破境成功 / 渡劫飞升」与新境界名冲击登场并淡出。
 */
@ccclass('BreakthroughVFX')
export class BreakthroughVFX extends Component {
  private gfx: Graphics | null = null;
  private titleNode: Node | null = null;
  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private rootOpacity: UIOpacity | null = null;
  private shakeTarget: Node | null = null;
  private shakeBaseX = 0;
  private shakeBaseY = 0;

  private playing = false;
  private elapsed = 0;
  private totalDur = 2.4;
  private isMajor = false;
  private particles: BurstParticle[] = [];

  private ensureBuilt(): void {
    if (this.gfx || typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    const ui = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    ui.setContentSize(750, 1334);
    this.rootOpacity = this.node.getComponent(UIOpacity) ?? this.node.addComponent(UIOpacity);
    this.gfx = this.node.getComponent(Graphics) ?? this.node.addComponent(Graphics);

    this.titleNode = new Node('BreakthroughBanner');
    this.titleNode.layer = this.node.layer;
    this.titleNode.addComponent(UITransform).setContentSize(620, 140);
    this.titleNode.setPosition(0, 120, 0);
    this.titleNode.addComponent(UIOpacity).opacity = 0;
    this.node.addChild(this.titleNode);

    const tNode = new Node('MainTitle');
    tNode.layer = this.node.layer;
    tNode.addComponent(UITransform).setContentSize(620, 76);
    tNode.setPosition(0, 22, 0);
    this.titleLabel = tNode.addComponent(Label);
    this.titleLabel.fontSize = 54;
    this.titleLabel.color = new Color(252, 232, 174, 255);
    this.titleNode.addChild(tNode);

    const sNode = new Node('SubTitle');
    sNode.layer = this.node.layer;
    sNode.addComponent(UITransform).setContentSize(560, 44);
    sNode.setPosition(0, -38, 0);
    this.subLabel = sNode.addComponent(Label);
    this.subLabel.fontSize = 28;
    this.subLabel.color = new Color(248, 244, 232, 255);
    this.titleNode.addChild(sNode);
  }

  public play(realmName: string, major: boolean, shakeTarget?: Node | null): void {
    this.ensureBuilt();
    if (!this.gfx) return;
    this.isMajor = major;
    this.elapsed = 0;
    this.totalDur = major ? 2.6 : 2.15;
    this.playing = true;
    this.node.active = true;
    if (this.rootOpacity) this.rootOpacity.opacity = 255;

    this.shakeTarget = shakeTarget ?? null;
    if (this.shakeTarget) {
      const p = this.shakeTarget.getPosition();
      this.shakeBaseX = p.x;
      this.shakeBaseY = p.y;
    }

    if (this.titleLabel) {
      this.titleLabel.string = major ? '渡 劫 成 功' : '破 境 晋 阶';
      this.titleLabel.color = major ? new Color(255, 222, 130, 255) : new Color(240, 252, 246, 255);
    }
    if (this.subLabel) {
      this.subLabel.string = `— 踏入【${realmName}】—`;
    }

    this.particles = [];
    const count = major ? 56 : 38;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        angle: (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25,
        speed: 180 + Math.random() * 340,
        size: 3 + Math.random() * 5,
        isGold: i % 2 === 0,
      });
    }
  }

  private drawLightningBolt(g: Graphics, x0: number, y0: number, x1: number, y1: number, alpha: number, width: number): void {
    const segs = 9;
    let cx = x0;
    let cy = y0;
    g.strokeColor = new Color(240, 248, 255, alpha);
    g.lineWidth = width;
    g.moveTo(cx, cy);
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const nx = x0 + (x1 - x0) * t + (i < segs ? (Math.sin(this.elapsed * 90 + i * 7.3) * 34) : 0);
      const ny = y0 + (y1 - y0) * t;
      g.lineTo(nx, ny);
      cx = nx;
      cy = ny;
    }
    g.stroke();
    // 雷光外辉
    g.strokeColor = this.isMajor
      ? new Color(230, 174, 72, Math.round(alpha * 0.65))
      : new Color(72, 196, 188, Math.round(alpha * 0.65));
    g.lineWidth = width * 2.6;
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }

  update(dt: number): void {
    if (!this.playing || !this.gfx) return;
    this.elapsed += Math.min(dt, 0.05);
    const t = this.elapsed;
    const g = this.gfx;
    g.clear();

    const cx = 0;
    const cy = 120;

    // 1. 深空墨青天幕遮罩（增强震撼光影反差）
    let veilAlpha = 0;
    if (t < 0.35) veilAlpha = (t / 0.35) * 165;
    else if (t < this.totalDur - 0.5) veilAlpha = 165;
    else veilAlpha = Math.max(0, ((this.totalDur - t) / 0.5) * 165);
    g.fillColor = new Color(16, 22, 26, Math.round(veilAlpha));
    g.roundRect(-375, -667, 750, 1334, 0);
    g.fill();

    // 2. 阶段一（0~0.48s）：16道聚灵金青光束极速向丹田汇聚
    if (t < 0.52) {
      const p = Math.min(1, t / 0.48);
      const rOuter = 360 * (1 - p * 0.72);
      const rInner = 60 * (1 - p * 0.6);
      const alpha = Math.round(Math.sin(p * Math.PI) * 235);
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16 + t * 2.4;
        g.strokeColor = i % 2 === 0
          ? new Color(224, 180, 92, alpha)
          : new Color(80, 198, 186, alpha);
        g.lineWidth = 2.6;
        g.moveTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
        g.lineTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
        g.stroke();
      }
    }

    // 3. 阶段二（0.45~1.25s）：天雷劈落 + 白金闪屏 + 扩散冲击波 + 灵火爆发
    if (t >= 0.45 && t < 1.35) {
      const bt = t - 0.45;
      // 闪电瞬间白金闪屏
      if (bt < 0.24) {
        const flashA = Math.round((1 - bt / 0.24) * (this.isMajor ? 185 : 130));
        g.fillColor = new Color(255, 248, 224, flashA);
        g.roundRect(-375, -667, 750, 1334, 0);
        g.fill();
      }
      // 多道天雷劈下
      if (bt < 0.42) {
        const la = Math.round((1 - bt / 0.42) * 255);
        this.drawLightningBolt(g, 0, 660, cx, cy, la, 5.5);
        if (this.isMajor) {
          this.drawLightningBolt(g, -180, 660, cx - 40, cy + 10, Math.round(la * 0.8), 3.6);
          this.drawLightningBolt(g, 190, 660, cx + 45, cy - 5, Math.round(la * 0.8), 3.6);
        }
      }
      // 三层冲击波莲环扩散
      const waveP = Math.min(1, bt / 0.85);
      for (let w = 0; w < 3; w++) {
        const wp = Math.max(0, waveP - w * 0.14);
        if (wp <= 0) continue;
        const rad = 36 + wp * 440;
        const wa = Math.round((1 - wp) * 230);
        g.strokeColor = w === 0
          ? new Color(248, 212, 118, wa)
          : new Color(88, 206, 192, wa);
        g.lineWidth = Math.max(1.5, (1 - wp) * 7);
        g.circle(cx, cy, rad);
        g.stroke();
      }
      // 48道灵火粒子迸射
      const partP = Math.min(1, bt / 0.9);
      const pa = Math.round((1 - partP) * 245);
      for (const pt of this.particles) {
        const dist = pt.speed * partP * (1 - partP * 0.25);
        const px = cx + Math.cos(pt.angle) * dist;
        const py = cy + Math.sin(pt.angle) * dist;
        g.fillColor = pt.isGold
          ? new Color(246, 204, 108, pa)
          : new Color(110, 224, 210, pa);
        g.circle(px, py, Math.max(1.5, pt.size * (1 - partP * 0.5)));
        g.fill();
      }
    }

    // 4. 屏幕震动反馈
    if (this.shakeTarget?.isValid) {
      if (t >= 0.44 && t < 0.86) {
        const amp = (1 - (t - 0.44) / 0.42) * (this.isMajor ? 16 : 10);
        this.shakeTarget.setPosition(
          this.shakeBaseX + Math.sin(t * 95) * amp,
          this.shakeBaseY + Math.cos(t * 82) * amp * 0.7,
          0,
        );
      } else {
        this.shakeTarget.setPosition(this.shakeBaseX, this.shakeBaseY, 0);
      }
    }

    // 5. 阶段三（0.72~end）：鎏金破境大字弹性登场
    if (this.titleNode?.isValid) {
      const op = this.titleNode.getComponent(UIOpacity);
      if (t < 0.72) {
        if (op) op.opacity = 0;
      } else {
        const tt = t - 0.72;
        const sc = tt < 0.22 ? 1.55 - (tt / 0.22) * 0.55 : 1.0;
        this.titleNode.setScale(sc, sc, 1);
        const fadeOut = t > this.totalDur - 0.45 ? Math.max(0, (this.totalDur - t) / 0.45) : 1;
        if (op) op.opacity = Math.round(Math.min(1, tt / 0.16) * fadeOut * 255);
      }
    }

    if (t >= this.totalDur) {
      this.playing = false;
      this.node.active = false;
      if (this.shakeTarget?.isValid) {
        this.shakeTarget.setPosition(this.shakeBaseX, this.shakeBaseY, 0);
      }
    }
  }
}
