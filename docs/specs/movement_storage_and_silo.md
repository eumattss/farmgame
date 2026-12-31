# Mini-Spec: Movimentação Controlada, Limite de Estoque e Silo (`movement_storage_and_silo`)

- **Marco relacionado (`docs/PROGRESS.json`):** `M2.1` (fundação de construções e armazenamento) + polimento de `M1.1`/`M1.2`
- **Status:** `Implementada`
- **Escopo de pastas:** `src/core/`, `src/data/`, `src/data/buildings/`, `src/features/world/`, `src/features/farming/`, `src/visuals/world/`, `src/ui/`, `tests/`

---

## 1. Objetivo
Tornar a movimentação do fazendeiro mais controlada e precisa ao operar blocos `1×1`, introduzir **capacidade limitada de armazenamento de colheita** e estruturar o **sistema modular de construções no grid**, inaugurado pelo **Silo de Grãos (`3×3`)** que amplia o estoque da fazenda.

## 2. Fora de Escopo (Não fazer agora)
- Venda na Banca da Estrada (pertence a `M1.3`).
- Celeiro, garagem de máquinas e processadores (usarão este mesmo catálogo na sequência).

## 3. Contrato de Dados
- `src/data/game_config.ts`: `base_storage_capacity: 30`.
- `src/data/player_config.ts`: `max_speed: 3.6`, `sprint_multiplier: 1.48`, `work_speed_multiplier: 0.82`, `acceleration: 18`, `deceleration: 22`, `turn_speed: 12`.
- `src/data/buildings/building_catalog.ts`:
  - `BuildingId = "silo"`
  - `BuildingDef`: `id`, `name`, `width`, `height`, `cost`, `storage_bonus`, `refund_ratio`.
  - `silo`: `3×3`, `$ 120`, `+120` de estoque, reembolso `50%` ao demolir.

## 4. Eventos (`EventBus`)
- Usa os contratos já documentados: `building_placed`, `money_changed`, `inventory_changed`, `tile_updated`.

## 5. Comportamento e Regras de Negócio
1. **Movimentação Controlada:** Velocidade base reduzida para caminhada natural e precisa sobre blocos `1×1`, com desaceleração firme e cadência de trabalho suave quando há ferramenta engatada sobre um Campo.
2. **Limite de Estoque:**
   - Capacidade total = `base_storage_capacity (30)` + soma de `storage_bonus` dos prédios construídos.
   - `GameState` expõe `get_storage_capacity()`, `get_total_stored_items()`, `can_store(amount)` e `set_storage_capacity(cap)`.
   - Ao colher (`4 Colher`), se não houver espaço, a planta madura **permanece intacta** e retorna `{ storage_full: true }`, exibindo aviso claro na HUD.
3. **Construções no Grid (`Silo 3×3`):**
   - No Modo Construção (`B`), ferramenta **`[2] Silo 3×3 ($ 120)`** exibe preview `3×3` verde/vermelho sobre área `grass` livre dentro de lotes desbloqueados.
   - Construir debita `$ 120`, ocupa as `3×3` células (com colisão física), amplia o limite de estoque (`30 → 150`) e renderiza o Silo 3D estilizado.
   - `[3] Limpar / Remover` permite demolir um Silo (reembolsando 50%) caso o estoque atual ainda caiba sem ele.
   - Botão direito em um Silo no Modo Jogar mostra um mini-card de status ancorado em 3D (`Silo de Grãos · +120 estoque`).

## 6. Critérios de Aceite
- [x] Personagem anda com velocidade controlada (`3.6 m/s`) e parada precisa.
- [x] Colheita respeita limite de armazenamento (`30` base) sem destruir a planta quando cheio.
- [x] Silo `3×3` construível no Modo Construção amplia capacidade (`+120`) e bloqueia fisicamente sua área.
- [x] Testes Vitest cobrem limite de estoque, construção/ampliação e remoção de Silo.
- [x] `npm run typecheck`, `npm run test`, `npm run build` e validação visual no navegador passam sem erros.
