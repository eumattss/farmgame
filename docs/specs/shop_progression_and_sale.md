# Mini-Spec: Loja Larga, 4 Estoques, XP/Níveis e Venda na Banca (`shop_progression_and_sale`)

- **Marcos relacionados (`docs/PROGRESS.json`):** `M1.3` (venda de colheita) + expansão de `M2.1` (4 silos, loja categorizada e progressão por XP/nível)
- **Status:** `Implementada`
- **Escopo de pastas:** `src/core/`, `src/data/`, `src/features/economy/`, `src/features/world/`, `src/features/farming/`, `src/visuals/world/`, `src/ui/`, `tests/`

---

## 1. Objetivo
Estruturar a progressão tycoon da fazenda com **XP e Níveis**, **4 escalas de armazenamento** (incluindo baia/corredor para caminhão nos silos maiores), **venda de colheitas na Banca da Estrada** e uma **Loja de Construção ampla** com botão `×` na borda, categorias `Lavoura`, `Sementes`, `Armazenamento`, `Máquinas` e `Implementos`, além de um botão **Limpar / Demolir** separado com confirmação de segurança para construções grandes.

## 2. Fora de Escopo (Não fazer agora)
- Operação física/IA de caminhões, tratores e implementos (ficam visíveis na loja nas abas `Máquinas` e `Implementos` como prévia `Em breve` para comunicação de escala).
- Múltiplos mercados com variação diária de preço (`M2.3`).

## 3. Contrato de Dados (`src/data/`)
- `src/data/progression/progression_config.ts`:
  - `LEVEL_THRESHOLDS`: `[0, 80, 200, 380, 620, 950, 1400]` (Níveis 1–7).
  - `OBSTACLE_XP_REWARDS`: `bush: 8`, `stump: 10`, `rock: 15`, `tree_oak: 20`, `tree_pine: 20`.
  - `CROP_SELL_XP_REWARDS`: `wheat: 4`, `corn: 7`, `tomato: 11`.
- `src/data/crops/crop_catalog.ts`:
  - `unlock_level`: `wheat` (Nv. 1), `corn` (Nv. 2), `tomato` (Nv. 3). Sementes desbloqueadas continuam com compra automática em `$` ao semear.
- `src/data/buildings/building_catalog.ts`:
  - `PlaceableBuildingId = "grain_bin" | "silo_small" | "silo_medium" | "silo_industrial"`
  - `grain_bin`: `Caixa de Grãos`, `2×2`, `$ 45`, `+50` estoque, Nv. 1, sem confirmação de demolição.
  - `silo_small`: `Silo Pequeno`, `3×3`, `$ 120`, `+140` estoque, Nv. 1, exige confirmação de demolição.
  - `silo_medium`: `Silo Médio`, `4×4`, `$ 280`, `+360` estoque, Nv. 2, baia de caminhão, exige confirmação.
  - `silo_industrial`: `Silo Industrial`, `4×6`, `$ 560`, `+900` estoque, Nv. 4, corredor de caminhão, exige confirmação.
- `src/data/buildings/build_shop_catalog.ts`:
  - Categorias: `fields` (`Lavoura`), `seeds` (`Sementes`), `storage` (`Armazenamento`), `machines` (`Máquinas`), `implements` (`Implementos`).

## 4. Eventos (`EventBus`)
- `xp_gained: { amount: number; total_xp: number; level: number; source: string }`
- `level_up: { level: number; total_xp: number }`
- `crop_sold: { item_id: string; quantity: number; revenue: number; xp_gained: number }`

## 5. Comportamento e Regras de Negócio
1. **XP e Níveis:**
   - Remover qualquer obstáculo/entulho (no machado ou no modo Limpar/Demolir) concede XP imediato conforme o tipo.
   - Vender colheita na Banca da Estrada concede `$` e `XP` proporcional à quantidade e cultura vendida.
   - Ao atingir o limiar do próximo nível, o nível sobe, dispara toast + SFX e desbloqueia automaticamente sementes/estruturas daquele nível.
2. **Venda na Banca da Estrada (`M1.3`):**
   - Clicar (ou botão direito) na Banca da Estrada no Modo Jogar (ou apertar `E` próximo a ela) abre o painel limpo de venda mostrando itens estocados, valor unitário, XP unitário, `Vender` individual e `Vender Tudo`.
3. **Loja Larga & Botão `×`:**
   - Card amplo (`~880px`) com **botão `×` na borda superior direita** (removendo o botão `Concluir (Esc)` do canto).
   - Na aba `Sementes`, itens desbloqueados permitem clicar para equipar imediatamente na Roleta de Semear; itens acima do nível atual exibem cadeado `Nível X`.
4. **Botão `Demolir` Separado & Confirmação:**
   - Botão dedicado no canto inferior direito ao lado da `Loja` (ativa modo Limpar/Demolir sem abrir a loja).
   - Ao clicar em um prédio com `requires_demolish_confirm = true` (`silo_small`, `silo_medium`, `silo_industrial`), abre modal de confirmação com valor de reembolso (`50%`) antes de demolir.

## 6. Critérios de Aceite
- [x] `GameState` controla XP e níveis com testes Vitest cobrindo entulho removido, venda de colheita e level-up.
- [x] Os 4 estoques (`2×2`, `3×3`, `4×4` com baia de caminhão, `4×6` com corredor de caminhão) possuem modelo 3D, prévia 3D fantasma, bloqueio por nível e expansão de estoque.
- [x] Loja larga abre pelo ícone no canto com `×` na borda, 5 categorias (`Lavoura`, `Sementes`, `Armazenamento`, `Máquinas`, `Implementos`) e sem botão `Concluir (Esc)`.
- [x] Botão `Demolir` separado abre confirmação antes de vender prédios grandes.
- [x] Venda na Banca da Estrada credita `$` e `XP` e libera espaço no estoque.
- [x] `npm run typecheck`, `npm run test`, `npm run build` e validação visual no navegador passam sem erros.
