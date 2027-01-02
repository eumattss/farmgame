import * as THREE from "three";
import { create_stylized_material } from "../materials/stylized_pbr";

interface CoopSharedMats {
  readonly yard_dirt: THREE.MeshStandardMaterial;
  readonly concrete: THREE.MeshStandardMaterial;
  readonly wood: THREE.MeshStandardMaterial;
  readonly wood_light: THREE.MeshStandardMaterial;
  readonly wood_dark: THREE.MeshStandardMaterial;
  readonly wire: THREE.MeshStandardMaterial;
  readonly wall_cream: THREE.MeshStandardMaterial;
  readonly roof_red: THREE.MeshStandardMaterial;
  readonly roof_green: THREE.MeshStandardMaterial;
  readonly metal: THREE.MeshStandardMaterial;
  readonly steel: THREE.MeshStandardMaterial;
  readonly straw: THREE.MeshStandardMaterial;
  readonly basket: THREE.MeshStandardMaterial;
}

let shared_mats: CoopSharedMats | null = null;

function mats(): CoopSharedMats {
  if (!shared_mats) {
    shared_mats = {
      yard_dirt: create_stylized_material({ color: 0xb99869, roughness: 0.94 }),
      concrete: create_stylized_material({ color: 0xa6a094, roughness: 0.9 }),
      wood: create_stylized_material({
        color: 0x9b6438,
        roughness: 0.85,
        rim_color: 0xffe4bd,
        rim_strength: 0.18,
      }),
      wood_light: create_stylized_material({
        color: 0xc9965e,
        roughness: 0.82,
      }),
      wood_dark: create_stylized_material({ color: 0x5c381f, roughness: 0.88 }),
      wire: create_stylized_material({
        color: 0x8b959e,
        roughness: 0.6,
        metalness: 0.35,
      }),
      wall_cream: create_stylized_material({
        color: 0xf4ead2,
        roughness: 0.76,
        rim_color: 0xfff8e6,
        rim_strength: 0.2,
      }),
      roof_red: create_stylized_material({
        color: 0xc94a38,
        roughness: 0.64,
        rim_color: 0xffe4c4,
        rim_strength: 0.25,
      }),
      roof_green: create_stylized_material({
        color: 0x3c7b43,
        roughness: 0.64,
        rim_color: 0xd9f7d6,
        rim_strength: 0.24,
      }),
      metal: create_stylized_material({
        color: 0xe6e3d8,
        roughness: 0.52,
        metalness: 0.24,
      }),
      steel: create_stylized_material({
        color: 0x5d6770,
        roughness: 0.45,
        metalness: 0.42,
      }),
      straw: create_stylized_material({ color: 0xe5be52, roughness: 0.86 }),
      basket: create_stylized_material({ color: 0xb68144, roughness: 0.84 }),
    };
  }
  return shared_mats;
}

function enable_shadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function add_yard_fence(
  g: THREE.Group,
  min_x: number,
  max_x: number,
  min_z: number,
  max_z: number,
  m: CoopSharedMats
): void {
  const post_geo = new THREE.BoxGeometry(0.11, 0.72, 0.11);
  const corners: readonly [number, number][] = [
    [min_x, min_z],
    [max_x, min_z],
    [min_x, max_z],
    [max_x, max_z],
    [(min_x + max_x) * 0.5, max_z],
    [min_x, (min_z + max_z) * 0.5],
    [max_x, (min_z + max_z) * 0.5],
  ];
  for (const [px, pz] of corners) {
    const post = new THREE.Mesh(post_geo, m.wood_dark);
    post.position.set(px, 0.38, pz);
    g.add(post);
  }

  const w = max_x - min_x;
  const d = max_z - min_z;
  for (const ry of [0.24, 0.54]) {
    const front = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.05), m.wood_light);
    front.position.set((min_x + max_x) * 0.5, ry, max_z);
    g.add(front);

    const left = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, d), m.wood_light);
    left.position.set(min_x, ry, (min_z + max_z) * 0.5);
    g.add(left);

    const right = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, d), m.wood_light);
    right.position.set(max_x, ry, (min_z + max_z) * 0.5);
    g.add(right);
  }
}

function add_feed_trough_and_basket(
  g: THREE.Group,
  m: CoopSharedMats,
  basket_x: number,
  basket_z: number
): void {
  // Cocho de milho no cercado (esquerda frontal).
  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.34), m.wood);
  trough.position.set(-0.95, 0.16, 1.15);
  g.add(trough);

  const feed_bed = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.07, 0.24), m.straw);
  feed_bed.position.set(-0.95, 0.26, 1.15);
  g.add(feed_bed);

  // Cesta frontal de coleta de ovos (os ovos 3D dinâmicos ficam por cima em LivestockView).
  const basket_base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.24, 0.28, 12),
    m.basket
  );
  basket_base.position.set(basket_x, 0.2, basket_z);
  g.add(basket_base);

  const straw_nest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.26, 0.08, 12),
    m.straw
  );
  straw_nest.position.set(basket_x, 0.33, basket_z);
  g.add(straw_nest);
}

function add_mini_feed_silo(
  g: THREE.Group,
  x: number,
  z: number,
  radius: number,
  height: number,
  m: CoopSharedMats
): void {
  const leg_h = 0.55;
  for (const [lx, lz] of [
    [-radius * 0.65, -radius * 0.65],
    [radius * 0.65, -radius * 0.65],
    [-radius * 0.65, radius * 0.65],
    [radius * 0.65, radius * 0.65],
  ] as const) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, leg_h, 0.08), m.steel);
    leg.position.set(x + lx, 0.1 + leg_h * 0.5, z + lz);
    g.add(leg);
  }
  const funnel = new THREE.Mesh(
    new THREE.ConeGeometry(radius, 0.42, 12),
    m.steel
  );
  funnel.rotation.x = Math.PI;
  funnel.position.set(x, 0.1 + leg_h + 0.18, z);
  g.add(funnel);

  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 14),
    m.metal
  );
  tank.position.set(x, 0.1 + leg_h + 0.38 + height * 0.5, z);
  g.add(tank);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(radius + 0.05, radius * 0.85, 14),
    m.roof_red
  );
  cap.position.set(x, 0.1 + leg_h + 0.38 + height + radius * 0.42, z);
  g.add(cap);
}

/**
 * Modelos 3D evolutivos (Nv. 1 -> Nv. 5) para o Galinheiro 4×4.
 */
export function create_chicken_coop_model(level = 1): THREE.Group {
  const lv = Math.max(1, Math.min(5, Math.floor(level)));
  const g = new THREE.Group();
  const m = mats();

  // Base 4×4 rente ao terreno.
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(3.82, 0.1, 3.82),
    lv >= 4 ? m.concrete : m.yard_dirt
  );
  pad.position.y = 0.05;
  g.add(pad);

  // Pátio de terra para as galinhas ciscarem na parte frontal (+Z).
  if (lv >= 4) {
    const front_yard = new THREE.Mesh(
      new THREE.BoxGeometry(3.45, 0.03, 1.85),
      m.yard_dirt
    );
    front_yard.position.set(0, 0.11, 0.85);
    g.add(front_yard);
  }

  add_yard_fence(g, -1.78, 1.78, -0.35, 1.78, m);
  add_feed_trough_and_basket(g, m, 1.25, 1.25);

  if (lv === 1) {
    // Nv. 1 · Galinheiro Rústico
    const house = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.12, 1.32), m.wood);
    house.position.set(-0.2, 0.66, -1.05);
    g.add(house);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.56, 0.08), m.wood_dark);
    door.position.set(-0.2, 0.38, -0.39);
    g.add(door);

    const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.55), m.wood_light);
    ramp.position.set(-0.2, 0.16, -0.14);
    ramp.rotation.x = 0.25;
    g.add(ramp);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 1.65), m.roof_red);
    roof.position.set(-0.2, 1.3, -1.05);
    roof.rotation.x = 0.14;
    g.add(roof);

    // Caixa lateral de ninhos.
    const nest_box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.88), m.wood_light);
    nest_box.position.set(1.08, 0.42, -1.05);
    g.add(nest_box);
  } else if (lv === 2) {
    // Nv. 2 · Galinheiro de Madeira (elevado com duas águas)
    for (const [lx, lz] of [
      [-1.15, -1.55],
      [1.15, -1.55],
      [-1.15, -0.45],
      [1.15, -0.45],
    ] as const) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.14), m.wood_dark);
      leg.position.set(lx, 0.26, lz);
      g.add(leg);
    }

    const house = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.2, 1.35), m.wood_light);
    house.position.set(0, 0.98, -1.0);
    g.add(house);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.08), m.wood_dark);
    door.position.set(0, 0.72, -0.32);
    g.add(door);

    const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.85), m.wood);
    ramp.position.set(0, 0.26, 0.08);
    ramp.rotation.x = 0.42;
    g.add(ramp);

    const roof_l = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.14, 1.02), m.roof_red);
    roof_l.position.set(0, 1.78, -1.36);
    roof_l.rotation.x = -0.34;
    g.add(roof_l);

    const roof_r = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.14, 1.02), m.roof_red);
    roof_r.position.set(0, 1.78, -0.64);
    roof_r.rotation.x = 0.34;
    g.add(roof_r);
  } else if (lv === 3) {
    // Nv. 3 · Aviário Coberto + minissilo de ração
    const barn = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.48, 1.55), m.wall_cream);
    barn.position.set(-0.42, 0.84, -0.95);
    g.add(barn);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.28, 1.62), m.wood);
    trim.position.set(-0.42, 0.24, -0.95);
    g.add(trim);

    const vent_win = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.44, 0.08), m.wire);
    vent_win.position.set(-0.42, 1.15, -0.17);
    g.add(vent_win);

    const roof_l = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.15, 1.14), m.roof_green);
    roof_l.position.set(-0.42, 1.82, -1.36);
    roof_l.rotation.x = -0.34;
    g.add(roof_l);

    const roof_r = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.15, 1.14), m.roof_green);
    roof_r.position.set(-0.42, 1.82, -0.54);
    roof_r.rotation.x = 0.34;
    g.add(roof_r);

    add_mini_feed_silo(g, 1.28, -1.05, 0.42, 1.05, m);
  } else if (lv === 4) {
    // Nv. 4 · Granja Avícola + torre de ração + ventiladores
    const barn = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.72, 1.68), m.wall_cream);
    barn.position.set(-0.45, 0.96, -0.92);
    g.add(barn);

    const base_wall = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.42, 1.74), m.roof_red);
    base_wall.position.set(-0.45, 0.31, -0.92);
    g.add(base_wall);

    for (const fx of [-1.05, -0.45, 0.15]) {
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), m.steel);
      fan.rotation.x = Math.PI * 0.5;
      fan.position.set(fx, 1.22, -0.06);
      g.add(fan);
    }

    const roof_l = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.16, 1.24), m.roof_red);
    roof_l.position.set(-0.45, 2.08, -1.36);
    roof_l.rotation.x = -0.34;
    g.add(roof_l);

    const roof_r = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.16, 1.24), m.roof_red);
    roof_r.position.set(-0.45, 2.08, -0.48);
    roof_r.rotation.x = 0.34;
    g.add(roof_r);

    add_mini_feed_silo(g, 1.3, -1.0, 0.48, 1.55, m);
  } else {
    // Nv. 5 · Complexo Avícola (duas águas + claraboia superior + silo alto)
    const barn = new THREE.Mesh(new THREE.BoxGeometry(2.62, 1.95, 1.75), m.wall_cream);
    barn.position.set(-0.44, 1.08, -0.9);
    g.add(barn);

    const base_wall = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.48, 1.8), m.roof_green);
    base_wall.position.set(-0.44, 0.34, -0.9);
    g.add(base_wall);

    for (const fx of [-1.1, -0.44, 0.22]) {
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), m.steel);
      fan.rotation.x = Math.PI * 0.5;
      fan.position.set(fx, 1.32, 0.0);
      g.add(fan);
    }

    const roof_l = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.16, 1.3), m.roof_green);
    roof_l.position.set(-0.44, 2.34, -1.36);
    roof_l.rotation.x = -0.34;
    g.add(roof_l);

    const roof_r = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.16, 1.3), m.roof_green);
    roof_r.position.set(-0.44, 2.34, -0.44);
    roof_r.rotation.x = 0.34;
    g.add(roof_r);

    // Claraboia de ventilação no topo.
    const cupola = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 0.48), m.wall_cream);
    cupola.position.set(-0.44, 2.66, -0.9);
    g.add(cupola);
    const cupola_roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 0.66), m.roof_red);
    cupola_roof.position.set(-0.44, 2.86, -0.9);
    g.add(cupola_roof);

    add_mini_feed_silo(g, 1.32, -0.95, 0.52, 2.05, m);
  }

  enable_shadows(g);
  return g;
}
