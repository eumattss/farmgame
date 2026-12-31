import * as THREE from "three";
import { WORLD_GRID_CONSTANTS } from "../../data/world_grid_config";
import { create_stylized_material } from "../materials/stylized_pbr";

function create_river_water_texture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Gradiente sutil: centro mais profundo, bordas azul-turquesa mais claras.
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, "#4fb8cc");
    grad.addColorStop(0.18, "#339ec0");
    grad.addColorStop(0.5, "#268ab2");
    grad.addColorStop(0.82, "#339ec0");
    grad.addColorStop(1, "#4fb8cc");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Linhas suaves de correnteza estilizadas (cartoon + realista).
    for (let i = 0; i < 42; i += 1) {
      const x = 18 + ((i * 53) % 220);
      const y = (i * 71) % 512;
      const len = 36 + ((i * 29) % 58);
      const alpha = 0.14 + (i % 4) * 0.05;
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(210, 246, 255, ${alpha})`
          : `rgba(125, 215, 238, ${alpha})`;
      ctx.beginPath();
      ctx.roundRect(x, y, 5 + (i % 3) * 2, len, 4);
      ctx.fill();
      if (y + len > 512) {
        ctx.beginPath();
        ctx.roundRect(x, y - 512, 5 + (i % 3) * 2, len, 4);
        ctx.fill();
      }
    }

    // Faixas finas de espuma junto às duas margens.
    ctx.fillStyle = "rgba(225, 250, 255, 0.34)";
    for (let y = 0; y < 512; y += 32) {
      const w = 6 + ((y * 7) % 5);
      ctx.fillRect(3, y, w, 18);
      ctx.fillRect(253 - w, (y + 14) % 512, w, 18);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rio correndo para baixo (Norte -> Sul) na borda oeste da fazenda,
 * com margens naturais de pedrinhas/junco e pequena ponte de madeira na estrada sul.
 */
export class WestRiverView {
  readonly root = new THREE.Group();
  private readonly water_tex: THREE.CanvasTexture;
  private readonly water_mesh: THREE.Mesh;

  constructor() {
    this.water_tex = create_river_water_texture();

    const river_x = WORLD_GRID_CONSTANTS.river_center_x;
    const river_w = WORLD_GRID_CONSTANTS.river_width;
    const river_len = 166;
    const river_cz = -22;

    const bank_mat = create_stylized_material({
      color: 0xa68c64,
      roughness: 0.94,
    });
    bank_mat.polygonOffset = true;
    bank_mat.polygonOffsetFactor = -1;
    bank_mat.polygonOffsetUnits = -1;

    const pebble_mat = create_stylized_material({
      color: 0x8f969c,
      roughness: 0.86,
    });
    const reed_mat = create_stylized_material({
      color: 0x4c8c3a,
      roughness: 0.85,
    });

    // 1. Leito e margens arenosas planas rentes ao gramado (sem degrau 3D).
    const bed = new THREE.Mesh(
      new THREE.PlaneGeometry(river_w + 1.5, river_len),
      bank_mat
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(river_x, 0.008, river_cz);
    bed.receiveShadow = true;
    this.root.add(bed);

    // 2. Superfície de água animada correndo devagar para o Sul (+Z).
    const water_geo = new THREE.PlaneGeometry(river_w, river_len);
    water_geo.rotateX(-Math.PI / 2);
    const water_mat = new THREE.MeshStandardMaterial({
      map: this.water_tex,
      roughness: 0.22,
      metalness: 0.14,
      transparent: true,
      opacity: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.water_mesh = new THREE.Mesh(water_geo, water_mat);
    this.water_mesh.position.set(river_x, 0.02, river_cz);
    this.water_mesh.receiveShadow = true;
    this.root.add(this.water_mesh);

    // 3. Pedrinhas e tufos de junco orgânicos nas margens (fora da faixa da estrada z = 8..14).
    const pebble_geo = new THREE.DodecahedronGeometry(0.24, 0);
    const reed_geo = new THREE.ConeGeometry(0.11, 0.65, 5);
    const bank_offsets = [river_x - river_w * 0.5 - 0.35, river_x + river_w * 0.5 + 0.35];
    for (let z = -64; z <= 32; z += 4.5) {
      if (z >= 7.2 && z <= 14.4) continue;
      for (let side = 0; side < 2; side += 1) {
        const bx = bank_offsets[side]! + Math.sin(z * 1.3 + side * 2) * 0.22;
        if (Math.abs(Math.sin(z * 2.1 + side)) > 0.35) {
          const rock = new THREE.Mesh(pebble_geo, pebble_mat);
          rock.position.set(bx, 0.08, z);
          rock.scale.set(
            0.85 + (Math.abs(z * 7) % 5) * 0.12,
            0.52,
            0.9 + (Math.abs(z * 3) % 4) * 0.14
          );
          rock.rotation.y = z * 0.9;
          rock.castShadow = true;
          rock.receiveShadow = true;
          this.root.add(rock);
        } else {
          for (let r = 0; r < 3; r += 1) {
            const reed = new THREE.Mesh(reed_geo, reed_mat);
            reed.position.set(
              bx + (r - 1) * 0.14,
              0.32,
              z + (r % 2 === 0 ? 0.12 : -0.1)
            );
            reed.rotation.z = (r - 1) * 0.14;
            reed.castShadow = true;
            this.root.add(reed);
          }
        }
      }
    }

    // 4. Pequena Ponte de Madeira rústica onde a estrada principal atravessa o rio.
    this.build_wooden_bridge();
  }

  private build_wooden_bridge(): void {
    const x1 = WORLD_GRID_CONSTANTS.bridge_min_x;
    const x2 = WORLD_GRID_CONSTANTS.bridge_max_x;
    const bridge_w = x2 - x1;
    const bridge_cx = (x1 + x2) * 0.5;
    const road_len =
      WORLD_GRID_CONSTANTS.main_road_max_z -
      WORLD_GRID_CONSTANTS.main_road_min_z +
      1;
    const road_cz =
      (WORLD_GRID_CONSTANTS.main_road_min_z +
        WORLD_GRID_CONSTANTS.main_road_max_z +
        1) *
      0.5;

    const plank_mat = create_stylized_material({
      color: 0xa67444,
      roughness: 0.86,
      rim_color: 0xffe4bd,
      rim_strength: 0.14,
    });
    const plank_alt_mat = create_stylized_material({
      color: 0x956538,
      roughness: 0.88,
    });
    const beam_mat = create_stylized_material({
      color: 0x6b4524,
      roughness: 0.9,
    });

    const bridge = new THREE.Group();

    // Vigas longitudinais de sustentação por baixo do tablado.
    for (const dz of [-1.55, 0, 1.55]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(bridge_w + 0.5, 0.18, 0.24),
        beam_mat
      );
      beam.position.set(bridge_cx, 0.06, road_cz + dz);
      beam.castShadow = true;
      bridge.add(beam);
    }

    // Pilares fincados no leito do rio sustentando a ponte.
    for (const px of [x1 + 1.4, bridge_cx, x2 - 1.4]) {
      for (const dz of [-1.85, 1.85]) {
        const pile = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.18, 0.65, 8),
          beam_mat
        );
        pile.position.set(px, -0.14, road_cz + dz);
        pile.castShadow = true;
        bridge.add(pile);
      }
    }

    // Tábuas transversais de madeira compondo o piso da ponte.
    const plank_count = 16;
    const step_x = (bridge_w + 0.3) / plank_count;
    for (let i = 0; i < plank_count; i += 1) {
      const px = x1 - 0.15 + (i + 0.5) * step_x;
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(step_x * 0.88, 0.1, road_len + 0.28),
        i % 2 === 0 ? plank_mat : plank_alt_mat
      );
      plank.position.set(px, 0.065, road_cz);
      plank.receiveShadow = true;
      plank.castShadow = true;
      bridge.add(plank);
    }

    // Guarda-corpos laterais de madeira (lados Norte e Sul da ponte).
    const post_count = 5;
    for (const side of [-1, 1]) {
      const rz = road_cz + side * (road_len * 0.5 + 0.12);
      for (let i = 0; i < post_count; i += 1) {
        const px = x1 + (i / (post_count - 1)) * bridge_w;
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.86, 0.18),
          beam_mat
        );
        post.position.set(px, 0.54, rz);
        post.castShadow = true;
        bridge.add(post);
      }
      for (const ry of [0.46, 0.84]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(bridge_w + 0.2, 0.1, 0.1),
          plank_mat
        );
        rail.position.set(bridge_cx, ry, rz);
        rail.castShadow = true;
        bridge.add(rail);
      }
    }

    this.root.add(bridge);
  }

  update(dt: number, elapsed_seconds: number): void {
    // Correnteza suave e calma correndo de Norte para Sul (para baixo na tela).
    this.water_tex.offset.y += dt * 0.16;
    this.water_tex.offset.x = Math.sin(elapsed_seconds * 0.45) * 0.01;
  }
}
