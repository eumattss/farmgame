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

  it("TaskSystem guia o início passo a passo (lavoura -> irrigadores -> ... -> venda) e libera missões intermediárias", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const tasks = new TaskSystem(ctx.event_bus, ctx.game_state, grid);

    // 1. Trilha guiada inicia com 1 passo focado: criar lavoura (9 m²).
    const initial_tasks = tasks.get_active_tasks();
    expect(initial_tasks.length).toBe(1);
    expect(initial_tasks[0]!.def.id).toBe("guide_farmland");
    expect(tasks.is_in_guide_phase()).toBe(true);

    ctx.event_bus.emit("farmland_created", { count: 9 });
    expect(tasks.get_active_tasks()[0]!.completed).toBe(true);
    const money_before = ctx.game_state.get_money();
    const claim = tasks.claim_task("guide_farmland");
    expect(claim.ok).toBe(true);
    expect(ctx.game_state.get_money()).toBe(
      money_before + initial_tasks[0]!.def.reward_money
    );

    // 2. Próximo passo automático: instalar irrigadores -> arar -> plantar -> limpar -> silo -> colher -> vender.
    expect(tasks.get_active_tasks()[0]!.def.id).toBe("guide_sprinklers");
    ctx.event_bus.emit("sprinkler_installed", { count: 9 });
    expect(tasks.claim_task("guide_sprinklers").ok).toBe(true);

    expect(tasks.get_active_tasks()[0]!.def.id).toBe("guide_prepare");
    for (let i = 0; i < 9; i += 1) ctx.event_bus.emit("soil_prepared", { gx: i, gz: 0 });
    expect(tasks.claim_task("guide_prepare").ok).toBe(true);

    expect(tasks.get_active_tasks()[0]!.def.id).toBe("guide_plant");
    for (let i = 0; i < 9; i += 1) {
      ctx.event_bus.emit("crop_planted", { grid_x: i, grid_z: 0, crop_id: "lettuce" });
    }
    expect(tasks.claim_task("guide_plant").ok).toBe(true);

    expect(tasks.get_active_tasks()[0]!.def.id).toBe("guide_clear");
    for (let i = 0; i < 3; i += 1) {
      ctx.event_bus.emit("obstacle_cleared", {
        gx: i,
        gz: 0,
        obstacle_id: "bush",
        reward_item: "",
        reward_amount: 0,
      });
    }
    expect(tasks.claim_task("guide_clear").ok).toBe(true);

    expect(tasks.get_active_tasks()[0]!.def.id).toBe("guide_silo");
    ctx.event_bus.emit("building_placed", { grid_x: 3, grid_z: -4, building_id: "silo" });
    expect(tasks.claim_task("guide_silo").ok).toBe(true);

    expect(tasks.get_active_tasks()[0]!.def.id).toBe("guide_harvest");
    ctx.event_bus.emit("crop_harvested", {
      grid_x: 0,
      grid_z: 0,
      crop_id: "lettuce",
      yield_amount: 6,
    });
    expect(tasks.claim_task("guide_harvest").ok).toBe(true);

    expect(tasks.get_active_tasks()[0]!.def.id).toBe("guide_sell");
    ctx.event_bus.emit("sale_completed", {
      market_id: "roadside_stall",
      item_id: "lettuce",
      quantity: 6,
      revenue: 210,
    });
    expect(tasks.claim_task("guide_sell").ok).toBe(true);

    // 3. Após concluir o guia, entram até 3 missões intermediárias simultâneas!
    expect(tasks.is_in_guide_phase()).toBe(false);
    expect(tasks.get_active_tasks().length).toBe(3);

    const status = tasks.get_farm_status();
    expect(status.completed_tasks).toBe(8);
    expect(status.net_worth).toBeGreaterThan(ctx.game_state.get_money());
    expect(status.score).toBeGreaterThan(0);

    tasks.dispose();
    ctx.dispose();
  });
});
