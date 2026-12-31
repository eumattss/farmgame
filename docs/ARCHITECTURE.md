# Arquitetura do Projeto — Game Fazenda (Web 3D)

> Define fronteiras entre camadas, estrutura real de pastas, padrões adotados, escala do grid e contrato tipado do `EventBus`.

---

## 1. Visão em Camadas

A regra central é **separar Dados e Simulação da Apresentação 3D (Three.js) e da UI (React)**. A lógica de negócio roda sem DOM/WebGL, garantindo precisão fora da câmera e testes instantâneos no Vitest.

```mermaid
flowchart TD
    DATA["src/data/ (Catálogos readonly: Culturas, Prédios, Frota, Missões, Juice)"]
    CORE["src/core/ (TypeScript puro: EventBus, GameState, TimeSystem, GameContext)"]
    FEAT["src/features/ (Simulação & Orquestração: World, Farming, Workers, Vehicles, Economy, Player)"]
    VIS["src/visuals/ (Three.js Stylized PBR, InstancedMesh, VFX, Web Audio)"]
    UI["src/ui/ (React: HUD, Loja, Modais, Roletas Radiais, Joystick Mobile)"]

    DATA --> CORE
    DATA --> FEAT
    CORE --> FEAT
    FEAT --> VIS
    CORE -. "EventBus tipado" .-> UI
    FEAT -. "EventBus + Snapshots" .-> UI
```

### Regras de Dependência (Estritas)
- `src/data/` não depende de nenhuma camada (apenas tipos e constantes `Object.freeze`).
- `src/core/` depende apenas de `src/data/`. **Nunca** importa `three`, `react`, `window` ou DOM.
- `src/features/` concentra simulação (grid, lavouras, trabalhadores, veículos, tarefas, vendas) e o controlador de interação (`InteractionController`).
- `src/visuals/` renderiza o estado em Three.js (`GameWorldRenderer` + views dedicadas) e toca efeitos Web Audio (`SfxPlayer`).
- `src/ui/` (React) apenas consome snapshots / `EventBus` e invoca ações no `InteractionController` — nunca contém regras de negócio nem manipula cenas Three.js.

---

## 2. Mapa Real de Diretórios (`src/`)

- `src/core/` — `event_bus.ts`, `game_state.ts`, `time_system.ts`, `game_context.ts`
- `src/data/` — `game_config.ts`, `player_config.ts`, `world_grid_config.ts`, `buildings/`, `crops/`, `juice/`, `progression/`, `vehicles/`, `workers/`
- `src/features/`
  - `world/` — `world_grid.ts`, `grid_pathfinder.ts`, `grid_pointer.ts`, `interaction_controller.ts`
  - `farming/` — `farming_system.ts` (zonas contíguas, fases de campo, crescimento por irrigador, adubação 2×)
  - `workers/` — `worker_system.ts`, `worker_targets.ts` (FSM + A*, vínculo por galpão)
  - `vehicles/` — `vehicle_system.ts`, `vehicle_kinematics.ts` (frota do jogador, direção sensível à velocidade, hitboxes por implemento)
  - `economy/` — `market_sale_system.ts` (venda unificada + destaque semanal `+15%`)
  - `progression/` — `task_system.ts` (onboarding sequencial 8 passos + missões rotativas)
  - `player/` — `keyboard_input.ts` (teclado + joystick virtual), `player_kinematics.ts`, `camera_rig_math.ts`, `player_mesh.ts`, `player_tools.ts`
  - `dev/` — `sandbox_farm_preset.ts` (preset de teste rápido via botão DEV)
- `src/visuals/` — `game_world_renderer.ts`, `lighting/`, `materials/`, `vfx/`, `audio/`, `world/` (`grid_terrain_view.ts`, `farming_view.ts`, `west_river_view.ts`, `storage_buildings.ts`, `infra_buildings.ts`, `trade_silo_convoy.ts`, `vehicle_models.ts`, `vehicle_view.ts`, `worker_view.ts`, `cosmetic_props.ts`, `crop_geometries.ts`, `farm_environment.ts`, `farm_props.ts`, `grid_obstacles_view.ts`, `grid_props_factory.ts`)
- `src/ui/` — `HudOverlay.tsx`, `BuildShopPanel.tsx`, `BuildShopIcons.tsx`, `RadialActionWheel.tsx`, `VehicleRadialWheel.tsx`, `RoadsideStallModal.tsx`, `StorageModal.tsx`, `WorkersModal.tsx`, `FarmStatusModal.tsx`, `MicroTasksWidget.tsx`, `HudFeedbackLayer.tsx`, `VirtualJoystick.tsx`, `hud.css`

---

## 3. Contrato do `EventBus` (`src/core/event_bus.ts`)

| Evento | Payload (TypeScript) | Emissor Principal |
| :--- | :--- | :--- |
| `money_changed` | `{ balance: number; delta: number; reason: string }` | `GameState` |
| `inventory_changed` | `{ item_id: string; amount: number; delta: number }` | `GameState` |
| `crop_planted` | `{ grid_x: number; grid_z: number; crop_id: string }` | `FarmingSystem` |
| `crop_harvested` | `{ grid_x: number; grid_z: number; crop_id: string; yield_amount: number }` | `FarmingSystem` |
| `farmland_created` | `{ count: number }` | `WorldGrid` |
| `sprinkler_installed` | `{ count: number }` | `FarmingSystem` |
| `soil_prepared` | `{ gx: number; gz: number }` | `FarmingSystem` |
| `building_placed` | `{ grid_x: number; grid_z: number; building_id: string }` | `WorldGrid` |
| `land_plot_unlocked` | `{ plot_id: string }` | `WorldGrid` |
| `sale_completed` | `{ market_id: string; item_id: string; quantity: number; revenue: number }` | `MarketSaleSystem` |
| `xp_gained` | `{ amount: number; total_xp: number; level: number; source: string; world_x?: number; world_z?: number }` | `GameState` |
| `level_up` | `{ level: number; total_xp: number }` | `GameState` |
| `task_completed` | `{ task_id: string; reward_money: number; reward_xp: number }` | `TaskSystem` |
| `worker_hired` | `{ worker_id: string; role: string }` | `WorkerSystem` |
| `worker_fired` | `{ worker_id: string; role: string }` | `WorkerSystem` |
| `worker_action` | `{ worker_id: string; action: "prepare" \| "plant" \| "fertilize" \| "harvest" \| "deliver" \| "feed"; gx: number; gz: number; crop_id?: string }` | `WorkerSystem` / `VehicleSystem` |
| `vehicle_purchased` | `{ vehicle_id: string; kind: string }` | `VehicleSystem` |
| `implement_purchased` | `{ implement_id: string }` | `VehicleSystem` |
| `day_passed` | `{ day: number }` | `TimeSystem` |
| `time_updated` | `{ day: number; hour: number; minute: number; normalized_day: number; speed: number; paused: boolean }` | `TimeSystem` |
| `tile_updated` | `{ gx: number; gz: number }` | `WorldGrid` / `FarmingSystem` |
| `obstacle_hit` | `{ gx: number; gz: number; obstacle_id: string; remaining_hp: number; max_hp: number }` | `WorldGrid` |
| `obstacle_cleared` | `{ gx: number; gz: number; obstacle_id: string; reward_item: string; reward_amount: number }` | `WorldGrid` |

---

## 4. Padrão de Escala do Grid & Mundo Plano (`y = 0`)

Todo o mundo usa grid uniforme (`1 célula = 1 m`) sobre o plano `y = 0`:

| Elemento | Escala no Grid | Detalhes |
| :--- | :--- | :--- |
| **Mapa Total** | `7×4` lotes (`28` hectares = `7.168 m²`) | `col = -3..3`, `row = 0..3`; cerca externa em `x = -58..58`, `z = -58..8.65` (folga 2 m). |
| **Lote (`Plot`)** | `16×16` células (`256 m²`) | Lote central `(0,0)` inicial; demais desbloqueados por Título de Terra adjacente. |
| **Rio Oeste & Ponte** | Rio em `x = -61.5` (`largura 6,4 m`) | Substitui a cerca oeste; ponte de madeira sobre a estrada sul (`x = -65.5..-57.5`). |
| **Estrada Principal Sul** | `gz = 9..12` (`4 m` de largura) | Bônus de velocidade `1,38×`; trafegada pelo comboio de caminhões da Cooperativa. |
| **Silo da Cooperativa** | `6×4` (`origin -3, 13`) | Ponto fixo de venda ao sul da estrada principal. |
| **Silo da Fazenda** | `4×4` (`max_count: 1`) | Evolui do Nv. 1 ao Nv. 5 sem mudar footprint (`100 → 3.500 un`). |
| **Galpão de Trabalhadores** | `5×4` (`max_count: 3`) | 2 vagas de trabalhadores por galpão (máx. 6 trabalhadores). |
| **Garagem de Máquinas** | `7×5` (`max_count: 1`) | Abriga os 3 veículos do jogador (Carrinho de Golfe, Trator, Colheitadeira). |
| **Personagem / Trabalhador** | Raio `0,34 m` | Circula livremente em corredores de 1 célula. |

---

## 5. Performance WebGL & Entrada Unificada (Desktop + Mobile)

- **Terreno Plano + `InstancedMesh`:** Grama, lotes, lavouras, culturas e partículas usam `PlaneGeometry` com `polygonOffset` e `InstancedMesh` com `frustumCulled = false` (evitando desaparecimento fora da origem) e `MAX_INSTANCES = 8192`.
- **Auto-tuning Mobile:** Em dispositivos touch (`pointer: coarse`), `pixelRatio` é limitado a `1.25` e `shadowMap` a `512×512` (desktop: `1.5` e `1024×1024`).
- **Input Unificado:** `KeyboardInput` aceita teclado (`WASD`/Setas) e vetor analógico do `VirtualJoystick`; `GridPointer` unifica clique/arraste/scroll do mouse com toque, pinça (`2` dedos = zoom) e toque longo (`420 ms` = clique direito).

---

## 6. Qualidade e Testes

- **Vitest (`tests/`):** Testes de simulação pura cobrindo `EventBus`, `GameState`, `TimeSystem`, `WorldGrid`, `FarmingSystem`, `MarketSaleSystem`, `TaskSystem`, `WorkerSystem`, `VehicleSystem` e `PlayerKinematics`.
- **Portão de Entrega:** `npm run typecheck` (`strict: true`, zero `any`), `npm run test`, `npm run build` e `node tools/balance_economy.mjs`.
