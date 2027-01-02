import type { CropId } from "../crops/crop_catalog";

/**
 * Catálogo extensível de pecuária e produtos animais.
 * Estruturado de forma genérica para comportar Galinheiro (M4.0B),
 * Estábulo de Gado Leiteiro e Tanques de Peixe (M5.0) sem duplicação.
 */
export type LivestockBuildingId = "chicken_coop";
export type LivestockProductId = "egg";

export interface LivestockProductDef {
  readonly id: LivestockProductId;
  readonly name: string;
  readonly unit_label: string;
  readonly base_sell_price: number;
  readonly sell_xp: number;
  readonly color_accent: number;
  readonly icon_id: "product_egg";
}

export interface LivestockLevelDef {
  readonly level: 1 | 2 | 3 | 4 | 5;
  readonly name: string;
  readonly cost: number;
  readonly unlock_stage: number;
  readonly visual_animals: number;
  readonly feed_capacity: number;
  readonly cycle_seconds: number;
  readonly feed_per_cycle: number;
  readonly output_per_cycle: number;
  readonly output_capacity: number;
  readonly beauty_score: number;
  readonly pin_height: number;
}

export interface LivestockBuildingDef {
  readonly id: LivestockBuildingId;
  readonly name: string;
  readonly short_label: string;
  readonly description: string;
  readonly width: number;
  readonly height: number;
  readonly max_count: number;
  readonly feed_crop: CropId;
  readonly output_product: LivestockProductId;
  readonly collect_xp_per_unit: number;
  readonly levels: readonly LivestockLevelDef[];
}

export const LIVESTOCK_PRODUCT_IDS: readonly LivestockProductId[] =
  Object.freeze(["egg"]);

export const LIVESTOCK_BUILDING_IDS: readonly LivestockBuildingId[] =
  Object.freeze(["chicken_coop"]);

export const LIVESTOCK_PRODUCT_CATALOG: Readonly<
  Record<LivestockProductId, LivestockProductDef>
> = Object.freeze({
  egg: {
    id: "egg",
    name: "Ovos",
    unit_label: "un",
    base_sell_price: 75,
    sell_xp: 4,
    color_accent: 0xfef3c7,
    icon_id: "product_egg",
  },
});

export const CHICKEN_COOP_LEVELS: readonly LivestockLevelDef[] = Object.freeze([
  {
    level: 1,
    name: "Galinheiro Rústico",
    cost: 900,
    unlock_stage: 4,
    visual_animals: 3,
    feed_capacity: 8,
    cycle_seconds: 65,
    feed_per_cycle: 2,
    output_per_cycle: 3,
    output_capacity: 12,
    beauty_score: 20,
    pin_height: 2.6,
  },
  {
    level: 2,
    name: "Galinheiro de Madeira",
    cost: 2800,
    unlock_stage: 5,
    visual_animals: 5,
    feed_capacity: 20,
    cycle_seconds: 65,
    feed_per_cycle: 5,
    output_per_cycle: 8,
    output_capacity: 32,
    beauty_score: 35,
    pin_height: 3.0,
  },
  {
    level: 3,
    name: "Aviário Coberto",
    cost: 7500,
    unlock_stage: 6,
    visual_animals: 7,
    feed_capacity: 50,
    cycle_seconds: 65,
    feed_per_cycle: 12,
    output_per_cycle: 20,
    output_capacity: 80,
    beauty_score: 55,
    pin_height: 3.5,
  },
  {
    level: 4,
    name: "Granja Avícola",
    cost: 18000,
    unlock_stage: 7,
    visual_animals: 10,
    feed_capacity: 120,
    cycle_seconds: 65,
    feed_per_cycle: 28,
    output_per_cycle: 48,
    output_capacity: 192,
    beauty_score: 80,
    pin_height: 4.1,
  },
  {
    level: 5,
    name: "Complexo Avícola",
    cost: 42000,
    unlock_stage: 8,
    visual_animals: 12,
    feed_capacity: 280,
    cycle_seconds: 65,
    feed_per_cycle: 64,
    output_per_cycle: 110,
    output_capacity: 440,
    beauty_score: 115,
    pin_height: 4.7,
  },
]);

export const LIVESTOCK_BUILDING_CATALOG: Readonly<
  Record<LivestockBuildingId, LivestockBuildingDef>
> = Object.freeze({
  chicken_coop: {
    id: "chicken_coop",
    name: "Galinheiro",
    short_label: "Galinheiro 4×4",
    description:
      "Transforma Milho em Ovos frescos ($ 75/un). Evolui do Nv. 1 ao Nv. 5 no mesmo terreno.",
    width: 4,
    height: 4,
    max_count: 1,
    feed_crop: "corn",
    output_product: "egg",
    collect_xp_per_unit: 1,
    levels: CHICKEN_COOP_LEVELS,
  },
});

export function is_livestock_building_id(
  id: string
): id is LivestockBuildingId {
  return id === "chicken_coop";
}

export function is_livestock_product_id(id: string): id is LivestockProductId {
  return id === "egg";
}

export function get_livestock_level_def(
  building_id: LivestockBuildingId,
  level: number
): LivestockLevelDef {
  const levels = LIVESTOCK_BUILDING_CATALOG[building_id].levels;
  const idx = Math.max(0, Math.min(levels.length - 1, Math.floor(level) - 1));
  return levels[idx]!;
}

export function get_livestock_total_invested(
  building_id: LivestockBuildingId,
  level: number
): number {
  const levels = LIVESTOCK_BUILDING_CATALOG[building_id].levels;
  let total = 0;
  for (let i = 0; i < Math.min(level, levels.length); i += 1) {
    total += levels[i]!.cost;
  }
  return total;
}
