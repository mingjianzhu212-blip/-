declare module 'cc' {
  export const _decorator: {
    ccclass(name: string): ClassDecorator;
    property(...args: any[]): PropertyDecorator;
  };

  export class Component {
    node: Node;
    isValid: boolean;
    getComponent<T>(type: new (...args: any[]) => T): T | null;
    addComponent<T>(type: new (...args: any[]) => T): T;
    onLoad?(): void;
    onEnable?(): void;
    onDisable?(): void;
    onDestroy?(): void;
    start?(): void;
    update?(dt: number): void;
  }

  export class Node {
    constructor(name?: string);
    active: boolean;
    parent: Node | null;
    children: Node[];
    name: string;
    getComponent<T>(type: new (...args: any[]) => T): T | null;
    addComponent<T>(type: new (...args: any[]) => T): T;
    addChild(child: Node): void;
    on(event: string, callback: (...args: any[]) => void, target?: unknown): void;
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

  export class Sprite extends Component {
    spriteFrame: SpriteFrame | null;
    fillRange: number;
    color: Color;
    static Type: { SIMPLE: number; SLICED: number; TILED: number; FILLED: number };
    static FillType: { HORIZONTAL: number; VERTICAL: number; RADIAL: number };
    type: number;
    fillType: number;
    getMaterialInstance(index: number): Material | null;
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
  }

  export class ProgressBar extends Component {
    progress: number;
  }

  export class Button extends Component {
    interactable: boolean;
  }

  export class Color {
    constructor(r?: number, g?: number, b?: number, a?: number);
    fromHEX(hex: string): this;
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

  export const director: {
    getScene(): { name: string } | null;
    loadScene(name: string): void;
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
