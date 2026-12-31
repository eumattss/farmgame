import * as THREE from "three";
import { cell_key, type WorldGrid } from "../../features/world/world_grid";
import { create_grid_obstacle_mesh } from "./grid_props_factory";

interface ObstacleEntry {
  readonly group: THREE.Group;
  readonly sway_part?: THREE.Object3D;
  readonly base_scale: number;
  readonly phase: number;
  shake_timer: number;
  dirty_transform: boolean;
}

/**
 * Renderiza e anima obstáculos no WorldGrid (vento, shake ao golpear e pulso orgânico quando próximo).
 */
export class GridObstaclesView {
  readonly root = new THREE.Group();
  private readonly entries = new Map<string, ObstacleEntry>();
  private highlighted_key: string | null = null;

  constructor(private readonly world_grid: WorldGrid) {
    this.populate_from_grid();
  }

  private populate_from_grid(): void {
    let idx = 0;
    for (const cell of this.world_grid.get_all_cells()) {
      if (!cell.occupant || cell.occupant.kind !== "obstacle") continue;
      const { group, sway_part } = create_grid_obstacle_mesh(
        cell.occupant.obstacle_id
      );
      const base_scale = group.scale.x;
      group.position.set(cell.gx + 0.5, 0, cell.gz + 0.5);
      group.rotation.y = ((cell.gx * 17 + cell.gz * 31) % 6) * 1.05;
      this.root.add(group);
      this.entries.set(cell_key(cell.gx, cell.gz), {
        group,
        sway_part,
        base_scale,
        phase: idx * 0.75,
        shake_timer: 0,
        dirty_transform: false,
      });
      idx += 1;
    }
  }

  set_highlighted_key(key: string | null): void {
    if (this.highlighted_key === key) return;
    if (this.highlighted_key) {
      const prev = this.entries.get(this.highlighted_key);
      if (prev) prev.dirty_transform = true;
    }
    this.highlighted_key = key;
    if (key) {
      const next = this.entries.get(key);
      if (next) next.dirty_transform = true;
    }
  }

  trigger_hit(gx: number, gz: number): void {
    const entry = this.entries.get(cell_key(gx, gz));
    if (entry) {
      entry.shake_timer = 0.24;
      entry.dirty_transform = true;
    }
  }

  remove_at(gx: number, gz: number): void {
    const key = cell_key(gx, gz);
    const entry = this.entries.get(key);
    if (!entry) return;
    this.root.remove(entry.group);
    this.entries.delete(key);
  }

  update(
    dt: number,
    elapsed_seconds: number,
    focus_x = 0,
    focus_z = 0
  ): void {
    const sway_radius_sq = 48 * 48;
    for (const [key, entry] of this.entries.entries()) {
      const is_hl = key === this.highlighted_key;
      const dx = entry.group.position.x - focus_x;
      const dz = entry.group.position.z - focus_z;
      const near_camera = dx * dx + dz * dz <= sway_radius_sq;

      if (entry.sway_part && near_camera) {
        entry.sway_part.rotation.z =
          Math.sin(elapsed_seconds * 1.65 + entry.phase) * 0.028;
      }

      if (entry.shake_timer > 0) {
        entry.shake_timer = Math.max(0, entry.shake_timer - dt);
        const p = entry.shake_timer / 0.24;
        const wobble = Math.sin(p * Math.PI * 5) * 0.16 * p;
        const squash = Math.sin(p * Math.PI) * 0.14;
        entry.group.rotation.z = wobble;
        entry.group.scale.set(
          entry.base_scale * (1 + squash * 0.6),
          entry.base_scale * (1 - squash),
          entry.base_scale * (1 + squash * 0.6)
        );
        entry.dirty_transform = true;
      } else if (is_hl) {
        entry.group.rotation.z = 0;
        const pulse = 1.09 + Math.sin(elapsed_seconds * 8) * 0.035;
        entry.group.scale.setScalar(entry.base_scale * pulse);
        entry.dirty_transform = true;
      } else if (entry.dirty_transform) {
        entry.group.rotation.z = 0;
        entry.group.scale.setScalar(entry.base_scale);
        entry.dirty_transform = false;
      }
    }
  }
}
