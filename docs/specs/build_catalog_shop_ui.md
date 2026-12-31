# Mini-Spec: Loja de Construção com Categorias, Cards e Prévia 3D (`build_catalog_shop_ui`)

- **Marco relacionado (`docs/PROGRESS.json`):** `M2.1` (polimento de UX e escalabilidade do catálogo de construções)
- **Status:** `Implementada`
- **Escopo de pastas:** `src/data/buildings/`, `src/features/world/`, `src/visuals/world/`, `src/ui/`, `tests/`

---

## 1. Objetivo
Substituir a barra simples do Modo Construção por uma **Loja de Construção** estilizada e escalável: ícone de loja dedicado no canto inferior direito, painel em **cards organizados por categorias**, ícones vetoriais próprios para cada estrutura e **prévia 3D fantasma** do prédio diretamente sobre o grid antes da confirmação.

## 2. Fora de Escopo (Não fazer agora)
- Rotação 90° de construções assimétricas (fica para expansão futura do catálogo).
- Desbloqueio funcional dos itens da aba `Automação` (exibidos apenas como prévia `Em breve` para comunicar progressão tycoon).

## 3. Contrato de Dados (`src/data/buildings/`)
- `src/data/buildings/building_catalog.ts`:
  - `PlaceableBuildingId = "silo" | "barn"`
  - `PlaceableBuildingDef`: `id`, `name`, `short_label`, `description`, `width`, `height`, `cost`, `storage_bonus`, `refund_ratio`.
  - Entradas:
    - `silo`: `Silo de Grãos`, `3×3`, `$ 120`, `+120` estoque, reembolso `50%`.
    - `barn`: `Celeiro de Grãos`, `4×3`, `$ 240`, `+300` estoque, reembolso `50%`.
- `src/data/buildings/build_shop_catalog.ts`:
  - `BuildShopCategoryId = "fields" | "storage" | "terrain" | "automation"`
  - `BuildShopCategoryDef`: `id`, `label`.
  - `BuildShopItemDef`:
    - `id`, `category`, `title`, `description`, `size_label`, `effect_label`, `cost`, `cost_label`, `shortcut_key?`, `icon_id`
    - `action`: `{ kind: "farmland" } | { kind: "building"; building_id: PlaceableBuildingId } | { kind: "clear" } | { kind: "coming_soon" }`

## 4. Eventos / Sinais (`EventBus` e UI local)
- Reutiliza os contratos existentes do `EventBus` (`building_placed`, `money_changed`, `tile_updated`) sem alterações de contrato.
- `InteractionController` expõe no `InteractionUiSnapshot`:
  - `build_tool`: `{ kind: "farmland" } | { kind: "building"; building_id: PlaceableBuildingId } | { kind: "clear" }`
  - `shop_drawer_open: boolean` (controla abertura/minimização do painel de cards durante o posicionamento).

## 5. Comportamento e Regras de Negócio
1. **Botão de Loja no Canto Inferior Direito:**
   - No Modo Jogar exibe um botão estilizado com ícone de loja/construção + badge de atalho `B`.
   - Clicar ou pressionar `B` ativa o Modo Construção com a grade guia ligada e a gaveta da loja aberta.
2. **Catálogo por Categorias & Cards:**
   - Categorias: **Lavoura** (`Novo Campo`), **Armazenamento** (`Silo de Grãos 3×3`, `Celeiro de Grãos 4×3`), **Terreno** (`Limpar / Demolir`) e **Automação** (`Irrigador 3×3` e `Garagem de Trator` marcados como `Em breve`).
   - Cada card mostra ilustração vetorial estilizada, nome, dimensões, efeito, descrição curta e preço em cédula `$` (destacando saldo insuficiente quando aplicável).
   - Clicar em um card disponível ativa a ferramenta e **minimiza suavemente a gaveta** para uma pílula compacta na base (`Catálogo` + ferramenta ativa + dica), liberando 100% do terreno para posicionar.
3. **Prévia 3D Fantasma no Grid:**
   - Ao posicionar `silo` ou `barn`, `GridTerrainView` exibe a base no grid + o **modelo 3D semitransparente** da construção escolhida (verde quando o posicionamento é válido; vermelho quando bloqueado, ocupado ou sem saldo).
4. **Fechamento e Atalhos:**
   - Botão direito durante posicionamento sai do Modo Construção (ou cancela arraste de campo).
   - `Esc` fecha a gaveta se aberta ou sai do Modo Construção.
   - Teclas `1–4` no Modo Construção selecionam rapidamente `Novo Campo`, `Silo 3×3`, `Celeiro 4×3` e `Limpar / Demolir`.

## 6. Parâmetros de Juice e Visual
- Sem `backdrop-filter: blur` sobre o WebGL para preservar 75+ FPS.
- Geometrias e materiais compartilhados em `farm_props.ts` para `create_grain_silo()` e `create_grain_barn()`.
- Pulso sutil de opacidade na prévia fantasma 3D (`0.40 ± 0.08`) e partículas + SFX ao construir.

## 7. Critérios de Aceite (Verificáveis)
- [x] Mini-spec documentada em `docs/specs/build_catalog_shop_ui.md`.
- [x] Botão estilizado com ícone de loja no canto inferior direito abre o catálogo de construção com abas de categorias e cards com ícones/preços/efeitos.
- [x] Selecionar `Silo de Grãos` ou `Celeiro de Grãos` exibe prévia 3D fantasma verde/vermelha alinhada ao grid e constrói com expansão de estoque (`+120` / `+300`) e colisão física.
- [x] Testes Vitest cobrem `silo`, `barn` e integridade do catálogo da loja.
- [x] `npm run typecheck`, `npm run test`, `npm run build` e verificação visual no navegador passam sem erros.
