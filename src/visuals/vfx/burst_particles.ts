import * as THREE from "three";

interface BurstSlot {
  active: boolean;
  age: number;
  lifetime: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
}

const POOL_SIZE = 96;

/**
 * Pool único (InstancedMesh) de partículas coloridas para limpeza de terreno e desbloqueio de lotes.
 */
export class BurstParticles {
  private readonly mesh: THREE.InstancedMesh;
  private readonly slots: BurstSlot[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly temp_color = new THREE.Color();
  private next_index = 0;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.DodecahedronGeometry(0.12, 0);
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.05,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, POOL_SIZE);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;

    for (let i = 0; i < POOL_SIZE; i += 1) {
      this.slots.push({
        active: false,
        age: 0,
        lifetime: 0.5,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 1,
      });
      this.dummy.position.set(0, -20, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.temp_color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
    scene.add(this.mesh);
  }

  burst(
    x: number,
    y: number,
    z: number,
    color_hex: number,
    count = 10,
    spread = 2.6
  ): void {
    this.temp_color.setHex(color_hex);
    for (let n = 0; n < count; n += 1) {
      const idx = this.next_index;
      this.next_index = (this.next_index + 1) % POOL_SIZE;
      const slot = this.slots[idx];
      if (!slot) continue;

      const angle = Math.random() * Math.PI * 2;
      const speed = (0.4 + Math.random() * 0.8) * spread;
      slot.active = true;
      slot.age = 0;
      slot.lifetime = 0.42 + Math.random() * 0.25;
      slot.x = x + (Math.random() - 0.5) * 0.35;
      slot.y = y + Math.random() * 0.25;
      slot.z = z + (Math.random() - 0.5) * 0.35;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = 2.4 + Math.random() * 2.2;
      slot.vz = Math.sin(angle) * speed;
      slot.scale = 0.7 + Math.random() * 0.75;
      this.mesh.setColorAt(idx, this.temp_color);
    }
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < POOL_SIZE; i += 1) {
      const slot = this.slots[i];
      if (!slot || !slot.active) continue;
      dirty = true;
      slot.age += dt;
      if (slot.age >= slot.lifetime) {
        slot.active = false;
        this.dummy.position.set(0, -20, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      const t = slot.age / slot.lifetime;
      slot.vy -= 9.5 * dt;
      slot.x += slot.vx * dt;
      slot.y = Math.max(0.12, slot.y + slot.vy * dt);
      slot.z += slot.vz * dt;

      const s = slot.scale * (1 - t * t);
      this.dummy.position.set(slot.x, slot.y, slot.z);
      this.dummy.rotation.set(slot.age * 5, slot.age * 3.5, 0);
      this.dummy.scale.setScalar(Math.max(0.001, s));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
