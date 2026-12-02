import { resources, Sprite, SpriteFrame } from 'cc';

/**
 * 唯一允许的美术加载入口。
 * 红线约束：严禁用 cc.Graphics 代码画图凑数；缺图必须显式报错并停止。
 */
export class ArtLoader {
  public static applySprite(target: Sprite | null, resourcePath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!target) {
        reject(new Error(`[ArtLoader] 目标 Sprite 节点缺失，路径: ${resourcePath}`));
        return;
      }
      resources.load(resourcePath, SpriteFrame, (err, sf) => {
        if (err || !sf) {
          const msg = `[ArtLoader] 缺失指定美术资源，严禁代码替代绘制: ${resourcePath}`;
          console.error(msg, err);
          reject(new Error(msg));
          return;
        }
        if (target.isValid) {
          const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
          if (sizeModeEnum?.CUSTOM !== undefined) {
            (target as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
          }
          target.spriteFrame = sf;
        }
        resolve();
      });
    });
  }
}
