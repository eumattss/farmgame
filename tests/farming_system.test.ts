import { describe, expect, it } from "vitest";
import { create_game_context } from "../src/core/game_context";
import { CROP_CATALOG } from "../src/data/crops/crop_catalog";
import { FarmingSystem } from "../src/features/farming/farming_system";
import { WorldGrid } from "../src/features/world/world_grid";

describe("FarmingSystem (Bloco por Bloco 1x1 + Lavoura nasce não arada)", () => {
  it("inicia lavoura não arada, exige Preparar antes de Semear e fecha o ciclo completo 1x1", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);

    // Lote inicial nasce 100% gramado; no Nv. 1 há proteção anti-softlock de até 16 m² (4×4).
    for (let gx = -3; gx <= 1; gx += 1) {
      for (let gz = -3; gz <= 1; gz += 1) {
        while (grid.get_cell(gx, gz)?.occupant?.kind === "obstacle") {
          grid.hit_obstacle(gx, gz);
        }
      }
    }
    expect(grid.plow_rect(-3, -3, 1, 1).ok).toBe(false); // 25 m² bloqueado no Nv. 1!
    expect(grid.plow_rect(-3, -2, -1, 0).ok).toBe(true); // 3×3 = 9 m² liberado!
    farming.rebuild_zones();
    expect(grid.get_cell(-3, 0)?.surface).toBe("farmland_raw");
    expect(farming.get_zone_at(-3, 0)?.raw_count).toBe(9);
    expect(farming.apply_field_upgrade_rect(-3, 0, -3, 0, "sprinkler_1").ok).toBe(true);

    // Preparar sobre grama virgem fora do talhão NÃO cria nova lavoura.
    expect(farming.perform_tile_action(5, -6, "prepare").action).toBe("none");
    expect(grid.get_cell(5, -6)?.surface).toBe("grass");

    // Tentar semear em terra não arada avisa needs_prepare.
    const blocked = farming.perform_tile_action(-3, 0, "plant");
    expect(blocked.action).toBe("none");
    expect(blocked.needs_prepare).toBe(true);

    // 1. Preparar bloco (-3, 0) gratuitamente -> vira farmland (arada).
    const start_money = ctx.game_state.get_money();
    expect(farming.perform_tile_action(-3, 0, "prepare").action).toBe("prepare");
    expect(grid.get_cell(-3, 0)?.surface).toBe("farmland");
    expect(ctx.game_state.get_money()).toBe(start_money);

    // 2. Semear bloco (-3, 0) -> planta Capim (cultura inicial Estágio 1).
    const planted = farming.perform_tile_action(-3, 0, "plant");
    expect(planted.action).toBe("plant");
    expect(planted.crop_id).toBe("hay");
    expect(ctx.game_state.get_money()).toBe(
      start_money - CROP_CATALOG.hay.seed_cost
    );

    // Com irrigador instalado em (-3, 0), Capim (70s) cresce automaticamente!
    // 3. Adubar bloco (-3, 0) na roleta (3) aplica 2× rendimento.
    expect(farming.perform_tile_action(-3, 0, "fertilize").action).toBe("fertilize");
    farming.tick(75);
    expect(farming.get_crop_at(-3, 0)?.ready).toBe(true);

    // 4. Colher bloco (-3, 0) -> credita 2 un (adubado) e volta o solo para farmland_raw!
    expect(farming.perform_tile_action(-3, 0, "harvest").action).toBe("harvest");
    expect(ctx.game_state.get_item_amount("hay")).toBe(2);
    expect(grid.get_cell(-3, 0)?.surface).toBe("farmland_raw");

    // 5. Campo novo SEM irrigador não cresce até instalar Irrigador Automático.
    expect(grid.plow_rect(4, 2, 5, 3).ok).toBe(true);
    farming.rebuild_zones();
    farming.perform_tile_action(4, 2, "prepare");
    const dry_plant = farming.perform_tile_action(4, 2, "plant", "hay");
    expect(dry_plant.action).toBe("plant");
    expect(dry_plant.needs_sprinkler).toBe(true);
    farming.tick(60);
    expect(farming.get_crop_at(4, 2)?.growth).toBe(0);

    // Ao instalar irrigador, passa a crescer normalmente.
    expect(farming.apply_field_upgrade_rect(4, 2, 4, 2, "sprinkler_1").ok).toBe(true);
    farming.tick(75);
    expect(farming.get_crop_at(4, 2)?.ready).toBe(true);
    ctx.dispose();
  });

  it("respeita culturas distintas por talhão ao semear 1x1", () => {
    const ctx = create_game_context();
    ctx.game_state.unlock_stage_up_to(2); // Desbloqueia Milho!
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    expect(grid.plow_rect(-3, -1, -2, 0).ok).toBe(true);
    expect(grid.plow_rect(4, 2, 5, 3).ok).toBe(true);
    expect(grid.get_cell(4, 2)?.surface).toBe("farmland_raw");

    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const zone2 = farming.get_zone_at(4, 2);
    expect(zone2).not.toBeNull();
    if (zone2) farming.set_zone_crop(zone2.id, "corn");

    farming.perform_tile_action(-3, 0, "prepare");
    farming.perform_tile_action(4, 2, "prepare");

    expect(farming.perform_tile_action(-3, 0, "plant").crop_id).toBe("hay");
    expect(farming.perform_tile_action(4, 2, "plant").crop_id).toBe("corn");
    ctx.dispose();
  });
});
