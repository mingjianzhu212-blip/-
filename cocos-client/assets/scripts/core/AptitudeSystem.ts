import { FateConfig, PATHS, PathId } from '../data/GameConfigs';

export interface AptitudeValues {
  /** 根骨 */
  root: number;
  /** 悟性 */
  comprehension: number;
  /** 气运 */
  fortune: number;
  /** 道心 */
  mind: number;
}

/** 保留旧字段名，避免破坏既有调用与测试。 */
export interface AptitudeSnapshot extends AptitudeValues {
  wuxing: number;
  qiyun: number;
  gengu: number;
}

export interface MindInput {
  existingMind?: unknown;
  root: number;
  comprehension: number;
  path: PathId;
  fateMindBonus?: number;
}

export function clampAptitude(value: number): number {
  return Math.max(30, Math.min(99, Math.round(value)));
}

/**
 * 道心兼容规则：
 * 1. 已有 mind 为有限数值时优先使用；
 * 2. 缺失时按 (root + comprehension) / 2 + 道途偏移派生；
 * 3. 两种来源都叠加先天命格 mind 修正，最后钳制到 30..99。
 */
export function resolveMind(input: MindInput): number {
  const hasExisting = typeof input.existingMind === 'number' && Number.isFinite(input.existingMind);
  const path = PATHS.find(p => p.id === input.path) ?? PATHS[0];
  const base = hasExisting
    ? input.existingMind as number
    : Math.round((input.root + input.comprehension) / 2) + path.mindOffset;
  return clampAptitude(base + (input.fateMindBonus ?? 0));
}

export function calculateAptitudes(
  pathId: PathId,
  fates: readonly FateConfig[],
  existingMind?: unknown,
): AptitudeSnapshot {
  const path = PATHS.find(p => p.id === pathId) ?? PATHS[0];
  let comprehension = path.apt[0];
  let fortune = path.apt[1];
  let root = path.apt[2];
  let fateMindBonus = 0;
  for (const fate of fates) {
    comprehension += fate.bonus[0];
    fortune += fate.bonus[1];
    root += fate.bonus[2];
    fateMindBonus += fate.mindBonus ?? 0;
  }
  comprehension = clampAptitude(comprehension);
  fortune = clampAptitude(fortune);
  root = clampAptitude(root);
  const mind = resolveMind({ existingMind, root, comprehension, path: path.id, fateMindBonus });
  return { root, comprehension, fortune, mind, wuxing: comprehension, qiyun: fortune, gengu: root };
}
