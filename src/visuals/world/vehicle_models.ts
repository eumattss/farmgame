import * as THREE from "three";
import type {
  ImplementKindId,
  VehicleKindId,
} from "../../data/vehicles/vehicle_catalog";
import { create_stylized_material } from "../materials/stylized_pbr";

export interface VehicleVisualRig {
  readonly root: THREE.Group;
  readonly body_group: THREE.Group;
  readonly wheels: THREE.Object3D[];
  readonly steer_pivots: { readonly pivot: THREE.Object3D; readonly invert: boolean }[];
  readonly reel: THREE.Object3D | null;
  readonly header_group: THREE.Group | null;
  readonly driver_avatar: THREE.Group;
  readonly grain_mesh: THREE.Mesh | null;
  readonly grain_mat: THREE.MeshStandardMaterial | null;
  readonly grain_base_y: number;
  readonly grain_max_h: number;
  readonly implements_map: Partial<Record<ImplementKindId, THREE.Group>>;
  readonly implement_base_y: Partial<Record<ImplementKindId, number>>;
}

interface VehicleMats {
  readonly tire: THREE.MeshStandardMaterial;
  readonly rim_yellow: THREE.MeshStandardMaterial;
  readonly rim_silver: THREE.MeshStandardMaterial;
  readonly glass: THREE.MeshStandardMaterial;
  readonly steel: THREE.MeshStandardMaterial;
  readonly cart_body: THREE.MeshStandardMaterial;
  readonly cart_roof: THREE.MeshStandardMaterial;
  readonly tractor_green: THREE.MeshStandardMaterial;
  readonly driver_blue: THREE.MeshStandardMaterial;
  readonly harv_orange: THREE.MeshStandardMaterial;
  readonly impl_red: THREE.MeshStandardMaterial;
  readonly impl_blue: THREE.MeshStandardMaterial;
  readonly skin: THREE.MeshStandardMaterial;
  readonly straw: THREE.MeshStandardMaterial;
  readonly hat_band: THREE.MeshStandardMaterial;
}

let cached_mats: VehicleMats | null = null;

function mats(): VehicleMats {
  if (!cached_mats) {
    cached_mats = {
      tire: create_stylized_material({ color: 0x2c3137, roughness: 0.92 }),
      rim_yellow: create_stylized_material({ color: 0xf4c430, roughness: 0.52 }),
      rim_silver: create_stylized_material({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.3 }),
      glass: new THREE.MeshStandardMaterial({
        color: 0xaad9f5,
        roughness: 0.2,
        metalness: 0.12,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
      steel: create_stylized_material({ color: 0x59626b, roughness: 0.5, metalness: 0.35 }),
      cart_body: create_stylized_material({
        color: 0x38a3d1,
        roughness: 0.52,
        rim_color: 0xdff5ff,
        rim_strength: 0.25,
      }),
      cart_roof: create_stylized_material({ color: 0xf8f6f0, roughness: 0.65 }),
      tractor_green: create_stylized_material({
        color: 0x3f8f45,
        roughness: 0.55,
        rim_color: 0xdfffe2,
        rim_strength: 0.25,
      }),
      driver_blue: create_stylized_material({
        color: 0x2e64a8,
        roughness: 0.52,
        rim_color: 0xdbeafe,
        rim_strength: 0.24,
      }),
      harv_orange: create_stylized_material({
        color: 0xd9771f,
        roughness: 0.54,
        rim_color: 0xffedd5,
        rim_strength: 0.26,
      }),
      impl_red: create_stylized_material({ color: 0xc94a38, roughness: 0.6 }),
      impl_blue: create_stylized_material({ color: 0x3b82f6, roughness: 0.55 }),
      skin: create_stylized_material({ color: 0xf4c7a1, roughness: 0.72 }),
      straw: create_stylized_material({ color: 0xebc568, roughness: 0.8 }),
      hat_band: create_stylized_material({ color: 0xd6453a, roughness: 0.65 }),
    };
  }
  return cached_mats;
}

function make_wheel(
  radius: number,
  width: number,
  rim_mat: THREE.Material
): { pivot: THREE.Group; spinner: THREE.Group } {
  const m = mats();
  const pivot = new THREE.Group();
  const spinner = new THREE.Group();
  pivot.add(spinner);

  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 14),
    m.tire
  );
  tire.rotation.z = Math.PI / 2;
  spinner.add(tire);

  // Cravos/garras do pneu para rotação 100% visível de cima (top-down)!
  const lug_count = 6;
  const lug_geo = new THREE.BoxGeometry(width + 0.03, radius * 0.14, radius * 0.22);
  for (let i = 0; i < lug_count; i += 1) {
    const a = (i * Math.PI * 2) / lug_count;
    const lug = new THREE.Mesh(lug_geo, m.steel);
    lug.position.set(0, Math.cos(a) * (radius * 0.96), Math.sin(a) * (radius * 0.96));
    lug.rotation.x = a;
    spinner.add(lug);
  }

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width + 0.035, 10),
    rim_mat
  );
  hub.rotation.z = Math.PI / 2;
  spinner.add(hub);

  // Cruz de raios no cubo da roda para leitura instantânea do giro lateral.
  const spoke_a = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.055, radius * 0.85, radius * 0.14),
    m.tire
  );
  const spoke_b = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.055, radius * 0.14, radius * 0.85),
    m.tire
  );
  spinner.add(spoke_a, spoke_b);

  return { pivot, spinner };
}

function make_driver_avatar(): THREE.Group {
  const m = mats();
  const g = new THREE.Group();
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.34, 8),
    m.driver_blue
  );
  torso.position.y = 0.16;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), m.skin);
  head.position.y = 0.44;
  g.add(head);
  const brim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.36, 0.05, 10),
    m.straw
  );
  brim.position.y = 0.58;
  g.add(brim);
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.21, 0.16, 10),
    m.straw
  );
  crown.position.y = 0.66;
  g.add(crown);
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.22, 0.05, 10),
    m.hat_band
  );
  band.position.y = 0.61;
  g.add(band);
  g.scale.setScalar(0.84);
  g.visible = false;
  return g;
}

function build_tractor_implements(): Record<ImplementKindId, THREE.Group> {
  const m = mats();

  // 1. Arado 3x1 (barra traseira 2.8m com 5 discos/lâminas).
  const plow = new THREE.Group();
  plow.position.set(0, 0.42, -1.48);
  const plow_bar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.2), m.impl_red);
  plow.add(plow_bar);
  const plow_hitch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.55), m.steel);
  plow_hitch.position.set(0, 0.06, 0.32);
  plow.add(plow_hitch);
  for (const dx of [-1.15, -0.58, 0, 0.58, 1.15]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.3), m.steel);
    blade.position.set(dx, -0.18, -0.12);
    blade.rotation.y = 0.35;
    plow.add(blade);
  }
  plow.visible = false;

  // 2. Semeadeira 3x1 (caixa de sementes verde + 3 tubos).
  const seeder = new THREE.Group();
  seeder.position.set(0, 0.55, -1.48);
  const hopper = new THREE.Mesh(
    new THREE.BoxGeometry(2.75, 0.46, 0.5),
    m.tractor_green
  );
  seeder.add(hopper);
  const seeder_hitch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.55), m.steel);
  seeder_hitch.position.set(0, -0.08, 0.42);
  seeder.add(seeder_hitch);
  for (const sx of [-1.0, 0, 1.0]) {
    const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.38, 8), m.steel);
    drop.position.set(sx, -0.34, 0);
    seeder.add(drop);
  }
  seeder.visible = false;

  // 3. Pulverizador 5x1 (tanque azul + barra longa de 4.8m).
  const sprayer = new THREE.Group();
  sprayer.position.set(0, 0.62, -1.42);
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 1.1, 12),
    m.impl_blue
  );
  tank.rotation.z = Math.PI / 2;
  sprayer.add(tank);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.09, 0.12), m.steel);
  boom.position.set(0, -0.1, -0.25);
  sprayer.add(boom);
  for (const nx of [-2.2, -1.1, 0, 1.1, 2.2]) {
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.06, 0.16, 6),
      m.impl_blue
    );
    nozzle.position.set(nx, -0.2, -0.25);
    sprayer.add(nozzle);
  }
  sprayer.visible = false;

  return { plow_impl: plow, seeder_impl: seeder, sprayer_impl: sprayer };
}

function enable_shadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export function build_vehicle_rig(kind: VehicleKindId): VehicleVisualRig {
  const m = mats();
  const root = new THREE.Group();
  const body_group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const steer_pivots: { readonly pivot: THREE.Object3D; readonly invert: boolean }[] = [];
  const driver_avatar = make_driver_avatar();
  let reel: THREE.Object3D | null = null;
  let header_group: THREE.Group | null = null;
  let grain_mesh: THREE.Mesh | null = null;
  let grain_mat: THREE.MeshStandardMaterial | null = null;
  let grain_base_y = 0;
  let grain_max_h = 0;
  let implements_map: Partial<Record<ImplementKindId, THREE.Group>> = {};
  let implement_base_y: Partial<Record<ImplementKindId, number>> = {};

  if (kind === "golf_cart") {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 1.85), m.cart_body);
    base.position.set(0, 0.45, 0);
    body_group.add(base);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.55), m.cart_roof);
    bench.position.set(0, 0.76, -0.2);
    body_group.add(bench);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 1.48), m.cart_roof);
    roof.position.set(0, 1.62, -0.05);
    body_group.add(roof);

    for (const [px, pz] of [
      [-0.5, -0.62],
      [0.5, -0.62],
      [-0.5, 0.52],
      [0.5, 0.52],
    ] as const) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.06), m.steel);
      strut.position.set(px, 1.12, pz);
      body_group.add(strut);
    }

    for (const [wx, wz, steerable] of [
      [-0.62, -0.58, false],
      [0.62, -0.58, false],
      [-0.62, 0.58, true],
      [0.62, 0.58, true],
    ] as const) {
      const { pivot, spinner } = make_wheel(0.24, 0.16, m.rim_silver);
      pivot.position.set(wx, 0.24, wz);
      body_group.add(pivot);
      wheels.push(spinner);
      if (steerable) steer_pivots.push({ pivot, invert: false });
    }
    driver_avatar.position.set(0, 0.78, -0.15);
    body_group.add(driver_avatar);
  } else if (kind === "tractor") {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 1.45), m.tractor_green);
    hood.position.set(0, 0.85, 0.55);
    body_group.add(hood);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.85, 8), m.steel);
    exhaust.position.set(0.36, 1.45, 0.95);
    body_group.add(exhaust);

    const cab_base = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.58, 1.12), m.tractor_green);
    cab_base.position.set(0, 0.9, -0.45);
    body_group.add(cab_base);

    const cab_glass = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.72, 0.98), m.glass);
    cab_glass.position.set(0, 1.52, -0.45);
    body_group.add(cab_glass);

    const cab_roof = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.12, 1.16), m.tractor_green);
    cab_roof.position.set(0, 1.92, -0.45);
    body_group.add(cab_roof);

    // Rodões traseiros fixos e rodas dianteiras esterçantes.
    for (const wx of [-0.72, 0.72]) {
      const { pivot, spinner } = make_wheel(0.56, 0.34, m.rim_yellow);
      pivot.position.set(wx, 0.56, -0.52);
      body_group.add(pivot);
      wheels.push(spinner);
    }
    for (const wx of [-0.58, 0.58]) {
      const { pivot, spinner } = make_wheel(0.35, 0.22, m.rim_yellow);
      pivot.position.set(wx, 0.35, 0.88);
      body_group.add(pivot);
      wheels.push(spinner);
      steer_pivots.push({ pivot, invert: false });
    }

    implements_map = build_tractor_implements();
    implement_base_y = {
      plow_impl: implements_map.plow_impl!.position.y,
      seeder_impl: implements_map.seeder_impl!.position.y,
      sprayer_impl: implements_map.sprayer_impl!.position.y,
    };
    body_group.add(
      implements_map.plow_impl!,
      implements_map.seeder_impl!,
      implements_map.sprayer_impl!
    );
    driver_avatar.position.set(0, 1.02, -0.45);
    body_group.add(driver_avatar);
  } else {
    // Colheitadeira (harvester): corpo laranja + tanque superior + plataforma de corte 3m.
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.48, 2.65), m.harv_orange);
    hull.position.set(0, 1.35, -0.25);
    body_group.add(hull);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.88, 1.05), m.glass);
    cab.position.set(0, 2.25, 0.72);
    body_group.add(cab);

    const cab_roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 1.16), m.harv_orange);
    cab_roof.position.set(0, 2.74, 0.72);
    body_group.add(cab_roof);

    // Tubo de descarga lateral (-X).
    const auger = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.65, 8), m.steel);
    auger.rotation.z = Math.PI / 2 - 0.22;
    auger.position.set(-1.35, 2.38, -0.2);
    body_group.add(auger);

    // Tanque de grãos no topo traseiro.
    grain_mat = create_stylized_material({ color: 0xf5cc2f, roughness: 0.72 });
    grain_mesh = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1, 1.38), grain_mat);
    grain_base_y = 2.08;
    grain_max_h = 0.45;
    grain_mesh.position.set(0, grain_base_y, -0.68);
    grain_mesh.visible = false;
    body_group.add(grain_mesh);

    // Plataforma de corte frontal 3m com molinete giratório (sobe em trânsito e abaixa ao colher!).
    header_group = new THREE.Group();
    const header = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.45, 0.65), m.impl_red);
    header.position.set(0, 0.48, 1.58);
    header_group.add(header);

    const reel_group = new THREE.Group();
    reel_group.position.set(0, 0.68, 1.85);
    const axle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 2.9, 8),
      m.steel
    );
    axle.rotation.z = Math.PI / 2;
    reel_group.add(axle);
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.06, 0.06), m.rim_yellow);
      bar.position.set(0, Math.cos(a) * 0.22, Math.sin(a) * 0.22);
      reel_group.add(bar);
    }
    header_group.add(reel_group);
    body_group.add(header_group);
    reel = reel_group;

    for (const wx of [-0.98, 0.98]) {
      const { pivot, spinner } = make_wheel(0.56, 0.36, m.rim_yellow);
      pivot.position.set(wx, 0.56, 0.55);
      body_group.add(pivot);
      wheels.push(spinner);
    }
    for (const wx of [-0.82, 0.82]) {
      const { pivot, spinner } = make_wheel(0.38, 0.24, m.rim_yellow);
      pivot.position.set(wx, 0.38, -1.08);
      body_group.add(pivot);
      wheels.push(spinner);
      // Colheitadeira esterça pelas rodas traseiras (eixo invertido).
      steer_pivots.push({ pivot, invert: true });
    }

    driver_avatar.position.set(0, 1.82, 0.72);
    body_group.add(driver_avatar);
  }

  enable_shadows(body_group);
  root.add(body_group);

  return {
    root,
    body_group,
    wheels,
    steer_pivots,
    reel,
    header_group,
    driver_avatar,
    grain_mesh,
    grain_mat,
    grain_base_y,
    grain_max_h,
    implements_map,
    implement_base_y,
  };
}
