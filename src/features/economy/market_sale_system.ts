import type { EventBus } from "../../core/event_bus";
import type { GameState } from "../../core/game_state";
import {
  CROP_CATALOG,
  CROP_IDS,
  type CropId,
} from "../../data/crops/crop_catalog";
import { DEFAULT_GAME_CONFIG } from "../../data/game_config";
import { CROP_SELL_XP_REWARDS } from "../../data/progression/progression_config";
import type { WorldGrid } from "../world/world_grid";

export interface SaleResult {
  readonly sold_units: number;
  readonly revenue: number;
  readonly xp_gained: number;
}

export interface AvailableStockInfo {
  readonly total: number;
  readonly in_silos: number;
  readonly in_carry: number;
}

/**
 * Simulação pura de venda pelo HUD (4 culturas agrícolas),
 * com destaque moderado (+15%) rotativo a cada 7 dias.
 */
export class MarketSaleSystem {
  constructor(
    private readonly event_bus: EventBus,
    private readonly game_state: GameState,
    private readonly world_grid?: WorldGrid
  ) {}

  get_featured_crop(): CropId {
    const day = this.game_state.get_day();
    const cycle = Math.floor(
      (day - 1) / DEFAULT_GAME_CONFIG.market_bonus_cycle_days
    );
    return CROP_IDS[cycle % CROP_IDS.length] ?? "lettuce";
  }

  get_effective_sell_price(crop_id: CropId): number {
    const base = CROP_CATALOG[crop_id].base_sell_price;
    if (this.get_featured_crop() === crop_id) {
      return Math.round(base * DEFAULT_GAME_CONFIG.market_bonus_multiplier);
    }
    return base;
  }

  get_available_stock(crop_id: CropId): AvailableStockInfo {
    const in_carry = this.game_state.get_item_amount(crop_id);
    const in_silos = this.world_grid?.get_silo_stored_amount(crop_id) ?? 0;
    return {
      total: in_carry + in_silos,
      in_silos,
      in_carry,
    };
  }

  sell_crop(
    crop_id: CropId,
    quantity?: number,
    market_id = "hud_market"
  ): SaleResult {
    const stock = this.get_available_stock(crop_id);
    const to_sell =
      quantity === undefined
        ? stock.total
        : Math.min(stock.total, Math.floor(quantity));
    if (to_sell <= 0) {
      return { sold_units: 0, revenue: 0, xp_gained: 0 };
    }

    let left = to_sell;
    if (this.world_grid && stock.in_silos > 0) {
      left -= this.world_grid.withdraw_from_silos(crop_id, left);
    }
    if (left > 0) {
      this.game_state.remove_item(crop_id, left);
    }

    const unit_price = this.get_effective_sell_price(crop_id);
    const revenue = to_sell * unit_price;
    const xp_gained = to_sell * CROP_SELL_XP_REWARDS[crop_id];

    this.game_state.add_money(revenue, `sell_${crop_id}`);
    this.game_state.add_xp(xp_gained, `sell_${crop_id}`);
    this.event_bus.emit("sale_completed", {
      market_id,
      item_id: crop_id,
      quantity: to_sell,
      revenue,
    });

    return { sold_units: to_sell, revenue, xp_gained };
  }

  sell_all_crops(market_id = "hud_market"): SaleResult {
    let sold_units = 0;
    let revenue = 0;
    let xp_gained = 0;
    for (const crop_id of CROP_IDS) {
      const res = this.sell_crop(crop_id, undefined, market_id);
      sold_units += res.sold_units;
      revenue += res.revenue;
      xp_gained += res.xp_gained;
    }
    return { sold_units, revenue, xp_gained };
  }
}
