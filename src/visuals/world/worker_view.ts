import * as THREE from "three";
import {
  WORKER_ROLE_CATALOG,
  type WorkerRoleId,
} from "../../data/workers/worker_catalog";
import {
  create_player_tools,
  type PlayerToolMeshes,
  type ToolSwingKind,
} from "../../features/player/player_tools";
import type {
  WorkerSnapshot,
  WorkerSystem,
} from "../../features/workers/worker_system";
import type { StoredFarmItemId } from "../../features/world/world_grid";
import { create_stylized_material } from "../materials/stylized_pbr";

const CARRY_ITEM_COLORS: Readonly<Record<StoredFarmItemId, number>> = {
  lettuce: 0x62c44d,
  corn: 0xf5cc2f,
  wheat: 0xe3b136,
  soy: 0xc9b465,
};

interface WorkerVisualRig {
  readonly root: THREE.Group;
  readonly rig: THREE.Group;
  readonly left_leg: THREE.Group;
  readonly right_leg: THREE.Group;
  readonly left_arm: THREE.Group;
  readonly right_arm: THREE.Group;
  readonly tools: PlayerToolMeshes;
  readonly crate_group: THREE.Group;
  readonly crate_fill_mat: THREE.MeshStandardMaterial;
  stride_phase: number;
  last_swing_seq: number;
  swing_timer: number;
}

function build_worker_rig(role: WorkerRoleId): WorkerVisualRig {
  const def = WORKER_ROLE_CATALOG[role];
  const root = new THREE.Group();
  const rig = new THREE.Group();
  const left_leg = new THREE.Group();
  const right_leg = new THREE.Group();
  const left_arm = new THREE.Group();
  const right_arm = new THREE.Group();

  const skin = create_stylized_material({
    color: 0xf2c29b,
    roughness: 0.72,
    rim_color: 0xfff3dc,
    rim_strength: 0.3,
  });
  const shirt = create_stylized_material({
    color: def.shirt_color,
    roughness: 0.78,
    rim_color: 0xffffff,
    rim_strength: 0.25,
  });
  const overalls = create_stylized_material({
    color: def.overalls_color,
    roughness: 0.8,
    rim_color: 0xfff3dc,
    rim_strength: 0.28,
  });
  const boots = create_stylized_material({ color: 0x54351e, roughness: 0.86 });
  const straw = create_stylized_material({
    color: 0xe6c166,
    roughness: 0.82,
    rim_color: 0xfff6cf,
    rim_strength: 0.36,
  });
  const ribbon = create_stylized_material({
    color: def.hat_ribbon_color,
    roughness: 0.65,
  });
  const eye_mat = create_stylized_material({ color: 0x2a1f1a, roughness: 0.3 });
  const crate_wood = create_stylized_material({ color: 0x9c6738, roughness: 0.86 });
  const crate_fill_mat = create_stylized_material({
    color: 0x62c44d,
    roughness: 0.62,
  });

  const shadow_blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 14),
    new THREE.MeshBasicMaterial({
      color: 0x203314,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  shadow_blob.rotation.x = -Math.PI / 2;
  shadow_blob.position.y = 0.03;
  root.add(shadow_blob);

  const leg_geo = new THREE.CapsuleGeometry(0.105, 0.25, 4, 8);
  const boot_geo = new THREE.BoxGeometry(0.21, 0.15, 0.28);
  for (const [group, x] of [
    [left_leg, -0.14],
    [right_leg, 0.14],
  ] as const) {
    group.position.set(x, 0.46, 0);
    const leg = new THREE.Mesh(leg_geo, overalls);
    leg.position.y = -0.18;
    group.add(leg);
    const boot = new THREE.Mesh(boot_geo, boots);
    boot.position.set(0, -0.37, 0.04);
    group.add(boot);
    rig.add(group);
  }

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.3, 0.6, 10),
    overalls
  );
  torso.position.y = 0.8;
  rig.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.23, 0.35), shirt);
  chest.position.y = 1.0;
  rig.add(chest);

  const arm_geo = new THREE.CapsuleGeometry(0.085, 0.31, 4, 8);
  for (const [group, x] of [
    [left_arm, -0.33],
    [right_arm, 0.33],
  ] as const) {
    group.position.set(x, 1.02, 0);
    const sleeve = new THREE.Mesh(arm_geo, shirt);
    sleeve.position.y = -0.16;
    group.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), skin);
    hand.position.y = -0.36;
    group.add(hand);
    rig.add(group);
  }

  const tools = create_player_tools();
  right_arm.add(tools.hoe, tools.fertilizer_bag, tools.sickle);

  // Caixote frontal exibido quando o NPC está transportando carga (safra/ovos/milho).
  const crate_group = new THREE.Group();
  crate_group.position.set(0, 0.84, 0.42);
  const crate_box = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.28, 0.34),
    crate_wood
  );
  crate_group.add(crate_box);
  const crate_fill = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.16, 0.26),
    crate_fill_mat
  );
  crate_fill.position.y = 0.14;
  crate_group.add(crate_fill);
  crate_group.visible = false;
  rig.add(crate_group);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), skin);
  head.position.y = 1.38;
  rig.add(head);

  for (const ex of [-0.095, 0.095]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 6), eye_mat);
    eye.position.set(ex, 1.4, 0.24);
    rig.add(eye);
  }

  const hat = new THREE.Group();
  hat.position.set(0, 1.62, -0.02);
  const brim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.54, 0.06, 12),
    straw
  );
  hat.add(brim);
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.31, 0.24, 10),
    straw
  );
  crown.position.y = 0.12;
  hat.add(crown);
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.305, 0.315, 0.07, 10),
    ribbon
  );
  band.position.y = 0.05;
  hat.add(band);
  rig.add(hat);

  rig.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  root.scale.setScalar(0.75);
  root.add(rig);

  return {
    root,
    rig,
    left_leg,
    right_leg,
    left_arm,
    right_arm,
    tools,
    crate_group,
    crate_fill_mat,
    stride_phase: Math.random() * Math.PI * 2,
    last_swing_seq: 0,
    swing_timer: 0,
  };
}

function set_visible_tool(tools: PlayerToolMeshes, tool: ToolSwingKind | null): void {
  tools.hoe.visible = tool === "hoe";
  tools.fertilizer_bag.visible = tool === "fertilizer_bag";
  tools.sickle.visible = tool === "sickle";
}

/**
 * Gerencia as malhas 3D animadas de todos os NPCs contratados na fazenda.
 */
export class WorkerView {
  readonly root = new THREE.Group();
  private readonly visuals = new Map<string, WorkerVisualRig>();

  constructor(private readonly worker_system: WorkerSystem) {}

  update(dt: number, elapsed_seconds: number): void {
    const workers = this.worker_system.get_workers();
    const active_ids = new Set<string>();

    for (const w of workers) {
      active_ids.add(w.id);
      let vis = this.visuals.get(w.id);
      if (!vis) {
        vis = build_worker_rig(w.role);
        vis.last_swing_seq = w.swing_seq;
        this.visuals.set(w.id, vis);
        this.root.add(vis.root);
      }
      this.animate_worker(vis, w, dt, elapsed_seconds);
    }

    for (const [id, vis] of Array.from(this.visuals.entries())) {
      if (!active_ids.has(id)) {
        this.root.remove(vis.root);
        this.visuals.delete(id);
      }
    }
  }

  private animate_worker(
    vis: WorkerVisualRig,
    w: WorkerSnapshot,
    dt: number,
    elapsed_seconds: number
  ): void {
    // Oculta o NPC a pé enquanto está dentro da cabine de um veículo.
    vis.root.visible = w.driving_vehicle_id === null;
    if (!vis.root.visible) return;

    vis.root.position.set(w.x, 0, w.z);
    vis.rig.rotation.y = w.facing_angle;

    const carrying = w.carry_amount > 0 && w.carry_item !== null;
    vis.crate_group.visible = carrying;
    if (carrying && w.carry_item) {
      vis.crate_fill_mat.color.setHex(CARRY_ITEM_COLORS[w.carry_item]);
    }
    set_visible_tool(vis.tools, carrying ? null : w.active_tool);

    if (w.swing_seq !== vis.last_swing_seq) {
      vis.last_swing_seq = w.swing_seq;
      vis.swing_timer = 0.28;
    }

    if (w.is_moving) {
      vis.stride_phase += dt * 10.5;
      const swing = Math.sin(vis.stride_phase) * 0.65;
      vis.left_leg.rotation.x = swing;
      vis.right_leg.rotation.x = -swing;
      vis.rig.position.y = Math.abs(Math.sin(vis.stride_phase)) * 0.09;
      if (carrying) {
        vis.left_arm.rotation.x = -0.78;
        vis.right_arm.rotation.x = -0.78;
      } else {
        vis.left_arm.rotation.x = -swing * 0.7;
        vis.right_arm.rotation.x = swing * 0.7;
      }
    } else {
      const decay = 1 - Math.exp(-12 * dt);
      vis.left_leg.rotation.x *= 1 - decay;
      vis.right_leg.rotation.x *= 1 - decay;
      vis.rig.position.y *= 1 - decay;
      if (carrying) {
        vis.left_arm.rotation.x = -0.78;
        vis.right_arm.rotation.x = -0.78;
      } else {
        vis.left_arm.rotation.x *= 1 - decay;
        vis.right_arm.rotation.x *= 1 - decay;
      }
      const breath = Math.sin(elapsed_seconds * 2.6 + vis.stride_phase) * 0.02;
      vis.rig.scale.set(1 - breath * 0.4, 1 + breath, 1 - breath * 0.4);
    }

    if (vis.swing_timer > 0) {
      vis.swing_timer = Math.max(0, vis.swing_timer - dt);
      const p = 1 - vis.swing_timer / 0.28;
      vis.right_arm.rotation.x = -1.35 + Math.sin(p * Math.PI) * 1.4;
    }
  }
}
