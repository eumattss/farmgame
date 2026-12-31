/**
 * Parâmetros de movimentação calibrados para controle preciso bloco a bloco.
 */
export interface PlayerMovementConfig {
  readonly max_speed: number;
  readonly sprint_multiplier: number;
  readonly work_speed_multiplier: number;
  readonly acceleration: number;
  readonly deceleration: number;
  readonly turn_speed: number;
  readonly world_bounds_half_size: number;
  readonly collider_radius: number;
}

export const DEFAULT_PLAYER_CONFIG: Readonly<PlayerMovementConfig> =
  Object.freeze({
    max_speed: 3.6,
    sprint_multiplier: 1.48,
    work_speed_multiplier: 0.82,
    acceleration: 18.0,
    deceleration: 22.0,
    turn_speed: 12.0,
    world_bounds_half_size: 24.0,
    collider_radius: 0.34,
  });
