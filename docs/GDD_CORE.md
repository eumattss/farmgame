# GDD Core — Game Fazenda

> Documento vivo de visão do produto. Alinhado ao horizonte multiplataforma (**Web protótipo → Steam PC + Mobile iOS/Android**), progresso de **dias, semanas e meses**, desbloqueios por missões, 3 cadeias animais (**Galinhas, Gado, Peixes**), contratos diários globais por estágio e co-op para amigos.

---

## 1. Conceito (High Concept)

**Game Fazenda** é um jogo de fazenda **3D top-down Stylized PBR** (cartoon + realista), desenvolvido inicialmente na Web para iteração rápida e projetado para evoluir para **Steam e Mobile**. Combina o prazer tátil de plantar andando e dirigir tratores/colheitadeiras em lavouras gigantes (*Farming Simulator / Farm Together*) com cadeias produtivas acessíveis, criação de animais, decoração autoral, contratos diários globais e temporadas semanais (*Hay Day / Animal Crossing*).

### Fantasia Central
> *"Começar ceifando seu primeiro canteiro de capim e, ao longo de dias e semanas, construir uma estância próspera com galinheiro, gado leiteiro, tanques de peixe, grandes lavouras mecanizadas, iluminação noturna, veículos pintados do seu jeito e amigos trabalhando lado a lado."*

---

## 2. Pilares de Design

1. **Desbloqueios por Estágios de Missão (Zero Grind Artificial):**
   - Novos cultivos, construções, animais e máquinas são liberados ao concluir missões de marco — guiando o jogador organicamente nos primeiros minutos e dando liberdade total gradualmente.
   - Saber exatamente em qual estágio cada jogador está permite **Contratos Diários Globais por Estágio** (pedidos com bônus justos e idênticos para todos os jogadores naquela faixa!).
2. **Nível Permanente (Poder Global) × Temporada Semanal (Patentes da Fazenda):**
   - **Nível Global Infinito (`1 → ∞`):** nunca reseta; reflete experiência acumulada em vendas e produção, brasão principal e rankings históricos.
   - **XP Semanal da Fazenda (reseta toda semana):** mede a atividade da semana para subir patentes (*Chácara Pequena → Sítio Médio → Fazenda Grande → Estância Produtiva → Grande Latifundiário*), premiando o fechamento da semana e incentivando retorno contínuo sem jamais retirar patrimônio do jogador.
3. **Cadeia Agrícola + 3 Pecuárias + Culturas Premium (Curto × Diário × Longo Prazo):**
   - **Ciclos Ativos (minutos — zero tempo morto):**
     - **Capim** (`~70s`) → venda inicial **+** ração para **Gado Leiteiro (Leite)**
     - **Milho** (`~2,5m`) → venda **+** ração para **Galinheiro (Ovos)**
     - **Trigo (`~4m`) & Soja (`~6m`)** → alta lucratividade mecanizada **+** ração para **Tanques de Peixe (Peixes)**
   - **Culturas Premium (horas — retorno diário/pernoite):** ex.: **Girassol (2h)**, **Café (4h)**, **Cacau (8h)** — alto lucro por colheita e muito XP ao retornar após horas ou no dia seguinte.
   - **3 Prédios Animais Evoluíveis (`Nv. 1–5`, igual ao Silo):** **Galinheiro (Ovos)**, **Estábulo de Gado (Leite)** e **Tanques de Peixe (Piscicultura)**.
4. **Mão na Massa + Escala (Máquinas são dos Jogadores):** Trabalhadores NPC cuidam da manutenção manual a pé; tratores, implementos e colheitadeiras são operados pelos jogadores (solo ou em Co-op com amigos).
5. **Personalização Autoral & Atmosfera:** Ruas/estradas internas, cercas, bancos, flores, placas, **pintura de veículos e construções** e **ciclo dia/noite com iluminação** otimizada a 60 FPS.

---

## 3. Fluxo de Desbloqueios por Estágio de Missão

| Estágio | Marco Guiado | Desbloqueia |
| :---: | :--- | :--- |
| **1** | 1ª Lavoura (`9 m²`) → Irrigar → Arar → Semear **Capim** → Limpar 3 entulhos → Colher e Vender | **Silo Nv. 1 (Paiol)** + **Milho** + fim do limite inicial (`16 m²`) |
| **2** | Construir **Silo Nv. 1** → Expandir lavoura → Plantar e vender **Milho** | **Título de Terra** (compra de lotes) + **Silo Nv. 2** |
| **3** | Comprar **1º Lote extra** | **Galinheiro (`4×4`, Nv. 1–5)** + Decoração Inicial |
| **4** | Construir **Galinheiro** → Alimentar c/ **Milho** → Vender **Ovos** | **Adubo 2×** + **Galpão de Trabalhadores** + **Carrinho de Golfe** + Estradas/Cercas |
| **5** | Contratar 1º Trabalhador + evoluir Silo/Galinheiro | **Trigo** + **Garagem (`7×5`)** + **Trator + Arado/Semeadeira Nv. 1** + Pintura |
| **6** | Construir **Garagem** + operar **Trator** → Colher **Trigo** | **Estábulo de Gado (`Capim → Leite`, Nv. 1–5)** + **Pulverizador** |
| **7** | Alimentar Gado c/ **Capim** → Vender **Leite** | **Soja** + **Colheitadeira Nv. 1** + **Upgrades Nv. 2** + 1ª Cultura Premium |
| **8** | Operar **Colheitadeira** + colher **Soja** | **Tanques de Peixe (`Trigo/Soja → Peixes`, Nv. 1–5)** + **Silo Nv. 4–5** + Culturas Premium + **Independência Total** |

---

## 4. Roadmap Multiplataforma (Web Protótipo → Steam & Mobile)

- **Concluído (Fases 0–3):** Terreno plano `y = 0` com máscara unificada de 28 lotes `7×4` e Rio Oeste, Silo Nv. 1–5, Frota do jogador com upgrades Nv. 1→2, Trabalhadores por Galpão (3×2), UI Cozy-Tactile Rural, Mobile Touch/PWA e proteção anti-softlock.
- **Fase 4A (M4.0):** Troca **Alface → Capim**, Desbloqueios por Missão, **XP Permanente × Temporada Semanal**, clique simples nos prédios e **Galinheiro Evoluível (`Nv. 1–5`, Milho → Ovos)** (mantendo terras novas sem arar).
- **Fase 4B (M4.1):** **Save/Load versionado (`SaveRepository`)** com crescimento offline por *timestamp* + **Contratos Diários Globais por Estágio** + reset semanal automático.
- **Fase 5:** **Gado Leiteiro (`Capim → Leite`)**, **Tanques de Peixe (`Trigo/Soja → Peixes`)** e **Culturas Premium de horas (Girassol, Café, Cacau)**.
- **Fase 6:** **Decoração Expandida** (estradas internas, cercas, placas, iluminação real com ciclo Dia/Noite, pintura de veículos e construções).
- **Fase 7:** **Co-op para Amigos (Local / Sala Privada)** + empacotamento **Steam (Tauri/Electron + Steamworks)** e **Mobile Nativo (Capacitor Android/iOS)**.
