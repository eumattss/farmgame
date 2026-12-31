# AGENTS.md — Regras do Projeto Game Fazenda

> Documento enxuto de regras para agentes de IA (manter abaixo de 80 linhas).
> Consulte `docs/GDD_CORE.md`, `docs/ARCHITECTURE.md` e `docs/specs/` apenas sob demanda.

## Comandos
- **Rodar jogo (dev):** `npm run dev`
- **Rodar testes:** `npm run test` (arquivo único: `npx vitest run tests/<arquivo>.test.ts`)
- **Checagem estática (TS):** `npm run typecheck`
- **Build de produção:** `npm run build`
- **Validar economia:** `node tools/balance_economy.mjs`

## Invariantes Arquiteturais (Obrigatórios)
1. **Separação Dados × Simulação × Visual × UI:**
   - Nunca faça *hardcode* de preços, tempos, capacidades, velocidades ou parâmetros de "juice". Use catálogos `readonly` em `src/data/`.
   - `src/core/` roda em TypeScript puro (sem `window`, DOM, React ou Three.js) para ser testado em milissegundos no Vitest.
   - `src/features/` concentra lógica de gameplay; `src/visuals/` concentra Three.js, shaders Stylized PBR, VFX e Web Audio.
   - **React** vive exclusivamente em `src/ui/` (HUD, loja, modais, joystick mobile) e nunca acopla regras de simulação.
2. **Composição e Desacoplamento:**
   - Prefira módulos pequenos e composição sobre herança.
   - Sistemas distantes comunicam-se apenas pelo `EventBus` tipado (`src/core/event_bus.ts`) ou injeção explícita via construtor.
3. **Performance WebGL & Terreno Plano (`y = 0`):**
   - Solo, lotes, lavouras, estrada e margens do rio ficam no plano `y = 0` com `PlaneGeometry` + `polygonOffset` (evitar empilhar caixas 3D de chão).
   - Todo `InstancedMesh` dinâmico deve definir `frustumCulled = false` para não sumir quando o jogador se afasta da origem.
   - Manter 60 FPS em desktop e mobile (limitar `pixelRatio` e sombras em telas touch).
4. **Desktop + Mobile Touch:**
   - Toda nova interação de câmera, HUD ou controle precisa funcionar com mouse/teclado **e** toque (joystick virtual, pinça, toque longo, alvos ≥ 40 px).
5. **Tipagem Estática e Limpeza:**
   - TypeScript `strict: true` sem `any`. Evite código morto ou legado ao alterar mecânicas; mantenha arquivos focados (módulos novos ~200–350 linhas).
6. **Juice Parametrizado:** Curvas, partículas, câmera e SFX ficam em `src/data/juice/` e `src/visuals/`.

## Fluxo de Trabalho e Economia de Tokens
1. **Spec-Driven (Incremental):** Para features grandes, leia ou crie mini-spec em `docs/specs/<feature>.md` usando `docs/specs/_TEMPLATE_SPEC.md`.
2. **Escopo Focado:** Implemente um marco/ajuste por vez; não refatore sistemas fora do escopo pedido.
3. **Script over Chat:** Use scripts em `tools/` (ex.: `tools/balance_economy.mjs`) para validações em lote e balanceamento.
4. **Progresso Verificado:** Só marque `"passes": true` em `docs/PROGRESS.json` após rodar `npm run typecheck`, `npm run test` e `npm run build`.

## Limites de Autonomia
- **Permitido sem pedir confirmação:** Ler arquivos, criar/editar código no escopo ativo, rodar testes/typecheck/build, atualizar `docs/PROGRESS.json` após verificação.
- **Perguntar antes:** Mudar stack global, instalar dependências npm novas, deletar arquivos do repositório, quebrar contratos ativos do `EventBus` ou dar `git push`.

## Idioma e Convenções
- Toda comunicação, documentação, HUD e comentários em **Português do Brasil**.
- Código em **Inglês**: `snake_case` para `.ts`, variáveis e campos; `PascalCase` para classes, tipos, interfaces e componentes React `.tsx`.
