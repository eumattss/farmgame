import * as THREE from "three";
import { create_stylized_material } from "../materials/stylized_pbr";

interface InfraSharedMats {
  readonly concrete: THREE.MeshStandardMaterial;
  readonly stone: THREE.MeshStandardMaterial;
  readonly cream_wall: THREE.MeshStandardMaterial;
  readonly wood: THREE.MeshStandardMaterial;
  readonly wood_dark: THREE.MeshStandardMaterial;
  readonly roof_red: THREE.MeshStandardMaterial;
  readonly roof_slate: THREE.MeshStandardMaterial;
  readonly steel: THREE.MeshStandardMaterial;
  readonly window_glow: THREE.MeshStandardMaterial;
  readonly stripe: THREE.MeshStandardMaterial;
}

let cached_mats: InfraSharedMats | null = null;

function mats(): InfraSharedMats {
  if (!cached_mats) {
    cached_mats = {
      concrete: create_stylized_material({ color: 0x9b9588, roughness: 0.92 }),
      stone: create_stylized_material({ color: 0x7f7c74, roughness: 0.94 }),
      cream_wall: create_stylized_material({
        color: 0xf4ebd6,
        roughness: 0.8,
        rim_color: 0xfff8e7,
        rim_strength: 0.22,
      }),
      wood: create_stylized_material({
        color: 0xa66f3e,
        roughness: 0.84,
        rim_color: 0xffe4bc,
        rim_strength: 0.18,
      }),
      wood_dark: create_stylized_material({ color: 0x5c3b20, roughness: 0.88 }),
      roof_red: create_stylized_material({
        color: 0xc94a38,
        roughness: 0.66,
        rim_color: 0xffe0c4,
        rim_strength: 0.24,
      }),
      roof_slate: create_stylized_material({
        color: 0x456b86,
        roughness: 0.62,
        rim_color: 0xd9f0ff,
        rim_strength: 0.22,
      }),
      steel: create_stylized_material({
        color: 0x616b73,
        roughness: 0.48,
        metalness: 0.4,
      }),
      window_glow: create_stylized_material({
        color: 0xffe79b,
        roughness: 0.35,
        emissive: 0xf5b841,
        emissive_intensity: 0.35,
      }),
      stripe: create_stylized_material({ color: 0xf4c430, roughness: 0.72 }),
    };
  }
  return cached_mats;
}

function enable_shadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/**
 * Galpão de Trabalhadores (5×4 m) — alojamento com varanda frontal, chaminé e janelas.
 */
export function create_farm_house_model(): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.36, 3.7), m.stone);
  foundation.position.y = 0.18;
  g.add(foundation);

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.3, 2.05, 2.5), m.cream_wall);
  body.position.set(0, 1.38, -0.4);
  g.add(body);

  const roof_base = new THREE.Mesh(new THREE.BoxGeometry(4.68, 0.22, 3.15), m.roof_red);
  roof_base.position.set(0, 2.52, -0.32);
  g.add(roof_base);

  const roof_slope_l = new THREE.Mesh(new THREE.BoxGeometry(4.64, 0.18, 1.95), m.roof_red);
  roof_slope_l.position.set(0, 3.02, -1.05);
  roof_slope_l.rotation.x = -0.52;
  g.add(roof_slope_l);

  const roof_slope_r = new THREE.Mesh(new THREE.BoxGeometry(4.64, 0.18, 1.95), m.roof_red);
  roof_slope_r.position.set(0, 3.02, 0.42);
  roof_slope_r.rotation.x = 0.52;
  g.add(roof_slope_r);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(4.68, 0.2, 0.28), m.roof_red);
  ridge.position.set(0, 3.48, -0.32);
  g.add(ridge);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.25, 0.55), m.stone);
  chimney.position.set(1.35, 3.45, -0.95);
  g.add(chimney);

  const porch_deck = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.14, 1.0), m.wood);
  porch_deck.position.set(0, 0.42, 1.32);
  g.add(porch_deck);

  const porch_roof = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.14, 1.15), m.roof_red);
  porch_roof.position.set(0, 2.18, 1.32);
  porch_roof.rotation.x = 0.16;
  g.add(porch_roof);

  for (const px of [-1.95, -0.65, 0.65, 1.95]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.72, 0.14), m.wood);
    post.position.set(px, 1.32, 1.72);
    g.add(post);
  }

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.48, 0.1), m.wood_dark);
  door.position.set(0, 1.14, 0.87);
  g.add(door);

  for (const wx of [-1.35, 1.35]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.78, 0.1), m.wood);
    frame.position.set(wx, 1.45, 0.86);
    g.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.6, 0.12), m.window_glow);
    glass.position.set(wx, 1.45, 0.87);
    g.add(glass);
  }

  enable_shadows(g);
  return g;
}

/**
 * Garagem (7×5 m) — galpão espaçoso com 2 baias largas transitáveis para estacionar
 * tratores, colheitadeiras e caminhões (vão frontal +Z 100% aberto).
 */
export function create_garage_model(): THREE.Group {
  const g = new THREE.Group();
  const m = mats();

  // Piso de concreto raso (altura 0.08 m) para os veículos entrarem sem degrau.
  const slab = new THREE.Mesh(new THREE.BoxGeometry(6.85, 0.08, 4.85), m.concrete);
  slab.position.y = 0.04;
  g.add(slab);

  // Faixas amarelas demarcando as 2 baias amplas (3.1 m cada).
  for (const sx of [-3.05, 0, 3.05]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 3.8), m.stripe);
    stripe.position.set(sx, 0.09, 0.25);
    g.add(stripe);
  }
  const back_stop = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.02, 0.14), m.stripe);
  back_stop.position.set(0, 0.09, -1.65);
  g.add(back_stop);

  // Parede traseira (-Z) e paredes laterais externas (vão interno totalmente aberto!).
  const back_wall = new THREE.Mesh(new THREE.BoxGeometry(6.72, 3.15, 0.22), m.cream_wall);
  back_wall.position.set(0, 1.62, -2.28);
  g.add(back_wall);

  for (const wx of [-3.28, 3.28]) {
    const side_wall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.15, 4.42), m.cream_wall);
    side_wall.position.set(wx, 1.62, -0.14);
    g.add(side_wall);

    const front_pillar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.22, 0.26), m.steel);
    front_pillar.position.set(wx, 1.65, 2.2);
    g.add(front_pillar);
  }

  // Viga frontal alta (y = 3.25 m) acima da altura da Colheitadeira!
  const front_beam = new THREE.Mesh(new THREE.BoxGeometry(6.82, 0.28, 0.26), m.steel);
  front_beam.position.set(0, 3.22, 2.2);
  g.add(front_beam);

  // Cobertura metálica translúcida/alta o suficiente para boa leitura das máquinas estacionadas.
  const roof = new THREE.Mesh(new THREE.BoxGeometry(7.05, 0.18, 4.95), m.roof_slate);
  roof.position.set(0, 3.52, -0.05);
  roof.rotation.x = 0.06;
  g.add(roof);

  enable_shadows(g);
  return g;
}
