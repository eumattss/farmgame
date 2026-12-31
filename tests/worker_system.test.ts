import { describe, expect, it } from "vitest";
import { create_game_context } from "../src/core/game_context";
import { WORKER_ROLE_CATALOG } from "../src/data/workers/worker_catalog";
import { FarmingSystem } from "../src/features/farming/farming_system";
import { WorkerSystem } from "../src/features/workers/worker_system";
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

describe("WorkerSystem — Trabalhadores por Galpão (até 3 casas · 2 por casa)", () => {
  it("exige Galpão (máx. 3 casas · 2 vagas/casa), vincula trabalhador ao galpão e debita salário diário", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const workers = new WorkerSystem(ctx.event_bus, ctx.game_state, grid, farming);

    ctx.game_state.add_money(30000, "test");
    ctx.game_state.add_xp(450, "test"); // Nv. 4

    expect(workers.hire_worker("farmhand").ok).toBe(false);

    clear_area(grid, 2, -7, 5, 4);
    expect(grid.place_building(2, -7, "farm_house").ok).toBe(true);
    const house1 = grid
      .get_placed_buildings()
      .find((b) => b.building_id === "farm_house")!;

    // Cada Galpão comporta 2 trabalhadores vinculados a ele.
    const w1 = workers.hire_worker("farmhand", house1.instance_id);
    const w2 = workers.hire_worker("farmhand", house1.instance_id);
    expect(w1.ok && w2.ok).toBe(true);
    expect(workers.get_worker_count()).toBe(2);
    expect(workers.get_workers_for_house(house1.instance_id).length).toBe(2);
    expect(workers.hire_worker("farmhand", house1.instance_id).ok).toBe(false);

    const expected_wage = WORKER_ROLE_CATALOG.farmhand.daily_wage * 2;
    const before_day = ctx.game_state.get_money();
    ctx.event_bus.emit("day_passed", { day: 2 });
    expect(ctx.game_state.get_money()).toBe(before_day - expected_wage);

    // Máximo de 3 Galpões na fazenda (4º é bloqueado).
    expect(grid.unlock_plot_by_purchase("plot_west").ok).toBe(true);
    clear_area(grid, -23, -7, 14, 10);
    expect(grid.place_building(-23, -7, "farm_house").ok).toBe(true);
    expect(grid.place_building(-17, -7, "farm_house").ok).toBe(true);
    expect(grid.place_building(-23, -2, "farm_house").ok).toBe(false);

    workers.dispose();
    ctx.dispose();
  });

  it("Peão Rural obedece Fases do Campo: não colhe antes de 100% pronto, respeita trava de Silo e entrega", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const workers = new WorkerSystem(ctx.event_bus, ctx.game_state, grid, farming);

    ctx.game_state.add_money(20000, "test");
    clear_area(grid, 2, -7, 5, 4);
    clear_area(grid, 3, -2, 4, 4);
    expect(grid.place_building(2, -7, "farm_house").ok).toBe(true);
    expect(grid.place_building(3, -2, "silo").ok).toBe(true);

    const bin = grid
      .get_placed_buildings()
      .find((b) => b.building_id === "silo")!;
    expect(grid.set_silo_locked_crop(bin.instance_id, "corn").ok).toBe(true);
    expect(grid.deposit_into_silo(bin.instance_id, "lettuce", 2).deposited).toBe(0);
    expect(grid.set_silo_locked_crop(bin.instance_id, null).ok).toBe(true);

    farming.perform_tile_action(-3, -3, "prepare");
    farming.perform_tile_action(-3, -3, "plant", "lettuce");
    farming.tick(95);
    farming.perform_tile_action(-2, -3, "prepare");
    farming.perform_tile_action(-2, -3, "plant", "lettuce");

    expect(farming.get_zone_at(-3, -3)?.phase).toBe("growing");

    const hired = workers.hire_worker("farmhand");
    expect(hired.ok).toBe(true);
    workers.toggle_worker_auto_plant(hired.worker_id!);

    for (let step = 0; step < 40; step += 1) {
      workers.tick(0.25);
    }
    expect(farming.get_crop_at(-3, -3)?.ready).toBe(true);

    farming.mature_all_crops();
    expect(farming.get_zone_at(-3, -3)?.phase).toBe("harvesting");

    for (let step = 0; step < 360; step += 1) {
      workers.tick(0.25);
    }

    expect(ctx.game_state.get_item_amount("lettuce")).toBe(2);
    let raw_left = 0;
    for (const cell of grid.get_all_cells()) {
      if (cell.surface === "farmland_raw") raw_left += 1;
    }
    expect(raw_left).toBe(0);

    workers.dispose();
    ctx.dispose();
  });
});
