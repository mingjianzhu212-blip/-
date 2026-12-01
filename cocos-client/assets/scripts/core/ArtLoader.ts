import { ArtResourceKey, resolveArtPath } from '../data/AssetPaths';

export interface ArtLoadResult<T> {
  key: ArtResourceKey;
  path: string;
  asset: T | null;
  fallback: boolean;
  label: string;
}

export interface ArtLoaderDeps<T> {
  load: (path: string) => Promise<T>;
}

/**
 * 纯 TypeScript 美术加载器：不依赖 cc，可在 node --test 中独立验证。
 * 任意加载异常/空资源都会转换为 fallback=true，绝不向调用方抛错。
 */
export class ArtLoader<T> {
  constructor(private readonly deps: ArtLoaderDeps<T>) {}

  async load(key: ArtResourceKey): Promise<ArtLoadResult<T>> {
    const path = resolveArtPath(key);
    try {
      const asset = await this.deps.load(path);
      if (asset == null) return { key, path, asset: null, fallback: true, label: this.fallbackLabel(key) };
      return { key, path, asset, fallback: false, label: this.fallbackLabel(key) };
    } catch {
      return { key, path, asset: null, fallback: true, label: this.fallbackLabel(key) };
    }
  }

  async loadAll(keys: readonly ArtResourceKey[]): Promise<ArtLoadResult<T>[]> {
    return Promise.all(keys.map(key => this.load(key)));
  }

  private fallbackLabel(key: ArtResourceKey): string {
    const labels: Partial<Record<ArtResourceKey, string>> = {
      BG_CREATE: '测灵台', BG_CAVE: '洞府', BG_TOWN: '清虚观',
      ROLE_MALE: '乾', ROLE_FEMALE: '坤', NPC_TAIXU: '太虚',
      NPC_SHENBEI: '沈碑', NPC_CUIJIU: '崔九',
      'art/role_male_cutout': '乾', 'art/role_female_cutout': '坤',
      'art/npc_taixu_cutout': '太虚', 'art/npc_shenbei_cutout': '沈碑',
      'art/npc_cuijiu_cutout': '崔九',
  'ui/create_role_motto_seal': '印',
    };
    return labels[key] ?? '九霄';
  }
}
