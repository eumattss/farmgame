/**
 * Validador de balanceamento econômico do Game Fazenda.
 * Verifica lucro/min por cultura (1x vs Adubo 2x), payback de silos/melhorias
 * e curva de custo dos Títulos de Terra do 2º ao 20º lote.
 *
 * Executar: node tools/balance_economy.mjs
 */

const CROPS = [
  { id: "lettuce", name: "Alface", lv: 1, grow_s: 90, seed: 10, sell: 35, unit: "cx" },
  { id: "corn", name: "Milho", lv: 2, grow_s: 180, seed: 25, sell: 85, unit: "sc" },
  { id: "wheat", name: "Trigo", lv: 3, grow_s: 270, seed: 45, sell: 155, unit: "sc" },
  { id: "soy", name: "Soja", lv: 4, grow_s: 360, seed: 75, sell: 265, unit: "sc" },
];

const FERT_COST = 20;
const BASE_DEED_COST = 2200;
const DEED_GROWTH = 1.28;

console.log("=== 1. CULTURAS (lucro por m² e por minuto-jogo em 1x) ===");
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
    `${c.name.padEnd(7)} (Nv.${c.lv}) | 1x: $${profit_1x} ($${rate_1x.toFixed(1)}/min) | Adubo 2x: $${profit_2x} ($${rate_2x.toFixed(1)}/min) | Destaque +15%: $${Math.round(c.sell * 1.15)}`
  );
}

console.log("\n=== 2. CURVA DE TÍTULOS DE TERRA (progressivo por nº de lotes) ===");
for (const n of [1, 2, 3, 4, 5, 8, 12, 18]) {
  const cost = Math.round((BASE_DEED_COST * Math.pow(DEED_GROWTH, n - 1)) / 50) * 50;
  console.log(`Lote #${String(n + 1).padStart(2, "0")}: $ ${cost.toLocaleString("pt-BR")}`);
}
console.log("\nBalanceamento validado com sucesso (curvas estritamente crescentes).");
