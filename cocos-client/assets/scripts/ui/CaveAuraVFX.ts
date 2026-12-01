import { _decorator, Color, Component, Graphics, Node, UITransform } from 'cc';

const { ccclass } = _decorator;

interface SpiritMote {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  phase: number;
  gold: boolean;
}

interface RippleWave {
  age: number;
  maxAge: number;
  maxRadius: number;
  color: Color;
  lineWidth: number;
}

interface LightningBolt {
  age: number;
  maxAge: number;
  points: Array<{ x: number; y: number }>;
}

/**
 * 洞府动态小世界特效层（淡墨宣纸工笔风）：
 * - 丹田中心旋转阴阳太极灵阵 + 八卦虚线外环（普通天青 / 满溢鎏金 / 大劫朱砂三态）
 * - 14 枚周天聚灵微粒螺旋汇聚
 * - 吐纳水墨涟漪 / 破境金莲绽放 / 九霄天劫雷弧
 * - 主角立绘微呼吸悬浮
 */
@ccclass('CaveAuraVFX')
export class CaveAuraVFX extends Component {
  private gfx: Graphics | null = null;
  private centerX = 95;
  private centerY = 105;
  private heroNode: Node | null = null;
  private heroBaseY = 0;

  private elapsed = 0;
  private angleOuter = 0;
  private angleInner = 0;
  private auraRatio = 0;
  private auraFull = false;
  private majorTribulation = false;

  private readonly motes: SpiritMote[] = [];
  private readonly ripples: RippleWave[] = [];
  private readonly bolts: LightningBolt[] = [];

  onLoad(): void {
    this.gfx = this.node.getComponent(Graphics) ?? this.node.addComponent(Graphics);
    if (!this.node.getComponent(UITransform)) {
      this.node.addComponent(UITransform).setContentSize(750, 1334);
    }
    this.initMotes();
  }

  public configure(centerX: number, centerY: number, heroNode: Node | null): void {
    this.centerX = centerX;
    this.centerY = centerY;
    if (heroNode && heroNode !== this.heroNode) {
      this.heroNode = heroNode;
      this.heroBaseY = heroNode.getPosition().y;
    }
  }

  public setAuraState(ratio: number, full: boolean, majorTribulation: boolean): void {
    this.auraRatio = Math.max(0, Math.min(1, ratio));
    this.auraFull = full;
    this.majorTribulation = majorTribulation;
  }

  /** 吐纳打坐：丹田扩散柔和天青水墨涟漪 */
  public pulseSitRipple(): void {
    this.ripples.push(
      { age: 0, maxAge: 0.75, maxRadius: 155, color: new Color(40, 117, 119, 175), lineWidth: 3 },
      { age: -0.12, maxAge: 0.72, maxRadius: 125, color: new Color(207, 160, 72, 145), lineWidth: 2 },
    );
  }

  /** 破境成功：双层鎏金莲华光环 + 星芒扩散 */
  public pulseBreakthroughLotus(): void {
    this.ripples.push(
      { age: 0, maxAge: 1.05, maxRadius: 235, color: new Color(207, 160, 72, 220), lineWidth: 4.5 },
      { age: -0.14, maxAge: 0.95, maxRadius: 190, color: new Color(166, 45, 38, 185), lineWidth: 3 },
      { age: -0.28, maxAge: 0.85, maxRadius: 150, color: new Color(40, 117, 119, 160), lineWidth: 2.5 },
    );
  }

  /** 引动天劫：天穹划下三道水墨紫金劫雷折线 + 丹田震荡波 */
  public pulseTribulationLightning(): void {
    this.pulseBreakthroughLotus();
    [-160, 10, 175].forEach((offsetX, idx) => {
      const pts: Array<{ x: number; y: number }> = [];
      let cx = this.centerX + offsetX;
      let cy = 540;
      pts.push({ x: cx, y: cy });
      for (let step = 0; step < 6; step++) {
        cy -= 68 + (step % 2) * 14;
        cx += (step % 2 === 0 ? 1 : -1) * (22 + idx * 7);
        pts.push({ x: cx, y: cy });
      }
      pts.push({ x: this.centerX + (idx - 1) * 30, y: this.centerY + 40 });
      this.bolts.push({ age: -idx * 0.16, maxAge: 0.78, points: pts });
    });
  }

  private initMotes(): void {
    this.motes.length = 0;
    for (let i = 0; i < 14; i++) {
      this.motes.push({
        angle: (Math.PI * 2 * i) / 14,
        radius: 108 + (i % 4) * 44,
        speed: 0.32 + (i % 3) * 0.14,
        size: 2.8 + (i % 3) * 1.4,
        phase: i * 0.7,
        gold: i % 3 === 0,
      });
    }
  }

  update(dt: number): void {
    const step = Math.min(0.05, Math.max(0, dt));
    this.elapsed += step;

    // 1. 主角立绘柔和仙气浮动
    if (this.heroNode?.isValid) {
      const p = this.heroNode.getPosition();
      const floatY = Math.sin(this.elapsed * 1.75) * 3.8;
      this.heroNode.setPosition(p.x, this.heroBaseY + floatY, p.z);
    }

    const g = this.gfx;
    if (!g) return;
    g.clear();

    const speedMult = this.majorTribulation ? 2.1 : this.auraFull ? 1.65 : 1.0;
    this.angleOuter += step * 0.28 * speedMult;
    this.angleInner -= step * 0.45 * speedMult;

    const breathe = 0.5 + 0.5 * Math.sin(this.elapsed * (this.auraFull ? 3.4 : 1.9));
    const cx = this.centerX;
    const cy = this.centerY;

    // 2. 丹田小世界柔和底晕
    const haloColor = this.majorTribulation
      ? new Color(166, 45, 38, Math.round(28 + breathe * 26))
      : this.auraFull
        ? new Color(207, 160, 72, Math.round(32 + breathe * 28))
        : new Color(40, 117, 119, Math.round(18 + breathe * 14));
    g.fillColor = haloColor;
    g.circle(cx, cy, 134 + breathe * 6);
    g.fill();

    // 3. 外层八卦虚线灵环（8 段弧 + 8 枚方位星点） + 精确灵气充能圆弧
    const outerR = 128;
    // 底轨淡墨细环
    g.lineWidth = 3.2;
    g.strokeColor = new Color(58, 48, 34, 42);
    g.circle(cx, cy, outerR);
    g.stroke();

    // 灵气充能圆弧（从正上方顺时针/逆时针流畅蓄满）
    if (this.auraRatio > 0.005) {
      g.lineWidth = this.auraFull ? 5.2 : 4.2;
      g.strokeColor = this.majorTribulation
        ? new Color(166, 45, 38, Math.round(205 + breathe * 45))
        : this.auraFull
          ? new Color(207, 160, 72, Math.round(215 + breathe * 40))
          : new Color(40, 117, 119, 215);
      const startA = Math.PI / 2;
      const endA = startA - Math.PI * 2 * this.auraRatio;
      g.arc(cx, cy, outerR, startA, endA, true);
      g.stroke();
    }

    // 旋转八卦虚线星轨（外沿 142px，绝不裁边）
    const baguaR = 142;
    g.lineWidth = this.auraFull ? 2.2 : 1.6;
    g.strokeColor = this.majorTribulation
      ? new Color(166, 45, 38, Math.round(125 + breathe * 70))
      : this.auraFull
        ? new Color(198, 148, 58, Math.round(145 + breathe * 65))
        : new Color(40, 117, 119, Math.round(90 + breathe * 40));
    for (let i = 0; i < 8; i++) {
      const a0 = this.angleOuter + (i * Math.PI) / 4;
      g.arc(cx, cy, baguaR, a0, a0 + Math.PI / 6.5, false);
      g.stroke();
      const dotA = a0 + Math.PI / 5;
      g.fillColor = g.strokeColor;
      g.circle(cx + Math.cos(dotA) * baguaR, cy + Math.sin(dotA) * baguaR, this.auraFull ? 3.2 : 2.3);
      g.fill();
    }

    // 4. 内层阴阳双鱼弧线（两道对称太极流弧 + 阴阳双瞳）
    const innerR = 104;
    g.lineWidth = 2.4;
    g.strokeColor = new Color(40, 117, 119, Math.round(125 + this.auraRatio * 80));
    g.arc(cx, cy, innerR, this.angleInner, this.angleInner + Math.PI * 0.72, false);
    g.stroke();
    g.strokeColor = new Color(207, 160, 72, Math.round(135 + breathe * 75));
    g.arc(cx, cy, innerR, this.angleInner + Math.PI, this.angleInner + Math.PI * 1.72, false);
    g.stroke();

    // 阴阳双鱼眼点
    const eye1X = cx + Math.cos(this.angleInner) * innerR;
    const eye1Y = cy + Math.sin(this.angleInner) * innerR;
    const eye2X = cx + Math.cos(this.angleInner + Math.PI) * innerR;
    const eye2Y = cy + Math.sin(this.angleInner + Math.PI) * innerR;
    g.fillColor = new Color(40, 117, 119, 210);
    g.circle(eye1X, eye1Y, 4.2);
    g.fill();
    g.fillColor = new Color(207, 160, 72, 220);
    g.circle(eye2X, eye2Y, 4.2);
    g.fill();

    // 5. 14 枚周天聚灵微粒向丹田螺旋汇聚
    for (const m of this.motes) {
      m.angle += step * m.speed * speedMult;
      m.radius -= step * (14 + this.auraRatio * 14);
      if (m.radius < 72) {
        m.radius = 230 + (m.phase * 17) % 60;
      }
      const alpha = Math.round(
        Math.min(1, (m.radius - 72) / 45) * Math.min(1, (285 - m.radius) / 55) *
        (110 + 75 * Math.sin(this.elapsed * 2.8 + m.phase)),
      );
      if (alpha <= 8) continue;
      const mx = cx + Math.cos(m.angle) * m.radius;
      const my = cy + Math.sin(m.angle) * m.radius * 0.85;
      g.fillColor = m.gold || this.auraFull
        ? new Color(207, 160, 72, alpha)
        : new Color(40, 117, 119, alpha);
      g.circle(mx, my, m.size);
      g.fill();
    }

    // 6. 吐纳水墨涟漪 / 破境金莲光环
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const w = this.ripples[i];
      w.age += step;
      if (w.age < 0) continue;
      if (w.age >= w.maxAge) {
        this.ripples.splice(i, 1);
        continue;
      }
      const t = w.age / w.maxAge;
      const ease = 1 - Math.pow(1 - t, 3);
      const r = 64 + ease * (w.maxRadius - 64);
      const a = Math.round(w.color.a * (1 - t));
      g.lineWidth = Math.max(1, w.lineWidth * (1 - t * 0.6));
      g.strokeColor = new Color(w.color.r, w.color.g, w.color.b, a);
      g.circle(cx, cy, r);
      g.stroke();
    }

    // 7. 九霄天劫雷弧（水墨紫金克制闪电）
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.age += step;
      if (b.age < 0) continue;
      if (b.age >= b.maxAge) {
        this.bolts.splice(i, 1);
        continue;
      }
      const t = b.age / b.maxAge;
      const flicker = t < 0.25 ? 1 : (1 - t) * (0.7 + 0.3 * Math.sin(this.elapsed * 40));
      const outerA = Math.round(160 * flicker);
      const coreA = Math.round(235 * flicker);

      // 外层淡金紫雷晕
      g.lineWidth = 7;
      g.strokeColor = new Color(166, 92, 198, outerA);
      b.points.forEach((pt, idx) => (idx === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y)));
      g.stroke();

      // 内芯暖金白雷芒
      g.lineWidth = 2.6;
      g.strokeColor = new Color(252, 244, 214, coreA);
      b.points.forEach((pt, idx) => (idx === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y)));
      g.stroke();
    }
  }
}
