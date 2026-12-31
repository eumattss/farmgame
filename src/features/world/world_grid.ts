import type { EventBus } from "../../core/event_bus";
import type { GameState } from "../../core/game_state";
import {
  BUILDING_CATALOG,
  get_silo_level_def,
  SILO_UPGRADE_LEVELS,
  type PlaceableBuildingId,
} from "../../data/buildings/building_catalog";
import { CROP_IDS, type CropId } from "../../data/crops/crop_catalog";
import { DEFAULT_GAME_CONFIG } from "../../data/game_config";
import { OBSTACLE_XP_REWARDS } from "../../data/progression/progression_config";
import {
  compute_land_deed_cost,
  FARMLAND_DEF,
  INITIAL_BUILDINGS,
  INITIAL_FARMLAND_RECT,
  OBSTACLE_CATALOG,
  PLOT_CATALOG,
  WORLD_GRID_CONSTANTS,
  type BuildingFootprintDef,
  type ObstacleId,
  type PlotDef,
  type TileSurface,
} from "../../data/world_grid_config";
import type {
  CircleObstacle,
  SegmentCollider,
} from "../player/player_kinematics";

export type StoredFarmItemId = CropId;
export type BuildingRotation = 0 | 1 | 2 | 3;

export interface GarageParkingSlot {
  readonly garage_id: string;
  readonly slot_index: 0 | 1;
  readonly x: number;
  readonly z: number;
  readonly entry_x: number;
  readonly entry_z: number;
  readonly facing_angle: number;
}

export interface PlacedBuildingInstance {
  readonly instance_id: string;
  readonly building_id: PlaceableBuildingId;
  origin_x: number;
  origin_z: number;
  width: number;
  height: number;
  rotation: BuildingRotation;
  level: number;
  stored_item: StoredFarmItemId | null;
  locked_crop: CropId | null;
  stored_amount: number;
  storage_capacity: number;
}

export type TileOccupant =
  | {
      readonly kind: "obstacle";
      readonly obstacle_id: ObstacleId;
      hp: number;
      readonly max_hp: number;
    }
  | {
      readonly kind: "building";
      readonly building_id: string;
      readonly instance_id?: string;
      readonly origin_x: number;
      readonly origin_z: number;
    };

export interface GridCell {
  readonly gx: number;
  readonly gz: number;
  readonly plot_id: string | null;
  surface: TileSurface;
  occupant: TileOccupant | null;
}

export interface ActionResult {
  readonly ok: boolean;
  readonly reason?: string;
}

export interface PlowRectPreview {
  readonly min_x: number;
  readonly max_x: number;
  readonly min_z: number;
  readonly max_z: number;
  readonly valid_tiles: number;
  readonly total_cost: number;
  readonly can_afford: boolean;
  readonly ok: boolean;
  readonly reason?: string;
}

export interface HitObstacleResult {
  readonly hit: boolean;
  readonly cleared: boolean;
  readonly obstacle_id?: ObstacleId;
}

export function cell_key(gx: number, gz: number): string {
  return `${gx},${gz}`;
}

export function world_to_grid(wx: number, wz: number): { gx: number; gz: number } {
  return { gx: Math.floor(wx), gz: Math.floor(wz) };
}

/**
 * Grid lógico uniforme 16x16 pensado para escala de produção, NPCs e máquinas.
 */
export class WorldGrid {
  private readonly cells = new Map<string, GridCell>();
  private readonly plots_by_id = new Map<string, PlotDef>();
  private readonly placed_buildings = new Map<string, PlacedBuildingInstance>();
  private next_building_seq = 1;
  private cached_fence_segments: SegmentCollider[] | null = null;

  constructor(
    private readonly event_bus: EventBus,
    private readonly game_state: GameState,
    private readonly plots: readonly PlotDef[] = PLOT_CATALOG,
    private readonly buildings: readonly BuildingFootprintDef[] = INITIAL_BUILDINGS
  ) {
    this.init_cells();
    this.init_buildings_and_farmland();
    this.seed_natural_obstacles();
  }

  private init_cells(): void {
    for (const plot of this.plots) {
      this.plots_by_id.set(plot.id, plot);
      for (let dx = 0; dx < plot.width; dx += 1) {
        for (let dz = 0; dz < plot.height; dz += 1) {
          const gx = plot.origin_x + dx;
          const gz = plot.origin_z + dz;
          this.cells.set(cell_key(gx, gz), {
            gx,
            gz,
            plot_id: plot.id,
            surface: "grass",
            occupant: null,
          });
        }
      }
    }

    // Estrada principal pública horizontal no Sul (4 faixas de largura: gz = 9..12).
    for (
      let gx = WORLD_GRID_CONSTANTS.main_road_min_x;
      gx <= WORLD_GRID_CONSTANTS.main_road_max_x;
      gx += 1
    ) {
      for (
        let gz = WORLD_GRID_CONSTANTS.main_road_min_z;
        gz <= WORLD_GRID_CONSTANTS.main_road_max_z;
        gz += 1
      ) {
        this.cells.set(cell_key(gx, gz), {
          gx,
          gz,
          plot_id: null,
          surface: "main_road",
          occupant: null,
        });
      }
    }

    // Faixa de grama entre a cerca sul (z = 8) e a estrada principal (z = 9).
    for (
      let gx = WORLD_GRID_CONSTANTS.main_road_min_x;
      gx <= WORLD_GRID_CONSTANTS.main_road_max_x;
      gx += 1
    ) {
      if (!this.cells.has(cell_key(gx, 8))) {
        this.cells.set(cell_key(gx, 8), {
          gx,
          gz: 8,
          plot_id: null,
          surface: "grass",
          occupant: null,
        });
      }
    }
  }

  private init_buildings_and_farmland(): void {
    for (const b of this.buildings) {
      for (let dx = 0; dx < b.width; dx += 1) {
        for (let dz = 0; dz < b.height; dz += 1) {
          const gx = b.origin_x + dx;
          const gz = b.origin_z + dz;
          let cell = this.cells.get(cell_key(gx, gz));
          if (!cell) {
            cell = { gx, gz, plot_id: null, surface: "grass", occupant: null };
            this.cells.set(cell_key(gx, gz), cell);
          }
          cell.occupant = {
            kind: "building",
            building_id: b.id,
            origin_x: b.origin_x,
            origin_z: b.origin_z,
          };
        }
      }
    }

    // Talhão inicial aberto 8x8 (64 m²) nasce como terra não arada (pronta para 1 Preparar!).
    for (let gx = INITIAL_FARMLAND_RECT.min_x; gx <= INITIAL_FARMLAND_RECT.max_x; gx += 1) {
      for (let gz = INITIAL_FARMLAND_RECT.min_z; gz <= INITIAL_FARMLAND_RECT.max_z; gz += 1) {
        const cell = this.get_cell(gx, gz);
        if (cell && cell.occupant === null && cell.surface === "grass") {
          cell.surface = "farmland_raw";
        }
      }
    }
  }

  private seed_natural_obstacles(): void {
    const weighted: readonly ObstacleId[] = [
      "tree_oak",
      "tree_pine",
      "rock",
      "bush",
      "bush",
      "stump",
    ];
    let seed = 202633;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (const plot of this.plots) {
      if (plot.obstacle_density <= 0) continue;
      const sign_pos = this.get_plot_sign_world_pos(plot);
      for (let dx = 0; dx < plot.width; dx += 1) {
        for (let dz = 0; dz < plot.height; dz += 1) {
          const gx = plot.origin_x + dx;
          const gz = plot.origin_z + dz;
          const cell = this.get_cell(gx, gz);
          if (!cell || cell.occupant || cell.surface !== "grass") continue;

          if (
            !plot.starts_unlocked &&
            Math.hypot(gx + 0.5 - sign_pos.x, gz + 0.5 - sign_pos.z) < 2.0
          ) {
            continue;
          }
          if (
            plot.id === "plot_center" &&
            ((gx >= -6 && gx <= 6 && gz >= -5 && gz <= 4) ||
              (gx >= -3 && gx <= 2 && gz >= 3 && gz <= 7))
          ) {
            continue;
          }
          if (rand() < plot.obstacle_density) {
            const id = weighted[Math.floor(rand() * weighted.length)] ?? "bush";
            const def = OBSTACLE_CATALOG[id];
            cell.occupant = {
              kind: "obstacle",
              obstacle_id: id,
              hp: def.max_hp,
              max_hp: def.max_hp,
            };
          }
        }
      }
    }
  }

  get_plots(): readonly PlotDef[] {
    return this.plots;
  }

  get_plot(plot_id: string): PlotDef | undefined {
    return this.plots_by_id.get(plot_id);
  }

  get_buildings(): readonly BuildingFootprintDef[] {
    return this.buildings;
  }

  get_placed_buildings(): readonly PlacedBuildingInstance[] {
    return Array.from(this.placed_buildings.values());
  }

  get_placed_building_at(gx: number, gz: number): PlacedBuildingInstance | null {
    const cell = this.get_cell(gx, gz);
    if (cell?.occupant?.kind !== "building" || !cell.occupant.instance_id) {
      return null;
    }
    return this.placed_buildings.get(cell.occupant.instance_id) ?? null;
  }

  private sync_storage_capacity(): void {
    // Armazenamento global unificado: capacidade base + soma de todos os Silos construídos.
    const total =
      DEFAULT_GAME_CONFIG.base_storage_capacity +
      this.get_total_silo_capacity();
    this.game_state.set_storage_capacity(total);
  }

  get_silo_stored_amount(crop_id: CropId): number {
    let total = 0;
    for (const b of this.placed_buildings.values()) {
      if (
        BUILDING_CATALOG[b.building_id].storage_kind === "grain_silo" &&
        b.stored_item === crop_id
      ) {
        total += b.stored_amount;
      }
    }
    return total;
  }

  get_total_silo_stored(): number {
    let total = 0;
    for (const b of this.placed_buildings.values()) {
      if (BUILDING_CATALOG[b.building_id].storage_kind === "grain_silo") {
        total += b.stored_amount;
      }
    }
    return total;
  }

  get_total_silo_capacity(): number {
    let total = 0;
    for (const b of this.placed_buildings.values()) {
      if (BUILDING_CATALOG[b.building_id].storage_kind === "grain_silo") {
        total += b.storage_capacity;
      }
    }
    return total;
  }

  /**
   * Retorna todas as baias de estacionamento (2 por Garagem 7×5) respeitando a rotação do prédio.
   */
  get_garage_parking_slots(): GarageParkingSlot[] {
    const slots: GarageParkingSlot[] = [];
    for (const b of this.placed_buildings.values()) {
      if (b.building_id !== "garage") continue;
      const cx = b.origin_x + b.width * 0.5;
      const cz = b.origin_z + b.height * 0.5;
      const angle = b.rotation * (Math.PI / 2);
      const cos_a = Math.cos(angle);
      const sin_a = Math.sin(angle);
      // Transformação local -> mundo compatível com Three.js rotation.y = angle:
      // wx = cx + lx*cos + lz*sin; wz = cz - lx*sin + lz*cos
      const to_world = (lx: number, lz: number) => ({
        x: cx + lx * cos_a + lz * sin_a,
        z: cz - lx * sin_a + lz * cos_a,
      });

      for (const [idx, lx] of [
        [0, -1.5],
        [1, 1.5],
      ] as const) {
        const bay = to_world(lx, 0.35);
        const entry = to_world(lx, 4.3);
        slots.push({
          garage_id: b.instance_id,
          slot_index: idx,
          x: bay.x,
          z: bay.z,
          entry_x: entry.x,
          entry_z: entry.z,
          facing_angle: angle,
        });
      }
    }
    return slots;
  }

  get_total_worker_slots(): number {
    let total = 0;
    for (const b of this.placed_buildings.values()) {
      total += BUILDING_CATALOG[b.building_id].worker_slots;
    }
    return total;
  }

  get_total_vehicle_slots(): number {
    let total = 0;
    for (const b of this.placed_buildings.values()) {
      total += BUILDING_CATALOG[b.building_id].vehicle_slots;
    }
    return total;
  }

  get_silo_instance(): PlacedBuildingInstance | null {
    for (const b of this.placed_buildings.values()) {
      if (b.building_id === "silo") return b;
    }
    return null;
  }

  get_silo_level(): number {
    return this.get_silo_instance()?.level ?? 0;
  }

  get_silo_total_invested(level: number): number {
    let total = 0;
    for (let i = 0; i < Math.min(level, SILO_UPGRADE_LEVELS.length); i += 1) {
      total += SILO_UPGRADE_LEVELS[i]!.cost;
    }
    return total;
  }

  upgrade_silo(): ActionResult {
    const silo = this.get_silo_instance();
    if (!silo) {
      return { ok: false, reason: "Construa o Silo primeiro na Loja" };
    }
    if (silo.level >= SILO_UPGRADE_LEVELS.length) {
      return { ok: false, reason: "Silo já está no nível máximo" };
    }
    const next_def = SILO_UPGRADE_LEVELS[silo.level]!;
    if (this.game_state.get_level() < next_def.unlock_level) {
      return { ok: false, reason: `Requer Nível ${next_def.unlock_level}` };
    }
    if (this.game_state.get_money() < next_def.cost) {
      return {
        ok: false,
        reason: `Saldo insuficiente ($ ${next_def.cost.toLocaleString("pt-BR")})`,
      };
    }

    this.game_state.spend_money(next_def.cost, `upgrade_silo_lv${next_def.level}`);
    silo.level = next_def.level;
    silo.storage_capacity = next_def.storage_bonus;
    this.sync_storage_capacity();
    this.event_bus.emit("building_placed", {
      grid_x: silo.origin_x,
      grid_z: silo.origin_z,
      building_id: "silo",
    });
    this.event_bus.emit("tile_updated", { gx: silo.origin_x, gz: silo.origin_z });
    return { ok: true };
  }

  get_total_beauty_score(): number {
    let total = 0;
    for (const b of this.placed_buildings.values()) {
      total +=
        b.building_id === "silo"
          ? get_silo_level_def(b.level).beauty_score
          : BUILDING_CATALOG[b.building_id].beauty_score;
    }
    return total;
  }

  get_buildings_total_value(): number {
    let total = 0;
    for (const b of this.placed_buildings.values()) {
      total +=
        b.building_id === "silo"
          ? this.get_silo_total_invested(b.level)
          : BUILDING_CATALOG[b.building_id].cost;
    }
    return total;
  }

  deposit_into_silo(
    instance_id: string,
    crop_id: CropId,
    amount: number
  ): { deposited: number; wrong_crop?: CropId; full?: boolean } {
    if (amount <= 0) return { deposited: 0 };
    const inst = this.placed_buildings.get(instance_id);
    if (
      !inst ||
      BUILDING_CATALOG[inst.building_id].storage_kind !== "grain_silo" ||
      inst.storage_capacity <= 0
    ) {
      return { deposited: 0 };
    }
    if (
      inst.locked_crop !== null &&
      inst.locked_crop !== crop_id
    ) {
      return { deposited: 0, wrong_crop: inst.locked_crop };
    }
    if (inst.stored_item !== null && inst.stored_item !== crop_id) {
      return { deposited: 0, wrong_crop: inst.stored_item };
    }
    const free = inst.storage_capacity - inst.stored_amount;
    if (free <= 0) return { deposited: 0, full: true };
    const deposited = Math.min(free, Math.floor(amount));
    inst.stored_item = crop_id;
    inst.stored_amount += deposited;
    this.event_bus.emit("tile_updated", { gx: inst.origin_x, gz: inst.origin_z });
    return { deposited };
  }

  /**
   * Trava (ou libera com null) um Silo para aceitar exclusivamente uma cultura.
   */
  set_silo_locked_crop(instance_id: string, crop_id: CropId | null): ActionResult {
    const inst = this.placed_buildings.get(instance_id);
    if (!inst || BUILDING_CATALOG[inst.building_id].storage_kind !== "grain_silo") {
      return { ok: false, reason: "Não é um Silo de grãos" };
    }
    if (
      crop_id !== null &&
      inst.stored_amount > 0 &&
      inst.stored_item !== null &&
      inst.stored_item !== crop_id
    ) {
      return {
        ok: false,
        reason: "Venda o conteúdo atual do Silo antes de trocar o filtro",
      };
    }
    inst.locked_crop = crop_id;
    this.event_bus.emit("tile_updated", { gx: inst.origin_x, gz: inst.origin_z });
    return { ok: true };
  }

  withdraw_from_silos(crop_id: CropId, amount: number): number {
    if (amount <= 0) return 0;
    let remaining = Math.floor(amount);
    let withdrawn = 0;
    for (const inst of this.placed_buildings.values()) {
      if (remaining <= 0) break;
      if (
        BUILDING_CATALOG[inst.building_id].storage_kind !== "grain_silo" ||
        inst.stored_item !== crop_id ||
        inst.stored_amount <= 0
      ) {
        continue;
      }
      const take = Math.min(inst.stored_amount, remaining);
      inst.stored_amount -= take;
      if (inst.stored_amount <= 0) {
        inst.stored_amount = 0;
        inst.stored_item = null;
      }
      remaining -= take;
      withdrawn += take;
      this.event_bus.emit("tile_updated", { gx: inst.origin_x, gz: inst.origin_z });
    }
    return withdrawn;
  }

  /**
   * Descarrega automaticamente itens da Mochila do jogador para Silos (grãos) ou Armazém (ovos) próximos.
   */
  deposit_player_carry_near(
    wx: number,
    wz: number,
    reach = 2.4
  ): {
    deposited: number;
    item_id?: StoredFarmItemId;
    crop_id?: CropId;
    silo_name?: string;
    silo_pos?: { x: number; z: number };
    wrong_crop?: CropId;
  } {
    if (this.game_state.get_total_stored_items() === 0) {
      return { deposited: 0 };
    }

    const nearby: { inst: PlacedBuildingInstance; dist: number; cx: number; cz: number }[] = [];
    for (const inst of this.placed_buildings.values()) {
      if (inst.storage_capacity <= 0) continue;
      const cx = inst.origin_x + inst.width * 0.5;
      const cz = inst.origin_z + inst.height * 0.5;
      const dx = Math.max(0, Math.abs(wx - cx) - inst.width * 0.5);
      const dz = Math.max(0, Math.abs(wz - cz) - inst.height * 0.5);
      const dist = Math.hypot(dx, dz);
      if (dist <= reach) {
        nearby.push({ inst, dist, cx, cz });
      }
    }
    if (nearby.length === 0) return { deposited: 0 };
    nearby.sort((a, b) => a.dist - b.dist);

    let last_wrong_crop: CropId | undefined;
    for (const { inst, cx, cz } of nearby) {
      const def = BUILDING_CATALOG[inst.building_id];
      for (const cid of CROP_IDS) {
        const carrying = this.game_state.get_item_amount(cid);
        if (carrying <= 0) continue;
        const res = this.deposit_into_silo(inst.instance_id, cid, carrying);
        if (res.deposited > 0) {
          this.game_state.remove_item(cid, res.deposited);
          return {
            deposited: res.deposited,
            item_id: cid,
            crop_id: cid,
            silo_name: def.name,
            silo_pos: { x: cx, z: cz },
          };
        }
        if (res.wrong_crop) last_wrong_crop = res.wrong_crop;
      }
    }
    return last_wrong_crop
      ? { deposited: 0, wrong_crop: last_wrong_crop }
      : { deposited: 0 };
  }

  get_rotated_footprint(
    building_id: PlaceableBuildingId,
    rotation: BuildingRotation = 0
  ): { width: number; height: number } {
    const def = BUILDING_CATALOG[building_id];
    return rotation % 2 === 1
      ? { width: def.height, height: def.width }
      : { width: def.width, height: def.height };
  }

  can_place_building(
    origin_x: number,
    origin_z: number,
    building_id: PlaceableBuildingId,
    rotation: BuildingRotation = 0
  ): ActionResult {
    const def = BUILDING_CATALOG[building_id];
    if (def.max_count !== undefined) {
      let existing = 0;
      for (const b of this.placed_buildings.values()) {
        if (b.building_id === building_id) existing += 1;
      }
      if (existing >= def.max_count) {
        return {
          ok: false,
          reason: `Limite de ${def.max_count} ${def.name} atingido`,
        };
      }
    }
    if (this.game_state.get_level() < def.unlock_level) {
      return { ok: false, reason: `Requer Nível ${def.unlock_level}` };
    }
    if (this.game_state.get_money() < def.cost) {
      return { ok: false, reason: `Saldo insuficiente ($ ${def.cost})` };
    }
    const { width, height } = this.get_rotated_footprint(building_id, rotation);
    for (let dx = 0; dx < width; dx += 1) {
      for (let dz = 0; dz < height; dz += 1) {
        const gx = origin_x + dx;
        const gz = origin_z + dz;
        const cell = this.get_cell(gx, gz);
        if (!cell?.plot_id || !this.is_plot_unlocked(cell.plot_id)) {
          return { ok: false, reason: "Terreno bloqueado" };
        }
        if (cell.occupant !== null || cell.surface !== "grass") {
          return { ok: false, reason: "Espaço ocupado ou sobre lavoura" };
        }
      }
    }
    return { ok: true };
  }

  place_building(
    origin_x: number,
    origin_z: number,
    building_id: PlaceableBuildingId,
    rotation: BuildingRotation = 0
  ): ActionResult {
    const check = this.can_place_building(
      origin_x,
      origin_z,
      building_id,
      rotation
    );
    if (!check.ok) return check;
    const def = BUILDING_CATALOG[building_id];
    const { width, height } = this.get_rotated_footprint(building_id, rotation);
    this.game_state.spend_money(def.cost, `build_${building_id}`);

    const instance_id = `${building_id}_${this.next_building_seq++}`;
    const instance: PlacedBuildingInstance = {
      instance_id,
      building_id,
      origin_x,
      origin_z,
      width,
      height,
      rotation,
      level: 1,
      stored_item: null,
      locked_crop: null,
      stored_amount: 0,
      storage_capacity: def.storage_bonus,
    };
    this.placed_buildings.set(instance_id, instance);

    for (let dx = 0; dx < width; dx += 1) {
      for (let dz = 0; dz < height; dz += 1) {
        const cell = this.get_cell(origin_x + dx, origin_z + dz);
        if (cell) {
          cell.occupant = {
            kind: "building",
            building_id,
            instance_id,
            origin_x,
            origin_z,
          };
        }
      }
    }

    this.sync_storage_capacity();
    this.event_bus.emit("building_placed", {
      grid_x: origin_x,
      grid_z: origin_z,
      building_id,
    });
    this.event_bus.emit("tile_updated", { gx: origin_x, gz: origin_z });
    return { ok: true };
  }

  can_move_building(
    instance_id: string,
    new_origin_x: number,
    new_origin_z: number,
    new_rotation: BuildingRotation
  ): ActionResult {
    const inst = this.placed_buildings.get(instance_id);
    if (!inst) return { ok: false, reason: "Construção não encontrada" };
    const { width, height } = this.get_rotated_footprint(
      inst.building_id,
      new_rotation
    );
    for (let dx = 0; dx < width; dx += 1) {
      for (let dz = 0; dz < height; dz += 1) {
        const gx = new_origin_x + dx;
        const gz = new_origin_z + dz;
        const cell = this.get_cell(gx, gz);
        if (!cell?.plot_id || !this.is_plot_unlocked(cell.plot_id)) {
          return { ok: false, reason: "Terreno bloqueado" };
        }
        if (cell.surface !== "grass") {
          return { ok: false, reason: "Não pode mover sobre lavoura" };
        }
        if (
          cell.occupant !== null &&
          !(
            cell.occupant.kind === "building" &&
            cell.occupant.instance_id === instance_id
          )
        ) {
          return { ok: false, reason: "Espaço ocupado" };
        }
      }
    }
    return { ok: true };
  }

  move_building(
    instance_id: string,
    new_origin_x: number,
    new_origin_z: number,
    new_rotation: BuildingRotation
  ): ActionResult {
    const check = this.can_move_building(
      instance_id,
      new_origin_x,
      new_origin_z,
      new_rotation
    );
    if (!check.ok) return check;
    const inst = this.placed_buildings.get(instance_id)!;
    const { width, height } = this.get_rotated_footprint(
      inst.building_id,
      new_rotation
    );

    // Libera células antigas.
    for (let dx = 0; dx < inst.width; dx += 1) {
      for (let dz = 0; dz < inst.height; dz += 1) {
        const c = this.get_cell(inst.origin_x + dx, inst.origin_z + dz);
        if (
          c?.occupant?.kind === "building" &&
          c.occupant.instance_id === instance_id
        ) {
          c.occupant = null;
        }
      }
    }

    inst.origin_x = new_origin_x;
    inst.origin_z = new_origin_z;
    inst.width = width;
    inst.height = height;
    inst.rotation = new_rotation;

    // Ocupa novas células preservando estoque e filtros.
    for (let dx = 0; dx < width; dx += 1) {
      for (let dz = 0; dz < height; dz += 1) {
        const c = this.get_cell(new_origin_x + dx, new_origin_z + dz);
        if (c) {
          c.occupant = {
            kind: "building",
            building_id: inst.building_id,
            instance_id,
            origin_x: new_origin_x,
            origin_z: new_origin_z,
          };
        }
      }
    }

    this.event_bus.emit("building_placed", {
      grid_x: new_origin_x,
      grid_z: new_origin_z,
      building_id: inst.building_id,
    });
    this.event_bus.emit("tile_updated", { gx: new_origin_x, gz: new_origin_z });
    return { ok: true };
  }

  get_all_cells(): IterableIterator<GridCell> {
    return this.cells.values();
  }

  get_cell(gx: number, gz: number): GridCell | undefined {
    return this.cells.get(cell_key(gx, gz));
  }

  is_plot_unlocked(plot_id: string): boolean {
    return this.game_state.has_plot(plot_id);
  }

  is_tile_unlocked(gx: number, gz: number): boolean {
    const cell = this.get_cell(gx, gz);
    return Boolean(cell?.plot_id && this.game_state.has_plot(cell.plot_id));
  }

  get_speed_multiplier_at(wx: number, wz: number): number {
    const { gx, gz } = world_to_grid(wx, wz);
    const cell = this.get_cell(gx, gz);
    if (cell?.surface === "main_road") {
      return WORLD_GRID_CONSTANTS.main_road_speed_multiplier;
    }
    return 1;
  }

  is_farmland_at(wx: number, wz: number): boolean {
    const { gx, gz } = world_to_grid(wx, wz);
    const cell = this.get_cell(gx, gz);
    return cell?.surface === "farmland" || cell?.surface === "farmland_raw";
  }

  get_storage_status(): { used: number; capacity: number } {
    return {
      used: this.game_state.get_total_stored_items(),
      capacity: this.game_state.get_storage_capacity(),
    };
  }

  get_level(): number {
    return this.game_state.get_level();
  }

  is_roadside_stall_at(gx: number, gz: number): boolean {
    const cell = this.get_cell(gx, gz);
    return (
      cell?.occupant?.kind === "building" &&
      cell.occupant.building_id === "roadside_stall"
    );
  }

  get_roadside_stall_center(): { x: number; z: number } | null {
    const stall = this.buildings.find((b) => b.id === "roadside_stall");
    if (!stall) return null;
    return {
      x: stall.origin_x + stall.width * 0.5,
      z: stall.origin_z + stall.height * 0.5,
    };
  }

  can_demolish_building(instance_id: string): ActionResult {
    const inst = this.placed_buildings.get(instance_id);
    if (!inst) return { ok: false, reason: "Construção não encontrada" };
    if (inst.stored_amount > 0) {
      return {
        ok: false,
        reason: "Venda o conteúdo deste silo antes de demolir",
      };
    }
    const def = BUILDING_CATALOG[inst.building_id];
    if (def.storage_kind === "grain_silo" && inst.storage_capacity > 0) {
      const remaining_cap = Math.max(
        DEFAULT_GAME_CONFIG.base_storage_capacity,
        this.game_state.get_storage_capacity() - inst.storage_capacity
      );
      if (this.game_state.get_total_stored_items() > remaining_cap) {
        return {
          ok: false,
          reason: "Venda parte do estoque antes de demolir este silo",
        };
      }
    }
    return { ok: true };
  }

  get_next_land_deed_cost(): number {
    return compute_land_deed_cost(this.game_state.get_unlocked_plot_count());
  }

  is_plot_adjacent_to_unlocked(plot_id: string): boolean {
    const target = this.plots_by_id.get(plot_id);
    if (!target || this.is_plot_unlocked(plot_id)) return false;
    for (const plot of this.plots) {
      if (!this.is_plot_unlocked(plot.id)) continue;
      const dx = Math.abs(plot.origin_x - target.origin_x);
      const dz = Math.abs(plot.origin_z - target.origin_z);
      if ((dx === 16 && dz === 0) || (dx === 0 && dz === 16)) {
        return true;
      }
    }
    return false;
  }

  get_adjacent_locked_plots(): PlotDef[] {
    return this.plots.filter((p) => this.is_plot_adjacent_to_unlocked(p.id));
  }

  /**
   * Cercado externo que envolve toda a área desbloqueável da fazenda (54 lotes)
   * com folga orgânica fora do grid produtivo, deixando apenas o portão sul aberto.
   */
  get_perimeter_fence_segments(): readonly SegmentCollider[] {
    if (this.cached_fence_segments) {
      return this.cached_fence_segments;
    }
    const segments: SegmentCollider[] = [];
    const {
      fence_min_x,
      fence_max_x,
      fence_min_z,
      fence_max_z,
      gate_min_x,
      gate_max_x,
    } = WORLD_GRID_CONSTANTS;
    const gate_right = gate_max_x + 1;
    const step = 2;

    const push_horizontal = (x_start: number, x_end: number, z: number) => {
      for (let x = x_start; x < x_end; x += step) {
        const next_x = Math.min(x_end, x + step);
        segments.push({
          x1: x,
          z1: z,
          x2: next_x,
          z2: z,
          half_thickness: 0.1,
        });
      }
    };

    const push_vertical = (x: number, z_start: number, z_end: number) => {
      for (let z = z_start; z < z_end; z += step) {
        const next_z = Math.min(z_end, z + step);
        segments.push({
          x1: x,
          z1: z,
          x2: x,
          z2: next_z,
          half_thickness: 0.1,
        });
      }
    };

    // Borda Norte (contínua até a margem do rio)
    push_horizontal(fence_min_x, fence_max_x, fence_min_z);
    // Borda Sul (com portão principal aberto entre gate_min_x e gate_right)
    push_horizontal(fence_min_x, gate_min_x, fence_max_z);
    push_horizontal(gate_right, fence_max_x, fence_max_z);
    // Borda Leste (Oeste é delimitada naturalmente pelo rio)
    push_vertical(fence_max_x, fence_min_z, fence_max_z);

    this.cached_fence_segments = segments;
    return segments;
  }

  get_plot_sign_world_pos(plot: PlotDef): { x: number; z: number } {
    if (plot.id === "plot_west") {
      return { x: plot.origin_x + plot.width - 1.8, z: plot.origin_z + 10.5 };
    }
    if (plot.id === "plot_east") {
      return { x: plot.origin_x + 1.8, z: plot.origin_z + 10.5 };
    }
    if (plot.id === "plot_north") {
      return { x: plot.origin_x + 8, z: plot.origin_z + plot.height - 1.8 };
    }
    if (plot.id === "plot_northwest") {
      return { x: plot.origin_x + plot.width - 2.4, z: plot.origin_z + plot.height - 2.2 };
    }
    if (plot.id === "plot_northeast") {
      return { x: plot.origin_x + 2.4, z: plot.origin_z + plot.height - 2.2 };
    }
    return {
      x: plot.origin_x + plot.width * 0.5,
      z: plot.origin_z + plot.height - 2.4,
    };
  }

  hit_obstacle(gx: number, gz: number): HitObstacleResult {
    const cell = this.get_cell(gx, gz);
    if (!cell || !this.is_tile_unlocked(gx, gz)) {
      return { hit: false, cleared: false };
    }
    if (!cell.occupant || cell.occupant.kind !== "obstacle") {
      return { hit: false, cleared: false };
    }

    const obstacle_id = cell.occupant.obstacle_id;
    cell.occupant.hp -= 1;

    this.event_bus.emit("obstacle_hit", {
      gx,
      gz,
      obstacle_id,
      remaining_hp: Math.max(0, cell.occupant.hp),
      max_hp: cell.occupant.max_hp,
    });

    if (cell.occupant.hp <= 0) {
      cell.occupant = null;
      const xp_reward = OBSTACLE_XP_REWARDS[obstacle_id];
      if (xp_reward > 0) {
        this.game_state.add_xp(xp_reward, `clear_${obstacle_id}`, {
          x: gx + 0.5,
          z: gz + 0.5,
        });
      }
      this.event_bus.emit("obstacle_cleared", {
        gx,
        gz,
        obstacle_id,
        reward_item: "",
        reward_amount: 0,
      });
      this.event_bus.emit("tile_updated", { gx, gz });
      return { hit: true, cleared: true, obstacle_id };
    }
    return { hit: true, cleared: false, obstacle_id };
  }

  preview_plow_rect(
    x1: number,
    z1: number,
    x2: number,
    z2: number
  ): PlowRectPreview {
    const min_x = Math.min(x1, x2);
    const max_x = Math.max(x1, x2);
    const min_z = Math.min(z1, z2);
    const max_z = Math.max(z1, z2);

    let valid_tiles = 0;
    for (let gx = min_x; gx <= max_x; gx += 1) {
      for (let gz = min_z; gz <= max_z; gz += 1) {
        const cell = this.get_cell(gx, gz);
        if (!cell?.plot_id || !this.is_plot_unlocked(cell.plot_id)) continue;
        if (cell.occupant === null && cell.surface === "grass") {
          valid_tiles += 1;
        }
      }
    }

    const total_cost = valid_tiles * FARMLAND_DEF.cost_per_tile;
    const can_afford = this.game_state.get_money() >= total_cost;
    if (valid_tiles === 0) {
      return {
        min_x,
        max_x,
        min_z,
        max_z,
        valid_tiles: 0,
        total_cost: 0,
        can_afford: true,
        ok: false,
        reason: "Nenhuma área livre para arar aqui",
      };
    }
    if (!can_afford) {
      return {
        min_x,
        max_x,
        min_z,
        max_z,
        valid_tiles,
        total_cost,
        can_afford: false,
        ok: false,
        reason: `Saldo insuficiente ($ ${total_cost})`,
      };
    }
    return {
      min_x,
      max_x,
      min_z,
      max_z,
      valid_tiles,
      total_cost,
      can_afford: true,
      ok: true,
    };
  }

  plow_rect(x1: number, z1: number, x2: number, z2: number): ActionResult {
    const preview = this.preview_plow_rect(x1, z1, x2, z2);
    if (!preview.ok) {
      return { ok: false, reason: preview.reason };
    }
    if (preview.total_cost > 0) {
      this.game_state.spend_money(preview.total_cost, "plow_farmland");
    }
    for (let gx = preview.min_x; gx <= preview.max_x; gx += 1) {
      for (let gz = preview.min_z; gz <= preview.max_z; gz += 1) {
        const cell = this.get_cell(gx, gz);
        if (
          cell?.plot_id &&
          this.is_plot_unlocked(cell.plot_id) &&
          cell.occupant === null &&
          cell.surface === "grass"
        ) {
          // Modo Construção cria lavoura não arada (exige 1 Preparar antes de semear).
          cell.surface = "farmland_raw";
        }
      }
    }
    this.event_bus.emit("tile_updated", { gx: preview.min_x, gz: preview.min_z });
    return { ok: true };
  }

  mark_farmland_raw(gx: number, gz: number): void {
    const cell = this.get_cell(gx, gz);
    if (cell && cell.surface === "farmland") {
      cell.surface = "farmland_raw";
    }
  }

  prepare_soil_tile(gx: number, gz: number): boolean {
    const cell = this.get_cell(gx, gz);
    if (!cell?.plot_id || !this.is_plot_unlocked(cell.plot_id)) {
      return false;
    }
    if (cell.occupant !== null || cell.surface !== "farmland_raw") {
      return false;
    }
    cell.surface = "farmland";
    return true;
  }

  notify_tiles_updated(gx: number, gz: number): void {
    this.event_bus.emit("tile_updated", { gx, gz });
  }

  clear_or_remove_in_build_mode(gx: number, gz: number): ActionResult {
    const cell = this.get_cell(gx, gz);
    if (!cell || !this.is_tile_unlocked(gx, gz)) {
      return { ok: false, reason: "Terreno bloqueado" };
    }
    if (cell.occupant?.kind === "obstacle") {
      const def = OBSTACLE_CATALOG[cell.occupant.obstacle_id];
      if (!this.game_state.spend_money(def.clear_fee, "clear_obstacle_fee")) {
        return { ok: false, reason: `Saldo insuficiente ($ ${def.clear_fee})` };
      }
      const obstacle_id = cell.occupant.obstacle_id;
      cell.occupant = null;
      const xp_reward = OBSTACLE_XP_REWARDS[obstacle_id];
      if (xp_reward > 0) {
        this.game_state.add_xp(xp_reward, `clear_${obstacle_id}`, {
          x: gx + 0.5,
          z: gz + 0.5,
        });
      }
      this.event_bus.emit("obstacle_cleared", {
        gx,
        gz,
        obstacle_id,
        reward_item: "",
        reward_amount: 0,
      });
      this.event_bus.emit("tile_updated", { gx, gz });
      return { ok: true };
    }
    if (cell.occupant?.kind === "building" && cell.occupant.instance_id) {
      const inst = this.placed_buildings.get(cell.occupant.instance_id);
      if (!inst) return { ok: false, reason: "Construção não encontrada" };
      const can_demo = this.can_demolish_building(inst.instance_id);
      if (!can_demo.ok) return can_demo;
      const def = BUILDING_CATALOG[inst.building_id];
      for (let dx = 0; dx < inst.width; dx += 1) {
        for (let dz = 0; dz < inst.height; dz += 1) {
          const c = this.get_cell(inst.origin_x + dx, inst.origin_z + dz);
          if (c) c.occupant = null;
        }
      }
      this.placed_buildings.delete(inst.instance_id);
      this.sync_storage_capacity();
      const total_cost =
        inst.building_id === "silo"
          ? this.get_silo_total_invested(inst.level)
          : def.cost;
      const refund = Math.floor(total_cost * def.refund_ratio);
      if (refund > 0) {
        this.game_state.add_money(refund, `demolish_${inst.building_id}`);
      }
      this.event_bus.emit("tile_updated", { gx: inst.origin_x, gz: inst.origin_z });
      return { ok: true };
    }
    if (cell.surface === "farmland" || cell.surface === "farmland_raw") {
      cell.surface = "grass";
      this.event_bus.emit("tile_updated", { gx, gz });
      return { ok: true };
    }
    return { ok: false, reason: "Nada para remover aqui" };
  }

  unlock_plot_by_purchase(plot_id: string): ActionResult {
    const plot = this.plots_by_id.get(plot_id);
    if (!plot) return { ok: false, reason: "Lote inexistente" };
    if (this.is_plot_unlocked(plot_id)) {
      return { ok: false, reason: "Lote já desbloqueado" };
    }
    if (!this.is_plot_adjacent_to_unlocked(plot_id)) {
      return { ok: false, reason: "Escolha um lote vizinho à sua fazenda" };
    }
    const deed_cost = this.get_next_land_deed_cost();
    if (!this.game_state.spend_money(deed_cost, `unlock_${plot_id}`)) {
      return {
        ok: false,
        reason: `Saldo insuficiente ($ ${deed_cost.toLocaleString("pt-BR")})`,
      };
    }
    this.cached_fence_segments = null;
    this.game_state.unlock_plot(plot_id);
    return { ok: true };
  }

  /**
   * Informa se uma célula bloqueia movimento físico (Garagem 7×5 só bloqueia parede traseira e laterais;
   * as 2 baias internas ficam 100% livres para veículos estacionarem!).
   */
  is_cell_blocked_for_movement(gx: number, gz: number): boolean {
    const cell = this.get_cell(gx, gz);
    if (!cell) return true;
    if (!cell.occupant) return false;
    if (cell.occupant.kind === "obstacle") {
      return OBSTACLE_CATALOG[cell.occupant.obstacle_id].blocks_movement;
    }
    const placed = cell.occupant.instance_id
      ? this.placed_buildings.get(cell.occupant.instance_id)
      : undefined;
    if (!placed) return true;
    if (!BUILDING_CATALOG[placed.building_id].blocks_movement) return false;
    if (placed.building_id === "garage") {
      const dx = gx - placed.origin_x;
      const dz = gz - placed.origin_z;
      // Paredes fechadas acompanham a rotação da Garagem (deixando a frente aberta livre!).
      if (placed.rotation === 0) {
        return dz === 0 || dx === 0 || dx === placed.width - 1;
      }
      if (placed.rotation === 1) {
        return dx === 0 || dz === 0 || dz === placed.height - 1;
      }
      if (placed.rotation === 2) {
        return dz === placed.height - 1 || dx === 0 || dx === placed.width - 1;
      }
      return dx === placed.width - 1 || dz === 0 || dz === placed.height - 1;
    }
    return true;
  }

  get_colliders_near(wx: number, wz: number, search_radius = 4): CircleObstacle[] {
    const min_gx = Math.floor(wx - search_radius);
    const max_gx = Math.floor(wx + search_radius);
    const min_gz = Math.floor(wz - search_radius);
    const max_gz = Math.floor(wz + search_radius);
    const colliders: CircleObstacle[] = [];

    for (let gx = min_gx; gx <= max_gx; gx += 1) {
      for (let gz = min_gz; gz <= max_gz; gz += 1) {
        const cell = this.get_cell(gx, gz);
        if (!cell?.occupant) continue;

        if (cell.occupant.kind === "building") {
          if (this.is_cell_blocked_for_movement(gx, gz)) {
            colliders.push({ x: gx + 0.5, z: gz + 0.5, radius: 0.44 });
          }
        } else {
          const def = OBSTACLE_CATALOG[cell.occupant.obstacle_id];
          if (def.blocks_movement) {
            colliders.push({ x: gx + 0.5, z: gz + 0.5, radius: def.collider_radius });
          }
        }
      }
    }
    return colliders;
  }
}
