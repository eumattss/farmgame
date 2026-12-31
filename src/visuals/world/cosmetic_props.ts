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

interface CosmeticMats {
  readonly wood: THREE.MeshStandardMaterial;
  readonly soil: THREE.MeshStandardMaterial;
  readonly stone: THREE.MeshStandardMaterial;
  readonly iron: THREE.MeshStandardMaterial;
  readonly lamp_glow: THREE.MeshStandardMaterial;
  readonly roof: THREE.MeshStandardMaterial;
  readonly water: THREE.MeshStandardMaterial;
  readonly leaf: THREE.MeshStandardMaterial;
  readonly flower_pink: THREE.MeshStandardMaterial;
  readonly flower_gold: THREE.MeshStandardMaterial;
  readonly flower_white: THREE.MeshStandardMaterial;
}

let cached_mats: CosmeticMats | null = null;

function mats(): CosmeticMats {
  if (!cached_mats) {
    cached_mats = {
      wood: create_stylized_material({ color: 0x9c6638, roughness: 0.85 }),
      soil: create_stylized_material({ color: 0x5c3c22, roughness: 0.96 }),
      stone: create_stylized_material({ color: 0x949188, roughness: 0.9 }),
      iron: create_stylized_material({ color: 0x3b4248, roughness: 0.48, metalness: 0.4 }),
      lamp_glow: create_stylized_material({
        color: 0xffe484,
        roughness: 0.2,
        emissive: 0xffb833,
        emissive_intensity: 0.8,
      }),
      roof: create_stylized_material({ color: 0xb84737, roughness: 0.72 }),
      water: create_stylized_material({ color: 0x4ca3d9, roughness: 0.25 }),
      leaf: create_stylized_material({ color: 0x4e9a42, roughness: 0.8 }),
      flower_pink: create_stylized_material({ color: 0xec6b88, roughness: 0.65 }),
      flower_gold: create_stylized_material({ color: 0xf7c948, roughness: 0.65 }),
      flower_white: create_stylized_material({ color: 0xfff8eb, roughness: 0.65 }),
    };
  }
  return cached_mats;
}

/**
 * 1. Canteiro de Flores (1×1 m) — floreira de madeira com flores coloridas.
 */
export function create_flower_bed_model(): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.84), m.wood);
  frame.position.y = 0.11;
  g.add(frame);

  const soil = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.7), m.soil);
  soil.position.y = 0.2;
  g.add(soil);

  const spots: readonly [number, number, THREE.Material][] = [
    [-0.2, -0.18, m.flower_pink],
    [0.18, -0.16, m.flower_gold],
    [0.0, 0.02, m.flower_white],
    [-0.18, 0.2, m.flower_gold],
    [0.2, 0.18, m.flower_pink],
  ];
  for (const [fx, fz, fmat] of spots) {
    const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), m.leaf);
    tuft.position.set(fx, 0.28, fz);
    g.add(tuft);
    const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), fmat);
    bloom.position.set(fx, 0.37, fz);
    g.add(bloom);
  }

  enable_shadows(g);
  return g;
}

/**
 * 2. Poste de Jardim (1×1 m) — poste colonial com lanterna quente.
 */
export function create_garden_lamp_model(): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.28, 8), m.stone);
  plinth.position.y = 0.14;
  g.add(plinth);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.05, 8), m.iron);
  pole.position.y = 1.28;
  g.add(pole);

  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.28), m.lamp_glow);
  lantern.position.y = 2.4;
  g.add(lantern);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.2, 4), m.iron);
  cap.position.y = 2.66;
  cap.rotation.y = Math.PI / 4;
  g.add(cap);

  enable_shadows(g);
  return g;
}

/**
 * 3. Banco de Madeira (2×1 m) — banco rústico com assento e encosto.
 */
export function create_wood_bench_model(): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  for (const lx of [-0.66, 0.66]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.56), m.iron);
    leg.position.set(lx, 0.21, 0);
    g.add(leg);
    const back_post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.1), m.iron);
    back_post.position.set(lx, 0.68, -0.24);
    back_post.rotation.x = -0.14;
    g.add(back_post);
  }

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.1, 0.52), m.wood);
  seat.position.set(0, 0.46, 0.02);
  g.add(seat);

  for (const by of [0.68, 0.86]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 0.08), m.wood);
    slat.position.set(0, by, -0.23);
    slat.rotation.x = -0.14;
    g.add(slat);
  }

  enable_shadows(g);
  return g;
}

/**
 * 4. Poço Rústico (2×2 m) — anel de pedra, água azul e telhado de madeira.
 */
export function create_rustic_well_model(): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.14, 12), m.stone);
  pad.position.y = 0.07;
  g.add(pad);

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.72, 12), m.stone);
  wall.position.y = 0.48;
  g.add(wall);

  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 12), m.water);
  water.position.y = 0.83;
  g.add(water);

  for (const px of [-0.62, 0.62]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), m.wood);
    post.position.set(px, 1.45, 0);
    g.add(post);
  }

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), m.wood);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = 1.48;
  g.add(crossbar);

  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.66, 3), m.roof);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.x = Math.PI / 6;
  roof.scale.set(0.72, 1, 0.92);
  roof.position.y = 2.34;
  g.add(roof);

  enable_shadows(g);
  return g;
}
