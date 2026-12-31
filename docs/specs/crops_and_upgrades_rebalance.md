# Mini-Spec: 4 Culturas Realistas e Rebalanceamento de Melhorias (`crops_and_upgrades_rebalance`)

- **Marcos relacionados (`docs/PROGRESS.json`):** Refinamento de `M1.2`, `M1.3` e `M3.2`
- **Status:** `Implementada`
- **Escopo de pastas:** `src/data/`, `src/features/farming/`, `src/visuals/world/`, `src/ui/`, `tests/`

---

## 1. Objetivo
Substituir o cone genérico de plantação por **4 culturas com progressão clara (`Alface → Milho → Trigo → Soja`)**, tempos de crescimento coerentes com o relógio `1 min = 1 seg real`, **modelos 3D próprios em 4 estágios** e melhorias de campo com papéis realmente distintos que não competem com o multiplicador de tempo (`2×`/`3×`).

## 2. Contrato de Dados (`src/data/`)
- `src/data/crops/crop_catalog.ts`:
  - `CropId = "lettuce" | "corn" | "wheat" | "soy"`
  - `lettuce` (**Alface**, Nv. 1): semente `$ 2`, crescimento `90s` (`1h30`), água `55s`, venda `$ 7` (`+4 XP`).
  - `corn` (**Milho**, Nv. 2): semente `$ 5`, crescimento `180s` (`3h00`), água `75s`, venda `$ 16` (`+7 XP`).
  - `wheat` (**Trigo**, Nv. 3): semente `$ 8`, crescimento `270s` (`4h30`), água `95s`, venda `$ 28` (`+11 XP`).
  - `soy` (**Soja**, Nv. 4): semente `$ 14`, crescimento `360s` (`6h00`), água `115s`, venda `$ 52` (`+16 XP`).
- `src/data/crops/field_upgrades_catalog.ts`:
  - `sprinkler_1` (**Irrigador Nv. 1**, `$ 6 / m²`, Nv. 1): irrigação automática contínua (elimina rega manual).
  - `sprinkler_2` (**Irrigador Nv. 2**, `$ 20 / m²` ou `$ 14 / m²` upgrade, Nv. 3): irrigação automática + **solo permanece arado após colheita** (elimina `1 Preparar`) + **`+35%` velocidade de crescimento**.
  - `fertilizer` (**Adubo Orgânico**, `$ 4 / m²` plantado, Nv. 1): **dobra o rendimento da colheita (`2×` unidades colhidas por m²)** na safra atual.

## 3. Critérios de Aceite
- [x] `Alface → Milho → Trigo → Soja` aparecem na aba `Sementes`, na Roleta e no modal `Vender Produção` com ícones próprios.
- [x] Cada cultura renderiza geometria 3D distinta em 4 estágios realistas via `InstancedMesh` mantendo alta performance.
- [x] Adubo dobra o rendimento da colheita (`1 → 2` unidades por bloco) respeitando o limite de estoque.
- [x] Irrigador Nv. 2 preserva o solo como `farmland` após a colheita (sem precisar arar de novo) e acelera em `+35%`.
- [x] `npm run typecheck`, `npm run test`, `npm run build` e validação visual no navegador passam sem erros.
