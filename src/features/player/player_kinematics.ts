import {
  DEFAULT_PLAYER_CONFIG,
  type PlayerMovementConfig,
} from "../../data/player_config";

export interface CircleObstacle {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export interface SegmentCollider {
  readonly x1: number;
  readonly z1: number;
  readonly x2: number;
  readonly z2: number;
  readonly half_thickness?: number;
}

export interface WorldBounds {
  readonly min_x: number;
  readonly max_x: number;
  readonly min_z: number;
  readonly max_z: number;
}

export interface MoveInput {
  readonly x: number;
  readonly z: number;
  readonly sprint: boolean;
}

export interface PlayerKinematicsState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing_angle: number;
  speed_ratio: number;
  is_moving: boolean;
  is_sprinting: boolean;
}

export function create_player_state(
  x = 0,
  z = 3.5
): PlayerKinematicsState {
  return {
    x,
    z,
    vx: 0,
    vz: 0,
    facing_angle: 0,
    speed_ratio: 0,
    is_moving: false,
    is_sprinting: false,
  };
}

function approach(current: number, target: number, max_delta: number): number {
  if (current < target) {
    return Math.min(current + max_delta, target);
  }
  return Math.max(current - max_delta, target);
}

function shortest_angle_delta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) {
    diff += Math.PI * 2;
  }
  return diff;
}

function resolve_segment_collision(
  state: PlayerKinematicsState,
  seg: SegmentCollider,
  player_radius: number
): void {
  const vx = seg.x2 - seg.x1;
  const vz = seg.z2 - seg.z1;
  const len_sq = vx * vx + vz * vz;
  const t =
    len_sq > 0.00001
      ? Math.max(
          0,
          Math.min(1, ((state.x - seg.x1) * vx + (state.z - seg.z1) * vz) / len_sq)
        )
      : 0;
  const closest_x = seg.x1 + vx * t;
  const closest_z = seg.z1 + vz * t;

  const dx = state.x - closest_x;
  const dz = state.z - closest_z;
  const min_dist = player_radius + (seg.half_thickness ?? 0.08);
  const dist_sq = dx * dx + dz * dz;

  if (dist_sq < min_dist * min_dist) {
    const dist = Math.sqrt(dist_sq);
    let nx = 0;
    let nz = 0;
    if (dist > 0.0001) {
      nx = dx / dist;
      nz = dz / dist;
    } else {
      // Fallback perpendicular ao segmento quando exatamente sobre a linha.
      const len = Math.sqrt(len_sq) || 1;
      nx = -vz / len;
      nz = vx / len;
    }
    state.x = closest_x + nx * min_dist;
    state.z = closest_z + nz * min_dist;
  }
}

/**
 * Simulação pura de movimentação top-down com colisão exata contra segmentos (cercas) e círculos.
 */
export function step_player_kinematics(
  state: PlayerKinematicsState,
  input: MoveInput,
  dt: number,
  config: PlayerMovementConfig = DEFAULT_PLAYER_CONFIG,
  obstacles: readonly CircleObstacle[] = [],
  speed_multiplier = 1,
  bounds?: WorldBounds,
  segments: readonly SegmentCollider[] = []
): void {
  if (dt <= 0 || !Number.isFinite(dt)) {
    return;
  }

  let dir_x = input.x;
  let dir_z = input.z;
  const input_len = Math.hypot(dir_x, dir_z);
  const has_input = input_len > 0.001;

  if (input_len > 1) {
    dir_x /= input_len;
    dir_z /= input_len;
  }

  const top_speed =
    config.max_speed *
    speed_multiplier *
    (input.sprint && has_input ? config.sprint_multiplier : 1);
  const target_vx = has_input ? dir_x * top_speed : 0;
  const target_vz = has_input ? dir_z * top_speed : 0;
  const rate = has_input ? config.acceleration : config.deceleration;

  state.vx = approach(state.vx, target_vx, rate * dt);
  state.vz = approach(state.vz, target_vz, rate * dt);

  state.x += state.vx * dt;
  state.z += state.vz * dt;

  // Duas iterações garantem resolução limpa em cantos de cerca + obstáculos próximos.
  for (let pass = 0; pass < 2; pass += 1) {
    for (const seg of segments) {
      resolve_segment_collision(state, seg, config.collider_radius);
    }
    for (const obstacle of obstacles) {
      const dx = state.x - obstacle.x;
      const dz = state.z - obstacle.z;
      const min_dist = config.collider_radius + obstacle.radius;
      const dist_sq = dx * dx + dz * dz;
      if (dist_sq < min_dist * min_dist) {
        const dist = Math.sqrt(dist_sq);
        const nx = dist > 0.0001 ? dx / dist : 1;
        const nz = dist > 0.0001 ? dz / dist : 0;
        state.x = obstacle.x + nx * min_dist;
        state.z = obstacle.z + nz * min_dist;
      }
    }
  }

  const min_x = bounds?.min_x ?? -config.world_bounds_half_size;
  const max_x = bounds?.max_x ?? config.world_bounds_half_size;
  const min_z = bounds?.min_z ?? -config.world_bounds_half_size;
  const max_z = bounds?.max_z ?? config.world_bounds_half_size;
  state.x = Math.max(min_x, Math.min(max_x, state.x));
  state.z = Math.max(min_z, Math.min(max_z, state.z));

  const current_speed = Math.hypot(state.vx, state.vz);
  state.speed_ratio = Math.min(
    current_speed / config.max_speed,
    config.sprint_multiplier
  );
  state.is_moving = current_speed > 0.15;
  state.is_sprinting = state.is_moving && input.sprint;

  if (state.is_moving) {
    const target_angle = Math.atan2(state.vx, state.vz);
    const delta_angle = shortest_angle_delta(state.facing_angle, target_angle);
    const blend = 1 - Math.exp(-config.turn_speed * dt);
    state.facing_angle += delta_angle * blend;
  }
}
