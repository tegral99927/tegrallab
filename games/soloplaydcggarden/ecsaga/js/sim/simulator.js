(function (root) {
  'use strict';

  function getDeps() {
    if (typeof module !== 'undefined' && module.exports) {
      return {
        GameEngine: require('../core/engine').GameEngine,
        AGENTS: require('./agents').AGENTS
      };
    }
    return {
      GameEngine: root.ECSaga.engine.GameEngine,
      AGENTS: root.ECSaga.agents.AGENTS
    };
  }

  function simulateSingleRun(data, agentName, options) {
    const { GameEngine, AGENTS } = getDeps();
    const agent = AGENTS[agentName] || AGENTS.standard;
    const engine = new GameEngine(data, options);

    let stepGuard = 0;
    const maxSteps = 2000;

    while (engine.state.phase !== 'victory' && engine.state.phase !== 'gameover' && stepGuard < maxSteps) {
      stepGuard += 1;
      const phase = engine.state.phase;

      if (phase === 'event') {
        agent.chooseEvent(engine);
      } else if (phase === 'decision') {
        agent.playDecisionPhase(engine);
        if (engine.state.phase === 'decision') {
          engine.endDecisionPhase();
        }
      } else if (phase === 'crisis') {
        agent.resolveCrisis(engine);
      } else if (phase === 'settlement') {
        engine.proceedToReward();
      } else if (phase === 'reward') {
        agent.chooseReward(engine);
      } else {
        break;
      }
    }

    const s = engine.state;
    const totalRev = s.history.reduce((sum, h) => sum + h.revenue, 0);
    const totalProfit = s.history.reduce((sum, h) => sum + h.profit, 0);
    const avgMargin = totalRev > 0 ? totalProfit / totalRev : 0;
    const lastEv = s.currentEvent ? s.currentEvent.kind : null;

    return {
      seed: s.seed,
      businessModel: s.businessModel,
      cleared: s.phase === 'victory',
      victoryRoute: s.victoryRoute,
      gameoverReason: s.gameoverReason,
      turn: s.turn,
      rolling12Revenue: engine.getRolling12Revenue(),
      netExitProceeds: s.valuation ? s.valuation.netExitProceeds : 0,
      enterpriseValue: s.valuation ? s.valuation.enterpriseValue : 0,
      crisisOccurred: s.crisisCount > 0,
      crisisCount: s.crisisCount,
      avgProfitMargin: avgMargin,
      defeatOnNegativeEvent: s.phase === 'gameover' && lastEv === 'negative',
      cardAcquireCounts: s.cardAcquireCounts,
      cardPlayCounts: s.cardPlayCounts
    };
  }

  function median(values) {
    if (!values || values.length === 0) return 0;
    const sorted = values.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  }

  function wilsonCI95(wins, n) {
    if (n === 0) return { low: 0, high: 0 };
    const z = 1.959963984540054;
    const p = wins / n;
    const denom = 1 + (z * z) / n;
    const center = (p + (z * z) / (2 * n)) / denom;
    const half = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
    return {
      low: Math.max(0, center - half),
      high: Math.min(1, center + half)
    };
  }

  function runBatchSimulation(data, params) {
    const {
      agentName = 'standard',
      runsPerModel = 1000,
      seedPrefix = 'SIM'
    } = params || {};

    const results = [];
    const models = ['rd', 'wholesale'];

    for (const model of models) {
      for (let i = 0; i < runsPerModel; i++) {
        const seed = `${seedPrefix}-${agentName}-${model}-${i}`;
        results.push(simulateSingleRun(data, agentName, { seed, businessModel: model }));
      }
    }

    return aggregateResults(results, agentName);
  }

  function aggregateResults(results, agentName) {
    const total = results.length;
    const clears = results.filter((r) => r.cleared);
    const losses = results.filter((r) => !r.cleared);

    const byModel = {};
    for (const m of ['rd', 'wholesale']) {
      const sub = results.filter((r) => r.businessModel === m);
      const subClears = sub.filter((r) => r.cleared);
      const ci = wilsonCI95(subClears.length, sub.length);
      const avgMargin = sub.reduce((acc, r) => acc + r.avgProfitMargin, 0) / Math.max(1, sub.length);
      const ceoCnt = subClears.filter((r) => r.victoryRoute === 'ceo').length;
      const exitCnt = subClears.filter((r) => r.victoryRoute === 'exit').length;
      byModel[m] = {
        runs: sub.length,
        clears: subClears.length,
        clearRate: subClears.length / Math.max(1, sub.length),
        ci95: ci,
        ceoRate: ceoCnt / Math.max(1, sub.length),
        exitRate: exitCnt / Math.max(1, sub.length),
        avgClearTurn: subClears.reduce((a, r) => a + r.turn, 0) / Math.max(1, subClears.length),
        medianClearTurn: median(subClears.map((r) => r.turn)),
        avgProfitMargin: avgMargin
      };
    }

    const overallCI = wilsonCI95(clears.length, total);
    const ceoClears = clears.filter((r) => r.victoryRoute === 'ceo').length;
    const exitClears = clears.filter((r) => r.victoryRoute === 'exit').length;

    const lossReasons = {};
    for (const l of losses) {
      const k = l.gameoverReason || 'unknown';
      lossReasons[k] = (lossReasons[k] || 0) + 1;
    }

    // Card statistics
    const cardStats = {};
    for (const r of results) {
      const acqKeys = Object.keys(r.cardAcquireCounts || {});
      for (const id of acqKeys) {
        if (!cardStats[id]) cardStats[id] = { acquiredRuns: 0, acquiredWins: 0, totalPlays: 0, playedRuns: 0 };
        cardStats[id].acquiredRuns += 1;
        if (r.cleared) cardStats[id].acquiredWins += 1;
      }
      const playKeys = Object.keys(r.cardPlayCounts || {});
      for (const id of playKeys) {
        if (!cardStats[id]) cardStats[id] = { acquiredRuns: 0, acquiredWins: 0, totalPlays: 0, playedRuns: 0 };
        cardStats[id].playedRuns += 1;
        cardStats[id].totalPlays += r.cardPlayCounts[id];
      }
    }

    const cardSummary = Object.entries(cardStats).map(([id, st]) => ({
      id,
      acquireRate: st.acquiredRuns / Math.max(1, total),
      playRunRate: st.playedRuns / Math.max(1, total),
      avgPlaysPerRun: st.totalPlays / Math.max(1, total),
      winRateWhenAcquired: st.acquiredRuns > 0 ? st.acquiredWins / st.acquiredRuns : null
    }));

    return {
      agentName,
      totalRuns: total,
      clears: clears.length,
      clearRate: clears.length / Math.max(1, total),
      ci95: overallCI,
      ceoRate: ceoClears / Math.max(1, total),
      exitRate: exitClears / Math.max(1, total),
      avgClearTurn: clears.reduce((a, r) => a + r.turn, 0) / Math.max(1, clears.length),
      medianClearTurn: median(clears.map((r) => r.turn)),
      avgLossTurn: losses.reduce((a, r) => a + r.turn, 0) / Math.max(1, losses.length),
      lossReasons,
      crisisRate: results.filter((r) => r.crisisOccurred).length / Math.max(1, total),
      negEventDefeatRate: losses.filter((r) => r.defeatOnNegativeEvent).length / Math.max(1, total),
      modelDiffPP: Math.abs(byModel.rd.clearRate - byModel.wholesale.clearRate) * 100,
      byModel,
      cardSummary
    };
  }

  const exported = {
    simulateSingleRun,
    runBatchSimulation,
    aggregateResults,
    wilsonCI95
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.simulator = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
