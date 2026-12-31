import * as THREE from "three";
import { create_stylized_material } from "../materials/stylized_pbr";

function enable_shadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/**
 * Casa/celeiro estilizado no estilo cartoon-realista para o topo da fazenda.
 */
export function create_farmhouse(): THREE.Group {
  const group = new THREE.Group();

  const stone_mat = create_stylized_material({ color: 0x9b9588, roughness: 0.92 });
  const wall_mat = create_stylized_material({
    color: 0xc94a38,
    roughness: 0.78,
    rim_color: 0xffe4c4,
    rim_strength: 0.22,
  });
  const trim_mat = create_stylized_material({ color: 0xf7eed8, roughness: 0.72 });
  const roof_mat = create_stylized_material({
    color: 0x5d473a,
    roughness: 0.82,
    rim_color: 0xffeacc,
    rim_strength: 0.24,
  });
  const window_mat = create_stylized_material({
    color: 0xffdf8d,
    roughness: 0.25,
    emissive: 0xffb74d,
    emissive_intensity: 0.45,
  });

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.5, 4.2), stone_mat);
  foundation.position.y = 0.25;
  group.add(foundation);

  const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.7, 3.8), wall_mat);
  body.position.y = 1.85;
  group.add(body);

  // Telhado inclinado usando prisma triangular (CylinderGeometry 3 lados).
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(2.65, 2.65, 5.75, 3),
    roof_mat
  );
  roof.rotation.z = Math.PI / 2;
  roof.rotation.x = Math.PI / 6;
  roof.scale.set(0.82, 1, 1.05);
  roof.position.y = 4.05;
  group.add(roof);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.8, 0.75), stone_mat);
  chimney.position.set(1.5, 4.6, -0.5);
  group.add(chimney);

  // Porta frontal e janelas quentes.
  const door_frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.85, 0.16), trim_mat);
  door_frame.position.set(0, 1.38, 1.92);
  group.add(door_frame);

  const door_panel = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.62, 0.2), roof_mat);
  door_panel.position.set(0, 1.32, 1.94);
  group.add(door_panel);

  for (const wx of [-1.6, 1.6]) {
    const win_frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.14), trim_mat);
    win_frame.position.set(wx, 2.0, 1.92);
    group.add(win_frame);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.18), window_mat);
    glass.position.set(wx, 2.0, 1.94);
    group.add(glass);
  }

  enable_shadows(group);
  return group;
}

/**
 * Banca de madeira à beira do caminho (futuro primeiro ponto de venda em M1.3).
 */
export function create_roadside_stall(): THREE.Group {
  const group = new THREE.Group();
  const wood_mat = create_stylized_material({
    color: 0xa46d3d,
    roughness: 0.85,
    rim_color: 0xffe6bd,
    rim_strength: 0.2,
  });
  const stripe_red = create_stylized_material({
    color: 0xd94e41,
    roughness: 0.72,
    rim_strength: 0.2,
  });
  const stripe_cream = create_stylized_material({ color: 0xfff5e0, roughness: 0.72 });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.0, 1.4), wood_mat);
  counter.position.y = 0.5;
  group.add(counter);

  for (const px of [-1.25, 1.25]) {
    for (const pz of [-0.58, 0.58]) {
      const post_height = pz > 0 ? 2.18 : 2.42;
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, post_height, 0.14),
        wood_mat
      );
      post.position.set(px, post_height * 0.5, pz);
      group.add(post);
    }
  }

  // Toldo listrado inclinado.
  const awning = new THREE.Group();
  awning.position.set(0, 2.42, 0);
  awning.rotation.x = 0.22;
  for (let i = 0; i < 6; i += 1) {
    const mat = i % 2 === 0 ? stripe_red : stripe_cream;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 1.8), mat);
    strip.position.x = -1.25 + i * 0.5;
    awning.add(strip);
  }
  group.add(awning);

  enable_shadows(group);
  return group;
}

interface TreeSharedAssets {
  readonly trunk: THREE.MeshStandardMaterial;
  readonly oak_main: THREE.MeshStandardMaterial;
  readonly oak_hi: THREE.MeshStandardMaterial;
  readonly pine: THREE.MeshStandardMaterial;
  readonly trunk_geo: THREE.CylinderGeometry;
  readonly oak_geo: THREE.IcosahedronGeometry;
  readonly pine_geos: readonly THREE.ConeGeometry[];
}

let shared_tree_assets: TreeSharedAssets | null = null;

function get_tree_assets(): TreeSharedAssets {
  if (!shared_tree_assets) {
    shared_tree_assets = {
      trunk: create_stylized_material({ color: 0x7c5334, roughness: 0.9 }),
      oak_main: create_stylized_material({
        color: 0x4f9a44,
        roughness: 0.82,
        rim_color: 0xddf7a8,
        rim_strength: 0.28,
      }),
      oak_hi: create_stylized_material({
        color: 0x67b34c,
        roughness: 0.8,
        rim_color: 0xecffb8,
        rim_strength: 0.28,
      }),
      pine: create_stylized_material({
        color: 0x3b7d47,
        roughness: 0.85,
        rim_color: 0xc2f0b5,
        rim_strength: 0.26,
      }),
      trunk_geo: new THREE.CylinderGeometry(0.22, 0.34, 1.7, 7),
      oak_geo: new THREE.IcosahedronGeometry(1, 1),
      pine_geos: [
        new THREE.ConeGeometry(1.35, 1.65, 7),
        new THREE.ConeGeometry(1.08, 1.55, 7),
        new THREE.ConeGeometry(0.74, 1.35, 7),
      ],
    };
  }
  return shared_tree_assets;
}

/**
 * Árvore estilizada com geometrias e materiais compartilhados (alta performance GPU).
 */
export function create_stylized_tree(variant: "oak" | "pine"): {
  group: THREE.Group;
  canopy: THREE.Group;
} {
  const group = new THREE.Group();
  const canopy = new THREE.Group();
  const assets = get_tree_assets();

  const trunk = new THREE.Mesh(assets.trunk_geo, assets.trunk);
  trunk.position.y = 0.85;
  group.add(trunk);

  if (variant === "oak") {
    const puffs: readonly [number, number, number, number, THREE.Material][] = [
      [0, 2.55, 0, 1.25, assets.oak_main],
      [-0.7, 2.15, 0.45, 0.82, assets.oak_hi],
      [0.72, 2.2, -0.35, 0.85, assets.oak_main],
      [0.18, 2.95, 0.38, 0.76, assets.oak_hi],
    ];
    for (const [x, y, z, r, mat] of puffs) {
      const mesh = new THREE.Mesh(assets.oak_geo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(r);
      canopy.add(mesh);
    }
  } else {
    const ys: readonly number[] = [1.85, 2.7, 3.45];
    ys.forEach((y, idx) => {
      const geo = assets.pine_geos[idx];
      if (!geo) return;
      const cone = new THREE.Mesh(geo, assets.pine);
      cone.position.y = y;
      canopy.add(cone);
    });
  }

  group.add(canopy);
  enable_shadows(group);
  return { group, canopy };
}

interface SiloSharedAssets {
  readonly base_mat: THREE.MeshStandardMaterial;
  readonly body_mat: THREE.MeshStandardMaterial;
  readonly ring_mat: THREE.MeshStandardMaterial;
  readonly roof_mat: THREE.MeshStandardMaterial;
  readonly base_geo: THREE.BoxGeometry;
  readonly body_geo: THREE.CylinderGeometry;
  readonly ring_geo: THREE.CylinderGeometry;
  readonly roof_geo: THREE.ConeGeometry;
  readonly vent_geo: THREE.CylinderGeometry;
  readonly chute_geo: THREE.BoxGeometry;
  readonly rail_geo: THREE.BoxGeometry;
  readonly rung_geo: THREE.BoxGeometry;
}

let shared_silo_assets: SiloSharedAssets | null = null;

function get_silo_assets(): SiloSharedAssets {
  if (!shared_silo_assets) {
    shared_silo_assets = {
      base_mat: create_stylized_material({ color: 0x9b9588, roughness: 0.92 }),
      body_mat: create_stylized_material({
        color: 0xe7e3d8,
        roughness: 0.56,
        metalness: 0.22,
        rim_color: 0xfff5db,
        rim_strength: 0.24,
      }),
      ring_mat: create_stylized_material({
        color: 0x6f777f,
        roughness: 0.45,
        metalness: 0.45,
      }),
      roof_mat: create_stylized_material({
        color: 0xc94a38,
        roughness: 0.65,
        rim_color: 0xffe4c4,
        rim_strength: 0.25,
      }),
      base_geo: new THREE.BoxGeometry(2.64, 0.34, 2.64),
      body_geo: new THREE.CylinderGeometry(1.12, 1.15, 3.35, 16),
      ring_geo: new THREE.CylinderGeometry(1.18, 1.18, 0.08, 16),
      roof_geo: new THREE.ConeGeometry(1.24, 1.05, 16),
      vent_geo: new THREE.CylinderGeometry(0.28, 0.32, 0.3, 10),
      chute_geo: new THREE.BoxGeometry(0.36, 0.34, 0.72),
      rail_geo: new THREE.BoxGeometry(0.06, 3.1, 0.06),
      rung_geo: new THREE.BoxGeometry(0.32, 0.05, 0.05),
    };
  }
  return shared_silo_assets;
}

/**
 * Silo de Grãos estilizado (footprint 3×3 m) com geometrias e materiais compartilhados.
 */
export function create_grain_silo(): THREE.Group {
  const group = new THREE.Group();
  const a = get_silo_assets();

  const base = new THREE.Mesh(a.base_geo, a.base_mat);
  base.position.y = 0.17;
  group.add(base);

  const body = new THREE.Mesh(a.body_geo, a.body_mat);
  body.position.y = 0.34 + 3.35 * 0.5;
  group.add(body);

  for (const ry of [0.9, 1.75, 2.6, 3.45]) {
    const ring = new THREE.Mesh(a.ring_geo, a.ring_mat);
    ring.position.y = ry;
    group.add(ring);
  }

  const roof = new THREE.Mesh(a.roof_geo, a.roof_mat);
  roof.position.y = 3.69 + 1.05 * 0.5;
  group.add(roof);

  const vent = new THREE.Mesh(a.vent_geo, a.ring_mat);
  vent.position.y = 4.76;
  group.add(vent);

  // Duto de descarga frontal.
  const chute = new THREE.Mesh(a.chute_geo, a.ring_mat);
  chute.position.set(0, 1.15, 1.18);
  chute.rotation.x = 0.42;
  group.add(chute);

  // Escada lateral metálica.
  for (const rx of [-0.15, 0.15]) {
    const rail = new THREE.Mesh(a.rail_geo, a.ring_mat);
    rail.position.set(1.18, 1.95, rx);
    group.add(rail);
  }
  for (let i = 0; i < 7; i += 1) {
    const rung = new THREE.Mesh(a.rung_geo, a.ring_mat);
    rung.position.set(1.2, 0.72 + i * 0.42, 0);
    rung.rotation.y = Math.PI / 2;
    group.add(rung);
  }

  enable_shadows(group);
  return group;
}

interface BarnSharedAssets {
  readonly base_mat: THREE.MeshStandardMaterial;
  readonly wall_mat: THREE.MeshStandardMaterial;
  readonly trim_mat: THREE.MeshStandardMaterial;
  readonly roof_mat: THREE.MeshStandardMaterial;
  readonly door_mat: THREE.MeshStandardMaterial;
  readonly base_geo: THREE.BoxGeometry;
  readonly body_geo: THREE.BoxGeometry;
  readonly roof_geo: THREE.CylinderGeometry;
  readonly door_frame_geo: THREE.BoxGeometry;
  readonly door_panel_geo: THREE.BoxGeometry;
  readonly cross_geo: THREE.BoxGeometry;
  readonly loft_geo: THREE.BoxGeometry;
}

let shared_barn_assets: BarnSharedAssets | null = null;

function get_barn_assets(): BarnSharedAssets {
  if (!shared_barn_assets) {
    shared_barn_assets = {
      base_mat: create_stylized_material({ color: 0x9b9588, roughness: 0.92 }),
      wall_mat: create_stylized_material({
        color: 0xc44536,
        roughness: 0.78,
        rim_color: 0xffe4c4,
        rim_strength: 0.24,
      }),
      trim_mat: create_stylized_material({ color: 0xf7eed8, roughness: 0.72 }),
      roof_mat: create_stylized_material({
        color: 0x5c4638,
        roughness: 0.82,
        rim_color: 0xffeacc,
        rim_strength: 0.24,
      }),
      door_mat: create_stylized_material({ color: 0x8f3327, roughness: 0.8 }),
      base_geo: new THREE.BoxGeometry(3.7, 0.3, 2.7),
      body_geo: new THREE.BoxGeometry(3.46, 1.95, 2.46),
      roof_geo: new THREE.CylinderGeometry(1.78, 1.78, 3.85, 3),
      door_frame_geo: new THREE.BoxGeometry(1.48, 1.46, 0.14),
      door_panel_geo: new THREE.BoxGeometry(1.26, 1.32, 0.18),
      cross_geo: new THREE.BoxGeometry(1.38, 0.1, 0.22),
      loft_geo: new THREE.BoxGeometry(0.66, 0.52, 0.16),
    };
  }
  return shared_barn_assets;
}

/**
 * Celeiro de Grãos estilizado (footprint 4×3 m) com geometrias e materiais compartilhados.
 */
export function create_grain_barn(): THREE.Group {
  const group = new THREE.Group();
  const a = get_barn_assets();

  const base = new THREE.Mesh(a.base_geo, a.base_mat);
  base.position.y = 0.15;
  group.add(base);

  const body = new THREE.Mesh(a.body_geo, a.wall_mat);
  body.position.y = 0.3 + 1.95 * 0.5;
  group.add(body);

  const roof = new THREE.Mesh(a.roof_geo, a.roof_mat);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.x = Math.PI / 6;
  roof.scale.set(0.76, 1, 1.02);
  roof.position.y = 2.95;
  group.add(roof);

  const door_frame = new THREE.Mesh(a.door_frame_geo, a.trim_mat);
  door_frame.position.set(0, 1.04, 1.24);
  group.add(door_frame);

  const door_panel = new THREE.Mesh(a.door_panel_geo, a.door_mat);
  door_panel.position.set(0, 1.02, 1.25);
  group.add(door_panel);

  for (const angle of [0.68, -0.68]) {
    const cross = new THREE.Mesh(a.cross_geo, a.trim_mat);
    cross.position.set(0, 1.02, 1.26);
    cross.rotation.z = angle;
    group.add(cross);
  }

  const loft = new THREE.Mesh(a.loft_geo, a.trim_mat);
  loft.position.set(0, 2.02, 1.24);
  group.add(loft);

  enable_shadows(group);
  return group;
}
