import type { PlaceableBuildingId } from "../buildings/building_catalog";

export type TaskKind =
  | "harvest_units"
  | "clear_obstacles"
  | "earn_sales"
  | "place_building"
  | "unlock_plots";

export interface MicroTaskDef {
  readonly id: string;
  readonly title: string;
  readonly kind: TaskKind;
  readonly target: number;
  readonly building_filter?: readonly PlaceableBuildingId[];
  readonly reward_money: number;
  readonly reward_xp: number;
  readonly min_level: number;
}

export const FARM_TITLES: readonly { readonly min_score: number; readonly title: string }[] =
  Object.freeze([
    { min_score: 0, title: "Chácara Inicial" },
    { min_score: 450, title: "Sítio Produtivo" },
    { min_score: 1400, title: "Fazenda Regional" },
    { min_score: 3500, title: "Estância Moderna" },
    { min_score: 8000, title: "Império Agrícola" },
  ]);

/**
 * Fila ordenada de micro-tarefas curtas (1–3 min) que mantêm o ritmo e LTV da fazenda.
 */
export const MICRO_TASK_CATALOG: readonly MicroTaskDef[] = Object.freeze([
  {
    id: "harvest_8",
    title: "Colher 8 un",
    kind: "harvest_units",
    target: 8,
    reward_money: 280,
    reward_xp: 25,
    min_level: 1,
  },
  {
    id: "clear_3",
    title: "Limpar 3 entulhos",
    kind: "clear_obstacles",
    target: 3,
    reward_money: 240,
    reward_xp: 30,
    min_level: 1,
  },
  {
    id: "build_first_silo",
    title: "Construir 1 Silo",
    kind: "place_building",
    target: 1,
    building_filter: ["silo"],
    reward_money: 350,
    reward_xp: 35,
    min_level: 1,
  },
  {
    id: "sell_500",
    title: "Vender $ 500",
    kind: "earn_sales",
    target: 500,
    reward_money: 320,
    reward_xp: 40,
    min_level: 1,
  },
  {
    id: "build_house",
    title: "Construir 1 Galpão",
    kind: "place_building",
    target: 1,
    building_filter: ["farm_house"],
    reward_money: 700,
    reward_xp: 65,
    min_level: 1,
  },
  {
    id: "harvest_25",
    title: "Colher 25 un",
    kind: "harvest_units",
    target: 25,
    reward_money: 600,
    reward_xp: 55,
    min_level: 1,
  },
  {
    id: "unlock_plot_1",
    title: "Comprar 1 Lote",
    kind: "unlock_plots",
    target: 1,
    reward_money: 850,
    reward_xp: 80,
    min_level: 1,
  },
  {
    id: "sell_3500",
    title: "Vender $ 3.500",
    kind: "earn_sales",
    target: 3500,
    reward_money: 1200,
    reward_xp: 100,
    min_level: 2,
  },
  {
    id: "build_garage",
    title: "Construir Garagem",
    kind: "place_building",
    target: 1,
    building_filter: ["garage"],
    reward_money: 1500,
    reward_xp: 120,
    min_level: 3,
  },
]);
