import type { CropId } from "../crops/crop_catalog";
import type { ObstacleId } from "../world_grid_config";

/**
 * Curva de progressão por XP e recompensas por ação (entulho removido e venda de colheita).
 */
export const LEVEL_THRESHOLDS: readonly number[] = Object.freeze([
  0, // Nível 1
  80, // Nível 2
  200, // Nível 3
  380, // Nível 4
  620, // Nível 5
  950, // Nível 6
  1400, // Nível 7
]);

export const OBSTACLE_XP_REWARDS: Readonly<Record<ObstacleId, number>> =
  Object.freeze({
    bush: 8,
    stump: 10,
    rock: 15,
    tree_oak: 20,
    tree_pine: 20,
  });

export const CROP_SELL_XP_REWARDS: Readonly<Record<CropId, number>> =
  Object.freeze({
    lettuce: 4,
    corn: 7,
    wheat: 11,
    soy: 16,
  });

export interface LevelProgressInfo {
  readonly level: number;
  readonly xp: number;
  readonly level_start_xp: number;
  readonly next_level_xp: number | null;
  readonly progress_in_level: number;
  readonly required_for_next: number;
  readonly ratio: number;
}

export function compute_level_for_xp(total_xp: number): number {
  let level = 1;
  for (let i = 1; i < LEVEL_THRESHOLDS.length; i += 1) {
    const threshold = LEVEL_THRESHOLDS[i];
    if (threshold !== undefined && total_xp >= threshold) {
      level = i + 1;
    }
  }
  return level;
}

export function compute_level_progress(total_xp: number): LevelProgressInfo {
  const level = compute_level_for_xp(total_xp);
  const start = LEVEL_THRESHOLDS[level - 1] ?? 0;
  const next = LEVEL_THRESHOLDS[level] ?? null;
  if (next === null) {
    return {
      level,
      xp: total_xp,
      level_start_xp: start,
      next_level_xp: null,
      progress_in_level: total_xp - start,
      required_for_next: 0,
      ratio: 1,
    };
  }
  const required = Math.max(1, next - start);
  const gained = Math.max(0, total_xp - start);
  return {
    level,
    xp: total_xp,
    level_start_xp: start,
    next_level_xp: next,
    progress_in_level: gained,
    required_for_next: required,
    ratio: Math.min(1, gained / required),
  };
}
