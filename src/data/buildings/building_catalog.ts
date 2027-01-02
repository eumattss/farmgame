import { CHICKEN_COOP_LEVELS, LIVESTOCK_BUILDING_CATALOG } from "../animals/livestock_catalog";

/**
 * Catálogo tipado de construções (armazenamento, pecuária, infraestrutura produtiva e decoração).
 */
export type PlaceableBuildingId =
  | "silo"
  | "chicken_coop"
  | "farm_house"
  | "garage"
  | "flower_bed"
  | "garden_lamp"
  | "wood_bench"
  | "rustic_well";

export type BuildingStorageKind = "none" | "grain_silo";

export interface SiloLevelDef {
  readonly level: 1 | 2 | 3 | 4 | 5;
  readonly name: string;
  readonly cost: number;
  readonly unlock_stage: number;
  readonly unlock_level: number;
  readonly storage_bonus: number;
  readonly beauty_score: number;
  readonly pin_height: number;
  readonly icon_id: "grain_bin" | "silo_small" | "silo_medium" | "silo_industrial";
}

export const SILO_UPGRADE_LEVELS: readonly SiloLevelDef[] = Object.freeze([
  {
    level: 1,
    name: "Paiol de Grãos",
    cost: 400,
    unlock_stage: 2,
    unlock_level: 1,
    storage_bonus: 100, // Total 120 un
    beauty_score: 10,
    pin_height: 2.6,
    icon_id: "grain_bin",
  },
  {
    level: 2,
    name: "Silo Pequeno",
    cost: 1600,
    unlock_stage: 3,
    unlock_level: 2,
    storage_bonus: 330, // Total 350 un
    beauty_score: 20,
    pin_height: 4.8,
    icon_id: "silo_small",
  },
  {
    level: 3,
    name: "Silo Médio",
    cost: 5200,
    unlock_stage: 6,
    unlock_level: 3,
    storage_bonus: 980, // Total 1.000 un
    beauty_score: 35,
    pin_height: 5.5,
    icon_id: "silo_medium",
  },
  {
    level: 4,
    name: "Silo Industrial",
    cost: 15000,
    unlock_stage: 7,
    unlock_level: 4,
    storage_bonus: 2580, // Total 2.600 un
    beauty_score: 60,
    pin_height: 6.2,
    icon_id: "silo_industrial",
  },
  {
    level: 5,
    name: "Complexo Graneleiro",
    cost: 38000,
    unlock_stage: 8,
    unlock_level: 6,
    storage_bonus: 5980, // Total 6.000 un (lavouras gigantes)
    beauty_score: 95,
    pin_height: 6.8,
    icon_id: "silo_industrial",
  },
]);

export function get_silo_level_def(level: number): SiloLevelDef {
  const idx = Math.max(0, Math.min(SILO_UPGRADE_LEVELS.length - 1, level - 1));
  return SILO_UPGRADE_LEVELS[idx]!;
}

export interface PlaceableBuildingDef {
  readonly id: PlaceableBuildingId;
  readonly name: string;
  readonly short_label: string;
  readonly description: string;
  readonly width: number;
  readonly height: number;
  readonly cost: number;
  readonly storage_bonus: number;
  readonly storage_kind: BuildingStorageKind;
  readonly unlock_stage: number;
  readonly unlock_level: number;
  readonly refund_ratio: number;
  readonly requires_demolish_confirm: boolean;
  readonly blocks_movement: boolean;
  readonly max_count?: number;
  readonly beauty_score: number;
  readonly worker_slots: number;
  readonly vehicle_slots: number;
  readonly pin_height: number;
}

export const PLACEABLE_BUILDING_IDS: readonly PlaceableBuildingId[] =
  Object.freeze([
    "silo",
    "chicken_coop",
    "farm_house",
    "garage",
    "flower_bed",
    "garden_lamp",
    "wood_bench",
    "rustic_well",
  ]);

export const BUILDING_CATALOG: Readonly<
  Record<PlaceableBuildingId, PlaceableBuildingDef>
> = Object.freeze({
  // Silo Principal único (4×4 fixo, evolui de Nv. 1 a Nv. 5 no mesmo lugar!)
  silo: {
    id: "silo",
    name: "Silo de Grãos",
    short_label: "Silo 4×4",
    description:
      "Armazenamento principal da fazenda (4×4). Evolui do Nv. 1 ao Nv. 5 sem precisar demolir.",
    width: 4,
    height: 4,
    cost: SILO_UPGRADE_LEVELS[0]!.cost,
    storage_bonus: SILO_UPGRADE_LEVELS[0]!.storage_bonus,
    storage_kind: "grain_silo",
    unlock_stage: SILO_UPGRADE_LEVELS[0]!.unlock_stage,
    unlock_level: SILO_UPGRADE_LEVELS[0]!.unlock_level,
    refund_ratio: 0.5,
    requires_demolish_confirm: true,
    blocks_movement: true,
    max_count: 1,
    beauty_score: SILO_UPGRADE_LEVELS[0]!.beauty_score,
    worker_slots: 0,
    vehicle_slots: 0,
    pin_height: SILO_UPGRADE_LEVELS[0]!.pin_height,
  },

  // Galinheiro Evoluível (4×4 fixo, Nv. 1 → Nv. 5 · consome Milho, produz Ovos)
  chicken_coop: {
    id: "chicken_coop",
    name: LIVESTOCK_BUILDING_CATALOG.chicken_coop.name,
    short_label: LIVESTOCK_BUILDING_CATALOG.chicken_coop.short_label,
    description: LIVESTOCK_BUILDING_CATALOG.chicken_coop.description,
    width: LIVESTOCK_BUILDING_CATALOG.chicken_coop.width,
    height: LIVESTOCK_BUILDING_CATALOG.chicken_coop.height,
    cost: CHICKEN_COOP_LEVELS[0]!.cost,
    storage_bonus: 0,
    storage_kind: "none",
    unlock_stage: CHICKEN_COOP_LEVELS[0]!.unlock_stage,
    unlock_level: 1,
    refund_ratio: 0.5,
    requires_demolish_confirm: true,
    blocks_movement: true,
    max_count: LIVESTOCK_BUILDING_CATALOG.chicken_coop.max_count,
    beauty_score: CHICKEN_COOP_LEVELS[0]!.beauty_score,
    worker_slots: 0,
    vehicle_slots: 0,
    pin_height: CHICKEN_COOP_LEVELS[0]!.pin_height,
  },

  // Infraestrutura da Fazenda (Galpão de Trabalhadores e Garagem 7×5 com 2 baias reais)
  farm_house: {
    id: "farm_house",
    name: "Galpão de Trabalhadores",
    short_label: "Galpão 5×4",
    description: "Alojamento da equipe (máx. 3 casas · 2 trabalhadores por galpão).",
    width: 5,
    height: 4,
    cost: 3200,
    storage_bonus: 0,
    storage_kind: "none",
    unlock_stage: 5,
    unlock_level: 1,
    refund_ratio: 0.5,
    requires_demolish_confirm: true,
    blocks_movement: true,
    max_count: 3,
    beauty_score: 65,
    worker_slots: 2,
    vehicle_slots: 0,
    pin_height: 4.8,
  },
  garage: {
    id: "garage",
    name: "Garagem",
    short_label: "Garagem 7×5",
    description: "Galpão único com 2 baias internas para Trator e Colheitadeira.",
    width: 7,
    height: 5,
    cost: 6500,
    storage_bonus: 0,
    storage_kind: "none",
    unlock_stage: 6,
    unlock_level: 3,
    refund_ratio: 0.5,
    requires_demolish_confirm: true,
    blocks_movement: true,
    max_count: 1,
    beauty_score: 55,
    worker_slots: 0,
    vehicle_slots: 2,
    pin_height: 4.5,
  },

  // Decoração da Fazenda
  flower_bed: {
    id: "flower_bed",
    name: "Canteiro de Flores",
    short_label: "Flores 1×1",
    description: "Floreira rústica com flores coloridas (+15 Status).",
    width: 1,
    height: 1,
    cost: 120,
    storage_bonus: 0,
    storage_kind: "none",
    unlock_stage: 1,
    unlock_level: 1,
    refund_ratio: 0.5,
    requires_demolish_confirm: false,
    blocks_movement: false,
    beauty_score: 15,
    worker_slots: 0,
    vehicle_slots: 0,
    pin_height: 1.1,
  },
  garden_lamp: {
    id: "garden_lamp",
    name: "Poste de Jardim",
    short_label: "Poste 1×1",
    description: "Lanterna colonial de ferro (+20 Status).",
    width: 1,
    height: 1,
    cost: 180,
    storage_bonus: 0,
    storage_kind: "none",
    unlock_stage: 1,
    unlock_level: 1,
    refund_ratio: 0.5,
    requires_demolish_confirm: false,
    blocks_movement: true,
    beauty_score: 20,
    worker_slots: 0,
    vehicle_slots: 0,
    pin_height: 2.7,
  },
  wood_bench: {
    id: "wood_bench",
    name: "Banco de Madeira",
    short_label: "Banco 2×1",
    description: "Banco de praça em madeira (+25 Status).",
    width: 2,
    height: 1,
    cost: 260,
    storage_bonus: 0,
    storage_kind: "none",
    unlock_stage: 1,
    unlock_level: 1,
    refund_ratio: 0.5,
    requires_demolish_confirm: false,
    blocks_movement: true,
    beauty_score: 25,
    worker_slots: 0,
    vehicle_slots: 0,
    pin_height: 1.4,
  },
  rustic_well: {
    id: "rustic_well",
    name: "Poço Rústico",
    short_label: "Poço 2×2",
    description: "Poço de pedra com telhado (+45 Status).",
    width: 2,
    height: 2,
    cost: 600,
    storage_bonus: 0,
    storage_kind: "none",
    unlock_stage: 4,
    unlock_level: 2,
    refund_ratio: 0.5,
    requires_demolish_confirm: false,
    blocks_movement: true,
    beauty_score: 45,
    worker_slots: 0,
    vehicle_slots: 0,
    pin_height: 2.8,
  },
});
