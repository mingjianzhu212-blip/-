import { ART_ICONS, ART_PORTRAITS, ART_SCENES } from '../core/ArtRegistry';

/**
 * 《九霄问道》Cocos 客户端统一美术路径。
 * 保留 8 张旧标准图兼容别名；新界面直接使用 Starter Pack 的 ArtRegistry 分类路径。
 */
export const ART_PATHS = {
  BG_CREATE: 'art/bg_create',
  BG_CAVE: 'art/bg_cave',
  BG_TOWN: 'art/bg_town',
  ROLE_MALE: 'art/role_male_cutout',
  ROLE_FEMALE: 'art/role_female_cutout',
  NPC_TAIXU: 'art/npc_taixu_cutout',
  NPC_SHENBEI: 'art/npc_shenbei_cutout',
  NPC_CUIJIU: 'art/npc_cuijiu_cutout',
  UI_MOTTO_SEAL: 'ui/create_role_motto_seal',
  UI_PAPER_BUTTON: 'ui/paper_button',

  // 兼容既有场景脚本命名，实际仍指向上述 8 个标准资源。
  BG_CREATE_CELINGTAI: 'art/bg_create',
  BG_CAVE_MAIN: 'art/bg_cave',
  BG_TOWN_QINGXU: 'art/bg_town',
  BG_EXPLORE_YUNYUAN: 'art/bg_cave',
  BG_STORY_SCROLL: 'art/bg_town',
  BG_ROLE_HALL: 'art/bg_cave',
  BG_TRIBULATION: 'art/bg_cave',
  BG_TOWER_BATTLE: 'art/bg_town',
  BG_SECT_HALL: 'art/bg_town',
  CHAR_MALE: 'art/role_male_cutout',
  CHAR_FEMALE: 'art/role_female_cutout',
} as const;

export type ArtKey = keyof typeof ART_PATHS;
export type ArtPath = typeof ART_PATHS[ArtKey];
export type StarterArtKey =
  | typeof ART_SCENES[keyof typeof ART_SCENES]
  | typeof ART_PORTRAITS[keyof typeof ART_PORTRAITS]
  | typeof ART_ICONS[keyof typeof ART_ICONS];
export type ArtResourceKey = ArtKey | ArtPath | StarterArtKey;

export function resolveArtPath(key: ArtResourceKey): string {
  if (Object.prototype.hasOwnProperty.call(ART_PATHS, key)) {
    return ART_PATHS[key as ArtKey];
  }
  const entry = Object.entries(ART_PATHS).find(([, value]) => value === key);
  return entry?.[1] ?? key as StarterArtKey;
}

export const STANDARD_ART_KEYS = [
  'BG_CREATE', 'BG_CAVE', 'BG_TOWN', 'ROLE_MALE', 'ROLE_FEMALE',
  'NPC_TAIXU', 'NPC_SHENBEI', 'NPC_CUIJIU',
] as const satisfies readonly ArtKey[];

export function spriteFramePath(key: ArtKey): string {
  return `${ART_PATHS[key]}/spriteFrame`;
}
