import type { EventBus } from "../../core/event_bus";
import {
  get_livestock_level_def,
  is_livestock_building_id,
} from "../../data/animals/livestock_catalog";
import {
  BUILDING_CATALOG,
  get_silo_level_def,
  type BuildingStorageKind,
  type PlaceableBuildingId,
} from "../../data/buildings/building_catalog";
import {
  CROP_CATALOG,
  FARMING_CONFIG,
  type CropId,
} from "../../data/crops/crop_catalog";
import {
  FIELD_UPGRADE_CATALOG,
  type FieldUpgradeToolId,
} from "../../data/crops/field_upgrades_catalog";
import { get_unlock_requirement_label } from "../../data/progression/unlock_stages";
import {
  IMPLEMENT_CATALOG,
  VEHICLE_CATALOG,
  type ImplementKindId,
  type VehicleKindId,
} from "../../data/vehicles/vehicle_catalog";
import {
  WORKER_ROLE_CATALOG,
  type WorkerRoleId,
} from "../../data/workers/worker_catalog";
import { type PlotDef } from "../../data/world_grid_config";
import type { SfxPlayer } from "../../visuals/audio/sfx_player";
import type { GameWorldRenderer } from "../../visuals/game_world_renderer";
import type {
  LivestockBuildingSnapshot,
  LivestockSystem,
} from "../animals/livestock_system";
import type {
  MarketItemId,
  MarketSaleSystem,
} from "../economy/market_sale_system";
import type {
  FarmActionKind,
  FarmingSystem,
  FieldZoneSummary,
} from "../farming/farming_system";
import type { KeyboardInput } from "../player/keyboard_input";
import type { PlayerKinematicsState } from "../player/player_kinematics";
import type { ToolSwingKind } from "../player/player_tools";
import type {
  VehicleSnapshot,
  VehicleSystem,
} from "../vehicles/vehicle_system";
import type { WorkerSystem } from "../workers/worker_system";
import type { GridPointer } from "./grid_pointer";
import {
  cell_key,
  world_to_grid,
  type BuildingRotation,
  type WorldGrid,
} from "./world_grid";

export type InteractionMode = "play" | "build";
export type BuildTool =
  | { readonly kind: "farmland" }
  | { readonly kind: "land_deed" }
  | { readonly kind: "field_upgrade"; readonly upgrade_id: FieldUpgradeToolId }
  | { readonly kind: "building"; readonly building_id: PlaceableBuildingId }
  | { readonly kind: "move" }
  | { readonly kind: "clear" };

export interface InspectedBuildingSummary {
  readonly instance_id: string;
  readonly building_id: PlaceableBuildingId;
  readonly level: number;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly storage_bonus: number;
  readonly storage_kind: BuildingStorageKind;
  readonly storage_capacity: number;
  readonly worker_slots: number;
  readonly vehicle_slots: number;
  readonly beauty_score: number;
  readonly center_x: number;
  readonly center_z: number;
  readonly pin_height: number;
  readonly livestock: LivestockBuildingSnapshot | null;
}

export interface PendingDemolishInfo {
  readonly instance_id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly refund: number;
  readonly gx: number;
  readonly gz: number;
}

export interface PendingBuildConfirm {
  readonly kind: "area" | "building" | "move";
  readonly label: string;
  readonly detail: string;
  readonly cost: number;
  readonly valid: boolean;
  readonly reason?: string;
  readonly can_rotate: boolean;
  readonly has_second_point?: boolean;
}

type PendingBuildInternal =
  | {
      readonly kind: "area";
      readonly tool_kind: "farmland" | "field_upgrade";
      readonly upgrade_id?: FieldUpgradeToolId;
      x1: number;
      z1: number;
      x2: number;
      z2: number;
      has_second_point: boolean;
    }
  | {
      readonly kind: "building";
      readonly building_id: PlaceableBuildingId;
      cx: number;
      cz: number;
    }
  | {
      readonly kind: "move";
      readonly instance_id: string;
      readonly building_id: PlaceableBuildingId;
      cx: number;
      cz: number;
    };

export interface InteractionUiSnapshot {
  readonly mode: InteractionMode;
  readonly farm_tool: FarmActionKind | null;
  readonly selected_crop: CropId;
  readonly seed_menu_open: boolean;
  readonly inspected_zone: FieldZoneSummary | null;
  readonly inspected_building: InspectedBuildingSummary | null;
  readonly build_tool: BuildTool;
  readonly build_rotation: BuildingRotation;
  readonly moving_building_name: string | null;
  readonly shop_drawer_open: boolean;
  readonly pending_build: PendingBuildConfirm | null;
  readonly pending_demolish: PendingDemolishInfo | null;
  readonly stall_modal_open: boolean;
  readonly status_modal_open: boolean;
  readonly workers_modal_open: boolean;
  readonly storage_modal_open: boolean;
  readonly selected_plot: PlotDef | null;
  readonly active_vehicle: VehicleSnapshot | null;
  readonly nearby_vehicle: VehicleSnapshot | null;
  readonly near_trade_silo: boolean;
  readonly next_land_deed_cost: number;
  readonly toast: string | null;
}

const WHEEL_ORDER: readonly FarmActionKind[] = [
  "prepare",
  "plant",
  "fertilize",
  "harvest",
];
const AXE_CLICK_REACH = 2.9;
const FARM_CLICK_REACH = 3.2;

function tool_to_mesh_kind(tool: FarmActionKind | null): ToolSwingKind | null {
  if (tool === "prepare") return "hoe";
  if (tool === "plant") return "seed";
  if (tool === "fertilize") return "fertilizer_bag";
  if (tool === "harvest") return "sickle";
  return null;
}

/**
 * Orquestra:
 * - Roleta Semicircular compacta [1–4 / Q]: engata/desengata ação 1x1 + seletor de semente no miolo em Semear.
 * - Botão Direito no Campo: abre/fecha o Status Rápido ancorado em 3D sobre o Campo.
 * - Modo Construção [B]: cria novas áreas de Campo não aradas e limpa/remove.
 */
export class InteractionController {
  private mode: InteractionMode = "play";
  private farm_tool: FarmActionKind | null = null;
  private selected_crop: CropId = FARMING_CONFIG.default_crop_id;
  private seed_menu_open = false;
  private inspected_zone_id: string | null = null;
  private inspected_building_id: string | null = null;
  private last_zone_version = -1;
  private last_walk_tile_key: string | null = null;

  private build_tool: BuildTool = { kind: "farmland" };
  private build_rotation: BuildingRotation = 0;
  private moving_building_id: string | null = null;
  private pending_build_state: PendingBuildInternal | null = null;
  private shop_drawer_open = true;
  private pending_demolish: PendingDemolishInfo | null = null;
  private stall_modal_open = false;
  private status_modal_open = false;
  private workers_modal_open = false;
  private storage_modal_open = false;
  private selected_plot: PlotDef | null = null;
  private nearby_vehicle_id: string | null = null;
  private near_trade_silo = false;
  private pending_vehicle_toggle = false;
  private drag_summary: string | null = null;
  private drag_origin: { gx: number; gz: number } | null = null;
  private toast: string | null = null;
  private toast_timer = 0;
  private terrain_full_dirty = false;
  private terrain_surface_dirty = false;
  private zones_dirty = false;
  private last_buildings_sig = "";
  private last_player_x = 0;
  private last_player_z = 4.8;

  private readonly ui_listeners = new Set<(s: InteractionUiSnapshot) => void>();
  private readonly unsubs: (() => void)[] = [];

  constructor(
    event_bus: EventBus,
    private readonly world_grid: WorldGrid,
    private readonly farming: FarmingSystem,
    private readonly worker_system: WorkerSystem,
    private readonly vehicle_system: VehicleSystem,
    private readonly livestock_system: LivestockSystem,
    private readonly market_sale: MarketSaleSystem,
    private readonly renderer: GameWorldRenderer,
    private readonly pointer: GridPointer,
    private readonly input: KeyboardInput,
    private readonly sfx: SfxPlayer
  ) {
    this.last_buildings_sig = this.compute_buildings_sig();
    this.unsubs.push(
      this.livestock_system.subscribe(() => {
        if (this.inspected_building_id) this.notify_ui();
      }),
      event_bus.on("tile_updated", () => {
        this.zones_dirty = true;
        this.terrain_surface_dirty = true;
        const sig = this.compute_buildings_sig();
        if (sig !== this.last_buildings_sig) {
          this.last_buildings_sig = sig;
          this.terrain_full_dirty = true;
        }
      }),
      event_bus.on("building_placed", () => {
        this.terrain_full_dirty = true;
      }),
      event_bus.on("worker_action", ({ action, gx, gz, crop_id }) => {
        if (
          action === "prepare" ||
          action === "plant" ||
          action === "fertilize" ||
          action === "harvest"
        ) {
          this.renderer.spawn_farming_vfx(
            action,
            [{ gx, gz }],
            crop_id as CropId | undefined
          );
        }
      }),
      event_bus.on("task_completed", ({ reward_money, reward_xp }) => {
        this.sfx.play_plot_unlocked();
        this.renderer.spawn_reward_burst(
          this.last_player_x,
          this.last_player_z,
          "money"
        );
        this.show_toast(
          `+$ ${reward_money.toLocaleString("pt-BR")} · +${reward_xp} XP`
        );
      }),
      event_bus.on("sale_completed", ({ item_id, quantity }) => {
        this.renderer.spawn_reward_burst(
          this.last_player_x,
          this.last_player_z,
          "money"
        );
        if (quantity > 0) {
          this.renderer.spawn_sale_truck(item_id as MarketItemId, quantity);
        }
      }),
      event_bus.on("level_up", ({ level }) => {
        this.sfx.play_plot_unlocked();
        this.renderer.spawn_reward_burst(
          this.last_player_x,
          this.last_player_z,
          "level"
        );
        this.show_toast(`Nível Global ${level}!`);
      }),
      event_bus.on("stage_unlocked", ({ unlocks_summary }) => {
        this.sfx.play_plot_unlocked();
        this.renderer.spawn_reward_burst(
          this.last_player_x,
          this.last_player_z,
          "level"
        );
        this.show_toast(`Desbloqueado: ${unlocks_summary}`);
        this.notify_ui();
      }),
      event_bus.on("weekly_rank_up", ({ title, reward_money }) => {
        this.sfx.play_plot_unlocked();
        this.show_toast(
          reward_money > 0
            ? `Título Semanal: ${title} (+$ ${reward_money.toLocaleString("pt-BR")})!`
            : `Título Semanal: ${title}!`
        );
      }),
      event_bus.on("obstacle_hit", ({ gx, gz, obstacle_id }) => {
        this.renderer.on_obstacle_hit(gx, gz, obstacle_id);
        this.sfx.play_obstacle_hit(obstacle_id);
      }),
      event_bus.on("obstacle_cleared", ({ gx, gz, obstacle_id }) => {
        this.renderer.on_obstacle_cleared(gx, gz, obstacle_id);
        this.sfx.play_obstacle_cleared();
      }),
      event_bus.on("land_plot_unlocked", ({ plot_id }) => {
        this.terrain_full_dirty = true;
        const plot = this.world_grid.get_plot(plot_id);
        if (plot) {
          this.renderer.celebrate_plot_unlock(
            plot.origin_x + plot.width * 0.5,
            plot.origin_z + plot.height * 0.5
          );
          this.sfx.play_plot_unlocked();
          this.show_toast(`${plot.name} desbloqueado!`);
        }
        if (this.selected_plot?.id === plot_id) {
          this.selected_plot = null;
          this.notify_ui();
        }
      })
    );
  }

  is_build_mode(): boolean {
    return this.mode === "build";
  }

  get_active_farm_tool(): FarmActionKind | null {
    return this.mode === "play" ? this.farm_tool : null;
  }

  get_selected_crop(): CropId {
    return this.selected_crop;
  }

  notify_vehicle_feedback(message: string, is_error = false): void {
    if (is_error) this.sfx.play_error();
    else this.sfx.play_harvest();
    this.show_toast(message);
  }

  get_ui_snapshot(): InteractionUiSnapshot {
    const inspected_zone = this.inspected_zone_id
      ? this.farming.get_zone_summary(this.inspected_zone_id)
      : null;
    const inspected_building = this.resolve_inspected_building();
    const active_vehicle = this.vehicle_system.get_player_vehicle();
    const nearby_vehicle =
      !active_vehicle && this.nearby_vehicle_id
        ? (this.vehicle_system.get_vehicle(this.nearby_vehicle_id) ?? null)
        : null;
    const moving_inst = this.moving_building_id
      ? this.world_grid
          .get_placed_buildings()
          .find((b) => b.instance_id === this.moving_building_id)
      : undefined;
    return {
      mode: this.mode,
      farm_tool: this.farm_tool,
      selected_crop: this.selected_crop,
      seed_menu_open: this.seed_menu_open,
      inspected_zone,
      inspected_building,
      build_tool: this.build_tool,
      build_rotation: this.build_rotation,
      moving_building_name: moving_inst
        ? BUILDING_CATALOG[moving_inst.building_id].name
        : null,
      shop_drawer_open: this.shop_drawer_open,
      pending_build: this.resolve_pending_build(),
      pending_demolish: this.pending_demolish,
      stall_modal_open: this.stall_modal_open,
      status_modal_open: this.status_modal_open,
      workers_modal_open: this.workers_modal_open,
      storage_modal_open: this.storage_modal_open,
      selected_plot: this.selected_plot,
      active_vehicle,
      nearby_vehicle,
      near_trade_silo: this.near_trade_silo,
      next_land_deed_cost: this.world_grid.get_next_land_deed_cost(),
      toast: this.drag_summary ?? this.toast,
    };
  }

  private resolve_inspected_building(): InspectedBuildingSummary | null {
    if (!this.inspected_building_id) return null;
    const inst = this.world_grid
      .get_placed_buildings()
      .find((b) => b.instance_id === this.inspected_building_id);
    if (!inst) {
      this.inspected_building_id = null;
      return null;
    }
    const def = BUILDING_CATALOG[inst.building_id];
    const silo_def =
      inst.building_id === "silo" ? get_silo_level_def(inst.level) : null;
    const livestock = is_livestock_building_id(inst.building_id)
      ? this.livestock_system.get_snapshot(inst.instance_id)
      : null;
    const livestock_lv = is_livestock_building_id(inst.building_id)
      ? get_livestock_level_def(inst.building_id, inst.level)
      : null;
    return {
      instance_id: inst.instance_id,
      building_id: inst.building_id,
      level: inst.level,
      name: silo_def
        ? `${silo_def.name} (Nv. ${inst.level})`
        : livestock_lv
          ? `${livestock_lv.name} (Nv. ${inst.level})`
          : def.name,
      width: inst.width,
      height: inst.height,
      storage_bonus: silo_def ? silo_def.storage_bonus : def.storage_bonus,
      storage_kind: def.storage_kind,
      storage_capacity: inst.storage_capacity,
      worker_slots: def.worker_slots,
      vehicle_slots: def.vehicle_slots,
      beauty_score: silo_def
        ? silo_def.beauty_score
        : livestock_lv
          ? livestock_lv.beauty_score
          : def.beauty_score,
      center_x: inst.origin_x + inst.width * 0.5,
      center_z: inst.origin_z + inst.height * 0.5,
      pin_height: silo_def
        ? silo_def.pin_height
        : livestock_lv
          ? livestock_lv.pin_height
          : def.pin_height,
      livestock,
    };
  }

  subscribe_ui(listener: (s: InteractionUiSnapshot) => void): () => void {
    this.ui_listeners.add(listener);
    return () => this.ui_listeners.delete(listener);
  }

  toggle_build_mode(): void {
    this.set_mode(this.mode === "build" ? "play" : "build");
  }

  set_mode(next_mode: InteractionMode): void {
    if (this.mode === next_mode) return;
    this.mode = next_mode;
    this.shop_drawer_open = next_mode === "build";
    this.pending_demolish = null;
    this.pending_build_state = null;
    this.moving_building_id = null;
    this.stall_modal_open = false;
    this.status_modal_open = false;
    this.workers_modal_open = false;
    this.storage_modal_open = false;
    this.selected_plot = null;
    this.seed_menu_open = false;
    this.inspected_zone_id = null;
    this.inspected_building_id = null;
    this.drag_origin = null;
    this.drag_summary = null;
    this.last_walk_tile_key = null;
    this.renderer.set_build_mode(next_mode === "build");
    this.renderer.set_highlighted_target(null, null);
    this.renderer.set_equipped_player_tool(
      next_mode === "play" ? tool_to_mesh_kind(this.farm_tool) : null
    );
    this.notify_ui();
  }

  toggle_farm_tool(tool: FarmActionKind): void {
    const next = this.farm_tool === tool ? null : tool;
    this.set_farm_tool(next);
  }

  set_farm_tool(tool: FarmActionKind | null): void {
    if (this.farm_tool === tool && !this.selected_plot && !this.seed_menu_open) {
      return;
    }
    this.farm_tool = tool;
    this.selected_plot = null;
    this.seed_menu_open = false;
    this.last_walk_tile_key = null;
    this.renderer.set_equipped_player_tool(
      this.mode === "play" ? tool_to_mesh_kind(tool) : null
    );
    this.notify_ui();
  }

  toggle_seed_menu(): void {
    this.selected_plot = null;
    this.seed_menu_open = !this.seed_menu_open;
    this.notify_ui();
  }

  select_crop(crop_id: CropId): void {
    const req = CROP_CATALOG[crop_id].unlock_stage;
    if (this.world_grid.get_unlock_stage() < req) {
      this.sfx.play_error();
      this.show_toast(
        `${CROP_CATALOG[crop_id].name}: ${get_unlock_requirement_label(req)}`
      );
      return;
    }
    this.selected_crop = crop_id;
    this.seed_menu_open = false;
    this.notify_ui();
  }

  activate_demolish_mode(): void {
    if (this.mode !== "build") {
      this.set_mode("build");
    }
    this.pending_demolish = null;
    this.moving_building_id = null;
    this.set_build_tool({ kind: "clear" }, true);
  }

  activate_move_mode(): void {
    if (this.mode !== "build") {
      this.set_mode("build");
    }
    this.pending_demolish = null;
    this.moving_building_id = null;
    this.set_build_tool({ kind: "move" }, true);
  }

  rotate_build_tool(): void {
    this.build_rotation = ((this.build_rotation + 1) % 4) as BuildingRotation;
    this.sfx.play_road_placed();
    this.notify_ui();
  }

  cancel_pending_build(): void {
    if (!this.pending_build_state) return;
    this.pending_build_state = null;
    this.drag_origin = null;
    this.set_drag_summary(null);
    this.renderer.set_build_preview(0, 0, 1, 1, false, false);
    this.notify_ui();
  }

  confirm_pending_build(): void {
    const pb = this.pending_build_state;
    if (!pb) return;

    if (pb.kind === "area") {
      if (pb.tool_kind === "farmland") {
        const res = this.world_grid.plow_rect(pb.x1, pb.z1, pb.x2, pb.z2);
        if (res.ok) {
          this.pending_build_state = null;
          this.drag_origin = null;
          this.set_drag_summary(null);
          this.sfx.play_road_placed();
          this.notify_ui();
        } else {
          this.sfx.play_error();
          this.show_toast(res.reason ?? "Não é possível criar lavoura aqui");
        }
        return;
      }
      if (pb.upgrade_id) {
        const def = FIELD_UPGRADE_CATALOG[pb.upgrade_id];
        const res = this.farming.apply_field_upgrade_rect(
          pb.x1,
          pb.z1,
          pb.x2,
          pb.z2,
          pb.upgrade_id
        );
        if (res.ok) {
          this.pending_build_state = null;
          this.drag_origin = null;
          this.set_drag_summary(null);
          this.sfx.play_water();
          this.renderer.spawn_farming_vfx("water", [{ gx: pb.x1, gz: pb.z1 }]);
          this.show_toast(
            `${def.name} aplicado em ${res.applied} m² (-$ ${res.total_cost})`
          );
          this.notify_ui();
        } else {
          this.sfx.play_error();
          this.show_toast(res.reason ?? "Não é possível instalar aqui");
        }
      }
      return;
    }

    if (pb.kind === "building") {
      const def = BUILDING_CATALOG[pb.building_id];
      const { width, height } = this.world_grid.get_rotated_footprint(
        pb.building_id,
        this.build_rotation
      );
      const ox = pb.cx - Math.floor(width / 2);
      const oz = pb.cz - Math.floor(height / 2);
      const res = this.world_grid.place_building(
        ox,
        oz,
        pb.building_id,
        this.build_rotation
      );
      if (res.ok) {
        this.pending_build_state = null;
        this.renderer.celebrate_plot_unlock(ox + width * 0.5, oz + height * 0.5);
        this.sfx.play_plot_unlocked();
        this.show_toast(
          def.storage_bonus > 0
            ? `${def.name} construído! +${def.storage_bonus} estoque`
            : `${def.name} colocado na fazenda!`
        );
        this.notify_ui();
      } else {
        this.sfx.play_error();
        this.show_toast(res.reason ?? "Não é possível construir aqui");
      }
      return;
    }

    const { width, height } = this.world_grid.get_rotated_footprint(
      pb.building_id,
      this.build_rotation
    );
    const ox = pb.cx - Math.floor(width / 2);
    const oz = pb.cz - Math.floor(height / 2);
    const res = this.world_grid.move_building(
      pb.instance_id,
      ox,
      oz,
      this.build_rotation
    );
    if (res.ok) {
      this.pending_build_state = null;
      this.moving_building_id = null;
      this.sfx.play_plot_unlocked();
      this.show_toast(
        `${BUILDING_CATALOG[pb.building_id].name} reposicionado!`
      );
      this.notify_ui();
    } else {
      this.sfx.play_error();
      this.show_toast(res.reason ?? "Não é possível mover para cá");
    }
  }

  private resolve_pending_build(): PendingBuildConfirm | null {
    const pb = this.pending_build_state;
    if (!pb) return null;
    if (pb.kind === "area") {
      if (pb.tool_kind === "farmland") {
        const prev = this.world_grid.preview_plow_rect(pb.x1, pb.z1, pb.x2, pb.z2);
        const w = prev.max_x - prev.min_x + 1;
        const h = prev.max_z - prev.min_z + 1;
        return {
          kind: "area",
          label: `Novo Campo (${w}×${h})`,
          detail: pb.has_second_point
            ? `${prev.valid_tiles} m² válidos · $ ${prev.total_cost.toLocaleString("pt-BR")}`
            : `Toque no canto oposto ou confirme ${prev.valid_tiles} m²`,
          cost: prev.total_cost,
          valid: prev.ok,
          reason: prev.reason,
          can_rotate: false,
          has_second_point: pb.has_second_point,
        };
      }
      const uid = pb.upgrade_id ?? "sprinkler_1";
      const def = FIELD_UPGRADE_CATALOG[uid];
      const prev = this.farming.preview_field_upgrade_rect(
        pb.x1,
        pb.z1,
        pb.x2,
        pb.z2,
        uid
      );
      const w = prev.max_x - prev.min_x + 1;
      const h = prev.max_z - prev.min_z + 1;
      return {
        kind: "area",
        label: `${def.name} (${w}×${h})`,
        detail: pb.has_second_point
          ? `${prev.valid_tiles} m² · $ ${prev.total_cost.toLocaleString("pt-BR")}`
          : `Toque no canto oposto ou confirme ${prev.valid_tiles} m²`,
        cost: prev.total_cost,
        valid: prev.ok,
        reason: prev.reason,
        can_rotate: false,
        has_second_point: pb.has_second_point,
      };
    }

    if (pb.kind === "building") {
      const def = BUILDING_CATALOG[pb.building_id];
      const { width, height } = this.world_grid.get_rotated_footprint(
        pb.building_id,
        this.build_rotation
      );
      const ox = pb.cx - Math.floor(width / 2);
      const oz = pb.cz - Math.floor(height / 2);
      const check = this.world_grid.can_place_building(
        ox,
        oz,
        pb.building_id,
        this.build_rotation
      );
      return {
        kind: "building",
        label: def.name,
        detail: `${width}×${height} m · $ ${def.cost.toLocaleString("pt-BR")} · ${this.build_rotation * 90}°`,
        cost: def.cost,
        valid: check.ok,
        reason: check.reason,
        can_rotate: true,
      };
    }

    const def = BUILDING_CATALOG[pb.building_id];
    const { width, height } = this.world_grid.get_rotated_footprint(
      pb.building_id,
      this.build_rotation
    );
    const ox = pb.cx - Math.floor(width / 2);
    const oz = pb.cz - Math.floor(height / 2);
    const check = this.world_grid.can_move_building(
      pb.instance_id,
      ox,
      oz,
      this.build_rotation
    );
    return {
      kind: "move",
      label: `Mover ${def.name}`,
      detail: `${width}×${height} m · ${this.build_rotation * 90}°`,
      cost: 0,
      valid: check.ok,
      reason: check.reason,
      can_rotate: true,
    };
  }

  confirm_pending_demolish(): void {
    const pending = this.pending_demolish;
    if (!pending) return;
    this.pending_demolish = null;
    const res = this.world_grid.clear_or_remove_in_build_mode(
      pending.gx,
      pending.gz
    );
    if (res.ok) {
      this.sfx.play_obstacle_cleared();
      this.show_toast(`${pending.name} demolido (+$ ${pending.refund})`);
    } else {
      this.sfx.play_error();
      this.show_toast(res.reason ?? "Não foi possível demolir");
    }
    this.notify_ui();
  }

  cancel_pending_demolish(): void {
    if (!this.pending_demolish) return;
    this.pending_demolish = null;
    this.notify_ui();
  }

  toggle_sell_modal(): void {
    const will_open = !this.stall_modal_open;
    if (this.mode === "build") {
      this.set_mode("play");
    }
    this.selected_plot = null;
    this.seed_menu_open = false;
    this.inspected_zone_id = null;
    this.inspected_building_id = null;
    this.pending_demolish = null;
    this.status_modal_open = false;
    this.workers_modal_open = false;
    this.storage_modal_open = false;
    this.stall_modal_open = will_open;
    this.notify_ui();
  }

  toggle_status_modal(): void {
    const will_open = !this.status_modal_open;
    if (this.mode === "build") {
      this.set_mode("play");
    }
    this.selected_plot = null;
    this.seed_menu_open = false;
    this.inspected_zone_id = null;
    this.inspected_building_id = null;
    this.pending_demolish = null;
    this.stall_modal_open = false;
    this.workers_modal_open = false;
    this.storage_modal_open = false;
    this.status_modal_open = will_open;
    this.notify_ui();
  }

  toggle_workers_modal(): void {
    const will_open = !this.workers_modal_open;
    if (this.mode === "build") {
      this.set_mode("play");
    }
    this.selected_plot = null;
    this.seed_menu_open = false;
    this.inspected_zone_id = null;
    this.inspected_building_id = null;
    this.pending_demolish = null;
    this.stall_modal_open = false;
    this.status_modal_open = false;
    this.storage_modal_open = false;
    this.workers_modal_open = will_open;
    this.notify_ui();
  }

  toggle_storage_modal(): void {
    const will_open = !this.storage_modal_open;
    if (this.mode === "build") {
      this.set_mode("play");
    }
    this.selected_plot = null;
    this.seed_menu_open = false;
    this.inspected_zone_id = null;
    this.inspected_building_id = null;
    this.pending_demolish = null;
    this.stall_modal_open = false;
    this.status_modal_open = false;
    this.workers_modal_open = false;
    this.storage_modal_open = will_open;
    this.notify_ui();
  }

  hire_worker(role: WorkerRoleId, house_id?: string): void {
    const res = this.worker_system.hire_worker(role, house_id);
    if (res.ok) {
      this.sfx.play_plot_unlocked();
      this.show_toast(`${WORKER_ROLE_CATALOG[role].name} contratado!`);
    } else {
      this.sfx.play_error();
      this.show_toast(res.reason ?? "Não foi possível contratar");
    }
  }

  fire_worker(worker_id: string): void {
    if (this.worker_system.fire_worker(worker_id)) {
      this.sfx.play_obstacle_cleared();
      this.show_toast("Trabalhador dispensado");
    }
  }

  set_worker_assigned_zone(worker_id: string, zone_id: string | null): void {
    this.worker_system.set_worker_assigned_zone(worker_id, zone_id);
  }

  toggle_worker_auto_plant(worker_id: string): void {
    this.worker_system.toggle_worker_auto_plant(worker_id);
  }

  get_all_zone_summaries(): readonly FieldZoneSummary[] {
    return this.farming.get_all_zone_summaries();
  }

  set_zone_crop(zone_id: string, crop_id: CropId): void {
    if (this.farming.set_zone_crop(zone_id, crop_id)) {
      this.sfx.play_road_placed();
      this.show_toast(
        `Cultura do campo definida: ${CROP_CATALOG[crop_id].name}`
      );
      this.notify_ui();
    } else {
      this.sfx.play_error();
      this.show_toast(
        `${CROP_CATALOG[crop_id].name}: ${get_unlock_requirement_label(CROP_CATALOG[crop_id].unlock_stage)}`
      );
    }
  }

  toggle_zone_auto_replant(zone_id: string): void {
    const sum = this.farming.get_zone_summary(zone_id);
    if (!sum) return;
    this.farming.set_zone_auto_replant(zone_id, !sum.auto_replant);
    this.notify_ui();
  }

  toggle_zone_auto_fertilize(zone_id: string): void {
    const sum = this.farming.get_zone_summary(zone_id);
    if (!sum) return;
    this.farming.set_zone_auto_fertilize(zone_id, !sum.auto_fertilize);
    this.notify_ui();
  }

  upgrade_silo_from_ui(): void {
    const res = this.world_grid.upgrade_silo();
    if (res.ok) {
      const silo = this.world_grid.get_silo_instance();
      const lvl_def = get_silo_level_def(silo?.level ?? 1);
      if (silo) {
        this.renderer.celebrate_plot_unlock(
          silo.origin_x + silo.width * 0.5,
          silo.origin_z + silo.height * 0.5
        );
      }
      this.sfx.play_plot_unlocked();
      this.show_toast(
        `${lvl_def.name} (Nv. ${lvl_def.level}) · Capacidade ${this.world_grid.get_storage_status().capacity} un!`
      );
      this.notify_ui();
    } else {
      this.sfx.play_error();
      this.show_toast(res.reason ?? "Não foi possível melhorar o Silo");
    }
  }

  feed_livestock_from_ui(instance_id: string): void {
    const snap = this.livestock_system.get_snapshot(instance_id);
    const res = this.livestock_system.feed_building(instance_id);
    if (res.ok && snap) {
      this.sfx.play_plant();
      this.renderer.spawn_reward_burst(snap.center_x, snap.center_z, "xp");
      this.show_toast(
        `Abastecido com ${res.amount ?? 0} ${snap.feed_crop_name}!`
      );
      this.notify_ui();
    } else {
      this.sfx.play_error();
      this.show_toast(res.reason ?? "Não foi possível alimentar");
    }
  }

  collect_livestock_from_ui(instance_id: string): void {
    const snap = this.livestock_system.get_snapshot(instance_id);
    const res = this.livestock_system.collect_output(instance_id);
    if (res.ok && snap) {
      this.sfx.play_harvest();
      this.renderer.spawn_reward_burst(snap.center_x, snap.center_z, "money");
      this.show_toast(
        `+${res.amount ?? 0} ${snap.output_product_name} recolhidos!${
          res.xp_gained ? ` (+${res.xp_gained} XP)` : ""
        }`
      );
      this.notify_ui();
    } else {
      this.sfx.play_error();
      this.show_toast(res.reason ?? "Nada pronto para recolher");
    }
  }

  upgrade_livestock_from_ui(instance_id?: string): void {
    const target_id =
      instance_id ??
      this.livestock_system.get_all_snapshots()[0]?.instance_id;
    if (!target_id) {
      this.sfx.play_error();
      this.show_toast("Construa o Galinheiro primeiro na Loja");
      return;
    }
    const res = this.livestock_system.upgrade_building(target_id);
    if (res.ok) {
      const snap = this.livestock_system.get_snapshot(target_id);
      if (snap) {
        this.renderer.celebrate_plot_unlock(snap.center_x, snap.center_z);
        this.show_toast(
          `${snap.level_name} (Nv. ${snap.level}) · ${snap.output_per_cycle} ${snap.output_product_name}/ciclo!`
        );
      }
      this.sfx.play_plot_unlocked();
      this.notify_ui();
    } else {
      this.sfx.play_error();
      this.show_toast(res.reason ?? "Não foi possível melhorar o Galinheiro");
    }
  }

  purchase_vehicle_from_shop(kind: VehicleKindId): void {
    const res = this.vehicle_system.purchase_vehicle(kind);
    if (res.ok) {
      this.sfx.play_plot_unlocked();
      const def = VEHICLE_CATALOG[kind];
      if (res.upgraded) {
        this.show_toast(
          `${def.name} atualizada para Nv. 2 (${def.work_width_lv2 ?? def.work_width} linhas)!`
        );
      } else {
        this.show_toast(`${def.name} entregue! Chegue perto e aperte E`);
        this.set_mode("play");
      }
    } else {
      this.sfx.play_error();
      this.show_toast(res.reason ?? "Não foi possível comprar o veículo");
    }
  }

  purchase_implement_from_shop(implement_id: ImplementKindId): void {
    const res = this.vehicle_system.purchase_implement(implement_id);
    if (res.ok) {
      this.sfx.play_plot_unlocked();
      const def = IMPLEMENT_CATALOG[implement_id];
      if (res.upgraded) {
        this.show_toast(
          `${def.name} atualizado para Nv. 2 (${def.work_width_lv2} linhas)!`
        );
      } else {
        this.show_toast(
          `${def.name} Nv. 1 adquirido (${def.work_width} linhas)!`
        );
      }
    } else {
      this.sfx.play_error();
      this.show_toast(res.reason ?? "Não foi possível adquirir implemento");
    }
  }

  request_toggle_vehicle(): void {
    this.pending_vehicle_toggle = true;
  }

  cycle_tractor_implement(): void {
    const next = this.vehicle_system.cycle_player_tractor_implement();
    if (next) {
      this.sfx.play_road_placed();
      this.show_toast(`Implemento: ${IMPLEMENT_CATALOG[next].name}`);
    } else {
      this.sfx.play_error();
      this.show_toast("Compre implementos na Loja → Implementos");
    }
  }

  toggle_tractor_implement(implement_id: ImplementKindId): void {
    const res = this.vehicle_system.toggle_player_tractor_implement(implement_id);
    if (res.missing) {
      this.sfx.play_error();
      this.show_toast(
        `Compre ${IMPLEMENT_CATALOG[implement_id].name} na Loja → Implementos`
      );
      return;
    }
    this.seed_menu_open = false;
    this.sfx.play_road_placed();
    this.show_toast(
      res.engaged && res.implement_id
        ? `${IMPLEMENT_CATALOG[res.implement_id].name} ligado`
        : "Implemento desligado"
    );
    this.notify_ui();
  }

  toggle_harvester_work(): void {
    const engaged = this.vehicle_system.toggle_player_vehicle_work();
    this.sfx.play_road_placed();
    this.show_toast(engaged ? "Corte ligado" : "Corte desligado");
    this.notify_ui();
  }

  disengage_vehicle_work(): void {
    this.vehicle_system.disengage_player_vehicle_work();
    this.seed_menu_open = false;
    this.notify_ui();
  }

  sell_item_at_stall(item_id: MarketItemId): void {
    const res = this.market_sale.sell_item(item_id);
    if (res.sold_units > 0) {
      this.sfx.play_harvest();
      this.stall_modal_open = false;
      this.show_toast(
        `Vendido! +$ ${res.revenue.toLocaleString("pt-BR")} · +${res.xp_gained} XP`
      );
    } else {
      this.sfx.play_error();
      this.show_toast("Sem estoque deste produto para vender");
    }
  }

  sell_crop_at_stall(crop_id: CropId): void {
    this.sell_item_at_stall(crop_id);
  }

  sell_all_at_stall(): void {
    const res = this.market_sale.sell_all_items();
    if (res.sold_units > 0) {
      this.sfx.play_plot_unlocked();
      this.stall_modal_open = false;
      this.show_toast(
        `Venda concluída! +$ ${res.revenue.toLocaleString("pt-BR")} · +${res.xp_gained} XP`
      );
    } else {
      this.sfx.play_error();
      this.show_toast("Nenhuma produção em estoque");
    }
  }

  cycle_farm_tool(): void {
    if (this.farm_tool === null) {
      this.set_farm_tool(WHEEL_ORDER[0] ?? "prepare");
      return;
    }
    const idx = WHEEL_ORDER.indexOf(this.farm_tool);
    const next = idx === WHEEL_ORDER.length - 1 ? null : (WHEEL_ORDER[idx + 1] ?? null);
    this.set_farm_tool(next);
  }

  set_build_tool(tool: BuildTool, close_drawer = false): void {
    this.build_tool = tool;
    this.build_rotation = 0;
    this.moving_building_id = null;
    this.pending_build_state = null;
    if (close_drawer) {
      this.shop_drawer_open = false;
    }
    this.selected_plot = null;
    this.drag_origin = null;
    this.drag_summary = null;
    this.notify_ui();
  }

  set_shop_drawer_open(open: boolean): void {
    if (this.shop_drawer_open === open) return;
    this.shop_drawer_open = open;
    if (open) {
      this.pending_build_state = null;
      this.drag_origin = null;
      this.drag_summary = null;
    }
    this.notify_ui();
  }

  toggle_shop_drawer(): void {
    if (this.mode !== "build") {
      this.set_mode("build");
      return;
    }
    this.set_shop_drawer_open(!this.shop_drawer_open);
  }

  close_panels(): void {
    if (
      !this.selected_plot &&
      !this.seed_menu_open &&
      !this.inspected_zone_id &&
      !this.inspected_building_id &&
      !this.pending_demolish &&
      !this.stall_modal_open &&
      !this.status_modal_open &&
      !this.workers_modal_open &&
      !this.storage_modal_open
    ) {
      return;
    }
    this.selected_plot = null;
    this.seed_menu_open = false;
    this.inspected_zone_id = null;
    this.inspected_building_id = null;
    this.pending_demolish = null;
    this.stall_modal_open = false;
    this.status_modal_open = false;
    this.workers_modal_open = false;
    this.storage_modal_open = false;
    this.notify_ui();
  }

  purchase_selected_plot(): void {
    if (!this.selected_plot) return;
    const res = this.world_grid.unlock_plot_by_purchase(this.selected_plot.id);
    if (!res.ok) {
      this.sfx.play_error();
      this.show_toast(res.reason ?? "Saldo insuficiente");
    }
  }

  private compute_buildings_sig(): string {
    let sig = "";
    for (const b of this.world_grid.get_placed_buildings()) {
      sig += `${b.instance_id}:${b.origin_x},${b.origin_z}:${b.rotation}:${b.level};`;
    }
    return sig;
  }

  update(dt: number, player: PlayerKinematicsState): void {
    this.last_player_x = player.x;
    this.last_player_z = player.z;
    // Coalesce: aplica atualizações de terreno/zonas no máximo 1x por frame (evita queda de FPS em tratores 3x1!).
    if (this.zones_dirty) {
      this.zones_dirty = false;
      this.farming.rebuild_zones();
    }
    if (this.terrain_full_dirty) {
      this.terrain_full_dirty = false;
      this.terrain_surface_dirty = false;
      this.renderer.rebuild_terrain(true);
      if (this.inspected_zone_id || this.inspected_building_id) this.notify_ui();
    } else if (this.terrain_surface_dirty) {
      this.terrain_surface_dirty = false;
      this.renderer.rebuild_terrain(false);
      if (this.inspected_zone_id || this.inspected_building_id) this.notify_ui();
    }

    if (this.toast_timer > 0) {
      this.toast_timer -= dt;
      if (this.toast_timer <= 0) {
        this.toast = null;
        this.notify_ui();
      }
    }

    if (this.inspected_zone_id) {
      const ver = this.farming.get_visual_version();
      if (ver !== this.last_zone_version) {
        this.last_zone_version = ver;
        this.notify_ui();
      }
    }

    if (this.input.consume_toggle_build()) {
      this.toggle_build_mode();
    }

    if (this.input.consume_toggle_workers()) {
      this.toggle_workers_modal();
    }

    if (this.input.consume_cycle_wheel() && this.mode === "play") {
      this.cycle_farm_tool();
    }

    if (this.input.consume_escape()) {
      if (this.drag_origin) {
        this.drag_origin = null;
        this.set_drag_summary(null);
      } else if (this.moving_building_id) {
        this.moving_building_id = null;
        this.notify_ui();
      } else if (
        this.pending_demolish ||
        this.stall_modal_open ||
        this.status_modal_open ||
        this.workers_modal_open ||
        this.storage_modal_open ||
        this.selected_plot ||
        this.seed_menu_open ||
        this.inspected_zone_id ||
        this.inspected_building_id
      ) {
        this.close_panels();
      } else if (this.mode === "build") {
        this.set_mode("play");
      } else if (this.farm_tool !== null) {
        this.set_farm_tool(null);
      }
    }

    const digit = this.input.consume_digit_shortcut();
    if (digit !== null) {
      if (this.mode === "play") {
        const driving = this.vehicle_system.get_player_vehicle();
        if (driving?.kind === "tractor") {
          const map: readonly ImplementKindId[] = [
            "plow_impl",
            "seeder_impl",
            "sprayer_impl",
          ];
          const chosen = map[digit - 1];
          if (chosen) this.toggle_tractor_implement(chosen);
        } else if (driving?.kind === "harvester" && digit === 1) {
          this.toggle_harvester_work();
        } else if (!driving) {
          const mapped = WHEEL_ORDER[digit - 1];
          if (mapped) this.toggle_farm_tool(mapped);
        }
      } else if (digit === 1) {
        this.set_build_tool({ kind: "farmland" }, true);
      } else if (digit === 2) {
        if (this.world_grid.get_silo_level() === 0) {
          this.set_build_tool({ kind: "building", building_id: "silo" }, true);
        } else {
          this.upgrade_silo_from_ui();
        }
      }
    }

    const stall_center = this.world_grid.get_roadside_stall_center();
    const dist_to_trade_silo = stall_center
      ? Math.hypot(player.x - stall_center.x, player.z - (stall_center.z - 2.35))
      : Infinity;
    const is_near_silo = this.mode === "play" && dist_to_trade_silo <= 4.8;
    if (is_near_silo !== this.near_trade_silo) {
      this.near_trade_silo = is_near_silo;
      this.notify_ui();
    }
    if (this.stall_modal_open && dist_to_trade_silo > 6.8) {
      this.stall_modal_open = false;
      this.notify_ui();
    }

    const action_pressed =
      this.input.consume_action_pressed() || this.pending_vehicle_toggle;
    this.pending_vehicle_toggle = false;

    if (this.mode === "play" && action_pressed) {
      const current_v = this.vehicle_system.get_player_vehicle();
      if (current_v) {
        const exit_pos = this.vehicle_system.exit_vehicle_as_player();
        if (exit_pos) {
          player.x = exit_pos.x;
          player.z = exit_pos.z;
          player.vx = 0;
          player.vz = 0;
          this.sfx.play_road_placed();
          this.show_toast(`Saiu de ${VEHICLE_CATALOG[current_v.kind].name}`);
        }
      } else {
        const near = this.vehicle_system.find_nearest_vehicle(player.x, player.z);
        if (near && Math.hypot(near.x - player.x, near.z - player.z) <= 2.7) {
          if (this.vehicle_system.enter_vehicle_as_player(near.id)) {
            this.farm_tool = null;
            this.renderer.set_equipped_player_tool(null);
            this.close_panels();
            this.sfx.play_plot_unlocked();
            this.show_toast(`Dirigindo ${VEHICLE_CATALOG[near.kind].name} (E sair)`);
          }
        } else if (this.near_trade_silo) {
          this.toggle_sell_modal();
        } else if (near && this.vehicle_system.enter_vehicle_as_player(near.id)) {
          this.farm_tool = null;
          this.renderer.set_equipped_player_tool(null);
          this.close_panels();
          this.sfx.play_plot_unlocked();
          this.show_toast(`Dirigindo ${VEHICLE_CATALOG[near.kind].name} (E sair)`);
        }
      }
    }

    if (this.input.consume_cycle_implement()) {
      if (this.mode === "build" && !this.shop_drawer_open) {
        if (
          this.build_tool.kind === "building" ||
          (this.build_tool.kind === "move" && this.moving_building_id !== null)
        ) {
          this.rotate_build_tool();
        }
      } else if (this.mode === "play") {
        if (this.vehicle_system.get_player_vehicle()?.kind === "tractor") {
          this.cycle_tractor_implement();
        }
      }
    }

    const near_after =
      this.mode === "play" && !this.vehicle_system.get_player_vehicle()
        ? this.vehicle_system.find_nearest_vehicle(player.x, player.z)
        : null;
    const next_near_id = near_after?.id ?? null;
    if (next_near_id !== this.nearby_vehicle_id) {
      this.nearby_vehicle_id = next_near_id;
      this.notify_ui();
    }

    const hovered = this.pointer.sample(this.renderer.get_camera());
    const clicked = this.pointer.consume_click();
    const right_clicked = this.pointer.consume_right_click();
    const released = this.pointer.consume_release();

    if (this.mode === "play") {
      // No mobile, toque só dispara ação ao soltar sem arrastar (evita clique fantasma ao usar o joystick móvel!).
      const play_clicked = this.pointer.is_touch_input()
        ? released && !this.pointer.was_touch_drag()
        : clicked;
      this.update_play_mode(player, hovered, play_clicked, right_clicked);
    } else {
      this.update_build_mode(hovered, clicked, right_clicked, released);
    }
  }

  private update_play_mode(
    player: PlayerKinematicsState,
    hovered: { wx: number; wz: number; gx: number; gz: number } | null,
    clicked: boolean,
    right_clicked: boolean
  ): void {
    const hovered_cell = hovered
      ? this.world_grid.get_cell(hovered.gx, hovered.gz)
      : undefined;
    const hovered_is_field =
      hovered_cell?.surface === "farmland" ||
      hovered_cell?.surface === "farmland_raw";

    // Botão direito em Campo ou Silo alterna o Status Rápido ancorado em 3D.
    if (right_clicked) {
      if (hovered && hovered_is_field) {
        const zone = this.farming.get_zone_at(hovered.gx, hovered.gz);
        if (zone) {
          this.selected_plot = null;
          this.seed_menu_open = false;
          this.inspected_building_id = null;
          this.inspected_zone_id =
            this.inspected_zone_id === zone.id ? null : zone.id;
          this.last_zone_version = this.farming.get_visual_version();
          this.notify_ui();
          return;
        }
      }
      if (hovered) {
        const building = this.world_grid.get_placed_building_at(
          hovered.gx,
          hovered.gz
        );
        if (building) {
          this.selected_plot = null;
          this.seed_menu_open = false;
          this.inspected_zone_id = null;
          this.inspected_building_id =
            this.inspected_building_id === building.instance_id
              ? null
              : building.instance_id;
          this.notify_ui();
          return;
        }
      }
      if (
        this.selected_plot ||
        this.seed_menu_open ||
        this.inspected_zone_id ||
        this.inspected_building_id ||
        this.stall_modal_open ||
        this.status_modal_open ||
        this.workers_modal_open ||
        this.storage_modal_open
      ) {
        this.close_panels();
      }
      return;
    }

    let hl_obs: string | null = null;
    if (hovered && hovered_cell) {
      if (
        hovered_cell.occupant?.kind === "obstacle" &&
        this.world_grid.is_tile_unlocked(hovered.gx, hovered.gz)
      ) {
        const dist = Math.hypot(hovered.gx + 0.5 - player.x, hovered.gz + 0.5 - player.z);
        if (dist <= AXE_CLICK_REACH) {
          hl_obs = cell_key(hovered.gx, hovered.gz);
        }
      }
    }
    this.renderer.set_highlighted_target(hl_obs, null);

    // Clique direto no Silo da Cooperativa (do outro lado da rua) abre a venda (a pé ou de veículo!).
    if (clicked && hovered && this.world_grid.is_roadside_stall_at(hovered.gx, hovered.gz)) {
      if (this.near_trade_silo) {
        this.toggle_sell_modal();
      } else {
        this.show_toast("Atravesse a rua até o Silo da Cooperativa para vender");
      }
      return;
    }

    // Quando o jogador está dirigindo um veículo, a máquina assume as ações (sem ferramenta a pé).
    if (this.vehicle_system.get_player_vehicle()) {
      this.renderer.set_highlighted_target(null, null);
      this.last_walk_tile_key = null;
      return;
    }

    // 1. Execução automática 1x1 ao caminhar sobre o Campo com ferramenta engatada.
    if (this.farm_tool !== null && !this.selected_plot) {
      const underfoot = world_to_grid(player.x, player.z);
      const tile_id = cell_key(underfoot.gx, underfoot.gz);
      if (tile_id !== this.last_walk_tile_key) {
        this.last_walk_tile_key = tile_id;
        this.execute_single_tile(underfoot.gx, underfoot.gz, this.farm_tool, false);
      }
    } else {
      this.last_walk_tile_key = null;
    }

    // 2. Clique esquerdo: machado em obstáculo ou ação 1x1.
    if (clicked && hovered && hovered_cell) {
      if (
        hovered_cell.occupant?.kind === "obstacle" &&
        this.world_grid.is_tile_unlocked(hovered.gx, hovered.gz)
      ) {
        const dist = Math.hypot(hovered.gx + 0.5 - player.x, hovered.gz + 0.5 - player.z);
        if (dist <= AXE_CLICK_REACH) {
          player.facing_angle = Math.atan2(
            hovered.gx + 0.5 - player.x,
            hovered.gz + 0.5 - player.z
          );
          this.renderer.trigger_player_tool("axe");
          this.world_grid.hit_obstacle(hovered.gx, hovered.gz);
        } else {
          this.show_toast("Chegue mais perto para cortar");
        }
        return;
      }

      if (
        this.selected_plot ||
        this.seed_menu_open ||
        this.stall_modal_open ||
        this.status_modal_open ||
        this.workers_modal_open ||
        this.storage_modal_open
      ) {
        this.selected_plot = null;
        this.seed_menu_open = false;
        this.stall_modal_open = false;
        this.status_modal_open = false;
        this.workers_modal_open = false;
        this.storage_modal_open = false;
        this.notify_ui();
        return;
      }

      if (this.farm_tool !== null && hovered_is_field) {
        const dist = Math.hypot(hovered.gx + 0.5 - player.x, hovered.gz + 0.5 - player.z);
        if (dist <= FARM_CLICK_REACH) {
          player.facing_angle = Math.atan2(
            hovered.gx + 0.5 - player.x,
            hovered.gz + 0.5 - player.z
          );
          this.execute_single_tile(hovered.gx, hovered.gz, this.farm_tool, true);
        }
      } else if (this.farm_tool === null) {
        // Clique/toque simples em um Prédio (com mãos livres) abre o painel do prédio diretamente!
        const building = this.world_grid.get_placed_building_at(
          hovered.gx,
          hovered.gz
        );
        if (building) {
          this.inspected_zone_id = null;
          this.inspected_building_id =
            this.inspected_building_id === building.instance_id
              ? null
              : building.instance_id;
          this.notify_ui();
          return;
        }
        if (this.inspected_zone_id || this.inspected_building_id) {
          this.inspected_zone_id = null;
          this.inspected_building_id = null;
          this.notify_ui();
        }
      } else if (this.inspected_zone_id || this.inspected_building_id) {
        this.inspected_zone_id = null;
        this.inspected_building_id = null;
        this.notify_ui();
      }
    }
  }

  private execute_single_tile(
    gx: number,
    gz: number,
    tool: FarmActionKind,
    show_warnings: boolean
  ): void {
    const res = this.farming.perform_tile_action(
      gx,
      gz,
      tool,
      tool === "plant" ? this.selected_crop : undefined
    );
    if (res.action !== "none") {
      this.renderer.spawn_farming_vfx(res.action, [{ gx, gz }], res.crop_id);
      const swing = tool_to_mesh_kind(res.action);
      if (swing) this.renderer.trigger_player_tool(swing);

      if (res.action === "prepare") this.sfx.play_road_placed();
      else if (res.action === "plant") {
        this.sfx.play_plant();
        if (res.needs_sprinkler && (show_warnings || !this.toast)) {
          this.show_toast("Sem irrigação · Instale Irrigadores na Loja para crescer");
        }
      } else if (res.action === "fertilize") this.sfx.play_plant();
      else if (res.action === "harvest") this.sfx.play_harvest();
    } else if (res.locked_level && (show_warnings || !this.toast)) {
      this.sfx.play_error();
      this.show_toast(`Semente requer Nível ${res.locked_level}`);
    } else if (res.storage_full && (show_warnings || !this.toast)) {
      this.sfx.play_error();
      const { used, capacity } = this.world_grid.get_storage_status();
      this.show_toast(
        `Armazenamento cheio (${used}/${capacity}) · Venda na Cooperativa ou construa Silos`
      );
    } else if (res.needs_prepare && (show_warnings || !this.toast)) {
      if (show_warnings) this.sfx.play_error();
      this.show_toast("Prepare a terra primeiro (1)");
    } else if (res.out_of_money && (show_warnings || !this.toast)) {
      this.sfx.play_error();
      this.show_toast("Saldo insuficiente");
    }
  }

  private update_build_mode(
    hovered: { gx: number; gz: number } | null,
    clicked: boolean,
    right_clicked: boolean,
    released: boolean
  ): void {
    if (right_clicked) {
      if (this.pending_build_state) {
        this.cancel_pending_build();
      } else if (this.drag_origin) {
        this.drag_origin = null;
        this.set_drag_summary(null);
      } else if (this.moving_building_id) {
        this.moving_building_id = null;
        this.notify_ui();
      } else if (this.selected_plot) {
        this.close_panels();
      } else {
        this.set_mode("play");
      }
      return;
    }

    if (this.shop_drawer_open || this.pending_demolish || this.selected_plot) {
      this.renderer.set_build_preview(0, 0, 1, 1, false, false);
      this.renderer.set_land_deed_mode(false);
      this.renderer.set_highlighted_target(null, null);
      return;
    }

    const is_deed = this.build_tool.kind === "land_deed";
    this.renderer.set_land_deed_mode(is_deed);

    if (!hovered) {
      if (this.pending_build_state) {
        this.render_pending_build_preview();
      } else {
        this.renderer.set_build_preview(0, 0, 1, 1, false, false);
      }
      this.renderer.set_highlighted_target(null, null);
      if (released) {
        this.drag_origin = null;
        this.set_drag_summary(null);
      }
      return;
    }

    const is_touch = this.pointer.is_touch_input();
    const hovered_cell = this.world_grid.get_cell(hovered.gx, hovered.gz);
    if (is_deed) {
      this.set_drag_summary(null);
      this.renderer.set_build_preview(0, 0, 1, 1, false, false);
      const pid = hovered_cell?.plot_id ?? null;
      const is_adj = pid !== null && this.world_grid.is_plot_adjacent_to_unlocked(pid);
      this.renderer.set_highlighted_target(null, is_adj ? pid : null);
      if (clicked && pid) {
        if (is_adj) {
          const plot = this.world_grid.get_plot(pid);
          if (plot) {
            this.selected_plot = plot;
            this.notify_ui();
          }
        } else if (!this.world_grid.is_plot_unlocked(pid)) {
          this.sfx.play_error();
          this.show_toast("Escolha um lote vizinho destacado em verde");
        }
      }
      return;
    }

    this.renderer.set_highlighted_target(null, null);

    if (this.build_tool.kind === "farmland") {
      if (is_touch) {
        this.handle_touch_area_interaction("farmland", undefined, hovered, clicked, released);
      } else {
        this.handle_farmland_drag(hovered, clicked, released);
      }
    } else if (this.build_tool.kind === "field_upgrade") {
      if (is_touch) {
        this.handle_touch_area_interaction(
          "field_upgrade",
          this.build_tool.upgrade_id,
          hovered,
          clicked,
          released
        );
      } else {
        this.handle_field_upgrade_drag(
          hovered,
          clicked,
          released,
          this.build_tool.upgrade_id
        );
      }
    } else if (this.build_tool.kind === "building") {
      this.set_drag_summary(null);
      const building_id = this.build_tool.building_id;
      const def = BUILDING_CATALOG[building_id];
      if (is_touch) {
        if (clicked) {
          this.pending_build_state = {
            kind: "building",
            building_id,
            cx: hovered.gx,
            cz: hovered.gz,
          };
          this.sfx.play_road_placed();
          this.notify_ui();
        }
        if (this.pending_build_state?.kind === "building") {
          this.render_pending_build_preview();
        } else {
          this.renderer.set_build_preview(0, 0, 1, 1, false, false);
        }
        return;
      }

      const { width, height } = this.world_grid.get_rotated_footprint(
        building_id,
        this.build_rotation
      );
      const ox = hovered.gx - Math.floor(width / 2);
      const oz = hovered.gz - Math.floor(height / 2);
      const check = this.world_grid.can_place_building(
        ox,
        oz,
        building_id,
        this.build_rotation
      );
      this.renderer.set_build_preview(
        ox,
        oz,
        width,
        height,
        check.ok,
        true,
        building_id,
        this.build_rotation
      );
      if (clicked) {
        const res = this.world_grid.place_building(
          ox,
          oz,
          building_id,
          this.build_rotation
        );
        if (res.ok) {
          this.renderer.celebrate_plot_unlock(
            ox + width * 0.5,
            oz + height * 0.5
          );
          this.sfx.play_plot_unlocked();
          this.show_toast(
            def.storage_bonus > 0
              ? `${def.name} construído! +${def.storage_bonus} estoque`
              : `${def.name} colocado na fazenda!`
          );
        } else {
          this.sfx.play_error();
          this.show_toast(res.reason ?? "Não é possível construir aqui");
        }
      }
    } else if (this.build_tool.kind === "move") {
      this.set_drag_summary(null);
      if (!this.moving_building_id) {
        const hovered_building = this.world_grid.get_placed_building_at(
          hovered.gx,
          hovered.gz
        );
        if (hovered_building) {
          this.renderer.set_build_preview(
            hovered_building.origin_x,
            hovered_building.origin_z,
            hovered_building.width,
            hovered_building.height,
            true,
            true
          );
          if (clicked) {
            this.moving_building_id = hovered_building.instance_id;
            this.build_rotation = hovered_building.rotation;
            this.sfx.play_road_placed();
            this.notify_ui();
          }
        } else {
          this.renderer.set_build_preview(0, 0, 1, 1, false, false);
        }
        return;
      }

      const inst = this.world_grid
        .get_placed_buildings()
        .find((b) => b.instance_id === this.moving_building_id);
      if (!inst) {
        this.moving_building_id = null;
        this.pending_build_state = null;
        this.notify_ui();
        return;
      }
      if (is_touch) {
        if (clicked) {
          this.pending_build_state = {
            kind: "move",
            instance_id: inst.instance_id,
            building_id: inst.building_id,
            cx: hovered.gx,
            cz: hovered.gz,
          };
          this.sfx.play_road_placed();
          this.notify_ui();
        }
        if (this.pending_build_state?.kind === "move") {
          this.render_pending_build_preview();
        } else {
          this.renderer.set_build_preview(0, 0, 1, 1, false, false);
        }
        return;
      }

      const { width, height } = this.world_grid.get_rotated_footprint(
        inst.building_id,
        this.build_rotation
      );
      const ox = hovered.gx - Math.floor(width / 2);
      const oz = hovered.gz - Math.floor(height / 2);
      const check = this.world_grid.can_move_building(
        inst.instance_id,
        ox,
        oz,
        this.build_rotation
      );
      this.renderer.set_build_preview(
        ox,
        oz,
        width,
        height,
        check.ok,
        true,
        inst.building_id,
        this.build_rotation
      );
      if (clicked) {
        const res = this.world_grid.move_building(
          inst.instance_id,
          ox,
          oz,
          this.build_rotation
        );
        if (res.ok) {
          this.moving_building_id = null;
          this.sfx.play_plot_unlocked();
          this.show_toast(
            `${BUILDING_CATALOG[inst.building_id].name} reposicionado!`
          );
          this.notify_ui();
        } else {
          this.sfx.play_error();
          this.show_toast(res.reason ?? "Não é possível mover para cá");
        }
      }
    } else {
      this.set_drag_summary(null);
      const hovered_building = this.world_grid.get_placed_building_at(
        hovered.gx,
        hovered.gz
      );
      if (hovered_building) {
        this.renderer.set_build_preview(
          hovered_building.origin_x,
          hovered_building.origin_z,
          hovered_building.width,
          hovered_building.height,
          true,
          true
        );
        if (clicked) {
          const def = BUILDING_CATALOG[hovered_building.building_id];
          const can_demo = this.world_grid.can_demolish_building(
            hovered_building.instance_id
          );
          if (!can_demo.ok) {
            this.sfx.play_error();
            this.show_toast(can_demo.reason ?? "Não é possível demolir");
            return;
          }
          if (
            hovered_building.building_id === "farm_house" &&
            this.worker_system.get_workers_for_house(hovered_building.instance_id)
              .length > 0
          ) {
            this.sfx.play_error();
            this.show_toast(
              "Dispense os trabalhadores deste Galpão antes de demolir"
            );
            return;
          }
          const total_cost =
            hovered_building.building_id === "silo"
              ? this.world_grid.get_silo_total_invested(hovered_building.level)
              : def.cost;
          const refund = Math.floor(total_cost * def.refund_ratio);
          if (def.requires_demolish_confirm) {
            this.pending_demolish = {
              instance_id: hovered_building.instance_id,
              name: def.name,
              width: hovered_building.width,
              height: hovered_building.height,
              refund,
              gx: hovered.gx,
              gz: hovered.gz,
            };
            this.notify_ui();
          } else {
            const res = this.world_grid.clear_or_remove_in_build_mode(
              hovered.gx,
              hovered.gz
            );
            if (res.ok) {
              this.sfx.play_obstacle_cleared();
              this.show_toast(`${def.name} demolido (+$ ${refund})`);
            } else {
              this.sfx.play_error();
              this.show_toast(res.reason ?? "Não foi possível demolir");
            }
          }
        }
        return;
      }

      const valid =
        hovered_cell !== undefined &&
        this.world_grid.is_tile_unlocked(hovered.gx, hovered.gz) &&
        (hovered_cell.occupant?.kind === "obstacle" ||
          hovered_cell.surface === "farmland" ||
          hovered_cell.surface === "farmland_raw");
      this.renderer.set_build_preview(hovered.gx, hovered.gz, 1, 1, valid, true);
      if (clicked || this.pointer.is_dragging()) {
        const res = this.world_grid.clear_or_remove_in_build_mode(
          hovered.gx,
          hovered.gz
        );
        if (!res.ok && clicked) {
          this.sfx.play_error();
          this.show_toast(res.reason ?? "Nada para remover");
        }
      }
    }
  }

  private render_pending_build_preview(): void {
    const pb = this.pending_build_state;
    if (!pb) {
      this.renderer.set_build_preview(0, 0, 1, 1, false, false);
      return;
    }
    if (pb.kind === "area") {
      if (pb.tool_kind === "farmland") {
        const prev = this.world_grid.preview_plow_rect(pb.x1, pb.z1, pb.x2, pb.z2);
        this.renderer.set_build_preview(
          prev.min_x,
          prev.min_z,
          prev.max_x - prev.min_x + 1,
          prev.max_z - prev.min_z + 1,
          prev.ok,
          true
        );
      } else {
        const prev = this.farming.preview_field_upgrade_rect(
          pb.x1,
          pb.z1,
          pb.x2,
          pb.z2,
          pb.upgrade_id ?? "sprinkler_1"
        );
        this.renderer.set_build_preview(
          prev.min_x,
          prev.min_z,
          prev.max_x - prev.min_x + 1,
          prev.max_z - prev.min_z + 1,
          prev.ok,
          true
        );
      }
      return;
    }
    const { width, height } = this.world_grid.get_rotated_footprint(
      pb.building_id,
      this.build_rotation
    );
    const ox = pb.cx - Math.floor(width / 2);
    const oz = pb.cz - Math.floor(height / 2);
    const check =
      pb.kind === "building"
        ? this.world_grid.can_place_building(ox, oz, pb.building_id, this.build_rotation)
        : this.world_grid.can_move_building(
            pb.instance_id,
            ox,
            oz,
            this.build_rotation
          );
    this.renderer.set_build_preview(
      ox,
      oz,
      width,
      height,
      check.ok,
      true,
      pb.building_id,
      this.build_rotation
    );
  }

  /**
   * Seleção em área otimizada para Mobile/Touch:
   * - 1º toque marca canto A (1×1) ou inicia arraste com 1 dedo;
   * - 2º toque (ou soltar o arraste) define canto oposto B sem gastar ainda;
   * - O jogador revisa o retângulo em 3D e toca em Confirmar ou Cancelar.
   */
  private handle_touch_area_interaction(
    tool_kind: "farmland" | "field_upgrade",
    upgrade_id: FieldUpgradeToolId | undefined,
    hovered: { gx: number; gz: number },
    clicked: boolean,
    released: boolean
  ): void {
    this.set_drag_summary(null);
    const current =
      this.pending_build_state?.kind === "area" &&
      this.pending_build_state.tool_kind === tool_kind
        ? this.pending_build_state
        : null;

    if (clicked) {
      this.drag_origin = { gx: hovered.gx, gz: hovered.gz };
      if (!current) {
        this.pending_build_state = {
          kind: "area",
          tool_kind,
          upgrade_id,
          x1: hovered.gx,
          z1: hovered.gz,
          x2: hovered.gx,
          z2: hovered.gz,
          has_second_point: false,
        };
      } else {
        // 2º toque (ou ajuste de canto oposto) fecha o retângulo A → B!
        current.x2 = hovered.gx;
        current.z2 = hovered.gz;
        current.has_second_point = true;
      }
      this.sfx.play_road_placed();
      this.notify_ui();
    } else if (this.pointer.is_dragging() && this.drag_origin) {
      const moved =
        hovered.gx !== this.drag_origin.gx || hovered.gz !== this.drag_origin.gz;
      if (moved) {
        const next: PendingBuildInternal = {
          kind: "area",
          tool_kind,
          upgrade_id,
          x1: this.drag_origin.gx,
          z1: this.drag_origin.gz,
          x2: hovered.gx,
          z2: hovered.gz,
          has_second_point: true,
        };
        const prev =
          this.pending_build_state?.kind === "area" ? this.pending_build_state : null;
        if (
          !prev ||
          prev.x1 !== next.x1 ||
          prev.z1 !== next.z1 ||
          prev.x2 !== next.x2 ||
          prev.z2 !== next.z2
        ) {
          this.pending_build_state = next;
          this.notify_ui();
        }
      }
    }

    if (released) {
      this.drag_origin = null;
    }

    if (this.pending_build_state?.kind === "area") {
      this.render_pending_build_preview();
    } else {
      this.renderer.set_build_preview(0, 0, 1, 1, false, false);
    }
  }

  private handle_farmland_drag(
    hovered: { gx: number; gz: number },
    clicked: boolean,
    released: boolean
  ): void {
    if (clicked) {
      this.drag_origin = { gx: hovered.gx, gz: hovered.gz };
    }
    const start = this.drag_origin ?? hovered;
    const preview = this.world_grid.preview_plow_rect(
      start.gx,
      start.gz,
      hovered.gx,
      hovered.gz
    );
    const w = preview.max_x - preview.min_x + 1;
    const h = preview.max_z - preview.min_z + 1;

    this.renderer.set_build_preview(
      preview.min_x,
      preview.min_z,
      w,
      h,
      preview.ok,
      true
    );

    if (this.drag_origin) {
      this.set_drag_summary(
        `Campo ${w}×${h} (${preview.valid_tiles} m²) · $ ${preview.total_cost}`
      );
    } else {
      this.set_drag_summary(null);
    }

    if (released && this.drag_origin) {
      const res = this.world_grid.plow_rect(
        this.drag_origin.gx,
        this.drag_origin.gz,
        hovered.gx,
        hovered.gz
      );
      this.drag_origin = null;
      this.set_drag_summary(null);
      if (res.ok) {
        this.sfx.play_road_placed();
      } else if (res.reason) {
        this.sfx.play_error();
        this.show_toast(res.reason);
      }
    }
  }

  private handle_field_upgrade_drag(
    hovered: { gx: number; gz: number },
    clicked: boolean,
    released: boolean,
    upgrade_id: FieldUpgradeToolId
  ): void {
    if (clicked) {
      this.drag_origin = { gx: hovered.gx, gz: hovered.gz };
    }
    const start = this.drag_origin ?? hovered;
    const preview = this.farming.preview_field_upgrade_rect(
      start.gx,
      start.gz,
      hovered.gx,
      hovered.gz,
      upgrade_id
    );
    const w = preview.max_x - preview.min_x + 1;
    const h = preview.max_z - preview.min_z + 1;

    this.renderer.set_build_preview(
      preview.min_x,
      preview.min_z,
      w,
      h,
      preview.ok,
      true
    );

    const def = FIELD_UPGRADE_CATALOG[upgrade_id];
    if (this.drag_origin) {
      this.set_drag_summary(
        `${def.name} · ${preview.valid_tiles} m² · $ ${preview.total_cost}`
      );
    } else {
      this.set_drag_summary(null);
    }

    if (released && this.drag_origin) {
      const res = this.farming.apply_field_upgrade_rect(
        this.drag_origin.gx,
        this.drag_origin.gz,
        hovered.gx,
        hovered.gz,
        upgrade_id
      );
      this.drag_origin = null;
      this.set_drag_summary(null);
      if (res.ok) {
        if (upgrade_id === "fertilizer") {
          this.sfx.play_plant();
          this.renderer.spawn_farming_vfx("plant", [hovered]);
        } else {
          this.sfx.play_water();
          this.renderer.spawn_farming_vfx("water", [hovered]);
        }
        this.show_toast(
          `${def.name} aplicado em ${res.applied} m² (-$ ${res.total_cost})`
        );
      } else if (res.reason) {
        this.sfx.play_error();
        this.show_toast(res.reason);
      }
    }
  }

  private set_drag_summary(summary: string | null): void {
    if (this.drag_summary === summary) return;
    this.drag_summary = summary;
    this.notify_ui();
  }

  private show_toast(message: string): void {
    this.toast = message;
    this.toast_timer = 1.9;
    this.notify_ui();
  }

  private notify_ui(): void {
    const snap = this.get_ui_snapshot();
    for (const listener of this.ui_listeners) {
      listener(snap);
    }
  }

  dispose(): void {
    for (const off of this.unsubs) off();
    this.ui_listeners.clear();
  }
}
