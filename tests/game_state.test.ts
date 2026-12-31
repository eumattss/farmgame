import { describe, expect, it, vi } from "vitest";
import { EventBus } from "../src/core/event_bus";
import { GameState } from "../src/core/game_state";
import { DEFAULT_GAME_CONFIG } from "../src/data/game_config";

describe("GameState", () => {
  it("inicializa com valores do config e emite eventos ao alterar saldo", () => {
    const bus = new EventBus();
    const listener = vi.fn();
    bus.on("money_changed", listener);

    const start = DEFAULT_GAME_CONFIG.starting_money;
    const state = new GameState(bus, DEFAULT_GAME_CONFIG);
    expect(state.get_money()).toBe(start);

    state.add_money(100, "harvest_sale");
    expect(state.get_money()).toBe(start + 100);
    expect(listener).toHaveBeenLastCalledWith({
      balance: start + 100,
      delta: 100,
      reason: "harvest_sale",
    });

    expect(state.spend_money(start + 500, "too_expensive")).toBe(false);
    expect(state.get_money()).toBe(start + 100);
    expect(listener).toHaveBeenCalledTimes(1);

    expect(state.spend_money(150, "buy_seeds")).toBe(true);
    expect(state.get_money()).toBe(start - 50);
  });

  it("gerencia inventário e impede remoção acima do disponível", () => {
    const bus = new EventBus();
    const state = new GameState(bus);

    expect(state.add_item("wheat", 10)).toBe(10);
    expect(state.get_item_amount("wheat")).toBe(10);
    expect(state.remove_item("wheat", 12)).toBe(false);
    expect(state.remove_item("wheat", 10)).toBe(true);
    expect(state.get_item_amount("wheat")).toBe(0);
    expect(state.to_snapshot().inventory).toEqual({});
  });

  it("desbloqueia lotes sem duplicar eventos e valida valores inválidos", () => {
    const bus = new EventBus();
    const plot_listener = vi.fn();
    bus.on("land_plot_unlocked", plot_listener);

    const state = new GameState(bus);
    expect(state.has_plot("plot_center")).toBe(true);
    expect(state.unlock_plot("plot_center")).toBe(false);
    expect(state.unlock_plot("plot_north")).toBe(true);
    expect(plot_listener).toHaveBeenCalledTimes(1);

    expect(() => state.add_money(0, "invalid")).toThrow(RangeError);
    expect(() => state.spend_money(-10, "invalid")).toThrow(RangeError);
  });
});
