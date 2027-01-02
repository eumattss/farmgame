/**
 * Validador de balanceamento econômico do Game Fazenda (Capim -> Milho -> Trigo -> Soja).
 * Verifica lucro/min por cultura (1x vs Adubo 2x), evolução do Silo (Nv. 1–5 até 6.000 un),
 * Trabalhadores e curva de Títulos de Terra (28 lotes 7×4).
 *
 * Executar: node tools/balance_economy.mjs
 */

const CROPS = [
  { id: "hay", name: "Capim", stage: 1, grow_s: 70, seed: 8, sell: 22, unit: "un" },
  { id: "corn", name: "Milho", stage: 2, grow_s: 150, seed: 18, sell: 55, unit: "un" },
  { id: "wheat", name: "Trigo", stage: 6, grow_s: 240, seed: 34, sell: 108, unit: "un" },
  { id: "soy", name: "Soja", stage: 8, grow_s: 360, seed: 60, sell: 205, unit: "un" },
];

const SILO_LEVELS = [
  { level: 1, name: "Paiol de Grãos", cost: 400, total_cap: 120 },
  { level: 2, name: "Silo Pequeno", cost: 1600, total_cap: 350 },
  { level: 3, name: "Silo Médio", cost: 5200, total_cap: 1000 },
  { level: 4, name: "Silo Industrial", cost: 15000, total_cap: 2600 },
  { level: 5, name: "Complexo Graneleiro", cost: 38000, total_cap: 6000 },
];

const COOP_LEVELS = [
  { level: 1, name: "Galinheiro Rústico", cost: 900, feed: 2, eggs: 3, cycle_s: 65 },
  { level: 2, name: "Galinheiro de Madeira", cost: 2800, feed: 5, eggs: 8, cycle_s: 65 },
  { level: 3, name: "Aviário Coberto", cost: 7500, feed: 12, eggs: 20, cycle_s: 65 },
  { level: 4, name: "Granja Avícola", cost: 18000, feed: 28, eggs: 48, cycle_s: 65 },
  { level: 5, name: "Complexo Avícola", cost: 42000, feed: 64, eggs: 110, cycle_s: 65 },
];
const EGG_PRICE = 75;
const CORN_SELL = 55;

const FERT_COST = 18;
const WORKER_HIRE_COST = 2600;
const WORKER_DAILY_WAGE = 240;
const BASE_DEED_COST = 2200;
const DEED_GROWTH = 1.19;

console.log("=== 1. CULTURAS ATIVAS (lucro por m² e por minuto-jogo em 1x · unidade: un) ===");
let prev_base_rate = 0;
let prev_fert_rate = 0;
for (const c of CROPS) {
  const mins = c.grow_s / 60;
  const profit_1x = c.sell - c.seed;
  const profit_2x = c.sell * 2 - (c.seed + FERT_COST);
  const rate_1x = profit_1x / mins;
  const rate_2x = profit_2x / mins;
  if (rate_1x <= prev_base_rate || rate_2x <= prev_fert_rate) {
    throw new Error(`Curva invertida em ${c.name}!`);
  }
  prev_base_rate = rate_1x;
  prev_fert_rate = rate_2x;
  console.log(
    `${c.name.padEnd(7)} (Est.${c.stage} · ${mins.toFixed(1)}m) | 1x: $${profit_1x}/${c.unit} ($${rate_1x.toFixed(1)}/min) | Adubo 2x: $${profit_2x} ($${rate_2x.toFixed(1)}/min) | Destaque +15%: $${Math.round(c.sell * 1.15)}`
  );
}

console.log("\n=== 2. EVOLUÇÃO DO SILO UNIFICADO (4×4 · Nv. 1–5 · Lavouras Gigantes) ===");
let prev_cap = 0;
for (const s of SILO_LEVELS) {
  if (s.total_cap <= prev_cap) {
    throw new Error(`Capacidade não crescente no Silo Nv.${s.level}!`);
  }
  prev_cap = s.total_cap;
  console.log(
    `Nv.${s.level} ${s.name.padEnd(20)} | Custo: $ ${s.cost.toLocaleString("pt-BR").padStart(6)} | Capacidade Global: ${s.total_cap} un`
  );
}

console.log("\n=== 3. TRABALHADORES (máx. 3 Galpões × 2 = 6) ===");
console.log(
  `Contratação: $ ${WORKER_HIRE_COST.toLocaleString("pt-BR")} | Diária: $ ${WORKER_DAILY_WAGE}/dia | Folha cheia (6): $ ${(WORKER_DAILY_WAGE * 6).toLocaleString("pt-BR")}/dia`
);

console.log("\n=== 4. CURVA DE TÍTULOS DE TERRA (28 lotes 7×4 · fator 1,19×) ===");
for (const n of [1, 2, 3, 5, 8, 12, 16, 20, 27]) {
  const cost = Math.round((BASE_DEED_COST * Math.pow(DEED_GROWTH, n - 1)) / 50) * 50;
  console.log(`Lote #${String(n + 1).padStart(2, "0")}: $ ${cost.toLocaleString("pt-BR")}`);
}

console.log("\n=== 5. GALINHEIRO EVOLUÍVEL (4×4 · Nv. 1–5 · Milho → Ovos $ 75/un) ===");
let prev_eggs = 0;
for (const c of COOP_LEVELS) {
  const corn_value = c.feed * CORN_SELL;
  const egg_value = c.eggs * EGG_PRICE;
  const value_added_pct = Math.round(((egg_value - corn_value) / corn_value) * 100);
  if (c.eggs <= prev_eggs || egg_value <= corn_value) {
    throw new Error(`Curva de ovos inválida no Galinheiro Nv.${c.level}!`);
  }
  prev_eggs = c.eggs;
  console.log(
    `Nv.${c.level} ${c.name.padEnd(22)} | Custo: $ ${c.cost.toLocaleString("pt-BR").padStart(6)} | ${c.feed} Milho → ${c.eggs} Ovos ($ ${egg_value.toLocaleString("pt-BR")} · +${value_added_pct}% vs grão)`
  );
}
console.log("\nBalanceamento validado com sucesso (curvas estritamente crescentes).");
