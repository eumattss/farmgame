import type { EventBus } from "../../core/event_bus";
import type { GameState } from "../../core/game_state";
import { BUILDING_CATALOG } from "../../data/buildings/building_catalog";
import { CROP_CATALOG, type CropId } from "../../data/crops/crop_catalog";
import {
  WORKER_FIRST_NAMES,
  WORKER_ROLE_CATALOG,
  type WorkerRoleId,
} from "../../data/workers/worker_catalog";
import type { FarmActionKind, FarmingSystem } from "../farming/farming_system";
import type { ToolSwingKind } from "../player/player_tools";
import { find_world_path, type Waypoint } from "../world/grid_pathfinder";
import {
  cell_key,
  type StoredFarmItemId,
  type WorldGrid,
} from "../world/world_grid";
import {
  find_compatible_silo,
  find_farmhand_field_task,
  get_worker_rest_point,
} from "./worker_targets";

export type WorkerFsmState =
  | "idle"
  | "moving_to_field"
  | "moving_to_silo"
  | "waiting_storage"
  | "resting";

export interface WorkerSnapshot {
  readonly id: string;
  readonly name: string;
  readonly role: WorkerRoleId;
  readonly home_building_id: string;
  readonly x: number;
  readonly z: number;
  readonly facing_angle: number;
  readonly is_moving: boolean;
  readonly state: WorkerFsmState;
  readonly status_label: string;
  readonly carry_item: StoredFarmItemId | null;
  readonly carry_amount: number;
  readonly carry_capacity: number;
  readonly auto_plant: boolean;
  readonly assigned_zone_id: string | null;
  readonly driving_vehicle_id: string | null;
  readonly active_tool: ToolSwingKind | null;
  readonly swing_seq: number;
}

interface InternalWorker {
  readonly id: string;
  readonly name: string;
  readonly role: WorkerRoleId;
  readonly home_building_id: string;
  x: number;
  z: number;
  facing_angle: number;
  is_moving: boolean;
  state: WorkerFsmState;
  status_label: string;
  carry_item: StoredFarmItemId | null;
  carry_amount: number;
  readonly carry_capacity: number;
  auto_plant: boolean;
  assigned_zone_id: string | null;
  readonly driving_vehicle_id: null;
  active_tool: ToolSwingKind | null;
  swing_seq: number;
  action_timer: number;
  rethink_timer: number;
  target_x: number;
  target_z: number;
  target_gx: number;
  target_gz: number;
  target_action: FarmActionKind | null;
  target_crop: CropId | null;
  target_building_id: string | null;
  nav_path: Waypoint[];
  nav_goal_key: string;
}

function action_to_tool(action: FarmActionKind): ToolSwingKind {
  if (action === "prepare") return "hoe";
  if (action === "plant") return "seed";
  if (action === "fertilize") return "fertilizer_bag";
  return "sickle";
}

/**
 * Simulação pura (FSM + Pathfinder A*) de trabalhadores manuais a pé (Peões Rurais).
 * Veículos e máquinas agrícolas são controlados exclusivamente pelo jogador.
 */
export class WorkerSystem {
  private readonly workers: InternalWorker[] = [];
  private next_seq = 1;
  private readonly listeners = new Set<() => void>();
  private readonly unsubs: (() => void)[] = [];
  private last_ui_notify = 0;

  constructor(
    private readonly event_bus: EventBus,
    private readonly game_state: GameState,
    private readonly world_grid: WorldGrid,
    private readonly farming: FarmingSystem
  ) {
    this.unsubs.push(
      this.event_bus.on("day_passed", () => {
        this.pay_daily_wages();
      })
    );
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get_workers(): readonly WorkerSnapshot[] {
    return this.workers;
  }

  get_worker_count(): number {
    return this.workers.length;
  }

  get_total_daily_wages(): number {
    let total = 0;
    for (const w of this.workers) {
      total += WORKER_ROLE_CATALOG[w.role].daily_wage;
    }
    return total;
  }

  get_workers_for_house(house_id: string): readonly WorkerSnapshot[] {
    return this.workers.filter((w) => w.home_building_id === house_id);
  }

  hire_worker(
    role: WorkerRoleId,
    preferred_house_id?: string
  ): { ok: boolean; worker_id?: string; reason?: string } {
    const def = WORKER_ROLE_CATALOG[role];
    const houses = this.world_grid
      .get_placed_buildings()
      .filter((b) => b.building_id === "farm_house");
    const slots_per_house = BUILDING_CATALOG.farm_house.worker_slots;

    if (houses.length === 0) {
      return {
        ok: false,
        reason:
          "Construa um Galpão de Trabalhadores na Loja → Construções para contratar",
      };
    }

    let target_house = preferred_house_id
      ? houses.find((h) => h.instance_id === preferred_house_id)
      : undefined;

    if (target_house) {
      const used_in_house = this.get_workers_for_house(
        target_house.instance_id
      ).length;
      if (used_in_house >= slots_per_house) {
        return {
          ok: false,
          reason: `Este Galpão já está lotado (${slots_per_house}/${slots_per_house})`,
        };
      }
    } else {
      target_house = houses.find(
        (h) => this.get_workers_for_house(h.instance_id).length < slots_per_house
      );
      if (!target_house) {
        const max_slots = this.world_grid.get_total_worker_slots();
        return {
          ok: false,
          reason: `Limite de ${max_slots} trabalhadores atingido`,
        };
      }
    }

    if (this.game_state.get_level() < def.unlock_level) {
      return { ok: false, reason: `Requer Nível ${def.unlock_level}` };
    }
    if (this.game_state.get_money() < def.hire_cost) {
      return {
        ok: false,
        reason: `Saldo insuficiente ($ ${def.hire_cost.toLocaleString("pt-BR")})`,
      };
    }

    this.game_state.spend_money(def.hire_cost, `hire_${role}`);
    const slot_in_house = this.get_workers_for_house(
      target_house.instance_id
    ).length;
    const spawn = get_worker_rest_point(
      this.world_grid,
      slot_in_house,
      0,
      0,
      target_house.instance_id
    );
    const id = `worker_${this.next_seq}`;
    const name =
      WORKER_FIRST_NAMES[(this.next_seq - 1) % WORKER_FIRST_NAMES.length] ??
      `Trabalhador ${this.next_seq}`;
    this.next_seq += 1;

    this.workers.push({
      id,
      name,
      role,
      home_building_id: target_house.instance_id,
      x: spawn.x,
      z: spawn.z,
      facing_angle: 0,
      is_moving: false,
      state: "idle",
      status_label: "Pronto para trabalhar",
      carry_item: null,
      carry_amount: 0,
      carry_capacity: def.carry_capacity,
      auto_plant: true,
      assigned_zone_id: null,
      driving_vehicle_id: null,
      active_tool: null,
      swing_seq: 0,
      action_timer: 0,
      rethink_timer: 0,
      target_x: spawn.x,
      target_z: spawn.z,
      target_gx: 0,
      target_gz: 0,
      target_action: null,
      target_crop: null,
      target_building_id: null,
      nav_path: [],
      nav_goal_key: "",
    });

    this.event_bus.emit("worker_hired", { worker_id: id, role });
    this.notify();
    return { ok: true, worker_id: id };
  }

  fire_worker(worker_id: string): boolean {
    const idx = this.workers.findIndex((w) => w.id === worker_id);
    if (idx === -1) return false;
    const [removed] = this.workers.splice(idx, 1);
    if (removed) {
      this.event_bus.emit("worker_fired", {
        worker_id: removed.id,
        role: removed.role,
      });
    }
    this.notify();
    return true;
  }

  set_worker_assigned_zone(worker_id: string, zone_id: string | null): boolean {
    const worker = this.workers.find((w) => w.id === worker_id);
    if (!worker) return false;
    worker.assigned_zone_id = zone_id;
    if (worker.state === "moving_to_field") {
      worker.state = "idle";
      worker.target_action = null;
      worker.rethink_timer = 0;
    }
    this.notify();
    return true;
  }

  toggle_worker_auto_plant(worker_id: string): boolean {
    const worker = this.workers.find((w) => w.id === worker_id);
    if (!worker) return false;
    worker.auto_plant = !worker.auto_plant;
    this.notify();
    return true;
  }

  private pay_daily_wages(): void {
    const total = this.get_total_daily_wages();
    if (total <= 0) return;
    if (this.game_state.get_money() >= total) {
      this.game_state.spend_money(total, "worker_daily_wages");
    } else if (this.game_state.get_money() > 0) {
      this.game_state.spend_money(
        this.game_state.get_money(),
        "worker_daily_wages"
      );
    }
  }

  tick(effective_delta_seconds: number): void {
    if (effective_delta_seconds <= 0 || this.workers.length === 0) return;

    const reserved_tiles = new Set<string>();
    for (const w of this.workers) {
      if (w.state === "moving_to_field") {
        reserved_tiles.add(cell_key(w.target_gx, w.target_gz));
      }
    }

    let state_changed = false;
    for (let i = 0; i < this.workers.length; i += 1) {
      const w = this.workers[i]!;
      if (w.action_timer > 0) {
        w.action_timer = Math.max(0, w.action_timer - effective_delta_seconds);
      }
      if (w.rethink_timer > 0) {
        w.rethink_timer = Math.max(0, w.rethink_timer - effective_delta_seconds);
      }

      const prev_label = w.status_label;
      const prev_carry = w.carry_amount;
      this.step_farmhand(w, i, effective_delta_seconds, reserved_tiles);
      if (w.status_label !== prev_label || w.carry_amount !== prev_carry) {
        state_changed = true;
      }
    }

    this.last_ui_notify += effective_delta_seconds;
    if (state_changed && this.last_ui_notify >= 0.2) {
      this.last_ui_notify = 0;
      this.notify();
    }
  }

  private move_toward_target(w: InternalWorker, dt: number, arrive_dist = 0.28): boolean {
    const goal_dist = Math.hypot(w.target_x - w.x, w.target_z - w.z);
    if (goal_dist <= arrive_dist) {
      w.is_moving = false;
      w.nav_path = [];
      w.nav_goal_key = "";
      return true;
    }

    const gkey = `${Math.round(w.target_x)},${Math.round(w.target_z)}`;
    if (w.nav_goal_key !== gkey || w.nav_path.length === 0) {
      w.nav_path = find_world_path(
        this.world_grid,
        w.x,
        w.z,
        w.target_x,
        w.target_z,
        0
      );
      w.nav_goal_key = gkey;
    }

    const wp = w.nav_path[0];
    if (!wp) return true;
    const dx = wp.x - w.x;
    const dz = wp.z - w.z;
    const dist = Math.hypot(dx, dz);
    const wp_reach = w.nav_path.length > 1 ? 0.35 : arrive_dist;
    if (dist <= wp_reach) {
      w.nav_path.shift();
      if (w.nav_path.length === 0) {
        w.is_moving = false;
        return true;
      }
      return false;
    }

    const speed = WORKER_ROLE_CATALOG[w.role].move_speed;
    const step = Math.min(dist, speed * dt);
    w.x += (dx / dist) * step;
    w.z += (dz / dist) * step;
    w.facing_angle = Math.atan2(dx, dz);
    w.is_moving = true;
    return false;
  }

  private send_to_rest(w: InternalWorker, index: number, dt: number): void {
    const pt = get_worker_rest_point(
      this.world_grid,
      index,
      w.x,
      w.z,
      w.home_building_id
    );
    w.target_x = pt.x;
    w.target_z = pt.z;
    w.active_tool = null;
    w.state = "resting";
    const arrived = this.move_toward_target(w, dt, 0.4);
    w.status_label = arrived ? "Descansando no Galpão" : "Voltando ao Galpão";
  }

  private step_farmhand(
    w: InternalWorker,
    index: number,
    dt: number,
    reserved_tiles: Set<string>
  ): void {
    if (w.state === "moving_to_silo" && w.carry_item) {
      const arrived = this.move_toward_target(w, dt, 0.55);
      if (arrived && w.action_timer <= 0 && w.target_building_id) {
        const res = this.world_grid.deposit_into_silo(
          w.target_building_id,
          w.carry_item,
          w.carry_amount
        );
        if (res.deposited > 0) {
          w.carry_amount -= res.deposited;
          if (w.carry_amount <= 0) {
            w.carry_amount = 0;
            w.carry_item = null;
          }
          w.action_timer = 0.35;
          w.swing_seq += 1;
          this.event_bus.emit("worker_action", {
            worker_id: w.id,
            action: "deliver",
            gx: Math.floor(w.target_x),
            gz: Math.floor(w.target_z),
          });
        }
        w.target_building_id = null;
        w.state = "idle";
      }
      return;
    }

    if (w.state === "moving_to_field" && w.target_action) {
      const arrived = this.move_toward_target(w, dt, 0.35);
      if (arrived && w.action_timer <= 0) {
        this.execute_farmhand_tile(w);
        reserved_tiles.delete(cell_key(w.target_gx, w.target_gz));
        w.target_action = null;
        w.state = "idle";
      }
      return;
    }

    if (w.rethink_timer > 0) {
      if (w.state === "resting") this.send_to_rest(w, index, dt);
      return;
    }

    const carry_crop = w.carry_item;
    if (carry_crop && w.carry_amount >= w.carry_capacity) {
      this.assign_silo_delivery(w, carry_crop);
      return;
    }

    const task = find_farmhand_field_task(
      w.x,
      w.z,
      carry_crop,
      w.carry_capacity - w.carry_amount,
      w.auto_plant,
      w.assigned_zone_id,
      this.world_grid,
      this.farming,
      this.game_state,
      reserved_tiles
    );

    if (task) {
      w.state = "moving_to_field";
      w.target_gx = task.gx;
      w.target_gz = task.gz;
      w.target_x = task.x;
      w.target_z = task.z;
      w.target_action = task.action;
      w.target_crop = task.crop_id ?? null;
      w.active_tool = action_to_tool(task.action);
      reserved_tiles.add(cell_key(task.gx, task.gz));
      w.status_label =
        task.action === "harvest"
          ? `Colhendo ${task.zone_label}`
          : task.action === "fertilize"
            ? `Adubando ${task.zone_label}`
            : task.action === "prepare"
              ? `Arando ${task.zone_label}`
              : `Semeando ${task.crop_id ? CROP_CATALOG[task.crop_id].name : ""}`;
      return;
    }

    if (carry_crop && w.carry_amount > 0) {
      this.assign_silo_delivery(w, carry_crop);
      return;
    }

    w.rethink_timer = 0.6;
    this.send_to_rest(w, index, dt);
  }

  private assign_silo_delivery(w: InternalWorker, crop_id: CropId): void {
    const silo = find_compatible_silo(this.world_grid, crop_id, w.x, w.z);
    if (silo) {
      w.state = "moving_to_silo";
      w.target_x = silo.x;
      w.target_z = silo.z;
      w.target_building_id = silo.instance.instance_id;
      w.active_tool = null;
      w.status_label = `Levando ${w.carry_amount} ${CROP_CATALOG[crop_id].name}`;
    } else {
      w.state = "waiting_storage";
      w.is_moving = false;
      w.active_tool = null;
      w.rethink_timer = 1.0;
      w.status_label = `Aguardando Silo p/ ${CROP_CATALOG[crop_id].name}`;
    }
  }

  private execute_farmhand_tile(w: InternalWorker): void {
    const act = w.target_action;
    if (!act) return;
    const def = WORKER_ROLE_CATALOG[w.role];

    // Todas as ações (incluindo colheita) vão direto para o armazenamento global automático.
    const res = this.farming.perform_tile_action(
      w.target_gx,
      w.target_gz,
      act,
      act === "plant" ? (w.target_crop ?? undefined) : undefined
    );
    if (res.action !== "none") {
      w.action_timer = def.action_interval_seconds;
      w.swing_seq += 1;
      this.event_bus.emit("worker_action", {
        worker_id: w.id,
        action: res.action,
        gx: w.target_gx,
        gz: w.target_gz,
        crop_id: res.crop_id,
      });
    } else if (res.storage_full) {
      w.state = "waiting_storage";
      w.status_label = "Armazenamento cheio";
      w.rethink_timer = 1.0;
    }
  }

  private notify(): void {
    for (const l of this.listeners) l();
  }

  dispose(): void {
    for (const off of this.unsubs) off();
    this.listeners.clear();
  }
}
