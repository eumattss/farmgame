/**
 * Catálogo tipado de empregados manuais da fazenda (trabalho a pé 1×1).
 * Máquinas pesadas (Trator, Colheitadeira, Carrinho) são exclusivas do jogador.
 */
export type WorkerRoleId = "farmhand";

export interface WorkerRoleDef {
  readonly id: WorkerRoleId;
  readonly name: string;
  readonly short_label: string;
  readonly description: string;
  readonly hire_cost: number;
  readonly daily_wage: number;
  readonly unlock_stage: number;
  readonly unlock_level: number;
  readonly move_speed: number;
  readonly carry_capacity: number;
  readonly action_interval_seconds: number;
  readonly shirt_color: number;
  readonly overalls_color: number;
  readonly hat_ribbon_color: number;
}

export const WORKER_ROLE_IDS: readonly WorkerRoleId[] = Object.freeze([
  "farmhand",
]);

export const WORKER_FIRST_NAMES: readonly string[] = Object.freeze([
  "Zé",
  "Bia",
  "Tonho",
  "Lia",
  "Chico",
  "Nando",
  "Rosa",
  "Beto",
  "Duda",
  "Juca",
]);

export const WORKER_ROLE_CATALOG: Readonly<Record<WorkerRoleId, WorkerRoleDef>> =
  Object.freeze({
    farmhand: {
      id: "farmhand",
      name: "Trabalhador",
      short_label: "Trabalho manual 1×1",
      description:
        "Ara, semeia, aduba e colhe a pé 1×1 automaticamente no estoque geral.",
      hire_cost: 2600,
      daily_wage: 240,
      unlock_stage: 5,
      unlock_level: 1,
      move_speed: 2.75,
      carry_capacity: 12,
      action_interval_seconds: 0.85,
      shirt_color: 0xdcf4d8,
      overalls_color: 0x4b7f43,
      hat_ribbon_color: 0x2f7034,
    },
  });
