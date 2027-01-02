/**
 * Catálogo tipado de veículos dirigíveis (máx. 1 de cada) e implementos agrícolas
 * com progressão Nv. 1 -> Nv. 2 e velocidade reduzida durante operação no campo.
 */
export type VehicleKindId = "golf_cart" | "tractor" | "harvester";
export type ImplementKindId = "plow_impl" | "seeder_impl" | "sprayer_impl";

export interface VehicleDef {
  readonly id: VehicleKindId;
  readonly name: string;
  readonly short_label: string;
  readonly description: string;
  readonly cost: number;
  readonly unlock_stage: number;
  readonly unlock_level: number;
  readonly requires_garage_slot: boolean;
  readonly max_speed: number;
  readonly work_speed_multiplier: number;
  readonly accel_rate: number;
  readonly drag_rate: number;
  readonly steer_rate: number;
  readonly steer_return_rate: number;
  readonly high_speed_steer_ratio: number;
  readonly steer_speed_damping: number;
  readonly max_yaw_rate: number;
  readonly turn_speed: number;
  readonly wheelbase: number;
  readonly max_steer_rad: number;
  readonly half_length: number;
  readonly body_radius: number;
  readonly tank_capacity: number;
  readonly work_width: number;
  readonly work_width_lv2?: number;
  readonly max_level: 1 | 2;
  readonly upgrade_cost?: number;
  readonly upgrade_unlock_stage?: number;
  readonly upgrade_unlock_level?: number;
  readonly radius: number;
}

export interface ImplementDef {
  readonly id: ImplementKindId;
  readonly name: string;
  readonly short_label: string;
  readonly description: string;
  readonly cost: number;
  readonly unlock_stage: number;
  readonly unlock_level: number;
  readonly work_width: number;
  readonly work_width_lv2: number;
  readonly upgrade_cost: number;
  readonly upgrade_unlock_stage: number;
  readonly upgrade_unlock_level: number;
  readonly action: "prepare" | "plant" | "fertilize";
}

export const VEHICLE_KIND_IDS: readonly VehicleKindId[] = Object.freeze([
  "golf_cart",
  "tractor",
  "harvester",
]);

export const IMPLEMENT_KIND_IDS: readonly ImplementKindId[] = Object.freeze([
  "plow_impl",
  "seeder_impl",
  "sprayer_impl",
]);

export const VEHICLE_CATALOG: Readonly<Record<VehicleKindId, VehicleDef>> =
  Object.freeze({
    golf_cart: {
      id: "golf_cart",
      name: "Carrinho de Golfe",
      short_label: "Mobilidade",
      description: "Locomoção rápida pela fazenda (1 por fazenda, não ocupa vaga de garagem).",
      cost: 2400,
      unlock_stage: 5,
      unlock_level: 2,
      requires_garage_slot: false,
      max_speed: 9.4,
      work_speed_multiplier: 1.0,
      accel_rate: 10.5,
      drag_rate: 7.6,
      steer_rate: 10.5,
      steer_return_rate: 13.5,
      high_speed_steer_ratio: 0.36,
      steer_speed_damping: 0.06,
      max_yaw_rate: 2.8,
      turn_speed: 2.8,
      wheelbase: 1.48,
      max_steer_rad: 0.72,
      half_length: 0.52,
      body_radius: 0.62,
      tank_capacity: 0,
      work_width: 0,
      max_level: 1,
      radius: 0.68,
    },
    tractor: {
      id: "tractor",
      name: "Trator Compacto",
      short_label: "Tração",
      description: "Puxa Arado, Semeadeira e Pulverizador (1 por fazenda).",
      cost: 11500,
      unlock_stage: 6,
      unlock_level: 3,
      requires_garage_slot: true,
      max_speed: 6.0,
      work_speed_multiplier: 0.72,
      accel_rate: 6.0,
      drag_rate: 5.2,
      steer_rate: 9.2,
      steer_return_rate: 12.0,
      high_speed_steer_ratio: 0.42,
      steer_speed_damping: 0.04,
      max_yaw_rate: 2.45,
      turn_speed: 2.45,
      wheelbase: 1.56,
      max_steer_rad: 0.8,
      half_length: 0.72,
      body_radius: 0.76,
      tank_capacity: 0,
      work_width: 3,
      max_level: 1,
      radius: 0.86,
    },
    harvester: {
      id: "harvester",
      name: "Colheitadeira",
      short_label: "3 → 4 linhas",
      description: "Colhe 3 linhas no Nv. 1 e 4 linhas no Nv. 2. Grãos vão direto para o estoque geral.",
      cost: 32000,
      unlock_stage: 8,
      unlock_level: 4,
      requires_garage_slot: true,
      max_speed: 4.8,
      work_speed_multiplier: 0.68,
      accel_rate: 3.9,
      drag_rate: 3.5,
      steer_rate: 7.6,
      steer_return_rate: 10.2,
      high_speed_steer_ratio: 0.46,
      steer_speed_damping: 0.035,
      max_yaw_rate: 2.05,
      turn_speed: 2.05,
      wheelbase: 1.76,
      max_steer_rad: 0.76,
      half_length: 1.04,
      body_radius: 0.98,
      tank_capacity: 0,
      work_width: 3,
      work_width_lv2: 4,
      max_level: 2,
      upgrade_cost: 28000,
      upgrade_unlock_stage: 8,
      upgrade_unlock_level: 5,
      radius: 1.12,
    },
  });

export const IMPLEMENT_CATALOG: Readonly<Record<ImplementKindId, ImplementDef>> =
  Object.freeze({
    plow_impl: {
      id: "plow_impl",
      name: "Arado",
      short_label: "3 → 4 linhas",
      description: "Prepara 3 linhas no Nv. 1 e 4 linhas no Nv. 2 acoplado ao Trator.",
      cost: 2800,
      unlock_stage: 6,
      unlock_level: 3,
      work_width: 3,
      work_width_lv2: 4,
      upgrade_cost: 5200,
      upgrade_unlock_stage: 7,
      upgrade_unlock_level: 4,
      action: "prepare",
    },
    seeder_impl: {
      id: "seeder_impl",
      name: "Semeadeira",
      short_label: "3 → 4 linhas",
      description: "Planta 3 linhas no Nv. 1 e 4 linhas no Nv. 2 acoplada ao Trator.",
      cost: 3400,
      unlock_stage: 6,
      unlock_level: 3,
      work_width: 3,
      work_width_lv2: 4,
      upgrade_cost: 6400,
      upgrade_unlock_stage: 7,
      upgrade_unlock_level: 4,
      action: "plant",
    },
    sprayer_impl: {
      id: "sprayer_impl",
      name: "Pulverizador",
      short_label: "5 → 6 linhas",
      description: "Aplica Adubo (2× colheita) em 5 linhas no Nv. 1 e 6 linhas no Nv. 2.",
      cost: 4200,
      unlock_stage: 7,
      unlock_level: 3,
      work_width: 5,
      work_width_lv2: 6,
      upgrade_cost: 7800,
      upgrade_unlock_stage: 8,
      upgrade_unlock_level: 5,
      action: "fertilize",
    },
  });
