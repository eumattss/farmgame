/**
 * Estágios de Desbloqueio por Missões de Marco (Estágios 1..8).
 * Novos cultivos, prédios, animais e máquinas são liberados ao cumprir missões,
 * enquanto o XP & Nível Global permanecem como status/prestígio infinito.
 */
export type UnlockStageId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface UnlockStageDef {
  readonly stage: UnlockStageId;
  readonly name: string;
  /** Texto curto exibido em itens bloqueados na loja/roleta. */
  readonly requirement_label: string;
  /** Resumo do que esse estágio libera (usado no toast comemorativo). */
  readonly unlocks_summary: string;
}

export const MAX_UNLOCK_STAGE: UnlockStageId = 8;

export const UNLOCK_STAGES: readonly UnlockStageDef[] = Object.freeze([
  {
    stage: 1,
    name: "Primeiros Passos",
    requirement_label: "Liberado no início",
    unlocks_summary: "Capim, Lavoura, Irrigador e Decoração básica",
  },
  {
    stage: 2,
    name: "Primeira Safra",
    requirement_label: "Conclua: Vender 1ª safra de Capim",
    unlocks_summary: "Milho, Silo Nv. 1 (Paiol) e lavoura sem limite",
  },
  {
    stage: 3,
    name: "Colheita de Milho",
    requirement_label: "Conclua: Silo + Vender Milho",
    unlocks_summary: "Título de Terra (Novos Lotes) e Silo Nv. 2",
  },
  {
    stage: 4,
    name: "Avicultura & Adubo",
    requirement_label: "Conclua: Comprar 1º Lote extra",
    unlocks_summary: "Galinheiro (Milho → Ovos), Adubo 2× e Poço Rústico",
  },
  {
    stage: 5,
    name: "Equipe & Mobilidade",
    requirement_label: "Conclua: Vender seus primeiros Ovos",
    unlocks_summary:
      "Galpão de Trabalhadores, Carrinho de Golfe e Galinheiro Nv. 2",
  },
  {
    stage: 6,
    name: "Mecanização",
    requirement_label: "Conclua: Contratar 1º Trabalhador",
    unlocks_summary:
      "Trigo, Garagem, Trator, Arado, Semeadeira e Silo/Galinheiro Nv. 3",
  },
  {
    stage: 7,
    name: "Alta Produtividade",
    requirement_label: "Conclua: Garagem + Trator + Implemento",
    unlocks_summary:
      "Pulverizador, Silo/Galinheiro Nv. 4 e Implementos Nv. 2",
  },
  {
    stage: 8,
    name: "Independência Total",
    requirement_label: "Conclua: Escala com Trator",
    unlocks_summary:
      "Soja, Colheitadeira Nv. 1–2, Silo/Galinheiro Nv. 5 e Contratos Infinitos",
  },
]);

export function get_unlock_stage_def(stage: number): UnlockStageDef {
  const idx = Math.max(0, Math.min(UNLOCK_STAGES.length - 1, Math.floor(stage) - 1));
  return UNLOCK_STAGES[idx]!;
}

export function get_unlock_requirement_label(required_stage: number): string {
  return get_unlock_stage_def(required_stage).requirement_label;
}
