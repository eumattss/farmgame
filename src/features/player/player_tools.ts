import * as THREE from "three";
import { create_stylized_material } from "../../visuals/materials/stylized_pbr";

export type ToolSwingKind = "axe" | "hoe" | "fertilizer_bag" | "sickle" | "seed";

export interface PlayerToolMeshes {
  readonly axe: THREE.Group;
  readonly hoe: THREE.Group;
  readonly fertilizer_bag: THREE.Group;
  readonly sickle: THREE.Group;
}

/**
 * Ferramentas 3D estilizadas acopladas à mão direita do fazendeiro (visíveis durante o uso).
 */
export function create_player_tools(): PlayerToolMeshes {
  const wood = create_stylized_material({ color: 0x8b5a2b, roughness: 0.85 });
  const steel = create_stylized_material({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.45,
    rim_color: 0xffffff,
    rim_strength: 0.3,
  });
  const bag_kraft = create_stylized_material({
    color: 0xd4b483,
    roughness: 0.88,
    rim_color: 0xfef3c7,
    rim_strength: 0.2,
  });
  const bag_leaf = create_stylized_material({
    color: 0x4caf50,
    roughness: 0.72,
  });

  // 1. Machado estilizado
  const axe = new THREE.Group();
  const axe_handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.045, 0.78, 7),
    wood
  );
  axe_handle.position.set(0, -0.35, 0.25);
  axe_handle.rotation.x = Math.PI / 2;
  axe.add(axe_handle);
  const axe_head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.32), steel);
  axe_head.position.set(0, -0.35, 0.58);
  axe.add(axe_head);
  axe.visible = false;

  // 2. Enxada estilizada (Preparar Terra)
  const hoe = new THREE.Group();
  const hoe_handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.042, 0.92, 7),
    wood
  );
  hoe_handle.position.set(0, -0.35, 0.34);
  hoe_handle.rotation.x = Math.PI / 2;
  hoe.add(hoe_handle);
  const hoe_blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.06), steel);
  hoe_blade.position.set(0, -0.45, 0.76);
  hoe_blade.rotation.x = 0.28;
  hoe.add(hoe_blade);
  hoe.visible = false;

  // 3. Saco de Adubo Orgânico
  const fertilizer_bag = new THREE.Group();
  const bag_body = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.3, 0.16),
    bag_kraft
  );
  bag_body.position.set(0, -0.42, 0.22);
  fertilizer_bag.add(bag_body);
  const bag_badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 0.175),
    bag_leaf
  );
  bag_badge.position.set(0, -0.42, 0.22);
  fertilizer_bag.add(bag_badge);
  fertilizer_bag.visible = false;

  // 4. Foice de colheita
  const sickle = new THREE.Group();
  const sickle_handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.04, 0.34, 7),
    wood
  );
  sickle_handle.position.set(0, -0.36, 0.16);
  sickle_handle.rotation.x = Math.PI / 2;
  sickle.add(sickle_handle);
  const sickle_blade = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.035, 6, 12, Math.PI * 0.85),
    steel
  );
  sickle_blade.position.set(-0.14, -0.36, 0.36);
  sickle_blade.rotation.x = Math.PI / 2;
  sickle.add(sickle_blade);
  sickle.visible = false;

  for (const g of [axe, hoe, fertilizer_bag, sickle]) {
    g.traverse((c) => {
      if (c instanceof THREE.Mesh) c.castShadow = true;
    });
  }

  return { axe, hoe, fertilizer_bag, sickle };
}
