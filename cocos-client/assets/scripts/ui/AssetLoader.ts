import { resources, Sprite, SpriteFrame } from 'cc';

const frameCache = new Map<string, SpriteFrame>();

export function loadSpriteFrame(path: string): Promise<SpriteFrame> {
  const cached = frameCache.get(path);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve, reject) => {
    resources.load(path, SpriteFrame, (err, sf) => {
      if (err || !sf) {
        reject(err ?? new Error(`Failed to load SpriteFrame: ${path}`));
        return;
      }
      frameCache.set(path, sf);
      resolve(sf);
    });
  });
}

export async function applySprite(sprite: Sprite | null, path: string): Promise<void> {
  if (!sprite) return;
  try {
    const sf = await loadSpriteFrame(path);
    if (sprite.isValid) {
      sprite.spriteFrame = sf;
    }
  } catch {
    // 降级静默处理，避免阻断场景渲染
  }
}
