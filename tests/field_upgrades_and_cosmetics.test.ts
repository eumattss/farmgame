import { describe, expect, it } from "vitest";
import { create_game_context } from "../src/core/game_context";
import { BUILDING_CATALOG } from "../src/data/buildings/building_catalog";
import { CROP_CATALOG } from "../src/data/crops/crop_catalog";
import { FIELD_UPGRADE_CATALOG } from "../src/data/crops/field_upgrades_catalog";
import { FarmingSystem } from "../src/features/farming/farming_system";
import { WorldGrid } from "../src/features/world/world_grid";

describe("Field Upgrades (Irrigador Automático + Adubo 2×) & Farm Cosmetics", () => {
  it("Irrigador Automático mantém solo úmido, Adubo dobra colheita (2×) e solo volta para farmland_raw", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);

    // Cria um novo campo 2×2 em (4..5, 2..3) (sem irrigador inicial) e planta Alface em (4, 2) e (5, 2).
    expect(grid.plow_rect(4, 2, 5, 3).ok).toBe(true);
    farming.rebuild_zones();
    farming.perform_tile_action(4, 2, "prepare");
    farming.perform_tile_action(5, 2, "prepare");
    farming.perform_tile_action(4, 2, "plant", "lettuce");
    farming.perform_tile_action(5, 2, "plant", "lettuce");

    // 1. Irrigador Automático (nível único) em (4..5, 2).
    const sp1 = farming.apply_field_upgrade_rect(4, 2, 5, 2, "sprinkler_1");
    expect(sp1.ok).toBe(true);
    expect(sp1.total_cost).toBe(2 * FIELD_UPGRADE_CATALOG.sprinkler_1.cost_per_tile);
    expect(farming.get_sprinkler_level(4, 2)).toBe(1);

    // 2. Adubo via ação direta da roleta em (4, 2) e (5, 2).
    const before_fert = ctx.game_state.get_money();
    expect(farming.perform_tile_action(4, 2, "fertilize").action).toBe("fertilize");
    expect(farming.perform_tile_action(5, 2, "fertilize").action).toBe("fertilize");
    expect(ctx.game_state.get_money()).toBe(
      before_fert - 2 * FIELD_UPGRADE_CATALOG.fertilizer.cost_per_tile
    );

    // 3. Com Irrigador Automático, Alface (90s) amadurece automaticamente.
    farming.tick(91);
    expect(farming.get_crop_at(4, 2)?.ready).toBe(true);
    expect(farming.get_crop_at(5, 2)?.ready).toBe(true);

    // 4. Colher adubado rende 2 unidades (2×) e solo volta para "farmland_raw".
    const h1 = farming.perform_tile_action(4, 2, "harvest");
    expect(h1.action).toBe("harvest");
    expect(ctx.game_state.get_item_amount("lettuce")).toBe(2);
    expect(grid.get_cell(4, 2)?.surface).toBe("farmland_raw");

    // 5. Ordem progressiva das 4 culturas: Alface (1) -> Milho (2) -> Trigo (3) -> Soja (4).
    expect(CROP_CATALOG.lettuce.unlock_level).toBe(1);
    expect(CROP_CATALOG.corn.unlock_level).toBe(2);
    expect(CROP_CATALOG.wheat.unlock_level).toBe(3);
    expect(CROP_CATALOG.soy.unlock_level).toBe(4);

    ctx.dispose();
  });

  it("permite posicionar cosméticos da categoria Decorar com colisão correta e reembolso", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);

    expect(grid.place_building(4, 0, "flower_bed").ok).toBe(true);
    expect(BUILDING_CATALOG.flower_bed.blocks_movement).toBe(false);
    expect(
      grid
        .get_colliders_near(4.5, 0.5, 1)
        .some((c) => Math.abs(c.x - 4.5) < 0.1 && Math.abs(c.z - 0.5) < 0.1)
    ).toBe(false);

    expect(grid.place_building(5, 0, "garden_lamp").ok).toBe(true);
    expect(
      grid
        .get_colliders_near(5.5, 0.5, 1)
        .some((c) => Math.abs(c.x - 5.5) < 0.1 && Math.abs(c.z - 0.5) < 0.1)
    ).toBe(true);

    const before_demo = ctx.game_state.get_money();
    expect(grid.clear_or_remove_in_build_mode(5, 0).ok).toBe(true);
    expect(ctx.game_state.get_money()).toBe(
      before_demo + Math.floor(BUILDING_CATALOG.garden_lamp.cost * 0.5)
    );
    ctx.dispose();
  });
});
