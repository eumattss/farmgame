import type { EventBus } from "../../core/event_bus";
import type { GameState } from "../../core/game_state";
import {
  CROP_CATALOG,
  FARMING_CONFIG,
  type CropId,
} from "../../data/crops/crop_catalog";
import {
  FIELD_UPGRADE_CATALOG,
  type FieldUpgradeToolId,
} from "../../data/crops/field_upgrades_catalog";
import { CROP_HARVEST_XP_REWARDS } from "../../data/progression/progression_config";
import { get_unlock_requirement_label } from "../../data/progression/unlock_stages";
import { STARTER_GUARD_CONFIG } from "../../data/world_grid_config";
import { cell_key, type WorldGrid } from "../world/world_grid";

export type CropStage = 0 | 1 | 2 | 3;
export type FarmActionKind = "prepare" | "plant" | "fertilize" | "harvest";
export type FieldPhase = "preparing" | "seeding" | "growing" | "harvesting";

export interface PlantedCrop {
  readonly gx: number;
  readonly gz: number;
  readonly crop_id: CropId;
  growth: number;
  stage: CropStage;
  water: number;
  fertilized: boolean;
  ready: boolean;
}

export interface TileSprinkler {
  readonly gx: number;
  readonly gz: number;
  readonly level: 1;
}

export interface FieldUpgradeRectPreview {
  readonly min_x: number;
  readonly max_x: number;
  readonly min_z: number;
  readonly max_z: number;
  readonly valid_tiles: number;
  readonly total_cost: number;
  readonly ok: boolean;
  readonly reason?: string;
}

export interface FieldZoneSummary {
  readonly id: string;
  readonly label: string;
  readonly total_tiles: number;
  readonly assigned_crop: CropId;
  readonly auto_replant: boolean;
  readonly auto_fertilize: boolean;
  readonly phase: FieldPhase;
  readonly phase_label: string;
  readonly avg_growth_pct: number;
  readonly raw_count: number;
  readonly empty_plowed_count: number;
  readonly planted_count: number;
  readonly watered_count: number;
  readonly ready_count: number;
  readonly sprinkler_count: number;
  readonly fertilized_count: number;
  readonly center_x: number;
  readonly center_z: number;
  readonly tiles: readonly { gx: number; gz: number }[];
}

export interface TileFarmingResult {
  readonly action: "none" | FarmActionKind;
  readonly gx: number;
  readonly gz: number;
  readonly crop_id?: CropId;
  readonly out_of_money?: boolean;
  readonly needs_prepare?: boolean;
  readonly needs_sprinkler?: boolean;
  readonly storage_full?: boolean;
  readonly locked_level?: number;
}

interface InternalZone {
  readonly id: string;
  readonly label: string;
  readonly tiles: readonly { gx: number; gz: number }[];
  readonly center_x: number;
  readonly center_z: number;
  assigned_crop: CropId;
  auto_replant: boolean;
  auto_fertilize: boolean;
}

function is_field_surface(surface: string | undefined): boolean {
  return surface === "farmland" || surface === "farmland_raw";
}

/**
 * Simulação pura bloco por bloco (1x1) pronta para Personagem, NPCs e Máquinas:
 * Terra Não Arada -> Preparar -> Semear -> Regar -> Colher -> Terra Não Arada.
 */
export class FarmingSystem {
  private readonly crops = new Map<string, PlantedCrop>();
  private readonly sprinklers = new Map<string, TileSprinkler>();
  private readonly zones = new Map<string, InternalZone>();
  private readonly tile_to_zone = new Map<string, string>();
  private visual_version = 0;

  constructor(
    private readonly event_bus: EventBus,
    private readonly game_state: GameState,
    private readonly world_grid: WorldGrid
  ) {
    this.rebuild_zones();
  }

  get_visual_version(): number {
    return this.visual_version;
  }

  get_all_crops(): IterableIterator<PlantedCrop> {
    return this.crops.values();
  }

  get_crop_at(gx: number, gz: number): PlantedCrop | undefined {
    return this.crops.get(cell_key(gx, gz));
  }

  get_sprinkler_level(gx: number, gz: number): 0 | 1 {
    return this.sprinklers.get(cell_key(gx, gz))?.level ?? 0;
  }

  get_all_sprinklers(): IterableIterator<TileSprinkler> {
    return this.sprinklers.values();
  }

  rebuild_zones(): void {
    const previous_tile_meta = new Map<
      string,
      { crop: CropId; auto_replant: boolean; auto_fertilize: boolean }
    >();
    for (const [k, zid] of this.tile_to_zone.entries()) {
      const z = this.zones.get(zid);
      if (z) {
        previous_tile_meta.set(k, {
          crop: z.assigned_crop,
          auto_replant: z.auto_replant,
          auto_fertilize: z.auto_fertilize,
        });
      }
    }

    let removed_any = false;
    for (const [k, crop] of Array.from(this.crops.entries())) {
      if (this.world_grid.get_cell(crop.gx, crop.gz)?.surface !== "farmland") {
        this.crops.delete(k);
        removed_any = true;
      }
    }
    for (const [k, sp] of Array.from(this.sprinklers.entries())) {
      if (!is_field_surface(this.world_grid.get_cell(sp.gx, sp.gz)?.surface)) {
        this.sprinklers.delete(k);
        removed_any = true;
      }
    }

    this.zones.clear();
    this.tile_to_zone.clear();

    const field_keys = new Set<string>();
    const coords = new Map<string, { gx: number; gz: number }>();
    for (const cell of this.world_grid.get_all_cells()) {
      if (is_field_surface(cell.surface)) {
        const k = cell_key(cell.gx, cell.gz);
        field_keys.add(k);
        coords.set(k, { gx: cell.gx, gz: cell.gz });
      }
    }

    const visited = new Set<string>();
    const raw_groups: { gx: number; gz: number }[][] = [];
    const dirs: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    for (const start_key of field_keys) {
      if (visited.has(start_key)) continue;
      const queue = [start_key];
      visited.add(start_key);
      const tiles: { gx: number; gz: number }[] = [];

      while (queue.length > 0) {
        const cur = queue.pop();
        if (!cur) break;
        const pos = coords.get(cur);
        if (!pos) continue;
        tiles.push(pos);
        for (const [dx, dz] of dirs) {
          const nk = cell_key(pos.gx + dx, pos.gz + dz);
          if (field_keys.has(nk) && !visited.has(nk)) {
            visited.add(nk);
            queue.push(nk);
          }
        }
      }
      raw_groups.push(tiles);
    }

    raw_groups.sort((a, b) => b.length - a.length);

    raw_groups.forEach((tiles, index) => {
      const id = `zone_${index + 1}`;
      let sx = 0;
      let sz = 0;
      let preserved_crop: CropId | null = null;
      let preserved_auto = true;
      let preserved_fert = false;
      for (const t of tiles) {
        sx += t.gx + 0.5;
        sz += t.gz + 0.5;
        const prev = previous_tile_meta.get(cell_key(t.gx, t.gz));
        if (prev && !preserved_crop) {
          preserved_crop = prev.crop;
          preserved_auto = prev.auto_replant;
          preserved_fert = prev.auto_fertilize;
        }
      }
      const zone: InternalZone = {
        id,
        label: `Campo ${index + 1}`,
        tiles,
        center_x: sx / tiles.length,
        center_z: sz / tiles.length,
        assigned_crop: preserved_crop ?? FARMING_CONFIG.default_crop_id,
        auto_replant: preserved_auto,
        auto_fertilize: preserved_fert,
      };
      this.zones.set(id, zone);
      for (const t of tiles) {
        this.tile_to_zone.set(cell_key(t.gx, t.gz), id);
      }
    });

    if (removed_any) {
      this.visual_version += 1;
    }
  }

  get_all_zone_summaries(): FieldZoneSummary[] {
    const list: FieldZoneSummary[] = [];
    for (const zid of this.zones.keys()) {
      const sum = this.get_zone_summary(zid);
      if (sum) list.push(sum);
    }
    return list;
  }

  get_zone_id_at(gx: number, gz: number): string | null {
    return this.tile_to_zone.get(cell_key(gx, gz)) ?? null;
  }

  get_zone_at(gx: number, gz: number): FieldZoneSummary | null {
    const zid = this.tile_to_zone.get(cell_key(gx, gz));
    if (!zid) return null;
    return this.get_zone_summary(zid);
  }

  get_zone_at_world(wx: number, wz: number): FieldZoneSummary | null {
    return this.get_zone_at(Math.floor(wx), Math.floor(wz));
  }

  get_zone_summary(zone_id: string): FieldZoneSummary | null {
    const zone = this.zones.get(zone_id);
    if (!zone) return null;
    let raw_count = 0;
    let empty_plowed_count = 0;
    let planted_count = 0;
    let watered_count = 0;
    let ready_count = 0;
    let sprinkler_count = 0;
    let fertilized_count = 0;
    let growth_sum = 0;
    for (const t of zone.tiles) {
      const key = cell_key(t.gx, t.gz);
      if (this.sprinklers.has(key)) sprinkler_count += 1;
      const cell = this.world_grid.get_cell(t.gx, t.gz);
      if (cell?.surface === "farmland_raw") {
        raw_count += 1;
        continue;
      }
      const crop = this.crops.get(key);
      if (!crop) {
        empty_plowed_count += 1;
        continue;
      }
      planted_count += 1;
      growth_sum += crop.growth;
      if (crop.water > 0) watered_count += 1;
      if (crop.fertilized) fertilized_count += 1;
      if (crop.ready) ready_count += 1;
    }

    const avg_growth_pct =
      planted_count > 0 ? Math.round((growth_sum / planted_count) * 100) : 0;

    // Fases limpas por Campo:
    // 1. Todas as plantas maduras (100% pronto) -> Colhendo!
    // 2. Existem plantas crescendo (não todas maduras) -> Crescendo (ninguém colhe antes da hora!)
    // 3. Sem plantas vivas e existe solo não arado -> Preparando (ara 100% do campo)
    // 4. 100% arado e vazio -> Semeando
    let phase: FieldPhase;
    let phase_label: string;
    if (planted_count > 0 && ready_count === planted_count) {
      phase = "harvesting";
      phase_label = "Pronto p/ Colher";
    } else if (planted_count > 0) {
      phase = "growing";
      phase_label =
        watered_count === 0
          ? "Sem irrigação"
          : `Crescendo ${avg_growth_pct}%`;
    } else if (raw_count > 0) {
      phase = "preparing";
      phase_label = "Preparando solo";
    } else {
      phase = "seeding";
      phase_label = zone.auto_replant ? "Semeando" : "Aguardando plantio";
    }

    return {
      id: zone.id,
      label: zone.label,
      total_tiles: zone.tiles.length,
      assigned_crop: zone.assigned_crop,
      auto_replant: zone.auto_replant,
      auto_fertilize: zone.auto_fertilize,
      phase,
      phase_label,
      avg_growth_pct,
      raw_count,
      empty_plowed_count,
      planted_count,
      watered_count,
      ready_count,
      sprinkler_count,
      fertilized_count,
      center_x: zone.center_x,
      center_z: zone.center_z,
      tiles: zone.tiles,
    };
  }

  set_zone_crop(zone_id: string, crop_id: CropId): boolean {
    const zone = this.zones.get(zone_id);
    if (!zone) return false;
    if (this.game_state.get_unlock_stage() < CROP_CATALOG[crop_id].unlock_stage) {
      return false;
    }
    if (zone.assigned_crop === crop_id) return true;
    zone.assigned_crop = crop_id;
    this.visual_version += 1;
    return true;
  }

  set_zone_auto_replant(zone_id: string, enabled: boolean): boolean {
    const zone = this.zones.get(zone_id);
    if (!zone) return false;
    zone.auto_replant = enabled;
    this.visual_version += 1;
    return true;
  }

  set_zone_auto_fertilize(zone_id: string, enabled: boolean): boolean {
    const zone = this.zones.get(zone_id);
    if (!zone) return false;
    zone.auto_fertilize = enabled;
    this.visual_version += 1;
    return true;
  }

  /**
   * Executa uma única ação agrícola em 1 bloco exato (gx, gz).
   * Usada pelo personagem a pé (1x1), por NPCs (1x1) e por máquinas (faixa Nx1).
   */
  perform_tile_action(
    gx: number,
    gz: number,
    action: FarmActionKind,
    crop_override?: CropId
  ): TileFarmingResult {
    const cell = this.world_grid.get_cell(gx, gz);
    if (!cell || !this.world_grid.is_tile_unlocked(gx, gz)) {
      return { action: "none", gx, gz };
    }

    const key = cell_key(gx, gz);

    if (action === "prepare") {
      if (cell.surface !== "farmland_raw") {
        return { action: "none", gx, gz };
      }
      if (this.world_grid.prepare_soil_tile(gx, gz)) {
        this.world_grid.notify_tiles_updated(gx, gz);
        this.event_bus.emit("soil_prepared", { gx, gz });
        this.visual_version += 1;
        return { action: "prepare", gx, gz };
      }
      return { action: "none", gx, gz };
    }

    if (action === "plant") {
      if (cell.surface === "farmland_raw") {
        return { action: "none", gx, gz, needs_prepare: true };
      }
      if (cell.surface !== "farmland" || this.crops.has(key)) {
        return { action: "none", gx, gz };
      }
      const zid = this.tile_to_zone.get(key);
      const zone = zid ? this.zones.get(zid) : undefined;
      const crop_id =
        crop_override ?? zone?.assigned_crop ?? FARMING_CONFIG.default_crop_id;
      const def = CROP_CATALOG[crop_id];
      if (this.game_state.get_unlock_stage() < def.unlock_stage) {
        return {
          action: "none",
          gx,
          gz,
          crop_id,
          locked_level: def.unlock_stage,
        };
      }
      // Rede de segurança anti-falência (cozy): sem caixa, sem safra e sem estoque, Capim sai subsidiado.
      const emergency_free_seed =
        crop_id === "hay" &&
        this.game_state.get_money() < def.seed_cost &&
        this.crops.size === 0 &&
        this.game_state.get_total_stored_items() === 0;
      if (
        !emergency_free_seed &&
        !this.game_state.spend_money(def.seed_cost, `plant_${crop_id}`)
      ) {
        return { action: "none", gx, gz, out_of_money: true };
      }
      if (zone) {
        zone.assigned_crop = crop_id;
      }
      const has_sprinkler = this.sprinklers.has(key);
      this.crops.set(key, {
        gx,
        gz,
        crop_id,
        growth: 0,
        stage: 0,
        water: has_sprinkler ? 1 : 0,
        fertilized: false,
        ready: false,
      });
      this.event_bus.emit("crop_planted", { grid_x: gx, grid_z: gz, crop_id });
      this.visual_version += 1;
      return {
        action: "plant",
        gx,
        gz,
        crop_id,
        needs_sprinkler: !has_sprinkler,
      };
    }

    if (action === "fertilize") {
      const crop = this.crops.get(key);
      if (!crop || crop.ready || crop.fertilized) {
        return { action: "none", gx, gz };
      }
      const cost = FIELD_UPGRADE_CATALOG.fertilizer.cost_per_tile;
      if (!this.game_state.spend_money(cost, "fertilize_tile")) {
        return { action: "none", gx, gz, out_of_money: true };
      }
      crop.fertilized = true;
      this.event_bus.emit("crop_fertilized", { gx, gz, crop_id: crop.crop_id });
      this.visual_version += 1;
      return { action: "fertilize", gx, gz, crop_id: crop.crop_id };
    }

    // harvest (respeita capacidade de armazenamento sem destruir a planta madura!)
    const crop = this.crops.get(key);
    if (!crop || !crop.ready) {
      return { action: "none", gx, gz };
    }
    const def = CROP_CATALOG[crop.crop_id];
    const yield_mult = crop.fertilized
      ? FIELD_UPGRADE_CATALOG.fertilizer.yield_multiplier
      : 1;
    const total_yield = def.yield_per_tile * yield_mult;
    if (!this.game_state.can_store(total_yield)) {
      return { action: "none", gx, gz, crop_id: crop.crop_id, storage_full: true };
    }
    const crop_id = crop.crop_id;
    this.crops.delete(key);
    this.world_grid.mark_farmland_raw(gx, gz);
    this.game_state.add_item(crop_id, total_yield);
    this.game_state.add_xp(
      CROP_HARVEST_XP_REWARDS[crop_id],
      `harvest_${crop_id}`,
      { x: gx + 0.5, z: gz + 0.5 }
    );
    this.event_bus.emit("crop_harvested", {
      grid_x: gx,
      grid_z: gz,
      crop_id,
      yield_amount: total_yield,
    });
    this.world_grid.notify_tiles_updated(gx, gz);
    this.visual_version += 1;
    return { action: "harvest", gx, gz, crop_id };
  }

  /**
   * Colheita direta para NPCs ou máquinas (retorna a safra colhida sem passar pela mochila do jogador).
   */
  harvest_tile_direct(
    gx: number,
    gz: number,
    max_capacity: number
  ): { ok: boolean; crop_id?: CropId; amount: number } {
    const key = cell_key(gx, gz);
    const crop = this.crops.get(key);
    if (!crop || !crop.ready) return { ok: false, amount: 0 };

    const def = CROP_CATALOG[crop.crop_id];
    const yield_mult = crop.fertilized
      ? FIELD_UPGRADE_CATALOG.fertilizer.yield_multiplier
      : 1;
    const total_yield = def.yield_per_tile * yield_mult;
    if (max_capacity < total_yield) {
      return { ok: false, crop_id: crop.crop_id, amount: 0 };
    }

    const crop_id = crop.crop_id;
    this.crops.delete(key);
    const cell = this.world_grid.get_cell(gx, gz);
    if (cell) {
      cell.surface = "farmland_raw";
    }
    this.event_bus.emit("crop_harvested", {
      grid_x: gx,
      grid_z: gz,
      crop_id,
      yield_amount: total_yield,
    });
    this.world_grid.notify_tiles_updated(gx, gz);
    this.visual_version += 1;
    return { ok: true, crop_id, amount: total_yield };
  }

  get_zone_crop_at(gx: number, gz: number): CropId | null {
    const zid = this.tile_to_zone.get(cell_key(gx, gz));
    if (!zid) return null;
    return this.zones.get(zid)?.assigned_crop ?? null;
  }

  /**
   * Aplica Adubo Líquido (2× rendimento) em 1 bloco plantado em crescimento (usado pelo Pulverizador 5m).
   */
  fertilize_tile(gx: number, gz: number): boolean {
    const key = cell_key(gx, gz);
    const crop = this.crops.get(key);
    if (!crop || crop.ready || crop.fertilized) return false;
    const cost = FIELD_UPGRADE_CATALOG.fertilizer.cost_per_tile;
    if (this.game_state.get_money() < cost) return false;
    this.game_state.spend_money(cost, "sprayer_fertilizer");
    crop.fertilized = true;
    this.visual_version += 1;
    return true;
  }

  /**
   * Auxiliar de teste (DEV): amadurece instantaneamente todas as culturas plantadas.
   */
  mature_all_crops(): number {
    let count = 0;
    for (const crop of this.crops.values()) {
      if (!crop.ready) {
        crop.growth = 1;
        crop.stage = 3;
        crop.ready = true;
        crop.water = 1;
        count += 1;
      }
    }
    if (count > 0) this.visual_version += 1;
    return count;
  }

  preview_field_upgrade_rect(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    tool_id: FieldUpgradeToolId
  ): FieldUpgradeRectPreview {
    const min_x = Math.min(x1, x2);
    const max_x = Math.max(x1, x2);
    const min_z = Math.min(z1, z2);
    const max_z = Math.max(z1, z2);
    const def = FIELD_UPGRADE_CATALOG[tool_id];

    if (this.game_state.get_unlock_stage() < def.unlock_stage) {
      return {
        min_x,
        max_x,
        min_z,
        max_z,
        valid_tiles: 0,
        total_cost: 0,
        ok: false,
        reason: get_unlock_requirement_label(def.unlock_stage),
      };
    }

    let valid_tiles = 0;
    let total_cost = 0;

    for (let gx = min_x; gx <= max_x; gx += 1) {
      for (let gz = min_z; gz <= max_z; gz += 1) {
        if (!this.world_grid.is_tile_unlocked(gx, gz)) continue;
        const cell = this.world_grid.get_cell(gx, gz);
        if (!is_field_surface(cell?.surface)) continue;
        const key = cell_key(gx, gz);

        if (tool_id === "fertilizer") {
          const crop = this.crops.get(key);
          if (crop && !crop.ready && !crop.fertilized) {
            valid_tiles += 1;
            total_cost += def.cost_per_tile;
          }
        } else {
          const cur_lvl = this.sprinklers.get(key)?.level ?? 0;
          if (cur_lvl < 1) {
            valid_tiles += 1;
            total_cost += def.cost_per_tile;
          }
        }
      }
    }

    if (valid_tiles === 0) {
      return {
        min_x,
        max_x,
        min_z,
        max_z,
        valid_tiles: 0,
        total_cost: 0,
        ok: false,
        reason:
          tool_id === "fertilizer"
            ? "Arraste sobre área plantada ainda não adubada"
            : "Arraste sobre um campo sem esse irrigador",
      };
    }
    const money = this.game_state.get_money();
    if (money < total_cost) {
      return {
        min_x,
        max_x,
        min_z,
        max_z,
        valid_tiles,
        total_cost,
        ok: false,
        reason: `Saldo insuficiente ($ ${total_cost})`,
      };
    }
    // Proteção anti-softlock no Estágio 1 ao instalar irrigadores.
    if (tool_id === "sprinkler_1" && this.game_state.get_unlock_stage() === 1) {
      if (this.sprinklers.size + valid_tiles > STARTER_GUARD_CONFIG.max_sprinklers_lv1) {
        return {
          min_x,
          max_x,
          min_z,
          max_z,
          valid_tiles,
          total_cost,
          ok: false,
          reason: `Início: máx. ${STARTER_GUARD_CONFIG.max_sprinklers_lv1} irrigadores até a 1ª venda`,
        };
      }
      if (money - total_cost < STARTER_GUARD_CONFIG.min_cash_reserve_lv1) {
        return {
          min_x,
          max_x,
          min_z,
          max_z,
          valid_tiles,
          total_cost,
          ok: false,
          reason: `Reserve ao menos $ ${STARTER_GUARD_CONFIG.min_cash_reserve_lv1} para sementes da 1ª safra`,
        };
      }
    }
    return {
      min_x,
      max_x,
      min_z,
      max_z,
      valid_tiles,
      total_cost,
      ok: true,
    };
  }

  apply_field_upgrade_rect(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    tool_id: FieldUpgradeToolId
  ): { ok: boolean; applied: number; total_cost: number; reason?: string } {
    const preview = this.preview_field_upgrade_rect(x1, z1, x2, z2, tool_id);
    if (!preview.ok) {
      return { ok: false, applied: 0, total_cost: preview.total_cost, reason: preview.reason };
    }
    if (preview.total_cost > 0) {
      this.game_state.spend_money(preview.total_cost, `field_${tool_id}`);
    }

    let applied = 0;
    for (let gx = preview.min_x; gx <= preview.max_x; gx += 1) {
      for (let gz = preview.min_z; gz <= preview.max_z; gz += 1) {
        if (!this.world_grid.is_tile_unlocked(gx, gz)) continue;
        const cell = this.world_grid.get_cell(gx, gz);
        if (!is_field_surface(cell?.surface)) continue;
        const key = cell_key(gx, gz);

        if (tool_id === "fertilizer") {
          const crop = this.crops.get(key);
          if (crop && !crop.ready && !crop.fertilized) {
            crop.fertilized = true;
            applied += 1;
          }
        } else {
          const cur_lvl = this.sprinklers.get(key)?.level ?? 0;
          if (cur_lvl < 1) {
            this.sprinklers.set(key, { gx, gz, level: 1 });
            const crop = this.crops.get(key);
            if (crop && !crop.ready) {
              crop.water = 1;
            }
            applied += 1;
          }
        }
      }
    }

    if (applied > 0) {
      this.visual_version += 1;
      if (tool_id === "sprinkler_1") {
        this.event_bus.emit("sprinkler_installed", { count: applied });
      }
    }
    return { ok: true, applied, total_cost: preview.total_cost };
  }

  tick(effective_delta_seconds: number): void {
    if (effective_delta_seconds <= 0 || this.crops.size === 0) return;

    let visual_dirty = false;
    for (const [key, crop] of this.crops.entries()) {
      if (crop.ready) continue;

      const has_sprinkler = (this.sprinklers.get(key)?.level ?? 0) > 0;
      const was_wet = crop.water > 0;
      crop.water = has_sprinkler ? 1 : 0;
      if (!has_sprinkler) {
        if (was_wet) visual_dirty = true;
        continue;
      }

      const def = CROP_CATALOG[crop.crop_id];
      const prev_stage = crop.stage;

      let speed_mult = 1;
      if (crop.fertilized) {
        speed_mult *= FIELD_UPGRADE_CATALOG.fertilizer.growth_multiplier;
      }

      crop.growth = Math.min(
        1,
        crop.growth + (effective_delta_seconds * speed_mult) / def.grow_seconds
      );

      if (crop.growth >= 1) {
        crop.stage = 3;
        crop.ready = true;
      } else if (crop.growth >= 0.62) {
        crop.stage = 2;
      } else if (crop.growth >= 0.25) {
        crop.stage = 1;
      } else {
        crop.stage = 0;
      }

      const is_wet = crop.water > 0;
      if (crop.stage !== prev_stage || is_wet !== was_wet) {
        visual_dirty = true;
      }
    }

    if (visual_dirty) {
      this.visual_version += 1;
    }
  }
}
