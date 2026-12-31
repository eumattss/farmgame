import { describe, expect, it, vi } from "vitest";
import { EventBus } from "../src/core/event_bus";

describe("EventBus", () => {
  it("emite eventos tipados para múltiplos inscritos e permite desinscrição", () => {
    const bus = new EventBus();
    const first = vi.fn();
    const second = vi.fn();

    const off_first = bus.on("money_changed", first);
    bus.on("money_changed", second);

    bus.emit("money_changed", { balance: 300, delta: 50, reason: "sale" });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith({
      balance: 300,
      delta: 50,
      reason: "sale",
    });

    off_first();
    bus.emit("money_changed", { balance: 250, delta: -50, reason: "seeds" });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
  });

  it("executa listener registrado com once apenas uma vez sem pular irmãos", () => {
    const bus = new EventBus();
    const once_fn = vi.fn();
    const persistent_fn = vi.fn();

    bus.once("day_passed", once_fn);
    bus.on("day_passed", persistent_fn);

    bus.emit("day_passed", { day: 2 });
    bus.emit("day_passed", { day: 3 });

    expect(once_fn).toHaveBeenCalledTimes(1);
    expect(once_fn).toHaveBeenCalledWith({ day: 2 });
    expect(persistent_fn).toHaveBeenCalledTimes(2);
  });
});
