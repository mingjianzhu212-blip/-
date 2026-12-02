import { _decorator, Color, Component, Label, Node, UIOpacity, UITransform } from 'cc';
import { ART_132 } from './ArtRegistry';
import { PACK_COLORS, setCustomSprite, setSlicedSprite } from './SubViewKit';
import { XianxiaFontManager } from './XianxiaFontManager';

const { ccclass } = _decorator;

/**
 * 破境与渡劫全屏视觉演出（100% 新版 132+55 资产贴图驱动，严禁 cc.Graphics）：
 * - 大境界渡劫：bg_12_dujie 雷劫苍穹幕布 + vfx_lightning_bolt 九霄神雷 + vfx_hit_spark 雷光爆裂 + 震屏
 * - 常规破境：vfx_aura_glow 金青灵光绽放 + ui_header_cloud 境界金榜横幅
 */
@ccclass('BreakthroughVFX')
export class BreakthroughVFX extends Component {
  private skyNode: Node | null = null;
  private auraNode: Node | null = null;
  private boltNode: Node | null = null;
  private sparkNode: Node | null = null;
  private bannerNode: Node | null = null;
  private realmLabel: Label | null = null;
  private subLabel: Label | null = null;

  private active = false;
  private elapsed = 0;
  private duration = 1.65;
  private isMajor = false;
  private shakeTarget: Node | null = null;
  private shakeBaseX = 0;
  private shakeBaseY = 0;
  private built = false;

  private ensureLayers(): void {
    if (this.built || typeof UITransform !== 'function') return;
    this.built = true;
    const ui = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    ui.setContentSize(750, 1334);

    // 1. 渡劫雷云背景幕布（bg_12_dujie）
    this.skyNode = new Node('DujieSkyBg');
    this.skyNode.layer = this.node.layer;
    setCustomSprite(this.skyNode, ART_132.scenes.dujie, 750, 1334, '#FFFFFF', 255);
    this.skyNode.addComponent(UIOpacity).opacity = 0;
    this.node.addChild(this.skyNode);

    // 2. 金青护体灵光（vfx_aura_glow）
    this.auraNode = new Node('BreakAuraGlow');
    this.auraNode.layer = this.node.layer;
    this.auraNode.setPosition(0, 90, 0);
    setCustomSprite(this.auraNode, ART_132.vfx.auraGlow, 480, 480);
    this.auraNode.addComponent(UIOpacity).opacity = 0;
    this.node.addChild(this.auraNode);

    // 3. 渡劫神雷（vfx_lightning_bolt）
    this.boltNode = new Node('BreakLightningBolt');
    this.boltNode.layer = this.node.layer;
    this.boltNode.setPosition(0, 210, 0);
    setCustomSprite(this.boltNode, ART_132.vfx.lightningBolt, 300, 620);
    this.boltNode.addComponent(UIOpacity).opacity = 0;
    this.node.addChild(this.boltNode);

    // 4. 破境爆裂光华（vfx_hit_spark）
    this.sparkNode = new Node('BreakHitSpark');
    this.sparkNode.layer = this.node.layer;
    this.sparkNode.setPosition(0, 90, 0);
    setCustomSprite(this.sparkNode, ART_132.vfx.hitSpark, 360, 360);
    this.sparkNode.addComponent(UIOpacity).opacity = 0;
    this.node.addChild(this.sparkNode);

    // 5. 境界晋升云纹横幅（ui_header_cloud）
    this.bannerNode = new Node('BreakRealmBanner');
    this.bannerNode.layer = this.node.layer;
    this.bannerNode.setPosition(0, 150, 0);
    setSlicedSprite(this.bannerNode, ART_132.ui.headerCloud, 560, 148);
    this.bannerNode.addComponent(UIOpacity).opacity = 0;
    this.node.addChild(this.bannerNode);

    const titleNode = new Node('RealmTitle');
    titleNode.layer = this.bannerNode.layer;
    titleNode.addComponent(UITransform).setContentSize(500, 56);
    titleNode.setPosition(0, 20, 0);
    this.realmLabel = titleNode.addComponent(Label);
    this.realmLabel.fontSize = 36;
    this.realmLabel.color = new Color().fromHEX(PACK_COLORS.WHITE_INK);
    XianxiaFontManager.applyToLabel(this.realmLabel);
    this.bannerNode.addChild(titleNode);

    const subNode = new Node('RealmSub');
    subNode.layer = this.bannerNode.layer;
    subNode.addComponent(UITransform).setContentSize(480, 30);
    subNode.setPosition(0, -28, 0);
    this.subLabel = subNode.addComponent(Label);
    this.subLabel.fontSize = 18;
    this.subLabel.color = new Color().fromHEX('#F4DFB0');
    XianxiaFontManager.applyToLabel(this.subLabel);
    this.bannerNode.addChild(subNode);
  }

  public play(realmName: string, major: boolean, shakeTarget?: Node | null): void {
    this.ensureLayers();
    if (!this.built) return;
    this.active = true;
    this.elapsed = 0;
    this.isMajor = major;
    this.duration = major ? 2.1 : 1.55;
    this.shakeTarget = shakeTarget ?? null;
    if (this.shakeTarget?.isValid) {
      const p = this.shakeTarget.getPosition();
      this.shakeBaseX = p.x;
      this.shakeBaseY = p.y;
    }
    if (this.realmLabel) this.realmLabel.string = realmName;
    if (this.subLabel) this.subLabel.string = major ? '九霄雷劫已过 · 大境功成' : '灵气贯通周天 · 破境飞升';
    this.node.active = true;
  }

  update(dt: number): void {
    if (!this.active) return;
    const step = Math.min(dt, 0.05);
    this.elapsed += step;
    const t = this.elapsed / this.duration;

    if (t >= 1) {
      this.active = false;
      if (this.shakeTarget?.isValid) this.shakeTarget.setPosition(this.shakeBaseX, this.shakeBaseY, 0);
      this.node.active = false;
      return;
    }

    const fadeOut = t > 0.72 ? (1 - t) / 0.28 : 1;
    const fadeIn = Math.min(1, t / 0.14);

    if (this.skyNode?.isValid) {
      const op = this.skyNode.getComponent(UIOpacity);
      if (op) op.opacity = this.isMajor ? Math.round(fadeIn * fadeOut * 175) : 0;
    }

    if (this.auraNode?.isValid) {
      const sc = 0.65 + t * 0.75;
      this.auraNode.setScale(sc, sc, 1);
      const op = this.auraNode.getComponent(UIOpacity);
      if (op) op.opacity = Math.round(fadeIn * fadeOut * 235);
    }

    if (this.boltNode?.isValid) {
      const op = this.boltNode.getComponent(UIOpacity);
      if (op) {
        const boltAlpha = this.isMajor && t < 0.55
          ? (0.45 + Math.abs(Math.sin(t * 42)) * 0.55) * (1 - t / 0.55) * 255
          : 0;
        op.opacity = Math.round(boltAlpha);
      }
    }

    if (this.sparkNode?.isValid) {
      const sc = 0.4 + Math.min(1, t * 2.2) * 0.95;
      this.sparkNode.setScale(sc, sc, 1);
      const op = this.sparkNode.getComponent(UIOpacity);
      if (op) op.opacity = t < 0.55 ? Math.round((1 - t / 0.55) * 240) : 0;
    }

    if (this.bannerNode?.isValid) {
      const sc = 0.88 + Math.sin(Math.min(1, t / 0.25) * Math.PI * 0.5) * 0.12;
      this.bannerNode.setScale(sc, sc, 1);
      const op = this.bannerNode.getComponent(UIOpacity);
      if (op) op.opacity = Math.round(fadeIn * fadeOut * 255);
    }

    if (this.shakeTarget?.isValid && t < 0.35) {
      const mag = (this.isMajor ? 10 : 5) * (1 - t / 0.35);
      this.shakeTarget.setPosition(
        this.shakeBaseX + Math.sin(this.elapsed * 95) * mag,
        this.shakeBaseY + Math.cos(this.elapsed * 82) * mag * 0.7,
        0,
      );
    }
  }
}
