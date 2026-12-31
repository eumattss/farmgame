import {
  VEHICLE_CATALOG,
  type VehicleKindId,
} from "../../data/vehicles/vehicle_catalog";
import { WORLD_GRID_CONSTANTS } from "../../data/world_grid_config";
import type { WorldGrid } from "../world/world_grid";

export interface VehicleBodyLike {
  readonly id: string;
  readonly kind: VehicleKindId;
  readonly x: number;
  readonly z: number;
  readonly facing_angle: number;
  readonly speed: number;
}

export interface VehicleCapsuleCircle {
  readonly x: number;
  readonly z: number;
  readonly r: number;
}

export function clamp_num(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Representa o chassi do veículo como cápsula orientada de 2 círculos (dianteiro e traseiro)
 * para colisões precisas sem atravessamento entre veículos, cercas ou construções.
 */
export function get_vehicle_capsule_circles(
  kind: VehicleKindId,
  x: number,
  z: number,
  facing_angle: number
): [VehicleCapsuleCircle, VehicleCapsuleCircle] {
  const def = VEHICLE_CATALOG[kind];
  const off = def.half_length * 0.56;
  const sx = Math.sin(facing_angle) * off;
  const sz = Math.cos(facing_angle) * off;
  return [
    { x: x + sx, z: z + sz, r: def.body_radius },
    { x: x - sx, z: z - sz, r: def.body_radius },
  ];
}

/**
 * Resolve deslocamento do veículo contra limites, construções/obstáculos, cercas
 * e cápsulas físicas de todos os outros veículos (impedindo atravessamento!).
 */
export function resolve_vehicle_motion(
  mover: VehicleBodyLike,
  mx: number,
  mz: number,
  world_grid: WorldGrid,
  all_vehicles: readonly VehicleBodyLike[]
): { x: number; z: number; collided: boolean; hit_vehicle_id: string | null } {
  const def = VEHICLE_CATALOG[mover.kind];
  let nx = clamp_num(
    mover.x + mx,
    WORLD_GRID_CONSTANTS.bounds_min_x + def.radius,
    WORLD_GRID_CONSTANTS.bounds_max_x - def.radius
  );
  let nz = clamp_num(
    mover.z + mz,
    WORLD_GRID_CONSTANTS.bounds_min_z + def.radius,
    WORLD_GRID_CONSTANTS.bounds_max_z - def.radius
  );
  let collided = false;
  let hit_vehicle_id: string | null = null;

  for (let iter = 0; iter < 2; iter += 1) {
    const colliders = world_grid.get_colliders_near(nx, nz, 3);
    const mover_circles = get_vehicle_capsule_circles(
      mover.kind,
      nx,
      nz,
      mover.facing_angle
    );

    for (const obs of colliders) {
      for (const mc of mover_circles) {
        const dx = mc.x - obs.x;
        const dz = mc.z - obs.z;
        const d = Math.hypot(dx, dz);
        const min_d = mc.r + obs.radius;
        if (d < min_d) {
          collided = true;
          if (d > 0.0001) {
            const push = min_d - d;
            nx += (dx / d) * push;
            nz += (dz / d) * push;
          } else {
            nx = mover.x;
            nz = mover.z;
          }
        }
      }
    }

    for (const seg of world_grid.get_perimeter_fence_segments()) {
      const sx = seg.x2 - seg.x1;
      const sz = seg.z2 - seg.z1;
      const l2 = sx * sx + sz * sz;
      const t =
        l2 > 0
          ? clamp_num(((nx - seg.x1) * sx + (nz - seg.z1) * sz) / l2, 0, 1)
          : 0;
      const px = seg.x1 + t * sx;
      const pz = seg.z1 + t * sz;
      const dx = nx - px;
      const dz = nz - pz;
      const d = Math.hypot(dx, dz);
      const min_d = def.body_radius + (seg.half_thickness ?? 0.09);
      if (d < min_d && d > 0.0001) {
        collided = true;
        const push = min_d - d;
        nx += (dx / d) * push;
        nz += (dz / d) * push;
      }
    }

    // Colisão física veículo × veículo (cápsula contra cápsula).
    const updated_circles = get_vehicle_capsule_circles(
      mover.kind,
      nx,
      nz,
      mover.facing_angle
    );
    for (const other of all_vehicles) {
      if (other.id === mover.id) continue;
      if (Math.hypot(other.x - nx, other.z - nz) > 5.2) continue;
      const other_circles = get_vehicle_capsule_circles(
        other.kind,
        other.x,
        other.z,
        other.facing_angle
      );
      for (const mc of updated_circles) {
        for (const oc of other_circles) {
          const dx = mc.x - oc.x;
          const dz = mc.z - oc.z;
          const d = Math.hypot(dx, dz);
          const min_d = mc.r + oc.r + 0.06;
          if (d < min_d) {
            collided = true;
            hit_vehicle_id = other.id;
            if (d > 0.0001) {
              const push = min_d - d;
              nx += (dx / d) * push;
              nz += (dz / d) * push;
            } else {
              nx += Math.cos(mover.facing_angle) * 0.25;
              nz -= Math.sin(mover.facing_angle) * 0.25;
            }
          }
        }
      }
    }
  }

  nx = clamp_num(
    nx,
    WORLD_GRID_CONSTANTS.bounds_min_x + def.radius,
    WORLD_GRID_CONSTANTS.bounds_max_x - def.radius
  );
  nz = clamp_num(
    nz,
    WORLD_GRID_CONSTANTS.bounds_min_z + def.radius,
    WORLD_GRID_CONSTANTS.bounds_max_z - def.radius
  );

  return { x: nx, z: nz, collided, hit_vehicle_id };
}
