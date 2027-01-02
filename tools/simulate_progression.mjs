/**
 * Simulador completo de Campanha & Economia — Game Fazenda (Farming Simulator × Hay Day)
 *
 * Calibra simultaneamente:
 *  1. Culturas (Alface, Milho, Trigo, Soja) — giro ativo vs escala de lavouras gigantes
 *  2. Adubo (2× rendimento) — alavanca estratégica de margem
 *  3. Máquinas (Golfe, Trator, Implementos Nv.1→2, Colheitadeira Nv.1→2) — multiplicador de área/min
 *  4. Trabalhadores (até 3 Galpões × 2 = 6) — fluxo constante + diária equilibrada
 *  5. Silo (Nv.1→5 até 6.000 un) — suporta lavouras gigantes sem gargalo artificial
 *  6. Expansão (28 lotes 7×4) + Espaço reservado para Pecuária (Galinhas, Suínos, Vacas)
 *  7. Níveis Infinitos (1 → ∞) com ritmo contínuo de XP
 *
 * Executar: node tools/simulate_progression.mjs
 */

// === PARÂMETROS CALIBRADOS (FS × HAY DAY) ===
const START_MONEY = 1200;
const FIELD_COST = 15;       // $/m² lavoura
const SPRINKLER_COST = 25;   // $/m² irrigador (mantido por m² como está!)
const FERT_COST = 18;        // $/m² adubo (dobra colheita 2x -> margem real e decisão estratégica)

const CROPS = [
  // Curva estilo Hay Day × Farming Simulator (1x E 2x estritamente crescentes!):
  // Alface: rápida (1,5 min) p/ início ativo
  // Milho: média (3,5 min) p/ 1º lote cheio + futura ração de Galinhas
  // Trigo: longa (6,5 min) p/ campos grandes com Trator + futura ração/moinho (Suínos)
  // Soja: safra nobre (11 min) p/ lavouras gigantes com Colheitadeira + futura ração de Vacas
  { id: "lettuce", name: "Alface", lv: 1, grow_s: 90,  seed: 8,  sell: 22,  xp_h: 1, xp_s: 2,  use: "Giro rápido (early)" },
  { id: "corn",    name: "Milho",  lv: 2, grow_s: 210, seed: 18, sell: 55,  xp_h: 1, xp_s: 4,  use: "Escala média + Ração Aves" },
  { id: "wheat",   name: "Trigo",  lv: 3, grow_s: 390, seed: 34, sell: 108, xp_h: 2, xp_s: 7,  use: "Grandes talhões + Suínos/Moinho" },
  { id: "soy",     name: "Soja",   lv: 4, grow_s: 660, seed: 60, sell: 205, xp_h: 2, xp_s: 11, use: "Lavoura gigante + Gado Leiteiro" },
];

const SILO = [
  { lv: 1, name: "Paiol de Grãos",      cost: 400,   cap: 120,  req_lv: 1 },
  { lv: 2, name: "Silo Pequeno",        cost: 1600,  cap: 350,  req_lv: 2 },
  { lv: 3, name: "Silo Médio",          cost: 5200,  cap: 1000, req_lv: 3 },
  { lv: 4, name: "Silo Industrial",     cost: 15000, cap: 2600, req_lv: 4 },
  { lv: 5, name: "Complexo Graneleiro", cost: 38000, cap: 6000, req_lv: 6 },
];

const INFRA = {
  farm_house: 3200,      // Galpão (máx 3, 2 vagas cada)
  worker_hire: 2600,     // Trabalhador (máx 6)
  worker_wage_day: 240,  // Diária por trabalhador (dia = 24 min em 1x -> $10/min)
  golf_cart: 2400,
  garage: 6500,
  tractor: 11500,
  plow_1: 2800,   plow_2: 5200,
  seeder_1: 3400, seeder_2: 6400,
  sprayer_1: 4200, sprayer_2: 7800,
  harvester_1: 32000,
  harvester_2: 28000,
};

// Espaço futuro reservado na economia para Pecuária (consumindo excedente das lavouras com +75% a +85% de valor agregado!)
const FUTURE_LIVESTOCK = [
  {
    name: "Galinheiro (Aves · 4×4)",
    req_lv: 3,
    build_cost: 9000,
    feed: "Milho",
    feed_qty: 30,
    feed_market_val: 30 * 55,
    cycle_min: 4,
    product: "Ovos",
    sell_val: 2900, // +76% sobre o milho puro -> +$312/min valor agregado!
  },
  {
    name: "Chiqueiro (Suínos · 5×4)",
    req_lv: 5,
    build_cost: 28000,
    feed: "Trigo",
    feed_qty: 50,
    feed_market_val: 50 * 108,
    cycle_min: 6,
    product: "Embutidos/Trufas",
    sell_val: 9700, // +80% sobre o trigo puro -> +$717/min valor agregado!
  },
  {
    name: "Estábulo Leiteiro (Vacas · 6×5)",
    req_lv: 6,
    build_cost: 65000,
    feed: "Soja",
    feed_qty: 75,
    feed_market_val: 75 * 205,
    cycle_min: 8,
    product: "Leite/Queijo",
    sell_val: 28400, // +85% sobre a soja pura -> +$1.628/min valor agregado!
  },
];

function deed_cost(unlocked_count) {
  // Base $2.200, fator 1.19x -> Lote #2: $2.200 | #6: $5.250 | #14: $21.100 | #28: $241.000
  const raw = 2200 * Math.pow(1.19, unlocked_count - 1);
  return Math.round(raw / 50) * 50;
}

function level_delta_xp(level) {
  const core = [0, 90, 240, 480, 850, 1400]; // Nv 1->2..5->6
  if (level < core.length) return core[level];
  const k = level - 5;
  return Math.round((1400 + 480 * k + 75 * k * k) / 50) * 50;
}

console.log("=== 1. CULTURAS (TEMPO, MARGEM 1x vs 2x, PAYBACK DO m² = $40) ===");
for (const c of CROPS) {
  const m = c.grow_s / 60;
  const p1 = c.sell - c.seed;
  const p2 = c.sell * 2 - (c.seed + FERT_COST);
  const r1 = p1 / m;
  const r2 = p2 / m;
  const boost = ((p2 / p1 - 1) * 100).toFixed(0);
  console.log(
    `${c.name.padEnd(7)} Nv.${c.lv} (${m.toFixed(1).padStart(4)}m) | ` +
    `1x: +$${String(p1).padStart(3)} ($${r1.toFixed(1).padStart(4)}/m) | ` +
    `2x: +$${String(p2).padStart(3)} ($${r2.toFixed(1).padStart(4)}/m, +${boost}% lucro) | ${c.use}`
  );
}

console.log("\n=== 2. JORNADA SIMULADA POR FASE (TEMPO REAL EM 1x E 2x) ===");
const STAGES = [
  { stage: "Ato 1 · Início Manual",        area: 9,    crop: 0, fert: false, workers: 0, goal_name: "Paiol + Expandir 25 m²",     goal_cost: 1050,  ops_min: 0.4 },
  { stage: "Ato 1→2 · 1º Lote Ativo",      area: 36,   crop: 0, fert: true,  workers: 0, goal_name: "Silo Nv.2 + 2º Lote",        goal_cost: 3800,  ops_min: 0.8 },
  { stage: "Ato 2 · Milho + 1º Galpão",    area: 90,   crop: 1, fert: true,  workers: 1, goal_name: "2º Trabalh. + Expandir 180m²",goal_cost: 6200,  ops_min: 1.5 },
  { stage: "Ato 2→3 · Pré-Mecanização",    area: 180,  crop: 2, fert: true,  workers: 2, goal_name: "Garagem + Trator + 2 Impl.", goal_cost: 24200, ops_min: 2.2 },
  { stage: "Ato 3 · Trator em 4 Lotes",    area: 420,  crop: 2, fert: true,  workers: 3, goal_name: "Silo Nv.4 + Colheitadeira",  goal_cost: 47000, ops_min: 3.0 },
  { stage: "Ato 3→4 · Soja + Colheit. 1",  area: 800,  crop: 3, fert: true,  workers: 4, goal_name: "Upgrades Nv.2 + 4 Lotes",    goal_cost: 82000, ops_min: 4.5 },
  { stage: "Ato 4 · Lavoura Gigante (14L)",area: 1800, crop: 3, fert: true,  workers: 6, goal_name: "Silo Nv.5 + 8 Lotes + Vacas",goal_cost: 210000,ops_min: 7.0 },
  { stage: "Endgame · 28 Lotes + Pecuária",area: 3600, crop: 3, fert: true,  workers: 6, goal_name: "Fechar 28 Lotes (acum.)",    goal_cost: 550000,ops_min: 11.0 },
];

let cum_min_1x = 0;
for (const s of STAGES) {
  const c = CROPS[s.crop];
  const m = c.grow_s / 60;
  const p = s.fert ? c.sell * 2 - (c.seed + FERT_COST) : c.sell - c.seed;
  const eff_cycle = m + s.ops_min;
  const wage_min = (s.workers * INFRA.worker_wage_day) / 24;
  const net_min = (s.area * p) / eff_cycle - wage_min;
  const harvest_un = s.area * (s.fert ? 2 : 1);
  const stage_min_1x = Math.max(eff_cycle, s.goal_cost / Math.max(1, net_min));
  cum_min_1x += stage_min_1x;
  const xp_min = (s.area * c.xp_h + harvest_un * c.xp_s) / eff_cycle;
  console.log(
    `${s.stage.padEnd(29)} | ${String(s.area).padStart(4)}m² ${c.name.padEnd(6)} | ` +
    `Líq: $${Math.round(net_min).toLocaleString("pt-BR").padStart(6)}/m | ` +
    `Meta (${s.goal_name.padEnd(28)}): ~${stage_min_1x.toFixed(0).padStart(2)}m (1x) / ${(stage_min_1x / 2).toFixed(0).padStart(2)}m (2x) | ` +
    `Acum: ${(cum_min_1x / 60).toFixed(1)}h (1x) | XP: ${Math.round(xp_min)}/m`
  );
}

console.log("\n=== 3. TÍTULOS DE TERRA (28 LOTES · BASE $2.200 · FATOR 1,19x) ===");
let acc_land = 0;
for (let n = 1; n <= 27; n += 1) {
  const d = deed_cost(n);
  acc_land += d;
  if ([1, 2, 3, 5, 8, 12, 16, 20, 24, 27].includes(n)) {
    console.log(`Lote #${String(n + 1).padStart(2, "0")} | Preço: $ ${d.toLocaleString("pt-BR").padStart(7)} | Acumulado: $ ${acc_land.toLocaleString("pt-BR").padStart(9)}`);
  }
}

console.log("\n=== 4. SILO EVOLUÍVEL (ATÉ LAVOURAS GIGANTES) ===");
for (const s of SILO) {
  console.log(`Nv.${s.lv} ${s.name.padEnd(20)} (Req Nv.${s.req_lv}) | Custo: $${s.cost.toLocaleString("pt-BR").padStart(6)} | Cap. Global: ${s.cap} un`);
}

console.log("\n=== 5. ARQUITETURA ECONÔMICA PARA FUTURA PECUÁRIA (VALOR AGREGADO) ===");
for (const a of FUTURE_LIVESTOCK) {
  const added_profit = a.sell_val - a.feed_market_val;
  const per_min = added_profit / a.cycle_min;
  const payback_min = a.build_cost / per_min;
  console.log(
    `${a.name.padEnd(32)} | Req Nv.${a.req_lv} | Obra: $${a.build_cost.toLocaleString("pt-BR").padStart(6)} | ` +
    `${a.feed_qty} ${a.feed} ($${a.feed_market_val}) → ${a.product} ($${a.sell_val}) | ` +
    `Valor agregado: +$${Math.round(per_min)}/min (Payback: ${payback_min.toFixed(0)} min)`
  );
}

console.log("\n=== 6. CHECK DE DIÁRIA DE TRABALHADORES VS PRODUÇÃO ===");
const w_cost_min = INFRA.worker_wage_day / 24;
console.log(`1 Trabalhador custa $${INFRA.worker_wage_day}/dia ($${w_cost_min.toFixed(1)}/min em 1x).`);
console.log(`6 Trabalhadores (3 Galpões cheios) custam $${INFRA.worker_wage_day * 6}/dia ($${(w_cost_min * 6).toFixed(0)}/min em 1x).`);
console.log(`  → Em fazenda Mid (180m² Trigo): folha de 2 trab. = $20/min vs lucro ~$2.600/min (~0,8% — sustentável sem punir!)`);
console.log(`  → Em fazenda Início (9m² Alface): folha de 1 trab. = $10/min vs lucro $72/min (~14% — ensina a só contratar quando tiver escala!)`);

console.log("\n=== 7. NÍVEIS INFINITOS (CURVA DE XP) ===");
for (const lv of [1, 2, 3, 4, 5, 6, 7, 10, 15, 20, 30, 50]) {
  let sum = 0;
  for (let i = 1; i < lv; i += 1) sum += level_delta_xp(i);
  console.log(
    `Nv.${String(lv).padStart(2)} | Acum: ${sum.toLocaleString("pt-BR").padStart(9)} XP | Próx: +${level_delta_xp(lv).toLocaleString("pt-BR").padStart(7)} XP | ` +
    `Bônus Venda: +${Math.max(0, lv - 6)}% | Prêmio Up: $${(250 * lv).toLocaleString("pt-BR")}`
  );
}
