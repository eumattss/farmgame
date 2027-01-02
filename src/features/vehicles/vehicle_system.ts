import type { EventBus } from "../../core/event_bus";
import type { GameState } from "../../core/game_state";
import type { CropId } from "../../data/crops/crop_catalog";
import { get_unlock_requirement_label } from "../../data/progression/unlock_stages";
import {
  IMPLEMENT_CATALOG,
  IMPLEMENT_KIND_IDS,
  VEHICLE_CATALOG,
  type ImplementKindId,
  type VehicleKindId,
} from "../../data/vehicles/vehicle_catalog";
import { WORLD_GRID_CONSTANTS } from "../../data/world_grid_config";
import type { FarmingSystem } from "../farming/farming_system";
import type { MoveInput } from "../player/player_kinematics";
import {
  world_to_grid,
  type GarageParkingSlot,
  type WorldGrid,
} from "../world/world_grid";
import { clamp_num, resolve_vehicle_motion } from "./vehicle_kinematics";

export type VehicleDriver = "none" | "player";

export interface VehicleSnapshot {
  readonly id: string;
  readonly kind: VehicleKindId;
  readonly level: 1 | 2;
  readonly work_width: number;
  readonly x: number;
  readonly z: number;
  readonly prev_x: number;
  readonly prev_z: number;
  readonly facing_angle: number;
  readonly prev_facing_angle: number;
  readonly speed: number;
  readonly steer_angle: number;
  readonly prev_steer_angle: number;
  readonly wheel_spin: number;
  readonly prev_wheel_spin: number;
  readonly driver: VehicleDriver;
  readonly attached_implement: ImplementKindId | null;
  readonly work_engaged: boolean;
  readonly tank_item: CropId | null;
  readonly tank_amount: number;
  readonly tank_capacity: number;
}

interface InternalVehicle {
  readonly id: string;
  readonly kind: VehicleKindId;
  level: 1 | 2;
  work_width: number;
  x: number;
  z: number;
  prev_x: number;
  prev_z: number;
  facing_angle: number;
  prev_facing_angle: number;
  speed: number;
  steer_angle: number;
  prev_steer_angle: number;
  wheel_spin: number;
  prev_wheel_spin: number;
  driver: VehicleDriver;
  attached_implement: ImplementKindId | null;
  work_engaged: boolean;
  tank_item: CropId | null;
  tank_amount: number;
  readonly tank_capacity: number;
}

export interface VehicleFeedbackEvent {
  readonly message: string;
  readonly is_error?: boolean;
}

const VEHICLE_WHEEL_RADIUS: Readonly<Record<VehicleKindId, number>> = {
  golf_cart: 0.24,
  tractor: 0.45,
  harvester: 0.48,
};

/**
 * Simulação pura de Veículos Dirigíveis exclusivos do jogador:
 * - Limite de 1 veículo de cada tipo (Carrinho de Golfe, Trator, Colheitadeira).
 * - Upgrades Nv. 1 -> Nv. 2 na Colheitadeira (3 -> 4 linhas) e em todos os implementos.
 * - Redução de velocidade quando o implemento/corte está ligado.
 * - Armazenamento global automático na colheita.
 */
export class VehicleSystem {
  private readonly vehicles: InternalVehicle[] = [];
  private readonly implement_levels = new Map<ImplementKindId, 1 | 2>();
  private next_seq = 1;
  private full_storage_cooldown = 0;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly event_bus: EventBus,
    private readonly game_state: GameState,
    private readonly world_grid: WorldGrid,
    private readonly farming: FarmingSystem
  ) {}

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get_vehicles(): readonly VehicleSnapshot[] {
    return this.vehicles;
  }

  get_vehicle(vehicle_id: string): VehicleSnapshot | undefined {
    return this.vehicles.find((v) => v.id === vehicle_id);
  }

  get_vehicle_by_kind(kind: VehicleKindId): VehicleSnapshot | undefined {
    return this.vehicles.find((v) => v.kind === kind);
  }

  get_vehicle_level(kind: VehicleKindId): 0 | 1 | 2 {
    return this.vehicles.find((v) => v.kind === kind)?.level ?? 0;
  }

  get_player_vehicle(): VehicleSnapshot | null {
    return this.vehicles.find((v) => v.driver === "player") ?? null;
  }

  has_implement(id: ImplementKindId): boolean {
    return this.implement_levels.has(id);
  }

  get_implement_level(id: ImplementKindId): 0 | 1 | 2 {
    return this.implement_levels.get(id) ?? 0;
  }

  get_implement_levels(): Readonly<Record<ImplementKindId, 0 | 1 | 2>> {
    return {
      plow_impl: this.get_implement_level("plow_impl"),
      seeder_impl: this.get_implement_level("seeder_impl"),
      sprayer_impl: this.get_implement_level("sprayer_impl"),
    };
  }

  get_implement_work_width(id: ImplementKindId): number {
    const def = IMPLEMENT_CATALOG[id];
    return this.get_implement_level(id) >= 2
      ? def.work_width_lv2
      : def.work_width;
  }

  get_owned_implements(): readonly ImplementKindId[] {
    return IMPLEMENT_KIND_IDS.filter((id) => this.implement_levels.has(id));
  }

  get_used_garage_slots(): number {
    let used = 0;
    for (const v of this.vehicles) {
      if (VEHICLE_CATALOG[v.kind].requires_garage_slot) used += 1;
    }
    return used;
  }

  get_fleet_total_value(): number {
    let total = 0;
    for (const v of this.vehicles) {
      const def = VEHICLE_CATALOG[v.kind];
      total += def.cost;
      if (v.level >= 2 && def.upgrade_cost) {
        total += def.upgrade_cost;
      }
    }
    for (const [impl, lvl] of this.implement_levels.entries()) {
      const def = IMPLEMENT_CATALOG[impl];
      total += def.cost;
      if (lvl >= 2) total += def.upgrade_cost;
    }
    return total;
  }

  find_free_garage_slot(
    exclude_vehicle_id?: string,
    from_x = 0,
    from_z = 0
  ): GarageParkingSlot | null {
    const slots = this.world_grid.get_garage_parking_slots();
    let best: GarageParkingSlot | null = null;
    let best_d = Infinity;

    for (const slot of slots) {
      const occupied = this.vehicles.some(
        (v) =>
          v.id !== exclude_vehicle_id &&
          Math.hypot(v.x - slot.x, v.z - slot.z) < 2.0
      );
      if (occupied) continue;
      const d = Math.hypot(slot.x - from_x, slot.z - from_z);
      if (d < best_d) {
        best_d = d;
        best = slot;
      }
    }
    return best;
  }

  is_vehicle_parked_in_garage(vehicle_id: string): boolean {
    return this.get_vehicle_garage_slot(vehicle_id) !== null;
  }

  get_vehicle_garage_slot(vehicle_id: string): GarageParkingSlot | null {
    const v = this.vehicles.find((item) => item.id === vehicle_id);
    if (!v) return null;
    for (const slot of this.world_grid.get_garage_parking_slots()) {
      if (Math.hypot(v.x - slot.x, v.z - slot.z) <= 1.65) return slot;
    }
    return null;
  }

  /**
   * Compra o veículo único do tipo (Nv. 1) ou faz upgrade para Nv. 2 quando disponível (Colheitadeira).
   */
  purchase_vehicle(
    kind: VehicleKindId
  ): { ok: boolean; vehicle_id?: string; upgraded?: boolean; reason?: string } {
    const def = VEHICLE_CATALOG[kind];
    const existing = this.vehicles.find((v) => v.kind === kind);

    if (existing) {
      if (
        existing.level < def.max_level &&
        def.upgrade_cost !== undefined &&
        def.upgrade_unlock_stage !== undefined
      ) {
        if (this.game_state.get_unlock_stage() < def.upgrade_unlock_stage) {
          return {
            ok: false,
            reason: get_unlock_requirement_label(def.upgrade_unlock_stage),
          };
        }
        if (this.game_state.get_money() < def.upgrade_cost) {
          return {
            ok: false,
            reason: `Saldo insuficiente ($ ${def.upgrade_cost.toLocaleString("pt-BR")})`,
          };
        }
        this.game_state.spend_money(def.upgrade_cost, `upgrade_${kind}_lv2`);
        existing.level = 2;
        existing.work_width = def.work_width_lv2 ?? def.work_width;
        this.notify();
        return { ok: true, vehicle_id: existing.id, upgraded: true };
      }
      return { ok: false, reason: `Você já possui ${def.name}` };
    }

    if (this.game_state.get_unlock_stage() < def.unlock_stage) {
      return {
        ok: false,
        reason: get_unlock_requirement_label(def.unlock_stage),
      };
    }
    if (def.requires_garage_slot) {
      const slots = this.world_grid.get_total_vehicle_slots();
      if (slots <= 0) {
        return {
          ok: false,
          reason: "Construa uma Garagem na Loja → Construções (+2 vagas)",
        };
      }
      if (this.get_used_garage_slots() >= slots) {
        return { ok: false, reason: "Todas as vagas da Garagem estão ocupadas" };
      }
    }
    if (this.game_state.get_money() < def.cost) {
      return {
        ok: false,
        reason: `Saldo insuficiente ($ ${def.cost.toLocaleString("pt-BR")})`,
      };
    }

    this.game_state.spend_money(def.cost, `buy_${kind}`);
    const spawn = this.compute_spawn_position(kind);
    const id = `${kind}_${this.next_seq++}`;

    let initial_impl: ImplementKindId | null = null;
    if (kind === "tractor") {
      initial_impl = this.get_owned_implements()[0] ?? null;
    }

    this.vehicles.push({
      id,
      kind,
      level: 1,
      work_width: def.work_width,
      x: spawn.x,
      z: spawn.z,
      prev_x: spawn.x,
      prev_z: spawn.z,
      facing_angle: spawn.facing_angle,
      prev_facing_angle: spawn.facing_angle,
      speed: 0,
      steer_angle: 0,
      prev_steer_angle: 0,
      wheel_spin: 0,
      prev_wheel_spin: 0,
      driver: "none",
      attached_implement: initial_impl,
      work_engaged: false,
      tank_item: null,
      tank_amount: 0,
      tank_capacity: def.tank_capacity,
    });

    this.event_bus.emit("vehicle_purchased", { vehicle_id: id, kind });
    this.notify();
    return { ok: true, vehicle_id: id };
  }

  /**
   * Compra o implemento (Nv. 1) ou realiza upgrade para Nv. 2 (+1 linha de largura).
   */
  purchase_implement(
    implement_id: ImplementKindId
  ): { ok: boolean; upgraded?: boolean; level?: 1 | 2; reason?: string } {
    const def = IMPLEMENT_CATALOG[implement_id];
    const current_level = this.get_implement_level(implement_id);

    if (current_level >= 2) {
      return { ok: false, reason: `${def.name} já está no nível máximo` };
    }

    if (current_level === 1) {
      if (this.game_state.get_unlock_stage() < def.upgrade_unlock_stage) {
        return {
          ok: false,
          reason: get_unlock_requirement_label(def.upgrade_unlock_stage),
        };
      }
      if (this.game_state.get_money() < def.upgrade_cost) {
        return {
          ok: false,
          reason: `Saldo insuficiente ($ ${def.upgrade_cost.toLocaleString("pt-BR")})`,
        };
      }
      this.game_state.spend_money(
        def.upgrade_cost,
        `upgrade_${implement_id}_lv2`
      );
      this.implement_levels.set(implement_id, 2);
      this.notify();
      return { ok: true, upgraded: true, level: 2 };
    }

    if (this.game_state.get_unlock_stage() < def.unlock_stage) {
      return {
        ok: false,
        reason: get_unlock_requirement_label(def.unlock_stage),
      };
    }
    if (this.game_state.get_money() < def.cost) {
      return {
        ok: false,
        reason: `Saldo insuficiente ($ ${def.cost.toLocaleString("pt-BR")})`,
      };
    }

    this.game_state.spend_money(def.cost, `buy_${implement_id}`);
    this.implement_levels.set(implement_id, 1);

    const free_tractor = this.vehicles.find(
      (v) => v.kind === "tractor" && v.attached_implement === null
    );
    if (free_tractor) {
      free_tractor.attached_implement = implement_id;
    }

    this.event_bus.emit("implement_purchased", { implement_id });
    this.notify();
    return { ok: true, upgraded: false, level: 1 };
  }

  private compute_spawn_position(
    kind: VehicleKindId
  ): { x: number; z: number; facing_angle: number } {
    if (kind !== "golf_cart") {
      const free_slot = this.find_free_garage_slot();
      if (free_slot) {
        return {
          x: free_slot.x,
          z: free_slot.z,
          facing_angle: free_slot.facing_angle,
        };
      }
    }
    const idx = this.vehicles.length;
    const offset = ((idx % 3) - 1) * 2.2;
    return { x: offset, z: 5.5, facing_angle: 0 };
  }

  find_nearest_vehicle(
    wx: number,
    wz: number,
    max_dist = 3.2
  ): VehicleSnapshot | null {
    let best: InternalVehicle | null = null;
    let best_d = max_dist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - wx, v.z - wz);
      if (d <= best_d) {
        best_d = d;
        best = v;
      }
    }
    return best;
  }

  enter_vehicle_as_player(vehicle_id: string): boolean {
    const target = this.vehicles.find((v) => v.id === vehicle_id);
    if (!target) return false;
    for (const v of this.vehicles) {
      if (v.driver === "player") {
        v.driver = "none";
        v.work_engaged = false;
      }
    }
    target.driver = "player";
    target.work_engaged = false;
    this.notify();
    return true;
  }

  exit_vehicle_as_player(): { x: number; z: number } | null {
    const active = this.vehicles.find((v) => v.driver === "player");
    if (!active) return null;
    active.driver = "none";
    active.speed = 0;
    active.steer_angle = 0;
    active.work_engaged = false;

    const r = VEHICLE_CATALOG[active.kind].radius + 0.72;
    const sin_a = Math.sin(active.facing_angle);
    const cos_a = Math.cos(active.facing_angle);
    const candidates: readonly [number, number][] = [
      [active.x + cos_a * r, active.z - sin_a * r],
      [active.x - cos_a * r, active.z + sin_a * r],
      [active.x + sin_a * r, active.z + cos_a * r],
      [active.x - sin_a * r, active.z - cos_a * r],
    ];
    let chosen = candidates[0]!;
    for (const [cx, cz] of candidates) {
      if (this.is_exit_spot_clear(cx, cz)) {
        chosen = [cx, cz];
        break;
      }
    }

    this.notify();
    return {
      x: clamp_num(
        chosen[0],
        WORLD_GRID_CONSTANTS.bounds_min_x + 1,
        WORLD_GRID_CONSTANTS.bounds_max_x - 1
      ),
      z: clamp_num(
        chosen[1],
        WORLD_GRID_CONSTANTS.bounds_min_z + 1,
        WORLD_GRID_CONSTANTS.bounds_max_z - 1
      ),
    };
  }

  private is_exit_spot_clear(x: number, z: number): boolean {
    if (
      x < WORLD_GRID_CONSTANTS.bounds_min_x + 0.8 ||
      x > WORLD_GRID_CONSTANTS.bounds_max_x - 0.8 ||
      z < WORLD_GRID_CONSTANTS.bounds_min_z + 0.8 ||
      z > WORLD_GRID_CONSTANTS.bounds_max_z - 0.8
    ) {
      return false;
    }
    for (const obs of this.world_grid.get_colliders_near(x, z, 2)) {
      if (Math.hypot(x - obs.x, z - obs.z) < obs.radius + 0.42) {
        return false;
      }
    }
    return true;
  }

  set_tractor_implement(
    vehicle_id: string,
    implement_id: ImplementKindId | null
  ): boolean {
    const v = this.vehicles.find((item) => item.id === vehicle_id);
    if (!v || v.kind !== "tractor") return false;
    if (implement_id !== null && !this.implement_levels.has(implement_id)) {
      return false;
    }
    v.attached_implement = implement_id;
    this.notify();
    return true;
  }

  toggle_player_tractor_implement(implement_id: ImplementKindId): {
    engaged: boolean;
    implement_id: ImplementKindId | null;
    missing?: boolean;
  } {
    const v = this.vehicles.find((item) => item.driver === "player");
    if (!v || v.kind !== "tractor") {
      return { engaged: false, implement_id: null };
    }
    if (!this.implement_levels.has(implement_id)) {
      return {
        engaged: v.work_engaged,
        implement_id: v.attached_implement,
        missing: true,
      };
    }
    if (v.attached_implement === implement_id && v.work_engaged) {
      v.work_engaged = false;
    } else {
      v.attached_implement = implement_id;
      v.work_engaged = true;
    }
    this.notify();
    return { engaged: v.work_engaged, implement_id: v.attached_implement };
  }

  toggle_player_vehicle_work(): boolean {
    const v = this.vehicles.find((item) => item.driver === "player");
    if (!v) return false;
    if (v.kind === "tractor" && !v.attached_implement) {
      const first = this.get_owned_implements()[0] ?? null;
      if (!first) return false;
      v.attached_implement = first;
    }
    v.work_engaged = !v.work_engaged;
    this.notify();
    return v.work_engaged;
  }

  disengage_player_vehicle_work(): void {
    const v = this.vehicles.find((item) => item.driver === "player");
    if (!v || !v.work_engaged) return;
    v.work_engaged = false;
    this.notify();
  }

  cycle_player_tractor_implement(): ImplementKindId | null {
    const v = this.vehicles.find((item) => item.driver === "player");
    if (!v || v.kind !== "tractor") return null;
    const owned = this.get_owned_implements();
    if (owned.length === 0) return null;
    const cur_idx = v.attached_implement
      ? owned.indexOf(v.attached_implement)
      : -1;
    const next = owned[(cur_idx + 1) % owned.length] ?? null;
    v.attached_implement = next;
    v.work_engaged = next !== null;
    this.notify();
    return next;
  }

  capture_previous_transforms(): void {
    for (const v of this.vehicles) {
      v.prev_x = v.x;
      v.prev_z = v.z;
      v.prev_facing_angle = v.facing_angle;
      v.prev_steer_angle = v.steer_angle;
      v.prev_wheel_spin = v.wheel_spin;
    }
  }

  /**
   * Física Ackermann para direção manual pelo jogador:
   * - Reduz a velocidade quando o implemento do Trator ou corte da Colheitadeira está ligado.
   * - Grãos colhidos vão automaticamente para o armazenamento global (GameState).
   */
  step_player_vehicle(
    move_input: MoveInput,
    dt: number,
    selected_crop: CropId
  ): VehicleFeedbackEvent | null {
    if (this.full_storage_cooldown > 0) {
      this.full_storage_cooldown = Math.max(0, this.full_storage_cooldown - dt);
    }

    const v = this.vehicles.find((item) => item.driver === "player");
    if (!v) return null;

    const def = VEHICLE_CATALOG[v.kind];
    const accel = def.accel_rate;
    const wheel_r = VEHICLE_WHEEL_RADIUS[v.kind];

    // Velocidade reduzida sempre que a máquina está operando (implemento/corte ligado).
    const work_cap = v.work_engaged ? def.work_speed_multiplier : 1.0;
    const max_fwd =
      (v.kind === "golf_cart" && move_input.sprint
        ? def.max_speed * 1.15
        : def.max_speed) * work_cap;
    const max_rev = def.max_speed * 0.52 * work_cap;

    const throttle = -move_input.z;
    if (throttle > 0.05) {
      if (v.speed < -0.05) {
        v.speed = Math.min(0, v.speed + accel * 3.2 * dt);
      } else if (v.speed > max_fwd) {
        // Desaceleração suave ao ligar o implemento em movimento.
        v.speed = Math.max(max_fwd, v.speed - def.drag_rate * 1.5 * dt);
      } else {
        const torque_curve = 0.6 + 0.4 * (1 - Math.min(1, v.speed / max_fwd));
        v.speed = Math.min(max_fwd, v.speed + accel * torque_curve * dt);
      }
    } else if (throttle < -0.05) {
      if (v.speed > 0.05) {
        v.speed = Math.max(0, v.speed - accel * 3.2 * dt);
      } else {
        v.speed = Math.max(-max_rev, v.speed - accel * 0.78 * dt);
      }
    } else {
      const drag = (def.drag_rate + Math.abs(v.speed) * 0.55) * dt;
      if (Math.abs(v.speed) <= drag) v.speed = 0;
      else v.speed -= Math.sign(v.speed) * drag;
    }

    const target_steer = -move_input.x;
    const steer_rate =
      target_steer === 0 ? def.steer_return_rate : def.steer_rate;
    v.steer_angle +=
      (target_steer - v.steer_angle) * (1 - Math.exp(-steer_rate * dt));

    const speed_mag = Math.abs(v.speed);
    if (speed_mag > 0.04 && Math.abs(v.steer_angle) > 0.004) {
      // Ângulo de esterço dependente da velocidade:
      // - Baixa velocidade (manobra): 100% do ângulo máximo -> raio de giro curto e preciso.
      // - Alta velocidade (cruzeiro): reduz progressivamente -> curvas abertas e estáveis.
      const speed_ratio = Math.min(1, speed_mag / Math.max(0.5, def.max_speed));
      const speed_steer_factor =
        1 - (1 - def.high_speed_steer_ratio) * Math.pow(speed_ratio, 1.35);
      const effective_steer_rad =
        v.steer_angle * def.max_steer_rad * speed_steer_factor;
      const maneuver_speed = Math.max(speed_mag, Math.min(1.15, speed_mag * 1.45));
      const signed_turn_speed = Math.sign(v.speed) * maneuver_speed;
      const raw_yaw =
        (signed_turn_speed / def.wheelbase) * Math.tan(effective_steer_rad);
      const angular_vel = clamp_num(raw_yaw, -def.max_yaw_rate, def.max_yaw_rate);
      v.facing_angle += angular_vel * dt;
    }

    if (speed_mag > 0.015) {
      const old_x = v.x;
      const old_z = v.z;
      const mx = Math.sin(v.facing_angle) * v.speed * dt;
      const mz = Math.cos(v.facing_angle) * v.speed * dt;
      const res = resolve_vehicle_motion(
        v,
        mx,
        mz,
        this.world_grid,
        this.vehicles
      );
      v.x = res.x;
      v.z = res.z;

      const moved_dist = Math.hypot(v.x - old_x, v.z - old_z);
      const signed_dist = moved_dist * (v.speed >= 0 ? 1 : -1);
      v.wheel_spin += signed_dist / wheel_r;
      if (res.collided && moved_dist < speed_mag * dt * 0.35) {
        v.speed *= 0.35;
      }
    }

    if (v.work_engaged && speed_mag > 0.18) {
      const storage_full = this.apply_machine_work(v, selected_crop);
      if (storage_full && this.full_storage_cooldown <= 0) {
        this.full_storage_cooldown = 3.0;
        const { used, capacity } = this.world_grid.get_storage_status();
        return {
          message: `Armazenamento cheio (${used}/${capacity}) · Venda na Cooperativa ou construa Silos`,
          is_error: true,
        };
      }
    }

    return null;
  }

  private apply_machine_work(
    v: InternalVehicle,
    selected_crop: CropId
  ): boolean {
    const fwd_x = Math.sin(v.facing_angle);
    const fwd_z = Math.cos(v.facing_angle);
    const perp_x = Math.cos(v.facing_angle);
    const perp_z = -Math.sin(v.facing_angle);

    if (v.kind === "tractor" && v.attached_implement) {
      const impl = IMPLEMENT_CATALOG[v.attached_implement];
      const width = this.get_implement_work_width(v.attached_implement);
      const start = -(width - 1) * 0.5;

      // Posição exata da barra de cada implemento traseiro na malha 3D (nunca sob o chassi do trator).
      const impl_z =
        v.attached_implement === "sprayer_impl"
          ? -1.67
          : v.attached_implement === "seeder_impl"
            ? -1.48
            : -1.54;
      const bar_offsets = [impl_z + 0.13, impl_z - 0.13] as const;

      const visited = new Set<string>();
      for (const z_off of bar_offsets) {
        const cx = v.x + fwd_x * z_off;
        const cz = v.z + fwd_z * z_off;
        for (let i = 0; i < width; i += 1) {
          const off = start + i;
          const { gx, gz } = world_to_grid(
            cx + perp_x * off,
            cz + perp_z * off
          );
          const k = `${gx},${gz}`;
          if (visited.has(k)) continue;
          visited.add(k);

          const res = this.farming.perform_tile_action(
            gx,
            gz,
            impl.action,
            impl.action === "plant" ? selected_crop : undefined
          );
          if (res.action !== "none") {
            this.event_bus.emit("worker_action", {
              worker_id: v.id,
              action: res.action,
              gx,
              gz,
              crop_id: res.crop_id,
            });
          }
        }
      }
      return false;
    }

    if (v.kind === "harvester") {
      const width = v.work_width;
      const start = -(width - 1) * 0.5;

      // Posição exata da plataforma de corte frontal + molinete (z = +1.50..+1.80, nunca sob o corpo).
      const header_offsets = [1.5, 1.8] as const;

      const visited = new Set<string>();
      let hit_full_storage = false;
      for (const z_off of header_offsets) {
        const cx = v.x + fwd_x * z_off;
        const cz = v.z + fwd_z * z_off;
        for (let i = 0; i < width; i += 1) {
          const off = start + i;
          const { gx, gz } = world_to_grid(
            cx + perp_x * off,
            cz + perp_z * off
          );
          const k = `${gx},${gz}`;
          if (visited.has(k)) continue;
          visited.add(k);

          const res = this.farming.perform_tile_action(gx, gz, "harvest");
          if (res.action === "harvest") {
            this.event_bus.emit("worker_action", {
              worker_id: v.id,
              action: "harvest",
              gx,
              gz,
              crop_id: res.crop_id,
            });
          } else if (res.storage_full) {
            hit_full_storage = true;
          }
        }
      }
      return hit_full_storage;
    }

    return false;
  }

  private notify(): void {
    for (const l of this.listeners) l();
  }
}
