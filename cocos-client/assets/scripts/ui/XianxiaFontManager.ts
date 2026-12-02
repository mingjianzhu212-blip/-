import { Label, Node, resources } from 'cc';

const FONT_RES_PATH = 'fonts/LXGWWenKai-Regular';
const FALLBACK_FONT_FAMILY = '"LXGW WenKai", "STKaiti", "KaiTi", "FangSong", serif';

/**
 * 全局国风字体管理器（霞鹜文楷 LXGW WenKai，SIL OFL 免费商用）：
 * 异步加载 resources/fonts/LXGWWenKai-Regular.ttf 后，统一替换全场景与动态子页面的默认系统黑体。
 */
export class XianxiaFontManager {
  private static cachedFont: unknown = null;
  private static loading = false;
  private static pendingRoots = new Set<Node>();

  public static preloadAndApply(root: Node | null): void {
    if (root) {
      this.pendingRoots.add(root);
      this.applyTree(root);
    }
    if (this.cachedFont || this.loading) return;
    if (!resources || typeof resources.load !== 'function') return;
    this.loading = true;

    const loadAny = resources.load as unknown as (
      path: string,
      cb: (err: unknown, asset: unknown) => void,
    ) => void;
    loadAny(FONT_RES_PATH, (err, asset) => {
      this.loading = false;
      if (err || !asset) return;
      this.cachedFont = asset;
      for (const node of [...this.pendingRoots]) {
        if (node?.isValid) this.applyTree(node);
        else this.pendingRoots.delete(node);
      }
    });
  }

  public static applyToLabel(label: Label | null | undefined): void {
    if (!label || !label.isValid) return;
    const lblAny = label as unknown as {
      font?: unknown;
      useSystemFont?: boolean;
      fontFamily?: string;
    };
    if (this.cachedFont) {
      if (lblAny.font !== this.cachedFont) {
        lblAny.useSystemFont = false;
        lblAny.font = this.cachedFont;
      }
    } else {
      lblAny.fontFamily = FALLBACK_FONT_FAMILY;
    }
  }

  public static applyTree(node: Node | null | undefined): void {
    if (!node || !node.isValid) return;
    const lbl = node.getComponent(Label);
    if (lbl) this.applyToLabel(lbl);
    for (const child of node.children) {
      this.applyTree(child);
    }
  }
}
