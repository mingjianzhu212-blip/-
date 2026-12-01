import { GameStateData, normalizeGameState } from './GameState';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null { return this.map.get(key) ?? null; }
  setItem(key: string, value: string): void { this.map.set(key, value); }
  removeItem(key: string): void { this.map.delete(key); }
}

export class SaveManager {
  public static readonly STORAGE_KEY = 'jiuxiao_wendao_cocos_client_v1';

  constructor(private readonly storage: StorageLike) {}

  save(state: GameStateData): void {
    this.storage.setItem(SaveManager.STORAGE_KEY, JSON.stringify(state));
  }

  load(): GameStateData | null {
    const raw = this.storage.getItem(SaveManager.STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || typeof (parsed as { name?: unknown }).name !== 'string') return null;
      if ((parsed as { name: string }).name.trim().length === 0) return null;
      return normalizeGameState(parsed);
    } catch {
      return null;
    }
  }

  hasValidSave(): boolean {
    const loaded = this.load();
    return !!loaded && loaded.name.trim().length > 0;
  }

  static resolveStartScene(storage: StorageLike): 'MainGameScene' | 'CreationScene' {
    return new SaveManager(storage).hasValidSave() ? 'MainGameScene' : 'CreationScene';
  }

  clear(): void {
    this.storage.removeItem(SaveManager.STORAGE_KEY);
  }
}
