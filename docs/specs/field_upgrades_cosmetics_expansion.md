# Mini-Spec: Lavoura 5×5, Melhorias de Campo, Cosméticos e 54 Lotes (`field_upgrades_cosmetics_expansion`)

- **Marcos relacionados (`docs/PROGRESS.json`):** Expansão de `M1.2`, `M2.1`, `M2.2` e fundação de `M3.2` (irrigação automática)
- **Status:** `Implementada`
- **Escopo de pastas:** `src/data/`, `src/features/farming/`, `src/features/world/`, `src/visuals/world/`, `src/ui/`, `tests/`

---

## 1. Objetivo
Ajustar o talhão inicial para `5×5` (`25 m²`), expandir o mapa em `+3` linhas de lotes para cada lado (`9×6 = 54` hectares `16×16`), introduzir **melhorias arrastáveis de campo** (`Irrigador Nv. 1`, `Irrigador Nv. 2` e `Adubo` com custo por m² plantado) na categoria `Lavoura`, e adicionar a categoria **`Fazenda`** na Loja com itens cosméticos 3D posicionáveis no grid.

## 2. Contrato de Dados (`src/data/`)
- `src/data/world_grid_config.ts`:
  - `INITIAL_FARMLAND_RECT`: `min_x: -3, max_x: 1, min_z: -3, max_z: 1` (`5×5 = 25 m²`).
  - `PLOT_CATALOG`: grade `9×6` (`54` lotes `16×16` cobrindo `x = -72..71`, `z = -88..7`) acima da estrada principal horizontal (`z = 9..12`).
- `src/data/crops/field_upgrades_catalog.ts`:
  - `sprinkler_1`: `Irrigador Nv. 1`, `$ 8 / m²`, Nv. 1, irrigação automática contínua.
  - `sprinkler_2`: `Irrigador Nv. 2`, `$ 18 / m²` (`$ 10 / m²` ao melhorar Nv. 1), Nv. 2, irrigação automática + `+25%` velocidade de crescimento.
  - `fertilizer`: `Adubo`, `$ 4 / m²` plantado, Nv. 1, `+60%` velocidade de crescimento na safra atual (consumido ao colher).
- `src/data/buildings/building_catalog.ts`:
  - Novos cosméticos (`category: "farm"`): `flower_bed` (`1×1`, `$ 15`, Nv. 1), `garden_lamp` (`1×1`, `$ 25`, Nv. 1), `wood_bench` (`2×1`, `$ 35`, Nv. 1) e `rustic_well` (`2×2`, `$ 75`, Nv. 2).

## 3. Comportamento e Regras de Negócio
1. **Melhorias arrastáveis na categoria `Lavoura`:**
   - Selecionar `Irrigador Nv. 1`, `Irrigador Nv. 2` ou `Adubo` minimiza a loja e permite **clicar e arrastar um retângulo sobre o campo** com preview verde/vermelho e resumo de área/custo em tempo real.
   - `Irrigador Nv. 1/2` aplica em células de campo (`farmland` ou `farmland_raw`) que ainda não possuam nível igual/superior. Mantém a água das plantas em `1` automaticamente a cada tick.
   - `Adubo` aplica exclusivamente em células **com cultura plantada ainda não madura e não adubada**, cobrando `$ 4` por m² plantado válido.
2. **Categoria `Fazenda` (Cosméticos):**
   - Aba estilo pasta `Fazenda` na Loja (altura fixa preservada).
   - Posiciona itens decorativos 3D com prévia fantasma 3D no grid; demolição reembolsa `50%` sem modal de confirmação.

## 4. Critérios de Aceite
- [x] Talhão inicial possui exatamente `25` células (`5×5`).
- [x] Mapa contém `54` lotes `16×16` (`9` colunas × `6` fileiras) com performance estável.
- [x] Irrigador Nv. 1, Irrigador Nv. 2 e Adubo funcionam por clique-e-arrasta com testes unitários cobrindo rega automática, bônus de velocidade e cobrança por m² plantado.
- [x] Categoria `Fazenda` na Loja permite construir e demolir os 4 cosméticos 3D com prévia fantasma.
- [x] `npm run typecheck`, `npm run test`, `npm run build` e validação visual no navegador passam sem erros.
