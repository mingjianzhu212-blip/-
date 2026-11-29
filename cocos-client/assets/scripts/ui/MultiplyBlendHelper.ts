import { _decorator, Component, Sprite, gfx } from 'cc';
const { ccclass, property } = _decorator;

/**
 * 淡墨立绘「融纸去白底」组件（对应网页版 CSS mix-blend-mode: multiply）。
 * 挂在男修、女修、太虚真人、沈碑、崔九等淡墨宣纸底立绘 Sprite 节点上，
 * 可直接将宣纸白底融入下方场景，避免生硬贴纸白边。
 *
 * 注意：若项目采用自带透明通道的抠图 PNG，可关闭此组件。
 */
@ccclass('MultiplyBlendHelper')
export class MultiplyBlendHelper extends Component {
  @property({ tooltip: '是否在启动时自动启用正片叠底混合（适合淡墨宣纸白底立绘）' })
  enableMultiply = true;

  onLoad(): void {
    if (!this.enableMultiply) return;
    const sprite = this.getComponent(Sprite);
    if (!sprite) return;
    // Cocos Creator 3.8: 通过自定义材质实例覆写 BlendState (DST_COLOR, ZERO) 实现正片叠底
    const mat = sprite.getMaterialInstance(0);
    if (mat && mat.passes && mat.passes[0]) {
      mat.overridePipelineStates({
        blendState: {
          targets: [
            {
              blend: true,
              blendSrc: gfx.BlendFactor.DST_COLOR,
              blendDst: gfx.BlendFactor.ZERO,
              blendSrcAlpha: gfx.BlendFactor.ONE,
              blendDstAlpha: gfx.BlendFactor.ONE_MINUS_SRC_ALPHA,
            },
          ],
        },
      });
    }
  }
}
