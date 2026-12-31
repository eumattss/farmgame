/**
 * Configurações globais da simulação (dados puros, sem lógica).
 */
export interface GameConfig {
  readonly starting_money: number;
  readonly base_storage_capacity: number;
  readonly player_carry_capacity: number;
  readonly starting_plot_ids: readonly string[];
  readonly day_duration_seconds: number;
  readonly day_start_hour: number;
  readonly fixed_step_seconds: number;
  readonly allowed_speeds: readonly number[];
  readonly market_bonus_cycle_days: number;
  readonly market_bonus_multiplier: number;
}

export const DEFAULT_GAME_CONFIG: Readonly<GameConfig> = Object.freeze({
  starting_money: 2500,
  base_storage_capacity: 20,
  player_carry_capacity: 20,
  starting_plot_ids: Object.freeze(["plot_center"]),
  // 24h × 60min = 1440s => 1 minuto no jogo = 1 segundo na vida real (em 1x).
  day_duration_seconds: 1440,
  day_start_hour: 6,
  fixed_step_seconds: 1 / 60,
  allowed_speeds: Object.freeze([1, 2, 3]),
  // A cada 7 dias, 1 cultura recebe +15% no preço de venda.
  market_bonus_cycle_days: 7,
  market_bonus_multiplier: 1.15,
});
