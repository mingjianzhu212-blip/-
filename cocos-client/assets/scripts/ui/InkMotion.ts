import { Node, Tween, UIOpacity, Vec3, tween } from 'cc';

/**
 * 《九霄问道》淡墨克制动效工具：
 * 仅提供柔和淡入淡出、微弹性反馈与按钮按压缩放，严禁霓虹闪光或夸张弹窗动效。
 */
export class InkMotion {
  private static ensureOpacity(node: Node): UIOpacity | null {
    if (!node || !node.isValid) return null;
    try {
      return node.getComponent(UIOpacity) ?? node.addComponent(UIOpacity);
    } catch {
      return null;
    }
  }

  /** 淡墨柔和显影（可选轻微上浮 offsetY 像素后归位）。 */
  static fadeIn(node: Node | null | undefined, duration = 0.24, offsetY = 0): void {
    if (!node || !node.isValid) return;
    const op = this.ensureOpacity(node);
    if (op && typeof tween === 'function') {
      Tween?.stopAllByTarget?.(op);
      op.opacity = 0;
      tween(op).to(duration, { opacity: 255 }, { easing: 'sineOut' }).start();
    }
    if (offsetY !== 0 && typeof tween === 'function') {
      const origin = node.getPosition();
      const targetPos = new Vec3(origin.x, origin.y, origin.z);
      node.setPosition(origin.x, origin.y - offsetY, origin.z);
      Tween?.stopAllByTarget?.(node);
      tween(node).to(duration, { position: targetPos }, { easing: 'sineOut' }).start();
    }
  }

  /** 切场景柔和淡出，结束后执行 onDone。 */
  static fadeOut(node: Node | null | undefined, duration = 0.2, onDone?: () => void): void {
    if (!node || !node.isValid) {
      onDone?.();
      return;
    }
    const op = this.ensureOpacity(node);
    if (!op || typeof tween !== 'function') {
      onDone?.();
      return;
    }
    Tween?.stopAllByTarget?.(op);
    tween(op)
      .to(duration, { opacity: 0 }, { easing: 'sineIn' })
      .call(() => onDone?.())
      .start();
  }

  /** 掷骰/重随气运微弹性反馈（克制幅度：0.96 -> 1.03 -> 1.0）。 */
  static popElastic(node: Node | null | undefined, dip = 0.96, peak = 1.03, duration = 0.18): void {
    if (!node || !node.isValid || typeof tween !== 'function') return;
    Tween?.stopAllByTarget?.(node);
    node.setScale(dip, dip, 1);
    tween(node)
      .to(duration * 0.55, { scale: new Vec3(peak, peak, 1) }, { easing: 'sineOut' })
      .to(duration * 0.45, { scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })
      .start();
  }

  /** 为可点击按钮绑定克制按压缩放（0.96 -> 1.0），返回解绑函数。 */
  static bindPressScale(node: Node | null | undefined): () => void {
    if (!node || !node.isValid) return () => undefined;
    const onDown = (): void => {
      if (!node.isValid) return;
      if (typeof tween === 'function') {
        Tween?.stopAllByTarget?.(node);
        tween(node).to(0.06, { scale: new Vec3(0.96, 0.96, 1) }, { easing: 'sineOut' }).start();
      } else {
        node.setScale(0.96, 0.96, 1);
      }
    };
    const onUp = (): void => {
      if (!node.isValid) return;
      if (typeof tween === 'function') {
        Tween?.stopAllByTarget?.(node);
        tween(node).to(0.1, { scale: new Vec3(1, 1, 1) }, { easing: 'sineOut' }).start();
      } else {
        node.setScale(1, 1, 1);
      }
    };
    node.on('touch-start', onDown);
    node.on('touch-end', onUp);
    node.on('touch-cancel', onUp);
    return () => {
      if (!node.isValid) return;
      node.off('touch-start', onDown);
      node.off('touch-end', onUp);
      node.off('touch-cancel', onUp);
    };
  }
}
