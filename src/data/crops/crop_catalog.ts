/**
 * Catálogo tipado das 4 culturas agrícolas ativas:
 * Capim (Estágio 1, ração Gado) -> Milho (Estágio 2, ração Galinheiro)
 * -> Trigo (Estágio 6) -> Soja (Estágio 8).
 * Tempos calibrados para sessão ativa sem tempo morto (70s -> 6 min).
 */
export type CropId = "hay" | "corn" | "wheat" | "soy";

export interface CropDef {
  readonly id: CropId;
  readonly name: string;
  readonly unit_label: string;
  readonly seed_cost: number;
  readonly grow_seconds: number;
  readonly yield_per_tile: number;
  readonly base_sell_price: number;
  /** Estágio de missão necessário para liberar a cultura (1..8). */
  readonly unlock_stage: number;
  /** Mantido por compatibilidade de leitura na UI; desbloqueio real usa unlock_stage. */
  readonly unlock_level: number;
  readonly color_mature: number;
  readonly color_accent: number;
}

export const CROP_IDS: readonly CropId[] = Object.freeze([
  "hay",
  "corn",
  "wheat",
  "soy",
]);

export const CROP_CATALOG: Readonly<Record<CropId, CropDef>> = Object.freeze({
  hay: {
    id: "hay",
    name: "Capim",
    unit_label: "un",
    seed_cost: 8,
    grow_seconds: 70,
    yield_per_tile: 1,
    base_sell_price: 22,
    unlock_stage: 1,
    unlock_level: 1,
    color_mature: 0x62b446,
    color_accent: 0xd9c25b,
  },
  corn: {
    id: "corn",
    name: "Milho",
    unit_label: "un",
    seed_cost: 18,
    grow_seconds: 150,
    yield_per_tile: 1,
    base_sell_price: 55,
    unlock_stage: 2,
    unlock_level: 2,
    color_mature: 0x459238,
    color_accent: 0xf5cc2f,
  },
  wheat: {
    id: "wheat",
    name: "Trigo",
    unit_label: "un",
    seed_cost: 34,
    grow_seconds: 240,
    yield_per_tile: 1,
    base_sell_price: 108,
    unlock_stage: 6,
    unlock_level: 3,
    color_mature: 0xd9a834,
    color_accent: 0xf7dc79,
  },
  soy: {
    id: "soy",
    name: "Soja",
    unit_label: "un",
    seed_cost: 60,
    grow_seconds: 360,
    yield_per_tile: 1,
    base_sell_price: 205,
    unlock_stage: 8,
    unlock_level: 4,
    color_mature: 0x4f8c39,
    color_accent: 0xd8c27a,
  },
});

export const FARMING_CONFIG = Object.freeze({
  action_radius: 1.85,
  action_interval_seconds: 0.085,
  default_crop_id: "hay" as CropId,
});
