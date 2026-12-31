/**
 * Validador de balanceamento econômico do Game Fazenda.
 * Verifica lucro/min por cultura (1x vs Adubo 2x), evolução do Silo (Nv. 1–5),
 * custo de Trabalhadores e curva de Títulos de Terra (28 lotes 7×4).
 *
 * Executar: node tools/balance_economy.mjs
 */

const CROPS = [
  { id: "lettuce", name: "Alface", lv: 1, grow_s: 90, seed: 10, sell: 35, unit: "un" },
  { id: "corn", name: "Milho", lv: 2, grow_s: 180, seed: 25, sell: 85, unit: "un" },
  { id: "wheat", name: "Trigo", lv: 3, grow_s: 270, seed: 45, sell: 155, unit: "un" },
  { id: "soy", name: "Soja", lv: 4, grow_s: 360, seed: 75, sell: 265, unit: "un" },
];

const SILO_LEVELS = [
  { level: 1, name: "Paiol de Grãos", cost: 450, total_cap: 100 },
  { level: 2, name: "Silo Pequeno", cost: 1600, total_cap: 250 },
  { level: 3, name: "Silo Médio", cost: 4800, total_cap: 600 },
  { level: 4, name: "Silo Industrial", cost: 14000, total_cap: 1500 },
  { level: 5, name: "Complexo de Silos", cost: 32000, total_cap: 3500 },
];

const FERT_COST = 15;
const WORKER_HIRE_COST = 2400;
const WORKER_DAILY_WAGE = 220;
const BASE_DEED_COST = 2200;
const DEED_GROWTH = 1.28;

console.log("=== 1. CULTURAS (lucro por m² e por minuto-jogo em 1x · unidade: un) ===");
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
    `${c.name.padEnd(7)} (Nv.${c.lv}) | 1x: $${profit_1x}/${c.unit} ($${rate_1x.toFixed(1)}/min) | Adubo 2x: $${profit_2x} ($${rate_2x.toFixed(1)}/min) | Destaque +15%: $${Math.round(c.sell * 1.15)}`
  );
}

console.log("\n=== 2. EVOLUÇÃO DO SILO UNIFICADO (4×4 · Nv. 1–5) ===");
let prev_cap = 0;
for (const s of SILO_LEVELS) {
  if (s.total_cap <= prev_cap) {
    throw new Error(`Capacidade não crescente no Silo Nv.${s.level}!`);
  }
  prev_cap = s.total_cap;
  console.log(
    `Nv.${s.level} ${s.name.padEnd(18)} | Custo: $ ${s.cost.toLocaleString("pt-BR").padStart(6)} | Capacidade Global: ${s.total_cap} un`
  );
}

console.log("\n=== 3. TRABALHADORES (máx. 3 Galpões × 2 = 6) ===");
console.log(
  `Contratação: $ ${WORKER_HIRE_COST.toLocaleString("pt-BR")} | Diária: $ ${WORKER_DAILY_WAGE}/dia | Folha cheia (6): $ ${(WORKER_DAILY_WAGE * 6).toLocaleString("pt-BR")}/dia`
);

console.log("\n=== 4. CURVA DE TÍTULOS DE TERRA (28 lotes 7×4) ===");
for (const n of [1, 2, 3, 4, 5, 8, 12, 18, 27]) {
  const cost = Math.round((BASE_DEED_COST * Math.pow(DEED_GROWTH, n - 1)) / 50) * 50;
  console.log(`Lote #${String(n + 1).padStart(2, "0")}: $ ${cost.toLocaleString("pt-BR")}`);
}
console.log("\nBalanceamento validado com sucesso (curvas estritamente crescentes).");
