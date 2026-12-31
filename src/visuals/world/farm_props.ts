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
 * Árvore estilizada (carvalho ou pinheiro) com geometrias e materiais compartilhados.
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
