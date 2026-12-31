import * as THREE from "three";
import {
  DEFAULT_PLAYER_JUICE,
  type PlayerJuiceConfig,
} from "../../data/juice/camera_and_player_juice";
import { create_stylized_material } from "../../visuals/materials/stylized_pbr";
import type { PlayerKinematicsState } from "./player_kinematics";
import {
  create_player_tools,
  type PlayerToolMeshes,
  type ToolSwingKind,
} from "./player_tools";

/**
 * Representação visual 3D do fazendeiro com Rim Light, chapéu de palha legível
 * de cima e animações procedurais de passo, ferramentas (machado/regador/foice) e squash & stretch.
 */
export class PlayerMesh {
  readonly root = new THREE.Group();
  private readonly rig = new THREE.Group();
  private readonly left_leg = new THREE.Group();
  private readonly right_leg = new THREE.Group();
  private readonly left_arm = new THREE.Group();
  private readonly right_arm = new THREE.Group();
  private readonly tools: PlayerToolMeshes;
  private stride_phase = 0;
  private equipped_tool: ToolSwingKind | null = null;
  private active_tool: ToolSwingKind | null = null;
  private swing_timer = 0;
  private swing_duration = 0.28;

  constructor(private readonly juice: PlayerJuiceConfig = DEFAULT_PLAYER_JUICE) {
    this.tools = create_player_tools();
    this.build_character();
    this.right_arm.add(
      this.tools.axe,
      this.tools.hoe,
      this.tools.fertilizer_bag,
      this.tools.sickle
    );
    // Escala proporcional ao grid 1m (pensada para estradas de 2m, NPCs e máquinas).
    this.root.scale.setScalar(0.78);
    this.root.add(this.rig);
  }

  private apply_visible_tool(tool: ToolSwingKind | null): void {
    this.tools.axe.visible = tool === "axe";
    this.tools.hoe.visible = tool === "hoe";
    this.tools.fertilizer_bag.visible = tool === "fertilizer_bag";
    this.tools.sickle.visible = tool === "sickle";
  }

  set_equipped_tool(tool: ToolSwingKind | null): void {
    this.equipped_tool = tool;
    if (this.swing_timer <= 0) {
      this.apply_visible_tool(tool);
    }
  }

  trigger_tool_swing(tool: ToolSwingKind): void {
    this.active_tool = tool;
    this.swing_duration = tool === "axe" || tool === "hoe" ? 0.26 : 0.22;
    this.swing_timer = this.swing_duration;
    this.apply_visible_tool(tool);
  }

  private build_character(): void {
    const skin = create_stylized_material({
      color: 0xf4c7a1,
      roughness: 0.72,
      rim_color: 0xfff3dc,
      rim_strength: 0.35,
    });
    const shirt = create_stylized_material({
      color: 0xfff3d8,
      roughness: 0.8,
      rim_color: 0xffffff,
      rim_strength: 0.28,
    });
    const overalls = create_stylized_material({
      color: 0x3b6ea5,
      roughness: 0.78,
      rim_color: 0xcbe8ff,
      rim_strength: 0.36,
    });
    const boots = create_stylized_material({ color: 0x5c3a21, roughness: 0.86 });
    const straw = create_stylized_material({
      color: 0xebc568,
      roughness: 0.82,
      rim_color: 0xfff8d1,
      rim_strength: 0.42,
    });
    const ribbon = create_stylized_material({
      color: 0xd6453a,
      roughness: 0.65,
      rim_strength: 0.25,
    });
    const eye_mat = create_stylized_material({ color: 0x2a1f1a, roughness: 0.3 });

    // Sombra de contato suave no chão para firmeza espacial.
    const shadow_blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.44, 16),
      new THREE.MeshBasicMaterial({
        color: 0x203314,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    shadow_blob.rotation.x = -Math.PI / 2;
    shadow_blob.position.y = 0.03;
    this.root.add(shadow_blob);

    // Pernas articuladas.
    const leg_geo = new THREE.CapsuleGeometry(0.11, 0.26, 4, 8);
    const boot_geo = new THREE.BoxGeometry(0.22, 0.16, 0.3);
    for (const [group, x] of [
      [this.left_leg, -0.15],
      [this.right_leg, 0.15],
    ] as const) {
      group.position.set(x, 0.48, 0);
      const leg = new THREE.Mesh(leg_geo, overalls);
      leg.position.y = -0.18;
      group.add(leg);
      const boot = new THREE.Mesh(boot_geo, boots);
      boot.position.set(0, -0.38, 0.04);
      group.add(boot);
      this.rig.add(group);
    }

    // Tronco (camisa + macacão).
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.62, 10), overalls);
    torso.position.y = 0.82;
    this.rig.add(torso);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.36), shirt);
    chest.position.y = 1.02;
    this.rig.add(chest);

    // Braços articulados.
    const arm_geo = new THREE.CapsuleGeometry(0.09, 0.32, 4, 8);
    for (const [group, x] of [
      [this.left_arm, -0.34],
      [this.right_arm, 0.34],
    ] as const) {
      group.position.set(x, 1.04, 0);
      const sleeve = new THREE.Mesh(arm_geo, shirt);
      sleeve.position.y = -0.16;
      group.add(sleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), skin);
      hand.position.y = -0.38;
      group.add(hand);
      this.rig.add(group);
    }

    // Cabeça + olhos voltados para +Z.
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), skin);
    head.position.y = 1.42;
    this.rig.add(head);

    for (const ex of [-0.1, 0.1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eye_mat);
      eye.position.set(ex, 1.44, 0.26);
      this.rig.add(eye);
    }

    // Chapéu de palha com aba larga e fita vermelha (silhueta forte de cima).
    const hat = new THREE.Group();
    hat.position.set(0, 1.66, -0.02);
    hat.rotation.x = -0.08;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.07, 14), straw);
    hat.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.28, 12), straw);
    crown.position.y = 0.14;
    hat.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.335, 0.08, 12), ribbon);
    band.position.y = 0.06;
    hat.add(band);
    this.rig.add(hat);

    this.rig.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  update_from_state(
    state: PlayerKinematicsState,
    dt: number,
    elapsed_seconds: number
  ): void {
    this.root.position.set(state.x, 0, state.z);
    this.rig.rotation.y = state.facing_angle;

    if (state.is_moving) {
      const freq = this.juice.bob_frequency * (state.is_sprinting ? 1.32 : 1.0);
      this.stride_phase += dt * freq;
      const swing = Math.sin(this.stride_phase) * 0.72 * Math.min(state.speed_ratio, 1.25);
      const step_bounce = Math.abs(Math.sin(this.stride_phase));

      this.left_leg.rotation.x = swing;
      this.right_leg.rotation.x = -swing;
      this.left_arm.rotation.x = -swing * 0.8;
      this.right_arm.rotation.x = swing * 0.8;

      this.rig.position.y = step_bounce * this.juice.bob_amplitude;
      this.rig.rotation.x = this.juice.tilt_amount * Math.min(state.speed_ratio, 1.3);

      // Squash & stretch procedural na batida do passo.
      const squash = Math.cos(this.stride_phase * 2) * this.juice.squash_on_step;
      this.rig.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5);
    } else {
      const decay = 1 - Math.exp(-14 * dt);
      this.left_leg.rotation.x *= 1 - decay;
      this.right_leg.rotation.x *= 1 - decay;
      this.left_arm.rotation.x *= 1 - decay;
      this.right_arm.rotation.x *= 1 - decay;
      this.rig.position.y *= 1 - decay;
      this.rig.rotation.x *= 1 - decay;

      const breath =
        Math.sin(elapsed_seconds * this.juice.idle_breath_speed) *
        this.juice.idle_breath_scale;
      this.rig.scale.set(1 - breath * 0.4, 1 + breath, 1 - breath * 0.4);
    }

    // Sobrepõe animação de braço direito durante golpe de machado, rega, colheita ou plantio.
    if (this.swing_timer > 0 && this.active_tool) {
      this.swing_timer = Math.max(0, this.swing_timer - dt);
      const p = 1 - this.swing_timer / this.swing_duration;
      if (this.active_tool === "axe" || this.active_tool === "hoe") {
        // Antecipação para cima (0..0.35) -> golpe rápido para baixo (0.35..0.72) -> retorno
        const angle =
          p < 0.35
            ? -2.05 * (p / 0.35)
            : p < 0.72
              ? -2.05 + 2.95 * ((p - 0.35) / 0.37)
              : 0.9 * (1 - (p - 0.72) / 0.28);
        this.right_arm.rotation.x = angle;
        this.right_arm.rotation.z =
          this.active_tool === "axe" ? -0.18 * Math.sin(p * Math.PI) : 0;
      } else if (this.active_tool === "fertilizer_bag") {
        this.right_arm.rotation.x = -0.95 - Math.sin(p * Math.PI) * 0.35;
        this.right_arm.rotation.z = 0;
      } else if (this.active_tool === "sickle") {
        this.right_arm.rotation.x = -0.85;
        this.right_arm.rotation.z = Math.cos(p * Math.PI) * 0.9;
      } else {
        this.right_arm.rotation.x = -0.6 - Math.sin(p * Math.PI) * 0.7;
        this.right_arm.rotation.z = 0;
      }

      if (this.swing_timer === 0) {
        this.active_tool = null;
        this.apply_visible_tool(this.equipped_tool);
        this.right_arm.rotation.z = 0;
      }
    }
  }
}
