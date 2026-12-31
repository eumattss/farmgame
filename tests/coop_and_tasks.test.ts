import { describe, expect, it } from "vitest";
import { create_game_context } from "../src/core/game_context";
import { BUILDING_CATALOG } from "../src/data/buildings/building_catalog";
import { TaskSystem } from "../src/features/progression/task_system";
import { find_world_path } from "../src/features/world/grid_pathfinder";
import { WorldGrid } from "../src/features/world/world_grid";

function clear_area(grid: WorldGrid, ox: number, oz: number, w: number, h: number): void {
  for (let gx = ox; gx < ox + w; gx += 1) {
    for (let gz = oz; gz < oz + h; gz += 1) {
      while (grid.get_cell(gx, gz)?.occupant?.kind === "obstacle") {
        grid.hit_obstacle(gx, gz);
      }
    }
  }
}

describe("Infrastructure Buildings (Galpões, Garagem 7×5), Pathfinder & TaskSystem", () => {
  it("permite múltiplos Galpões (+3 vagas), Garagem 7×5 com 2 baias transitáveis e Pathfinder desvia de prédios", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    ctx.game_state.add_money(40000, "test");
    ctx.game_state.add_xp(400, "test"); // Nv. 4

    clear_area(grid, 2, -7, 5, 4);
    clear_area(grid, 2, -2, 5, 4);
    expect(grid.place_building(2, -7, "farm_house").ok).toBe(true);
    expect(grid.place_building(2, -2, "farm_house").ok).toBe(true);
    expect(grid.get_total_worker_slots()).toBe(
      BUILDING_CATALOG.farm_house.worker_slots * 2
    );

    // Garagem 7×5 no lote oeste desbloqueado.
    expect(grid.unlock_plot_by_purchase("plot_west").ok).toBe(true);
    clear_area(grid, -22, -7, 7, 5);
    expect(grid.place_building(-22, -7, "garage").ok).toBe(true);
    expect(grid.get_total_vehicle_slots()).toBe(2);

    // 2 baias internas livres e parede traseira/lateral bloqueada.
    const slots = grid.get_garage_parking_slots();
    expect(slots.length).toBe(2);
    expect(grid.is_cell_blocked_for_movement(-22, -7)).toBe(true); // parede traseira/esquerda
    expect(grid.is_cell_blocked_for_movement(-20, -4)).toBe(false); // interior da baia 0!
    expect(grid.is_cell_blocked_for_movement(-17, -4)).toBe(false); // interior da baia 1!

    // Pathfinder A* contorna o Galpão em (2..6, -7..-4) sem atravessar células bloqueadas.
    const path = find_world_path(grid, 1.5, -5.5, 7.5, -5.5, 0);
    expect(path.length).toBeGreaterThanOrEqual(2);
    for (const wp of path) {
      expect(grid.is_cell_blocked_for_movement(Math.floor(wp.x), Math.floor(wp.z))).toBe(false);
    }

    ctx.dispose();
  });

  it("TaskSystem progride via EventBus, paga recompensa no resgate e calcula Patrimônio/Status", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const tasks = new TaskSystem(ctx.event_bus, ctx.game_state, grid);

    const initial_tasks = tasks.get_active_tasks();
    expect(initial_tasks.length).toBe(3);

    ctx.event_bus.emit("crop_harvested", {
      grid_x: 0,
      grid_z: 0,
      crop_id: "lettuce",
      yield_amount: 8,
    });
    const first_task = tasks
      .get_active_tasks()
      .find((t) => t.def.id === "harvest_8")!;
    expect(first_task.completed).toBe(true);

    const money_before = ctx.game_state.get_money();
    const claim = tasks.claim_task("harvest_8");
    expect(claim.ok).toBe(true);
    expect(ctx.game_state.get_money()).toBe(
      money_before + first_task.def.reward_money
    );

    expect(tasks.get_active_tasks().length).toBe(3);
    const status = tasks.get_farm_status();
    expect(status.completed_tasks).toBe(1);
    expect(status.net_worth).toBeGreaterThan(ctx.game_state.get_money());
    expect(status.score).toBeGreaterThan(0);

    tasks.dispose();
    ctx.dispose();
  });
});
