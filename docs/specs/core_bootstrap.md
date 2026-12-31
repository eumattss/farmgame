# Mini-Spec: Bootstrap Web 3D e Núcleos Base (`core_bootstrap`)

- **Marco relacionado (`docs/PROGRESS.json`):** `M0.2`
- **Status:** `Implementada`
- **Escopo de pastas:** raiz (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`), `src/core/`, `src/data/`, `src/ui/`, `tests/`

---

## 1. Objetivo
Inicializar a base técnica do projeto Web 3D (**Three.js + TypeScript estrito + Vite + React UI + Vitest**) e entregar os três núcleos desacoplados da simulação (`EventBus`, `GameState` e `TimeSystem`), conectados a um shell web mínimo (canvas Three.js + HUD React) que valida o fluxo completo ponta a ponta.

## 2. Fora de Escopo (Não fazer agora)
- Controle de personagem 3D e câmera top-down final (pertence a `M1.1`).
- Ciclo completo de plantio/colheita (pertence a `M1.2`).
- Shaders avançados de vento/rim-light e partículas (pertence a `M1.1`/`M1.2`).

## 3. Contrato de Dados (`src/data/`)
- `src/data/game_config.ts`:
  - `GameConfig`:
    - `starting_money: number` (ex.: `250`)
    - `starting_plot_ids: readonly string[]` (ex.: `["plot_center"]`)
    - `day_duration_seconds: number` (duração real de 1 dia de jogo em velocidade `1x`, ex.: `180`)
    - `day_start_hour: number` (ex.: `6`)
    - `fixed_step_seconds: number` (ex.: `1 / 30`)
    - `allowed_speeds: readonly number[]` (ex.: `[1, 2, 3]`)

## 4. Eventos / Sinais (`EventBus`)
Contrato tipado em `src/core/event_bus.ts` seguindo `docs/ARCHITECTURE.md`:
- **Emite:**
  - `money_changed`: `{ balance: number; delta: number; reason: string }`
  - `inventory_changed`: `{ item_id: string; amount: number; delta: number }`
  - `land_plot_unlocked`: `{ plot_id: string }`
  - `day_passed`: `{ day: number }`
  - `time_updated`: `{ day: number; hour: number; minute: number; normalized_day: number; speed: number; paused: boolean }`
- **Escuta:**
  - `HudOverlay` (React em `src/ui/`) assina `money_changed` e `time_updated`, sem importar lógica interna de simulação.

## 5. Comportamento e Regras de Negócio
1. **`EventBus`:**
   - Permite `on(event, listener)` retornando função `unsubscribe()`, `once(event, listener)` e `emit(event, payload)`.
   - Remoção de listener durante emissão não quebra a iteração.
2. **`GameState`:**
   - Inicializa com `GameConfig` (saldo inicial, inventário vazio, lotes iniciais desbloqueados).
   - `add_money(amount, reason)` e `spend_money(amount, reason)`:
     - Não aceita valores negativos ou não-finitos (lança erro explícito).
     - `spend_money` retorna `false` se saldo insuficiente (sem alterar estado nem emitir evento).
   - `add_item(item_id, amount)` e `remove_item(item_id, amount)`:
     - Valida quantidade positiva; `remove_item` retorna `false` se não houver saldo suficiente.
   - `unlock_plot(plot_id)` retorna `false` se já estiver desbloqueado.
   - `to_snapshot()` retorna cópia serializável segura (sem expor mutação interna).
3. **`TimeSystem`:**
   - Avança o tempo do dia via `tick(delta_seconds)` respeitando `paused` e `speed`.
   - Ao completar 24h (1 ciclo completo), incrementa `day`, reseta o relógio para o início do dia e emite `day_passed`.
   - Suporta `set_paused(bool)` e `set_speed(speed)` restrito a velocidades válidas.
4. **Shell Web Mínimo (`src/main.tsx` + `src/core/game_context.ts` + `src/ui/HudOverlay.tsx`):**
   - Monta um canvas Three.js limpo (céu suave + luz direcional + chão verde provisório + resize responsivo) rodando com *fixed timestep* alimentando `TimeSystem`.
   - Monta a HUD mínima em React exibindo Dia, Hora, Saldo e controles de Pausa / Velocidade (`1x`, `2x`, `3x`) comunicando via `GameContext` e `EventBus`.

## 6. Parâmetros de Juice e Visual
- Apenas paleta inicial agradável de céu diurno e tipografia legível na HUD mínima (polimento Stylized PBR completo entra em `M1.1`).

## 7. Critérios de Aceite (Verificáveis)
- [x] `src/core/` não possui nenhum import de `three`, `react` ou APIs do navegador.
- [x] Todos os arquivos em `src/` possuem tipagem estrita e menos de ~200 linhas.
- [x] Testes unitários no Vitest cobrem `EventBus`, `GameState` e `TimeSystem` (fluxo feliz e casos de borda).
- [x] `npm run typecheck`, `npm run test` e `npm run build` executam com código de saída 0.
- [x] Aplicação abre no navegador com canvas 3D + HUD React funcional sem erros no console.
