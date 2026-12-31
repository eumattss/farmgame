import type { EventBus } from "../../core/event_bus";
import type { GameState } from "../../core/game_state";
import type { PlaceableBuildingId } from "../../data/buildings/building_catalog";
import {
  FARM_TITLES,
  MICRO_TASK_CATALOG,
  type MicroTaskDef,
  type TaskKind,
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
 * Gerencia a trilha guiada inicial (1 passo focado por vez) seguida de até 3 micro-tarefas
 * intermediárias rotativas, acumulando progresso retroativo para nunca travar o jogador.
 */
export class TaskSystem {
  private readonly active: ActiveMicroTask[] = [];
  private readonly claimed_ids = new Set<string>();
  private readonly cumulative_counts = new Map<TaskKind, number>();
  private readonly built_counts = new Map<PlaceableBuildingId, number>();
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
      this.event_bus.on("farmland_created", ({ count }) => {
        this.record_and_advance("create_farmland", count);
      }),
      this.event_bus.on("sprinkler_installed", ({ count }) => {
        this.record_and_advance("install_sprinklers", count);
      }),
      this.event_bus.on("soil_prepared", () => {
        this.record_and_advance("prepare_soil", 1);
      }),
      this.event_bus.on("crop_planted", () => {
        this.record_and_advance("plant_crops", 1);
      }),
      this.event_bus.on("crop_harvested", ({ yield_amount }) => {
        this.record_and_advance("harvest_units", yield_amount);
      }),
      this.event_bus.on("obstacle_cleared", () => {
        this.record_and_advance("clear_obstacles", 1);
      }),
      this.event_bus.on("sale_completed", ({ revenue }) => {
        this.total_sales_revenue += revenue;
        this.record_and_advance("complete_sales", 1);
        this.record_and_advance("earn_sales", revenue);
      }),
      this.event_bus.on("building_placed", ({ building_id }) => {
        const bid = building_id as PlaceableBuildingId;
        this.built_counts.set(bid, (this.built_counts.get(bid) ?? 0) + 1);
        this.advance("place_building", 1, bid);
      }),
      this.event_bus.on("land_plot_unlocked", () => {
        this.record_and_advance("unlock_plots", 1);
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

  is_in_guide_phase(): boolean {
    return this.active.some((t) => t.def.is_guide);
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
    let land_value = 2200;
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

  private record_and_advance(kind: TaskKind, delta: number): void {
    this.cumulative_counts.set(
      kind,
      (this.cumulative_counts.get(kind) ?? 0) + delta
    );
    this.advance(kind, delta);
  }

  private advance(
    kind: TaskKind,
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

  private compute_retroactive_progress(def: MicroTaskDef): number {
    if (!def.is_guide) return 0;
    if (def.kind === "place_building" && def.building_filter) {
      let sum = 0;
      for (const bid of def.building_filter) {
        sum += this.built_counts.get(bid) ?? 0;
      }
      return Math.min(def.target, sum);
    }
    return Math.min(def.target, this.cumulative_counts.get(def.kind) ?? 0);
  }

  private refill_tasks(): void {
    const level = this.game_state.get_level();
    const active_ids = new Set(this.active.map((t) => t.def.id));

    // Enquanto houver passos pendentes do Guia Inicial, mostra estritamente 1 passo focado por vez!
    const next_guide = MICRO_TASK_CATALOG.find(
      (def) => def.is_guide && !this.claimed_ids.has(def.id)
    );
    if (next_guide) {
      if (!active_ids.has(next_guide.id) && this.active.length === 0) {
        const initial_prog = this.compute_retroactive_progress(next_guide);
        this.active.push({
          def: next_guide,
          progress: initial_prog,
          completed: initial_prog >= next_guide.target,
        });
      }
      return;
    }

    // Guia concluído -> libera até 3 missões intermediárias rotativas.
    for (const def of MICRO_TASK_CATALOG) {
      if (def.is_guide) continue;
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
