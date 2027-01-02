/**
 * Catálogo de dados do Grid Lógico em escala ampla (28 lotes uniformes 16×16
 * em grade 7×4 acima da estrada principal horizontal no Sul + Rio Oeste com ponte).
 */
export type ObstacleId = "tree_oak" | "tree_pine" | "rock" | "bush" | "stump";
export type TileSurface = "grass" | "farmland_raw" | "farmland" | "main_road";

export interface PlotDef {
  readonly id: string;
  readonly name: string;
  readonly origin_x: number;
  readonly origin_z: number;
  readonly width: number;
  readonly height: number;
  readonly cost: number;
  readonly starts_unlocked: boolean;
  readonly obstacle_density: number;
}

export interface ObstacleDef {
  readonly id: ObstacleId;
  readonly label: string;
  readonly max_hp: number;
  readonly clear_fee: number;
  readonly blocks_movement: boolean;
  readonly collider_radius: number;
}

export interface FarmlandDef {
  readonly label: string;
  readonly cost_per_tile: number;
}

export interface BuildingFootprintDef {
  readonly id: "roadside_stall";
  readonly label: string;
  readonly origin_x: number;
  readonly origin_z: number;
  readonly width: number;
  readonly height: number;
}

export const WORLD_GRID_CONSTANTS = Object.freeze({
  tile_size: 1,
  interact_reach: 2.3,
  main_road_speed_multiplier: 1.38,
  // Estrada principal horizontal na parte de baixo (Sul: gz = 9..12).
  main_road_min_x: -76,
  main_road_max_x: 76,
  main_road_min_z: 9,
  main_road_max_z: 12,
  // Portão principal na cerca sul (x = -2..2), cercado (Norte/Leste/Sul) e Rio Oeste com ponte de madeira.
  gate_z: 8,
  gate_min_x: -2,
  gate_max_x: 1,
  fence_min_x: -58,
  fence_max_x: 58,
  fence_min_z: -58,
  fence_max_z: 8.65,
  river_center_x: -61.5,
  river_width: 6.4,
  bridge_min_x: -65.5,
  bridge_max_x: -57.5,
  bounds_min_x: -57.1,
  bounds_max_x: 57.8,
  bounds_min_z: -57.8,
  bounds_max_z: 14.2,
});

export const FARMLAND_DEF: Readonly<FarmlandDef> = Object.freeze({
  label: "Lavoura (Arrastar)",
  cost_per_tile: 15,
});

/**
 * Proteção anti-softlock no início do jogo (Nível 1):
 * evita gastar todo o caixa em lavoura/irrigadores antes da 1ª colheita e venda.
 */
export const STARTER_GUARD_CONFIG = Object.freeze({
  max_farmland_tiles_lv1: 16,
  max_sprinklers_lv1: 16,
  min_cash_reserve_lv1: 160,
});

export const LAND_DEED_CONFIG = Object.freeze({
  base_cost: 2200,
  growth_factor: 1.19,
  round_step: 50,
});

/**
 * Calcula o preço progressivo do próximo Título de Terra conforme o número de lotes já possuídos.
 */
export function compute_land_deed_cost(unlocked_plot_count: number): number {
  const n = Math.max(1, unlocked_plot_count);
  const raw =
    LAND_DEED_CONFIG.base_cost * Math.pow(LAND_DEED_CONFIG.growth_factor, n - 1);
  return Math.round(raw / LAND_DEED_CONFIG.round_step) * LAND_DEED_CONFIG.round_step;
}

const NAMED_PLOTS: Readonly<Record<string, { id: string; name: string; cost: number }>> =
  {
    "0,0": { id: "plot_center", name: "Hectare Inicial", cost: 0 },
    "-1,0": { id: "plot_west", name: "Hectare Oeste", cost: 120 },
    "1,0": { id: "plot_east", name: "Hectare Leste", cost: 120 },
    "0,1": { id: "plot_north", name: "Hectare Norte", cost: 160 },
    "-1,1": { id: "plot_northwest", name: "Vale Noroeste", cost: 220 },
    "1,1": { id: "plot_northeast", name: "Vale Nordeste", cost: 220 },
    "0,2": { id: "plot_far_north", name: "Planalto Norte", cost: 280 },
    "-1,2": { id: "plot_far_northwest", name: "Serra Noroeste", cost: 340 },
    "1,2": { id: "plot_far_northeast", name: "Serra Nordeste", cost: 340 },
  };

function build_plot_catalog(): readonly PlotDef[] {
  const plots: PlotDef[] = [];
  // 7 colunas (col = -3..3) × 4 fileiras (row = 0..3) = 28 lotes uniformes 16×16.
  for (let row = 0; row <= 3; row += 1) {
    for (let col = -3; col <= 3; col += 1) {
      const key = `${col},${row}`;
      const named = NAMED_PLOTS[key];
      const dist = Math.abs(col) + row;
      const side_label =
        col < 0 ? `Oeste ${Math.abs(col)}` : col > 0 ? `Leste ${col}` : "Central";
      const row_label =
        row === 0 ? "Frente" : row <= 2 ? `Norte ${row}` : `Serra ${row}`;

      plots.push({
        id: named?.id ?? `plot_c${col}_r${row}`,
        name: named?.name ?? `Lote ${side_label} · ${row_label}`,
        origin_x: -8 + col * 16,
        origin_z: -8 - row * 16,
        width: 16,
        height: 16,
        cost: named?.cost ?? 120 + dist * 65,
        starts_unlocked: col === 0 && row === 0,
        // Densidade balanceada para manter 60+ FPS em desktop e mobile.
        obstacle_density:
          col === 0 && row === 0 ? 0.04 : dist <= 2 ? 0.09 : 0.045,
      });
    }
  }
  return Object.freeze(plots);
}

/**
 * Grade 7×4 de lotes 16×16 (28 hectares = 7.168 m²), todos acima da estrada sul.
 */
export const PLOT_CATALOG: readonly PlotDef[] = build_plot_catalog();

export const OBSTACLE_CATALOG: Readonly<Record<ObstacleId, ObstacleDef>> =
  Object.freeze({
    tree_oak: {
      id: "tree_oak",
      label: "Carvalho",
      max_hp: 3,
      clear_fee: 45,
      blocks_movement: true,
      collider_radius: 0.42,
    },
    tree_pine: {
      id: "tree_pine",
      label: "Pinheiro",
      max_hp: 3,
      clear_fee: 45,
      blocks_movement: true,
      collider_radius: 0.4,
    },
    rock: {
      id: "rock",
      label: "Pedra",
      max_hp: 3,
      clear_fee: 50,
      blocks_movement: true,
      collider_radius: 0.38,
    },
    stump: {
      id: "stump",
      label: "Toco",
      max_hp: 2,
      clear_fee: 25,
      blocks_movement: true,
      collider_radius: 0.32,
    },
    bush: {
      id: "bush",
      label: "Mato",
      max_hp: 1,
      clear_fee: 20,
      blocks_movement: false,
      collider_radius: 0.24,
    },
  });

/**
 * Silo de Venda (Cooperativa) posicionado do outro lado da rua principal sul (em frente ao portão).
 */
export const INITIAL_BUILDINGS: readonly BuildingFootprintDef[] = Object.freeze([
  {
    id: "roadside_stall",
    label: "Silo da Cooperativa",
    origin_x: -3,
    origin_z: 13,
    width: 6,
    height: 4,
  },
]);
