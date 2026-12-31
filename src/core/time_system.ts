import { DEFAULT_GAME_CONFIG, type GameConfig } from "../data/game_config";
import type { EventBus, GameEventMap } from "./event_bus";

export type TimeSnapshot = GameEventMap["time_updated"];

/**
 * Relógio determinístico da simulação (dias, horas, pausa e multiplicador).
 */
export class TimeSystem {
  private day = 1;
  private elapsed_in_day_seconds = 0;
  private paused = false;
  private speed: number;
  private last_emitted_minute = -1;
  private last_emitted_hour = -1;
  private last_emitted_day = -1;

  constructor(
    private readonly event_bus: EventBus,
    private readonly config: GameConfig = DEFAULT_GAME_CONFIG
  ) {
    this.speed = config.allowed_speeds[0] ?? 1;
  }

  tick(delta_seconds: number): void {
    if (this.paused || !Number.isFinite(delta_seconds) || delta_seconds <= 0) {
      return;
    }
    this.elapsed_in_day_seconds += delta_seconds * this.speed;

    while (this.elapsed_in_day_seconds >= this.config.day_duration_seconds) {
      this.elapsed_in_day_seconds -= this.config.day_duration_seconds;
      this.day += 1;
      this.event_bus.emit("day_passed", { day: this.day });
    }

    // Só emite evento para a UI quando o relógio exibido realmente muda.
    const snapshot = this.get_snapshot();
    if (
      snapshot.day !== this.last_emitted_day ||
      snapshot.hour !== this.last_emitted_hour ||
      snapshot.minute !== this.last_emitted_minute
    ) {
      this.last_emitted_day = snapshot.day;
      this.last_emitted_hour = snapshot.hour;
      this.last_emitted_minute = snapshot.minute;
      this.event_bus.emit("time_updated", snapshot);
    }
  }

  set_paused(paused: boolean): void {
    if (this.paused === paused) {
      return;
    }
    this.paused = paused;
    this.emit_time_updated();
  }

  toggle_paused(): boolean {
    this.set_paused(!this.paused);
    return this.paused;
  }

  set_speed(speed: number): boolean {
    if (!this.config.allowed_speeds.includes(speed)) {
      return false;
    }
    if (this.speed === speed) {
      return true;
    }
    this.speed = speed;
    this.emit_time_updated();
    return true;
  }

  get_snapshot(): TimeSnapshot {
    const normalized_day =
      this.elapsed_in_day_seconds / this.config.day_duration_seconds;
    const total_minutes_raw =
      this.config.day_start_hour * 60 + normalized_day * 24 * 60;
    const wrapped_minutes =
      Math.floor(total_minutes_raw + 1e-9) % (24 * 60);
    const hour = Math.floor(wrapped_minutes / 60);
    const minute = wrapped_minutes % 60;

    return {
      day: this.day,
      hour,
      minute,
      normalized_day,
      speed: this.speed,
      paused: this.paused,
    };
  }

  private emit_time_updated(): void {
    this.event_bus.emit("time_updated", this.get_snapshot());
  }
}
