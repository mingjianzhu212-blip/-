import { _decorator, Color, Component, Node, Sprite, UIOpacity, UITransform } from 'cc';
import { ART_132 } from './ArtRegistry';
import { setCustomSprite } from './SubViewKit';

const { ccclass } = _decorator;

/**
 * 洞府修炼灵气大阵特效（100% 新版透明 VFX 贴图驱动，严禁 cc.Graphics）：
 * - 脚下缓慢自转的太极八卦聚灵阵（vfx_taiji_array）
 * - 破境/丹田满溢时触发金青护体灵晕（vfx_aura_glow）
 * - 渡劫天雷脉冲（vfx_lightning_bolt）与打坐灵波爆发
 */
@ccclass('CaveAuraVFX')
export class CaveAuraVFX extends Component {
  private taijiNode: Node | null = null;
  private auraNode: Node | null = null;
  private lightningNode: Node | null = null;
  private heroNode: Node | null = null;
  private centerX = 0;
  private centerY = 148;
  private heroBaseY = 148;
  private time = 0;
  private expRatio = 0;
  private isFull = false;
  private isMajor = false;
  private sitPulse = 0;
  private lotusPulse = 0;
  private lightningTimer = 0;
  private built = false;

  onLoad(): void {
    this.ensureSprites();
  }

  private ensureSprites(): void {
    if (this.built || typeof UITransform !== 'function') return;
    this.built = true;
    const ui = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    ui.setContentSize(750, 1334);

    // 1. 脚下缓慢自转的太极八卦聚灵阵
    this.taijiNode = new Node('VfxTaijiArray');
    this.taijiNode.layer = this.node.layer;
    this.taijiNode.setPosition(this.centerX, this.centerY - 46, 0);
    setCustomSprite(this.taijiNode, ART_132.vfx.taijiArray, 370, 370, '#FFFFFF', 185);
    this.taijiNode.addComponent(UIOpacity).opacity = 185;
    this.node.addChild(this.taijiNode);

    // 2. 破境与丹田满溢护体灵晕
    this.auraNode = new Node('VfxAuraGlow');
    this.auraNode.layer = this.node.layer;
    this.auraNode.setPosition(this.centerX, this.centerY, 0);
    setCustomSprite(this.auraNode, ART_132.vfx.auraGlow, 330, 330, '#FFFFFF', 0);
    this.auraNode.addComponent(UIOpacity).opacity = 0;
    this.node.addChild(this.auraNode);

    // 3. 渡劫天雷瞬闪层
    this.lightningNode = new Node('VfxCaveLightning');
    this.lightningNode.layer = this.node.layer;
    this.lightningNode.setPosition(this.centerX, this.centerY + 88, 0);
    setCustomSprite(this.lightningNode, ART_132.vfx.lightningBolt, 210, 420, '#FFFFFF', 0);
    this.lightningNode.addComponent(UIOpacity).opacity = 0;
    this.node.addChild(this.lightningNode);
  }

  public configure(centerX: number, centerY: number, heroNode: Node | null): void {
    this.centerX = centerX;
    this.centerY = centerY;
    this.heroNode = heroNode;
    if (heroNode) this.heroBaseY = heroNode.getPosition().y;
    this.ensureSprites();
    this.taijiNode?.setPosition(centerX, centerY - 46, 0);
    this.auraNode?.setPosition(centerX, centerY, 0);
    this.lightningNode?.setPosition(centerX, centerY + 88, 0);
  }

  public setAuraState(ratio: number, full: boolean, majorTribulation: boolean): void {
    this.expRatio = Math.max(0, Math.min(1, ratio));
    this.isFull = full;
    this.isMajor = majorTribulation;
  }

  public pulseSitRipple(): void {
    this.sitPulse = 1.0;
  }

  public pulseBreakthroughLotus(): void {
    this.lotusPulse = 1.0;
  }

  public pulseTribulationLightning(): void {
    this.lightningTimer = 0.85;
    this.lotusPulse = 1.0;
  }

  update(dt: number): void {
    if (!this.built) return;
    const step = Math.min(dt, 0.05);
    this.time += step;
    if (this.sitPulse > 0) this.sitPulse = Math.max(0, this.sitPulse - step * 1.9);
    if (this.lotusPulse > 0) this.lotusPulse = Math.max(0, this.lotusPulse - step * 1.15);
    if (this.lightningTimer > 0) this.lightningTimer = Math.max(0, this.lightningTimer - step);

    // 1. 太极阵匀速自转 + 呼吸脉冲
    if (this.taijiNode?.isValid) {
      const speed = this.isFull ? 28 : 14;
      const deg = (this.time * speed) % 360;
      (this.taijiNode as unknown as { setRotationFromEuler?: (x: number, y: number, z: number) => void })
        .setRotationFromEuler?.(0, 0, -deg);
      const sc = 0.96 + Math.sin(this.time * 2.1) * 0.03 + this.sitPulse * 0.08 + this.lotusPulse * 0.14;
      this.taijiNode.setScale(sc, sc * 0.86, 1);
      const op = this.taijiNode.getComponent(UIOpacity);
      if (op) {
        op.opacity = Math.min(255, Math.round(145 + this.expRatio * 55 + (this.isFull ? 40 : 0) + this.sitPulse * 35));
      }
    }

    // 2. 满溢/破境护体灵晕
    if (this.auraNode?.isValid) {
      const activeAlpha = this.isFull
        ? 145 + Math.sin(this.time * 4.2) * 55
        : this.lotusPulse * 235 + this.sitPulse * 125;
      const op = this.auraNode.getComponent(UIOpacity);
      if (op) op.opacity = Math.max(0, Math.min(255, Math.round(activeAlpha)));
      const sc = 0.92 + Math.sin(this.time * 3.0) * 0.06 + this.lotusPulse * 0.28 + this.sitPulse * 0.12;
      this.auraNode.setScale(sc, sc, 1);
      const sp = this.auraNode.getComponent(Sprite);
      if (sp) {
        sp.color = this.isMajor
          ? new Color(255, 224, 152, 255)
          : new Color(255, 255, 255, 255);
      }
    }

    // 3. 天雷闪落
    if (this.lightningNode?.isValid) {
      const op = this.lightningNode.getComponent(UIOpacity);
      if (op) {
        op.opacity = this.lightningTimer > 0
          ? Math.round((0.55 + Math.abs(Math.sin(this.lightningTimer * 36)) * 0.45) * Math.min(1, this.lightningTimer * 2) * 255)
          : 0;
      }
    }

    // 4. 悬空主角微微起伏
    if (this.heroNode?.isValid) {
      const p = this.heroNode.getPosition();
      const bob = Math.sin(this.time * 2.0) * 5.0 + this.sitPulse * 4.0;
      this.heroNode.setPosition(p.x, this.heroBaseY + bob, p.z);
    }
  }
}
