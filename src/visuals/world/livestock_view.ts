import * as THREE from "three";
import type {
  LivestockBuildingSnapshot,
  LivestockSystem,
} from "../../features/animals/livestock_system";
import { create_stylized_material } from "../materials/stylized_pbr";

interface ChickenAgent {
  readonly group: THREE.Group;
  readonly wing_l: THREE.Mesh;
  readonly wing_r: THREE.Mesh;
  readonly head_pivot: THREE.Group;
  lx: number;
  lz: number;
  tx: number;
  tz: number;
  yaw: number;
  pause_timer: number;
  phase: number;
  seed: number;
}

interface CoopVisualEntry {
  readonly root: THREE.Group;
  readonly chickens_group: THREE.Group;
  readonly eggs_group: THREE.Group;
  readonly egg_meshes: THREE.Mesh[];
  readonly status_sprite: THREE.Sprite;
  readonly status_mat: THREE.SpriteMaterial;
  readonly chickens: ChickenAgent[];
  last_status_key: string;
  last_chicken_count: number;
}

function next_rand(seed: number): [number, number] {
  const s = (seed * 1664525 + 1013904223) % 4294967296;
  return [s, s / 4294967296];
}

function make_status_bubble_texture(
  kind: "feed" | "eggs",
  count = 0
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    // Bolha rural arredondada com borda quente.
    ctx.beginPath();
    ctx.arc(64, 58, 44, 0, Math.PI * 2);
    ctx.fillStyle = kind === "eggs" ? "#fef3c7" : "#fffaf0";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = kind === "eggs" ? "#d97706" : "#8b5e34";
    ctx.stroke();

    // Pontinha inferior da bolha.
    ctx.beginPath();
    ctx.moveTo(52, 99);
    ctx.lineTo(64, 118);
    ctx.lineTo(76, 99);
    ctx.closePath();
    ctx.fillStyle = kind === "eggs" ? "#d97706" : "#8b5e34";
    ctx.fill();

    if (kind === "eggs") {
      // Dois ovinhos desenhados.
      ctx.fillStyle = "#fffdf5";
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(54, 54, 13, 17, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(74, 57, 13, 17, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Badge numérico.
      if (count > 0) {
        ctx.fillStyle = "#b45309";
        ctx.font = "900 24px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`+${count}`, 64, 82);
      }
    } else {
      // Espiga de milho estilizada indicando "precisa de milho".
      ctx.fillStyle = "#4d9a3e";
      ctx.beginPath();
      ctx.ellipse(52, 72, 10, 18, -0.55, 0, Math.PI * 2);
      ctx.ellipse(76, 72, 10, 18, 0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f5c42f";
      ctx.strokeStyle = "#b7791f";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(64, 54, 13, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Renderiza elementos vivos das construções pecuárias:
 * - Galinhas 3D animadas andando, ciscando e batendo asas dentro do cercado
 * - Ovos 3D visíveis na cesta frontal quando há produção pronta
 * - Bolha diegética discreta (Milho quando sem ração · Ovos dourados quando prontos)
 */
export class LivestockView {
  readonly root = new THREE.Group();
  private readonly entries = new Map<string, CoopVisualEntry>();
  private readonly tex_cache = new Map<string, THREE.CanvasTexture>();

  private readonly body_mats: readonly THREE.MeshStandardMaterial[];
  private readonly comb_mat: THREE.MeshStandardMaterial;
  private readonly beak_mat: THREE.MeshStandardMaterial;
  private readonly egg_mat: THREE.MeshStandardMaterial;

  private readonly body_geo = new THREE.SphereGeometry(0.16, 10, 8);
  private readonly head_geo = new THREE.SphereGeometry(0.095, 8, 8);
  private readonly wing_geo = new THREE.BoxGeometry(0.05, 0.12, 0.18);
  private readonly comb_geo = new THREE.BoxGeometry(0.04, 0.08, 0.1);
  private readonly beak_geo = new THREE.ConeGeometry(0.035, 0.08, 6);
  private readonly egg_geo = new THREE.SphereGeometry(0.075, 8, 8);

  constructor(private readonly livestock: LivestockSystem) {
    this.body_mats = [
      create_stylized_material({ color: 0xfff8eb, roughness: 0.72 }),
      create_stylized_material({ color: 0xe6b984, roughness: 0.76 }),
      create_stylized_material({ color: 0xc27b48, roughness: 0.78 }),
    ];
    this.comb_mat = create_stylized_material({ color: 0xdc382c, roughness: 0.6 });
    this.beak_mat = create_stylized_material({ color: 0xf4b41a, roughness: 0.55 });
    this.egg_mat = create_stylized_material({
      color: 0xfff9e6,
      roughness: 0.45,
      emissive: 0x784800,
      emissive_intensity: 0.08,
    });
    this.egg_geo.scale(0.88, 1.18, 0.88);
  }

  private get_bubble_texture(kind: "feed" | "eggs", count: number): THREE.CanvasTexture {
    const key = kind === "eggs" ? `eggs_${count}` : "feed";
    let tex = this.tex_cache.get(key);
    if (!tex) {
      tex = make_status_bubble_texture(kind, count);
      this.tex_cache.set(key, tex);
    }
    return tex;
  }

  private create_chicken_agent(index: number): ChickenAgent {
    const body_mat = this.body_mats[index % this.body_mats.length]!;
    const group = new THREE.Group();

    const body = new THREE.Mesh(this.body_geo, body_mat);
    body.scale.set(0.95, 0.85, 1.18);
    body.position.y = 0.2;
    body.castShadow = true;
    group.add(body);

    const wing_l = new THREE.Mesh(this.wing_geo, body_mat);
    wing_l.position.set(-0.15, 0.22, 0);
    group.add(wing_l);

    const wing_r = new THREE.Mesh(this.wing_geo, body_mat);
    wing_r.position.set(0.15, 0.22, 0);
    group.add(wing_r);

    const head_pivot = new THREE.Group();
    head_pivot.position.set(0, 0.28, 0.14);

    const head = new THREE.Mesh(this.head_geo, body_mat);
    head.position.set(0, 0.05, 0.03);
    head.castShadow = true;
    head_pivot.add(head);

    const comb = new THREE.Mesh(this.comb_geo, this.comb_mat);
    comb.position.set(0, 0.15, 0.03);
    head_pivot.add(comb);

    const beak = new THREE.Mesh(this.beak_geo, this.beak_mat);
    beak.rotation.x = Math.PI * 0.5;
    beak.position.set(0, 0.04, 0.14);
    head_pivot.add(beak);

    group.add(head_pivot);

    const seed = 7919 + index * 131;
    const [s1, rx] = next_rand(seed);
    const [s2, rz] = next_rand(s1);
    const lx = -1.25 + rx * 2.3;
    const lz = 0.05 + rz * 1.4;
    group.position.set(lx, 0.1, lz);

    return {
      group,
      wing_l,
      wing_r,
      head_pivot,
      lx,
      lz,
      tx: lx,
      tz: lz,
      yaw: rx * Math.PI * 2,
      pause_timer: 0.4 + rz * 1.8,
      phase: index * 1.4,
      seed: s2,
    };
  }

  private ensure_entry(snap: LivestockBuildingSnapshot): CoopVisualEntry {
    let entry = this.entries.get(snap.instance_id);
    if (!entry) {
      const root = new THREE.Group();
      const chickens_group = new THREE.Group();
      const eggs_group = new THREE.Group();
      root.add(chickens_group);
      root.add(eggs_group);

      // Até 8 ovos visíveis empilhados na cestinha frontal (x=1.25, z=1.25).
      const egg_meshes: THREE.Mesh[] = [];
      const offsets: readonly [number, number, number][] = [
        [0, 0.39, 0],
        [-0.1, 0.39, 0.06],
        [0.1, 0.39, 0.05],
        [-0.08, 0.39, -0.09],
        [0.09, 0.39, -0.08],
        [0, 0.47, 0.04],
        [-0.06, 0.47, -0.05],
        [0.07, 0.47, -0.04],
      ];
      for (const [ox, oy, oz] of offsets) {
        const egg = new THREE.Mesh(this.egg_geo, this.egg_mat);
        egg.position.set(1.25 + ox, oy, 1.25 + oz);
        egg.visible = false;
        egg.castShadow = true;
        eggs_group.add(egg);
        egg_meshes.push(egg);
      }

      const status_mat = new THREE.SpriteMaterial({
        transparent: true,
        depthWrite: false,
      });
      const status_sprite = new THREE.Sprite(status_mat);
      status_sprite.scale.set(1.05, 1.05, 1);
      status_sprite.visible = false;
      root.add(status_sprite);

      entry = {
        root,
        chickens_group,
        eggs_group,
        egg_meshes,
        status_sprite,
        status_mat,
        chickens: [],
        last_status_key: "",
        last_chicken_count: 0,
      };
      this.entries.set(snap.instance_id, entry);
      this.root.add(root);
    }

    // Atualiza posição/rotação conforme o prédio no WorldGrid.
    entry.root.position.set(snap.center_x, 0, snap.center_z);
    entry.root.rotation.y = snap.rotation * (Math.PI / 2);

    // Sincroniza quantidade de galinhas conforme nível (Nv. 1..5).
    if (entry.last_chicken_count !== snap.visual_animals) {
      while (entry.chickens.length < snap.visual_animals) {
        const agent = this.create_chicken_agent(entry.chickens.length);
        entry.chickens.push(agent);
        entry.chickens_group.add(agent.group);
      }
      while (entry.chickens.length > snap.visual_animals) {
        const removed = entry.chickens.pop();
        if (removed) entry.chickens_group.remove(removed.group);
      }
      entry.last_chicken_count = snap.visual_animals;
    }

    // Mostra ovos 3D na cesta proporcionalmente ao total pronto.
    const visible_eggs =
      snap.ready_output <= 0
        ? 0
        : Math.min(
            entry.egg_meshes.length,
            Math.max(1, Math.ceil((snap.ready_output / snap.output_capacity) * entry.egg_meshes.length))
          );
    for (let i = 0; i < entry.egg_meshes.length; i += 1) {
      entry.egg_meshes[i]!.visible = i < visible_eggs;
    }

    return entry;
  }

  update(dt: number, elapsed: number): void {
    const snapshots = this.livestock.get_all_snapshots();
    const active_ids = new Set<string>();

    for (const snap of snapshots) {
      active_ids.add(snap.instance_id);
      const entry = this.ensure_entry(snap);

      // Atualiza bolha diegética flutuante.
      let status_key = "none";
      if (snap.ready_output > 0) {
        status_key = `eggs_${snap.ready_output}`;
        if (entry.last_status_key !== status_key) {
          entry.status_mat.map = this.get_bubble_texture("eggs", snap.ready_output);
          entry.status_mat.needsUpdate = true;
          entry.last_status_key = status_key;
        }
        entry.status_sprite.visible = true;
        entry.status_sprite.position.set(
          0,
          snap.pin_height + 0.55 + Math.sin(elapsed * 3.4) * 0.12,
          0
        );
      } else if (snap.state === "needs_feed") {
        status_key = "feed";
        if (entry.last_status_key !== status_key) {
          entry.status_mat.map = this.get_bubble_texture("feed", 0);
          entry.status_mat.needsUpdate = true;
          entry.last_status_key = status_key;
        }
        entry.status_sprite.visible = true;
        entry.status_sprite.position.set(
          0,
          snap.pin_height + 0.45 + Math.sin(elapsed * 2.2) * 0.08,
          0
        );
      } else {
        entry.status_sprite.visible = false;
        entry.last_status_key = "none";
      }

      // Anima galinhas dentro do cercado frontal (x: -1.4..+0.85, z: -0.05..+1.48).
      const happy_boost = snap.fed_pulse > 0 ? 2.4 : snap.state === "producing" ? 1.25 : 0.75;
      for (const ch of entry.chickens) {
        const dx = ch.tx - ch.lx;
        const dz = ch.tz - ch.lz;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.08) {
          ch.pause_timer -= dt;
          // Bicando o chão enquanto parada.
          const peck = Math.max(0, Math.sin(elapsed * 6.5 + ch.phase));
          ch.head_pivot.rotation.x = peck * 0.62;
          ch.group.position.y = 0.1;

          if (ch.pause_timer <= 0) {
            const [s1, rx] = next_rand(ch.seed);
            const [s2, rz] = next_rand(s1);
            const [s3, rt] = next_rand(s2);
            ch.seed = s3;
            ch.tx = -1.35 + rx * 2.2;
            ch.tz = 0.02 + rz * 1.42;
            ch.pause_timer = 1.0 + rt * 2.4;
          }
        } else {
          const speed = 0.68 * happy_boost;
          const step = Math.min(dist, speed * dt);
          ch.lx += (dx / dist) * step;
          ch.lz += (dz / dist) * step;
          const target_yaw = Math.atan2(dx, dz);
          let diff = ((target_yaw - ch.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          ch.yaw += diff * Math.min(1, dt * 8);
          ch.group.position.set(
            ch.lx,
            0.1 + Math.abs(Math.sin(elapsed * 11 + ch.phase)) * 0.045,
            ch.lz
          );
          ch.head_pivot.rotation.x = Math.sin(elapsed * 11 + ch.phase) * 0.16;
        }

        ch.group.rotation.y = ch.yaw;
        const wing_amp = snap.fed_pulse > 0 ? 0.65 : 0.14;
        const wing_wave = Math.abs(Math.sin(elapsed * (snap.fed_pulse > 0 ? 18 : 6) + ch.phase));
        ch.wing_l.rotation.z = wing_wave * wing_amp;
        ch.wing_r.rotation.z = -wing_wave * wing_amp;
      }
    }

    for (const [id, entry] of Array.from(this.entries.entries())) {
      if (!active_ids.has(id)) {
        this.root.remove(entry.root);
        this.entries.delete(id);
      }
    }
  }

  dispose(): void {
    for (const tex of this.tex_cache.values()) tex.dispose();
    this.tex_cache.clear();
    this.body_geo.dispose();
    this.head_geo.dispose();
    this.wing_geo.dispose();
    this.comb_geo.dispose();
    this.beak_geo.dispose();
    this.egg_geo.dispose();
  }
}
