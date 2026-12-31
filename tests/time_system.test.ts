import { describe, expect, it, vi } from "vitest";
import { create_game_context } from "../src/core/game_context";
import { EventBus } from "../src/core/event_bus";
import { TimeSystem } from "../src/core/time_system";
import { DEFAULT_GAME_CONFIG } from "../src/data/game_config";

describe("TimeSystem", () => {
  it("avança relógio respeitando velocidade e vira o dia corretamente", () => {
    const bus = new EventBus();
    const day_listener = vi.fn();
    bus.on("day_passed", day_listener);

    const time = new TimeSystem(bus, {
      ...DEFAULT_GAME_CONFIG,
      day_duration_seconds: 100,
      day_start_hour: 6,
    });

    // 25s em 1x = 1/4 do dia = +6 horas -> 12:00
    time.tick(25);
    expect(time.get_snapshot()).toMatchObject({ day: 1, hour: 12, minute: 0 });

    // Acelera para 2x e avança 40s reais (= 80s simulados -> total 105s -> Dia 2)
    expect(time.set_speed(2)).toBe(true);
    expect(time.set_speed(99)).toBe(false);
    time.tick(40);

    expect(day_listener).toHaveBeenCalledWith({ day: 2 });
    expect(time.get_snapshot().day).toBe(2);
  });

  it("não avança tempo quando pausado e sincroniza dia no GameContext", () => {
    const context = create_game_context({
      ...DEFAULT_GAME_CONFIG,
      day_duration_seconds: 10,
    });

    context.time_system.set_paused(true);
    context.time_system.tick(15);
    expect(context.game_state.get_day()).toBe(1);

    context.time_system.set_paused(false);
    context.time_system.tick(10);
    expect(context.game_state.get_day()).toBe(2);

    context.dispose();
  });

  it("avança exatamente 1 minuto no jogo por 1 segundo real na configuração padrão", () => {
    const bus = new EventBus();
    const time = new TimeSystem(bus, DEFAULT_GAME_CONFIG);

    expect(time.get_snapshot()).toMatchObject({ day: 1, hour: 6, minute: 0 });
    time.tick(1);
    expect(time.get_snapshot()).toMatchObject({ day: 1, hour: 6, minute: 1 });
    time.tick(59);
    expect(time.get_snapshot()).toMatchObject({ day: 1, hour: 7, minute: 0 });
  });
});
