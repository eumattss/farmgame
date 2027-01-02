import type { CropId } from "../crops/crop_catalog";
import type { ObstacleId } from "../world_grid_config";

/**
 * Progressão dupla (Permanente × Temporada Semanal):
 * 1. Nível Global Permanente (Nv. 1 → ∞): nunca reseta; mede poder, experiência,
 *    brasões, prêmios por nível e prestígio permanente (+1% venda/nv. pós-Nv. 5).
 * 2. Temporada Semanal da Fazenda (XP Semanal): reseta toda semana com patentes
 *    (Chácara Pequena → Sítio Médio → Fazenda Grande → Estância → Grande Latifundiário)
 *    e bônus em dinheiro ao atingir cada patente.
 */
export const CORE_LEVEL_DELTAS: readonly number[] = Object.freeze([
  0, // índice 0 (não usado)
  160, // Nv. 1 -> 2
  400, // Nv. 2 -> 3
  850, // Nv. 3 -> 4
  1600, // Nv. 4 -> 5
  2800, // Nv. 5 -> 6
  4500, // Nv. 6 -> 7
  6800, // Nv. 7 -> 8
  9800, // Nv. 8 -> 9
  13600, // Nv. 9 -> 10
]);

export type LevelPrestigeTier =
  | "bronze"
  | "silver"
  | "gold"
  | "emerald"
  | "diamond";

export interface WeeklyFarmTierDef {
  readonly id: string;
  readonly title: string;
  readonly min_xp: number;
  readonly reward_money: number;
}

export const WEEKLY_FARM_TIERS: readonly WeeklyFarmTierDef[] = Object.freeze([
  { id: "small_chacara", title: "Chácara Pequena", min_xp: 0, reward_money: 0 },
  { id: "medium_sitio", title: "Sítio Médio", min_xp: 300, reward_money: 500 },
  { id: "large_farm", title: "Fazenda Grande", min_xp: 1200, reward_money: 1500 },
  { id: "modern_ranch", title: "Estância Produtiva", min_xp: 4000, reward_money: 4000 },
  { id: "great_landowner", title: "Grande Latifundiário", min_xp: 12000, reward_money: 10000 },
]);

export interface WeeklySeasonStatus {
  readonly week_number: number;
  readonly weekly_xp: number;
  readonly current_tier: WeeklyFarmTierDef;
  readonly next_tier: WeeklyFarmTierDef | null;
  readonly progress_in_tier: number;
  readonly required_for_next: number;
  readonly ratio: number;
  readonly badges_earned: readonly string[];
}

export const OBSTACLE_XP_REWARDS: Readonly<Record<ObstacleId, number>> =
  Object.freeze({
    bush: 8,
    stump: 10,
    rock: 15,
    tree_oak: 20,
    tree_pine: 20,
  });

export const CROP_HARVEST_XP_REWARDS: Readonly<Record<CropId, number>> =
  Object.freeze({
    hay: 1,
    corn: 1,
    wheat: 1,
    soy: 1,
  });

export const CROP_SELL_XP_REWARDS: Readonly<Record<CropId, number>> =
  Object.freeze({
    hay: 1,
    corn: 2,
    wheat: 3,
    soy: 5,
  });

export const PRESTIGE_START_LEVEL = 6;
export const PRESTIGE_SELL_BONUS_PER_LEVEL = 0.01;
export const LEVEL_UP_CASH_PER_LEVEL = 250;

export interface LevelProgressInfo {
  readonly level: number;
  readonly xp: number;
  readonly level_start_xp: number;
  readonly next_level_xp: number;
  readonly progress_in_level: number;
  readonly required_for_next: number;
  readonly ratio: number;
  readonly tier: LevelPrestigeTier;
  readonly prestige_sell_bonus_pct: number;
}

export function get_xp_delta_for_level(level: number): number {
  const safe_level = Math.max(1, Math.floor(level));
  if (safe_level < CORE_LEVEL_DELTAS.length) {
    return CORE_LEVEL_DELTAS[safe_level]!;
  }
  const k = safe_level - (CORE_LEVEL_DELTAS.length - 1);
  return Math.round((13600 + 3800 * k + 450 * k * k) / 50) * 50;
}

export function get_total_xp_for_level(level: number): number {
  const safe_level = Math.max(1, Math.floor(level));
  let total = 0;
  for (let l = 1; l < safe_level; l += 1) {
    total += get_xp_delta_for_level(l);
  }
  return total;
}

export function get_level_tier(level: number): LevelPrestigeTier {
  if (level >= 35) return "diamond";
  if (level >= 20) return "emerald";
  if (level >= 10) return "gold";
  if (level >= 5) return "silver";
  return "bronze";
}

export function get_prestige_sell_bonus(level: number): number {
  if (level < PRESTIGE_START_LEVEL) return 0;
  return (level - (PRESTIGE_START_LEVEL - 1)) * PRESTIGE_SELL_BONUS_PER_LEVEL;
}

export function get_level_up_cash_reward(new_level: number): number {
  return Math.max(1, Math.floor(new_level)) * LEVEL_UP_CASH_PER_LEVEL;
}

export function compute_level_for_xp(total_xp: number): number {
  const safe_xp = Math.max(0, Math.floor(total_xp));
  let level = 1;
  let acc = 0;
  while (true) {
    const delta = get_xp_delta_for_level(level);
    if (safe_xp < acc + delta) break;
    acc += delta;
    level += 1;
  }
  return level;
}

export function compute_level_progress(total_xp: number): LevelProgressInfo {
  const safe_xp = Math.max(0, Math.floor(total_xp));
  let level = 1;
  let start = 0;
  let required = get_xp_delta_for_level(1);
  while (safe_xp >= start + required) {
    start += required;
    level += 1;
    required = get_xp_delta_for_level(level);
  }
  const gained = Math.max(0, safe_xp - start);
  return {
    level,
    xp: safe_xp,
    level_start_xp: start,
    next_level_xp: start + required,
    progress_in_level: gained,
    required_for_next: required,
    ratio: Math.min(1, gained / Math.max(1, required)),
    tier: get_level_tier(level),
    prestige_sell_bonus_pct: Math.round(get_prestige_sell_bonus(level) * 100),
  };
}

export function compute_weekly_status(
  weekly_xp: number,
  week_number: number,
  badges_earned: readonly string[]
): WeeklySeasonStatus {
  const safe_xp = Math.max(0, Math.floor(weekly_xp));
  let idx = 0;
  for (let i = 1; i < WEEKLY_FARM_TIERS.length; i += 1) {
    if (safe_xp >= WEEKLY_FARM_TIERS[i]!.min_xp) {
      idx = i;
    }
  }
  const current_tier = WEEKLY_FARM_TIERS[idx]!;
  const next_tier = WEEKLY_FARM_TIERS[idx + 1] ?? null;
  if (!next_tier) {
    return {
      week_number,
      weekly_xp: safe_xp,
      current_tier,
      next_tier: null,
      progress_in_tier: safe_xp - current_tier.min_xp,
      required_for_next: 0,
      ratio: 1,
      badges_earned,
    };
  }
  const required = Math.max(1, next_tier.min_xp - current_tier.min_xp);
  const gained = Math.max(0, safe_xp - current_tier.min_xp);
  return {
    week_number,
    weekly_xp: safe_xp,
    current_tier,
    next_tier,
    progress_in_tier: gained,
    required_for_next: required,
    ratio: Math.min(1, gained / required),
    badges_earned,
  };
}
