import type { PlaceableBuildingId } from "../buildings/building_catalog";

export type TaskKind =
  | "create_farmland"
  | "install_sprinklers"
  | "prepare_soil"
  | "plant_crops"
  | "harvest_units"
  | "clear_obstacles"
  | "earn_sales"
  | "complete_sales"
  | "place_building"
  | "unlock_plots";

export interface MicroTaskDef {
  readonly id: string;
  readonly title: string;
  readonly hint?: string;
  readonly is_guide?: boolean;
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
 * 1. Trilha guiada de início (onboarding passo a passo, 1 objetivo por vez):
 *    Lavoura -> Irrigadores -> Arar -> Plantar -> Limpar Terreno -> Paiol/Silo -> Colher -> Vender.
 * 2. Após concluir o guia, entram até 3 missões intermediárias rotativas simultâneas.
 */
export const MICRO_TASK_CATALOG: readonly MicroTaskDef[] = Object.freeze([
  // === TRILHA GUIADA DE INÍCIO ===
  {
    id: "guide_farmland",
    title: "Criar lavoura (9 m²)",
    hint: "Loja → Lavoura → Novo Campo",
    is_guide: true,
    kind: "create_farmland",
    target: 9,
    reward_money: 200,
    reward_xp: 20,
    min_level: 1,
  },
  {
    id: "guide_sprinklers",
    title: "Instalar irrigadores (9)",
    hint: "Loja → Lavoura → Irrigador",
    is_guide: true,
    kind: "install_sprinklers",
    target: 9,
    reward_money: 260,
    reward_xp: 25,
    min_level: 1,
  },
  {
    id: "guide_prepare",
    title: "Arar o solo (9 m²)",
    hint: "Roleta Preparar (1) e ande sobre o campo",
    is_guide: true,
    kind: "prepare_soil",
    target: 9,
    reward_money: 180,
    reward_xp: 20,
    min_level: 1,
  },
  {
    id: "guide_plant",
    title: "Plantar 9 sementes",
    hint: "Roleta Semear (2) · toque no centro p/ semente",
    is_guide: true,
    kind: "plant_crops",
    target: 9,
    reward_money: 220,
    reward_xp: 25,
    min_level: 1,
  },
  {
    id: "guide_clear",
    title: "Limpar 3 entulhos",
    hint: "Toque/clique em pedras, matos ou tocos",
    is_guide: true,
    kind: "clear_obstacles",
    target: 3,
    reward_money: 260,
    reward_xp: 30,
    min_level: 1,
  },
  {
    id: "guide_silo",
    title: "Construir 1º Paiol/Silo",
    hint: "Loja → Construções → Paiol de Grãos",
    is_guide: true,
    kind: "place_building",
    target: 1,
    building_filter: ["silo"],
    reward_money: 400,
    reward_xp: 35,
    min_level: 1,
  },
  {
    id: "guide_harvest",
    title: "Colher 6 unidades",
    hint: "Roleta Colher (4) quando a safra amadurecer",
    is_guide: true,
    kind: "harvest_units",
    target: 6,
    reward_money: 320,
    reward_xp: 35,
    min_level: 1,
  },
  {
    id: "guide_sell",
    title: "Vender na Cooperativa",
    hint: "Atravesse o portão sul até o Silo da Cooperativa",
    is_guide: true,
    kind: "complete_sales",
    target: 1,
    reward_money: 480,
    reward_xp: 50,
    min_level: 1,
  },

  // === MISSÕES INTERMEDIÁRIAS ===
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
