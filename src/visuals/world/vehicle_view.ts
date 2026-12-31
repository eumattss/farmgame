import * as THREE from "three";
import type { CropId } from "../../data/crops/crop_catalog";
import {
  IMPLEMENT_KIND_IDS,
  VEHICLE_CATALOG,
} from "../../data/vehicles/vehicle_catalog";
import type {
  VehicleSnapshot,
  VehicleSystem,
} from "../../features/vehicles/vehicle_system";
import { build_vehicle_rig, type VehicleVisualRig } from "./vehicle_models";

const TANK_CROP_COLORS: Readonly<Record<CropId, number>> = {
  lettuce: 0x62c44d,
  corn: 0xf5cc2f,
  wheat: 0xe3b136,
  soy: 0xc9b465,
};

function lerp_angle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Gerencia malhas 3D dos veículos com interpolação sub-frame (alpha),
 * esterço visível no eixo dianteiro/traseiro, cravos girando e nível de grãos.
 */
export class VehicleView {
  readonly root = new THREE.Group();
  private readonly rigs = new Map<string, VehicleVisualRig>();

  constructor(private readonly vehicle_system: VehicleSystem) {}

  update(dt: number, elapsed_seconds: number, alpha = 1): void {
    const vehicles = this.vehicle_system.get_vehicles();
    const active_ids = new Set<string>();

    for (const v of vehicles) {
      active_ids.add(v.id);
      let rig = this.rigs.get(v.id);
      if (!rig) {
        rig = build_vehicle_rig(v.kind);
        this.rigs.set(v.id, rig);
        this.root.add(rig.root);
      }
      this.sync_vehicle(rig, v, dt, elapsed_seconds, alpha);
    }

    for (const [id, rig] of Array.from(this.rigs.entries())) {
      if (!active_ids.has(id)) {
        this.root.remove(rig.root);
        this.rigs.delete(id);
      }
    }
  }

  private sync_vehicle(
    rig: VehicleVisualRig,
    v: VehicleSnapshot,
    dt: number,
    elapsed_seconds: number,
    alpha: number
  ): void {
    const rx = v.prev_x + (v.x - v.prev_x) * alpha;
    const rz = v.prev_z + (v.z - v.prev_z) * alpha;
    const r_angle = lerp_angle(v.prev_facing_angle, v.facing_angle, alpha);
    const r_steer =
      v.prev_steer_angle + (v.steer_angle - v.prev_steer_angle) * alpha;
    const r_spin =
      v.prev_wheel_spin + (v.wheel_spin - v.prev_wheel_spin) * alpha;

    rig.root.position.set(rx, 0.015, rz);
    rig.body_group.rotation.y = r_angle;

    // Suspensão suave diferenciada por peso: Carrinho inclina mais leve; Colheitadeira pesada e firme.
    const def = VEHICLE_CATALOG[v.kind];
    const speed_mag = Math.abs(v.speed);
    const engine_vib =
      v.driver !== "none"
        ? Math.sin(elapsed_seconds * (v.kind === "harvester" ? 20 : 28)) *
          (speed_mag > 0.2 ? 0.01 : 0.004)
        : 0;
    const roll_strength =
      v.kind === "golf_cart" ? 0.024 : v.kind === "tractor" ? 0.018 : 0.012;
    rig.body_group.position.y = engine_vib;
    rig.body_group.rotation.z =
      -r_steer * Math.min(1, speed_mag / Math.max(1, def.max_speed)) * roll_strength;

    // Esterço visual acompanha a física dependente da velocidade (mais fechado em manobra, aberto em cruzeiro).
    const speed_ratio = Math.min(1, speed_mag / Math.max(0.5, def.max_speed));
    const speed_steer_factor =
      1 - (1 - def.high_speed_steer_ratio) * Math.pow(speed_ratio, 1.35);
    const visual_wheel_rad = Math.max(
      -0.54,
      Math.min(0.54, r_steer * def.max_steer_rad * speed_steer_factor)
    );
    for (const sp of rig.steer_pivots) {
      const sign = sp.invert ? -1 : 1;
      sp.pivot.rotation.y = visual_wheel_rad * sign;
    }

    // Giro físico real das rodas (cravos + raios).
    for (const w of rig.wheels) {
      w.rotation.x = r_spin;
    }

    if (rig.header_group) {
      const target_header_y = v.work_engaged ? -0.14 : 0.16;
      rig.header_group.position.y +=
        (target_header_y - rig.header_group.position.y) * Math.min(1, dt * 8);
      // Plataforma visual mais larga no Nv. 2 (4 linhas vs 3 linhas).
      const width_scale = v.level >= 2 ? 4 / 3 : 1;
      rig.header_group.scale.x +=
        (width_scale - rig.header_group.scale.x) * Math.min(1, dt * 8);
    }

    if (rig.reel && v.driver !== "none" && v.work_engaged) {
      rig.reel.rotation.x += dt * (speed_mag > 0.2 ? 8.0 : 3.2);
    }

    rig.driver_avatar.visible = v.driver !== "none";

    if (v.kind === "tractor") {
      for (const id of IMPLEMENT_KIND_IDS) {
        const mesh = rig.implements_map[id];
        if (!mesh) continue;
        mesh.visible = v.attached_implement === id;
        const base_y = rig.implement_base_y[id] ?? mesh.position.y;
        const target_y = v.work_engaged ? base_y - 0.16 : base_y + 0.16;
        mesh.position.y += (target_y - mesh.position.y) * Math.min(1, dt * 9);
        const impl_lvl = this.vehicle_system.get_implement_level(id);
        const w_scale =
          impl_lvl >= 2 ? (id === "sprayer_impl" ? 6 / 5 : 4 / 3) : 1;
        mesh.scale.x += (w_scale - mesh.scale.x) * Math.min(1, dt * 8);
      }
    }

    if (rig.grain_mesh && rig.grain_mat) {
      if (v.tank_item && v.tank_amount > 0 && v.tank_capacity > 0) {
        const ratio = Math.min(1, Math.max(0.12, v.tank_amount / v.tank_capacity));
        const h = rig.grain_max_h * ratio;
        rig.grain_mesh.visible = true;
        rig.grain_mesh.scale.set(1, h, 1);
        rig.grain_mesh.position.y = rig.grain_base_y + h * 0.5;
        rig.grain_mat.color.setHex(TANK_CROP_COLORS[v.tank_item]);
      } else {
        rig.grain_mesh.visible = false;
      }
    }
  }
}
