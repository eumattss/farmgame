import * as THREE from "three";
import type { CropId } from "../../data/crops/crop_catalog";
import type { FarmingSystem } from "../../features/farming/farming_system";
import { create_wet_soil_radial_texture } from "../materials/stylized_pbr";
import {
  build_corn_body_geometry,
  build_corn_cobs_geometry,
  build_hay_body_geometry,
  build_hay_tips_geometry,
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
  hay: [0x76cc50, 0x5ab240, 0x6ea93b],
  corn: [0x6abf49, 0x4ba13b, 0x3e8c33],
  wheat: [0x6fc24b, 0x9bb83e, 0xd4a432],
  soy: [0x62ba47, 0x429136, 0x6c9638],
};

const ACCENT_COLORS: Readonly<Record<CropId, number>> = {
  hay: 0xdec45e,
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
  private readonly sprinkler_stem_mesh: THREE.InstancedMesh;
  private readonly sprinkler_head_mesh: THREE.InstancedMesh;
  private readonly fertilizer_mesh: THREE.InstancedMesh;
  private readonly sprinkler_positions: { x: number; z: number; phase: number }[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly temp_color = new THREE.Color();
  private last_version = -1;

  constructor(private readonly farming: FarmingSystem) {
    // 1. Solo úmido orgânico (mancha radial suave em vez de quadrado escuro chapado).
    const wet_geo = new THREE.PlaneGeometry(1.12, 1.12);
    wet_geo.rotateX(-Math.PI / 2);
    this.wet_mesh = new THREE.InstancedMesh(
      wet_geo,
      new THREE.MeshStandardMaterial({
        map: create_wet_soil_radial_texture(),
        roughness: 0.48,
        metalness: 0.04,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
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
      hay: {
        body: this.make_instanced(build_hay_body_geometry(), plant_mat, true),
        accent: this.make_instanced(build_hay_tips_geometry(), accent_mat, false),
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

    // 4. Micro-aspersor rural discreto (haste metálica fosca + cabeçote de latão giratório, sem anel branco).
    const stem_geo = new THREE.CylinderGeometry(0.028, 0.042, 0.14, 6);
    stem_geo.translate(0, 0.07, 0);
    this.sprinkler_stem_mesh = this.make_instanced(
      stem_geo,
      new THREE.MeshStandardMaterial({
        color: 0x4b5563,
        roughness: 0.65,
        metalness: 0.48,
      }),
      false
    );

    const head_geo = new THREE.BoxGeometry(0.11, 0.026, 0.032);
    head_geo.translate(0, 0.15, 0);
    this.sprinkler_head_mesh = this.make_instanced(
      head_geo,
      new THREE.MeshStandardMaterial({
        color: 0xc89b46,
        roughness: 0.36,
        metalness: 0.62,
      }),
      false
    );

    // 5. Brilho orgânico discreto de solo adubado (2× colheita).
    const fert_geo = new THREE.RingGeometry(0.24, 0.31, 8);
    fert_geo.rotateX(-Math.PI / 2);
    this.fertilizer_mesh = new THREE.InstancedMesh(
      fert_geo,
      new THREE.MeshBasicMaterial({
        color: 0xd4a938,
        transparent: true,
        opacity: 0.56,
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
      hay: 0,
      corn: 0,
      wheat: 0,
      soy: 0,
    };
    const accent_idx: Record<CropId, number> = {
      hay: 0,
      corn: 0,
      wheat: 0,
      soy: 0,
    };

    this.sprinkler_positions.length = 0;
    for (const sp of this.farming.get_all_sprinklers()) {
      // Margem confortável da quina (+0.26) para nunca encostar na borda do campo nem na planta (+0.50).
      const sx = sp.gx + 0.26;
      const sz = sp.gz + 0.26;
      this.dummy.position.set(sx, 0.018, sz);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      if (sp1_idx < MAX_INSTANCES) {
        this.sprinkler_stem_mesh.setMatrixAt(sp1_idx, this.dummy.matrix);
        this.sprinkler_head_mesh.setMatrixAt(sp1_idx, this.dummy.matrix);
        this.sprinkler_positions.push({
          x: sx,
          z: sz,
          phase: ((sp.gx * 17 + sp.gz * 31) % 12) * 0.52,
        });
        sp1_idx += 1;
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
    this.flush(this.sprinkler_stem_mesh, sp1_idx, false);
    this.flush(this.sprinkler_head_mesh, sp1_idx, false);
    this.flush(this.fertilizer_mesh, fert_idx, false);
    for (const cid of ["hay", "corn", "wheat", "soy"] as const) {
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
    this.crop_meshes.hay.accent.position.y = bob * 0.6;
    this.crop_meshes.soy.accent.position.y = bob * 0.6;

    // Rotação contínua sutil nos cabeçotes de latão dos micro-aspersores (leve p/ GPU).
    const sp_count = this.sprinkler_positions.length;
    if (sp_count > 0) {
      const cap = Math.min(sp_count, 512);
      for (let i = 0; i < cap; i += 1) {
        const p = this.sprinkler_positions[i]!;
        this.dummy.position.set(p.x, 0.018, p.z);
        this.dummy.rotation.set(0, elapsed_seconds * 2.8 + p.phase, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.sprinkler_head_mesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.sprinkler_head_mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
