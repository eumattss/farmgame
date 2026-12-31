import { describe, expect, it } from "vitest";
import { DEFAULT_CAMERA_CONFIG } from "../src/data/juice/camera_and_player_juice";
import { DEFAULT_PLAYER_CONFIG } from "../src/data/player_config";
import {
  apply_camera_zoom_delta,
  create_camera_rig_state,
  step_camera_rig,
} from "../src/features/player/camera_rig_math";
import {
  create_player_state,
  step_player_kinematics,
} from "../src/features/player/player_kinematics";

describe("PlayerKinematics", () => {
  it("normaliza movimento diagonal e aplica aceleração/desaceleração suaves", () => {
    const state = create_player_state(0, 0);

    for (let i = 0; i < 40; i += 1) {
      step_player_kinematics(state, { x: 1, z: 1, sprint: false }, 1 / 30);
    }

    const speed = Math.hypot(state.vx, state.vz);
    expect(speed).toBeCloseTo(DEFAULT_PLAYER_CONFIG.max_speed, 2);
    expect(state.is_moving).toBe(true);

    // Solta o input e confirma desaceleração até zero.
    for (let i = 0; i < 40; i += 1) {
      step_player_kinematics(state, { x: 0, z: 0, sprint: false }, 1 / 30);
    }
    expect(Math.hypot(state.vx, state.vz)).toBe(0);
    expect(state.is_moving).toBe(false);
  });

  it("respeita limites do mundo e empurra para fora de obstáculos circulares", () => {
    const state = create_player_state(17.9, 0);
    const obstacles = [{ x: 0, z: 0, radius: 1.5 }];

    step_player_kinematics(state, { x: 1, z: 0, sprint: true }, 0.5, DEFAULT_PLAYER_CONFIG, obstacles);
    expect(state.x).toBeLessThanOrEqual(DEFAULT_PLAYER_CONFIG.world_bounds_half_size);

    // Testa empurrão ao iniciar dentro de um obstáculo.
    const trapped = create_player_state(0.2, 0);
    step_player_kinematics(trapped, { x: 0, z: 0, sprint: false }, 1 / 30, DEFAULT_PLAYER_CONFIG, obstacles);
    const dist = Math.hypot(trapped.x, trapped.z);
    expect(dist).toBeGreaterThanOrEqual(1.5 + DEFAULT_PLAYER_CONFIG.collider_radius - 0.001);

    // Testa colisão exata contra segmento de cerca vertical em x = 7 (deslize suave sem atravessar).
    const near_fence = create_player_state(6.3, 0);
    const fence = [{ x1: 7, z1: -5, x2: 7, z2: 5, half_thickness: 0.09 }];
    for (let i = 0; i < 20; i += 1) {
      step_player_kinematics(near_fence, { x: 1, z: 1, sprint: false }, 1 / 60, DEFAULT_PLAYER_CONFIG, [], 1, undefined, fence);
    }
    expect(near_fence.x).toBeLessThanOrEqual(7 - DEFAULT_PLAYER_CONFIG.collider_radius - 0.089);
    expect(near_fence.z).toBeGreaterThan(0.5);
  });
});

describe("CameraRigMath", () => {
  it("aplica look-ahead na direção do movimento e limita zoom dentro do intervalo", () => {
    const rig = create_camera_rig_state(0, 0);
    apply_camera_zoom_delta(rig, -100);
    expect(rig.target_zoom).toBe(DEFAULT_CAMERA_CONFIG.min_zoom);

    apply_camera_zoom_delta(rig, 100);
    expect(rig.target_zoom).toBe(DEFAULT_CAMERA_CONFIG.max_zoom);

    for (let i = 0; i < 60; i += 1) {
      step_camera_rig(rig, 5, 0, 6, 0, 6, 1 / 30);
    }

    // Foco deve estar à frente de x=5 por conta do look-ahead.
    expect(rig.focus_x).toBeGreaterThan(5.5);
    expect(rig.current_zoom).toBeCloseTo(DEFAULT_CAMERA_CONFIG.max_zoom, 1);
  });
});
