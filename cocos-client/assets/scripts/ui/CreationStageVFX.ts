import { _decorator, Color, Component, Node, Sprite, UIOpacity, UITransform } from 'cc';
import { ART_132 } from './ArtRegistry';
import { setCustomSprite } from './SubViewKit';

const { ccclass } = _decorator;

/**
 * 测灵台创角舞台灵阵特效（100% 新版透明 VFX 贴图驱动，严禁 cc.Graphics）：
 * 复用 vfx_taiji_array 与 vfx_aura_glow 烘托测灵台仙气。
 */
@ccclass('CreationStageVFX')
export class CreationStageVFX extends Component {
  private taijiNode: Node | null = null;
  private auraNode: Node | null = null;
  private heroNode: Node | null = null;
  private enterBtnNode: Node | null = null;
  private heroBaseY = 0;
  private time = 0;
  private accentHex = '#4A7C6F';
  private built = false;

  onLoad(): void {
    this.ensureSprites();
  }

  private ensureSprites(): void {
    if (this.built || typeof UITransform !== 'function') return;
    this.built = true;
    const ui = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    ui.setContentSize(750, 1334);

    this.taijiNode = new Node('CreationTaijiVfx');
    this.taijiNode.layer = this.node.layer;
    this.taijiNode.setPosition(0, 132, 0);
    setCustomSprite(this.taijiNode, ART_132.vfx.taijiArray, 340, 340, '#FFFFFF', 145);
    this.taijiNode.addComponent(UIOpacity).opacity = 145;
    this.node.addChild(this.taijiNode);

    this.auraNode = new Node('CreationAuraVfx');
    this.auraNode.layer = this.node.layer;
    this.auraNode.setPosition(0, 190, 0);
    setCustomSprite(this.auraNode, ART_132.vfx.auraGlow, 300, 300, '#FFFFFF', 110);
    this.auraNode.addComponent(UIOpacity).opacity = 110;
    this.node.addChild(this.auraNode);
  }

  public configure(heroNode: Node | null, enterBtnNode: Node | null): void {
    this.heroNode = heroNode;
    this.enterBtnNode = enterBtnNode;
    if (heroNode) {
      const p = heroNode.getPosition();
      this.heroBaseY = p.y;
      this.ensureSprites();
      this.taijiNode?.setPosition(p.x, p.y - 68, 0);
      this.auraNode?.setPosition(p.x, p.y, 0);
    }
  }

  public setAccentHex(hex: string): void {
    this.accentHex = hex || '#4A7C6F';
    const sp = this.auraNode?.getComponent(Sprite);
    if (sp) sp.color = new Color().fromHEX(this.accentHex);
  }

  update(dt: number): void {
    if (!this.built) return;
    const step = Math.min(dt, 0.05);
    this.time += step;

    if (this.taijiNode?.isValid) {
      const deg = (this.time * 12) % 360;
      (this.taijiNode as unknown as { setRotationFromEuler?: (x: number, y: number, z: number) => void })
        .setRotationFromEuler?.(0, 0, -deg);
    }
    if (this.auraNode?.isValid) {
      const op = this.auraNode.getComponent(UIOpacity);
      if (op) op.opacity = Math.round(95 + Math.sin(this.time * 2.4) * 35);
    }
    if (this.heroNode?.isValid) {
      const p = this.heroNode.getPosition();
      this.heroNode.setPosition(p.x, this.heroBaseY + Math.sin(this.time * 2.0) * 4.5, p.z);
    }
    if (this.enterBtnNode?.isValid) {
      const sc = 1 + Math.sin(this.time * 2.8) * 0.014;
      this.enterBtnNode.setScale(sc, sc, 1);
    }
  }
}
