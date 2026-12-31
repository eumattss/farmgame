import type { GameState } from "../../core/game_state";
import { BUILDING_CATALOG } from "../../data/buildings/building_catalog";
import { CROP_CATALOG, type CropId } from "../../data/crops/crop_catalog";
import { FIELD_UPGRADE_CATALOG } from "../../data/crops/field_upgrades_catalog";
import type { FarmActionKind, FarmingSystem } from "../farming/farming_system";
import {
  cell_key,
  type PlacedBuildingInstance,
  type WorldGrid,
} from "../world/world_grid";

export interface FieldTaskTarget {
  readonly action: FarmActionKind;
  readonly gx: number;
  readonly gz: number;
  readonly x: number;
  readonly z: number;
  readonly zone_id: string;
  readonly zone_label: string;
  readonly crop_id?: CropId;
}

export interface BuildingPoint {
  readonly instance: PlacedBuildingInstance;
  readonly x: number;
  readonly z: number;
}

function is_dock_clear(
  world_grid: WorldGrid,
  px: number,
  pz: number,
  clearance: number
): boolean {
  const gx = Math.floor(px);
  const gz = Math.floor(pz);
  if (!world_grid.is_tile_unlocked(gx, gz)) return false;
  if (world_grid.is_cell_blocked_for_movement(gx, gz)) return false;
  for (const obs of world_grid.get_colliders_near(px, pz, 2)) {
    if (Math.hypot(px - obs.x, pz - obs.z) < obs.radius + clearance) {
      return false;
    }
  }
  return true;
}

/**
 * Encontra um ponto de carga/descarga 100% livre de obstáculos ao redor do prédio
 * (testa Sul/Oeste/Leste/Norte com folga real para veículos, nunca entrando em vãos estreitos!).
 */
function find_best_building_dock(
  world_grid: WorldGrid,
  b: PlacedBuildingInstance,
  from_x: number,
  from_z: number,
  for_vehicle: boolean
): BuildingPoint {
  const cx = b.origin_x + b.width * 0.5;
  const cz = b.origin_z + b.height * 0.5;
  const margin = for_vehicle ? 2.05 : 0.95;
  const clearance = for_vehicle ? 1.15 : 0.45;

  const candidates: readonly { x: number; z: number; bias: number }[] = [
    { x: cx, z: b.origin_z + b.height + margin, bias: -2.0 }, // Frente (+Z) preferida
    { x: b.origin_x - margin, z: cz, bias: 0 }, // Oeste (-X)
    { x: b.origin_x + b.width + margin, z: cz, bias: 0 }, // Leste (+X)
    { x: cx, z: b.origin_z - margin, bias: 1.5 }, // Norte (-Z)
  ];

  let best_pt: BuildingPoint | null = null;
  let best_score = Infinity;
  for (const c of candidates) {
    if (!is_dock_clear(world_grid, c.x, c.z, clearance)) continue;
    const s = Math.hypot(c.x - from_x, c.z - from_z) + c.bias;
    if (s < best_score) {
      best_score = s;
      best_pt = { instance: b, x: c.x, z: c.z };
    }
  }

  // Fallback seguro (folga reduzida) caso o jogador tenha cercado o silo.
  if (!best_pt) {
    for (const c of candidates) {
      if (!is_dock_clear(world_grid, c.x, c.z, 0.55)) continue;
      const s = Math.hypot(c.x - from_x, c.z - from_z) + c.bias;
      if (s < best_score) {
        best_score = s;
        best_pt = { instance: b, x: c.x, z: c.z };
      }
    }
  }

  return (
    best_pt ?? {
      instance: b,
      x: cx,
      z: b.origin_z + b.height + margin,
    }
  );
}

/**
 * Seleciona a tarefa de campo respeitando estritamente a FASE de cada Campo
 * (1 etapa por vez: Preparando -> Semeando -> Crescendo -> Pronto p/ Colher)
 * e o vínculo opcional do trabalhador a um Campo específico.
 */
export function find_farmhand_field_task(
  wx: number,
  wz: number,
  _carry_crop: CropId | null,
  _free_carry: number,
  auto_plant: boolean,
  assigned_zone_id: string | null,
  world_grid: WorldGrid,
  farming: FarmingSystem,
  game_state: GameState,
  reserved_tiles: ReadonlySet<string>
): FieldTaskTarget | null {
  let best_priority = 99;
  let best_dist = Infinity;
  let best: FieldTaskTarget | null = null;

  const zones = farming.get_all_zone_summaries();
  for (const zone of zones) {
    if (assigned_zone_id && zone.id !== assigned_zone_id) continue;

    const zone_crop = zone.assigned_crop;
    const can_plant_zone =
      auto_plant &&
      zone.auto_replant &&
      game_state.get_level() >= CROP_CATALOG[zone_crop].unlock_level &&
      game_state.get_money() >= CROP_CATALOG[zone_crop].seed_cost;

    const can_fertilize_zone =
      zone.auto_fertilize &&
      game_state.get_money() >= FIELD_UPGRADE_CATALOG.fertilizer.cost_per_tile;

    let allowed_action: FarmActionKind | null = null;
    let priority = 99;
    if (zone.phase === "harvesting") {
      allowed_action = "harvest";
      priority = 1;
    } else if (zone.phase === "growing" && can_fertilize_zone) {
      allowed_action = "fertilize";
      priority = 2;
    } else if (zone.phase === "preparing") {
      allowed_action = "prepare";
      priority = 3;
    } else if (zone.phase === "seeding" && can_plant_zone) {
      allowed_action = "plant";
      priority = 4;
    }

    if (!allowed_action || priority > best_priority) continue;

    for (const tile of zone.tiles) {
      const { gx, gz } = tile;
      if (!world_grid.is_tile_unlocked(gx, gz)) continue;
      const key = cell_key(gx, gz);
      if (reserved_tiles.has(key)) continue;

      const cell = world_grid.get_cell(gx, gz);
      if (!cell) continue;

      let match = false;
      let crop_id: CropId | undefined;

      if (allowed_action === "harvest") {
        const crop = farming.get_crop_at(gx, gz);
        if (crop?.ready) {
          const needed = crop.fertilized
            ? CROP_CATALOG[crop.crop_id].yield_per_tile * 2
            : CROP_CATALOG[crop.crop_id].yield_per_tile;
          if (game_state.can_store(needed)) {
            match = true;
            crop_id = crop.crop_id;
          }
        }
      } else if (allowed_action === "fertilize") {
        const crop = farming.get_crop_at(gx, gz);
        if (crop && !crop.ready && !crop.fertilized) {
          match = true;
          crop_id = crop.crop_id;
        }
      } else if (allowed_action === "prepare") {
        match = cell.surface === "farmland_raw";
      } else if (allowed_action === "plant") {
        match = cell.surface === "farmland" && !farming.get_crop_at(gx, gz);
        crop_id = zone_crop;
      }

      if (!match) continue;

      const tx = gx + 0.5;
      const tz = gz + 0.5;
      const dist = Math.hypot(tx - wx, tz - wz);
      if (priority < best_priority || dist < best_dist) {
        best_priority = priority;
        best_dist = dist;
        best = {
          action: allowed_action,
          gx,
          gz,
          x: tx,
          z: tz,
          zone_id: zone.id,
          zone_label: zone.label,
          crop_id,
        };
      }
    }
  }

  return best;
}

export function find_compatible_silo(
  world_grid: WorldGrid,
  crop_id: CropId,
  from_x: number,
  from_z: number,
  for_vehicle = false
): BuildingPoint | null {
  let best: BuildingPoint | null = null;
  let best_score = Infinity;

  for (const b of world_grid.get_placed_buildings()) {
    const def = BUILDING_CATALOG[b.building_id];
    if (def.storage_kind !== "grain_silo") continue;
    if (b.stored_amount >= b.storage_capacity) continue;
    if (b.locked_crop !== null && b.locked_crop !== crop_id) continue;
    if (b.stored_item !== null && b.stored_item !== crop_id) continue;

    const pt = find_best_building_dock(world_grid, b, from_x, from_z, for_vehicle);
    const dist = Math.hypot(pt.x - from_x, pt.z - from_z);
    const lock_bias = b.locked_crop === crop_id ? -24 : 0;
    const same_crop_bias = b.stored_item === crop_id ? -12 : 0;
    const score = dist + lock_bias + same_crop_bias;
    if (score < best_score) {
      best_score = score;
      best = pt;
    }
  }
  return best;
}

/**
 * Retorna a varanda do Galpão de Trabalhadores vinculado ao NPC (ou o mais próximo como fallback).
 */
export function get_worker_rest_point(
  world_grid: WorldGrid,
  slot_index: number,
  from_x = 0,
  from_z = 0,
  home_building_id?: string | null
): { x: number; z: number } {
  const lodges = world_grid
    .get_placed_buildings()
    .filter((b) => b.building_id === "farm_house");
  const offset_x = slot_index % 2 === 0 ? -0.9 : 0.9;
  if (lodges.length > 0) {
    const owned_home = home_building_id
      ? lodges.find((h) => h.instance_id === home_building_id)
      : undefined;
    if (owned_home) {
      return {
        x: owned_home.origin_x + owned_home.width * 0.5 + offset_x,
        z: owned_home.origin_z + owned_home.height + 0.8,
      };
    }
    let closest = lodges[0]!;
    let best_d = Infinity;
    for (const h of lodges) {
      const cx = h.origin_x + h.width * 0.5;
      const cz = h.origin_z + h.height + 0.8;
      const d = Math.hypot(cx - from_x, cz - from_z);
      if (d < best_d) {
        best_d = d;
        closest = h;
      }
    }
    return {
      x: closest.origin_x + closest.width * 0.5 + offset_x,
      z: closest.origin_z + closest.height + 0.8,
    };
  }
  return { x: offset_x, z: 5.8 };
}
