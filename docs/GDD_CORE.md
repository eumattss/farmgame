# GDD Core — Game Fazenda (Título Provisório)

> Documento enxuto de visão do produto. Detalhes técnicos de cada sistema vivem em `docs/specs/<feature>.md`.

---

## 1. Conceito (High Concept)

Um jogo de fazenda **3D top-down** com estética **cartoon + realista (Stylized PBR)** onde o jogador começa cuidando da terra com as próprias mãos e evolui sua propriedade até transformá-la em uma operação agrícola automatizada com empregados, máquinas, cadeias de processamento, expansões de terreno e logística para múltiplos pontos de venda.

### Fantasia Central
> *"Começar suando na enxada em um pedaço de terra pequeno e, pouco a pouco, observar uma fazenda viva, bonita e pulsante trabalhando em harmonia sob a sua gestão."*

---

## 2. Pilares de Design

1. **Mão na Massa → Gestão → Automação:** O jogador sempre pode controlar diretamente seu personagem e máquinas, mas ganha ferramentas progressivas (irrigadores, empregados, veículos, processadores) que elevam seu papel de trabalhador manual para estrategista.
2. **Estética "Diorama Vivo" (Cartoon + Realista):** Formas amigáveis, leitura clara em câmera top-down e cores vibrantes combinadas com iluminação fisicamente coerente, sombras suaves, vento na plantação e superfícies com textura tátil.
3. **Economia com Propósito (Múltiplos Locais de Venda):** Vender não é apertar um botão único. Cada ponto de venda oferece uma dinâmica diferente (volume, preço, demanda variável, contratos ou exigência de produtos processados).
4. **Feedback Tátil ("Juice") em Cada Ação:** Plantar, regar, colher, construir e vender devem ser ações prazerosas desde o primeiro minuto, com animações elásticas, partículas contextuais e áudio responsivo.

---

## 3. Core Loop (Ciclo de Jogo)

### Loop Micro (Segundos / Minutos)
`Explorar/Andar` → `Preparar Solo & Plantar` → `Regar/Cuidar` → `Colher` → `Transportar & Vender`

### Loop Meso (Dias / Ciclos de Mercado)
`Ganhar Dinheiro` → `Comprar Sementes Melhores / Construções` → `Processar Produtos (ex.: Trigo → Farinha)` → `Escolher Melhor Ponto de Venda`

### Loop Macro (Progressão Tycoon)
`Expandir Terrenos (Novos Lotes)` → `Contratar Empregados` → `Adquirir Máquinas e Automação` → `Otimizar Logística e Escala` → `Desbloquear Novos Mercados e Contratos`

---

## 4. Sistemas Principais

| Sistema | Descrição Resumida |
| :--- | :--- |
| **Controle de Personagem** | Movimentação top-down 3D responsiva (com aceleração/desaceleração suaves), interação contextual com solo, máquinas, construções e NPCs. |
| **Cultivo & Produtos** | Diversas culturas com ciclos de crescimento, necessidades (água/solo), rendimento e valor distintos, além de produtos processados. |
| **Construções** | Sistema em grid 3D para celeiros, silos, estufas, processadores, garagens, cercas e decorações funcionais. |
| **Expansão de Terreno** | Lotes bloqueados ao redor da fazenda inicial compráveis com progressão econômica, liberando espaço e novos recursos/biomas. |
| **Locais de Venda** | Múltiplos destinos com comportamentos distintos: *Banca na Estrada* (rápido, baixo volume), *Feira/Mercado* (demanda dinâmica), *Cooperativa/Indústria* (alto volume) e *Porto/Exportação* (produtos processados de alto valor). |
| **Empregados** | NPCs contratáveis com papéis/rotinas (plantar, regar, colher, abastecer) operados por máquina de estados (FSM) e custo/progressão claros. |
| **Máquinas & Automação** | Irrigadores automáticos, tratores/colheitadeiras (dirigíveis ou autônomos) e estruturas de transporte/processamento. |

---

## 5. Direção Visual e Áudio (Stylized PBR)

- **Câmera:** Top-down 3D inclinada (ângulo entre ~45° e 55°) com suavização, leve *look-ahead* e zoom confortável.
- **Iluminação:** Luz solar direcional quente + luz ambiente fria no céu para sombras coloridas e macias (sem preto estourado). Ciclo dia/noite planejado na fase de polimento.
- **Leitura de Gameplay:** Rim lighting sutil (Fresnel) em personagens, veículos e objetos interativos para destacá-los contra o solo.
- **Reatividade:** Folhagem balançando ao vento e inclinando ao passar por ela, partículas de terra/água/folhas, terra escurecendo quando molhada.
- **Áudio:** Efeitos curtos e agradáveis com variação sutil de pitch para evitar repetição em ações frequentes (plantar, regar, colher, moedas).

---

## 6. Roadmap por Fases (Estratégia Vertical Slice)

- **Fase 0 — Fundação Documental e Arquitetura:** Estrutura de pastas, regras (`AGENTS.md`), documentação viva e setup da engine.
- **Fase 1 — Vertical Slice Jogável (Qualidade Final em Escala Pequena):** Personagem top-down 3D, 1 lote inicial, 2–3 culturas, ciclo plantar/regar/colher, 1 ponto de venda, iluminação Stylized PBR e "juice" afinado.
- **Fase 2 — Base Tycoon, Construções & Mercados:** Construção em grid, silo/armazenamento, expansão de terreno (compra de lotes) e 2–3 locais de venda com demandas/preços distintos.
- **Fase 3 — Automação, Empregados & Máquinas:** Irrigação automática, empregados com FSM (plantar/colher/entregar), primeiros processadores e veículos/máquinas agrícolas.
- **Fase 4 — Escala, Conteúdo & Polimento Final:** Mais culturas e cadeias produtivas, ciclo dia/noite e clima, balanceamento econômico, áudio completo e otimização.

---

## 7. Decisões Definidas e em Aberto

- [x] **Engine e Stack:** Web 3D — **Three.js + TypeScript estrito + Vite + React (apenas UI/HUD) + Vitest**.
- [x] **Tom Econômico:** **Híbrido (Cozy com estratégia leve)** — sem falência punitiva, mas com salários de empregados, custos de manutenção, demanda variável nos locais de venda e decisões reais de investimento.
- [x] **Plataforma Alvo:** Web (foco inicial em PC desktop com teclado/mouse; HUD responsiva).
- [ ] **Nome Oficial do Jogo.** `[A DEFINIR]`
