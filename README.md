# Game Fazenda (Título Provisório)

Jogo de fazenda **3D top-down na Web** com visual **cartoon + realista (Stylized PBR)**, combinando controle direto do personagem, diferentes cultivos, construções, expansão de terreno, múltiplos locais de venda, empregados, máquinas e automação com progressão estilo **tycoon híbrido** (cozy com estratégia leve).

## Stack Técnica

- **3D & Renderização:** Three.js (TypeScript estrito)
- **Bundler & Dev Server:** Vite
- **UI / HUD:** React (exclusivamente em `src/ui/`, desacoplado via `EventBus`)
- **Testes:** Vitest (simulação pura sem DOM/WebGL)

## Comandos Rápidos

```bash
npm install
npm run dev        # Servidor de desenvolvimento
npm run test       # Testes unitários (Vitest)
npm run typecheck  # Checagem estrita de tipos (TypeScript)
npm run build      # Build de produção
```

## Documentação Viva

- [AGENTS.md](AGENTS.md) — Regras enxutas e invariantes para desenvolvimento assistido por IA.
- [docs/GDD_CORE.md](docs/GDD_CORE.md) — Visão do jogo, pilares, direção de arte, core loop e escopo por fases.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Arquitetura de sistemas, separação de camadas e contrato do `EventBus`.
- [docs/PROGRESS.json](docs/PROGRESS.json) — Checklist estruturado de marcos e verificação de entrega.
- [docs/specs/_TEMPLATE_SPEC.md](docs/specs/_TEMPLATE_SPEC.md) — Modelo padrão para especificar novas features antes de implementá-las.
