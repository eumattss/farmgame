import { describe, expect, it } from "vitest";
import { create_game_context } from "../src/core/game_context";
import { CROP_CATALOG } from "../src/data/crops/crop_catalog";
import {
  CROP_SELL_XP_REWARDS,
  get_level_up_cash_reward,
  get_total_xp_for_level,
  OBSTACLE_XP_REWARDS,
  WEEKLY_FARM_TIERS,
} from "../src/data/progression/progression_config";
import { MarketSaleSystem } from "../src/features/economy/market_sale_system";
import { FarmingSystem } from "../src/features/farming/farming_system";
import { WorldGrid } from "../src/features/world/world_grid";

describe("XP Global Permanente, Temporada Semanal, Desbloqueios por Estágio & Venda", () => {
  it("concede XP permanente e semanal, desbloqueia Milho no Estágio 2, sobe nível infinito e reseta temporada semanal", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const market = new MarketSaleSystem(ctx.event_bus, ctx.game_state);

    let level_up_events = 0;
    let weekly_rank_events = 0;
    ctx.event_bus.on("level_up", () => {
      level_up_events += 1;
    });
    ctx.event_bus.on("weekly_rank_up", () => {
      weekly_rank_events += 1;
    });

    // No Estágio 1, Milho (Estágio 2) está bloqueado para plantio.
    while (grid.get_cell(-3, 0)?.occupant?.kind === "obstacle") {
      grid.hit_obstacle(-3, 0);
    }
    expect(grid.plow_rect(-3, 0, -3, 0).ok).toBe(true);
    farming.rebuild_zones();
    farming.perform_tile_action(-3, 0, "prepare");
    const locked_corn = farming.perform_tile_action(-3, 0, "plant", "corn");
    expect(locked_corn.action).toBe("none");
    expect(locked_corn.locked_level).toBe(2);

    // 1. Remover um entulho no lote inicial concede XP permanente e semanal.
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
    expect(ctx.game_state.get_weekly_status().weekly_xp).toBe(cleared_obs_xp);

    // 2. Vender 160 unidades de Capim (em destaque +15% no Dia 1) sobe p/ Nv. 2 e paga bônus de nível!
    ctx.game_state.add_item("hay", 160);
    const money_before = ctx.game_state.get_money();
    const sale = market.sell_all_crops();

    expect(sale.sold_units).toBe(160);
    expect(sale.revenue).toBe(160 * market.get_effective_sell_price("hay"));
    expect(market.get_effective_sell_price("hay")).toBeGreaterThan(
      CROP_CATALOG.hay.base_sell_price
    );
    expect(sale.xp_gained).toBe(160 * CROP_SELL_XP_REWARDS.hay);
    expect(ctx.game_state.get_money()).toBe(
      money_before + sale.revenue + get_level_up_cash_reward(2)
    );
    expect(ctx.game_state.get_item_amount("hay")).toBe(0);
    expect(ctx.game_state.get_level()).toBeGreaterThanOrEqual(2);
    expect(level_up_events).toBeGreaterThanOrEqual(1);

    // 3. Mesmo no Nv. 2, Milho só libera ao avançar para o Estágio 2 (missão)!
    expect(farming.perform_tile_action(-3, 0, "plant", "corn").action).toBe("none");
    expect(ctx.game_state.unlock_stage_up_to(2)).toBe(true);
    const planted_corn = farming.perform_tile_action(-3, 0, "plant", "corn");
    expect(planted_corn.action).toBe("plant");
    expect(planted_corn.crop_id).toBe("corn");

    // 4. Temporada Semanal + Nível Global Infinito: ao ganhar muito XP, sobe ambos e o reset semanal preserva o Nível Global!
    const lv17_xp = get_total_xp_for_level(17);
    ctx.game_state.add_xp(lv17_xp - ctx.game_state.get_xp(), "test_infinite");
    expect(ctx.game_state.get_level()).toBe(17);
    expect(market.get_prestige_bonus_pct()).toBe(12);
    expect(weekly_rank_events).toBeGreaterThanOrEqual(1);
    expect(ctx.game_state.get_weekly_status().current_tier.title).toBe(
      WEEKLY_FARM_TIERS[WEEKLY_FARM_TIERS.length - 1]!.title
    );

    const reset_info = ctx.game_state.reset_weekly_season();
    expect(reset_info.week_number).toBe(2);
    expect(ctx.game_state.get_weekly_status().weekly_xp).toBe(0);
    expect(ctx.game_state.get_weekly_status().badges_earned.length).toBe(1);
    // Nível Global Permanente nunca reseta!
    expect(ctx.game_state.get_level()).toBe(17);

    ctx.dispose();
  });
});
