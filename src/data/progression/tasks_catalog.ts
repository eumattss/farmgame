import type { LivestockProductId } from "../animals/livestock_catalog";
import type { PlaceableBuildingId } from "../buildings/building_catalog";
import { CROP_CATALOG, CROP_IDS, type CropId } from "../crops/crop_catalog";
import type { VehicleKindId } from "../vehicles/vehicle_catalog";

export type TaskKind =
  | "create_farmland"
  | "install_sprinklers"
  | "prepare_soil"
  | "plant_crops"
  | "fertilize_tiles"
  | "harvest_units"
  | "clear_obstacles"
  | "earn_sales"
  | "complete_sales"
  | "place_building"
  | "upgrade_silo"
  | "feed_livestock"
  | "collect_livestock"
  | "hire_workers"
  | "buy_vehicle"
  | "buy_implement"
  | "unlock_plots";

export type TaskActNumber = 1 | 2 | 3 | 4;

export interface MicroTaskDef {
  readonly id: string;
  readonly title: string;
  readonly hint?: string;
  readonly act: TaskActNumber;
  readonly act_label: string;
  readonly step_index?: number;
  readonly step_total?: number;
  readonly is_guide?: boolean;
  readonly is_contract?: boolean;
  /** Estágio de desbloqueio liberado automaticamente ao concluir e resgatar esta missão! */
  readonly unlocks_stage?: number;
  readonly unlock_preview?: string;
  readonly kind: TaskKind;
  readonly target: number;
  readonly building_filter?: readonly PlaceableBuildingId[];
  readonly crop_filter?: CropId;
  readonly item_filter?: CropId | LivestockProductId;
  readonly vehicle_filter?: VehicleKindId;
  readonly reward_money: number;
  readonly reward_xp: number;
  readonly min_level: number;
}

export const FARM_TITLES: readonly {
  readonly min_score: number;
  readonly title: string;
}[] = Object.freeze([
  { min_score: 0, title: "Chácara Inicial" },
  { min_score: 500, title: "Sítio Produtivo" },
  { min_score: 1600, title: "Fazenda Regional" },
  { min_score: 4200, title: "Estância Moderna" },
  { min_score: 9500, title: "Complexo Rural" },
  { min_score: 20000, title: "Império Agrícola" },
]);

/**
 * Trilha de Desbloqueios por Missão (Estágios 1 → 8) até a independência total:
 *  - Ato 1 (7 passos): 1ª safra de Capim → libera Estágio 2 (Silo Nv. 1, Milho e lavoura sem limite).
 *  - Ato 2 (7 passos): Silo + Milho → libera Título de Terra → 1º Lote → Adubo + Galpão/Trabalhador → libera Trigo/Garagem/Trator.
 *  - Ato 3 (4 passos): Garagem + Trator + Implemento + Trigo → libera Soja, Colheitadeira e Independência Total!
 *  - Ato 4 (Infinito): 3 Contratos Dinâmicos simultâneos alinhados ao estágio/nível do jogador.
 */
export const MICRO_TASK_CATALOG: readonly MicroTaskDef[] = Object.freeze([
  // === ATO 1 · PRIMEIRA SAFRA DE CAPIM (7 passos → libera Estágio 2) ===
  {
    id: "guide_farmland",
    title: "Criar lavoura (9 m²)",
    hint: "Loja → Lavoura → Novo Campo",
    act: 1,
    act_label: "Ato 1 · Primeira Safra",
    step_index: 1,
    step_total: 7,
    is_guide: true,
    kind: "create_farmland",
    target: 9,
    reward_money: 120,
    reward_xp: 15,
    min_level: 1,
  },
  {
    id: "guide_sprinklers",
    title: "Instalar irrigadores (9)",
    hint: "Loja → Lavoura → Irrigador",
    act: 1,
    act_label: "Ato 1 · Primeira Safra",
    step_index: 2,
    step_total: 7,
    is_guide: true,
    kind: "install_sprinklers",
    target: 9,
    reward_money: 140,
    reward_xp: 15,
    min_level: 1,
  },
  {
    id: "guide_prepare",
    title: "Arar o solo (9 m²)",
    hint: "Roleta Preparar (1) e ande sobre o campo",
    act: 1,
    act_label: "Ato 1 · Primeira Safra",
    step_index: 3,
    step_total: 7,
    is_guide: true,
    kind: "prepare_soil",
    target: 9,
    reward_money: 100,
    reward_xp: 15,
    min_level: 1,
  },
  {
    id: "guide_plant",
    title: "Plantar 9 Capins",
    hint: "Roleta Semear (2) e passe sobre a terra arada",
    act: 1,
    act_label: "Ato 1 · Primeira Safra",
    step_index: 4,
    step_total: 7,
    is_guide: true,
    kind: "plant_crops",
    target: 9,
    reward_money: 120,
    reward_xp: 15,
    min_level: 1,
  },
  {
    id: "guide_clear",
    title: "Limpar 3 entulhos",
    hint: "Clique/toque em pedras, matos ou tocos",
    act: 1,
    act_label: "Ato 1 · Primeira Safra",
    step_index: 5,
    step_total: 7,
    is_guide: true,
    kind: "clear_obstacles",
    target: 3,
    reward_money: 150,
    reward_xp: 20,
    min_level: 1,
  },
  {
    id: "guide_harvest",
    title: "Colher 6 Capins",
    hint: "Roleta Colher (4) quando o capim madurar",
    act: 1,
    act_label: "Ato 1 · Primeira Safra",
    step_index: 6,
    step_total: 7,
    is_guide: true,
    kind: "harvest_units",
    target: 6,
    reward_money: 160,
    reward_xp: 20,
    min_level: 1,
  },
  {
    id: "guide_sell",
    title: "Vender na Cooperativa",
    hint: "Atravesse o portão sul até o Silo da Cooperativa",
    act: 1,
    act_label: "Ato 1 · Primeira Safra",
    step_index: 7,
    step_total: 7,
    is_guide: true,
    unlocks_stage: 2,
    unlock_preview: "Libera Milho + Paiol (Silo Nv. 1) + campo livre!",
    kind: "complete_sales",
    target: 1,
    reward_money: 260,
    reward_xp: 45,
    min_level: 1,
  },

  // === ATO 2 · MILHO, SILO, GALINHEIRO & EQUIPE (10 passos → Estágios 3..6) ===
  {
    id: "guide_silo",
    title: "Construir 1º Paiol/Silo",
    hint: "Loja → Construções → Silo de Grãos (4×4)",
    act: 2,
    act_label: "Ato 2 · Crescimento",
    step_index: 1,
    step_total: 10,
    is_guide: true,
    kind: "place_building",
    target: 1,
    building_filter: ["silo"],
    reward_money: 240,
    reward_xp: 35,
    min_level: 1,
  },
  {
    id: "act2_plant_corn",
    title: "Plantar 12 Milhos",
    hint: "Troque para Milho no centro da Roleta Semear (2)",
    act: 2,
    act_label: "Ato 2 · Crescimento",
    step_index: 2,
    step_total: 10,
    is_guide: true,
    kind: "plant_crops",
    crop_filter: "corn",
    target: 12,
    reward_money: 450,
    reward_xp: 55,
    min_level: 1,
  },
  {
    id: "act2_sell_corn",
    title: "Faturar $ 1.200 em vendas",
    hint: "Colha seu Milho e venda na Cooperativa",
    act: 2,
    act_label: "Ato 2 · Crescimento",
    step_index: 3,
    step_total: 10,
    is_guide: true,
    unlocks_stage: 3,
    unlock_preview: "Libera Título de Terra (Novos Lotes) + Silo Nv. 2!",
    kind: "earn_sales",
    target: 1200,
    reward_money: 600,
    reward_xp: 75,
    min_level: 1,
  },
  {
    id: "act2_buy_plot",
    title: "Comprar 1º Lote extra",
    hint: "Loja → Construções → Título de Terra em lote vizinho",
    act: 2,
    act_label: "Ato 2 · Crescimento",
    step_index: 4,
    step_total: 10,
    is_guide: true,
    unlocks_stage: 4,
    unlock_preview: "Libera Galinheiro (Milho → Ovos) + Adubo 2×!",
    kind: "unlock_plots",
    target: 1,
    reward_money: 900,
    reward_xp: 100,
    min_level: 1,
  },
  {
    id: "act2_build_coop",
    title: "Construir Galinheiro (4×4)",
    hint: "Loja → Construções → Animais → Galinheiro",
    act: 2,
    act_label: "Ato 2 · Crescimento",
    step_index: 5,
    step_total: 10,
    is_guide: true,
    kind: "place_building",
    target: 1,
    building_filter: ["chicken_coop"],
    reward_money: 380,
    reward_xp: 60,
    min_level: 1,
  },
  {
    id: "act2_feed_coop",
    title: "Alimentar galinhas c/ Milho",
    hint: "Clique no Galinheiro e abasteça o cocho com Milho",
    act: 2,
    act_label: "Ato 2 · Crescimento",
    step_index: 6,
    step_total: 10,
    is_guide: true,
    kind: "feed_livestock",
    target: 2,
    reward_money: 320,
    reward_xp: 55,
    min_level: 1,
  },
  {
    id: "act2_sell_eggs",
    title: "Recolher e vender Ovos",
    hint: "Recolha os Ovos no Galinheiro e venda na Cooperativa",
    act: 2,
    act_label: "Ato 2 · Crescimento",
    step_index: 7,
    step_total: 10,
    is_guide: true,
    unlocks_stage: 5,
    unlock_preview: "Libera Galpão de Trabalhadores + Carrinho de Golfe + Galinheiro Nv. 2!",
    kind: "complete_sales",
    item_filter: "egg",
    target: 1,
    reward_money: 750,
    reward_xp: 95,
    min_level: 1,
  },
  {
    id: "act2_fertilize",
    title: "Adubar 9 m² (colheita 2×)",
    hint: "Roleta Adubar (3) sobre plantas crescendo",
    act: 2,
    act_label: "Ato 2 · Crescimento",
    step_index: 8,
    step_total: 10,
    is_guide: true,
    kind: "fertilize_tiles",
    target: 9,
    reward_money: 420,
    reward_xp: 60,
    min_level: 1,
  },
  {
    id: "act2_silo_lv2",
    title: "Evoluir Silo p/ Nv. 2",
    hint: "Clique no Silo ou abra o Estoque no topo direito",
    act: 2,
    act_label: "Ato 2 · Crescimento",
    step_index: 9,
    step_total: 10,
    is_guide: true,
    kind: "upgrade_silo",
    target: 2,
    reward_money: 750,
    reward_xp: 90,
    min_level: 1,
  },
  {
    id: "act2_first_worker",
    title: "Construir Galpão e contratar",
    hint: "Construa 1 Galpão e contrate seu 1º Trabalhador",
    act: 2,
    act_label: "Ato 2 · Crescimento",
    step_index: 10,
    step_total: 10,
    is_guide: true,
    unlocks_stage: 6,
    unlock_preview: "Libera Trigo + Garagem + Trator + Implementos!",
    kind: "hire_workers",
    target: 1,
    reward_money: 1200,
    reward_xp: 130,
    min_level: 1,
  },

  // === ATO 3 · MECANIZAÇÃO & ESCALA (4 passos → Estágios 7..8) ===
  {
    id: "act3_garage",
    title: "Construir Garagem (7×5)",
    hint: "Loja → Construções → Garagem",
    act: 3,
    act_label: "Ato 3 · Mecanização",
    step_index: 1,
    step_total: 4,
    is_guide: true,
    kind: "place_building",
    target: 1,
    building_filter: ["garage"],
    reward_money: 1800,
    reward_xp: 160,
    min_level: 1,
  },
  {
    id: "act3_tractor",
    title: "Comprar Trator Compacto",
    hint: "Loja → Frota → Trator (use E para dirigir)",
    act: 3,
    act_label: "Ato 3 · Mecanização",
    step_index: 2,
    step_total: 4,
    is_guide: true,
    kind: "buy_vehicle",
    vehicle_filter: "tractor",
    target: 1,
    reward_money: 2400,
    reward_xp: 200,
    min_level: 1,
  },
  {
    id: "act3_implement",
    title: "Comprar 1º Implemento",
    hint: "Loja → Frota → Arado ou Semeadeira",
    act: 3,
    act_label: "Ato 3 · Mecanização",
    step_index: 3,
    step_total: 4,
    is_guide: true,
    unlocks_stage: 7,
    unlock_preview: "Libera Pulverizador + Silo Nv. 4 + Impl. Nv. 2!",
    kind: "buy_implement",
    target: 1,
    reward_money: 2200,
    reward_xp: 220,
    min_level: 1,
  },
  {
    id: "act3_plant_wheat",
    title: "Semear 24 Trigos",
    hint: "Use o Trator + Semeadeira ou plante Trigo no campo",
    act: 3,
    act_label: "Ato 3 · Mecanização",
    step_index: 4,
    step_total: 4,
    is_guide: true,
    unlocks_stage: 8,
    unlock_preview: "Libera Soja + Colheitadeira + Silo Nv. 5 + Independência!",
    kind: "plant_crops",
    crop_filter: "wheat",
    target: 24,
    reward_money: 3500,
    reward_xp: 320,
    min_level: 1,
  },
]);

/**
 * Gerador determinístico de Contratos Dinâmicos Infinitos (Ato 4 — Independência Total).
 * Respeita estritamente as culturas desbloqueadas pelo `unlock_stage` e escala com o nível global!
 */
export function generate_infinite_contract(
  seq: number,
  player_level: number,
  unlock_stage = 8
): MicroTaskDef {
  const safe_lvl = Math.max(1, Math.floor(player_level));
  const scale = 1 + Math.max(0, safe_lvl - 3) * 0.42;
  const unlocked_crops = CROP_IDS.filter(
    (cid) => CROP_CATALOG[cid].unlock_stage <= unlock_stage
  );
  const top_crop = unlocked_crops[unlocked_crops.length - 1] ?? "hay";
  const alt_crop = unlocked_crops[seq % unlocked_crops.length] ?? top_crop;

  const slot = seq % 5;
  if (slot === 0) {
    const target = Math.max(40, Math.round((70 * scale) / 10) * 10);
    const crop_def = CROP_CATALOG[alt_crop];
    return {
      id: `contract_harvest_${seq}`,
      title: `Safra: colher ${target} un`,
      act: 4,
      act_label: "Contrato",
      is_contract: true,
      kind: "harvest_units",
      target,
      reward_money: Math.round((target * crop_def.base_sell_price * 0.22) / 50) * 50,
      reward_xp: Math.round((target * 1.8) / 10) * 10,
      min_level: 1,
    };
  }
  if (slot === 1) {
    const target = Math.max(2500, Math.round((4500 * scale * scale * 0.65) / 250) * 250);
    return {
      id: `contract_sales_${seq}`,
      title: `Cooperativa: $ ${target.toLocaleString("pt-BR")}`,
      act: 4,
      act_label: "Contrato",
      is_contract: true,
      kind: "earn_sales",
      target,
      reward_money: Math.round((target * 0.2) / 50) * 50,
      reward_xp: Math.round((140 * scale) / 10) * 10,
      min_level: 1,
    };
  }
  if (slot === 2) {
    const target = Math.max(24, Math.round((40 * scale) / 5) * 5);
    return {
      id: `contract_fert_${seq}`,
      title: `Adubar ${target} m² de lavoura`,
      act: 4,
      act_label: "Contrato",
      is_contract: true,
      kind: "fertilize_tiles",
      target,
      reward_money: Math.round((target * 28) / 50) * 50,
      reward_xp: Math.round((target * 2.5) / 10) * 10,
      min_level: 1,
    };
  }
  if (slot === 3 && unlock_stage >= 4) {
    const target = Math.max(12, Math.round((18 * scale) / 3) * 3);
    return {
      id: `contract_eggs_${seq}`,
      title: `Granja: recolher ${target} Ovos`,
      act: 4,
      act_label: "Contrato",
      is_contract: true,
      kind: "collect_livestock",
      target,
      reward_money: Math.round((target * 24) / 50) * 50,
      reward_xp: Math.round((target * 4.0) / 10) * 10,
      min_level: 1,
    };
  }
  const crop_def = CROP_CATALOG[top_crop];
  const target = Math.max(25, Math.round((45 * scale) / 5) * 5);
  return {
    id: `contract_plant_${seq}`,
    title: `Semear ${target} ${crop_def.name}`,
    act: 4,
    act_label: "Contrato",
    is_contract: true,
    kind: "plant_crops",
    crop_filter: top_crop,
    target,
    reward_money: Math.round((target * crop_def.seed_cost * 0.75) / 50) * 50,
    reward_xp: Math.round((target * 2.2) / 10) * 10,
    min_level: 1,
  };
}
