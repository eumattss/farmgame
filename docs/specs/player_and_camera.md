# Mini-Spec: Cena Stylized PBR, Personagem Controlável e Câmera (`player_and_camera`)

- **Marco relacionado (`docs/PROGRESS.json`):** `M1.1`
- **Status:** `Implementada`
- **Escopo de pastas:** `src/data/`, `src/data/juice/`, `src/features/player/`, `src/visuals/`, `src/ui/`, `tests/`

---

## 1. Objetivo
Entregar o primeiro ambiente jogável em 3D top-down com estética **cartoon + realista (Stylized PBR)**, um personagem fazendeiro controlável com resposta tátil suave e câmera top-down com suavização, *look-ahead* na direção do movimento e zoom.

## 2. Fora de Escopo (Não fazer agora)
- Arar, plantar, regar e colher (pertence a `M1.2`).
- Compra/venda de sementes e economia ativa (pertence a `M1.3`).
- Construção em grid ou IA de empregados (pertence às Fases 2 e 3).

## 3. Contrato de Dados (`src/data/`)
- `src/data/player_config.ts` (`PlayerMovementConfig`):
  - `max_speed`, `sprint_multiplier`, `acceleration`, `deceleration`, `turn_speed`, `world_bounds_half_size`, `collider_radius`.
- `src/data/juice/camera_and_player_juice.ts`:
  - `CameraConfig`: `fov`, `base_offset`, `min_zoom`, `max_zoom`, `zoom_step`, `zoom_smoothing`, `follow_smoothing`, `look_ahead_distance`, `look_ahead_smoothing`.
  - `PlayerJuiceConfig`: `bob_frequency`, `bob_amplitude`, `tilt_amount`, `squash_on_step`, `idle_breath_speed`, `idle_breath_scale`, `dust_spawn_interval`.

## 4. Eventos / Sinais (`EventBus` ou Locais)
- **Escuta:** `time_updated` para ajustar suavemente ângulo e tonalidade da luz solar ao longo do dia.
- **Não altera** contratos existentes do `EventBus`.

## 5. Comportamento e Regras de Negócio
1. **Movimentação (`player_kinematics.ts` — TS puro):**
   - Suporta `WASD` e Setas direcionais (com normalização diagonal) + `Shift` para corrida.
   - Aceleração e desaceleração suaves (envelope estilo ADSR, sem paradas secas).
   - Rotação suave na direção da velocidade.
   - Clamping nos limites da fazenda e resolução simples de colisão circular contra construções/árvores estáticas.
2. **Câmera Top-Down (`camera_rig_math.ts` — TS puro):**
   - Segue o personagem com amortecimento exponencial independente de FPS.
   - Aplica *look-ahead* proporcional à velocidade do personagem.
   - Zoom suave via scroll do mouse (e teclas `+`/`-` como fallback), limitado entre `min_zoom` e `max_zoom`.
3. **Cenário Stylized PBR (`src/visuals/`):**
   - Luz solar direcional quente com sombras suaves (`2048×2048`) + luz hemisférica fria/terrosa.
   - Materiais PBR com texturas procedurais sutis e *rim lighting* Fresnel para leitura clara em câmera top-down.
   - Ambiente de fazenda vivo: terreno inicial 12×12 com moldura de madeira, casa/celeiro estilizado, banca à beira da estrada, caminho de terra, árvores com balanço de vento, cercas e tufos de grama via `InstancedMesh`.

## 6. Parâmetros de Juice e Visual (`src/data/juice/`)
- Personagem estilizado com chapéu de palha (silhueta legível de cima), balanço de braços/pernas, inclinação na corrida, respiração em idle e *squash & stretch* sutil.
- Partículas de poeira em pool (`InstancedMesh`) surgindo nos passos ao correr.

## 7. Critérios de Aceite (Verificáveis)
- [x] Personagem se move em 3D top-down com aceleração/desaceleração suaves e normalização diagonal.
- [x] Câmera segue suavemente com *look-ahead* e zoom funcional.
- [x] Iluminação direcional quente + ambiente frio + *rim light* aplicados no cenário.
- [x] Parâmetros de movimento, câmera e juice vivem em `src/data/` sem hardcode na lógica.
- [x] Testes unitários no Vitest validam `player_kinematics.ts` e `camera_rig_math.ts`.
- [x] `npm run typecheck`, `npm run test`, `npm run build` e validação visual no navegador passam sem erros.
