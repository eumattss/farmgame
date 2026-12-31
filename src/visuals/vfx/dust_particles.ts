import * as THREE from "three";

interface DustSlot {
  active: boolean;
  age: number;
  lifetime: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  max_scale: number;
}

const POOL_SIZE = 36;

/**
 * Pool de partículas leves de poeira nos passos usando InstancedMesh (1 draw call).
 */
export class DustParticles {
  private readonly mesh: THREE.InstancedMesh;
  private readonly slots: DustSlot[] = [];
  private readonly dummy = new THREE.Object3D();
  private next_index = 0;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.DodecahedronGeometry(0.16, 0);
    const material = new THREE.MeshStandardMaterial({
      color: 0xf2e6cc,
      roughness: 0.95,
      metalness: 0,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, POOL_SIZE);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;

    for (let i = 0; i < POOL_SIZE; i += 1) {
      this.slots.push({
        active: false,
        age: 0,
        lifetime: 0.45,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        max_scale: 1,
      });
      this.dummy.position.set(0, -10, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    scene.add(this.mesh);
  }

  spawn(x: number, z: number, sprint: boolean): void {
    const slot = this.slots[this.next_index];
    this.next_index = (this.next_index + 1) % POOL_SIZE;
    if (!slot) {
      return;
    }

    const jitter_x = (Math.random() - 0.5) * 0.28;
    const jitter_z = (Math.random() - 0.5) * 0.28;
    slot.active = true;
    slot.age = 0;
    slot.lifetime = sprint ? 0.48 : 0.36;
    slot.x = x + jitter_x;
    slot.y = 0.22;
    slot.z = z + jitter_z;
    slot.vx = jitter_x * 1.4;
    slot.vy = sprint ? 1.1 : 0.75;
    slot.vz = jitter_z * 1.4;
    slot.max_scale = sprint ? 1.2 : 0.85;
  }

  update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < POOL_SIZE; i += 1) {
      const slot = this.slots[i];
      if (!slot || !slot.active) {
        continue;
      }
      dirty = true;
      slot.age += dt;
      if (slot.age >= slot.lifetime) {
        slot.active = false;
        this.dummy.position.set(0, -10, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      const t = slot.age / slot.lifetime;
      slot.x += slot.vx * dt;
      slot.y += slot.vy * (1 - t * 0.7) * dt;
      slot.z += slot.vz * dt;

      // Curva pop-in rápido + fade-out suave.
      const scale =
        t < 0.2
          ? (t / 0.2) * slot.max_scale
          : (1 - (t - 0.2) / 0.8) * slot.max_scale;

      this.dummy.position.set(slot.x, slot.y, slot.z);
      this.dummy.rotation.set(t * 2.1, t * 1.4, 0);
      this.dummy.scale.setScalar(Math.max(0.001, scale));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }

    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
