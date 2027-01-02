import { describe, expect, it } from "vitest";
import { create_game_context } from "../src/core/game_context";
import {
  BUILD_SHOP_CATEGORIES,
  BUILD_SHOP_ITEMS,
} from "../src/data/buildings/build_shop_catalog";
import {
  BUILDING_CATALOG,
  SILO_UPGRADE_LEVELS,
} from "../src/data/buildings/building_catalog";
import { DEFAULT_GAME_CONFIG } from "../src/data/game_config";
import { MAX_UNLOCK_STAGE } from "../src/data/progression/unlock_stages";
import { MarketSaleSystem } from "../src/features/economy/market_sale_system";
import { FarmingSystem } from "../src/features/farming/farming_system";
import { WorldGrid } from "../src/features/world/world_grid";

describe("Silo Principal Único (4×4) com Upgrades Nv. 1 -> Nv. 5 & Armazenamento Global Automático", () => {
  it("amplia capacidade global ao construir e melhorar o Silo, impede 2º Silo e protege demolição com estoque", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const market = new MarketSaleSystem(ctx.event_bus, ctx.game_state, grid);

    // Capacidade base inicial (20 un).
    expect(ctx.game_state.get_storage_capacity()).toBe(
      DEFAULT_GAME_CONFIG.base_storage_capacity
    );

    // Cria lavoura + irrigador em (-3, 0) e colhe respeitando limite global.
    while (grid.get_cell(-3, 0)?.occupant?.kind === "obstacle") {
      grid.hit_obstacle(-3, 0);
    }
    expect(grid.plow_rect(-3, 0, -3, 0).ok).toBe(true);
    farming.rebuild_zones();
    expect(farming.apply_field_upgrade_rect(-3, 0, -3, 0, "sprinkler_1").ok).toBe(true);
    farming.perform_tile_action(-3, 0, "prepare");
    farming.perform_tile_action(-3, 0, "plant", "hay");
    farming.tick(75);

    ctx.game_state.add_item("hay", DEFAULT_GAME_CONFIG.base_storage_capacity);
    const blocked = farming.perform_tile_action(-3, 0, "harvest");
    expect(blocked.action).toBe("none");
    expect(blocked.storage_full).toBe(true);

    // Silo Nv. 1 desbloqueia no Estágio 2 (após 1ª venda de Capim).
    ctx.game_state.unlock_stage_up_to(2);

    // Constrói Silo Principal (Nv. 1 · 4×4 · +100 -> 120 un total) em (3, -4).
    for (let gx = 3; gx <= 6; gx += 1) {
      for (let gz = -4; gz <= -1; gz += 1) {
        while (grid.get_cell(gx, gz)?.occupant?.kind === "obstacle") {
          grid.hit_obstacle(gx, gz);
        }
      }
    }
    expect(grid.place_building(3, -4, "silo").ok).toBe(true);
    expect(grid.get_silo_level()).toBe(1);
    expect(ctx.game_state.get_storage_capacity()).toBe(
      DEFAULT_GAME_CONFIG.base_storage_capacity + SILO_UPGRADE_LEVELS[0]!.storage_bonus
    );

    // Limite de 1 Silo único na fazenda (não permite construir outro).
    expect(grid.place_building(3, 1, "silo").ok).toBe(false);

    // Agora consegue colher normalmente e encher acima da base!
    expect(farming.perform_tile_action(-3, 0, "harvest").action).toBe("harvest");
    expect(ctx.game_state.get_item_amount("hay")).toBe(21);

    // Não permite demolir o Silo enquanto o estoque excede a capacidade base (21 > 20).
    expect(grid.clear_or_remove_in_build_mode(3, -4).ok).toBe(false);

    // Vender esvazia o estoque e permite demolir com reembolso de 50%.
    const sale = market.sell_crop("hay");
    expect(sale.sold_units).toBe(21);
    const money_before = ctx.game_state.get_money();
    expect(grid.clear_or_remove_in_build_mode(3, -4).ok).toBe(true);
    expect(ctx.game_state.get_money()).toBe(
      money_before + Math.floor(BUILDING_CATALOG.silo.cost * 0.5)
    );
    expect(grid.get_silo_level()).toBe(0);
    expect(ctx.game_state.get_storage_capacity()).toBe(
      DEFAULT_GAME_CONFIG.base_storage_capacity
    );
    ctx.dispose();
  });

  it("evolui o Silo do Nv. 1 até Nv. 5 respeitando desbloqueio por nível e integridade do catálogo da loja", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    ctx.game_state.add_money(80000, "test_budget");

    for (let gx = 3; gx <= 6; gx += 1) {
      for (let gz = -4; gz <= -1; gz += 1) {
        while (grid.get_cell(gx, gz)?.occupant?.kind === "obstacle") {
          grid.hit_obstacle(gx, gz);
        }
      }
    }
    ctx.game_state.unlock_stage_up_to(2);
    expect(grid.place_building(3, -4, "silo").ok).toBe(true);

    // Nv. 1 -> Nv. 2 exige Estágio 3 (350 un total).
    expect(grid.upgrade_silo().ok).toBe(false);
    ctx.game_state.unlock_stage_up_to(3);
    expect(grid.upgrade_silo().ok).toBe(true);
    expect(grid.get_silo_level()).toBe(2);
    expect(ctx.game_state.get_storage_capacity()).toBe(350);

    // Nv. 2 -> Nv. 3 exige Estágio 6 (1.000 un total).
    expect(grid.upgrade_silo().ok).toBe(false);
    ctx.game_state.unlock_stage_up_to(6);
    expect(grid.upgrade_silo().ok).toBe(true);
    expect(grid.get_silo_level()).toBe(3);
    expect(ctx.game_state.get_storage_capacity()).toBe(1000);

    // Nv. 3 -> Nv. 4 exige Estágio 7 (2.600 un); Nv. 4 -> Nv. 5 exige Estágio 8 (6.000 un).
    expect(grid.upgrade_silo().ok).toBe(false);
    ctx.game_state.unlock_stage_up_to(MAX_UNLOCK_STAGE);
    expect(grid.upgrade_silo().ok).toBe(true);
    expect(grid.get_silo_level()).toBe(4);
    expect(ctx.game_state.get_storage_capacity()).toBe(2600);

    expect(grid.upgrade_silo().ok).toBe(true);
    expect(grid.get_silo_level()).toBe(5);
    expect(ctx.game_state.get_storage_capacity()).toBe(6000);

    // Nv. 5 é máximo.
    expect(grid.upgrade_silo().ok).toBe(false);

    const cat_map = new Map(
      BUILD_SHOP_CATEGORIES.map((c) => [
        c.id,
        new Set(c.subcategories.map((s) => s.id)),
      ])
    );
    expect(Array.from(cat_map.keys())).toEqual([
      "agriculture",
      "buildings",
      "fleet",
      "decor",
    ]);
    for (const item of BUILD_SHOP_ITEMS) {
      const subs = cat_map.get(item.category);
      expect(subs).toBeDefined();
      expect(subs!.has(item.subcategory)).toBe(true);
    }

    ctx.dispose();
  });
});
