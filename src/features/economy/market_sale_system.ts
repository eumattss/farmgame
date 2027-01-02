import type { EventBus } from "../../core/event_bus";
import type { GameState } from "../../core/game_state";
import {
  is_livestock_product_id,
  LIVESTOCK_PRODUCT_CATALOG,
  LIVESTOCK_PRODUCT_IDS,
  type LivestockProductId,
} from "../../data/animals/livestock_catalog";
import {
  CROP_CATALOG,
  CROP_IDS,
  type CropId,
} from "../../data/crops/crop_catalog";
import { DEFAULT_GAME_CONFIG } from "../../data/game_config";
import {
  CROP_SELL_XP_REWARDS,
  get_prestige_sell_bonus,
} from "../../data/progression/progression_config";
import type { WorldGrid } from "../world/world_grid";

export type MarketItemId = CropId | LivestockProductId;

export const MARKET_ITEM_IDS: readonly MarketItemId[] = Object.freeze([
  ...CROP_IDS,
  ...LIVESTOCK_PRODUCT_IDS,
]);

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

export function get_market_item_name(item_id: MarketItemId): string {
  return is_livestock_product_id(item_id)
    ? LIVESTOCK_PRODUCT_CATALOG[item_id].name
    : CROP_CATALOG[item_id].name;
}

export function get_market_item_base_price(item_id: MarketItemId): number {
  return is_livestock_product_id(item_id)
    ? LIVESTOCK_PRODUCT_CATALOG[item_id].base_sell_price
    : CROP_CATALOG[item_id].base_sell_price;
}

export function get_market_item_sell_xp(item_id: MarketItemId): number {
  return is_livestock_product_id(item_id)
    ? LIVESTOCK_PRODUCT_CATALOG[item_id].sell_xp
    : CROP_SELL_XP_REWARDS[item_id];
}

/**
 * Simulação pura de venda no Silo da Cooperativa (culturas agrícolas + produtos pecuários em `un`),
 * lendo do armazenamento global unificado com:
 *  - Destaque semanal (+15% a cada 7 dias)
 *  - Bônus permanente de Prestígio (+1%/nível acima do Nv. 6)
 */
export class MarketSaleSystem {
  constructor(
    private readonly event_bus: EventBus,
    private readonly game_state: GameState,
    _world_grid?: WorldGrid
  ) {}

  get_featured_crop(): CropId {
    const day = this.game_state.get_day();
    const cycle = Math.floor(
      (day - 1) / DEFAULT_GAME_CONFIG.market_bonus_cycle_days
    );
    return CROP_IDS[cycle % CROP_IDS.length] ?? "hay";
  }

  get_featured_item(): MarketItemId {
    const day = this.game_state.get_day();
    const cycle = Math.floor(
      (day - 1) / DEFAULT_GAME_CONFIG.market_bonus_cycle_days
    );
    // Inclui Ovos no destaque semanal a partir do Estágio 4 (ou se já houver Ovos em estoque).
    const pool: readonly MarketItemId[] =
      this.game_state.get_unlock_stage() >= 4 ||
      this.game_state.get_item_amount("egg") > 0
        ? MARKET_ITEM_IDS
        : CROP_IDS;
    return pool[cycle % pool.length] ?? "hay";
  }

  get_prestige_bonus_pct(): number {
    return Math.round(get_prestige_sell_bonus(this.game_state.get_level()) * 100);
  }

  get_effective_item_sell_price(item_id: MarketItemId): number {
    const base = get_market_item_base_price(item_id);
    const featured_mult =
      this.get_featured_item() === item_id
        ? DEFAULT_GAME_CONFIG.market_bonus_multiplier
        : 1;
    const prestige_mult = 1 + get_prestige_sell_bonus(this.game_state.get_level());
    return Math.round(base * featured_mult * prestige_mult);
  }

  get_effective_sell_price(crop_id: CropId): number {
    return this.get_effective_item_sell_price(crop_id);
  }

  get_available_stock(item_id: MarketItemId): AvailableStockInfo {
    const total = this.game_state.get_item_amount(item_id);
    return {
      total,
      in_silos: 0,
      in_carry: total,
    };
  }

  sell_item(
    item_id: MarketItemId,
    quantity?: number,
    market_id = "hud_market"
  ): SaleResult {
    const stock = this.get_available_stock(item_id);
    const to_sell =
      quantity === undefined
        ? stock.total
        : Math.min(stock.total, Math.floor(quantity));
    if (to_sell <= 0) {
      return { sold_units: 0, revenue: 0, xp_gained: 0 };
    }

    this.game_state.remove_item(item_id, to_sell);

    const unit_price = this.get_effective_item_sell_price(item_id);
    const revenue = to_sell * unit_price;
    const xp_gained = to_sell * get_market_item_sell_xp(item_id);

    this.game_state.add_money(revenue, `sell_${item_id}`);
    this.game_state.add_xp(xp_gained, `sell_${item_id}`);
    this.event_bus.emit("sale_completed", {
      market_id,
      item_id,
      quantity: to_sell,
      revenue,
    });

    return { sold_units: to_sell, revenue, xp_gained };
  }

  sell_crop(
    crop_id: CropId,
    quantity?: number,
    market_id = "hud_market"
  ): SaleResult {
    return this.sell_item(crop_id, quantity, market_id);
  }

  sell_all_crops(market_id = "hud_market"): SaleResult {
    let sold_units = 0;
    let revenue = 0;
    let xp_gained = 0;
    for (const crop_id of CROP_IDS) {
      const res = this.sell_item(crop_id, undefined, market_id);
      sold_units += res.sold_units;
      revenue += res.revenue;
      xp_gained += res.xp_gained;
    }
    return { sold_units, revenue, xp_gained };
  }

  sell_all_items(market_id = "hud_market"): SaleResult {
    let sold_units = 0;
    let revenue = 0;
    let xp_gained = 0;
    for (const item_id of MARKET_ITEM_IDS) {
      const res = this.sell_item(item_id, undefined, market_id);
      sold_units += res.sold_units;
      revenue += res.revenue;
      xp_gained += res.xp_gained;
    }
    return { sold_units, revenue, xp_gained };
  }
}
