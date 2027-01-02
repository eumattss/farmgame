import type { GameState } from "../../core/game_state";
import { get_total_xp_for_level } from "../../data/progression/progression_config";
import { MAX_UNLOCK_STAGE } from "../../data/progression/unlock_stages";
import type { FarmingSystem } from "../farming/farming_system";
import type { VehicleSystem } from "../vehicles/vehicle_system";
import type { WorkerSystem } from "../workers/worker_system";
import type { WorldGrid } from "../world/world_grid";

function clear_rect(
  world_grid: WorldGrid,
  min_x: number,
  min_z: number,
  max_x: number,
  max_z: number
): void {
  for (let gx = min_x; gx <= max_x; gx += 1) {
    for (let gz = min_z; gz <= max_z; gz += 1) {
      while (world_grid.get_cell(gx, gz)?.occupant?.kind === "obstacle") {
        world_grid.hit_obstacle(gx, gz);
      }
    }
  }
}

/**
 * Monta em 1 clique uma Fazenda Teste pronta (somente DEV):
 * - Nível 7 + $ 100.000 de saldo final
 * - 4 lotes desbloqueados (Central, Norte, Leste, Oeste)
 * - 2 Garagens 7×5 (4 baias reais), 2 Galpões de Trabalhadores, 2 Silos Médios
 * - 2 Campos Grandes (10×10 Capim pronto p/ colher + 10×10 Milho não arado)
 * - Frota completa estacionada nas baias da Garagem + Tratorista e Motorista
 */
export function setup_dev_test_farm(
  game_state: GameState,
  world_grid: WorldGrid,
  farming: FarmingSystem,
  vehicles: VehicleSystem,
  workers: WorkerSystem
): string {
  const max_xp = get_total_xp_for_level(7);
  if (game_state.get_xp() < max_xp) {
    game_state.add_xp(max_xp - game_state.get_xp(), "dev_test_farm");
  }
  game_state.unlock_stage_up_to(MAX_UNLOCK_STAGE);
  game_state.add_money(300_000, "dev_test_farm_budget");

  for (const pid of ["plot_west", "plot_east", "plot_north"]) {
    if (!world_grid.is_plot_unlocked(pid)) {
      world_grid.unlock_plot_by_purchase(pid);
    }
  }

  clear_rect(world_grid, -24, -8, 23, 7);
  clear_rect(world_grid, -8, -24, 7, -9);

  // 1 Garagem única 7×5 (2 baias: Trator + Colheitadeira), 2 Galpões 5×4 e 1 Silo Principal evoluído.
  const buildings_to_place: readonly [
    number,
    number,
    "garage" | "farm_house" | "silo",
  ][] = [
    [-22, -7, "garage"],
    [-23, 2, "farm_house"],
    [-17, 2, "farm_house"],
    [3, -7, "silo"],
  ];
  for (const [ox, oz, bid] of buildings_to_place) {
    world_grid.place_building(ox, oz, bid);
  }
  // Evolui o Silo da Fazenda Teste para Nv. 3 (Silo Médio · 600 un totais).
  world_grid.upgrade_silo();
  world_grid.upgrade_silo();

  // Cria um campo 5×5 central + 2 Campos Grandes (10×10 no Norte e 10×10 no Leste).
  world_grid.plow_rect(-3, -3, 1, 1);
  world_grid.plow_rect(-5, -20, 4, -11);
  world_grid.plow_rect(11, -5, 20, 4);
  farming.rebuild_zones();
  farming.apply_field_upgrade_rect(-3, -3, 1, 1, "sprinkler_1");

  const north_zone = farming.get_zone_at(0, -16);
  if (north_zone) {
    farming.set_zone_crop(north_zone.id, "hay");
    farming.apply_field_upgrade_rect(-5, -20, 4, -11, "sprinkler_1");
    for (let gx = -5; gx <= 4; gx += 1) {
      for (let gz = -20; gz <= -11; gz += 1) {
        farming.perform_tile_action(gx, gz, "prepare");
        farming.perform_tile_action(gx, gz, "plant", "hay");
      }
    }
    farming.mature_all_crops();
  }

  const east_zone = farming.get_zone_at(15, 0);
  if (east_zone) {
    farming.set_zone_crop(east_zone.id, "corn");
  }

  vehicles.purchase_implement("plow_impl");
  vehicles.purchase_implement("seeder_impl");
  vehicles.purchase_implement("sprayer_impl");

  const existing_kinds = new Set(vehicles.get_vehicles().map((v) => v.kind));
  if (!existing_kinds.has("golf_cart")) vehicles.purchase_vehicle("golf_cart");
  if (!existing_kinds.has("tractor")) vehicles.purchase_vehicle("tractor");
  if (!existing_kinds.has("harvester")) vehicles.purchase_vehicle("harvester");

  // Contrata 2 Trabalhadores a pé e vincula ao campo inicial 5×5 (mantendo as máquinas 100% pro jogador!).
  const center_zone = farming.get_zone_at(-1, -1);
  while (workers.get_worker_count() < 2) {
    const hired = workers.hire_worker("farmhand");
    if (!hired.ok) break;
    if (center_zone && hired.worker_id) {
      workers.set_worker_assigned_zone(hired.worker_id, center_zone.id);
    }
  }

  const cur_money = game_state.get_money();
  if (cur_money > 100_000) {
    game_state.spend_money(cur_money - 100_000, "dev_normalize_balance");
  } else if (cur_money < 100_000) {
    game_state.add_money(100_000 - cur_money, "dev_normalize_balance");
  }

  return "Fazenda Teste pronta! (4 lotes, 2 garagens 7×5, 2 galpões e 2 campos 10×10)";
}
