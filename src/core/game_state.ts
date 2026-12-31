import { DEFAULT_GAME_CONFIG, type GameConfig } from "../data/game_config";
import {
  compute_level_for_xp,
  compute_level_progress,
  type LevelProgressInfo,
} from "../data/progression/progression_config";
import type { EventBus } from "./event_bus";

export interface GameStateSnapshot {
  readonly money: number;
  readonly day: number;
  readonly xp: number;
  readonly level: number;
  readonly storage_capacity: number;
  readonly inventory: Readonly<Record<string, number>>;
  readonly unlocked_plots: readonly string[];
}

function assert_positive_finite(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} deve ser um número finito maior que zero.`);
  }
}

/**
 * Estado global serializável da fazenda (saldo, estoque limitado, lotes e dia).
 */
export class GameState {
  private money: number;
  private day = 1;
  private xp = 0;
  private level = 1;
  private storage_capacity: number;
  private readonly inventory = new Map<string, number>();
  private readonly unlocked_plots: Set<string>;

  constructor(
    private readonly event_bus: EventBus,
    config: GameConfig = DEFAULT_GAME_CONFIG
  ) {
    this.money = config.starting_money;
    this.storage_capacity = config.base_storage_capacity;
    this.unlocked_plots = new Set(config.starting_plot_ids);
  }

  get_money(): number {
    return this.money;
  }

  get_day(): number {
    return this.day;
  }

  get_xp(): number {
    return this.xp;
  }

  get_level(): number {
    return this.level;
  }

  get_level_progress(): LevelProgressInfo {
    return compute_level_progress(this.xp);
  }

  add_xp(
    amount: number,
    source: string,
    world_pos?: { x: number; z: number }
  ): number {
    assert_positive_finite(amount, "xp_amount");
    const gained = Math.floor(amount);
    if (gained <= 0) return this.xp;
    const prev_level = this.level;
    this.xp += gained;
    this.level = compute_level_for_xp(this.xp);
    this.event_bus.emit("xp_gained", {
      amount: gained,
      total_xp: this.xp,
      level: this.level,
      source,
      world_x: world_pos?.x,
      world_z: world_pos?.z,
    });
    if (this.level > prev_level) {
      this.event_bus.emit("level_up", {
        level: this.level,
        total_xp: this.xp,
      });
    }
    return this.xp;
  }

  set_day(day: number): void {
    if (!Number.isInteger(day) || day < 1) {
      throw new RangeError("day deve ser um inteiro >= 1.");
    }
    this.day = day;
  }

  add_money(amount: number, reason: string): number {
    assert_positive_finite(amount, "amount");
    this.money += amount;
    this.event_bus.emit("money_changed", {
      balance: this.money,
      delta: amount,
      reason,
    });
    return this.money;
  }

  spend_money(amount: number, reason: string): boolean {
    assert_positive_finite(amount, "amount");
    if (this.money < amount) {
      return false;
    }
    this.money -= amount;
    this.event_bus.emit("money_changed", {
      balance: this.money,
      delta: -amount,
      reason,
    });
    return true;
  }

  get_item_amount(item_id: string): number {
    return this.inventory.get(item_id) ?? 0;
  }

  get_storage_capacity(): number {
    return this.storage_capacity;
  }

  set_storage_capacity(capacity: number): void {
    assert_positive_finite(capacity, "capacity");
    this.storage_capacity = Math.floor(capacity);
  }

  get_total_stored_items(): number {
    let total = 0;
    for (const qty of this.inventory.values()) {
      total += qty;
    }
    return total;
  }

  get_free_storage(): number {
    return Math.max(0, this.storage_capacity - this.get_total_stored_items());
  }

  can_store(amount: number): boolean {
    return this.get_free_storage() >= amount;
  }

  add_item(item_id: string, amount: number): number {
    assert_positive_finite(amount, "amount");
    const next_amount = this.get_item_amount(item_id) + amount;
    this.inventory.set(item_id, next_amount);
    this.event_bus.emit("inventory_changed", {
      item_id,
      amount: next_amount,
      delta: amount,
    });
    return next_amount;
  }

  remove_item(item_id: string, amount: number): boolean {
    assert_positive_finite(amount, "amount");
    const current_amount = this.get_item_amount(item_id);
    if (current_amount < amount) {
      return false;
    }
    const next_amount = current_amount - amount;
    if (next_amount === 0) {
      this.inventory.delete(item_id);
    } else {
      this.inventory.set(item_id, next_amount);
    }
    this.event_bus.emit("inventory_changed", {
      item_id,
      amount: next_amount,
      delta: -amount,
    });
    return true;
  }

  has_plot(plot_id: string): boolean {
    return this.unlocked_plots.has(plot_id);
  }

  get_unlocked_plot_count(): number {
    return this.unlocked_plots.size;
  }

  unlock_plot(plot_id: string): boolean {
    if (this.unlocked_plots.has(plot_id)) {
      return false;
    }
    this.unlocked_plots.add(plot_id);
    this.event_bus.emit("land_plot_unlocked", { plot_id });
    return true;
  }

  to_snapshot(): GameStateSnapshot {
    const inventory_copy: Record<string, number> = {};
    for (const [item_id, amount] of this.inventory.entries()) {
      inventory_copy[item_id] = amount;
    }
    return {
      money: this.money,
      day: this.day,
      xp: this.xp,
      level: this.level,
      storage_capacity: this.storage_capacity,
      inventory: inventory_copy,
      unlocked_plots: Array.from(this.unlocked_plots),
    };
  }
}
