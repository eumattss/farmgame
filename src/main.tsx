import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { create_game_context } from "./core/game_context";
import { DEFAULT_CAMERA_CONFIG } from "./data/juice/camera_and_player_juice";
import { DEFAULT_PLAYER_CONFIG } from "./data/player_config";
import { WORLD_GRID_CONSTANTS } from "./data/world_grid_config";
import { LivestockSystem } from "./features/animals/livestock_system";
import { setup_dev_test_farm } from "./features/dev/sandbox_farm_preset";
import { MarketSaleSystem } from "./features/economy/market_sale_system";
import { FarmingSystem } from "./features/farming/farming_system";
import {
  apply_camera_zoom_delta,
  create_camera_rig_state,
  step_camera_rig,
} from "./features/player/camera_rig_math";
import { KeyboardInput } from "./features/player/keyboard_input";
import {
  create_player_state,
  step_player_kinematics,
} from "./features/player/player_kinematics";
import { TaskSystem } from "./features/progression/task_system";
import { VehicleSystem } from "./features/vehicles/vehicle_system";
import { WorkerSystem } from "./features/workers/worker_system";
import { GridPointer } from "./features/world/grid_pointer";
import { InteractionController } from "./features/world/interaction_controller";
import { WorldGrid } from "./features/world/world_grid";
import { HudOverlay } from "./ui/HudOverlay";
import { SfxPlayer } from "./visuals/audio/sfx_player";
import { GameWorldRenderer } from "./visuals/game_world_renderer";

const canvas_container = document.getElementById("app-canvas");
const ui_container = document.getElementById("ui-root");

if (!canvas_container || !ui_container) {
  throw new Error("Containers #app-canvas e #ui-root são obrigatórios.");
}

const context = create_game_context();
const world_grid = new WorldGrid(context.event_bus, context.game_state);
const farming_system = new FarmingSystem(
  context.event_bus,
  context.game_state,
  world_grid
);
const market_sale = new MarketSaleSystem(
  context.event_bus,
  context.game_state,
  world_grid
);
const vehicle_system = new VehicleSystem(
  context.event_bus,
  context.game_state,
  world_grid,
  farming_system
);
const task_system = new TaskSystem(
  context.event_bus,
  context.game_state,
  world_grid,
  vehicle_system
);
const worker_system = new WorkerSystem(
  context.event_bus,
  context.game_state,
  world_grid,
  farming_system
);
const livestock_system = new LivestockSystem(
  context.event_bus,
  context.game_state,
  world_grid
);
const world_renderer = new GameWorldRenderer(
  canvas_container,
  world_grid,
  farming_system,
  worker_system,
  vehicle_system,
  livestock_system
);
const input = new KeyboardInput(canvas_container);
const pointer = new GridPointer(world_renderer.get_dom_element(), (delta) =>
  input.add_zoom_steps(delta)
);
const sfx = new SfxPlayer();
const interaction = new InteractionController(
  context.event_bus,
  world_grid,
  farming_system,
  worker_system,
  vehicle_system,
  livestock_system,
  market_sale,
  world_renderer,
  pointer,
  input,
  sfx
);

const player_state = create_player_state(0, 4.8);
const render_player_state = { ...player_state };
let prev_x = player_state.x;
let prev_z = player_state.z;
let prev_facing = player_state.facing_angle;
let was_build_mode = false;
let was_heavy_vehicle = false;
let saved_play_zoom = 1;
let saved_foot_zoom = 1;

const is_touch_viewport =
  typeof window !== "undefined" &&
  (window.matchMedia?.("(pointer: coarse)").matches ||
    "ontouchstart" in window);

const ACTIVE_CAMERA_CONFIG = is_touch_viewport
  ? {
      ...DEFAULT_CAMERA_CONFIG,
      // No mobile mantém o personagem sempre bem centralizado na câmera ao andar.
      look_ahead_distance: 0.2,
      follow_smoothing: 11.0,
    }
  : DEFAULT_CAMERA_CONFIG;

const camera_rig = create_camera_rig_state(
  player_state.x,
  player_state.z,
  ACTIVE_CAMERA_CONFIG
);

const world_bounds = {
  min_x: WORLD_GRID_CONSTANTS.bounds_min_x,
  max_x: WORLD_GRID_CONSTANTS.bounds_max_x,
  min_z: WORLD_GRID_CONSTANTS.bounds_min_z,
  max_z: WORLD_GRID_CONSTANTS.bounds_max_z,
};

const ui_root = createRoot(ui_container);
ui_root.render(
  <StrictMode>
    <HudOverlay
      context={context}
      world_grid={world_grid}
      market_sale={market_sale}
      task_system={task_system}
      worker_system={worker_system}
      vehicle_system={vehicle_system}
      livestock_system={livestock_system}
      interaction={interaction}
      on_dev_mature_all={() => {
        const crops = farming_system.mature_all_crops();
        const eggs = livestock_system.complete_all_cycles_now();
        return crops + eggs;
      }}
      on_dev_test_farm={() => {
        const msg = setup_dev_test_farm(
          context.game_state,
          world_grid,
          farming_system,
          vehicle_system,
          worker_system
        );
        world_renderer.rebuild_terrain(true);
        interaction.notify_vehicle_feedback(msg);
      }}
      project_world_to_screen={(wx, wy, wz) =>
        world_renderer.project_world_to_screen(wx, wy, wz)
      }
      get_player_world_pos={() => ({ x: player_state.x, z: player_state.z })}
      on_virtual_move={(x, z, sprint) => input.set_virtual_move(x, z, sprint)}
      on_joystick_pointer_change={(id) => pointer.set_ignored_pointer_id(id)}
    />
  </StrictMode>
);

let last_timestamp = performance.now();
let accumulator = 0;
const fixed_step = context.config.fixed_step_seconds;
let raf_id = 0;

function lerp_angle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function frame(now: number): void {
  const frame_delta = Math.min((now - last_timestamp) / 1000, 0.1);
  last_timestamp = now;
  accumulator += frame_delta;

  const zoom_steps = input.consume_zoom_steps();
  if (zoom_steps !== 0) {
    apply_camera_zoom_delta(camera_rig, zoom_steps, ACTIVE_CAMERA_CONFIG);
  }

  while (accumulator >= fixed_step) {
    prev_x = player_state.x;
    prev_z = player_state.z;
    prev_facing = player_state.facing_angle;
    vehicle_system.capture_previous_transforms();

    const move_input = input.read_move_input();
    const active_vehicle = vehicle_system.get_player_vehicle();
    if (active_vehicle) {
      const fb = vehicle_system.step_player_vehicle(
        move_input,
        fixed_step,
        interaction.get_selected_crop()
      );
      if (fb) {
        interaction.notify_vehicle_feedback(fb.message, fb.is_error);
      }
      const updated_v = vehicle_system.get_player_vehicle();
      if (updated_v) {
        player_state.x = updated_v.x;
        player_state.z = updated_v.z;
        player_state.vx = Math.sin(updated_v.facing_angle) * updated_v.speed;
        player_state.vz = Math.cos(updated_v.facing_angle) * updated_v.speed;
        player_state.facing_angle = updated_v.facing_angle;
        player_state.is_moving = updated_v.speed > 0.2;
        player_state.is_sprinting = updated_v.speed > 5.5;
        player_state.speed_ratio = Math.min(1.4, updated_v.speed / 4.5);
      }
    } else {
      let speed_multiplier = world_grid.get_speed_multiplier_at(
        player_state.x,
        player_state.z
      );
      if (
        interaction.get_active_farm_tool() !== null &&
        world_grid.is_farmland_at(player_state.x, player_state.z)
      ) {
        speed_multiplier *= DEFAULT_PLAYER_CONFIG.work_speed_multiplier;
      }
      const nearby_colliders = world_grid.get_colliders_near(
        player_state.x,
        player_state.z
      );
      const fence_segments = world_grid.get_perimeter_fence_segments();

      step_player_kinematics(
        player_state,
        move_input,
        fixed_step,
        DEFAULT_PLAYER_CONFIG,
        nearby_colliders,
        speed_multiplier,
        world_bounds,
        fence_segments
      );
    }
    context.time_system.tick(fixed_step);
    const sim_time = context.time_system.get_snapshot();
    if (!sim_time.paused) {
      const eff_dt = fixed_step * sim_time.speed;
      farming_system.tick(eff_dt);
      worker_system.tick(eff_dt);
      livestock_system.tick(eff_dt);
    }
    accumulator -= fixed_step;
  }

  const alpha = accumulator / fixed_step;
  render_player_state.x = prev_x + (player_state.x - prev_x) * alpha;
  render_player_state.z = prev_z + (player_state.z - prev_z) * alpha;
  render_player_state.vx = player_state.vx;
  render_player_state.vz = player_state.vz;
  render_player_state.facing_angle = lerp_angle(
    prev_facing,
    player_state.facing_angle,
    alpha
  );
  render_player_state.speed_ratio = player_state.speed_ratio;
  render_player_state.is_moving = player_state.is_moving;
  render_player_state.is_sprinting = player_state.is_sprinting;

  interaction.update(frame_delta, player_state);
  render_player_state.facing_angle = player_state.facing_angle;

  // Transição suave de zoom ao entrar/sair do Modo Construção ou de máquinas pesadas (Trator/Colheitadeira).
  const is_build = interaction.is_build_mode();
  const active_veh = vehicle_system.get_player_vehicle();
  const is_heavy_vehicle =
    active_veh !== null &&
    (active_veh.kind === "tractor" || active_veh.kind === "harvester");

  if (is_build !== was_build_mode) {
    if (is_build) {
      saved_play_zoom = camera_rig.target_zoom;
      camera_rig.target_zoom = Math.min(
        DEFAULT_CAMERA_CONFIG.max_zoom,
        Math.max(camera_rig.target_zoom, 1.24)
      );
    } else {
      camera_rig.target_zoom = saved_play_zoom;
    }
    was_build_mode = is_build;
  } else if (!is_build && is_heavy_vehicle !== was_heavy_vehicle) {
    if (is_heavy_vehicle) {
      saved_foot_zoom = camera_rig.target_zoom;
      camera_rig.target_zoom = Math.min(
        DEFAULT_CAMERA_CONFIG.max_zoom,
        Math.max(camera_rig.target_zoom, 1.22)
      );
    } else {
      camera_rig.target_zoom = saved_foot_zoom;
    }
    was_heavy_vehicle = is_heavy_vehicle;
  }

  step_camera_rig(
    camera_rig,
    render_player_state.x,
    render_player_state.z,
    render_player_state.vx,
    render_player_state.vz,
    DEFAULT_PLAYER_CONFIG.max_speed,
    frame_delta,
    ACTIVE_CAMERA_CONFIG
  );

  const time_snapshot = context.time_system.get_snapshot();
  const driving_now = vehicle_system.get_player_vehicle() !== null;
  world_renderer.update_visuals(
    frame_delta,
    render_player_state,
    camera_rig,
    time_snapshot.normalized_day,
    driving_now,
    alpha
  );
  world_renderer.render();
  raf_id = requestAnimationFrame(frame);
}

raf_id = requestAnimationFrame(frame);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    cancelAnimationFrame(raf_id);
    worker_system.dispose();
    livestock_system.dispose();
    task_system.dispose();
    interaction.dispose();
    pointer.dispose();
    input.dispose();
    ui_root.unmount();
    world_renderer.dispose();
    context.dispose();
  });
}
