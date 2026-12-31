# Mini-Spec: Ciclo de Cultivo em Larga Escala e Cédulas (`farming_loop`)

- **Marco relacionado (`docs/PROGRESS.json`):** `M1.2`
- **Status:** `Implementada`
- **Escopo de pastas:** `src/data/crops/`, `src/features/farming/`, `src/features/world/`, `src/visuals/world/`, `src/visuals/audio/`, `src/ui/`, `tests/`

---

## 1. Objetivo
Implementar o ciclo completo de cultivo (**semear → regar → crescer → colher**) em escala de talhões contínuos com interação fluida pelo personagem (`segurar [E]` em faixa contínua) + gestão limpa por Talhão (clique com o mouse no talhão para escolher a cultura e acompanhar progresso), além de padronizar toda a interface econômica para **cédulas (`$`)**.

## 2. Fora de Escopo (Não fazer agora)
- Venda de colheitas na banca e flutuação de preços de mercado (pertence a `M1.3` / `M2.3`).
- Irrigadores automáticos, empregados e tratores/colheitadeiras (pertence à Fase 3).

## 3. Contrato de Dados (`src/data/crops/crop_catalog.ts`)
- `CropId`: `"wheat" | "corn" | "tomato"`.
- `CropDef`:
  - `id`, `name`, `seed_cost` (`$` por m²), `grow_seconds`, `water_duration_seconds`, `yield_per_tile`, `base_sell_price`, `color_mature`, `color_accent`.
- `FARMING_CONFIG`: `action_radius` (`1.85`), `action_interval_seconds` (`0.09`), `default_crop_id` (`"wheat"`).

## 4. Eventos (`EventBus`)
- **Existentes usados:** `crop_planted`, `crop_harvested`, `money_changed`, `inventory_changed`, `tile_updated`.
- Sem quebra de contratos existentes.

## 5. Comportamento e Regras de Negócio
1. **Agrupamento Automático em Talhões (`FieldZone`):**
   - Blocos contíguos (4-conectados) de células `farmland` no `WorldGrid` formam Talhões (`Talhão 1`, `Talhão 2`, ...), cada um com sua cultura atribuída (padrão inicial: `wheat`).
2. **Ação Fluida Contextual (`segurar [E]` caminhando sobre a lavoura):**
   - Prioridade automática na área ao redor do personagem:
     1. **Colher** plantas maduras (`stage === 3`) → adiciona ao inventário (`GameState`) e emite `crop_harvested`.
     2. **Regar** plantas secas (`water < 0.35`) → enche `water = 1.0` e escurece o solo.
     3. **Semear** células vazias com a cultura do talhão → debita `seed_cost` em `$` e inicia com solo seco (`water = 0`), emitindo `crop_planted`.
3. **Irrigação Obrigatória:**
   - Plantas só crescem enquanto `water > 0`. Ao secar, o crescimento pausa até o jogador regar novamente.
4. **Cédulas (`$`):**
   - Substitui moedas por ícone de cédula verde + `$` na HUD, placas `"À Venda"` e Modo Construção.

## 6. Parâmetros de Juice e Visual
- 4 estágios 3D em `InstancedMesh` (broto → jovem → alto → maduro vibrante por cultura) + overlay de solo úmido em `InstancedMesh`.
- *Pop* elástico ao semear, balanço sutil ao vento, partículas (terra, gotas azuis, frutos/grãos na colheita) e SFX procedurais dedicados.

## 7. Critérios de Aceite (Verificáveis)
- [x] 3 culturas configuradas em `src/data/crops/crop_catalog.ts` (`Trigo`, `Milho`, `Tomate`).
- [x] `FarmingSystem` roda em TS puro com testes Vitest cobrindo talhões, plantio, irrigação obrigatória, crescimento e colheita.
- [x] Solo reage visualmente ao ser regado e plantas evoluem em 4 estágios 3D via `InstancedMesh`.
- [x] Dinheiro exibido em cédulas (`$`) na HUD, placas 3D e Modo Construção.
- [x] `npm run typecheck`, `npm run test`, `npm run build` e validação visual do ciclo completo no navegador passam sem erros.
