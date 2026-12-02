import { Gender, PathId, PlayerState } from '../data/GameTypes';
import { LIFE_MAX } from '../data/CultivationConfig';

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SAVE_KEY = 'jiuxiao_wendao_cocos_v1';

export function needOf(rank: number): number {
  return Math.floor(40 * Math.pow(1.85, Math.max(0, rank)));
}

export function lifeStageOf(rank: number): number {
  const k = Math.max(0, Math.min(25, Math.floor(rank)));
  if (k <= 8) return 0;
  if (k <= 20) return 1 + Math.floor((k - 9) / 3);
  return k - 16;
}

export function createInitialState(opts?: {
  sex?: Gender;
  name?: string;
  path?: PathId;
  rootIdx?: number;
  fateIds?: [string, string, string];
}): PlayerState {
  return {
    created: false,
    sex: opts?.sex ?? 'm',
    name: opts?.name ?? '青玄子',
    path: opts?.path ?? 'sword',
    curTab: 'cave',
    rootIdx: opts?.rootIdx ?? 2,
    fateIds: opts?.fateIds ?? ['f1', 'f3', 'f6'],
    rank: 0,
    exp: 0,
    need: needOf(0),
    stone: 120,
    wisdom: 0,
    firstSitDone: false,
    herb: 0,
    dan: 0,
    mirror: 0,
    arrayItem: 0,
    tianji: 0,
    egg: 1,
    petOut: false,
    weaponLv: 0,
    gongLvs: [0, 0, 0],
    wu: { sword: 0, dan: 0, array: 0 },
    plots: [0, 0, 0],
    alchemyN: 0,
    farmN: 0,
    towerMax: 0,
    secLayers: 0,
    arenaWins: 0,
    steleMet: false,
    failBonus: 0,
    lifeLeft: LIFE_MAX[0],
    lifeMax: LIFE_MAX[0],
    gen: 1,
    dao: 0,
    rep: 0,
    storyClaimed: {},
    guideStep: 0,
    guideDone: false,
    gourdQi: 18,
    gourdMax: 60,
    checkinDone: false,
  };
}

export class StateStore {
  public state: PlayerState;
  private listeners: Array<(s: PlayerState) => void> = [];
  private storage: StorageAdapter | null;

  constructor(storage?: StorageAdapter | null, initial?: PlayerState) {
    this.storage = storage ?? null;
    this.state = initial ?? this.load() ?? createInitialState();
  }

  public subscribe(fn: (s: PlayerState) => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  public notify(): void {
    this.save();
    for (const fn of this.listeners) {
      fn(this.state);
    }
  }

  public save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota errors in restricted WebViews
    }
  }

  public load(): PlayerState | null {
    if (!this.storage) return null;
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return null;
      return { ...createInitialState(), ...JSON.parse(raw) };
    } catch {
      return null;
    }
  }
}
