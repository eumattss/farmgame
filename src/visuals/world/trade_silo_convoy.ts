import * as THREE from "three";
import type { MarketItemId } from "../../features/economy/market_sale_system";
import { create_stylized_material } from "../materials/stylized_pbr";
import type { BurstParticles } from "../vfx/burst_particles";

const CROP_GRAIN_COLORS: Readonly<Record<MarketItemId, number>> = {
  hay: 0x76b843,
  corn: 0xf5cc2f,
  wheat: 0xe3b136,
  soy: 0xc9b465,
  egg: 0xfdf2c4,
};

const ROAD_LANE_Z = 11.45;
const CHUTE_X = 0;
const TRUCK_LOAD_STOP_X = -0.78; // Coloca a caçamba (+0.78m atrás da origem) exatamente sob x = 0!
const SPAWN_RIGHT_X = 40;
const DESPAWN_LEFT_X = -46;
const QUEUE_SPACING_X = 7.4;
const TRUCK_VISUAL_CAPACITY = 60;

interface CargoTruckRig {
  readonly root: THREE.Group;
  readonly body: THREE.Group;
  readonly wheels: THREE.Object3D[];
  readonly grain_mesh: THREE.Mesh;
  readonly grain_mat: THREE.MeshStandardMaterial;
  readonly grain_base_y: number;
  readonly grain_max_h: number;
}

interface ActiveCargoTruck {
  readonly rig: CargoTruckRig;
  readonly crop_id: MarketItemId;
  readonly target_fill: number;
  readonly load_duration: number;
  x: number;
  speed: number;
  wheel_spin: number;
  fill_ratio: number;
  load_timer: number;
  state: "approaching" | "loading" | "departing";
}

function make_sign_texture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#245929";
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = "#f4e6c1";
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 140);

    ctx.fillStyle = "#fffbeb";
    ctx.font = "800 54px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, 256, 62);

    ctx.fillStyle = "#fde68a";
    ctx.font = "700 32px sans-serif";
    ctx.fillText(subtitle, 256, 118);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
 * Silo de Venda (Cooperativa) do outro lado da rua principal sul +
 * comboio de caminhões graneleiros que entram pela direita, enchem sob a bica
 * proporcionalmente à quantidade vendida e saem pela esquerda!
 */
export class TradeSiloConvoyView {
  readonly root = new THREE.Group();
  private readonly trucks: ActiveCargoTruck[] = [];
  private readonly chute_stream: THREE.Mesh;
  private readonly chute_stream_mat: THREE.MeshStandardMaterial;
  private readonly interact_pad: THREE.Mesh;
  private readonly interact_pad_mat: THREE.MeshBasicMaterial;
  private particle_timer = 0;

  private readonly mats: {
    readonly concrete: THREE.MeshStandardMaterial;
    readonly silo_steel: THREE.MeshStandardMaterial;
    readonly roof_red: THREE.MeshStandardMaterial;
    readonly coop_green: THREE.MeshStandardMaterial;
    readonly dark_steel: THREE.MeshStandardMaterial;
    readonly cab_blue: THREE.MeshStandardMaterial;
    readonly bed_cream: THREE.MeshStandardMaterial;
    readonly glass: THREE.MeshStandardMaterial;
    readonly tire: THREE.MeshStandardMaterial;
    readonly rim: THREE.MeshStandardMaterial;
    readonly headlight: THREE.MeshStandardMaterial;
  };

  constructor(private readonly burst_particles?: BurstParticles) {
    this.mats = {
      concrete: create_stylized_material({ color: 0xbcb5a6, roughness: 0.92 }),
      silo_steel: create_stylized_material({
        color: 0xe6e4dc,
        roughness: 0.56,
        metalness: 0.18,
      }),
      roof_red: create_stylized_material({ color: 0xc94a38, roughness: 0.62 }),
      coop_green: create_stylized_material({ color: 0x2f7034, roughness: 0.6 }),
      dark_steel: create_stylized_material({
        color: 0x4b5563,
        roughness: 0.5,
        metalness: 0.35,
      }),
      cab_blue: create_stylized_material({
        color: 0x2b6cb0,
        roughness: 0.5,
        rim_color: 0xdbeafe,
        rim_strength: 0.25,
      }),
      bed_cream: create_stylized_material({ color: 0xded8c8, roughness: 0.66 }),
      glass: create_stylized_material({ color: 0xaad9f5, roughness: 0.22 }),
      tire: create_stylized_material({ color: 0x282d33, roughness: 0.92 }),
      rim: create_stylized_material({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.3 }),
      headlight: new THREE.MeshStandardMaterial({
        color: 0xfff8c4,
        emissive: 0xfde047,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      }),
    };

    this.chute_stream_mat = new THREE.MeshStandardMaterial({
      color: 0xf5cc2f,
      emissive: 0xb45309,
      emissiveIntensity: 0.22,
      roughness: 0.7,
    });
    this.chute_stream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.28, 1.85, 10),
      this.chute_stream_mat
    );
    this.chute_stream.position.set(CHUTE_X, 2.32, ROAD_LANE_Z);
    this.chute_stream.visible = false;
    this.root.add(this.chute_stream);

    this.interact_pad_mat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.interact_pad = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.05, 24),
      this.interact_pad_mat
    );
    this.interact_pad.rotation.x = -Math.PI / 2;
    this.interact_pad.position.set(0, 0.16, 12.65);
    this.root.add(this.interact_pad);

    this.build_cooperative_silo();
  }

  private build_cooperative_silo(): void {
    const group = new THREE.Group();
    group.position.set(0, 0.08, 15.0);

    // Base de concreto (6.2 × 4.2 m) atravessando a calçada sul.
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 0.24, 4.1),
      this.mats.concrete
    );
    pad.position.set(0, 0.12, 0);
    group.add(pad);

    // 2 torres principais da Cooperativa.
    for (const sx of [-1.55, 1.55]) {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(1.32, 1.38, 4.6, 18),
        this.mats.silo_steel
      );
      tower.position.set(sx, 2.5, 0.15);
      group.add(tower);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(1.36, 1.36, 0.52, 18),
        this.mats.coop_green
      );
      band.position.set(sx, 3.65, 0.15);
      group.add(band);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.48, 1.15, 18),
        this.mats.roof_red
      );
      roof.position.set(sx, 5.36, 0.15);
      group.add(roof);
    }

    // Passarela superior unindo as duas torres.
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.26, 0.72),
      this.mats.dark_steel
    );
    bridge.position.set(0, 4.65, 0.15);
    group.add(bridge);

    // Cabine frontal de atendimento / balança voltada para a rua (-Z).
    const booth = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.45, 1.25),
      this.mats.coop_green
    );
    booth.position.set(0, 0.96, -1.25);
    group.add(booth);

    const booth_window = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.52, 0.12),
      this.mats.glass
    );
    booth_window.position.set(0, 1.18, -1.86);
    group.add(booth_window);

    // Placa "COOPERATIVA · VENDA" visível da fazenda.
    const sign_mat = new THREE.MeshStandardMaterial({
      map: make_sign_texture("COOPERATIVA", "VENDA DE GRÃOS"),
      roughness: 0.65,
    });
    const sign_board = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.9, 0.12),
      [
        this.mats.coop_green,
        this.mats.coop_green,
        this.mats.coop_green,
        this.mats.coop_green,
        this.mats.coop_green,
        sign_mat, // Face -Z voltada para a fazenda!
      ]
    );
    sign_board.position.set(0, 2.55, -1.65);
    group.add(sign_board);

    // Pórtico + bica suspensa avançando sobre a faixa sul da rua (z_local = -3.55 => z_world = 11.45).
    for (const px of [-2.4, 2.4]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 3.85, 0.24),
        this.mats.dark_steel
      );
      post.position.set(px, 2.02, -1.85);
      group.add(post);

      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.22, 2.0),
        this.mats.dark_steel
      );
      arm.position.set(px, 3.85, -2.7);
      group.add(arm);
    }

    const gantry_beam = new THREE.Mesh(
      new THREE.BoxGeometry(5.1, 0.28, 0.42),
      this.mats.dark_steel
    );
    gantry_beam.position.set(0, 3.85, -3.55);
    group.add(gantry_beam);

    // Tubo inclinado da torre até a bica central.
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 3.7, 10),
      this.mats.silo_steel
    );
    pipe.rotation.x = Math.PI * 0.42;
    pipe.position.set(0, 4.25, -1.75);
    group.add(pipe);

    // Funil da bica de despejo acima da caçamba dos caminhões!
    const funnel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.2, 0.72, 12),
      this.mats.roof_red
    );
    funnel.position.set(0, 3.42, -3.55);
    group.add(funnel);

    enable_shadows(group);
    this.root.add(group);
  }

  private build_cargo_truck_rig(crop_id: MarketItemId): CargoTruckRig {
    const root = new THREE.Group();
    const body = new THREE.Group();
    // Modelo orientado com frente em +Z; rotacionado -PI/2 para dirigir para a ESQUERDA (-X)!
    body.rotation.y = -Math.PI / 2;
    root.add(body);

    const wheels: THREE.Object3D[] = [];

    // Cabine frontal (+Z local -> -X mundo).
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(1.74, 1.48, 1.38),
      this.mats.cab_blue
    );
    cab.position.set(0, 1.18, 1.55);
    body.add(cab);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.56, 0.12),
      this.mats.glass
    );
    windshield.position.set(0, 1.46, 2.22);
    body.add(windshield);

    for (const hx of [-0.56, 0.56]) {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.16, 0.08),
        this.mats.headlight
      );
      lamp.position.set(hx, 0.8, 2.25);
      body.add(lamp);
    }

    // Chassi + caçamba traseira (-Z local -> +X mundo, centrada em z_local = -0.78!).
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.28, 4.35),
      this.mats.dark_steel
    );
    chassis.position.set(0, 0.52, -0.05);
    body.add(chassis);

    const bed_floor = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.18, 3.1),
      this.mats.dark_steel
    );
    bed_floor.position.set(0, 0.72, -0.78);
    body.add(bed_floor);

    // Paredes abertas da caçamba (permitindo ver claramente a carga enchendo de cima!).
    const wall_l = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.96, 3.1),
      this.mats.bed_cream
    );
    wall_l.position.set(-0.9, 1.24, -0.78);
    const wall_r = wall_l.clone();
    wall_r.position.x = 0.9;
    const wall_f = new THREE.Mesh(
      new THREE.BoxGeometry(1.94, 0.96, 0.14),
      this.mats.bed_cream
    );
    wall_f.position.set(0, 1.24, 0.72);
    const wall_b = wall_f.clone();
    wall_b.position.z = -2.28;
    body.add(wall_l, wall_r, wall_f, wall_b);

    // Carga de grãos que sobe proporcionalmente à quantidade vendida!
    const grain_mat = create_stylized_material({
      color: CROP_GRAIN_COLORS[crop_id],
      roughness: 0.74,
    });
    const grain_mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.66, 1, 2.82),
      grain_mat
    );
    const grain_base_y = 0.84;
    const grain_max_h = 0.96;
    grain_mesh.position.set(0, grain_base_y, -0.78);
    grain_mesh.visible = false;
    body.add(grain_mesh);

    for (const [wx, wz] of [
      [-0.92, 1.52],
      [0.92, 1.52],
      [-0.92, -0.45],
      [0.92, -0.45],
      [-0.92, -1.65],
      [0.92, -1.65],
    ] as const) {
      const wheel = new THREE.Group();
      wheel.position.set(wx, 0.4, wz);
      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 0.24, 12),
        this.mats.tire
      );
      tire.rotation.z = Math.PI / 2;
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.27, 8),
        this.mats.rim
      );
      hub.rotation.z = Math.PI / 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.29, 0.32, 0.08),
        this.mats.tire
      );
      wheel.add(tire, hub, spoke);
      body.add(wheel);
      wheels.push(wheel);
    }

    enable_shadows(root);
    return {
      root,
      body,
      wheels,
      grain_mesh,
      grain_mat,
      grain_base_y,
      grain_max_h,
    };
  }

  /**
   * Enfileira 1 ou mais caminhões pela direita da rua proporcionalmente à quantidade vendida.
   */
  enqueue_sale(crop_id: MarketItemId, quantity: number): void {
    if (quantity <= 0) return;
    const truck_count = Math.min(4, Math.max(1, Math.ceil(quantity / TRUCK_VISUAL_CAPACITY)));
    let remaining = quantity;

    for (let i = 0; i < truck_count; i += 1) {
      const load_units =
        i === truck_count - 1
          ? remaining
          : Math.min(TRUCK_VISUAL_CAPACITY, remaining);
      remaining = Math.max(0, remaining - load_units);
      const target_fill = Math.min(1, Math.max(0.14, load_units / TRUCK_VISUAL_CAPACITY));

      let spawn_x = SPAWN_RIGHT_X;
      for (const existing of this.trucks) {
        if (existing.x + QUEUE_SPACING_X > spawn_x) {
          spawn_x = existing.x + QUEUE_SPACING_X;
        }
      }

      const rig = this.build_cargo_truck_rig(crop_id);
      rig.root.position.set(spawn_x, 0.015, ROAD_LANE_Z);
      this.root.add(rig.root);

      this.trucks.push({
        rig,
        crop_id,
        target_fill,
        load_duration: 1.0 + target_fill * 1.35,
        x: spawn_x,
        speed: 8.5,
        wheel_spin: 0,
        fill_ratio: 0,
        load_timer: 0,
        state: "approaching",
      });
    }
  }

  update(dt: number, elapsed_seconds: number): void {
    // Pulso discreto no ponto de venda junto à calçada.
    const pulse = 0.94 + Math.sin(elapsed_seconds * 3.2) * 0.08;
    this.interact_pad.scale.setScalar(pulse);
    this.interact_pad_mat.opacity = 0.22 + Math.sin(elapsed_seconds * 3.2) * 0.08;

    let active_loading: ActiveCargoTruck | null = null;
    const max_speed = 9.4;

    for (let i = 0; i < this.trucks.length; i += 1) {
      const t = this.trucks[i]!;

      if (t.state === "approaching") {
        // Verifica se há caminhão à frente na fila para manter distância segura.
        let stop_x = TRUCK_LOAD_STOP_X;
        for (let j = 0; j < i; j += 1) {
          const ahead = this.trucks[j]!;
          if (ahead.state !== "departing" || ahead.x > TRUCK_LOAD_STOP_X - 5.5) {
            stop_x = Math.max(stop_x, ahead.x + QUEUE_SPACING_X);
          }
        }

        const dist = t.x - stop_x;
        if (dist <= 0.08 && stop_x === TRUCK_LOAD_STOP_X) {
          t.x = TRUCK_LOAD_STOP_X;
          t.speed = 0;
          t.state = "loading";
        } else {
          const desired_speed =
            dist <= 0.08 ? 0 : Math.min(max_speed, Math.max(0.8, dist * 1.65));
          if (t.speed < desired_speed) {
            t.speed = Math.min(desired_speed, t.speed + 8.5 * dt);
          } else {
            t.speed = Math.max(desired_speed, t.speed - 11.0 * dt);
          }
          const step = Math.min(Math.max(0, dist), t.speed * dt);
          t.x -= step;
          t.wheel_spin += step / 0.4;
        }
      } else if (t.state === "loading") {
        active_loading = t;
        t.speed = 0;
        t.load_timer += dt;
        const progress = Math.min(1, t.load_timer / t.load_duration);
        t.fill_ratio = t.target_fill * progress;

        const h = t.rig.grain_max_h * t.fill_ratio;
        if (h > 0.02) {
          t.rig.grain_mesh.visible = true;
          t.rig.grain_mesh.scale.set(1, h, 1);
          t.rig.grain_mesh.position.y = t.rig.grain_base_y + h * 0.5;
        }

        if (progress >= 1) {
          t.state = "departing";
        }
      } else {
        // Sai acelerando suavemente para a ESQUERDA (-X).
        t.speed = Math.min(max_speed * 1.15, t.speed + 6.8 * dt);
        const step = t.speed * dt;
        t.x -= step;
        t.wheel_spin += step / 0.4;
      }

      t.rig.root.position.set(t.x, 0.015, ROAD_LANE_Z);
      const vib =
        t.speed > 0.2 ? Math.sin(elapsed_seconds * 26 + i) * 0.012 : 0.004;
      t.rig.body.position.y = vib;
      for (const w of t.rig.wheels) {
        w.rotation.x = t.wheel_spin;
      }
    }

    // Jato visual de grãos caindo da bica do Silo para dentro da caçamba!
    if (active_loading) {
      const color_hex = CROP_GRAIN_COLORS[active_loading.crop_id];
      this.chute_stream_mat.color.setHex(color_hex);
      this.chute_stream.visible = true;
      const wobble = 0.92 + Math.sin(elapsed_seconds * 24) * 0.1;
      this.chute_stream.scale.set(wobble, 1, wobble);

      this.particle_timer -= dt;
      if (this.particle_timer <= 0 && this.burst_particles) {
        this.particle_timer = 0.16;
        this.burst_particles.burst(CHUTE_X, 1.85, ROAD_LANE_Z, color_hex, 5, 1.8);
      }
    } else {
      this.chute_stream.visible = false;
      this.particle_timer = 0;
    }

    // Remove caminhões que já sumiram pela esquerda.
    for (let i = this.trucks.length - 1; i >= 0; i -= 1) {
      if (this.trucks[i]!.x < DESPAWN_LEFT_X) {
        this.root.remove(this.trucks[i]!.rig.root);
        this.trucks.splice(i, 1);
      }
    }
  }
}
