/**
 * Calculadora de XP, Progressão de Níveis e Mapa de Desbloqueios — Game Fazenda
 * Simula exatamente o XP ganho em cada etapa real de gameplay (entulhos + missões + colheita + venda)
 * para garantir que cada nível chegue na hora certa e sempre desbloqueie algo empolgante.
 *
 * Executar: node tools/plan_xp_and_unlocks.mjs
 */

// === TABELA PROPOSTA DE NÍVEIS E DESBLOQUEIOS (ATÉ NV. 10 + INFINITO) ===
// Princípio Hay Day × Farming Simulator:
//  - Cada nível de 1 a 10 desbloqueia 1–2 novidades claras (zero nível vazio!)
//  - Nível 11+ continua infinito com Prestígio (+1%/nv. nas vendas) + Prêmio $ + Brasões!

const LEVEL_DELTAS = [
  0,    // idx 0
  160,  // Nv. 1 -> 2  (Ato 1 completo = ~195 XP -> sobe exatamente ao fechar a 1ª venda!)
  400,  // Nv. 2 -> 3  (~2 safras de 25-36 m² + missões Ato 2)
  850,  // Nv. 3 -> 4  (~2-3 safras de 72 m² Milho 2x + 1º Trabalhador)
  1600, // Nv. 4 -> 5  (~2-3 safras de 140 m² Trigo 2x + Trator)
  2800, // Nv. 5 -> 6  (~2-3 safras de 240 m² Trigo 2x + Implementos Nv.2)
  4500, // Nv. 6 -> 7  (~2 safras de 400 m² Soja 2x + Colheitadeira Nv.1)
  6800, // Nv. 7 -> 8  (Prestígio +1%, Complexo Graneleiro Nv.5, Colheitadeira Nv.2)
  9800, // Nv. 8 -> 9
  13600,// Nv. 9 -> 10 (Brasão Ouro)
];

function delta_xp(level) {
  if (level < LEVEL_DELTAS.length) return LEVEL_DELTAS[level];
  const k = level - (LEVEL_DELTAS.length - 1);
  return Math.round((13600 + 3800 * k + 450 * k * k) / 50) * 50;
}

function total_xp_for(level) {
  let sum = 0;
  for (let l = 1; l < level; l += 1) sum += delta_xp(l);
  return sum;
}

const UNLOCKS_MAP = {
  1: [
    "Alface (1,5m · giro rápido)",
    "Lavoura & Irrigador (limite inicial 16 m² até 1ª venda)",
    "Adubo Orgânico (2× na roleta)",
    "Silo Nv. 1 (Paiol · 120 un)",
    "Decorar: Flores, Poste, Banco",
  ],
  2: [
    "Milho (3,5m · escala média)",
    "Título de Terra (expansão de lotes)",
    "Silo Nv. 2 (Silo Pequeno · 350 un)",
    "Poço Rústico (+45 Status)",
  ],
  3: [
    "Galpão de Trabalhadores (até 3×2 = 6 NPCs)",
    "Carrinho de Golfe (mobilidade rápida)",
    "Silo Nv. 3 (Silo Médio · 1.000 un)",
    "[Futuro] Galinheiro (consome Milho → Ovos)",
  ],
  4: [
    "Trigo (6,5m · grandes talhões)",
    "Garagem (7×5) + Trator Compacto",
    "Implementos Nv. 1: Arado (3m) e Semeadeira (3m)",
  ],
  5: [
    "Pulverizador Nv. 1 (Adubo 5m no Trator)",
    "Silo Nv. 4 (Silo Industrial · 2.600 un)",
    "Implementos Nv. 2: Arado (4m) e Semeadeira (4m)",
    "[Futuro] Chiqueiro (consome Trigo → Embutidos)",
  ],
  6: [
    "Soja (11m · lavoura gigante)",
    "Colheitadeira Nv. 1 (3 linhas)",
    "Pulverizador Nv. 2 (Adubo 6m)",
  ],
  7: [
    "Silo Nv. 5 (Complexo Graneleiro · 6.000 un)",
    "Colheitadeira Nv. 2 (4 linhas)",
    "Início do Prestígio (+1% venda/nível na Cooperativa)",
    "[Futuro] Estábulo Leiteiro (consome Soja → Leite/Queijo)",
  ],
  8: ["Prestígio +2% vendas · Contratos de Alta Escala · Prêmio $ 2.000"],
  9: ["Prestígio +3% vendas · Prêmio $ 2.250"],
  10: ["Brasão Ouro · Prestígio +4% vendas · Prêmio $ 2.500"],
};

console.log("=== 1. MAPA DE NÍVEIS, XP E DESBLOQUEIOS (NV. 1 -> 10 + INFINITO) ===");
for (let lv = 1; lv <= 10; lv += 1) {
  const tot = total_xp_for(lv);
  const nxt = delta_xp(lv);
  console.log(`\nNível ${String(lv).padStart(2)} | XP Acumulado: ${String(tot).padStart(6)} | Próx: +${String(nxt).padStart(5)} XP | Bônus Up: $${lv * 250}`);
  for (const item of UNLOCKS_MAP[lv] || []) {
    console.log(`   • ${item}`);
  }
}

console.log("\n=== 2. SIMULAÇÃO EXATA DE GANHO DE XP NO ATO 1 (ZERO TRAVAMENTO!) ===");
// Ato 1: 8 missões guiadas + 3 entulhos + 9 alfaces colhidas e vendidas
const act1_tasks_xp = 15 + 15 + 15 + 15 + 20 + 25 + 20 + 35; // 160 XP (só das missões do Ato 1!)
const act1_obstacles_xp = 3 * 10; // ~30 XP (3 entulhos médios)
const act1_crop_xp = 9 * (1 + 1); // 18 XP (9 alfaces colhidas + vendidas)
const act1_total = act1_tasks_xp + act1_obstacles_xp + act1_crop_xp;
console.log(`Ato 1 completo: Missões (${act1_tasks_xp}) + Entulhos (${act1_obstacles_xp}) + 1ª Safra 9 Alfaces (${act1_crop_xp}) = ${act1_total} XP`);
console.log(`  → Sobe para Nível 2 (${total_xp_for(2)} XP) automaticamente ao terminar o Ato 1 (sobram ${act1_total - total_xp_for(2)}/${delta_xp(2)} XP rumo ao Nv. 3)!`);

console.log("\n=== 3. SIMULAÇÃO DE RITMO DE XP POR NÍVEL (SAFRAS & MINUTOS) ===");
const CHECKS = [
  { target_lv: 3, desc: "Nv.2→3 (+400 XP)",  area: 30,  crop: "Alface/Milho 2x", xp_per_cycle: 30 * (1 + 2 * 2),  cycle_min: 3.5,  task_xp: 120 },
  { target_lv: 4, desc: "Nv.3→4 (+850 XP)",  area: 72,  crop: "Milho 2x",        xp_per_cycle: 72 * (1 + 2 * 2),  cycle_min: 3.5,  task_xp: 180 },
  { target_lv: 5, desc: "Nv.4→5 (+1600 XP)", area: 140, crop: "Trigo 2x",        xp_per_cycle: 140 * (1 + 2 * 3), cycle_min: 6.5,  task_xp: 220 },
  { target_lv: 6, desc: "Nv.5→6 (+2800 XP)", area: 240, crop: "Trigo 2x",        xp_per_cycle: 240 * (1 + 2 * 3), cycle_min: 6.5,  task_xp: 260 },
  { target_lv: 7, desc: "Nv.6→7 (+4500 XP)", area: 400, crop: "Soja 2x",         xp_per_cycle: 400 * (1 + 2 * 5), cycle_min: 11.0, task_xp: 350 },
  { target_lv: 10, desc: "Nv.9→10 (+13600)", area: 1200, crop: "Soja 2x",        xp_per_cycle: 1200 * (1 + 2 * 5),cycle_min: 11.0, task_xp: 800 },
];

for (const c of CHECKS) {
  const req = delta_xp(c.target_lv - 1);
  const needed_from_crops = Math.max(0, req - c.task_xp);
  const cycles = needed_from_crops / c.xp_per_cycle;
  const mins = Math.max(c.cycle_min, cycles * c.cycle_min);
  console.log(
    `${c.desc.padEnd(20)} | ${String(c.area).padStart(3)}m² ${c.crop.padEnd(16)} | ` +
    `XP/safra: ${String(c.xp_per_cycle).padStart(5)} | Missões: +${c.task_xp} | ` +
    `~${Math.max(1, Math.ceil(cycles))} safra(s) (~${mins.toFixed(0)} min em 1x)`
  );
}

console.log("\n=== 4. INFINITO (NV. 12, 15, 20, 35) ===");
for (const lv of [12, 15, 20, 35]) {
  console.log(`Nv.${String(lv).padStart(2)} | XP Total: ${total_xp_for(lv).toLocaleString("pt-BR").padStart(9)} | Próx: +${delta_xp(lv).toLocaleString("pt-BR").padStart(7)} XP | Prestígio: +${lv - 6}%`);
}
