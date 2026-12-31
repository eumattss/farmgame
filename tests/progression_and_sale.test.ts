import { describe, expect, it } from "vitest";
import { create_game_context } from "../src/core/game_context";
import { CROP_CATALOG } from "../src/data/crops/crop_catalog";
import {
  CROP_SELL_XP_REWARDS,
  OBSTACLE_XP_REWARDS,
} from "../src/data/progression/progression_config";
import { MarketSaleSystem } from "../src/features/economy/market_sale_system";
import { FarmingSystem } from "../src/features/farming/farming_system";
import { WorldGrid } from "../src/features/world/world_grid";

describe("XP Progression, Level Unlocks & Roadside Stall Sale", () => {
  it("concede XP ao remover entulho e ao vender colheita, subindo de nível e desbloqueando sementes", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const market = new MarketSaleSystem(ctx.event_bus, ctx.game_state);

    let level_up_events = 0;
    ctx.event_bus.on("level_up", () => {
      level_up_events += 1;
    });

    // No Nível 1, Milho (Nv. 2) está bloqueado para plantio.
    while (grid.get_cell(-3, 0)?.occupant?.kind === "obstacle") {
      grid.hit_obstacle(-3, 0);
    }
    expect(grid.plow_rect(-3, 0, -3, 0).ok).toBe(true);
    farming.rebuild_zones();
    farming.perform_tile_action(-3, 0, "prepare");
    const locked_corn = farming.perform_tile_action(-3, 0, "plant", "corn");
    expect(locked_corn.action).toBe("none");
    expect(locked_corn.locked_level).toBe(2);

    // 1. Remover um entulho no lote inicial concede XP.
    let cleared_obs_xp = 0;
    for (const cell of grid.get_all_cells()) {
      if (
        cell.occupant?.kind === "obstacle" &&
        grid.is_tile_unlocked(cell.gx, cell.gz)
      ) {
        const obs_id = cell.occupant.obstacle_id;
        const res = grid.clear_or_remove_in_build_mode(cell.gx, cell.gz);
        expect(res.ok).toBe(true);
        cleared_obs_xp = OBSTACLE_XP_REWARDS[obs_id];
        break;
      }
    }
    expect(cleared_obs_xp).toBeGreaterThan(0);
    expect(ctx.game_state.get_xp()).toBe(cleared_obs_xp);

    // 2. Vender 20 unidades de alface (em destaque +15% no Dia 1) concede $ e XP e sobe para Nível 2!
    ctx.game_state.add_item("lettuce", 20);
    const money_before = ctx.game_state.get_money();
    const sale = market.sell_all_crops();

    expect(sale.sold_units).toBe(20);
    expect(sale.revenue).toBe(20 * market.get_effective_sell_price("lettuce"));
    expect(market.get_effective_sell_price("lettuce")).toBeGreaterThan(
      CROP_CATALOG.lettuce.base_sell_price
    );
    expect(sale.xp_gained).toBe(20 * CROP_SELL_XP_REWARDS.lettuce);
    expect(ctx.game_state.get_money()).toBe(money_before + sale.revenue);
    expect(ctx.game_state.get_item_amount("lettuce")).toBe(0);
    expect(ctx.game_state.get_level()).toBeGreaterThanOrEqual(2);
    expect(level_up_events).toBeGreaterThanOrEqual(1);

    // 3. Agora no Nível 2, Milho pode ser plantado automaticamente comprando a semente!
    const planted_corn = farming.perform_tile_action(-3, 0, "plant", "corn");
    expect(planted_corn.action).toBe("plant");
    expect(planted_corn.crop_id).toBe("corn");

    ctx.dispose();
  });
});
