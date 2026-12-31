import * as THREE from "three";
import type { ObstacleId } from "../../data/world_grid_config";
import { create_stylized_material } from "../materials/stylized_pbr";
import { create_stylized_tree } from "./farm_props";

interface SharedObstacleMats {
  readonly rock: THREE.MeshStandardMaterial;
  readonly stump_bark: THREE.MeshStandardMaterial;
  readonly stump_top: THREE.MeshStandardMaterial;
  readonly bush: THREE.MeshStandardMaterial;
  readonly berry: THREE.MeshStandardMaterial;
  readonly sign_wood: THREE.MeshStandardMaterial;
}

let cached_mats: SharedObstacleMats | null = null;

function get_mats(): SharedObstacleMats {
  if (!cached_mats) {
    cached_mats = {
      rock: create_stylized_material({
        color: 0x8e9399,
        roughness: 0.88,
        rim_color: 0xe6edf5,
        rim_strength: 0.28,
      }),
      stump_bark: create_stylized_material({ color: 0x7a5233, roughness: 0.9 }),
      stump_top: create_stylized_material({ color: 0xd9b582, roughness: 0.82 }),
      bush: create_stylized_material({
        color: 0x4b933b,
        roughness: 0.84,
        rim_color: 0xd8f59d,
        rim_strength: 0.28,
      }),
      berry: create_stylized_material({ color: 0xf4c430, roughness: 0.55 }),
      sign_wood: create_stylized_material({
        color: 0x8d5b32,
        roughness: 0.85,
        rim_color: 0xffe9c2,
        rim_strength: 0.22,
      }),
    };
  }
  return cached_mats;
}

export function create_grid_obstacle_mesh(obstacle_id: ObstacleId): {
  group: THREE.Group;
  sway_part?: THREE.Object3D;
} {
  const mats = get_mats();
  if (obstacle_id === "tree_oak") {
    const { group, canopy } = create_stylized_tree("oak");
    group.scale.setScalar(0.58);
    return { group, sway_part: canopy };
  }
  if (obstacle_id === "tree_pine") {
    const { group, canopy } = create_stylized_tree("pine");
    group.scale.setScalar(0.6);
    return { group, sway_part: canopy };
  }

  const group = new THREE.Group();
  if (obstacle_id === "rock") {
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), mats.rock);
    main.position.set(0, 0.24, 0);
    main.scale.set(1.1, 0.78, 0.95);
    group.add(main);
    const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), mats.rock);
    sub.position.set(0.22, 0.14, 0.14);
    group.add(sub);
  } else if (obstacle_id === "stump") {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.34, 0.42, 7),
      mats.stump_bark
    );
    body.position.y = 0.21;
    group.add(body);
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.04, 7),
      mats.stump_top
    );
    top.position.y = 0.43;
    group.add(top);
  } else {
    // bush
    const puff1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), mats.bush);
    puff1.position.set(0, 0.24, 0);
    group.add(puff1);
    const puff2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), mats.bush);
    puff2.position.set(-0.18, 0.18, 0.12);
    group.add(puff2);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), mats.berry);
    flower.position.set(0.12, 0.42, 0.12);
    group.add(flower);
  }

  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return { group };
}

/**
 * Placa 3D "À VENDA" posicionada nos lotes bloqueados com nome e preço legíveis.
 */
export function create_for_sale_sign(plot_name: string, cost: number): THREE.Group {
  const mats = get_mats();
  const group = new THREE.Group();

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 0.16), mats.sign_wood);
  post.position.y = 0.68;
  post.castShadow = true;
  group.add(post);

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#fff7e2";
    ctx.fillRect(0, 0, 256, 144);
    ctx.strokeStyle = "#8d5b32";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 134);

    ctx.fillStyle = "#c94a38";
    ctx.font = "bold 24px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("À VENDA", 128, 42);

    ctx.fillStyle = "#3a2a1a";
    ctx.font = "bold 26px Segoe UI, sans-serif";
    ctx.fillText(plot_name, 128, 82);

    ctx.fillStyle = "#2f7d44";
    ctx.font = "bold 30px Segoe UI, sans-serif";
    ctx.fillText(`$ ${cost}`, 128, 122);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board_mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.05, 0.12),
    [
      mats.sign_wood,
      mats.sign_wood,
      mats.sign_wood,
      mats.sign_wood,
      board_mat,
      mats.sign_wood,
    ]
  );
  board.position.set(0, 1.48, 0.04);
  board.rotation.x = -0.32;
  board.castShadow = true;
  group.add(board);

  return group;
}
