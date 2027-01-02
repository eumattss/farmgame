import { describe, expect, it } from "vitest";
import { create_game_context } from "../src/core/game_context";
import { MAX_UNLOCK_STAGE } from "../src/data/progression/unlock_stages";
import {
  IMPLEMENT_CATALOG,
  VEHICLE_CATALOG,
} from "../src/data/vehicles/vehicle_catalog";
import { setup_dev_test_farm } from "../src/features/dev/sandbox_farm_preset";
import { FarmingSystem } from "../src/features/farming/farming_system";
import { VehicleSystem } from "../src/features/vehicles/vehicle_system";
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

describe("VehicleSystem — Garagem Única, 1 Veículo por Tipo, Upgrades Nv.2 e Armazenamento Automático", () => {
  it("limita 1 Garagem e 1 veículo de cada tipo; permite upgrade Nv. 1 -> Nv. 2 na Colheitadeira e implementos", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const vehicles = new VehicleSystem(ctx.event_bus, ctx.game_state, grid, farming);

    ctx.game_state.add_money(200000, "test");
    ctx.game_state.unlock_stage_up_to(MAX_UNLOCK_STAGE);

    // Carrinho de golfe único (não ocupa vaga de garagem).
    expect(vehicles.purchase_vehicle("golf_cart").ok).toBe(true);
    expect(vehicles.purchase_vehicle("golf_cart").ok).toBe(false);
    expect(vehicles.purchase_vehicle("tractor").ok).toBe(false);

    // Máximo de 1 Garagem na fazenda!
    expect(grid.unlock_plot_by_purchase("plot_west").ok).toBe(true);
    clear_area(grid, -22, -7, 7, 12);
    expect(grid.place_building(-22, -7, "garage").ok).toBe(true);
    expect(grid.place_building(-22, 0, "garage").ok).toBe(false);

    const t = vehicles.purchase_vehicle("tractor");
    const h = vehicles.purchase_vehicle("harvester");
    expect(t.ok && h.ok).toBe(true);
    expect(vehicles.get_used_garage_slots()).toBe(2);
    expect(vehicles.is_vehicle_parked_in_garage(t.vehicle_id!)).toBe(true);
    expect(vehicles.is_vehicle_parked_in_garage(h.vehicle_id!)).toBe(true);
    // Trator é único (não aceita compra duplicada).
    expect(vehicles.purchase_vehicle("tractor").ok).toBe(false);

    // Upgrade da Colheitadeira: Nv. 1 (3 linhas) -> Nv. 2 (4 linhas), depois bloqueia!
    expect(vehicles.get_vehicle_level("harvester")).toBe(1);
    expect(vehicles.get_vehicle(h.vehicle_id!)?.work_width).toBe(3);
    const harv_up = vehicles.purchase_vehicle("harvester");
    expect(harv_up.ok && harv_up.upgraded).toBe(true);
    expect(vehicles.get_vehicle_level("harvester")).toBe(2);
    expect(vehicles.get_vehicle(h.vehicle_id!)?.work_width).toBe(4);
    expect(vehicles.purchase_vehicle("harvester").ok).toBe(false);

    // Upgrade de todos os implementos: Nv. 1 -> Nv. 2!
    for (const impl_id of ["plow_impl", "seeder_impl", "sprayer_impl"] as const) {
      const def = IMPLEMENT_CATALOG[impl_id];
      expect(vehicles.purchase_implement(impl_id).ok).toBe(true);
      expect(vehicles.get_implement_level(impl_id)).toBe(1);
      expect(vehicles.get_implement_work_width(impl_id)).toBe(def.work_width);

      const up = vehicles.purchase_implement(impl_id);
      expect(up.ok && up.upgraded).toBe(true);
      expect(vehicles.get_implement_level(impl_id)).toBe(2);
      expect(vehicles.get_implement_work_width(impl_id)).toBe(def.work_width_lv2);
      expect(vehicles.purchase_implement(impl_id).ok).toBe(false);
    }

    ctx.dispose();
  });

  it("Trator e Colheitadeira reduzem velocidade quando a ação está ligada vs trânsito livre", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const vehicles = new VehicleSystem(ctx.event_bus, ctx.game_state, grid, farming);

    ctx.game_state.add_money(100000, "test");
    ctx.game_state.unlock_stage_up_to(MAX_UNLOCK_STAGE);
    expect(grid.unlock_plot_by_purchase("plot_west").ok).toBe(true);
    clear_area(grid, -22, -7, 7, 14);
    expect(grid.place_building(-22, -7, "garage").ok).toBe(true);

    const buy = vehicles.purchase_vehicle("tractor");
    expect(buy.ok).toBe(true);
    expect(vehicles.purchase_implement("plow_impl").ok).toBe(true);

    expect(vehicles.enter_vehicle_as_player(buy.vehicle_id!)).toBe(true);
    // Acelera em trânsito livre até velocidade de cruzeiro (~1.6s em pista livre).
    for (let i = 0; i < 16; i += 1) {
      vehicles.step_player_vehicle({ x: 0, z: -1, sprint: false }, 0.1, "hay");
    }
    const free_speed = vehicles.get_player_vehicle()!.speed;
    expect(free_speed).toBeGreaterThan(VEHICLE_CATALOG.tractor.max_speed * 0.9);

    // Liga o implemento: velocidade desacelera suavemente para o limite de operação (sem bater na cerca).
    expect(vehicles.toggle_player_tractor_implement("plow_impl").engaged).toBe(true);
    for (let i = 0; i < 6; i += 1) {
      vehicles.step_player_vehicle({ x: 0, z: -1, sprint: false }, 0.1, "hay");
    }
    const work_speed = vehicles.get_player_vehicle()!.speed;
    expect(work_speed).toBeLessThan(free_speed * 0.85);
    expect(work_speed).toBeCloseTo(
      VEHICLE_CATALOG.tractor.max_speed * VEHICLE_CATALOG.tractor.work_speed_multiplier,
      1
    );

    const exit_pos = vehicles.exit_vehicle_as_player();
    expect(exit_pos).not.toBeNull();
    expect(vehicles.get_player_vehicle()).toBeNull();
    ctx.dispose();
  });

  it("Colheitadeira colhe automaticamente para o armazenamento global (ampliado pelos Silos) em 3 linhas no Nv.1", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const vehicles = new VehicleSystem(ctx.event_bus, ctx.game_state, grid, farming);

    ctx.game_state.add_money(200000, "test");
    ctx.game_state.unlock_stage_up_to(MAX_UNLOCK_STAGE);
    expect(grid.unlock_plot_by_purchase("plot_west").ok).toBe(true);
    clear_area(grid, -22, -7, 7, 12);
    clear_area(grid, 3, -7, 4, 4);
    expect(grid.place_building(-22, -7, "garage").ok).toBe(true);
    // Silo Principal Nv. 1 -> Nv. 2 amplia capacidade global para 350 un!
    expect(grid.place_building(3, -7, "silo").ok).toBe(true);
    expect(grid.upgrade_silo().ok).toBe(true);
    expect(ctx.game_state.get_storage_capacity()).toBe(350);

    const harv = vehicles.purchase_vehicle("harvester");
    expect(harv.ok).toBe(true);
    const harv_spawn = vehicles.get_vehicle(harv.vehicle_id!)!;
    const cx = Math.floor(harv_spawn.x);

    expect(grid.plow_rect(cx - 1, -1, cx + 1, 3).ok).toBe(true);
    farming.rebuild_zones();
    for (let gx = cx - 1; gx <= cx + 1; gx += 1) {
      for (let gz = -1; gz <= 3; gz += 1) {
        farming.perform_tile_action(gx, gz, "prepare");
        farming.perform_tile_action(gx, gz, "plant", "hay");
      }
    }
    farming.mature_all_crops();

    expect(vehicles.enter_vehicle_as_player(harv.vehicle_id!)).toBe(true);
    expect(vehicles.toggle_player_vehicle_work()).toBe(true);

    // Dirige reto para o sul colhendo toda a faixa 3×5 = 15 capins direto pro estoque global!
    for (let i = 0; i < 36; i += 1) {
      vehicles.step_player_vehicle({ x: 0, z: -1, sprint: false }, 0.1, "hay");
    }
    expect(ctx.game_state.get_item_amount("hay")).toBe(15);

    ctx.dispose();
  });

  it("Colisão física veículo×veículo impede que o jogador atravesse outra máquina estacionada", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const vehicles = new VehicleSystem(ctx.event_bus, ctx.game_state, grid, farming);

    ctx.game_state.add_money(200000, "test");
    ctx.game_state.unlock_stage_up_to(MAX_UNLOCK_STAGE);
    expect(grid.unlock_plot_by_purchase("plot_west").ok).toBe(true);
    clear_area(grid, -22, -7, 7, 5);
    expect(grid.place_building(-22, -7, "garage").ok).toBe(true);

    const tractor = vehicles.purchase_vehicle("tractor");
    const harvester = vehicles.purchase_vehicle("harvester");
    expect(tractor.ok && harvester.ok).toBe(true);

    expect(vehicles.enter_vehicle_as_player(tractor.vehicle_id!)).toBe(true);
    for (let i = 0; i < 40; i += 1) {
      vehicles.step_player_vehicle({ x: -1, z: -1, sprint: false }, 0.1, "hay");
      const t_now = vehicles.get_vehicle(tractor.vehicle_id!)!;
      const h_now = vehicles.get_vehicle(harvester.vehicle_id!)!;
      expect(Math.hypot(t_now.x - h_now.x, t_now.z - h_now.z)).toBeGreaterThanOrEqual(1.65);
    }

    ctx.dispose();
  });

  it("Fazenda Teste (DEV) monta 4 lotes, 1 garagem única, 2 galpões, 2 campos 10×10, frota livre e 2 Peões Rurais", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const farming = new FarmingSystem(ctx.event_bus, ctx.game_state, grid);
    const vehicles = new VehicleSystem(ctx.event_bus, ctx.game_state, grid, farming);
    const workers = new WorkerSystem(ctx.event_bus, ctx.game_state, grid, farming);

    setup_dev_test_farm(ctx.game_state, grid, farming, vehicles, workers);

    expect(ctx.game_state.get_unlocked_plot_count()).toBe(4);
    expect(ctx.game_state.get_level()).toBe(7);
    expect(ctx.game_state.get_money()).toBe(100_000);
    expect(
      grid.get_placed_buildings().filter((b) => b.building_id === "garage").length
    ).toBe(1);
    expect(
      grid.get_placed_buildings().filter((b) => b.building_id === "farm_house").length
    ).toBe(2);
    expect(farming.get_all_zone_summaries().filter((z) => z.total_tiles >= 100).length).toBe(2);
    expect(vehicles.get_vehicles().length).toBe(3);
    expect(vehicles.get_vehicles().every((v) => v.driver === "none")).toBe(true);
    expect(workers.get_worker_count()).toBe(2);
    expect(workers.get_workers().every((w) => w.role === "farmhand")).toBe(true);

    workers.dispose();
    ctx.dispose();
  });
});
