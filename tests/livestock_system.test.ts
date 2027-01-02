import { describe, expect, it } from "vitest";
import { create_game_context } from "../src/core/game_context";
import {
  CHICKEN_COOP_LEVELS,
  LIVESTOCK_PRODUCT_CATALOG,
} from "../src/data/animals/livestock_catalog";
import { LivestockSystem } from "../src/features/animals/livestock_system";
import { MarketSaleSystem } from "../src/features/economy/market_sale_system";
import { TaskSystem } from "../src/features/progression/task_system";
import { WorldGrid } from "../src/features/world/world_grid";

describe("LivestockSystem (Galinheiro Evoluível Nv. 1–5 · Milho → Ovos)", () => {
  it("exige Estágio 4 para construir, consome Milho, produz Ovos e vende na Cooperativa", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const livestock = new LivestockSystem(ctx.event_bus, ctx.game_state, grid);
    const market = new MarketSaleSystem(ctx.event_bus, ctx.game_state, grid);

    ctx.game_state.add_money(5000, "test_funds");
    // Bloqueado no Estágio 1..3
    const blocked = grid.place_building(-5, -4, "chicken_coop");
    expect(blocked.ok).toBe(false);

    // Estágio 4 libera Galinheiro Nv. 1
    ctx.game_state.unlock_stage_up_to(4);
    const placed = grid.place_building(-5, -4, "chicken_coop");
    expect(placed.ok).toBe(true);

    // Limite máximo de 1 Galinheiro
    const second = grid.place_building(1, -4, "chicken_coop");
    expect(second.ok).toBe(false);

    const snap0 = livestock.get_all_snapshots()[0]!;
    expect(snap0.level).toBe(1);
    expect(snap0.state).toBe("needs_feed");

    // Sem milho em estoque, alimentação falha
    expect(livestock.feed_building(snap0.instance_id).ok).toBe(false);

    // Adiciona 10 milhos e abastece o cocho (cap. Nv. 1 = 8)
    ctx.game_state.add_item("corn", 10);
    const fed = livestock.feed_building(snap0.instance_id);
    expect(fed.ok).toBe(true);
    expect(fed.amount).toBe(8);
    expect(ctx.game_state.get_item_amount("corn")).toBe(2);

    const snap_producing = livestock.get_snapshot(snap0.instance_id)!;
    expect(snap_producing.state).toBe("producing");
    expect(snap_producing.feed_stored).toBe(8);

    // Avança 1 ciclo completo (65s): 2 Milhos → 3 Ovos
    livestock.tick(65);
    const snap_after_1 = livestock.get_snapshot(snap0.instance_id)!;
    expect(snap_after_1.feed_stored).toBe(6);
    expect(snap_after_1.ready_output).toBe(3);

    // Avança mais 4 ciclos (260s): consome os 6 milhos restantes → +9 ovos (total 12 = cesta cheia)
    livestock.tick(260);
    const snap_full = livestock.get_snapshot(snap0.instance_id)!;
    expect(snap_full.feed_stored).toBe(0);
    expect(snap_full.ready_output).toBe(12);
    expect(snap_full.state).toBe("ready_full");

    // Recolhe Ovos para o estoque global
    const collected = livestock.collect_output(snap0.instance_id);
    expect(collected.ok).toBe(true);
    expect(collected.amount).toBe(12);
    expect(collected.xp_gained).toBe(12);
    expect(ctx.game_state.get_item_amount("egg")).toBe(12);

    // Vende Ovos na Cooperativa
    const sale = market.sell_item("egg");
    expect(sale.sold_units).toBe(12);
    expect(sale.revenue).toBe(
      12 * market.get_effective_item_sell_price("egg")
    );
    expect(sale.xp_gained).toBe(12 * LIVESTOCK_PRODUCT_CATALOG.egg.sell_xp);
    expect(ctx.game_state.get_item_amount("egg")).toBe(0);

    livestock.dispose();
  });

  it("evolui do Nv. 1 ao Nv. 5 respeitando Estágios, aumenta produção e sincroniza valor/status", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const livestock = new LivestockSystem(ctx.event_bus, ctx.game_state, grid);

    ctx.game_state.add_money(200_000, "test_funds");
    ctx.game_state.unlock_stage_up_to(4);
    expect(grid.place_building(-5, -4, "chicken_coop").ok).toBe(true);
    const id = livestock.get_all_snapshots()[0]!.instance_id;

    // Nv. 2 exige Estágio 5
    expect(livestock.upgrade_building(id).ok).toBe(false);

    // Libera até Estágio 8 e sobe todos os níveis
    ctx.game_state.unlock_stage_up_to(8);
    for (let target_lv = 2; target_lv <= 5; target_lv += 1) {
      const up = livestock.upgrade_building(id);
      expect(up.ok).toBe(true);
      expect(up.next_level).toBe(target_lv);
    }

    // Não passa do Nv. 5
    expect(livestock.upgrade_building(id).ok).toBe(false);

    const lv5 = livestock.get_snapshot(id)!;
    expect(lv5.level).toBe(5);
    expect(lv5.level_name).toBe(CHICKEN_COOP_LEVELS[4]!.name);
    expect(lv5.output_per_cycle).toBe(110);
    expect(grid.get_total_beauty_score()).toBe(CHICKEN_COOP_LEVELS[4]!.beauty_score);

    livestock.dispose();
  });

  it("integra eventos do Galinheiro ao TaskSystem para destravar Estágio 5 ao vender Ovos", () => {
    const ctx = create_game_context();
    const grid = new WorldGrid(ctx.event_bus, ctx.game_state);
    const livestock = new LivestockSystem(ctx.event_bus, ctx.game_state, grid);
    const market = new MarketSaleSystem(ctx.event_bus, ctx.game_state, grid);
    const tasks = new TaskSystem(ctx.event_bus, ctx.game_state, grid);

    ctx.game_state.add_money(20_000, "test_funds");
    ctx.game_state.unlock_stage_up_to(4);

    // Executa ações de pecuária (contam retroativamente na trilha guiada)
    expect(grid.place_building(-5, -4, "chicken_coop").ok).toBe(true);
    const id = livestock.get_all_snapshots()[0]!.instance_id;
    ctx.game_state.add_item("corn", 8);
    expect(livestock.feed_building(id).ok).toBe(true);
    livestock.tick(65);
    expect(livestock.collect_output(id).ok).toBe(true);
    expect(market.sell_item("egg").sold_units).toBe(3);

    // Simula conclusão das tarefas anteriores para verificar o progresso retroativo em act2_build_coop / feed / sell_eggs
    ctx.event_bus.emit("farmland_created", { count: 9 });
    ctx.event_bus.emit("sprinkler_installed", { count: 9 });
    for (let i = 0; i < 9; i += 1) {
      ctx.event_bus.emit("soil_prepared", { gx: i, gz: 0 });
      ctx.event_bus.emit("crop_planted", { grid_x: i, grid_z: 0, crop_id: "hay" });
    }
    for (let i = 0; i < 3; i += 1) {
      ctx.event_bus.emit("obstacle_cleared", {
        gx: i,
        gz: 0,
        obstacle_id: "bush",
        reward_item: "",
        reward_amount: 0,
      });
    }
    ctx.event_bus.emit("crop_harvested", {
      grid_x: 0,
      grid_z: 0,
      crop_id: "hay",
      yield_amount: 6,
    });
    ctx.event_bus.emit("sale_completed", {
      market_id: "hud_market",
      item_id: "corn",
      quantity: 30,
      revenue: 1500,
    });
    ctx.event_bus.emit("building_placed", {
      grid_x: 0,
      grid_z: 0,
      building_id: "silo",
    });
    for (let i = 0; i < 12; i += 1) {
      ctx.event_bus.emit("crop_planted", { grid_x: i, grid_z: 1, crop_id: "corn" });
    }
    ctx.event_bus.emit("land_plot_unlocked", { plot_id: "plot_east" });

    // Resgata até act2_sell_eggs (passo 14 = 7 do Ato 1 + 7 do Ato 2)
    let claimed_eggs_task = false;
    for (let step = 0; step < 16; step += 1) {
      const current = tasks.get_active_tasks()[0];
      if (!current || !current.completed) break;
      if (current.def.id === "act2_sell_eggs") claimed_eggs_task = true;
      tasks.claim_task(current.def.id);
    }

    expect(claimed_eggs_task).toBe(true);
    expect(ctx.game_state.get_unlock_stage()).toBeGreaterThanOrEqual(5);

    tasks.dispose();
    livestock.dispose();
  });
});
