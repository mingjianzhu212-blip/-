import { Color, Label, Node, Sprite, SpriteFrame, UITransform, resources } from 'cc';
import { ArtLoader } from '../core/ArtLoader';
import { ArtResourceKey } from '../data/AssetPaths';
import { THEME_COLORS } from '../data/ThemeTokens';

/** Cocos 资源适配器：所有业务图只允许经此加载，失败即宣纸印章占位。 */
export class CocosArtLoader {
  private static instance: CocosArtLoader | null = null;
  private readonly loader = new ArtLoader<SpriteFrame>({
    load: path => new Promise<SpriteFrame>((resolve, reject) => {
      resources.load(`${path}/spriteFrame`, SpriteFrame, (err, asset) => {
        if (err || !asset) reject(err ?? new Error(`empty art: ${path}`));
        else resolve(asset);
      });
    }),
  });

  static get shared(): CocosArtLoader {
    if (!CocosArtLoader.instance) CocosArtLoader.instance = new CocosArtLoader();
    return CocosArtLoader.instance;
  }

  async apply(sprite: Sprite, key: ArtResourceKey): Promise<boolean> {
    const result = await this.loader.load(key);
    if (!sprite.isValid) return result.fallback;
    if (!result.fallback && result.asset) {
      const transform = sprite.node.getComponent(UITransform);
      const width = transform?.width ?? 0;
      const height = transform?.height ?? 0;
      sprite.spriteFrame = result.asset;
      if (transform && width && height) transform.setContentSize(width, height);
      sprite.color = new Color(255, 255, 255, 255);
      this.removeStamp(sprite.node);
      return false;
    }
    sprite.spriteFrame = null;
    sprite.color = new Color().fromHEX(THEME_COLORS.XUAN_BG);
    this.ensureStamp(sprite.node, result.label);
    return true;
  }

  private ensureStamp(parent: Node, text: string): void {
    let stamp = parent.getChildByName('ArtFallbackStamp');
    if (!stamp) {
      stamp = new Node('ArtFallbackStamp');
      stamp.addComponent(UITransform).setContentSize(180, 180);
      parent.addChild(stamp);
      const label = stamp.addComponent(Label);
      label.string = text;
      label.fontSize = 54;
      label.fontFamily = 'KaiTi';
      label.color = new Color().fromHEX(THEME_COLORS.CINNABAR);
      label.overflow = Label.Overflow.NONE;
    }
    const transform = parent.getComponent(UITransform);
    const size = Math.max(96, Math.min(transform?.width ?? 180, transform?.height ?? 180) * 0.42);
    stamp.getComponent(UITransform)?.setContentSize(size, size);
    stamp.setPosition(0, 0, 0);
  }

  private removeStamp(parent: Node): void {
    parent.getChildByName('ArtFallbackStamp')?.destroy();
  }
}
