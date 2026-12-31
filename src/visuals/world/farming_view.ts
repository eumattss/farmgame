import * as THREE from "three";
import type { CropId } from "../../data/crops/crop_catalog";
import type { FarmingSystem } from "../../features/farming/farming_system";
import {
  build_corn_body_geometry,
  build_corn_cobs_geometry,
  build_lettuce_body_geometry,
  build_lettuce_heart_geometry,
  build_soy_body_geometry,
  build_soy_pods_geometry,
  build_sprout_geometry,
  build_wheat_body_geometry,
  build_wheat_heads_geometry,
} from "./crop_geometries";

const MAX_INSTANCES = 8192;

const COLOR_SPROUT = new THREE.Color(0x98df56);
const STAGE_COLORS: Readonly<Record<CropId, readonly [number, number, number]>> = {
  // [Estágio 1 Jovem, Estágio 2 Crescimento, Estágio 3 Maduro]
  lettuce: [0x78cf54, 0x5ab844, 0x4ca83c],
  corn: [0x6abf49, 0x4ba13b, 0x3e8c33],
  wheat: [0x6fc24b, 0x9bb83e, 0xd4a432],
  soy: [0x62ba47, 0x429136, 0x6c9638],
};

const ACCENT_COLORS: Readonly<Record<CropId, number>> = {
  lettuce: 0xc5f59e,
  corn: 0xf7ce31,
  wheat: 0xf7de79,
  soy: 0xe3ca78,
};

interface CropMeshPair {
  readonly body: THREE.InstancedMesh;
  readonly accent: THREE.InstancedMesh;
}

/**
 * Renderiza solo úmido, irrigadores (Nv.1/2), adubo e 4 culturas com geometrias
 * 3D realistas e 4 estágios distintos via InstancedMesh (alta performance GPU).
 */
export class FarmingView {
  readonly root = new THREE.Group();
  private readonly wet_mesh: THREE.InstancedMesh;
  private readonly sprout_mesh: THREE.InstancedMesh;
  private readonly crop_meshes: Readonly<Record<CropId, CropMeshPair>>;
  private readonly sprinkler_l1_mesh: THREE.InstancedMesh;
  private readonly fertilizer_mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly temp_color = new THREE.Color();
  private last_version = -1;

  constructor(private readonly farming: FarmingSystem) {
    // 1. Solo úmido.
    const wet_geo = new THREE.PlaneGeometry(0.98, 0.98);
    wet_geo.rotateX(-Math.PI / 2);
    this.wet_mesh = new THREE.InstancedMesh(
      wet_geo,
      new THREE.MeshStandardMaterial({
        color: 0x261509,
        roughness: 0.45,
        metalness: 0.06,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
      MAX_INSTANCES
    );
    this.wet_mesh.count = 0;
    this.wet_mesh.frustumCulled = false;
    this.root.add(this.wet_mesh);

    const plant_mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.02,
    });
    const accent_mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.04,
    });

    // 2. Broto germinado (Estágio 0).
    this.sprout_mesh = this.make_instanced(
      build_sprout_geometry(),
      plant_mat,
      false
    );

    // 3. Geometrias próprias por espécie (Estágios 1, 2 e 3 + frutos/espigas/vagens no 3).
    this.crop_meshes = {
      lettuce: {
        body: this.make_instanced(build_lettuce_body_geometry(), plant_mat, true),
        accent: this.make_instanced(build_lettuce_heart_geometry(), accent_mat, false),
      },
      corn: {
        body: this.make_instanced(build_corn_body_geometry(), plant_mat, true),
        accent: this.make_instanced(build_corn_cobs_geometry(), accent_mat, false),
      },
      wheat: {
        body: this.make_instanced(build_wheat_body_geometry(), plant_mat, true),
        accent: this.make_instanced(build_wheat_heads_geometry(), accent_mat, false),
      },
      soy: {
        body: this.make_instanced(build_soy_body_geometry(), plant_mat, true),
        accent: this.make_instanced(build_soy_pods_geometry(), accent_mat, false),
      },
    };

    // 4. Irrigador Automático (gotejador azul compacto).
    const sp1_geo = new THREE.CylinderGeometry(0.055, 0.04, 0.24, 6);
    sp1_geo.translate(0, 0.12, 0);
    this.sprinkler_l1_mesh = this.make_instanced(
      sp1_geo,
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.38,
        metalness: 0.35,
      }),
      false
    );

    // 5. Anel de solo adubado (2× colheita).
    const fert_geo = new THREE.RingGeometry(0.26, 0.35, 8);
    fert_geo.rotateX(-Math.PI / 2);
    this.fertilizer_mesh = new THREE.InstancedMesh(
      fert_geo,
      new THREE.MeshBasicMaterial({
        color: 0xa3e635,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
      MAX_INSTANCES
    );
    this.fertilizer_mesh.count = 0;
    this.fertilizer_mesh.frustumCulled = false;
    this.root.add(this.fertilizer_mesh);

    this.sync_if_dirty();
  }

  private make_instanced(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast_shadow: boolean
  ): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geo, mat, MAX_INSTANCES);
    mesh.castShadow = cast_shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.root.add(mesh);
    return mesh;
  }

  sync_if_dirty(): void {
    const ver = this.farming.get_visual_version();
    if (ver === this.last_version) return;
    this.last_version = ver;

    let wet_idx = 0;
    let sprout_idx = 0;
    let fert_idx = 0;
    let sp1_idx = 0;
    const body_idx: Record<CropId, number> = {
      lettuce: 0,
      corn: 0,
      wheat: 0,
      soy: 0,
    };
    const accent_idx: Record<CropId, number> = {
      lettuce: 0,
      corn: 0,
      wheat: 0,
      soy: 0,
    };

    for (const sp of this.farming.get_all_sprinklers()) {
      this.dummy.position.set(sp.gx + 0.14, 0.018, sp.gz + 0.14);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      if (sp1_idx < MAX_INSTANCES) {
        this.sprinkler_l1_mesh.setMatrixAt(sp1_idx++, this.dummy.matrix);
      }
    }

    for (const crop of this.farming.get_all_crops()) {
      const cx = crop.gx + 0.5;
      const cz = crop.gz + 0.5;
      const yaw = ((crop.gx * 13 + crop.gz * 29) % 7) * 0.9;

      if (crop.water > 0 && wet_idx < MAX_INSTANCES) {
        this.dummy.position.set(cx, 0.025, cz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.wet_mesh.setMatrixAt(wet_idx++, this.dummy.matrix);
      }

      if (crop.fertilized && !crop.ready && fert_idx < MAX_INSTANCES) {
        this.dummy.position.set(cx, 0.03, cz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.fertilizer_mesh.setMatrixAt(fert_idx++, this.dummy.matrix);
      }

      // Estágio 0: broto recém-plantado.
      if (crop.stage === 0) {
        if (sprout_idx < MAX_INSTANCES) {
          this.dummy.position.set(cx, 0.018, cz);
          this.dummy.rotation.set(0, yaw, 0);
          this.dummy.scale.set(1, 1, 1);
          this.dummy.updateMatrix();
          this.sprout_mesh.setMatrixAt(sprout_idx, this.dummy.matrix);
          this.sprout_mesh.setColorAt(sprout_idx, COLOR_SPROUT);
          sprout_idx += 1;
        }
        continue;
      }

      // Estágios 1, 2 e 3 com escala progressiva realista por espécie.
      const pair = this.crop_meshes[crop.crop_id];
      const bi = body_idx[crop.crop_id];
      if (bi < MAX_INSTANCES) {
        const s_xz = crop.stage === 1 ? 0.56 : crop.stage === 2 ? 0.84 : 1.04;
        const s_y = crop.stage === 1 ? 0.48 : crop.stage === 2 ? 0.82 : 1.06;
        this.dummy.position.set(cx, 0.018, cz);
        this.dummy.rotation.set(0, yaw, 0);
        this.dummy.scale.set(s_xz, s_y, s_xz);
        this.dummy.updateMatrix();
        pair.body.setMatrixAt(bi, this.dummy.matrix);
        const palette = STAGE_COLORS[crop.crop_id];
        this.temp_color.setHex(palette[crop.stage - 1] ?? palette[2]);
        pair.body.setColorAt(bi, this.temp_color);
        body_idx[crop.crop_id] = bi + 1;
      }

      // Estágio 3: frutos / espigas / miolo / vagens maduras.
      if (crop.stage === 3) {
        const ai = accent_idx[crop.crop_id];
        if (ai < MAX_INSTANCES) {
          this.dummy.position.set(cx, 0.018, cz);
          this.dummy.rotation.set(0, yaw, 0);
          this.dummy.scale.set(1.04, 1.06, 1.04);
          this.dummy.updateMatrix();
          pair.accent.setMatrixAt(ai, this.dummy.matrix);
          this.temp_color.setHex(ACCENT_COLORS[crop.crop_id]);
          pair.accent.setColorAt(ai, this.temp_color);
          accent_idx[crop.crop_id] = ai + 1;
        }
      }
    }

    this.flush(this.wet_mesh, wet_idx, false);
    this.flush(this.sprout_mesh, sprout_idx, true);
    this.flush(this.sprinkler_l1_mesh, sp1_idx, false);
    this.flush(this.fertilizer_mesh, fert_idx, false);
    for (const cid of ["lettuce", "corn", "wheat", "soy"] as const) {
      this.flush(this.crop_meshes[cid].body, body_idx[cid], true);
      this.flush(this.crop_meshes[cid].accent, accent_idx[cid], true);
    }
  }

  private flush(
    mesh: THREE.InstancedMesh,
    count: number,
    has_color: boolean
  ): void {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (has_color && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }

  update(elapsed_seconds: number): void {
    this.sync_if_dirty();
    // Brilho/balanço suave nas espigas/frutos maduros indicando prontidão para colher.
    const bob = Math.sin(elapsed_seconds * 3.8) * 0.015;
    this.crop_meshes.wheat.accent.position.y = bob;
    this.crop_meshes.corn.accent.position.y = bob;
    this.crop_meshes.lettuce.accent.position.y = bob * 0.6;
    this.crop_meshes.soy.accent.position.y = bob * 0.6;
  }
}
