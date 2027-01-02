import * as THREE from "three";
import {
  PLACEABLE_BUILDING_IDS,
  type PlaceableBuildingId,
} from "../../data/buildings/building_catalog";
import { WORLD_GRID_CONSTANTS } from "../../data/world_grid_config";
import type { WorldGrid } from "../../features/world/world_grid";
import {
  create_dirt_path_texture,
  create_farmland_corner_texture,
  create_farmland_edge_texture,
  create_plowed_farmland_texture,
  create_plot_turf_texture,
  create_stubble_farmland_texture,
  create_stylized_material,
} from "../materials/stylized_pbr";
import { create_storage_building_model } from "./storage_buildings";

/**
 * Renderiza terreno natural sem grid no Modo Jogar, grade guia em 100% dos lotes
 * desbloqueados no Modo Construção, cerca dinâmica, estradas contínuas (terra grátis + pavimentada)
 * e lavoura aberta contínua.
 */
export class GridTerrainView {
  readonly root = new THREE.Group();
  private readonly dynamic_group = new THREE.Group();
  private readonly farmland_group = new THREE.Group();
  private readonly build_grid_group = new THREE.Group();
  private readonly land_deed_group = new THREE.Group();
  private readonly deed_overlays = new Map<string, THREE.Mesh>();

  private readonly ghost_mesh: THREE.Mesh;
  private readonly ghost_mat: THREE.MeshBasicMaterial;
  private readonly ghost_model_mat: THREE.MeshStandardMaterial;
  private readonly ghost_models: Readonly<Record<PlaceableBuildingId, THREE.Group>>;
  private active_ghost_building: PlaceableBuildingId | null = null;
  private build_mode_active = false;
  private land_deed_active = false;
  private highlighted_plot_id: string | null = null;

  private readonly unlocked_turf_mat: THREE.MeshStandardMaterial;
  private readonly plot_mask_canvas: HTMLCanvasElement;
  private readonly plot_mask_tex: THREE.CanvasTexture;
  private readonly plot_turf_mesh: THREE.Mesh;
  private readonly plot_stake_mat: THREE.MeshStandardMaterial;
  private readonly plot_stake_cap_mat: THREE.MeshStandardMaterial;
  private readonly fence_mat: THREE.MeshStandardMaterial;
  private readonly main_road_mat: THREE.MeshStandardMaterial;
  private readonly shoulder_mat: THREE.MeshStandardMaterial;
  private readonly farmland_mat: THREE.MeshStandardMaterial;
  private readonly stubble_mat: THREE.MeshStandardMaterial;
  private readonly farmland_edge_mat: THREE.MeshStandardMaterial;
  private readonly farmland_corner_mat: THREE.MeshStandardMaterial;
  private readonly farmland_mesh: THREE.InstancedMesh;
  private readonly raw_farmland_mesh: THREE.InstancedMesh;
  private readonly farmland_edge_mesh: THREE.InstancedMesh;
  private readonly farmland_corner_mesh: THREE.InstancedMesh;
  private readonly surface_dummy = new THREE.Object3D();
  private readonly tile_tint = new THREE.Color();
  private readonly fence_post_geo = new THREE.BoxGeometry(0.16, 0.92, 0.16);
  private readonly fence_rail_geo = new THREE.BoxGeometry(1.0, 0.095, 0.075);

  constructor(private readonly world_grid: WorldGrid) {
    // Máscara alpha unificada e suavizada (blur real) para TODOS os 28 lotes:
    // 1 único draw call, zero costura entre lotes, zero erro de rotação nos cantos!
    this.plot_mask_canvas = document.createElement("canvas");
    this.plot_mask_canvas.width = 512;
    this.plot_mask_canvas.height = 296;
    this.plot_mask_tex = new THREE.CanvasTexture(this.plot_mask_canvas);
    this.plot_mask_tex.wrapS = THREE.ClampToEdgeWrapping;
    this.plot_mask_tex.wrapT = THREE.ClampToEdgeWrapping;

    const plot_turf_tex = create_plot_turf_texture();
    plot_turf_tex.repeat.set(30, 17);
    this.unlocked_turf_mat = create_stylized_material({
      color: 0xffffff,
      map: plot_turf_tex,
      roughness: 0.9,
    });
    this.unlocked_turf_mat.alphaMap = this.plot_mask_tex;
    this.unlocked_turf_mat.transparent = true;
    this.unlocked_turf_mat.depthWrite = false;
    this.unlocked_turf_mat.polygonOffset = true;
    this.unlocked_turf_mat.polygonOffsetFactor = -0.35;
    this.unlocked_turf_mat.polygonOffsetUnits = -1;

    // Cobre x = -59..+59 (118 m) e z = -59..+9 (68 m, encostando rente na estrada sul em z = 9.0).
    this.plot_turf_mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(118, 68),
      this.unlocked_turf_mat
    );
    this.plot_turf_mesh.rotation.x = -Math.PI / 2;
    this.plot_turf_mesh.position.set(0, 0.008, -25);
    this.plot_turf_mesh.receiveShadow = true;
    this.root.add(this.plot_turf_mesh);

    this.plot_stake_mat = create_stylized_material({
      color: 0x7a502f,
      roughness: 0.88,
    });
    this.plot_stake_cap_mat = create_stylized_material({
      color: 0xf4e3bd,
      roughness: 0.72,
    });

    this.fence_mat = create_stylized_material({
      color: 0x94633a,
      roughness: 0.86,
      rim_color: 0xffe4bd,
      rim_strength: 0.18,
    });
    const main_tex = create_dirt_path_texture();
    main_tex.repeat.set(34, 2);
    this.main_road_mat = create_stylized_material({
      color: 0xba9e74,
      map: main_tex,
      roughness: 0.92,
    });
    this.main_road_mat.polygonOffset = true;
    this.main_road_mat.polygonOffsetFactor = -2;
    this.main_road_mat.polygonOffsetUnits = -2;

    this.shoulder_mat = create_stylized_material({
      color: 0x987d56,
      roughness: 0.96,
    });
    this.shoulder_mat.polygonOffset = true;
    this.shoulder_mat.polygonOffsetFactor = -1;
    this.shoulder_mat.polygonOffsetUnits = -1;

    this.farmland_mat = create_stylized_material({
      color: 0xffffff,
      map: create_plowed_farmland_texture(),
      roughness: 0.95,
    });
    this.farmland_mat.polygonOffset = true;
    this.farmland_mat.polygonOffsetFactor = -2;
    this.farmland_mat.polygonOffsetUnits = -2;

    this.stubble_mat = create_stylized_material({
      color: 0xffffff,
      map: create_stubble_farmland_texture(),
      roughness: 0.95,
    });
    this.stubble_mat.polygonOffset = true;
    this.stubble_mat.polygonOffsetFactor = -2;
    this.stubble_mat.polygonOffsetUnits = -2;

    this.farmland_edge_mat = new THREE.MeshStandardMaterial({
      map: create_farmland_edge_texture(),
      roughness: 0.95,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.farmland_corner_mat = new THREE.MeshStandardMaterial({
      map: create_farmland_corner_texture(),
      roughness: 0.95,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });

    // Planos rentes persistentes (2 triângulos/m², sem degrau 3D e sem frustum culling na origem).
    const max_soil_tiles = 8192;
    const soil_plane_geo = new THREE.PlaneGeometry(1.008, 1.008);
    soil_plane_geo.rotateX(-Math.PI / 2);

    this.farmland_mesh = new THREE.InstancedMesh(
      soil_plane_geo,
      this.farmland_mat,
      max_soil_tiles
    );
    this.farmland_mesh.receiveShadow = true;
    this.farmland_mesh.frustumCulled = false;
    this.farmland_mesh.count = 0;

    this.raw_farmland_mesh = new THREE.InstancedMesh(
      soil_plane_geo,
      this.stubble_mat,
      max_soil_tiles
    );
    this.raw_farmland_mesh.receiveShadow = true;
    this.raw_farmland_mesh.frustumCulled = false;
    this.raw_farmland_mesh.count = 0;

    // Bordas orgânicas auto-tiled (tufinhos de grama cobrindo a costura reta sem linha sólida!).
    const edge_geo = new THREE.PlaneGeometry(1.0, 0.36);
    edge_geo.rotateX(-Math.PI / 2);
    this.farmland_edge_mesh = new THREE.InstancedMesh(
      edge_geo,
      this.farmland_edge_mat,
      max_soil_tiles * 2
    );
    this.farmland_edge_mesh.receiveShadow = true;
    this.farmland_edge_mesh.frustumCulled = false;
    this.farmland_edge_mesh.count = 0;

    const corner_geo = new THREE.PlaneGeometry(0.36, 0.36);
    corner_geo.rotateX(-Math.PI / 2);
    this.farmland_corner_mesh = new THREE.InstancedMesh(
      corner_geo,
      this.farmland_corner_mat,
      max_soil_tiles
    );
    this.farmland_corner_mesh.receiveShadow = true;
    this.farmland_corner_mesh.frustumCulled = false;
    this.farmland_corner_mesh.count = 0;

    this.farmland_group.add(
      this.farmland_mesh,
      this.raw_farmland_mesh,
      this.farmland_edge_mesh,
      this.farmland_corner_mesh
    );

    this.root.add(this.dynamic_group);
    this.root.add(this.farmland_group);
    this.build_grid_group.visible = false;
    this.root.add(this.build_grid_group);
    this.land_deed_group.visible = false;
    this.root.add(this.land_deed_group);

    this.ghost_mat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.ghost_mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.06, 1),
      this.ghost_mat
    );
    this.ghost_mesh.visible = false;
    this.root.add(this.ghost_mesh);

    this.ghost_model_mat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x1e4d2b,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.5,
      roughness: 0.55,
      depthWrite: false,
    });
    const ghost_map = {} as Record<PlaceableBuildingId, THREE.Group>;
    for (const id of PLACEABLE_BUILDING_IDS) {
      const m = this.make_ghost_model(create_storage_building_model(id));
      ghost_map[id] = m;
      this.root.add(m);
    }
    this.ghost_models = ghost_map;

    this.rebuild();
  }

  private make_ghost_model(group: THREE.Group): THREE.Group {
    group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.material = this.ghost_model_mat;
        child.castShadow = false;
        child.receiveShadow = false;
      }
    });
    group.visible = false;
    return group;
  }

  set_build_mode(active: boolean): void {
    this.build_mode_active = active;
    this.build_grid_group.visible = active;
    if (!active) {
      this.ghost_mesh.visible = false;
      this.land_deed_active = false;
      this.land_deed_group.visible = false;
      this.hide_ghost_models();
    }
  }

  set_land_deed_mode(active: boolean): void {
    this.land_deed_active = active;
    this.land_deed_group.visible = active;
  }

  private hide_ghost_models(): void {
    this.active_ghost_building = null;
    for (const id of PLACEABLE_BUILDING_IDS) {
      this.ghost_models[id].visible = false;
    }
  }

  set_highlighted_plot(plot_id: string | null): void {
    this.highlighted_plot_id = plot_id;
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
    if (!this.build_mode_active || !visible) {
      this.ghost_mesh.visible = false;
      this.hide_ghost_models();
      return;
    }
    const cx = gx + width * 0.5;
    const cz = gz + height * 0.5;
    const hex = valid ? 0x4ade80 : 0xf87171;
    this.ghost_mesh.visible = true;
    this.ghost_mesh.scale.set(width - 0.04, 1, height - 0.04);
    this.ghost_mesh.position.set(cx, 0.04, cz);
    this.ghost_mat.color.setHex(hex);

    this.hide_ghost_models();
    if (building_id) {
      const model = this.ghost_models[building_id];
      model.position.set(cx, 0.01, cz);
      model.rotation.y = rotation * (Math.PI / 2);
      model.visible = true;
      this.active_ghost_building = building_id;
      this.ghost_model_mat.color.setHex(hex);
      this.ghost_model_mat.emissive.setHex(valid ? 0x1e5c30 : 0x7f1d1d);
    }
  }

  rebuild(): void {
    this.dynamic_group.clear();
    this.build_grid_group.clear();
    this.land_deed_group.clear();
    this.deed_overlays.clear();

    this.build_plots_and_guide_grid();
    this.build_continuous_surfaces();
    this.rebuild_farmland_only();
    this.build_placed_buildings();
    this.build_perimeter_fences();
  }

  /**
   * Atualiza in-place os InstancedMesh de solo arado/não arado + bordas orgânicas auto-tiled (< 0.2 ms),
   * eliminando o corte seco nas quinas dos campos e suavizando a repetição 1×1 com tintura orgânica.
   */
  rebuild_farmland_only(): void {
    let farm_idx = 0;
    let raw_idx = 0;
    let edge_idx = 0;
    let corner_idx = 0;
    const max_soil = this.farmland_mesh.instanceMatrix.count;
    const max_edge = this.farmland_edge_mesh.instanceMatrix.count;
    const max_corner = this.farmland_corner_mesh.instanceMatrix.count;
    this.surface_dummy.scale.set(1, 1, 1);

    const is_farm = (gx: number, gz: number): boolean => {
      const c = this.world_grid.get_cell(gx, gz);
      return c?.surface === "farmland" || c?.surface === "farmland_raw";
    };

    for (const cell of this.world_grid.get_all_cells()) {
      const is_plowed = cell.surface === "farmland";
      const is_raw = cell.surface === "farmland_raw";
      if (!is_plowed && !is_raw) continue;

      const cx = cell.gx + 0.5;
      const cz = cell.gz + 0.5;
      // Variação orgânica suave em world-space para quebrar sensação de grade repetitiva 1×1.
      const wave =
        Math.sin(cell.gx * 0.55 + cell.gz * 0.35) * 0.032 +
        Math.cos(cell.gx * 0.28 - cell.gz * 0.62) * 0.024;
      this.tile_tint.setRGB(1 + wave, 1 + wave * 0.92, 1 + wave * 0.78);

      this.surface_dummy.rotation.set(0, 0, 0);
      if (is_plowed) {
        if (farm_idx < max_soil) {
          this.surface_dummy.position.set(cx, 0.018, cz);
          this.surface_dummy.updateMatrix();
          this.farmland_mesh.setMatrixAt(farm_idx, this.surface_dummy.matrix);
          this.farmland_mesh.setColorAt(farm_idx, this.tile_tint);
          farm_idx += 1;
        }
      } else if (raw_idx < max_soil) {
        this.surface_dummy.position.set(cx, 0.016, cz);
        this.surface_dummy.updateMatrix();
        this.raw_farmland_mesh.setMatrixAt(raw_idx, this.surface_dummy.matrix);
        this.raw_farmland_mesh.setColorAt(raw_idx, this.tile_tint);
        raw_idx += 1;
      }

      // Auto-tiling de borda orgânica nas divisas entre lavoura e grama.
      const open_n = !is_farm(cell.gx, cell.gz - 1);
      const open_s = !is_farm(cell.gx, cell.gz + 1);
      const open_w = !is_farm(cell.gx - 1, cell.gz);
      const open_e = !is_farm(cell.gx + 1, cell.gz);

      const push_edge = (ex: number, ez: number, rot_y: number) => {
        if (edge_idx >= max_edge) return;
        this.surface_dummy.position.set(ex, 0.022, ez);
        this.surface_dummy.rotation.set(0, rot_y, 0);
        this.surface_dummy.updateMatrix();
        this.farmland_edge_mesh.setMatrixAt(edge_idx++, this.surface_dummy.matrix);
      };
      const push_corner = (kx: number, kz: number, rot_y: number) => {
        if (corner_idx >= max_corner) return;
        this.surface_dummy.position.set(kx, 0.022, kz);
        this.surface_dummy.rotation.set(0, rot_y, 0);
        this.surface_dummy.updateMatrix();
        this.farmland_corner_mesh.setMatrixAt(corner_idx++, this.surface_dummy.matrix);
      };

      // Plane com v=0 em -Z (lado terra) e v=1 em +Z (lado grama), centrado exatamente na quina (±0.50)
      // para cobrir a linha reta sem criar barra sólida nem cruzar nas pontas!
      const edge_offset = 0.51;
      if (open_s) push_edge(cx, cz + edge_offset, 0);
      if (open_n) push_edge(cx, cz - edge_offset, Math.PI);
      if (open_e) push_edge(cx + edge_offset, cz, Math.PI / 2);
      if (open_w) push_edge(cx - edge_offset, cz, -Math.PI / 2);

      // Cantos externos suavizados alinhados à quina (±0.52).
      const corner_offset = 0.52;
      if (open_s && open_e) push_corner(cx + corner_offset, cz + corner_offset, 0);
      if (open_n && open_e) push_corner(cx + corner_offset, cz - corner_offset, Math.PI / 2);
      if (open_n && open_w) push_corner(cx - corner_offset, cz - corner_offset, Math.PI);
      if (open_s && open_w) push_corner(cx - corner_offset, cz + corner_offset, -Math.PI / 2);
    }

    this.farmland_mesh.count = farm_idx;
    this.farmland_mesh.instanceMatrix.needsUpdate = true;
    if (this.farmland_mesh.instanceColor) this.farmland_mesh.instanceColor.needsUpdate = true;

    this.raw_farmland_mesh.count = raw_idx;
    this.raw_farmland_mesh.instanceMatrix.needsUpdate = true;
    if (this.raw_farmland_mesh.instanceColor) this.raw_farmland_mesh.instanceColor.needsUpdate = true;

    this.farmland_edge_mesh.count = edge_idx;
    this.farmland_edge_mesh.instanceMatrix.needsUpdate = true;

    this.farmland_corner_mesh.count = corner_idx;
    this.farmland_corner_mesh.instanceMatrix.needsUpdate = true;
  }

  private build_placed_buildings(): void {
    const global_storage = this.world_grid.get_storage_status();
    const global_ratio =
      global_storage.capacity > 0
        ? Math.min(1, global_storage.used / global_storage.capacity)
        : 0;
    for (const b of this.world_grid.get_placed_buildings()) {
      const fill_ratio =
        b.storage_capacity > 0 ? global_ratio : 0;
      const model = create_storage_building_model(b.building_id, {
        stored_item: global_ratio > 0 ? "wheat" : null,
        fill_ratio,
        level: b.level,
      });
      model.position.set(
        b.origin_x + b.width * 0.5,
        0,
        b.origin_z + b.height * 0.5
      );
      model.rotation.y = b.rotation * (Math.PI / 2);
      this.dynamic_group.add(model);
    }
  }

  private build_plots_and_guide_grid(): void {
    const plots = this.world_grid.get_plots();
    const unlocked_keys = new Set<string>();
    for (const p of plots) {
      if (this.world_grid.is_plot_unlocked(p.id)) {
        unlocked_keys.add(`${p.origin_x},${p.origin_z}`);
      }
    }
    const adjacent_ids = new Set(
      this.world_grid.get_adjacent_locked_plots().map((p) => p.id)
    );
    const stake_geo = new THREE.CylinderGeometry(0.065, 0.075, 0.42, 6);
    const cap_geo = new THREE.BoxGeometry(0.14, 0.07, 0.14);
    const stake_coords: [number, number][] = [];
    const added_stakes = new Set<string>();

    const add_border_stake = (sx: number, sz: number) => {
      const k = `${sx},${sz}`;
      if (added_stakes.has(k)) return;
      added_stakes.add(k);
      stake_coords.push([sx, sz]);
    };

    // Atualiza a máscara alpha unificada (Canvas 512×296 com blur real) para transição orgânica perfeita!
    const mask_ctx = this.plot_mask_canvas.getContext("2d");
    if (mask_ctx) {
      const cw = this.plot_mask_canvas.width;
      const ch = this.plot_mask_canvas.height;
      mask_ctx.filter = "none";
      mask_ctx.fillStyle = "#000000";
      mask_ctx.fillRect(0, 0, cw, ch);

      const to_px_x = (wx: number) => ((wx - -59) / 118) * cw;
      const to_px_y = (wz: number) => ((wz - -59) / 68) * ch;

      // Camada borrada cria o degradê suave e 100% redondo em todos os lados e cantos externos.
      mask_ctx.filter = "blur(6px)";
      mask_ctx.fillStyle = "#ffffff";
      for (const plot of plots) {
        if (!this.world_grid.is_plot_unlocked(plot.id)) continue;
        const is_south_front = plot.origin_z === -8;
        const x0 = to_px_x(plot.origin_x);
        const y0 = to_px_y(plot.origin_z);
        const x1 = to_px_x(plot.origin_x + plot.width);
        // Na borda sul (estrada em z = 9), estende além do canvas para ficar 100% sólido até o acostamento!
        const y1 = is_south_front ? ch + 18 : to_px_y(plot.origin_z + plot.height);
        mask_ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
      mask_ctx.filter = "none";
      this.plot_mask_tex.needsUpdate = true;
    }

    const STAKE_STEP = 4;

    for (const plot of plots) {
      const unlocked = this.world_grid.is_plot_unlocked(plot.id);
      const cx = plot.origin_x + plot.width * 0.5;
      const cz = plot.origin_z + plot.height * 0.5;

      if (unlocked) {
        const is_south_front = plot.origin_z === -8;
        const has_n = unlocked_keys.has(`${plot.origin_x},${plot.origin_z - plot.height}`);
        const has_s = unlocked_keys.has(`${plot.origin_x},${plot.origin_z + plot.height}`) || is_south_front;
        const has_w = unlocked_keys.has(`${plot.origin_x - plot.width},${plot.origin_z}`);
        const has_e = unlocked_keys.has(`${plot.origin_x + plot.width},${plot.origin_z}`);

        // Piquetes de madeira com ponta pintada a cada 4 tiles em todas as divisas externas (sem colisão).
        if (!has_n) {
          for (let dx = 0; dx <= plot.width; dx += STAKE_STEP) {
            add_border_stake(plot.origin_x + dx, plot.origin_z);
          }
        }
        if (!has_s) {
          for (let dx = 0; dx <= plot.width; dx += STAKE_STEP) {
            add_border_stake(plot.origin_x + dx, plot.origin_z + plot.height);
          }
        }
        if (!has_w) {
          for (let dz = 0; dz <= plot.height; dz += STAKE_STEP) {
            add_border_stake(plot.origin_x, plot.origin_z + dz);
          }
        }
        if (!has_e) {
          for (let dz = 0; dz <= plot.height; dz += STAKE_STEP) {
            add_border_stake(plot.origin_x + plot.width, plot.origin_z + dz);
          }
        }

        // Grade guia nítida em qualquer distância (sem fade / z-fighting ao afastar a câmera!).
        const grid = new THREE.GridHelper(
          plot.width,
          plot.width,
          0xffffff,
          0xffffff
        );
        const mat = grid.material as THREE.LineBasicMaterial;
        mat.transparent = true;
        mat.opacity = 0.36;
        mat.depthWrite = false;
        mat.fog = false;
        grid.position.set(cx, 0.085, cz);
        grid.renderOrder = 6;
        this.build_grid_group.add(grid);
      } else if (adjacent_ids.has(plot.id)) {
        // Destaque limpo sobre lotes vizinhos quando comprando Título de Terra.
        const overlay = new THREE.Mesh(
          new THREE.PlaneGeometry(plot.width - 0.4, plot.height - 0.4),
          new THREE.MeshBasicMaterial({
            color: 0x4ade80,
            transparent: true,
            opacity: 0.26,
            depthWrite: false,
          })
        );
        overlay.rotation.x = -Math.PI / 2;
        overlay.position.set(cx, 0.024, cz);
        this.land_deed_group.add(overlay);
        this.deed_overlays.set(plot.id, overlay);
      }
    }

    // Instancia todos os piquetes de limite em apenas 2 draw calls (madeira + ponta pintada).
    if (stake_coords.length > 0) {
      const dummy = new THREE.Object3D();
      const posts = new THREE.InstancedMesh(
        stake_geo,
        this.plot_stake_mat,
        stake_coords.length
      );
      posts.castShadow = true;
      posts.receiveShadow = true;
      posts.frustumCulled = false;

      const caps = new THREE.InstancedMesh(
        cap_geo,
        this.plot_stake_cap_mat,
        stake_coords.length
      );
      caps.castShadow = true;
      caps.frustumCulled = false;

      stake_coords.forEach(([sx, sz], i) => {
        dummy.position.set(sx, 0.2, sz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        posts.setMatrixAt(i, dummy.matrix);

        dummy.position.set(sx, 0.42, sz);
        dummy.updateMatrix();
        caps.setMatrixAt(i, dummy.matrix);
      });
      posts.instanceMatrix.needsUpdate = true;
      caps.instanceMatrix.needsUpdate = true;
      this.dynamic_group.add(posts, caps);
    }
  }

  private build_continuous_surfaces(): void {
    // Estrada principal pública dividida em 2 trechos (leste e oeste da ponte de madeira sobre o rio).
    const road_len =
      WORLD_GRID_CONSTANTS.main_road_max_z -
      WORLD_GRID_CONSTANTS.main_road_min_z +
      1;
    const road_cz =
      (WORLD_GRID_CONSTANTS.main_road_min_z +
        WORLD_GRID_CONSTANTS.main_road_max_z +
        1) *
      0.5;

    const segments: readonly [number, number][] = [
      [WORLD_GRID_CONSTANTS.main_road_min_x, WORLD_GRID_CONSTANTS.bridge_min_x],
      [WORLD_GRID_CONSTANTS.bridge_max_x, WORLD_GRID_CONSTANTS.main_road_max_x + 1],
    ];

    for (const [x1, x2] of segments) {
      const seg_w = x2 - x1;
      if (seg_w <= 0) continue;
      const seg_cx = (x1 + x2) * 0.5;

      const shoulder = new THREE.Mesh(
        new THREE.PlaneGeometry(seg_w + 0.1, road_len + 0.6),
        this.shoulder_mat
      );
      shoulder.rotation.x = -Math.PI / 2;
      shoulder.position.set(seg_cx, 0.01, road_cz);
      shoulder.receiveShadow = true;
      this.dynamic_group.add(shoulder);

      const main_strip = new THREE.Mesh(
        new THREE.PlaneGeometry(seg_w + 0.1, road_len),
        this.main_road_mat
      );
      main_strip.rotation.x = -Math.PI / 2;
      main_strip.position.set(seg_cx, 0.016, road_cz);
      main_strip.receiveShadow = true;
      this.dynamic_group.add(main_strip);
    }
  }

  private build_perimeter_fences(): void {
    const segments = this.world_grid.get_perimeter_fence_segments();
    if (segments.length === 0) return;

    const post_keys = new Set<string>();
    const post_coords: [number, number][] = [];
    const add_post = (x: number, z: number) => {
      const k = `${x},${z}`;
      if (!post_keys.has(k)) {
        post_keys.add(k);
        post_coords.push([x, z]);
      }
    };

    for (const s of segments) {
      add_post(s.x1, s.z1);
      add_post(s.x2, s.z2);
    }

    const dummy = new THREE.Object3D();

    const posts_mesh = new THREE.InstancedMesh(
      this.fence_post_geo,
      this.fence_mat,
      post_coords.length
    );
    posts_mesh.castShadow = true;
    posts_mesh.receiveShadow = true;
    posts_mesh.frustumCulled = false;
    post_coords.forEach(([x, z], i) => {
      dummy.position.set(x, 0.44, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      posts_mesh.setMatrixAt(i, dummy.matrix);
    });
    posts_mesh.instanceMatrix.needsUpdate = true;
    this.dynamic_group.add(posts_mesh);

    const rails_mesh = new THREE.InstancedMesh(
      this.fence_rail_geo,
      this.fence_mat,
      segments.length * 2
    );
    rails_mesh.castShadow = true;
    rails_mesh.frustumCulled = false;
    let r_idx = 0;
    for (const s of segments) {
      const mx = (s.x1 + s.x2) * 0.5;
      const mz = (s.z1 + s.z2) * 0.5;
      const len = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
      const vertical = Math.abs(s.x1 - s.x2) < 0.001;
      for (const ry of [0.3, 0.62]) {
        dummy.position.set(mx, ry, mz);
        dummy.rotation.set(0, vertical ? Math.PI / 2 : 0, 0);
        dummy.scale.set(len + 0.06, 1, 1);
        dummy.updateMatrix();
        rails_mesh.setMatrixAt(r_idx++, dummy.matrix);
      }
    }
    dummy.scale.set(1, 1, 1);
    rails_mesh.instanceMatrix.needsUpdate = true;
    this.dynamic_group.add(rails_mesh);

    for (const gx of [
      WORLD_GRID_CONSTANTS.gate_min_x,
      WORLD_GRID_CONSTANTS.gate_max_x + 1,
    ]) {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 1.32, 0.26),
        this.fence_mat
      );
      pillar.position.set(gx, 0.62, WORLD_GRID_CONSTANTS.fence_max_z);
      pillar.castShadow = true;
      this.dynamic_group.add(pillar);
    }
  }

  update(elapsed_seconds: number): void {
    if (this.ghost_mesh.visible) {
      this.ghost_mat.opacity = 0.34 + Math.sin(elapsed_seconds * 6) * 0.08;
    }
    if (this.active_ghost_building) {
      this.ghost_model_mat.opacity = 0.48 + Math.sin(elapsed_seconds * 6) * 0.08;
    }
    if (this.land_deed_active) {
      const pulse = 0.2 + Math.sin(elapsed_seconds * 4.5) * 0.06;
      for (const [plot_id, mesh] of this.deed_overlays.entries()) {
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = plot_id === this.highlighted_plot_id ? 0.52 : pulse;
      }
    }
  }
}
