import { _decorator, Color, Component, Graphics, Node, UITransform } from 'cc';

const { ccclass } = _decorator;

interface CloudDust {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  phase: number;
}

/**
 * 测灵台创角舞台动态特效（淡墨宣纸工笔风）：
 * - 角色脚下四大道途旋转八卦光阵（剑青/体金/丹红/阵紫实时联动）
 * - 云海暖金浮尘缓升
 * - 角色立绘柔和仙气浮动 + 踏入仙途暖金呼吸光框
 */
@ccclass('CreationStageVFX')
export class CreationStageVFX extends Component {
  private gfx: Graphics | null = null;
  private heroNode: Node | null = null;
  private heroBaseY = 0;
  private enterBtnNode: Node | null = null;
  private accentColor = new Color(40, 117, 119, 255);
  private elapsed = 0;
  private angle = 0;
  private readonly dusts: CloudDust[] = [];

  onLoad(): void {
    this.gfx = this.node.getComponent(Graphics) ?? this.node.addComponent(Graphics);
    if (!this.node.getComponent(UITransform)) {
      this.node.addComponent(UITransform).setContentSize(750, 1334);
    }
    for (let i = 0; i < 12; i++) {
      this.dusts.push({
        x: -290 + (i * 53) % 580,
        y: 40 + (i * 47) % 440,
        vy: 14 + (i % 4) * 5,
        vx: (i % 2 === 0 ? 1 : -1) * (4 + (i % 3) * 2),
        size: 2.4 + (i % 3) * 1.2,
        phase: i * 0.9,
      });
    }
  }

  public configure(heroNode: Node | null, enterBtnNode: Node | null): void {
    if (heroNode && heroNode !== this.heroNode) {
      this.heroNode = heroNode;
      this.heroBaseY = heroNode.getPosition().y;
    }
    this.enterBtnNode = enterBtnNode;
  }

  public setAccentHex(hex: string): void {
    this.accentColor = new Color().fromHEX(hex);
  }

  update(dt: number): void {
    const step = Math.min(0.05, Math.max(0, dt));
    this.elapsed += step;
    this.angle += step * 0.35;

    if (this.heroNode?.isValid) {
      const p = this.heroNode.getPosition();
      this.heroNode.setPosition(p.x, this.heroBaseY + Math.sin(this.elapsed * 1.65) * 3.5, p.z);
    }

    const g = this.gfx;
    if (!g) return;
    g.clear();

    const breathe = 0.5 + 0.5 * Math.sin(this.elapsed * 2.2);

    // 1. 测灵台人物背后淡雅八卦光环（贴合角色肩背位置）
    const cx = 0;
    const cy = 245;
    const rOuter = 166;
    const rInner = 136;

    g.fillColor = new Color(this.accentColor.r, this.accentColor.g, this.accentColor.b, Math.round(16 + breathe * 14));
    g.circle(cx, cy, rOuter + 10);
    g.fill();

    g.lineWidth = 2;
    g.strokeColor = new Color(this.accentColor.r, this.accentColor.g, this.accentColor.b, Math.round(85 + breathe * 50));
    for (let i = 0; i < 8; i++) {
      const a0 = this.angle + (i * Math.PI) / 4;
      g.arc(cx, cy, rOuter, a0, a0 + Math.PI / 6.2, false);
      g.stroke();
    }

    g.lineWidth = 1.6;
    g.strokeColor = new Color(198, 161, 91, Math.round(95 + breathe * 55));
    for (let i = 0; i < 6; i++) {
      const a0 = -this.angle * 1.25 + (i * Math.PI) / 3;
      g.arc(cx, cy, rInner, a0, a0 + Math.PI / 5, false);
      g.stroke();
    }

    // 2. 云海暖金浮尘
    for (const d of this.dusts) {
      d.y += d.vy * step;
      d.x += Math.sin(this.elapsed + d.phase) * d.vx * step;
      if (d.y > 540) d.y = 40;
      const fade = Math.min(1, (d.y - 40) / 80) * Math.min(1, (540 - d.y) / 90);
      const a = Math.round(fade * (90 + 65 * Math.sin(this.elapsed * 2.4 + d.phase)));
      if (a <= 6) continue;
      g.fillColor = new Color(207, 160, 72, a);
      g.circle(d.x, d.y, d.size);
      g.fill();
    }

    // 3. 「踏入仙途」按钮微呼吸暖金外框提示
    if (this.enterBtnNode?.isValid) {
      const p = this.enterBtnNode.getPosition();
      const parentP = this.enterBtnNode.parent?.getPosition();
      const bx = p.x + (parentP?.x ?? 0);
      const by = p.y + (parentP?.y ?? 0);
      const ut = this.enterBtnNode.getComponent(UITransform);
      const w = (ut?.width ?? 280) + 8 + breathe * 4;
      const h = (ut?.height ?? 64) + 8 + breathe * 4;
      g.lineWidth = 2.2;
      g.strokeColor = new Color(207, 160, 72, Math.round(90 + breathe * 110));
      g.roundRect(bx - w / 2, by - h / 2, w, h, 14);
      g.stroke();
    }
  }
}
