/**
 * Parâmetros editáveis de câmera top-down e "juice" do personagem.
 */
export interface CameraConfig {
  readonly fov: number;
  readonly base_offset_x: number;
  readonly base_offset_y: number;
  readonly base_offset_z: number;
  readonly min_zoom: number;
  readonly max_zoom: number;
  readonly zoom_step: number;
  readonly zoom_smoothing: number;
  readonly follow_smoothing: number;
  readonly look_ahead_distance: number;
  readonly look_ahead_smoothing: number;
}

export interface PlayerJuiceConfig {
  readonly bob_frequency: number;
  readonly bob_amplitude: number;
  readonly tilt_amount: number;
  readonly squash_on_step: number;
  readonly idle_breath_speed: number;
  readonly idle_breath_scale: number;
  readonly dust_spawn_interval: number;
  readonly dust_min_speed_ratio: number;
}

export const DEFAULT_CAMERA_CONFIG: Readonly<CameraConfig> = Object.freeze({
  fov: 38,
  base_offset_x: 0,
  base_offset_y: 16.5,
  base_offset_z: 14.2,
  min_zoom: 0.58,
  max_zoom: 1.95,
  zoom_step: 0.14,
  zoom_smoothing: 10.0,
  follow_smoothing: 8.0,
  look_ahead_distance: 1.8,
  look_ahead_smoothing: 5.5,
});

export const DEFAULT_PLAYER_JUICE: Readonly<PlayerJuiceConfig> = Object.freeze({
  bob_frequency: 11.5,
  bob_amplitude: 0.085,
  tilt_amount: 0.14,
  squash_on_step: 0.07,
  idle_breath_speed: 2.6,
  idle_breath_scale: 0.025,
  dust_spawn_interval: 0.13,
  dust_min_speed_ratio: 0.45,
});
