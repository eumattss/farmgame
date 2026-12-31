# AGENTS.md — Regras do Projeto Game Fazenda

> Documento enxuto de regras para agentes de IA. Mantenha abaixo de 80 linhas.
> Consulte `docs/GDD_CORE.md`, `docs/ARCHITECTURE.md` e `docs/specs/` apenas sob demanda.

## Comandos
- **Rodar jogo (dev):** `npm run dev`
- **Rodar testes:** `npm run test` (arquivo único: `npx vitest run tests/<arquivo>.test.ts`)
- **Checagem estática (TS):** `npm run typecheck`
- **Build de produção:** `npm run build`

## Invariantes Arquiteturais (Obrigatórios)
1. **Separação Dados × Simulação × Visual × UI:**
   - Nunca faça *hardcode* de preços, tempos de crescimento, velocidades ou parâmetros de "juice". Use catálogos tipados em `src/data/`.
   - Lógica de simulação (`src/core/`) roda em TypeScript puro (sem `window`, DOM ou Three.js) para rodar fora da câmera e ser testada em milissegundos no Vitest.
   - Renderização 3D usa **Three.js** em `src/features/` e `src/visuals/` com *fixed timestep* na simulação e `InstancedMesh` para grandes volumes (plantações/partículas).
   - **React** vive exclusivamente em `src/ui/` (HUD, menus, mercados) e nunca acopla lógica de gameplay.
2. **Composição sobre Herança:** Prefira componentes/módulos pequenos e reutilizáveis em vez de hierarquias profundas de classes.
3. **Comunicação Desacoplada:**
   - Sistemas distantes (Economia, UI, Áudio, Tempo, Mercados, Automação) comunicam-se apenas pelo `EventBus` tipado documentado em `docs/ARCHITECTURE.md`.
   - `src/core/` nunca importa `src/ui/`, `src/visuals/` ou `three`.
4. **Tipagem Estática e Modularidade:**
   - TypeScript `strict: true` sem `any`. Mantenha arquivos abaixo de ~200 linhas e com responsabilidade única.
5. **Módulo Isolado:** Cada feature em `src/features/` deve poder ser instanciada e testada sem dependências globais implícitas (injete dependências ou use `EventBus`).
6. **Juice Parametrizado:** Curvas de easing, trepidação de câmera, partículas e variação de pitch vivem em `src/data/juice/`.

## Fluxo de Trabalho e Economia de Tokens
1. **Spec-Driven (Incremental):** Antes de codar uma feature nova, leia ou crie sua mini-spec em `docs/specs/<feature>.md` usando `docs/specs/_TEMPLATE_SPEC.md`.
2. **Escopo Focado:** Implemente um marco por vez. Não refatore sistemas fora do escopo ativo.
3. **Script over Chat:** Para balanceamento, validação em lote ou parsing de logs, crie scripts em `tools/` em vez de despejar arquivos grandes no chat.
4. **Progresso Verificado:** Só altere `"passes": true` em `docs/PROGRESS.json` após rodar `npm run typecheck`, `npm run test` e validar visualmente (quando houver UI/3D).

## Limites de Autonomia
- **Permitido sem pedir confirmação:** Ler arquivos, criar/editar código dentro da spec ativa, escrever/rodar testes e typecheck, atualizar `docs/PROGRESS.json` após verificação.
- **Perguntar antes:** Mudar stack/arquitetura global, instalar novas dependências npm fora do combinado, deletar arquivos ou quebrar contratos existentes do `EventBus`.

## Idioma e Convenções
- Toda comunicação, documentação e comentários de design em **Português do Brasil**.
- Identificadores de código em **Inglês**: `snake_case` para arquivos `.ts` e variáveis locais/campos de dados, `PascalCase` para classes, interfaces, tipos e componentes React `.tsx`.
