import * as THREE from "three";
import type { PlaceableBuildingId } from "../data/buildings/building_catalog";
import { CROP_CATALOG, type CropId } from "../data/crops/crop_catalog";
import {
  DEFAULT_CAMERA_CONFIG,
  DEFAULT_PLAYER_JUICE,
  type CameraConfig,
  type PlayerJuiceConfig,
} from "../data/juice/camera_and_player_juice";
import type { LivestockSystem } from "../features/animals/livestock_system";
import type { MarketItemId } from "../features/economy/market_sale_system";
import type { FarmingSystem } from "../features/farming/farming_system";
import type { CameraRigState } from "../features/player/camera_rig_math";
import type { PlayerKinematicsState } from "../features/player/player_kinematics";
import { PlayerMesh } from "../features/player/player_mesh";
import type { ToolSwingKind } from "../features/player/player_tools";
import type { VehicleSystem } from "../features/vehicles/vehicle_system";
import type { WorkerSystem } from "../features/workers/worker_system";
import type { WorldGrid } from "../features/world/world_grid";
import { StylizedLighting } from "./lighting/stylized_lighting";
import { BurstParticles } from "./vfx/burst_particles";
import { DustParticles } from "./vfx/dust_particles";
import { FarmEnvironment } from "./world/farm_environment";
import { LivestockView } from "./world/livestock_view";
import { TradeSiloConvoyView } from "./world/trade_silo_convoy";
import { VehicleView } from "./world/vehicle_view";
import { WorkerView } from "./world/worker_view";

const OBSTACLE_PARTICLE_COLOR: Readonly<Record<string, number>> = {
  tree_oak: 0x67b34c,
  tree_pine: 0x4b934f,
  rock: 0xa4aab0,
  stump: 0xb6824e,
  bush: 0x76c043,
};

/**
 * Orquestrador Three.js da cena Stylized PBR conectada ao WorldGrid.
 */
export class GameWorldRenderer {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly lighting: StylizedLighting;
  private readonly environment: FarmEnvironment;
  private readonly player_mesh: PlayerMesh;
  private readonly worker_view: WorkerView | null;
  private readonly vehicle_view: VehicleView | null;
  private readonly livestock_view: LivestockView | null;
  private readonly trade_silo_convoy: TradeSiloConvoyView;
  private readonly dust_particles: DustParticles;
  private readonly burst_particles: BurstParticles;
  private readonly resize_handler: () => void;
  private readonly resize_observer: ResizeObserver | null;
  private readonly project_vec = new THREE.Vector3();

  private last_width = 0;
  private last_height = 0;
  private elapsed_seconds = 0;
  private dust_cooldown = 0;

  constructor(
    private readonly container: HTMLElement,
    world_grid: WorldGrid,
    farming_system: FarmingSystem,
    worker_system?: WorkerSystem,
    vehicle_system?: VehicleSystem,
    livestock_system?: LivestockSystem,
    camera_config: CameraConfig = DEFAULT_CAMERA_CONFIG,
    private readonly player_juice: PlayerJuiceConfig = DEFAULT_PLAYER_JUICE
  ) {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(
      camera_config.fov,
      width / height,
      0.1,
      240
    );

    const is_mobile_gpu =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(pointer: coarse)").matches ||
        window.innerWidth <= 900);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !is_mobile_gpu,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, is_mobile_gpu ? 1.25 : 1.5)
    );
    this.renderer.setSize(width, height, false);
    this.last_width = width;
    this.last_height = height;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    container.appendChild(this.renderer.domElement);

    this.lighting = new StylizedLighting(this.scene, is_mobile_gpu);
    this.environment = new FarmEnvironment(this.scene, world_grid, farming_system);
    this.player_mesh = new PlayerMesh(this.player_juice);
    this.scene.add(this.player_mesh.root);
    this.worker_view = worker_system ? new WorkerView(worker_system) : null;
    if (this.worker_view) {
      this.scene.add(this.worker_view.root);
    }
    this.vehicle_view = vehicle_system ? new VehicleView(vehicle_system) : null;
    if (this.vehicle_view) {
      this.scene.add(this.vehicle_view.root);
    }
    this.livestock_view = livestock_system
      ? new LivestockView(livestock_system)
      : null;
    if (this.livestock_view) {
      this.scene.add(this.livestock_view.root);
    }
    this.dust_particles = new DustParticles(this.scene);
    this.burst_particles = new BurstParticles(this.scene);
    this.trade_silo_convoy = new TradeSiloConvoyView(this.burst_particles);
    this.scene.add(this.trade_silo_convoy.root);

    this.resize_handler = () => this.on_resize();
    window.addEventListener("resize", this.resize_handler);
    window.addEventListener("orientationchange", this.resize_handler);
    document.addEventListener("fullscreenchange", this.resize_handler);
    window.visualViewport?.addEventListener("resize", this.resize_handler);
    if (typeof ResizeObserver !== "undefined") {
      this.resize_observer = new ResizeObserver(() => this.on_resize());
      this.resize_observer.observe(this.container);
    } else {
      this.resize_observer = null;
    }
  }

  get_camera(): THREE.Camera {
    return this.camera;
  }

  get_dom_element(): HTMLElement {
    return this.renderer.domElement;
  }

  /**
   * Projeta uma coordenada 3D do mundo para pixels da tela (usado no status 3D do Campo).
   */
  project_world_to_screen(
    wx: number,
    wy: number,
    wz: number
  ): { x: number; y: number; visible: boolean } {
    this.project_vec.set(wx, wy, wz).project(this.camera);
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    return {
      x: (this.project_vec.x * 0.5 + 0.5) * width,
      y: (-this.project_vec.y * 0.5 + 0.5) * height,
      visible: this.project_vec.z >= -1 && this.project_vec.z <= 1,
    };
  }

  set_build_mode(active: boolean): void {
    this.environment.set_build_mode(active);
  }

  set_land_deed_mode(active: boolean): void {
    this.environment.set_land_deed_mode(active);
  }

  set_build_preview(
    gx: number,
    gz: number,
    width: number,
    height: number,
    valid: boolean,
    visible: boolean,
    building_id: PlaceableBuildingId | null = null,
    rotation = 0
  ): void {
    this.environment.set_build_preview(
      gx,
      gz,
      width,
      height,
      valid,
      visible,
      building_id,
      rotation
    );
  }

  set_highlighted_target(obstacle_key: string | null, plot_id: string | null): void {
    this.environment.set_highlighted_target(obstacle_key, plot_id);
  }

  rebuild_terrain(full = true): void {
    this.environment.rebuild_terrain(full);
  }

  set_equipped_player_tool(tool: ToolSwingKind | null): void {
    this.player_mesh.set_equipped_tool(tool);
  }

  trigger_player_tool(tool: ToolSwingKind): void {
    this.player_mesh.trigger_tool_swing(tool);
  }

  on_obstacle_hit(gx: number, gz: number, obstacle_id: string): void {
    this.environment.trigger_obstacle_hit(gx, gz);
    const color = OBSTACLE_PARTICLE_COLOR[obstacle_id] ?? 0xc4a47c;
    this.burst_particles.burst(gx + 0.5, 0.55, gz + 0.5, color, 6, 2.2);
  }

  on_obstacle_cleared(gx: number, gz: number, obstacle_id: string): void {
    this.environment.remove_obstacle_at(gx, gz);
    const color = OBSTACLE_PARTICLE_COLOR[obstacle_id] ?? 0xc4a47c;
    this.burst_particles.burst(gx + 0.5, 0.65, gz + 0.5, color, 14, 3.2);
  }

  celebrate_plot_unlock(cx: number, cz: number): void {
    this.burst_particles.burst(cx, 0.9, cz, 0xffd54f, 24, 5.2);
    this.burst_particles.burst(cx, 0.6, cz, 0x81c784, 18, 4.4);
  }

  spawn_sale_truck(item_id: MarketItemId, quantity: number): void {
    this.trade_silo_convoy.enqueue_sale(item_id, quantity);
  }

  spawn_reward_burst(
    x: number,
    z: number,
    kind: "money" | "xp" | "level"
  ): void {
    if (kind === "level") {
      this.burst_particles.burst(x, 1.4, z, 0xfde047, 22, 4.6);
      this.burst_particles.burst(x, 1.1, z, 0x4ade80, 14, 3.6);
    } else if (kind === "money") {
      this.burst_particles.burst(x, 1.15, z, 0x4ade80, 10, 2.8);
      this.burst_particles.burst(x, 1.25, z, 0xfacc15, 6, 2.4);
    } else {
      this.burst_particles.burst(x, 1.2, z, 0x38bdf8, 8, 2.5);
    }
  }

  spawn_farming_vfx(
    action: "prepare" | "plant" | "water" | "fertilize" | "harvest",
    tiles: readonly { gx: number; gz: number }[],
    crop_id?: CropId
  ): void {
    const color =
      action === "prepare"
        ? 0x8c623f
        : action === "water"
          ? 0x60a5fa
          : action === "fertilize"
            ? 0xa3e635
            : action === "plant"
              ? 0x8bc34a
              : crop_id
                ? CROP_CATALOG[crop_id].color_accent
                : 0xf7d868;
    const step = Math.max(1, Math.floor(tiles.length / 4));
    for (let i = 0; i < tiles.length; i += step) {
      const t = tiles[i];
      if (t) {
        this.burst_particles.burst(
          t.gx + 0.5,
          action === "harvest" ? 0.65 : 0.32,
          t.gz + 0.5,
          color,
          action === "harvest" ? 7 : 4,
          action === "harvest" ? 2.6 : 1.7
        );
      }
    }
  }

  update_visuals(
    dt: number,
    player_state: PlayerKinematicsState,
    camera_rig: CameraRigState,
    normalized_day: number,
    player_in_vehicle = false,
    alpha = 1
  ): void {
    this.elapsed_seconds += dt;
    const cur_w = this.container.clientWidth || window.innerWidth;
    const cur_h = this.container.clientHeight || window.innerHeight;
    if (cur_w > 0 && cur_h > 0 && (cur_w !== this.last_width || cur_h !== this.last_height)) {
      this.on_resize();
    }

    this.player_mesh.root.visible = !player_in_vehicle;
    if (!player_in_vehicle) {
      this.player_mesh.update_from_state(player_state, dt, this.elapsed_seconds);
    }
    this.worker_view?.update(dt, this.elapsed_seconds);
    this.vehicle_view?.update(dt, this.elapsed_seconds, alpha);
    this.livestock_view?.update(dt, this.elapsed_seconds);
    this.trade_silo_convoy.update(dt, this.elapsed_seconds);
    this.environment.update(
      dt,
      this.elapsed_seconds,
      camera_rig.focus_x,
      camera_rig.focus_z
    );
    this.lighting.update_by_day_progress(
      normalized_day,
      camera_rig.focus_x,
      camera_rig.focus_z
    );

    if (player_state.speed_ratio >= this.player_juice.dust_min_speed_ratio) {
      this.dust_cooldown -= dt;
      if (this.dust_cooldown <= 0) {
        this.dust_particles.spawn(
          player_state.x,
          player_state.z,
          player_state.is_sprinting
        );
        const interval = this.player_juice.dust_spawn_interval;
        this.dust_cooldown = player_state.is_sprinting
          ? interval * 0.72
          : interval;
      }
    } else {
      this.dust_cooldown = 0;
    }

    this.dust_particles.update(dt);
    this.burst_particles.update(dt);

    this.camera.position.set(
      camera_rig.position_x,
      camera_rig.position_y,
      camera_rig.position_z
    );
    this.camera.lookAt(camera_rig.focus_x, 0.5, camera_rig.focus_z);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private on_resize(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.last_width = width;
    this.last_height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  dispose(): void {
    window.removeEventListener("resize", this.resize_handler);
    window.removeEventListener("orientationchange", this.resize_handler);
    document.removeEventListener("fullscreenchange", this.resize_handler);
    window.visualViewport?.removeEventListener("resize", this.resize_handler);
    this.resize_observer?.disconnect();
    this.livestock_view?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
