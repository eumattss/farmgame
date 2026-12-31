import {
  DEFAULT_CAMERA_CONFIG,
  type CameraConfig,
} from "../../data/juice/camera_and_player_juice";

export interface CameraRigState {
  focus_x: number;
  focus_z: number;
  look_ahead_x: number;
  look_ahead_z: number;
  current_zoom: number;
  target_zoom: number;
  position_x: number;
  position_y: number;
  position_z: number;
}

export function create_camera_rig_state(
  start_x: number,
  start_z: number,
  config: CameraConfig = DEFAULT_CAMERA_CONFIG
): CameraRigState {
  return {
    focus_x: start_x,
    focus_z: start_z,
    look_ahead_x: 0,
    look_ahead_z: 0,
    current_zoom: 1,
    target_zoom: 1,
    position_x: start_x + config.base_offset_x,
    position_y: config.base_offset_y,
    position_z: start_z + config.base_offset_z,
  };
}

export function apply_camera_zoom_delta(
  rig: CameraRigState,
  steps: number,
  config: CameraConfig = DEFAULT_CAMERA_CONFIG
): void {
  const next = rig.target_zoom + steps * config.zoom_step;
  rig.target_zoom = Math.max(config.min_zoom, Math.min(config.max_zoom, next));
}

/**
 * Atualiza posição e foco da câmera top-down com amortecimento exponencial e look-ahead.
 */
export function step_camera_rig(
  rig: CameraRigState,
  target_x: number,
  target_z: number,
  target_vx: number,
  target_vz: number,
  max_ref_speed: number,
  dt: number,
  config: CameraConfig = DEFAULT_CAMERA_CONFIG
): void {
  if (dt <= 0 || !Number.isFinite(dt)) {
    return;
  }

  const speed = Math.hypot(target_vx, target_vz);
  const norm = max_ref_speed > 0 ? Math.min(speed / max_ref_speed, 1) : 0;
  const desired_ahead_x =
    speed > 0.05 ? (target_vx / speed) * config.look_ahead_distance * norm : 0;
  const desired_ahead_z =
    speed > 0.05 ? (target_vz / speed) * config.look_ahead_distance * norm : 0;

  const ahead_blend = 1 - Math.exp(-config.look_ahead_smoothing * dt);
  rig.look_ahead_x += (desired_ahead_x - rig.look_ahead_x) * ahead_blend;
  rig.look_ahead_z += (desired_ahead_z - rig.look_ahead_z) * ahead_blend;

  const follow_blend = 1 - Math.exp(-config.follow_smoothing * dt);
  const desired_focus_x = target_x + rig.look_ahead_x;
  const desired_focus_z = target_z + rig.look_ahead_z;
  rig.focus_x += (desired_focus_x - rig.focus_x) * follow_blend;
  rig.focus_z += (desired_focus_z - rig.focus_z) * follow_blend;

  const zoom_blend = 1 - Math.exp(-config.zoom_smoothing * dt);
  rig.current_zoom += (rig.target_zoom - rig.current_zoom) * zoom_blend;

  rig.position_x = rig.focus_x + config.base_offset_x * rig.current_zoom;
  rig.position_y = config.base_offset_y * rig.current_zoom;
  rig.position_z = rig.focus_z + config.base_offset_z * rig.current_zoom;
}
