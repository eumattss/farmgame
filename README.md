# Game Fazenda (Web 3D)

Jogo de fazenda **3D top-down na Web** com visual **cartoon + realista (Stylized PBR)**, jogável em **Desktop (teclado + mouse)** e **Mobile (toque + joystick virtual + PWA)**, combinando gameplay manual tátil, máquinas agrícolas dirigíveis, trabalhadores em galpões, expansão de terreno e progressão estilo **tycoon híbrido**.

## Destaques Atuais

- **Mundo 3D Stylized PBR:** Grade `7×4` (28 lotes de `16×16`), terreno plano otimizado (`y = 0`), estrada principal sul, **Rio Oeste** animado com ponte de madeira e **Silo da Cooperativa** com comboio de caminhões ao vender.
- **Onboarding Guiado:** Começo limpo sem lavoura pré-criada — 8 missões iniciais conduzem o jogador passo a passo (campo → irrigador → arar → plantar → limpar terreno → construir Paiol → colher → vender) seguidas por missões intermediárias rotativas.
- **Ciclo Agrícola & 4 Culturas (`un`):** Alface (Nv. 1), Milho (Nv. 2), Trigo (Nv. 3) e Soja (Nv. 4), com irrigação obrigatória por **Irrigador Automático** e **Adubo Orgânico** na roleta radial (`3`, rendimento `2×`).
- **Armazenamento Global & Silo Evoluível:** Grãos vão automaticamente para o estoque global; um único **Silo (`4×4`)** evolui do Nv. 1 (Paiol, 100 un) ao Nv. 5 (Complexo de Silos, 3.500 un) com 5 modelos 3D distintos.
- **Frota Exclusiva do Jogador:** 1 **Garagem (`7×5`)** + 1 **Carrinho de Golfe**, 1 **Trator** (com Arado, Semeadeira e Adubadeira Nv. 1→2) e 1 **Colheitadeira** (Nv. 1→2, 3→4 fileiras), com direção sensível à velocidade e hitboxes alinhadas aos implementos 3D.
- **Trabalhadores por Galpão:** Até 3 **Galpões de Trabalhadores** (`5×4`), comportando 2 trabalhadores manuais cada (máx. 6), com filtro por galpão e seleção de campo via dropdown.
- **Mobile Ready & PWA:** Joystick virtual flutuante, pinça para zoom, toque longo como botão direito, botão de tela cheia e `manifest.json` para instalar na tela inicial.

## Controles

| Ação | Desktop | Mobile (Touch) |
| :--- | :--- | :--- |
| Mover personagem / dirigir | `WASD` ou Setas | Joystick virtual (lado esquerdo) |
| Ferramenta / Ação no campo | Roleta (`1–4`) + andar ou clicar | Toque na roleta inferior + andar/tocar |
| Inspecionar Campo ou Prédio | Botão direito do mouse | Toque longo (`420 ms`) |
| Zoom da câmera | Scroll do mouse | Pinça com 2 dedos |
| Entrar / sair do veículo | `E` (ou botão na tela) | Botão contextual na tela |
| Abrir Loja / Construção | `B` ou ícone inferior direito | Ícone inferior direito |
| Girar construção | `R` (no Modo Construção) | Botão **Girar** na barra superior |

## Stack Técnica

- **3D & Renderização:** Three.js (TypeScript `strict: true`, `InstancedMesh`, Stylized PBR)
- **Bundler & Dev Server:** Vite
- **UI / HUD:** React (exclusivamente em `src/ui/`, desacoplado via `EventBus`)
- **Testes:** Vitest (simulação pura em TypeScript sem DOM/WebGL)

## Comandos Rápidos

```bash
npm install
npm run dev                  # Servidor local Vite
npm run test                 # Testes unitários (Vitest)
npm run typecheck            # Checagem estática (TypeScript strict)
npm run build                # Build de produção
node tools/balance_economy.mjs # Validação das curvas econômicas
```

## Documentação Viva

- [AGENTS.md](AGENTS.md) — Regras enxutas e invariantes para agentes de IA.
- [docs/GDD_CORE.md](docs/GDD_CORE.md) — Visão do jogo, pilares, sistemas atuais e roadmap.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Arquitetura em camadas, estrutura real de pastas e contrato do `EventBus`.
- [docs/PROGRESS.json](docs/PROGRESS.json) — Checklist verificado de marcos concluídos e próximos passos.
- [docs/specs/_TEMPLATE_SPEC.md](docs/specs/_TEMPLATE_SPEC.md) — Modelo padrão para novas mini-specs.
