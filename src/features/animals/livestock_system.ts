import type { EventBus } from "../../core/event_bus";
import type { GameState } from "../../core/game_state";
import {
  get_livestock_level_def,
  is_livestock_building_id,
  LIVESTOCK_BUILDING_CATALOG,
  LIVESTOCK_PRODUCT_CATALOG,
  type LivestockBuildingId,
  type LivestockLevelDef,
  type LivestockProductId,
} from "../../data/animals/livestock_catalog";
import { CROP_CATALOG, type CropId } from "../../data/crops/crop_catalog";
import { get_unlock_requirement_label } from "../../data/progression/unlock_stages";
import type { PlacedBuildingInstance, WorldGrid } from "../world/world_grid";

export type LivestockProductionState = "needs_feed" | "producing" | "ready_full";

export interface LivestockActionResult {
  readonly ok: boolean;
  readonly amount?: number;
  readonly xp_gained?: number;
  readonly next_level?: number;
  readonly reason?: string;
}

export interface LivestockBuildingSnapshot {
  readonly instance_id: string;
  readonly building_id: LivestockBuildingId;
  readonly level: number;
  readonly level_name: string;
  readonly next_level_def: LivestockLevelDef | null;
  readonly origin_x: number;
  readonly origin_z: number;
  readonly width: number;
  readonly height: number;
  readonly rotation: number;
  readonly center_x: number;
  readonly center_z: number;
  readonly pin_height: number;
  readonly visual_animals: number;
  readonly feed_crop: CropId;
  readonly feed_crop_name: string;
  readonly feed_stored: number;
  readonly feed_capacity: number;
  readonly feed_per_cycle: number;
  readonly output_product: LivestockProductId;
  readonly output_product_name: string;
  readonly ready_output: number;
  readonly output_capacity: number;
  readonly output_per_cycle: number;
  readonly cycle_progress: number;
  readonly cycle_seconds: number;
  readonly cycle_ratio: number;
  readonly state: LivestockProductionState;
  readonly fed_pulse: number;
}

interface LivestockRuntimeState {
  readonly instance_id: string;
  readonly building_id: LivestockBuildingId;
  feed_stored: number;
  cycle_progress: number;
  ready_output: number;
  fed_pulse: number;
}

/**
 * Simulação pura (zero Three.js / DOM / React) de construções pecuárias evoluíveis:
 * - Sincroniza automaticamente com as instâncias pecuárias no WorldGrid
 * - Alimentação a partir do estoque global (ex.: Milho -> Galinheiro)
 * - Produção em ciclos contínuos sem desperdiçar ração quando a cesta enche
 * - Coleta para o estoque global (respeitando espaço livre) + XP leve
 * - Upgrade Nv. 1 -> Nv. 5 no mesmo terreno
 */
export class LivestockSystem {
  private readonly states = new Map<string, LivestockRuntimeState>();
  private readonly listeners = new Set<() => void>();
  private readonly unsubs: (() => void)[] = [];

  constructor(
    private readonly event_bus: EventBus,
    private readonly game_state: GameState,
    private readonly world_grid: WorldGrid
  ) {
    this.sync_with_grid();
    this.unsubs.push(
      this.event_bus.on("building_placed", () => {
        if (this.sync_with_grid()) this.notify();
      }),
      this.event_bus.on("tile_updated", () => {
        if (this.sync_with_grid()) this.notify();
      })
    );
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  dispose(): void {
    for (const off of this.unsubs) off();
    this.unsubs.length = 0;
    this.listeners.clear();
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  private get_placed_livestock_buildings(): PlacedBuildingInstance[] {
    return this.world_grid
      .get_placed_buildings()
      .filter((b) => is_livestock_building_id(b.building_id));
  }

  /**
   * Garante que toda construção pecuária no grid tenha estado de produção
   * e remove estados de prédios demolidos.
   */
  sync_with_grid(): boolean {
    const placed = this.get_placed_livestock_buildings();
    const active_ids = new Set<string>();
    let changed = false;

    for (const b of placed) {
      active_ids.add(b.instance_id);
      if (!this.states.has(b.instance_id) && is_livestock_building_id(b.building_id)) {
        this.states.set(b.instance_id, {
          instance_id: b.instance_id,
          building_id: b.building_id,
          feed_stored: 0,
          cycle_progress: 0,
          ready_output: 0,
          fed_pulse: 0,
        });
        changed = true;
      }
    }

    for (const id of Array.from(this.states.keys())) {
      if (!active_ids.has(id)) {
        this.states.delete(id);
        changed = true;
      }
    }

    return changed;
  }

  tick(dt: number): void {
    if (dt <= 0) return;
    this.sync_with_grid();

    let changed = false;
    for (const b of this.get_placed_livestock_buildings()) {
      if (!is_livestock_building_id(b.building_id)) continue;
      const st = this.states.get(b.instance_id);
      if (!st) continue;

      if (st.fed_pulse > 0) {
        st.fed_pulse = Math.max(0, st.fed_pulse - dt);
      }

      const def = LIVESTOCK_BUILDING_CATALOG[b.building_id];
      const lv = get_livestock_level_def(b.building_id, b.level);

      const has_feed = st.feed_stored >= lv.feed_per_cycle;
      const has_basket_space = st.ready_output < lv.output_capacity;

      if (!has_feed || !has_basket_space) {
        if (!has_feed && st.cycle_progress > 0) {
          st.cycle_progress = 0;
          changed = true;
        }
        continue;
      }

      st.cycle_progress += dt;
      while (
        st.cycle_progress >= lv.cycle_seconds &&
        st.feed_stored >= lv.feed_per_cycle &&
        st.ready_output < lv.output_capacity
      ) {
        st.cycle_progress -= lv.cycle_seconds;
        st.feed_stored -= lv.feed_per_cycle;
        const space = lv.output_capacity - st.ready_output;
        const produced = Math.min(space, lv.output_per_cycle);
        st.ready_output += produced;
        changed = true;
        this.event_bus.emit("livestock_produced", {
          instance_id: b.instance_id,
          building_id: b.building_id,
          product_id: def.output_product,
          amount: produced,
        });
      }

      if (st.feed_stored < lv.feed_per_cycle || st.ready_output >= lv.output_capacity) {
        st.cycle_progress = 0;
      }
    }

    if (changed) {
      this.notify();
    }
  }

  /**
   * Utilitário DEV: conclui imediatamente todos os ciclos pendentes que tenham ração.
   */
  complete_all_cycles_now(): number {
    this.sync_with_grid();
    let total_produced = 0;
    for (const b of this.get_placed_livestock_buildings()) {
      if (!is_livestock_building_id(b.building_id)) continue;
      const st = this.states.get(b.instance_id);
      if (!st) continue;
      const def = LIVESTOCK_BUILDING_CATALOG[b.building_id];
      const lv = get_livestock_level_def(b.building_id, b.level);
      while (
        st.feed_stored >= lv.feed_per_cycle &&
        st.ready_output < lv.output_capacity
      ) {
        st.feed_stored -= lv.feed_per_cycle;
        const produced = Math.min(
          lv.output_capacity - st.ready_output,
          lv.output_per_cycle
        );
        st.ready_output += produced;
        total_produced += produced;
        this.event_bus.emit("livestock_produced", {
          instance_id: b.instance_id,
          building_id: b.building_id,
          product_id: def.output_product,
          amount: produced,
        });
      }
      st.cycle_progress = 0;
    }
    if (total_produced > 0) this.notify();
    return total_produced;
  }

  feed_building(instance_id: string, max_amount?: number): LivestockActionResult {
    this.sync_with_grid();
    const b = this.world_grid
      .get_placed_buildings()
      .find((item) => item.instance_id === instance_id);
    if (!b || !is_livestock_building_id(b.building_id)) {
      return { ok: false, reason: "Construção pecuária não encontrada" };
    }
    const st = this.states.get(instance_id);
    if (!st) return { ok: false, reason: "Estado do criadouro indisponível" };

    const def = LIVESTOCK_BUILDING_CATALOG[b.building_id];
    const lv = get_livestock_level_def(b.building_id, b.level);
    const space = lv.feed_capacity - st.feed_stored;
    if (space <= 0) {
      return { ok: false, reason: "O cocho já está cheio" };
    }

    const available = this.game_state.get_item_amount(def.feed_crop);
    if (available <= 0) {
      const crop_name = CROP_CATALOG[def.feed_crop].name;
      return { ok: false, reason: `Sem ${crop_name} em estoque para alimentar` };
    }

    const wanted =
      max_amount === undefined
        ? space
        : Math.min(space, Math.max(0, Math.floor(max_amount)));
    const transfer = Math.min(wanted, available);
    if (transfer <= 0) {
      return { ok: false, reason: "Nada para transferir" };
    }

    this.game_state.remove_item(def.feed_crop, transfer);
    st.feed_stored += transfer;
    st.fed_pulse = 2.6;
    this.event_bus.emit("livestock_fed", {
      instance_id,
      building_id: b.building_id,
      crop_id: def.feed_crop,
      amount: transfer,
    });
    this.notify();
    return { ok: true, amount: transfer };
  }

  collect_output(instance_id: string): LivestockActionResult {
    this.sync_with_grid();
    const b = this.world_grid
      .get_placed_buildings()
      .find((item) => item.instance_id === instance_id);
    if (!b || !is_livestock_building_id(b.building_id)) {
      return { ok: false, reason: "Construção pecuária não encontrada" };
    }
    const st = this.states.get(instance_id);
    if (!st || st.ready_output <= 0) {
      return { ok: false, reason: "Nenhum produto pronto para recolher" };
    }

    const free = this.game_state.get_free_storage();
    if (free <= 0) {
      return {
        ok: false,
        reason: "Estoque cheio! Venda na Cooperativa ou evolua o Silo",
      };
    }

    const def = LIVESTOCK_BUILDING_CATALOG[b.building_id];
    const collected = Math.min(st.ready_output, free);
    st.ready_output -= collected;
    this.game_state.add_item(def.output_product, collected);

    const xp_gained = collected * def.collect_xp_per_unit;
    if (xp_gained > 0) {
      this.game_state.add_xp(xp_gained, `collect_${def.output_product}`, {
        x: b.origin_x + b.width * 0.5,
        z: b.origin_z + b.height * 0.5,
      });
    }

    this.event_bus.emit("livestock_collected", {
      instance_id,
      building_id: b.building_id,
      product_id: def.output_product,
      amount: collected,
    });
    this.notify();
    return { ok: true, amount: collected, xp_gained };
  }

  upgrade_building(instance_id: string): LivestockActionResult {
    this.sync_with_grid();
    const b = this.world_grid
      .get_placed_buildings()
      .find((item) => item.instance_id === instance_id);
    if (!b || !is_livestock_building_id(b.building_id)) {
      return { ok: false, reason: "Construção pecuária não encontrada" };
    }

    const def = LIVESTOCK_BUILDING_CATALOG[b.building_id];
    if (b.level >= def.levels.length) {
      return { ok: false, reason: `${def.name} já está no nível máximo` };
    }

    const next_lv = def.levels[b.level]!;
    if (this.game_state.get_unlock_stage() < next_lv.unlock_stage) {
      return {
        ok: false,
        reason: get_unlock_requirement_label(next_lv.unlock_stage),
      };
    }
    if (this.game_state.get_money() < next_lv.cost) {
      return {
        ok: false,
        reason: `Saldo insuficiente ($ ${next_lv.cost.toLocaleString("pt-BR")})`,
      };
    }

    const upgraded = this.world_grid.upgrade_livestock_building(
      instance_id,
      next_lv.level,
      next_lv.cost
    );
    if (!upgraded.ok) {
      return { ok: false, reason: upgraded.reason };
    }

    this.event_bus.emit("livestock_upgraded", {
      instance_id,
      building_id: b.building_id,
      level: next_lv.level,
    });
    this.notify();
    return { ok: true, next_level: next_lv.level };
  }

  get_snapshot(instance_id: string): LivestockBuildingSnapshot | null {
    this.sync_with_grid();
    const b = this.world_grid
      .get_placed_buildings()
      .find((item) => item.instance_id === instance_id);
    if (!b || !is_livestock_building_id(b.building_id)) return null;
    const st = this.states.get(instance_id);
    if (!st) return null;
    return this.build_snapshot(b, st);
  }

  get_all_snapshots(): LivestockBuildingSnapshot[] {
    this.sync_with_grid();
    const out: LivestockBuildingSnapshot[] = [];
    for (const b of this.get_placed_livestock_buildings()) {
      const st = this.states.get(b.instance_id);
      if (st) out.push(this.build_snapshot(b, st));
    }
    return out;
  }

  private build_snapshot(
    b: PlacedBuildingInstance,
    st: LivestockRuntimeState
  ): LivestockBuildingSnapshot {
    const bid = st.building_id;
    const def = LIVESTOCK_BUILDING_CATALOG[bid];
    const lv = get_livestock_level_def(bid, b.level);
    const next_level_def =
      b.level < def.levels.length ? def.levels[b.level]! : null;
    const state: LivestockProductionState =
      st.ready_output >= lv.output_capacity
        ? "ready_full"
        : st.feed_stored >= lv.feed_per_cycle
          ? "producing"
          : "needs_feed";

    return {
      instance_id: b.instance_id,
      building_id: bid,
      level: b.level,
      level_name: lv.name,
      next_level_def,
      origin_x: b.origin_x,
      origin_z: b.origin_z,
      width: b.width,
      height: b.height,
      rotation: b.rotation,
      center_x: b.origin_x + b.width * 0.5,
      center_z: b.origin_z + b.height * 0.5,
      pin_height: lv.pin_height,
      visual_animals: lv.visual_animals,
      feed_crop: def.feed_crop,
      feed_crop_name: CROP_CATALOG[def.feed_crop].name,
      feed_stored: st.feed_stored,
      feed_capacity: lv.feed_capacity,
      feed_per_cycle: lv.feed_per_cycle,
      output_product: def.output_product,
      output_product_name: LIVESTOCK_PRODUCT_CATALOG[def.output_product].name,
      ready_output: st.ready_output,
      output_capacity: lv.output_capacity,
      output_per_cycle: lv.output_per_cycle,
      cycle_progress: st.cycle_progress,
      cycle_seconds: lv.cycle_seconds,
      cycle_ratio:
        lv.cycle_seconds > 0
          ? Math.min(1, Math.max(0, st.cycle_progress / lv.cycle_seconds))
          : 0,
      state,
      fed_pulse: st.fed_pulse,
    };
  }
}
