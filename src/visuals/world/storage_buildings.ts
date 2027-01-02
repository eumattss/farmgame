import * as THREE from "three";
import type { PlaceableBuildingId } from "../../data/buildings/building_catalog";
import type { StoredFarmItemId } from "../../features/world/world_grid";
import { create_stylized_material } from "../materials/stylized_pbr";
import {
  create_flower_bed_model,
  create_garden_lamp_model,
  create_rustic_well_model,
  create_wood_bench_model,
} from "./cosmetic_props";
import {
  create_farm_house_model,
  create_garage_model,
} from "./infra_buildings";
import { create_chicken_coop_model } from "./livestock_buildings";

export interface StorageVisualState {
  readonly stored_item: StoredFarmItemId | null;
  readonly fill_ratio: number;
  readonly level?: number;
}

const CROP_SILO_COLORS: Readonly<Record<StoredFarmItemId, number>> = {
  hay: 0x76b843,
  corn: 0xf5cc2f,
  wheat: 0xe3b136,
  soy: 0xc9b465,
};

const crop_indicator_mats = new Map<StoredFarmItemId, THREE.MeshStandardMaterial>();
function get_crop_indicator_mat(item_id: StoredFarmItemId): THREE.MeshStandardMaterial {
  let mat = crop_indicator_mats.get(item_id);
  if (!mat) {
    mat = create_stylized_material({
      color: CROP_SILO_COLORS[item_id],
      roughness: 0.45,
      emissive: CROP_SILO_COLORS[item_id],
      emissive_intensity: 0.22,
    });
    crop_indicator_mats.set(item_id, mat);
  }
  return mat;
}

function add_silo_level_gauge(
  parent: THREE.Group,
  x: number,
  z: number,
  base_y: number,
  gauge_h: number,
  state?: StorageVisualState
): void {
  const m = mats();
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, gauge_h + 0.12, 0.1),
    m.asphalt
  );
  frame.position.set(x, base_y + gauge_h * 0.5, z);
  parent.add(frame);

  if (state?.stored_item && state.fill_ratio > 0.001) {
    const ratio = Math.min(1, Math.max(0.06, state.fill_ratio));
    const fill_h = gauge_h * ratio;
    const fill = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, fill_h, 0.12),
      get_crop_indicator_mat(state.stored_item)
    );
    fill.position.set(x, base_y + fill_h * 0.5, z + 0.015);
    parent.add(fill);
  }
}

function enable_shadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

interface StorageSharedMats {
  readonly concrete: THREE.MeshStandardMaterial;
  readonly asphalt: THREE.MeshStandardMaterial;
  readonly stripe: THREE.MeshStandardMaterial;
  readonly wood: THREE.MeshStandardMaterial;
  readonly grain: THREE.MeshStandardMaterial;
  readonly metal: THREE.MeshStandardMaterial;
  readonly steel: THREE.MeshStandardMaterial;
  readonly roof_red: THREE.MeshStandardMaterial;
  readonly roof_blue: THREE.MeshStandardMaterial;
}

let shared_mats: StorageSharedMats | null = null;

function mats(): StorageSharedMats {
  if (!shared_mats) {
    shared_mats = {
      concrete: create_stylized_material({ color: 0x9b9588, roughness: 0.92 }),
      asphalt: create_stylized_material({ color: 0x52575d, roughness: 0.94 }),
      stripe: create_stylized_material({ color: 0xf4c430, roughness: 0.72 }),
      wood: create_stylized_material({
        color: 0xa46d3d,
        roughness: 0.85,
        rim_color: 0xffe6bd,
        rim_strength: 0.2,
      }),
      grain: create_stylized_material({
        color: 0xe8bc45,
        roughness: 0.78,
        rim_color: 0xfff5c0,
        rim_strength: 0.24,
      }),
      metal: create_stylized_material({
        color: 0xe7e3d8,
        roughness: 0.56,
        metalness: 0.22,
        rim_color: 0xfff5db,
        rim_strength: 0.24,
      }),
      steel: create_stylized_material({
        color: 0x626b73,
        roughness: 0.45,
        metalness: 0.45,
      }),
      roof_red: create_stylized_material({
        color: 0xc94a38,
        roughness: 0.65,
        rim_color: 0xffe4c4,
        rim_strength: 0.25,
      }),
      roof_blue: create_stylized_material({
        color: 0x3b6e8c,
        roughness: 0.62,
        rim_color: 0xd9f0ff,
        rim_strength: 0.24,
      }),
    };
  }
  return shared_mats;
}

function add_silo_tower(
  parent: THREE.Group,
  x: number,
  z: number,
  radius: number,
  height: number,
  roof_mat: THREE.Material
): void {
  const m = mats();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.97, radius, height, 16),
    m.metal
  );
  body.position.set(x, 0.34 + height * 0.5, z);
  parent.add(body);

  const ring_count = Math.max(3, Math.round(height));
  for (let i = 0; i < ring_count; i += 1) {
    const ry = 0.78 + (i * (height - 0.5)) / Math.max(1, ring_count - 1);
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.04, radius + 0.04, 0.08, 16),
      m.steel
    );
    ring.position.set(x, ry, z);
    parent.add(ring);
  }

  const roof_h = radius * 0.9;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(radius + 0.08, roof_h, 16),
    roof_mat
  );
  roof.position.set(x, 0.34 + height + roof_h * 0.5, z);
  parent.add(roof);

  const vent = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.26, 10),
    m.steel
  );
  vent.position.set(x, 0.34 + height + roof_h + 0.06, z);
  parent.add(vent);
}

/**
 * 1. Paiol de Grãos (Nv. 1 no pátio fixo 4×4) — caixa de madeira com pilha de grãos visível.
 */
export function create_silo_lv1_model(state?: StorageVisualState): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.72, 0.24, 3.72), m.concrete);
  pad.position.y = 0.12;
  g.add(pad);

  const box = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.05, 2.15), m.wood);
  box.position.set(0, 0.76, 0);
  g.add(box);

  const interior = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.06, 1.92), m.asphalt);
  interior.position.y = 1.28;
  g.add(interior);

  if (state?.stored_item && state.fill_ratio > 0.001) {
    const ratio = Math.min(1, Math.max(0.12, state.fill_ratio));
    const heap_h = 0.12 + ratio * 0.36;
    const heap = new THREE.Mesh(
      new THREE.BoxGeometry(1.88, heap_h, 1.88),
      get_crop_indicator_mat(state.stored_item)
    );
    heap.position.y = 1.27 + heap_h * 0.5;
    g.add(heap);
  }

  for (const sy of [0.54, 1.06]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.09, 2.22), m.steel);
    band.position.y = sy;
    g.add(band);
  }

  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.1, 0.95), m.roof_red);
  lid.position.set(0, 1.5, -0.56);
  lid.rotation.x = 0.18;
  g.add(lid);

  // Caixotes rústicos nos cantos do pátio 4×4.
  for (const [cx, cz] of [[-1.32, 1.22], [1.32, -1.18]] as const) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.44, 0.55), m.wood);
    crate.position.set(cx, 0.46, cz);
    g.add(crate);
  }

  enable_shadows(g);
  return g;
}

/**
 * 2. Silo Pequeno (Nv. 2 no pátio 4×4) — torre cilíndrica metálica central com visor de nível.
 */
export function create_silo_lv2_model(state?: StorageVisualState): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.74, 0.3, 3.74), m.concrete);
  base.position.y = 0.15;
  g.add(base);

  add_silo_tower(g, 0, 0, 1.2, 3.45, m.roof_red);
  add_silo_level_gauge(g, 0, 1.22, 0.75, 2.55, state);

  for (const rx of [-0.15, 0.15]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.2, 0.06), m.steel);
    rail.position.set(1.25, 1.98, rx);
    g.add(rail);
  }

  enable_shadows(g);
  return g;
}

/**
 * 3. Silo Médio (Nv. 3 no pátio 4×4) — torre ampliada + anexo lateral + visor de nível.
 */
export function create_silo_lv3_model(state?: StorageVisualState): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.76, 0.3, 3.76), m.concrete);
  pad.position.y = 0.15;
  g.add(pad);

  add_silo_tower(g, -0.55, 0, 1.24, 3.95, m.roof_red);
  add_silo_level_gauge(g, -0.55, 1.26, 0.75, 2.95, state);

  const annex = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.0, 2.2), m.metal);
  annex.position.set(1.15, 1.3, 0);
  g.add(annex);

  const annex_roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.28, 0.18, 2.36),
    m.roof_red
  );
  annex_roof.position.set(1.15, 2.38, 0);
  g.add(annex_roof);

  const pipe = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.24, 0.28), m.steel);
  pipe.position.set(0.45, 3.1, 0);
  pipe.rotation.z = -0.35;
  g.add(pipe);

  enable_shadows(g);
  return g;
}

/**
 * 4. Silo Industrial (Nv. 4 no pátio 4×4) — torres duplas com passarela e casa de máquinas.
 */
export function create_silo_lv4_model(state?: StorageVisualState): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.78, 0.32, 3.78), m.concrete);
  pad.position.y = 0.16;
  g.add(pad);

  add_silo_tower(g, -0.92, -0.42, 0.9, 4.45, m.roof_blue);
  add_silo_tower(g, 0.92, -0.42, 0.9, 4.45, m.roof_blue);
  add_silo_level_gauge(g, -0.92, 0.5, 0.8, 3.3, state);
  add_silo_level_gauge(g, 0.92, 0.5, 0.8, 3.3, state);

  const catwalk = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.24, 0.55),
    m.steel
  );
  catwalk.position.set(0, 4.65, -0.42);
  g.add(catwalk);

  const annex = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.55, 1.05), m.metal);
  annex.position.set(0, 1.08, 1.12);
  g.add(annex);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(2.94, 0.16, 1.16),
    m.roof_blue
  );
  roof.position.set(0, 1.92, 1.12);
  g.add(roof);

  enable_shadows(g);
  return g;
}

/**
 * 5. Complexo Graneleiro (Nv. 5 no pátio 4×4) — 3 torres (central gigante) + elevador + detalhes dourados.
 */
export function create_silo_lv5_model(state?: StorageVisualState): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.34, 3.84), m.concrete);
  pad.position.y = 0.17;
  g.add(pad);

  add_silo_tower(g, 0, -0.68, 1.02, 5.35, m.roof_blue);
  add_silo_tower(g, -1.12, 0.48, 0.72, 4.2, m.roof_blue);
  add_silo_tower(g, 1.12, 0.48, 0.72, 4.2, m.roof_blue);
  add_silo_level_gauge(g, -1.12, 1.22, 0.8, 3.05, state);
  add_silo_level_gauge(g, 1.12, 1.22, 0.8, 3.05, state);

  // Elevador central de grãos + faixa dourada de topo.
  const elevator = new THREE.Mesh(new THREE.BoxGeometry(0.62, 5.8, 0.62), m.steel);
  elevator.position.set(0, 3.15, 0.85);
  g.add(elevator);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.76), m.stripe);
  crown.position.set(0, 6.08, 0.85);
  g.add(crown);

  for (const sx of [-0.62, 0.62]) {
    const chute = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.2, 0.22), m.steel);
    chute.position.set(sx, 4.85, 0.58);
    chute.rotation.z = sx < 0 ? 0.38 : -0.38;
    g.add(chute);
  }

  enable_shadows(g);
  return g;
}

export function create_silo_model_by_level(
  level: number,
  state?: StorageVisualState
): THREE.Group {
  if (level <= 1) return create_silo_lv1_model(state);
  if (level === 2) return create_silo_lv2_model(state);
  if (level === 3) return create_silo_lv3_model(state);
  if (level === 4) return create_silo_lv4_model(state);
  return create_silo_lv5_model(state);
}

export function create_storage_building_model(
  building_id: PlaceableBuildingId,
  state?: StorageVisualState
): THREE.Group {
  if (building_id === "silo") {
    return create_silo_model_by_level(state?.level ?? 1, state);
  }
  if (building_id === "chicken_coop") {
    return create_chicken_coop_model(state?.level ?? 1);
  }
  if (building_id === "farm_house") return create_farm_house_model();
  if (building_id === "garage") return create_garage_model();
  if (building_id === "flower_bed") return create_flower_bed_model();
  if (building_id === "garden_lamp") return create_garden_lamp_model();
  if (building_id === "wood_bench") return create_wood_bench_model();
  return create_rustic_well_model();
}
