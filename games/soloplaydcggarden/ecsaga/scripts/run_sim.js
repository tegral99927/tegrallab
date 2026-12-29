const fs = require('fs');
const path = require('path');
const { runBatchSimulation } = require('../js/sim/simulator');

const baseDir = path.resolve(__dirname, '..');
const dataDir = path.join(baseDir, 'data');

const data = {
  config: JSON.parse(fs.readFileSync(path.join(dataDir, 'config.json'), 'utf8')),
  cards: JSON.parse(fs.readFileSync(path.join(dataDir, 'cards.json'), 'utf8')),
  products: JSON.parse(fs.readFileSync(path.join(dataDir, 'products.json'), 'utf8')),
  events: JSON.parse(fs.readFileSync(path.join(dataDir, 'events.json'), 'utf8')),
  i18n: JSON.parse(fs.readFileSync(path.join(dataDir, 'i18n.json'), 'utf8'))
};

const args = process.argv.slice(2);
const runsPerModel = Number(args[0]) || 400;
const seedPrefix = args[1] || 'TUNE-V1';
const jsonOut = args[2] || null;

const agents = ['random', 'beginner', 'standard', 'expert'];
const summary = {};

console.log(`=== EC Saga Auto-Play Simulation (${runsPerModel} runs/model, seedPrefix=${seedPrefix}) ===`);

for (const agent of agents) {
  const t0 = Date.now();
  const res = runBatchSimulation(data, { agentName: agent, runsPerModel, seedPrefix });
  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  summary[agent] = res;

  const pct = (v) => `${(v * 100).toFixed(2)}%`;
  console.log(`\n[${agent.toUpperCase()}] (${res.totalRuns} runs in ${elapsed}s)`);
  console.log(
    `  Clear Rate : ${pct(res.clearRate)} (95% CI: ${pct(res.ci95.low)} - ${pct(res.ci95.high)}) | ` +
    `CEO: ${pct(res.ceoRate)} | EXIT: ${pct(res.exitRate)}`
  );
  console.log(
    `  R&D        : ${pct(res.byModel.rd.clearRate)} (CEO ${pct(res.byModel.rd.ceoRate)}, EXIT ${pct(res.byModel.rd.exitRate)}, avgTurn ${res.byModel.rd.avgClearTurn.toFixed(1)}, margin ${pct(res.byModel.rd.avgProfitMargin)})`
  );
  console.log(
    `  Wholesale  : ${pct(res.byModel.wholesale.clearRate)} (CEO ${pct(res.byModel.wholesale.ceoRate)}, EXIT ${pct(res.byModel.wholesale.exitRate)}, avgTurn ${res.byModel.wholesale.avgClearTurn.toFixed(1)}, margin ${pct(res.byModel.wholesale.avgProfitMargin)})`
  );
  console.log(
    `  Model Diff : ${res.modelDiffPP.toFixed(2)}pp | Clear Turn avg/med: ${res.avgClearTurn.toFixed(1)}/${res.medianClearTurn.toFixed(1)} | ` +
    `Loss Turn avg: ${res.avgLossTurn.toFixed(1)} | Crisis: ${pct(res.crisisRate)} | NegEvLoss: ${pct(res.negEventDefeatRate)}`
  );
  console.log(`  Loss Causes: ${JSON.stringify(res.lossReasons)}`);
}

if (jsonOut) {
  fs.writeFileSync(jsonOut, JSON.stringify(summary, null, 2), 'utf8');
  console.log(`\nSaved detailed JSON results to ${jsonOut}`);
}
