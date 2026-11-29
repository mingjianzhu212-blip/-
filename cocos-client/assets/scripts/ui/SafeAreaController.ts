import { _decorator, Component, Node, sys, view } from 'cc';

const { ccclass } = _decorator;

interface SafeInsets { top: number; bottom: number }

/** 750×1334 设计分辨率下的刘海屏/底部手势条适配。 */
@ccclass('SafeAreaController')
export class SafeAreaController extends Component {
  private applied = new Map<Node, number>();

  onLoad(): void { this.apply(); }
  onEnable(): void { this.apply(); }

  private insets(): SafeInsets {
    const visible = view.getVisibleSize();
    const getter = (sys as unknown as { getSafeArea?: () => { x: number; y: number; width: number; height: number } }).getSafeArea;
    if (typeof getter === 'function') {
      const rect = getter.call(sys);
      if (rect && rect.width > 0 && rect.height > 0 && visible.height > 0) {
        const scale = 1334 / visible.height;
        return {
          top: Math.max(0, (visible.height - rect.y - rect.height) * scale),
          bottom: Math.max(0, rect.y * scale),
        };
      }
    }
    return (sys as unknown as { isMobile?: boolean }).isMobile ? { top: 44, bottom: 34 } : { top: 0, bottom: 0 };
  }

  private apply(): void {
    const { top, bottom } = this.insets();
    const topNode = this.node.getChildByPath('MainGameLayer/TopHudBar');
    const bottomNode = this.node.getChildByPath('MainGameLayer/BottomTabBar');
    const guideNode = this.node.getChildByPath('GuideOverlayLayer/GuideBarRoot');
    if (topNode) this.shift(topNode, -top);
    if (bottomNode) this.shift(bottomNode, bottom);
    if (guideNode) this.shift(guideNode, bottom);

    const create = this.node.getChildByPath('CreateRoleLayer');
    if (create) {
      const scale = Math.max(0.88, Math.min(1, (1334 - top - bottom) / 1334));
      create.setScale(scale, scale, 1);
      create.setPosition(0, (bottom - top) / 2, 0);
    }
  }

  private shift(node: Node, delta: number): void {
    if (!this.applied.has(node)) this.applied.set(node, node.getPosition().y);
    const base = this.applied.get(node) ?? 0;
    const pos = node.getPosition();
    node.setPosition(pos.x, base + delta, pos.z);
  }
}
