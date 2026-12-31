# Mini-Spec: Fazenda Cercada, Campos Produtivos, Estradas Contínuas e Modo Construção (`world_grid_and_land`)

- **Marco relacionado (`docs/PROGRESS.json`):** `M1.1B`
- **Status:** `Implementada`
- **Escopo de pastas:** `src/data/`, `src/features/world/`, `src/features/player/`, `src/visuals/world/`, `src/visuals/vfx/`, `src/visuals/audio/`, `src/ui/`, `tests/`

---

## 1. Objetivo
Unificar o mundo sobre um grid lógico invisível (`WorldGrid`) com apresentação natural de diorama: limites da fazenda marcados por **cerca perimetral dinâmica**, **estradas contínuas sem divisões de tiles**, **Campos Produtivos `3×2`** em vez de chão quadriculado, economia limpa baseada apenas em **moedas** (sem madeira/pedra), separação clara entre **Modo Jogar** e **Modo Construção (`B`)**, e **HUD minimalista** sem empilhamento de menus.

## 2. Fora de Escopo (Não fazer agora)
- Plantar, regar, crescer e colher culturas nos Campos Produtivos (pertence a `M1.2`).
- Venda de colheitas na banca e compra de sementes (pertence a `M1.3`).
- Prédios extras como silos, celeiros e processadores (pertence a `M2.1`).

## 3. Contrato de Dados (`src/data/world_grid_config.ts`)
- `PlotDef`: lotes compráveis com nome, origem `(origin_x, origin_z)`, tamanho (`10×10`), custo em moedas e densidade de vegetação natural.
- `FarmFieldDef`: Campo Produtivo `3×2`, custo em moedas (`40`).
- `RoadDef`: estrada rural contínua, custo em moedas (`5`) e multiplicador de velocidade (`1.28`).
- `ObstacleDef`: obstáculos naturais (`tree_oak`, `tree_pine`, `rock`, `bush`, `stump`) com `max_hp`, `clear_fee` (taxa para limpeza rápida no Modo Construção) e colisão — sem drops de madeira/pedra.
- `BuildingFootprintDef`: casa (`6×4`) e banca (`2×3`) alinhadas ao grid.

## 4. Eventos (`EventBus`)
- Usa `money_changed`, `land_plot_unlocked`, `tile_updated`, `obstacle_hit`, `obstacle_cleared` (aditivos e compatíveis).

## 5. Comportamento e Regras de Negócio
1. **Cerca Perimetral Dinâmica:**
   - Calcula automaticamente todas as arestas externas dos lotes desbloqueados (deixando o portão leste aberto para a estrada principal).
   - Bloqueia fisicamente a saída para terrenos não comprados; ao comprar um lote vizinho, a cerca da divisa desaparece e contorna o novo perímetro unificado.
2. **Modo Jogar (Padrão):**
   - Sem linhas de grid no chão e sem seletor de tile.
   - Interação contextual direta via `[E]` com o alvo mais próximo à frente do personagem (obstáculo natural dentro da fazenda para limpar de graça, placa "À Venda" na divisa do lote vizinho, banca ou campo produtivo), com destaque visual orgânico no objeto.
3. **Modo Construção (`B`):**
   - Câmera realiza zoom-out estratégico suave e exibe grade guia translúcida apenas nos lotes desbloqueados.
   - Mouse posiciona preview 3D fantasma (verde válido / vermelho inválido) para: **Campo Produtivo (`3×2`)**, **Estrada contínua**, **Limpar / Remover** e clique direto em lotes bloqueados para comprar.
4. **HUD Minimalista:**
   - Modo Jogar exibe apenas Relógio (topo esquerdo), Moedas (topo direito; FPS oculto por padrão, `F3` alterna), botão `Construir (B)` (inferior direito) e no máximo 1 prompt contextual ou 1 card aberto por vez.

## 7. Critérios de Aceite (Verificáveis)
- [x] Economia 100% em moedas (zero contadores/drops de madeira ou pedra).
- [x] Cerca contorna o perímetro da fazenda e expande automaticamente ao comprar um lote.
- [x] Modo Jogar sem grid no chão e sem seletor de tile; interação `[E]` funciona por proximidade com destaque no alvo.
- [x] Modo Construção (`B`) exibe grade guia + preview fantasma para Campos Produtivos `3×2`, estradas contínuas sem divisões e limpeza/remoção.
- [x] HUD limpa sem empilhamento nem sobreposição em `1280×800`, mantendo 60/75+ FPS.
- [x] `npm run typecheck`, `npm run test` e `npm run build` passam sem erros.
