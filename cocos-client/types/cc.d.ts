declare module 'cc' {
  export const profiler: {
    _showFPS: boolean;
  };
  export const _decorator: {
    ccclass(name: string): ClassDecorator;
    property(...args: any[]): PropertyDecorator;
  };

  export class Component {
    node: Node;
    isValid: boolean;
    enabled: boolean;
    destroy(): boolean;
    getComponent<T>(type: new (...args: any[]) => T): T | null;
    addComponent<T>(type: new (...args: any[]) => T): T;
    onLoad?(): void;
    onEnable?(): void;
    onDisable?(): void;
    onDestroy?(): void;
    start?(): void;
    update?(dt: number): void;
    schedule?(callback: () => void, interval?: number): void;
    scheduleOnce?(callback: () => void, delay?: number): void;
  }

  export class Node {
    constructor(name?: string);
    active: boolean;
    isValid: boolean;
    parent: Node | null;
    children: Node[];
    name: string;
    layer: number;
    components: Component[];
    getComponent<T>(type: new (...args: any[]) => T): T | null;
    getComponents<T>(type: new (...args: any[]) => T): T[];
    addComponent<T>(type: new (...args: any[]) => T): T;
    addChild(child: Node): void;
    on(event: string, callback: (...args: any[]) => void, target?: unknown): void;
    off(event: string, callback?: (...args: any[]) => void, target?: unknown): void;
    getChildByName(name: string): Node | null;
    getChildByPath(path: string): Node | null;
    getWorldPosition(out?: Vec3): Vec3;
    getPosition(): Vec3;
    setPosition(x: number, y?: number, z?: number): void;
    setScale(x: number, y?: number, z?: number): void;
    destroy(): boolean;
  }

  export class Vec3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
  }

  export class UITransform extends Component {
    width: number;
    height: number;
    setContentSize(width: number, height: number): void;
  }

  export class UIOpacity extends Component {
    opacity: number;
  }

  export class Graphics extends Component {
    lineWidth: number;
    strokeColor: Color;
    fillColor: Color;
    clear(): void;
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    arc(cx: number, cy: number, r: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void;
    circle(cx: number, cy: number, r: number): void;
    roundRect(x: number, y: number, w: number, h: number, r: number): void;
    stroke(): void;
    fill(): void;
  }

  export class Tween<T = unknown> {
    to(duration: number, props: Record<string, unknown>, opts?: { easing?: string }): this;
    call(callback: () => void): this;
    start(): this;
    stop(): this;
  }

  export function tween<T>(target: T): Tween<T>;
  export namespace Tween {
    export function stopAllByTarget(target: unknown): void;
  }

  export class Sprite extends Component {
    spriteFrame: SpriteFrame | null;
    fillRange: number;
    color: Color;
    static Type: { SIMPLE: number; SLICED: number; TILED: number; FILLED: number };
    static FillType: { HORIZONTAL: number; VERTICAL: number; RADIAL: number };
    type: number;
    fillType: number;
    getMaterialInstance(index: number): Material | null;
    markForUpdateRenderData?(enable?: boolean): void;
  }

  export class SpriteFrame {}

  export class Label extends Component {
    string: string;
    color: Color;
    fontSize: number;
    fontFamily: string;
    static Overflow: { NONE: number; CLAMP: number; SHRINK: number; RESIZE_HEIGHT: number };
    overflow: number;
  }

  export class EditBox extends Component {
    string: string;
    textLabel: Label | null;
    placeholderLabel: Label | null;
  }

  export class ProgressBar extends Component {
    progress: number;
  }

  export class Button extends Component {
    static EventType: { CLICK: string };
    interactable: boolean;
    normalColor: Color;
    hoverColor: Color;
    pressedColor: Color;
    disabledColor: Color;
  }

  export class Color {
    r: number;
    g: number;
    b: number;
    a: number;
    constructor(r?: number, g?: number, b?: number, a?: number);
    fromHEX(hex: string): this;
    clone(): Color;
  }

  export interface MaterialPass {
    overridePipelineStates(state: {
      blendState: {
        targets: Array<{
          blend: boolean;
          blendSrc: number;
          blendDst: number;
          blendSrcAlpha: number;
          blendDstAlpha: number;
        }>;
      };
    }): void;
  }

  export class Material {
    passes: MaterialPass[];
    overridePipelineStates(state: {
      blendState: {
        targets: Array<{
          blend: boolean;
          blendSrc: number;
          blendDst: number;
          blendSrcAlpha: number;
          blendDstAlpha: number;
        }>;
      };
    }): void;
  }

  export const resources: {
    load(
      path: string,
      type: new (...args: any[]) => any,
      callback: (err: Error | null, asset: SpriteFrame) => void
    ): void;
  };

  export const sys: {
    isMobile: boolean;
    localStorage: {
      getItem(key: string): string | null;
      setItem(key: string, value: string): void;
      removeItem(key: string): void;
    };
    getSafeArea?: () => { x: number; y: number; width: number; height: number };
  };

  export const view: {
    getVisibleSize(): { width: number; height: number };
  };

  export class Canvas extends Component {
    cameraComponent: { visibility: number; near: number } | null;
  }

  export const Layers: {
    Enum: {
      UI_2D: number;
    };
  };

  export const assetManager: {
    loadAny(options: { uuid: string }, callback: (err: Error | null, asset: SpriteFrame) => void): void;
  };

  export const director: {
    getScene(): Node | null;
    loadScene(name: string): void;
    addPersistRootNode?(node: Node): void;
  };

  export const gfx: {
    BlendFactor: {
      ZERO: number;
      ONE: number;
      SRC_COLOR: number;
      ONE_MINUS_SRC_COLOR: number;
      SRC_ALPHA: number;
      ONE_MINUS_SRC_ALPHA: number;
      DST_COLOR: number;
      ONE_MINUS_DST_COLOR: number;
      DST_ALPHA: number;
      ONE_MINUS_DST_ALPHA: number;
    };
  };
}
