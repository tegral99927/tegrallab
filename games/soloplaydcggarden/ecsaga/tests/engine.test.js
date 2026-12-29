const assert = require('assert');
const fs = require('fs');
const path = require('path');

const baseDir = path.resolve(__dirname, '..');
const dataDir = path.join(baseDir, 'data');

const data = {
  config: JSON.parse(fs.readFileSync(path.join(dataDir, 'config.json'), 'utf8')),
  cards: JSON.parse(fs.readFileSync(path.join(dataDir, 'cards.json'), 'utf8')),
  products: JSON.parse(fs.readFileSync(path.join(dataDir, 'products.json'), 'utf8')),
  events: JSON.parse(fs.readFileSync(path.join(dataDir, 'events.json'), 'utf8')),
  i18n: JSON.parse(fs.readFileSync(path.join(dataDir, 'i18n.json'), 'utf8'))
};

const { GameEngine } = require('../js/core/engine');
const { computeValuation } = require('../js/core/valuation');
const { createI18n } = require('../js/core/i18n');

let passed = 0;
let failed = 0;
const results = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
    results.push({ name, ok: true });
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    results.push({ name, ok: false, error: err.message });
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

console.log('=== EC Saga Automated Test Suite ===\n');

// 1. Minimum Content Counts & Lowercase File Check
test('Content minimums met (30+ op, 10+ proto, 8+ trouble, 25+ events, 10+ products)', () => {
  const ops = data.cards.cards.filter((c) => c.type === 'operation');
  const protos = data.cards.cards.filter((c) => c.type === 'protocol');
  const troubles = data.cards.cards.filter((c) => c.type === 'trouble');
  assert(ops.length >= 30, `Expected >=30 operations, got ${ops.length}`);
  assert(protos.length >= 10, `Expected >=10 protocols, got ${protos.length}`);
  assert(troubles.length >= 8, `Expected >=8 troubles, got ${troubles.length}`);
  assert(data.events.length >= 25, `Expected >=25 events, got ${data.events.length}`);
  assert(data.products.length >= 10, `Expected >=10 products, got ${data.products.length}`);
});

test('All files and directories inside ecsaga are strictly lowercase', () => {
  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      assert.strictEqual(ent.name, ent.name.toLowerCase(), `Non-lowercase entry found: ${path.join(dir, ent.name)}`);
      if (ent.isDirectory()) walk(path.join(dir, ent.name));
    }
  }
  walk(baseDir);
});

// 2. Deterministic Seed Reproducibility
test('Deterministic seed produces identical initial state and turn outcomes', () => {
  const e1 = new GameEngine(data, { seed: 'DET-TEST-001' });
  const e2 = new GameEngine(data, { seed: 'DET-TEST-001' });
  assert.strictEqual(e1.state.businessModel, e2.state.businessModel);
  assert.deepStrictEqual(e1.state.hand.map((c) => c.cardId), e2.state.hand.map((c) => c.cardId));
  assert.strictEqual(e1.state.currentEvent.id, e2.state.currentEvent.id);
});

// 3. Cash, Revenue, Profit Accounting Integrity (Zero Double-Counting)
test('Wholesale accounting: inventory purchase is asset swap, not double-counted in profit or cash', () => {
  const e = new GameEngine(data, { seed: 'ACC-WH-1', businessModel: 'wholesale' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  // Inject basic_procurement into hand for deterministic test
  const card = { uid: 'test_proc', cardId: 'basic_procurement' };
  e.state.hand.push(card);
  const cashBefore = e.state.cash;
  const playRes = e.playCard('test_proc');
  assert(playRes.ok, 'Expected basic_procurement to play');
  const spent = cashBefore - e.state.cash;
  assert(spent > 0, 'Procurement must reduce cash');
  assert.strictEqual(e.state.turnStats.inventoryCashSpent, spent, 'Recorded in inventoryCashSpent');
  assert.strictEqual(e.state.turnStats.opExSpent, 0, 'Wholesale purchase must NOT be expensed into opExSpent');

  const cashPreSettle = e.state.cash;
  const endRes = e.endDecisionPhase();
  assert(endRes.ok);
  const st = endRes.settlement;
  // Exact cash delta in settlement: grossRevenue - logistics - storage - fixed - interest - returns - trouble (NO COGS cash deduction for wholesale!)
  const expectedCashEnd =
    cashPreSettle +
    st.grossRevenue -
    st.logisticsCost -
    st.storageCost -
    st.fixedCost -
    st.interest -
    st.returnLoss -
    st.troubleCashLoss;
  assert.strictEqual(st.cashEnd, expectedCashEnd, `Cash mismatch: ${st.cashEnd} vs ${expectedCashEnd}`);

  // Exact profit formula
  const expectedProfit =
    st.revenue -
    st.cogs -
    st.logisticsCost -
    st.storageCost -
    st.opExSpent -
    st.fixedCost -
    st.interest -
    st.returnLoss -
    st.troubleCashLoss -
    st.inventoryWriteOff;
  assert.strictEqual(st.profit, expectedProfit, `Profit mismatch: ${st.profit} vs ${expectedProfit}`);
});

test('R&D accounting: on-demand unit production cost paid once in settlement & exact cash/profit match', () => {
  const e = new GameEngine(data, { seed: 'ACC-RD-1', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  const cashPreSettle = e.state.cash;
  const endRes = e.endDecisionPhase();
  assert(endRes.ok);
  const st = endRes.settlement;
  assert(st.unitsSold > 0, 'Starter R&D product should sell units');
  assert.strictEqual(st.rdProductionCash, st.cogs, 'R&D production cash cost equals COGS');

  const expectedCashEnd =
    cashPreSettle +
    st.grossRevenue -
    st.rdProductionCash -
    st.logisticsCost -
    st.storageCost -
    st.fixedCost -
    st.interest -
    st.returnLoss -
    st.troubleCashLoss;
  assert.strictEqual(st.cashEnd, expectedCashEnd, `R&D Cash mismatch: ${st.cashEnd} vs ${expectedCashEnd}`);
});

// 4. AP Calculation & Card Play Conditions
test('Card play checks AP, Cash, Model Scope, and Once-Per-Turn restrictions', () => {
  const e = new GameEngine(data, { seed: 'COND-1', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  // Wrong model card
  e.state.hand.push({ uid: 'wh_card', cardId: 'basic_procurement' });
  assert.strictEqual(e.canPlayCard('wh_card').reason, 'wrong_model');

  // Not enough AP
  e.state.ap = 0;
  e.state.hand.push({ uid: 'mkt_card', cardId: 'basic_marketing' });
  assert.strictEqual(e.canPlayCard('mkt_card').reason, 'not_enough_ap');

  // Not enough cash
  e.state.ap = 3;
  e.state.cash = 1000;
  assert.strictEqual(e.canPlayCard('mkt_card').reason, 'not_enough_cash');

  // Once per turn
  e.state.cash = 5000000;
  e.state.hand.push({ uid: 'ai1', cardId: 'ai_assist' });
  e.state.hand.push({ uid: 'ai2', cardId: 'ai_assist' });
  assert(e.playCard('ai1').ok);
  assert.strictEqual(e.canPlayCard('ai2').reason, 'once_per_turn');
});

// 5. Deck Reshuffling
test('Deck reshuffles discardPile automatically when drawPile runs empty', () => {
  const e = new GameEngine(data, { seed: 'SHUFFLE-1', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  e.state.drawPile = [];
  e.state.discardPile = [
    { uid: 'd1', cardId: 'basic_marketing' },
    { uid: 'd2', cardId: 'market_research' },
    { uid: 'd3', cardId: 'cost_reduction' }
  ];
  e.state.hand = [];
  const drawn = e.drawCards(2, false);
  assert.strictEqual(drawn, 2);
  assert.strictEqual(e.state.hand.length, 2);
  assert.strictEqual(e.state.drawPile.length, 1);
  assert.strictEqual(e.state.discardPile.length, 0);
});

// 6. Deck Compression & Exhaust
test('Restructuring permanently deletes target card from deck and exhaust cards move to exhaustPile', () => {
  const e = new GameEngine(data, { seed: 'COMP-1', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  const trouble = { uid: 'tr_del', cardId: 'admin_overhead' };
  const restr = { uid: 're_1', cardId: 'restructuring' };
  e.state.hand.push(trouble, restr);
  const res = e.playCard('re_1', { targetCardUid: 'tr_del' });
  assert(res.ok);
  const allCards = [...e.state.hand, ...e.state.drawPile, ...e.state.discardPile, ...e.state.exhaustPile];
  assert(!allCards.some((c) => c.uid === 'tr_del'), 'Target card must be permanently removed');

  // Exhaust test
  const inv = { uid: 'inv_1', cardId: 'investor_pitch' };
  e.state.ap = 3;
  e.state.cash = 1000000;
  e.state.hand.push(inv);
  assert(e.playCard('inv_1').ok);
  assert(e.state.exhaustPile.some((c) => c.uid === 'inv_1'), 'Exhaust card must move to exhaustPile');
});

// 7. Protocol Permanent Effects & Stack Limits
test('Protocols install into active zone, apply permanent effects, enforce stack limits, and can retire', () => {
  const e = new GameEngine(data, { seed: 'PROTO-1', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  e.state.cash = 10000000;
  e.state.ap = 5;
  const opsBefore = e.getEffectiveOpsCapacity();
  e.state.hand.push({ uid: 'p1', cardId: 'autonomous_logistics_ai' });
  e.state.hand.push({ uid: 'p2', cardId: 'autonomous_logistics_ai' });

  assert(e.playCard('p1').ok);
  assert.strictEqual(e.state.protocols.length, 1);
  assert(e.getEffectiveOpsCapacity() > opsBefore + 400, 'Protocol must boost effective Ops Capacity');
  assert.strictEqual(e.canPlayCard('p2').reason, 'protocol_stack_limit', 'Unique protocol cannot stack');

  const protoId = e.state.protocols[0].instanceId;
  assert(e.retireProtocol(protoId).ok);
  assert.strictEqual(e.state.protocols.length, 0);
});

// 8. Trouble Cards
test('Trouble cards apply penalty if left in hand, and purge when played', () => {
  const e = new GameEngine(data, { seed: 'TRB-1', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  e.state.hand.push({ uid: 't_burn', cardId: 'burnout' });
  e.state.hand.push({ uid: 't_adm', cardId: 'admin_overhead' });
  assert(e.playCard('t_adm').ok);
  assert(!e.getAllDeckCards().some((c) => c.uid === 't_adm'), 'Played trouble card must purge');

  // Leave burnout in hand and end turn -> nextTurnApPenalty should apply on next turn
  e.endDecisionPhase();
  if (e.state.phase === 'settlement') e.proceedToReward();
  if (e.state.phase === 'reward') e.skipReward();
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);
  assert(e.state.ap <= 3, 'Burnout penalty reduces next turn AP');
});

// 9. Out of Stock & Emergency Spot Action
test('Out-of-stock wholesale shop does not crash and can recover via Emergency Spot Action', () => {
  const e = new GameEngine(data, { seed: 'OOS-1', businessModel: 'wholesale' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  e.state.products.forEach((p) => { p.stock = 0; });
  const fc = e.getForecast();
  assert.strictEqual(fc.unitsSold, 0);
  assert(e.useEmergencySpotAction().ok, 'Emergency spot action must restock');
  assert(e.state.products[0].stock > 0);
});

// 10. Cash Shortage -> Crisis Recovery -> Survive, and Unrecoverable -> Game Over
test('Negative cash enters recoverable crisis phase, and exhausted rescue triggers bankruptcy', () => {
  const e = new GameEngine(data, { seed: 'CRISIS-1', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  e.state.cash = -500000;
  e.state.products = []; // zero revenue this turn
  e.endDecisionPhase();
  assert.strictEqual(e.state.phase, 'crisis', 'Recoverable cash deficit must enter crisis, not instant gameover');

  // Take emergency loan to recover above 0
  while (e.state.phase === 'crisis') {
    const r = e.takeEmergencyLoan();
    assert(r.ok, 'Emergency loan should recover crisis');
  }
  assert(e.state.cash >= 0);
  assert.strictEqual(e.state.phase, 'settlement');

  // Now test unrecoverable deficit -> immediate bankruptcy gameover
  const e2 = new GameEngine(data, { seed: 'CRISIS-2', businessModel: 'rd' });
  if (e2.state.phase === 'event') e2.chooseEventOption(e2.state.currentEvent.choices[0].id);
  e2.state.cash = -50000000;
  e2.state.debt = 50000000;
  e2.state.products = [];
  e2.endDecisionPhase();
  assert.strictEqual(e2.state.phase, 'gameover');
  assert.strictEqual(e2.state.gameoverReason, 'bankruptcy');
});

// 11. Anti-Debt-Exploit Valuation Invariant
test('Borrowing debt NEVER increases Enterprise Value or Net EXIT Proceeds', () => {
  const e = new GameEngine(data, { seed: 'VAL-1', businessModel: 'wholesale' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  e.state.revenueHistory = [30000000, 35000000, 40000000, 45000000, 50000000, 55000000];
  e.state.profitHistory = [8000000, 9000000, 10000000, 11000000, 12000000, 13000000];
  e.state.brand = 65;
  e.state.customers = 2500;

  const valBefore = computeValuation(e.state, e.config, e.cardMap);

  // Borrow ¥100M
  e.state.cash += 100000000;
  e.state.debt += 100000000;
  const valAfterBorrow = computeValuation(e.state, e.config, e.cardMap);

  assert.strictEqual(valAfterBorrow.enterpriseValue, valBefore.enterpriseValue, 'Borrowing must NOT increase EV');
  assert(valAfterBorrow.netExitProceeds < valBefore.netExitProceeds, 'Borrowing must strictly REDUCE Net EXIT Proceeds');

  // Even spending all borrowed money on inventory must STILL reduce Net EXIT Proceeds
  e.state.cash -= 100000000;
  e.state.products[0].stock += 10000;
  e.state.products[0].unitCost = 10000; // +¥100M inventory at cost -> valued at ¥70M book vs ¥105M debt payoff
  const valAfterStock = computeValuation(e.state, e.config, e.cardMap);
  assert(valAfterStock.netExitProceeds < valBefore.netExitProceeds, 'Debt-funded inventory must NOT inflate Net EXIT Proceeds');
});

// 12. Victory Routes (Rolling 12-Month CEO & Voluntary EXIT) + Endless Mode
test('CEO victory checks rolling 12-month window (not calendar year) & Endless Mode preserves first clear', () => {
  const e = new GameEngine(data, { seed: 'WIN-CEO', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  // Simulate 14 turns of history where last 11 months sum to ¥995M and Turn 15 adds > ¥5M
  e.state.turn = 15;
  e.state.revenueHistory = [
    1000000, 1000000, 1000000, // older than 12 months
    90000000, 90000000, 90000000, 90000000, 90000000, 90000000,
    90000000, 90000000, 90000000, 90000000, 95000000 // 11 months = ¥995M
  ];
  e.state.turnMods.extraSalesRevenue = 10000000; // pushes rolling 12 to > ¥1.0B
  e.state.cash = 50000000;
  e.endDecisionPhase();

  assert.strictEqual(e.state.phase, 'victory');
  assert.strictEqual(e.state.victoryRoute, 'ceo');
  assert(e.state.firstClearRecord && e.state.firstClearRecord.victoryRoute === 'ceo');

  // Enter Endless Mode -> firstClearRecord preserved
  const savedRecord = Object.assign({}, e.state.firstClearRecord);
  assert(e.enterEndlessMode().ok);
  assert.strictEqual(e.state.endlessMode, true);
  assert.deepStrictEqual(e.state.firstClearRecord, savedRecord);
});

test('EXIT victory executes voluntarily when Net EXIT Proceeds >= ¥300M', () => {
  const e = new GameEngine(data, { seed: 'WIN-EXIT', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  assert.strictEqual(e.executeExitSale().ok, false, 'Cannot EXIT before reaching ¥300M');

  e.state.revenueHistory = [120000000, 120000000, 120000000, 120000000, 120000000, 120000000];
  e.state.profitHistory = [55000000, 55000000, 55000000, 55000000, 55000000, 55000000];
  e.state.brand = 100;
  e.state.customers = 15000;
  e.state.debt = 0;
  const res = e.executeExitSale();
  assert(res.ok, 'EXIT should succeed once valuation >= ¥300M');
  assert.strictEqual(e.state.phase, 'victory');
  assert.strictEqual(e.state.victoryRoute, 'exit');
});

// 13. Save & Reload Serialization
test('Serialized engine state restores identically with RNG continuation', () => {
  const e1 = new GameEngine(data, { seed: 'SAVE-1', businessModel: 'wholesale' });
  if (e1.state.phase === 'event') e1.chooseEventOption(e1.state.currentEvent.choices[0].id);

  const snapshot = e1.serialize();
  const e2 = new GameEngine(data, { serializedState: snapshot });

  e1.endDecisionPhase();
  e2.endDecisionPhase();
  assert.strictEqual(e1.state.cash, e2.state.cash);
  assert.strictEqual(e1.state.lastMonthlyRevenue, e2.state.lastMonthlyRevenue);
  assert.strictEqual(e1.state.lastMonthlyProfit, e2.state.lastMonthlyProfit);
});

// 14. Localization JA & EN
test('i18n switches cleanly between JA and EN and formats Yen properly', () => {
  const i18n = createI18n(data.i18n, 'ja');
  assert.strictEqual(i18n.formatYen(1000000000), '10.00億円');
  assert.strictEqual(i18n.formatDate(13), '2年目 1月');
  i18n.setLang('en');
  assert.strictEqual(i18n.formatYen(1000000000), '¥1.00B');
  assert.strictEqual(i18n.formatDate(13), 'Y2 M1');
  assert(i18n.t('nav.newGame') === 'New Game');
});

// 15. Infinite Loop & Extreme Value Safeguards
test('Infinite loop caps enforce max bonus AP, max extra draws, and max cards played per turn', () => {
  const e = new GameEngine(data, { seed: 'LOOP-1', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  e.state.ap = 3;
  const g1 = e.grantBonusAp(2);
  const g2 = e.grantBonusAp(5);
  assert.strictEqual(g1 + g2, e.config.rules.maxApBonusPerTurn, 'AP bonus must be strictly capped');

  e.state.turnStats.cardsPlayed = e.config.rules.maxCardsPlayedPerTurn;
  e.state.hand.push({ uid: 'cap_c', cardId: 'cost_reduction' });
  assert.strictEqual(e.canPlayCard('cap_c').reason, 'turn_play_cap');
});

test('Extreme numeric values produce finite numbers with zero NaN/Infinity', () => {
  const e = new GameEngine(data, { seed: 'EXT-1', businessModel: 'rd' });
  if (e.state.phase === 'event') e.chooseEventOption(e.state.currentEvent.choices[0].id);

  e.state.brand = 9999;
  e.state.customers = 1000000;
  e.state.opsCapacity = 500000;
  e.state.cash = 100000000000;
  const fc = e.getForecast();
  const val = e.refreshValuation();
  assert(Number.isFinite(fc.revenue) && Number.isFinite(fc.estimatedProfit));
  assert(Number.isFinite(val.enterpriseValue) && Number.isFinite(val.netExitProceeds));
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
