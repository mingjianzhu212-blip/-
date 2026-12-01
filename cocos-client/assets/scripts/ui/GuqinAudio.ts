/**
 * 《九霄问道》零体积程序化国风音效引擎（纯 WebAudio 泛音合成，0 KB 外部音频体积）。
 * 自动兼容浏览器/微信 WebAudio 与 Node 离线单测环境（无 AudioContext 时静默跳过）。
 */
interface MinimalOsc {
  type: string;
  frequency: { setValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void };
  connect(dest: unknown): void;
  start(when?: number): void;
  stop(when?: number): void;
}
interface MinimalGain {
  gain: { setValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void };
  connect(dest: unknown): void;
}
interface MinimalAudioCtx {
  currentTime: number;
  state: string;
  destination: unknown;
  resume?: () => Promise<void>;
  createOscillator(): MinimalOsc;
  createGain(): MinimalGain;
}

const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0] as const; // 宫 商 角 徵 羽

export class GuqinAudio {
  public static muted = false;
  private static ctx: MinimalAudioCtx | null = null;

  private static getContext(): MinimalAudioCtx | null {
    if (this.muted) return null;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume?.();
      return this.ctx;
    }
    const g = globalThis as unknown as {
      AudioContext?: new () => MinimalAudioCtx;
      webkitAudioContext?: new () => MinimalAudioCtx;
    };
    const Ctor = g.AudioContext ?? g.webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      if (this.ctx.state === 'suspended') void this.ctx.resume?.();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private static tone(freq: number, duration: number, peakGain: number, oscType = 'sine', delay = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = oscType;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(Math.max(0.0001, peakGain), t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch {
      // 静默容错
    }
  }

  /** 吐纳打坐：温润木鱼泛音 */
  static playWoodblock(): void {
    this.tone(520, 0.14, 0.08, 'triangle', 0);
    this.tone(780, 0.08, 0.03, 'sine', 0.01);
  }

  /** 底部五页签切换：古琴宫商角徵羽散音+泛音 */
  static playGuqin(tabIndex: number): void {
    const base = PENTATONIC_HZ[Math.abs(tabIndex) % PENTATONIC_HZ.length];
    this.tone(base, 0.42, 0.07, 'triangle', 0);
    this.tone(base * 2, 0.28, 0.025, 'sine', 0.015);
  }

  /** 展开宣纸卷轴/储物袋/丹器谱：清润双泛音 */
  static playScroll(): void {
    this.tone(392.0, 0.16, 0.045, 'sine', 0);
    this.tone(587.33, 0.22, 0.035, 'sine', 0.04);
  }

  /** 破境道钟（major=true 时奏响大境界三重青铜道钟与远山低频雷鸣） */
  static playBell(major = false): void {
    if (!major) {
      this.tone(523.25, 0.75, 0.09, 'sine', 0);
      this.tone(1046.5, 0.45, 0.035, 'sine', 0.02);
      return;
    }
    // 三重道钟 + 低频远雷共鸣
    this.tone(98.0, 1.35, 0.11, 'triangle', 0);
    [0, 0.28, 0.58].forEach((delay, idx) => {
      const f = [392.0, 440.0, 523.25][idx];
      this.tone(f, 1.1, 0.095, 'sine', delay);
      this.tone(f * 2, 0.65, 0.04, 'sine', delay + 0.02);
    });
  }
}
