import { describe, expect, it } from "vitest";
import { create_game_context } from "../src/core/game_context";
import { FARMLAND_DEF, WORLD_GRID_CONSTANTS } from "../src/data/world_grid_config";
import { WorldGrid } from "../src/features/world/world_grid";

describe("WorldGrid (28 Lotes 16x16 em grade 7x4, Estrada Sul e Lavoura 5x5)", () => {
  it("inicia com 28 lotes, estrada horizontal no sul, portão sul e talhão 5x5", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);

    expect(grid.get_plots().length).toBe(28);
    expect(grid.get_buildings().length).toBe(1);
    expect(grid.is_roadside_stall_at(0, 14)).toBe(true);
    expect(grid.get_roadside_stall_center()).toEqual({ x: 0, z: 15 });

    // Lote inicial nasce 100% gramado natural (sem lavoura pronta; guiado pelas missões).
    let initial_farmland = 0;
    for (const cell of grid.get_all_cells()) {
      if (cell.surface === "farmland_raw") initial_farmland += 1;
    }
    expect(initial_farmland).toBe(0);
    expect(grid.is_tile_unlocked(0, -7)).toBe(true);

    // Estrada principal horizontal no sul (z = 9..12).
    expect(grid.get_speed_multiplier_at(0.5, 10.5)).toBe(
      WORLD_GRID_CONSTANTS.main_road_speed_multiplier
    );

    // Cercado externo cobre toda a área desbloqueável com folga orgânica e portão sul aberto em x = -2..2.
    const south_fence = grid
      .get_perimeter_fence_segments()
      .filter(
        (s) =>
          s.z1 === WORLD_GRID_CONSTANTS.fence_max_z &&
          s.z2 === WORLD_GRID_CONSTANTS.fence_max_z
      );
    expect(south_fence.length).toBeGreaterThan(20);
    // Garante vão aberto do portão principal (x = -2..2) sem segmento bloqueando.
    expect(
      south_fence.some((s) => s.x1 < 2 && s.x2 > -2)
    ).toBe(false);
    ctx.dispose();
  });

  it("expande a cerca 16x16 via Título de Terra progressivo (só adjacentes) e ara retângulo contínuo", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);

    // Lote distante (não vizinho) não pode ser comprado.
    expect(grid.unlock_plot_by_purchase("plot_far_north").ok).toBe(false);

    const first_deed_cost = grid.get_next_land_deed_cost();
    // Garante saldo para comprar o Título de Terra + arar 12 tiles no teste.
    ctx.game_state.add_money(3000, "test_budget");
    const balance_before = ctx.game_state.get_money();
    // Sem cercas internas dividindo lotes (cerca fica no perímetro externo com folga orgânica).
    const internal_fence = grid
      .get_perimeter_fence_segments()
      .filter((s) => s.x1 === -8 && s.x2 === -8);
    expect(internal_fence.length).toBe(0);

    expect(grid.unlock_plot_by_purchase("plot_west").ok).toBe(true);
    // Próximo Título de Terra fica mais caro conforme a fazenda cresce!
    expect(grid.get_next_land_deed_cost()).toBeGreaterThan(first_deed_cost);

    for (let gx = -18; gx <= -15; gx += 1) {
      for (let gz = -2; gz <= 0; gz += 1) {
        const c = grid.get_cell(gx, gz);
        while (c?.occupant?.kind === "obstacle") grid.hit_obstacle(gx, gz);
      }
    }
    expect(grid.plow_rect(-18, -2, -15, 0).ok).toBe(true);
    expect(ctx.game_state.get_money()).toBe(
      balance_before - first_deed_cost - 12 * FARMLAND_DEF.cost_per_tile
    );
    ctx.dispose();
  });

  it("rotaciona e move edifícios preservando estoque, filtros e baias da Garagem", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);

    ctx.game_state.add_money(50000, "test");
    ctx.game_state.unlock_stage_up_to(8);
    expect(grid.unlock_plot_by_purchase("plot_west").ok).toBe(true);

    for (let gx = -23; gx <= -10; gx += 1) {
      for (let gz = -7; gz <= 5; gz += 1) {
        while (grid.get_cell(gx, gz)?.occupant?.kind === "obstacle") {
          grid.hit_obstacle(gx, gz);
        }
      }
    }

    // Garagem 7×5 rotacionada 90° ocupa 5×7 e abre a frente para +X!
    expect(grid.place_building(-23, -7, "garage", 1).ok).toBe(true);
    const garage = grid
      .get_placed_buildings()
      .find((b) => b.building_id === "garage")!;
    expect(garage.width).toBe(5);
    expect(garage.height).toBe(7);
    expect(garage.rotation).toBe(1);
    expect(grid.is_cell_blocked_for_movement(-23, -4)).toBe(true); // parede traseira (-X)
    expect(grid.is_cell_blocked_for_movement(-19, -4)).toBe(false); // frente aberta (+X)
    const slots = grid.get_garage_parking_slots();
    expect(slots.length).toBe(2);
    expect(slots[0]!.entry_x).toBeGreaterThan(slots[0]!.x);

    // Move e rotaciona o Silo preservando nível de upgrade (sem custo!).
    expect(grid.place_building(-16, -7, "silo", 0).ok).toBe(true);
    expect(grid.upgrade_silo().ok).toBe(true);
    const silo = grid
      .get_placed_buildings()
      .find((b) => b.building_id === "silo")!;

    const money_before = ctx.game_state.get_money();
    expect(grid.move_building(silo.instance_id, -16, 1, 2).ok).toBe(true);
    expect(ctx.game_state.get_money()).toBe(money_before);
    expect(grid.get_placed_building_at(-16, -7)).toBeNull();
    const moved = grid.get_placed_building_at(-15, 2)!;
    expect(moved.instance_id).toBe(silo.instance_id);
    expect(moved.rotation).toBe(2);
    expect(moved.level).toBe(2);

    ctx.dispose();
  });
});
