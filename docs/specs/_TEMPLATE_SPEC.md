# Mini-Spec: <Nome da Feature>

- **Marco relacionado (`docs/PROGRESS.json`):** `MX.Y`
- **Status:** `Rascunho` | `Aprovada` | `Implementada`
- **Escopo de pastas:** `src/features/<feature>/`, `src/data/<tipo>/`

---

## 1. Objetivo
Descreva em 2–3 frases o problema que esta feature resolve e o valor para o jogador.

## 2. Fora de Escopo (Não fazer agora)
- Item explicitamente deixado para fases futuras (evita *scope creep*).

## 3. Contrato de Dados (`src/data/`)
Liste os recursos/estruturas de dados e seus campos tipados:
- `<NomeData>`:
  - `id: StringName`
  - `display_name: String`
  - `...`

## 4. Eventos / Sinais (`EventBus` ou Locais)
- **Emite:** `...`
- **Escuta:** `...`

## 5. Comportamento e Regras de Negócio
1. Fluxo feliz (passo a passo).
2. Casos de borda (ex.: inventário cheio, sem dinheiro, célula ocupada).

## 6. Parâmetros de Juice e Visual (`src/data/juice/`)
- Animação / Tween: `...`
- Partículas / VFX: `...`
- Áudio (SFX + variação de pitch): `...`

## 7. Critérios de Aceite (Verificáveis)
- [ ] Critério funcional 1 (testável no jogo ou via teste unitário).
- [ ] Critério técnico 2 (cena isolada roda sem erro, tipagem estrita, script < 200 linhas).
- [ ] Validação visual (screenshot/execução conferida, se aplicável).
