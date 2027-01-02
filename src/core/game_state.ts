import { DEFAULT_GAME_CONFIG, type GameConfig } from "../data/game_config";
import {
  compute_level_for_xp,
  compute_level_progress,
  compute_weekly_status,
  get_level_up_cash_reward,
  WEEKLY_FARM_TIERS,
  type LevelProgressInfo,
  type WeeklySeasonStatus,
} from "../data/progression/progression_config";
import {
  get_unlock_stage_def,
  MAX_UNLOCK_STAGE,
} from "../data/progression/unlock_stages";
import type { EventBus } from "./event_bus";

export interface GameStateSnapshot {
  readonly money: number;
  readonly day: number;
  readonly xp: number;
  readonly level: number;
  readonly unlock_stage: number;
  readonly weekly_xp: number;
  readonly week_number: number;
  readonly weekly_badges: readonly string[];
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
 * Estado global serializável da fazenda:
 * - Saldo, estoque limitado, lotes e dia
 * - Estágio de desbloqueio por missões (`unlock_stage` 1..8)
 * - Nível Global Permanente (`xp`, `level`) + Temporada Semanal (`weekly_xp`, `week_number`, `weekly_badges`)
 */
export class GameState {
  private money: number;
  private day = 1;
  private xp = 0;
  private level = 1;
  private unlock_stage = 1;
  private weekly_xp = 0;
  private week_number = 1;
  private readonly weekly_badges: string[] = [];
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

  get_unlock_stage(): number {
    return this.unlock_stage;
  }

  /**
   * Avança o estágio de desbloqueio por missões (nunca regride).
   */
  unlock_stage_up_to(stage: number): boolean {
    const clamped = Math.max(1, Math.min(MAX_UNLOCK_STAGE, Math.floor(stage)));
    if (clamped <= this.unlock_stage) return false;
    this.unlock_stage = clamped;
    const def = get_unlock_stage_def(clamped);
    this.event_bus.emit("stage_unlocked", {
      stage: clamped,
      name: def.name,
      unlocks_summary: def.unlocks_summary,
    });
    return true;
  }

  get_weekly_status(): WeeklySeasonStatus {
    return compute_weekly_status(
      this.weekly_xp,
      this.week_number,
      this.weekly_badges
    );
  }

  /**
   * Encerra a temporada semanal atual (registra selo se atingiu patente >= Sítio Médio e zera weekly_xp).
   */
  reset_weekly_season(): { prev_title: string; week_number: number } {
    const cur = this.get_weekly_status();
    if (cur.current_tier.min_xp > 0) {
      this.weekly_badges.push(`Sem.${this.week_number}: ${cur.current_tier.title}`);
    }
    this.weekly_xp = 0;
    this.week_number += 1;
    return { prev_title: cur.current_tier.title, week_number: this.week_number };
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
    const prev_weekly_idx = this.find_weekly_tier_index(this.weekly_xp);

    this.xp += gained;
    this.weekly_xp += gained;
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
      let reward_money = 0;
      for (let lv = prev_level + 1; lv <= this.level; lv += 1) {
        reward_money += get_level_up_cash_reward(lv);
      }
      if (reward_money > 0) {
        this.add_money(reward_money, `level_up_${this.level}`);
      }
      this.event_bus.emit("level_up", {
        level: this.level,
        total_xp: this.xp,
        reward_money,
      });
    }

    const next_weekly_idx = this.find_weekly_tier_index(this.weekly_xp);
    if (next_weekly_idx > prev_weekly_idx) {
      let weekly_reward = 0;
      for (let i = prev_weekly_idx + 1; i <= next_weekly_idx; i += 1) {
        weekly_reward += WEEKLY_FARM_TIERS[i]!.reward_money;
      }
      if (weekly_reward > 0) {
        this.add_money(weekly_reward, `weekly_rank_${next_weekly_idx}`);
      }
      this.event_bus.emit("weekly_rank_up", {
        title: WEEKLY_FARM_TIERS[next_weekly_idx]!.title,
        reward_money: weekly_reward,
        week_number: this.week_number,
      });
    }

    return this.xp;
  }

  private find_weekly_tier_index(wxp: number): number {
    let idx = 0;
    for (let i = 1; i < WEEKLY_FARM_TIERS.length; i += 1) {
      if (wxp >= WEEKLY_FARM_TIERS[i]!.min_xp) idx = i;
    }
    return idx;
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
      unlock_stage: this.unlock_stage,
      weekly_xp: this.weekly_xp,
      week_number: this.week_number,
      weekly_badges: [...this.weekly_badges],
      storage_capacity: this.storage_capacity,
      inventory: inventory_copy,
      unlocked_plots: Array.from(this.unlocked_plots),
    };
  }
}
