import { FATE_POOL, FateConfig, PATHS, PathConfig, PathId, RANDOM_NAMES, SexId } from '../data/GameConfigs';
import { AptitudeSnapshot, calculateAptitudes } from './AptitudeSystem';

export type { AptitudeSnapshot } from './AptitudeSystem';

export class CreationLogic {
  public sex: SexId = 'm';
  public name = '青玄子';
  public path: PathId = 'sword';
  public fates: [FateConfig, FateConfig, FateConfig] = [FATE_POOL[0], FATE_POOL[2], FATE_POOL[5]];
  public lockedSlots: [boolean, boolean, boolean] = [false, false, false];
  /** 可选既有 mind；不写入旧存档结构，仅在内存中优先采用。 */
  public existingMind: number | null = null;

  getPathConfig(): PathConfig {
    return PATHS.find(p => p.id === this.path) ?? PATHS[0];
  }

  setSex(sex: SexId): void {
    this.sex = sex;
  }

  setPath(path: PathId): void {
    this.path = path;
  }

  setExistingMind(value: unknown): void {
    this.existingMind = typeof value === 'number' && Number.isFinite(value) ? value : null;
  }

  rollRandomName(rng: () => number = Math.random): string {
    const idx = Math.floor(rng() * RANDOM_NAMES.length) % RANDOM_NAMES.length;
    this.name = RANDOM_NAMES[idx];
    return this.name;
  }

  /** 三个气运槽均可独立锁定；全部锁定时重骰不产生变化。 */
  toggleLock(slotIndex: number): boolean {
    if (slotIndex < 0 || slotIndex > 2) return false;
    this.lockedSlots[slotIndex] = !this.lockedSlots[slotIndex];
    return true;
  }

  rerollFates(rng: () => number = Math.random): [FateConfig, FateConfig, FateConfig] {
    const usedIds = new Set(this.fates.filter((_, i) => this.lockedSlots[i]).map(f => f.id));
    const pool = FATE_POOL.filter(f => !usedIds.has(f.id));
    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    for (let i = 0; i < 3; i++) {
      if (!this.lockedSlots[i]) {
        const next = pool.pop();
        if (next) this.fates[i] = next;
      }
    }
    return this.fates;
  }

  getAptitudes(): AptitudeSnapshot {
    return calculateAptitudes(this.path, this.fates, this.existingMind);
  }

  toCreationPayload(): { sex: SexId; name: string; path: PathId; fateIds: [string, string, string] } {
    return {
      sex: this.sex,
      name: this.name.trim() || '无名散修',
      path: this.path,
      fateIds: [this.fates[0].id, this.fates[1].id, this.fates[2].id],
    };
  }
}
