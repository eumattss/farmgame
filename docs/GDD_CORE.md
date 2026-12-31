# GDD Core — Game Fazenda

> Documento enxuto de visão do produto, atualizado com o estado real da versão jogável. Detalhes técnicos por feature vivem em `docs/specs/<feature>.md`.

---

## 1. Conceito (High Concept)

Um jogo de fazenda **3D top-down na Web (Desktop + Mobile)** com estética **cartoon + realista (Stylized PBR)** onde o jogador começa abrindo sua primeira lavoura com as próprias mãos e expande a propriedade por até **28 lotes (`7×4`)** com irrigação automática, trabalhadores em galpões, um Silo central evoluível e uma frota agrícola própria (Carrinho de Golfe, Trator com implementos e Colheitadeira).

### Fantasia Central
> *"Começar abrindo o primeiro canteiro no lote inicial e evoluir para uma fazenda ampla e pulsante — sem jamais perder o prazer de dirigir o trator e a colheitadeira pelos próprios campos."*

---

## 2. Pilares de Design

1. **Mão na Massa + Escala (Máquinas são do Jogador):** Trabalhadores NPC cuidam do serviço manual contínuo a pé, enquanto tratores, implementos e colheitadeira são dirigidos exclusivamente pelo jogador para manter o gameplay ativo e prazeroso em grandes escalas.
2. **Estética "Diorama Vivo" (Stylized PBR):** Formas amigáveis, leitura clara em câmera top-down, iluminação quente + ambiente fria, rim lighting sutil, rio animado e terreno plano otimizado (`y = 0`) rodando a 60 FPS no navegador e no celular.
3. **Logística Clara e Sem Microgerenciamento Cansativo:** Estoque global automático alimentado por um Silo único evoluível (`Nv. 1–5`), irrigação obrigatória via Irrigador Automático e venda física no **Silo da Cooperativa** do outro lado da rua (com comboio visual de caminhões).
4. **Feedback Tátil ("Juice"):** Animações elásticas de ferramentas/cultivos, partículas 3D, orbes de XP voando até o HUD, cédulas flutuantes e áudio procedural responsivo.

---

## 3. Core Loop & Onboarding Guiado

### Onboarding Inicial (8 Missões Sequenciais)
O jogador inicia no Lote Central (`16×16`) **sem lavoura pré-criada**, guiado por 8 tarefas em sequência:
1. Criar a primeira área de lavoura na Loja (`$ 15/m²`)
2. Instalar Irrigadores Automáticos (`$ 25/m²`)
3. Arar a terra (`1` na roleta)
4. Escolher cultura e semear (`2` na roleta)
5. Limpar entulhos do terreno (ganhando XP)
6. Construir o primeiro Silo — Paiol de Grãos (`4×4`, Nv. 1)
7. Colher a safra (`4` na roleta)
8. Vender a colheita no Silo da Cooperativa (do outro lado da rua)

Após concluir o guia inicial, o sistema libera **3 missões intermediárias rotativas** em paralelo.

### Loop Meso & Macro (Tycoon Híbrido)
- **Meso:** `Preparar & Semear` → `Adubar (2× rendimento, $ 15/m²)` → `Colher (a pé, trabalhadores ou colheitadeira)` → `Vender no Silo da Cooperativa (com destaque rotativo +15% a cada 7 dias)` → `Subir Nível (XP)`.
- **Macro:** `Evoluir Silo (Nv. 1 → 5)` → `Comprar Títulos de Terra (preço progressivo ×1,28)` → `Construir Galpões e contratar Trabalhadores` → `Construir Garagem e evoluir Trator/Implementos/Colheitadeira (Nv. 1 → 2)`.

---

## 4. Sistemas Principais (Estado Atual)

| Sistema | Design Implementado |
| :--- | :--- |
| **Mapa & Expansão** | Grade `7×4` = **28 lotes (`16×16`, 7.168 m²)** acima da estrada sul; cerca perimetral externa (Norte/Leste/Sul) com folga orgânica de 2 m; **Rio Oeste** com ponte de madeira na estrada; expansão por **Título de Terra** na Loja (base `$ 2.200`, fator `1,28×`). |
| **Cultivos (`un`)** | 4 culturas em ordem crescente de lucro/min: **Alface** (Nv. 1, 90s, `$10→$35`), **Milho** (Nv. 2, 180s, `$25→$85`), **Trigo** (Nv. 3, 270s, `$45→$155`), **Soja** (Nv. 4, 360s, `$75→$265`). Sementes são debitadas automaticamente ao plantar. |
| **Irrigação & Adubo** | Culturas **só crescem** com **Irrigador Automático** (`$ 25/m²`). **Adubo Orgânico** (`3` na roleta ou pulverizador, `$ 15/m²`) dobra a colheita (`2×`). |
| **Armazenamento (Silo Único)** | Estoque global unificado (base `20 un`) + 1 **Silo (`4×4`)** evoluível em 5 níveis: **Nv. 1 Paiol** (`100`), **Nv. 2 Pequeno** (`250`), **Nv. 3 Médio** (`600`), **Nv. 4 Industrial** (`1.500`), **Nv. 5 Complexo** (`3.500`), cada um com visual 3D próprio. |
| **Frota & Implementos** | 1 **Garagem (`7×5`)**; máx. 1 **Carrinho de Golfe** (locomoção rápida), 1 **Trator** + **Arado / Semeadeira / Adubadeira** (Nv. 1→2, largura 3→4 ou 5→6 fileiras) e 1 **Colheitadeira** (Nv. 1→2, 3→4 fileiras). Velocidade reduzida ao trabalhar e direção dependente da velocidade. |
| **Trabalhadores (NPCs)** | Até **3 Galpões de Trabalhadores (`5×4`)** × **2 vagas** cada (máx. 6). Contratação `$ 2.400`, diária `$ 220/dia`. FSM com A* respeitando a fase do campo (`Preparando → Semeando → Crescendo → Colhendo`), geridos por abas de galpão com dropdown de campo. |
| **Venda & Logística** | **Silo da Cooperativa** do outro lado da rua sul. Modal horizontal limpo em `un` que fecha automaticamente ao vender e dispara comboio de caminhões na estrada proporcional ao volume vendido. |
| **HUD & Mobile** | HUD minimalista sem cards poluídos no topo (nível redondo + barra XP, dia/hora `1×/2×`, barra de silo, dinheiro em cédulas), Loja em abas estilo pasta com scroll horizontal suave, roleta radial semi-circular e controles touch completos (joystick virtual, pinça, toque longo, PWA). |

---

## 5. Direção Visual e Áudio

- **Câmera:** Top-down 3D inclinada com suavização, leve *look-ahead* e zoom adaptativo (mouse scroll ou pinça touch).
- **Iluminação:** Luz solar direcional quente + luz hemisférica fria + *fog* suave distante (`58–132 m`) + rim lighting Fresnel nos elementos interativos.
- **Áudio:** Web Audio procedural (`SfxPlayer`) com variação de pitch em ações de campo, machado, compras, vendas e level up.

---

## 6. Próximas Fases do Roadmap

- **Fase 4 — Persistência & Metagame:** Save/Load local (`localStorage`/JSON) com autosave e opção de resetar fazenda.
- **Fase 5 — Mercados, Contratos & Processamento:** Múltiplos compradores/contratos temporários e primeiros processadores (ex.: Moinho / Óleo de Soja).
- **Fase 6 — Atmosfera & Competição:** Ciclo visual dia/noite e clima leve, trilha sonora ambiente, ranking/comparação de fazendas online.

---

## 7. Decisões Consolidadas

- [x] **Stack:** Web 3D — **Three.js + TypeScript strict + Vite + React (UI) + Vitest** (deploy Vercel).
- [x] **Tom Econômico:** **Tycoon Híbrido** (cozy sem falência punitiva, mas com escala real de patrimônio, diárias e decisões de investimento).
- [x] **Plataformas:** **Desktop + Mobile Web (Touch + PWA)**.
- [ ] **Nome Oficial do Jogo:** `[A DEFINIR]`
