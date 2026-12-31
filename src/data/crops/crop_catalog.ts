/**
 * Catálogo tipado das 4 culturas agrícolas em ordem progressiva:
 * Alface (Nv.1) -> Milho (Nv.2) -> Trigo (Nv.3) -> Soja (Nv.4).
 * Valores calibrados para sensação de patrimônio rural e escala tycoon.
 */
export type CropId = "lettuce" | "corn" | "wheat" | "soy";

export interface CropDef {
  readonly id: CropId;
  readonly name: string;
  readonly unit_label: string;
  readonly seed_cost: number;
  readonly grow_seconds: number;
  readonly water_duration_seconds: number;
  readonly yield_per_tile: number;
  readonly base_sell_price: number;
  readonly unlock_level: number;
  readonly color_mature: number;
  readonly color_accent: number;
}

export const CROP_IDS: readonly CropId[] = Object.freeze([
  "lettuce",
  "corn",
  "wheat",
  "soy",
]);

export const CROP_CATALOG: Readonly<Record<CropId, CropDef>> = Object.freeze({
  lettuce: {
    id: "lettuce",
    name: "Alface",
    unit_label: "un",
    seed_cost: 10,
    grow_seconds: 90,
    water_duration_seconds: 55,
    yield_per_tile: 1,
    base_sell_price: 35,
    unlock_level: 1,
    color_mature: 0x5fb848,
    color_accent: 0xb7eb8f,
  },
  corn: {
    id: "corn",
    name: "Milho",
    unit_label: "un",
    seed_cost: 25,
    grow_seconds: 180,
    water_duration_seconds: 75,
    yield_per_tile: 1,
    base_sell_price: 85,
    unlock_level: 2,
    color_mature: 0x459238,
    color_accent: 0xf5cc2f,
  },
  wheat: {
    id: "wheat",
    name: "Trigo",
    unit_label: "un",
    seed_cost: 45,
    grow_seconds: 270,
    water_duration_seconds: 95,
    yield_per_tile: 1,
    base_sell_price: 155,
    unlock_level: 3,
    color_mature: 0xd9a834,
    color_accent: 0xf7dc79,
  },
  soy: {
    id: "soy",
    name: "Soja",
    unit_label: "un",
    seed_cost: 75,
    grow_seconds: 360,
    water_duration_seconds: 115,
    yield_per_tile: 1,
    base_sell_price: 265,
    unlock_level: 4,
    color_mature: 0x4f8c39,
    color_accent: 0xd8c27a,
  },
});

export const FARMING_CONFIG = Object.freeze({
  action_radius: 1.85,
  action_interval_seconds: 0.085,
  rewater_threshold: 0.35,
  default_crop_id: "lettuce" as CropId,
});
