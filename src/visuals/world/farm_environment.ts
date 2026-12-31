import * as THREE from "three";
import type { PlaceableBuildingId } from "../../data/buildings/building_catalog";
import type { FarmingSystem } from "../../features/farming/farming_system";
import type { WorldGrid } from "../../features/world/world_grid";
import {
  create_meadow_texture,
  create_stylized_material,
} from "../materials/stylized_pbr";
import { create_stylized_tree } from "./farm_props";
import { FarmingView } from "./farming_view";
import { GridObstaclesView } from "./grid_obstacles_view";
import { GridTerrainView } from "./grid_terrain_view";
import { WestRiverView } from "./west_river_view";

/**
 * Cenário 3D natural da fazenda alinhado ao WorldGrid (sem casa fixa inicial).
 */
export class FarmEnvironment {
  private readonly root = new THREE.Group();
  private readonly terrain_view: GridTerrainView;
  private readonly obstacles_view: GridObstaclesView;
  private readonly farming_view: FarmingView;
  private readonly west_river: WestRiverView;
  private readonly bg_sway_canopies: THREE.Object3D[] = [];

  constructor(
    scene: THREE.Scene,
    world_grid: WorldGrid,
    farming_system: FarmingSystem
  ) {
    this.build_meadow_backdrop();

    this.terrain_view = new GridTerrainView(world_grid);
    this.root.add(this.terrain_view.root);

    this.west_river = new WestRiverView();
    this.root.add(this.west_river.root);

    this.obstacles_view = new GridObstaclesView(world_grid);
    this.root.add(this.obstacles_view.root);

    this.farming_view = new FarmingView(farming_system);
    this.root.add(this.farming_view.root);

    this.build_perimeter_decor();
    scene.add(this.root);
  }

  rebuild_terrain(full = true): void {
    if (full) this.terrain_view.rebuild();
    else this.terrain_view.rebuild_farmland_only();
  }

  set_build_mode(active: boolean): void {
    this.terrain_view.set_build_mode(active);
  }

  set_land_deed_mode(active: boolean): void {
    this.terrain_view.set_land_deed_mode(active);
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
    this.terrain_view.set_build_preview(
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
    this.obstacles_view.set_highlighted_key(obstacle_key);
    this.terrain_view.set_highlighted_plot(plot_id);
  }

  trigger_obstacle_hit(gx: number, gz: number): void {
    this.obstacles_view.trigger_hit(gx, gz);
  }

  remove_obstacle_at(gx: number, gz: number): void {
    this.obstacles_view.remove_at(gx, gz);
  }

  update(
    dt: number,
    elapsed_seconds: number,
    focus_x = 0,
    focus_z = 0
  ): void {
    this.terrain_view.update(elapsed_seconds);
    this.west_river.update(dt, elapsed_seconds);
    this.obstacles_view.update(dt, elapsed_seconds, focus_x, focus_z);
    this.farming_view.update(elapsed_seconds);

    for (let i = 0; i < this.bg_sway_canopies.length; i += 1) {
      const canopy = this.bg_sway_canopies[i];
      if (canopy) {
        canopy.rotation.z = Math.sin(elapsed_seconds * 1.5 + i * 0.8) * 0.025;
      }
    }
  }

  private build_meadow_backdrop(): void {
    const meadow = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 175),
      create_stylized_material({
        color: 0xffffff,
        map: create_meadow_texture(),
        roughness: 0.94,
      })
    );
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.set(0, 0, -22);
    meadow.receiveShadow = true;
    this.root.add(meadow);
  }

  private build_perimeter_decor(): void {
    const bg_trees: readonly [number, number, "oak" | "pine", number][] = [
      // Outra margem do rio oeste (x < -66)
      [-69.5, -52.0, "pine", 1.25],
      [-69.0, -32.0, "oak", 1.25],
      [-69.5, -14.0, "pine", 1.2],
      [-69.0, 2.0, "oak", 1.2],
      // Borda leste fora do cercado (+58)
      [61.5, -52.0, "pine", 1.25],
      [61.0, -32.0, "oak", 1.25],
      [61.5, -14.0, "pine", 1.2],
      [61.0, 2.0, "oak", 1.2],
      // Fundo norte fora do cercado (-58)
      [-42.0, -61.5, "oak", 1.25],
      [-14.0, -61.5, "pine", 1.2],
      [14.0, -61.5, "oak", 1.25],
      [42.0, -61.5, "pine", 1.2],
      // Margem sul abaixo da estrada principal horizontal
      [-52.0, 16.5, "oak", 1.15],
      [-30.0, 16.2, "pine", 1.15],
      [-12.0, 16.5, "oak", 1.2],
      [10.0, 16.5, "oak", 1.2],
      [28.0, 16.2, "pine", 1.15],
      [48.0, 16.5, "oak", 1.2],
    ];
    bg_trees.forEach(([x, z, variant, scale], idx) => {
      const { group, canopy } = create_stylized_tree(variant);
      group.position.set(x, 0, z);
      group.scale.setScalar(scale);
      group.rotation.y = idx * 1.3;
      this.root.add(group);
      this.bg_sway_canopies.push(canopy);
    });
  }
}
