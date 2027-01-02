/**
 * Catálogo tipado de melhorias arrastáveis para campos produtivos:
 * - Irrigador Automático: mantém a área irrigada continuamente (dispensa rega manual).
 * - Adubo Orgânico: dobra a colheita (2× produção por m² plantado) — em escala pode ser
 *   aplicado também via Trator + Pulverizador 5m.
 */
export type FieldUpgradeToolId = "sprinkler_1" | "fertilizer";

export interface FieldUpgradeDef {
  readonly id: FieldUpgradeToolId;
  readonly name: string;
  readonly short_label: string;
  readonly description: string;
  readonly cost_per_tile: number;
  readonly unlock_stage: number;
  readonly unlock_level: number;
  readonly growth_multiplier: number;
  readonly yield_multiplier: number;
  readonly effect_label: string;
}

export const FIELD_UPGRADE_CATALOG: Readonly<
  Record<FieldUpgradeToolId, FieldUpgradeDef>
> = Object.freeze({
  sprinkler_1: {
    id: "sprinkler_1",
    name: "Irrigador Automático",
    short_label: "Irrigador",
    description: "Obrigatório para a lavoura crescer. Mantém o campo irrigado.",
    cost_per_tile: 25,
    unlock_stage: 1,
    unlock_level: 1,
    growth_multiplier: 1.0,
    yield_multiplier: 1,
    effect_label: "Irrigação contínua",
  },
  fertilizer: {
    id: "fertilizer",
    name: "Adubo Orgânico",
    short_label: "Adubo",
    description: "Aplicado na roleta (3) ou Pulverizador: dobra a colheita (2× por m²).",
    cost_per_tile: 18,
    unlock_stage: 4,
    unlock_level: 1,
    growth_multiplier: 1.0,
    yield_multiplier: 2,
    effect_label: "2× colheita / m²",
  },
});
