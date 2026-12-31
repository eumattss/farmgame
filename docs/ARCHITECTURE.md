# Arquitetura do Projeto — Game Fazenda (Web 3D)

> Define as fronteiras entre módulos, padrões obrigatórios e contratos de comunicação para **Three.js + TypeScript + Vite + React (UI) + Vitest**.

---

## 1. Visão em Camadas

A regra central é **separar dados e simulação da apresentação 3D (Three.js) e da interface (React)**. Isso garante que plantações cresçam, empregados trabalhem e mercados oscilem com precisão (inclusive fora da câmera) e permite testes automatizados em milissegundos no Vitest.

```mermaid
flowchart TD
    DATA["src/data/ (Catálogos tipados: Culturas, Mercados, Construções, Juice)"]
    CORE["src/core/ (TypeScript puro: EventBus, GameState, TimeSystem, EconomySim)"]
    FEAT["src/features/ (Three.js + Gameplay: Player, Farming, Building, Automation, Markets)"]
    VIS["src/visuals/ (Shaders GLSL, Iluminação Stylized PBR, VFX, InstancedMesh)"]
    UI["src/ui/ (React: HUD, Menus, Painéis de Mercado e Gestão)"]

    DATA --> CORE
    DATA --> FEAT
    CORE --> FEAT
    FEAT --> VIS
    CORE -. "EventBus tipado" .-> UI
    FEAT -. "EventBus tipado" .-> UI
```

### Regras de Dependência (Estritas)
- `src/data/` não depende de ninguém (apenas tipos e definições imutáveis de dados).
- `src/core/` depende apenas de `src/data/`. **Nunca** importa `three`, `react`, `window` ou DOM.
- `src/features/` orquestra simulação + cena 3D (Three.js); features irmãs comunicam-se via `EventBus` ou injeção explícita.
- `src/ui/` (React) apenas **assina** eventos do `EventBus` e dispara comandos de intenção — nunca contém regras de negócio da fazenda nem acessa malhas 3D diretamente.

---

## 2. Padrões de Projeto Adotados

| Padrão | Onde Usar | Como Aplicar |
| :--- | :--- | :--- |
| **Data-Driven / Flyweight** | Culturas, construções, mercados, empregados, máquinas, juice | Catálogos `readonly` tipados (`CropData`, `BuildingData`, `MarketData`, `JuiceSettings`) compartilhados por referência. |
| **Composition (Componentes)** | Personagem, empregados, máquinas, canteiros | Módulos pequenos com responsabilidade única (`MovementComponent`, `InventoryStore`, `InteractableTarget`). |
| **Observer (EventBus Tipado)** | Comunicação entre simulação, 3D, áudio e React UI | Mapa de eventos TypeScript (`GameEventMap`) com assinatura/desinscrição segura (`on` retorna função `unsubscribe`). |
| **Fixed Timestep Loop** | Motor principal (`GameLoop`) | Simulação avança em passo fixo (ex.: `1/30s` ou `1/60s`) desacoplado do FPS do monitor; renderização interpola visualmente. |
| **Finite State Machine (FSM)** | IA de empregados e máquinas autônomas | Estados pequenos e puros (`Idle`, `MoveToTarget`, `Work`, `Deliver`) com transições explícitas. |
| **Instancing (`InstancedMesh`)** | Plantações, solo arado, partículas, cercas | Reduz *draw calls* no WebGL para manter 60 FPS estáveis no navegador mesmo em fazendas grandes. |

---

## 3. Serviços Centrais (`src/core/`)

Evitar singletons implícitos escondidos. Os serviços centrais são instanciados no bootstrap (`GameContext`) e injetados nas features e no provedor da UI:

1. `EventBus` — Barramento central tipado de eventos.
2. `GameState` — Estado serializável da fazenda (saldo, inventário, lotes desbloqueados, dia atual, custos operacionais).
3. `TimeSystem` — Relógio da simulação (tempo do dia, avanço de dia, pausa e multiplicador de velocidade `1x/2x/3x`).
4. `AudioManager` (camada Web Audio fora de `core/`) — Pool de SFX com variação de pitch.

---

## 4. Contrato Inicial do `EventBus` (`GameEventMap`)

Todos os nomes e payloads abaixo servem como contrato tipado entre módulos:

| Evento | Payload (TypeScript) | Quem Emite | Quem Escuta |
| :--- | :--- | :--- | :--- |
| `money_changed` | `{ balance: number; delta: number; reason: string }` | `GameState` / `EconomySim` | `HUD`, `ShopUI`, `Audio` |
| `inventory_changed` | `{ item_id: string; amount: number; delta: number }` | `GameState` | `HUD`, `MarketUI`, `Automation` |
| `crop_planted` | `{ grid_x: number; grid_z: number; crop_id: string }` | `FarmingSystem` | `FarmingView`, `VFX`, `Audio` |
| `crop_harvested` | `{ grid_x: number; grid_z: number; crop_id: string; yield_amount: number }` | `FarmingSystem` | `GameState`, `VFX`, `Audio` |
| `building_placed` | `{ grid_x: number; grid_z: number; building_id: string }` | `BuildingSystem` | `WorldView`, `Pathfinding`, `VFX` |
| `land_plot_unlocked` | `{ plot_id: string }` | `ExpansionSystem` | `WorldView`, `Camera`, `HUD` |
| `sale_completed` | `{ market_id: string; item_id: string; quantity: number; revenue: number }` | `MarketSaleSystem` | `GameState`, `TaskSystem`, `HUD`, `Audio` |
| `animal_product_ready` | `{ building_instance_id: string; item_id: "egg"; amount: number }` | `CoopSystem` | `TaskSystem`, `InteractionController` |
| `task_completed` | `{ task_id: string; reward_money: number; reward_xp: number }` | `TaskSystem` | `InteractionController`, `HUD`, `Audio` |
| `worker_hired` | `{ worker_id: string; role: string }` | `WorkerSystem` | `HUD`, `Audio` |
| `worker_fired` | `{ worker_id: string; role: string }` | `WorkerSystem` | `HUD` |
| `worker_action` | `{ worker_id: string; action: string; gx: number; gz: number; crop_id?: string }` | `WorkerSystem` / `VehicleSystem` | `InteractionController`, `VFX` |
| `vehicle_purchased` | `{ vehicle_id: string; kind: string }` | `VehicleSystem` | `HUD`, `Audio` |
| `implement_purchased` | `{ implement_id: string }` | `VehicleSystem` | `HUD`, `Audio` |
| `xp_gained` | `{ amount: number; total_xp: number; level: number; source: string }` | `GameState` | `HUD`, `ShopUI`, `Audio` |
| `level_up` | `{ level: number; total_xp: number }` | `GameState` | `HUD`, `ShopUI`, `Audio` |
| `day_passed` | `{ day: number }` | `TimeSystem` | `MarketSystem`, `EconomySim`, `HUD` |
| `time_updated` | `{ day: number; hour: number; minute: number; normalized_day: number; speed: number; paused: boolean }` | `TimeSystem` | `Lighting`, `HUD` |

---

## 5. Padrão de Escala do Grid (Pensado para NPCs, Máquinas e Escala Tycoon)

Todo o mundo compartilha um grid lógico uniforme (`1 célula = 1 unidade`):

| Elemento | Escala no Grid | Motivo de Design |
| :--- | :--- | :--- |
| **Lote Comprável (`Plot`)** | `16×16` células (`256 m²`) | 100% editável e coberto pelo grid no Modo Construção; múltiplo de 2 e 4 para estradas e prédios. |
| **Personagem / NPC** | `~0.68` de diâmetro (`r = 0.34`) | Circula confortavelmente em corredores de 1 célula e lado a lado em vias de 2 células. |
| **Estrada Interna (Terra / Pavimentada)** | `2` células de largura (livre 1×1) | Comporta 2 NPCs ou 1 Trator/Caminhão trafegando sem bloqueio. |
| **Estrada Principal Pública** | `4` células de largura | Mão dupla para caminhões de entrega e logística entre mercados. |
| **Portão da Fazenda** | `4` células de abertura | Passagem folgada para tratores, colheitadeiras e caminhões. |
| **Máquinas (Fase 3)** | Trator `2×3` · Colheitadeira `3×4` | Colhem múltiplas fileiras simultâneas nos talhões abertos de lavoura. |
| **Construções (Fase 2)** | Caixa `2×2` · Silo Pequeno `3×3` · Silo Médio `4×4` (baia caminhão) · Silo Industrial `4×6` (corredor caminhão) | Proporcionais ao fazendeiro e preparados para logística de caminhões em qualquer lote desbloqueado. |

---

## 6. Convenções de Pastas e Nomenclatura

- **Arquivos `.ts`:** `snake_case` em Inglês (`event_bus.ts`, `time_system.ts`, `crop_data.ts`).
- **Componentes React `.tsx`:** `PascalCase` em Inglês (`HudOverlay.tsx`, `MarketPanel.tsx`).
- **Tipos, Interfaces e Classes:** `PascalCase` (`EventBus`, `GameState`, `CropData`).
- **Variáveis e campos de payload:** `snake_case` consistente com o contrato de dados (`grid_x`, `yield_amount`, `item_id`).

---

## 6. Estratégia de Testes e Qualidade

- **Testes Unitários (`tests/` via Vitest):** Cobrem obrigatoriamente `EventBus`, `GameState`, `TimeSystem`, `EconomySim`, crescimento de culturas, precificação de mercados e save/load.
- **Checagem Estática:** `tsc --noEmit` com `strict: true` obrigatório antes de concluir qualquer marco.
- **Validação Visual no Navegador:** Toda alteração de cena Three.js, shader, iluminação ou HUD React é validada rodando o servidor dev (`npm run dev`).
