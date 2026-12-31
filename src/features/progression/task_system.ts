import type { EventBus } from "../../core/event_bus";
import type { GameState } from "../../core/game_state";
import type { PlaceableBuildingId } from "../../data/buildings/building_catalog";
import {
  FARM_TITLES,
  MICRO_TASK_CATALOG,
  type MicroTaskDef,
} from "../../data/progression/tasks_catalog";
import { compute_land_deed_cost } from "../../data/world_grid_config";
import type { VehicleSystem } from "../vehicles/vehicle_system";
import type { WorldGrid } from "../world/world_grid";

export interface ActiveMicroTask {
  readonly def: MicroTaskDef;
  progress: number;
  readonly completed: boolean;
}

export interface FarmStatusSnapshot {
  readonly title: string;
  readonly score: number;
  readonly net_worth: number;
  readonly cash: number;
  readonly land_value: number;
  readonly buildings_value: number;
  readonly fleet_value: number;
  readonly unlocked_plots: number;
  readonly total_plots: number;
  readonly buildings_count: number;
  readonly beauty_score: number;
  readonly worker_slots: number;
  readonly vehicle_slots: number;
  readonly completed_tasks: number;
  readonly total_sales_revenue: number;
  readonly level: number;
  readonly day: number;
}

const MAX_ACTIVE_TASKS = 3;

/**
 * Gerencia 3 micro-tarefas rotativas ativas e calcula o Status / Patrimônio da Fazenda
 * (snapshot pronto para futuro placar competitivo).
 */
export class TaskSystem {
  private readonly active: ActiveMicroTask[] = [];
  private readonly claimed_ids = new Set<string>();
  private completed_tasks_count = 0;
  private total_sales_revenue = 0;
  private readonly listeners = new Set<() => void>();
  private readonly unsubs: (() => void)[] = [];

  constructor(
    private readonly event_bus: EventBus,
    private readonly game_state: GameState,
    private readonly world_grid: WorldGrid,
    private readonly vehicle_system?: VehicleSystem
  ) {
    this.refill_tasks();

    this.unsubs.push(
      this.event_bus.on("crop_harvested", ({ yield_amount }) => {
        this.advance("harvest_units", yield_amount);
      }),
      this.event_bus.on("obstacle_cleared", () => {
        this.advance("clear_obstacles", 1);
      }),
      this.event_bus.on("sale_completed", ({ revenue }) => {
        this.total_sales_revenue += revenue;
        this.advance("earn_sales", revenue);
      }),
      this.event_bus.on("building_placed", ({ building_id }) => {
        this.advance("place_building", 1, building_id as PlaceableBuildingId);
      }),
      this.event_bus.on("land_plot_unlocked", () => {
        this.advance("unlock_plots", 1);
      }),
      this.event_bus.on("level_up", () => {
        this.refill_tasks();
        this.notify();
      })
    );
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get_active_tasks(): readonly ActiveMicroTask[] {
    return this.active.map((t) => ({
      def: t.def,
      progress: t.progress,
      completed: t.progress >= t.def.target,
    }));
  }

  claim_task(task_id: string): { ok: boolean; money: number; xp: number } {
    const idx = this.active.findIndex((t) => t.def.id === task_id);
    if (idx === -1) return { ok: false, money: 0, xp: 0 };
    const entry = this.active[idx]!;
    if (entry.progress < entry.def.target) {
      return { ok: false, money: 0, xp: 0 };
    }

    this.active.splice(idx, 1);
    this.claimed_ids.add(task_id);
    this.completed_tasks_count += 1;

    this.game_state.add_money(entry.def.reward_money, `task_${task_id}`);
    this.game_state.add_xp(entry.def.reward_xp, `task_${task_id}`);
    this.event_bus.emit("task_completed", {
      task_id,
      reward_money: entry.def.reward_money,
      reward_xp: entry.def.reward_xp,
    });

    this.refill_tasks();
    this.notify();
    return {
      ok: true,
      money: entry.def.reward_money,
      xp: entry.def.reward_xp,
    };
  }

  get_farm_status(): FarmStatusSnapshot {
    const cash = this.game_state.get_money();
    const unlocked_plots = this.game_state.get_unlocked_plot_count();
    let land_value = 2200; // Hectare inicial
    for (let i = 1; i < unlocked_plots; i += 1) {
      land_value += compute_land_deed_cost(i);
    }
    const buildings_value = this.world_grid.get_buildings_total_value();
    const fleet_value = this.vehicle_system?.get_fleet_total_value() ?? 0;
    const beauty_score = this.world_grid.get_total_beauty_score();
    const buildings_count = this.world_grid.get_placed_buildings().length;
    const level = this.game_state.get_level();
    const net_worth = cash + land_value + buildings_value + fleet_value;

    const score =
      unlocked_plots * 120 +
      buildings_count * 50 +
      Math.floor(fleet_value / 250) +
      level * 120 +
      beauty_score +
      this.completed_tasks_count * 45 +
      Math.floor(this.total_sales_revenue / 50);

    let title = FARM_TITLES[0]?.title ?? "Chácara";
    for (const tier of FARM_TITLES) {
      if (score >= tier.min_score) title = tier.title;
    }

    return {
      title,
      score,
      net_worth,
      cash,
      land_value,
      buildings_value,
      fleet_value,
      unlocked_plots,
      total_plots: this.world_grid.get_plots().length,
      buildings_count,
      beauty_score,
      worker_slots: this.world_grid.get_total_worker_slots(),
      vehicle_slots: this.world_grid.get_total_vehicle_slots(),
      completed_tasks: this.completed_tasks_count,
      total_sales_revenue: this.total_sales_revenue,
      level,
      day: this.game_state.get_day(),
    };
  }

  private advance(
    kind: MicroTaskDef["kind"],
    delta: number,
    building_id?: PlaceableBuildingId
  ): void {
    let changed = false;
    for (const task of this.active) {
      if (task.def.kind !== kind) continue;
      if (task.progress >= task.def.target) continue;
      if (
        kind === "place_building" &&
        task.def.building_filter &&
        (!building_id || !task.def.building_filter.includes(building_id))
      ) {
        continue;
      }
      task.progress = Math.min(task.def.target, task.progress + delta);
      changed = true;
    }
    if (changed) this.notify();
  }

  private refill_tasks(): void {
    const level = this.game_state.get_level();
    const active_ids = new Set(this.active.map((t) => t.def.id));
    for (const def of MICRO_TASK_CATALOG) {
      if (this.active.length >= MAX_ACTIVE_TASKS) break;
      if (this.claimed_ids.has(def.id) || active_ids.has(def.id)) continue;
      if (def.min_level > level) continue;
      this.active.push({ def, progress: 0, completed: false });
      active_ids.add(def.id);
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
