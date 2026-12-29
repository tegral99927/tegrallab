(function (root) {
  'use strict';

  function getFinance() {
    if (typeof module !== 'undefined' && module.exports) {
      return require('./finance');
    }
    return root.ECSaga.finance;
  }

  function pickMarketEvent(state, eventsList, config, rng) {
    const turn = state.turn;
    const rules = config.rules;
    const recent = new Set((state.recentEventIds || []).slice(-rules.eventCooldownTurns));

    const weights = turn <= rules.earlySafeTurns
      ? config.eventTypeWeights.early
      : config.eventTypeWeights.normal;

    // Prevent two negative events back-to-back in Year 1
    const blockNegative = turn <= 12 && state.lastEventKind === 'negative';

    const eligible = eventsList.filter((ev) => {
      if ((ev.minTurn || 1) > turn) return false;
      if (recent.has(ev.id)) return false;
      if (blockNegative && ev.kind === 'negative') return false;
      return true;
    });

    const pool = eligible.length > 0
      ? eligible
      : eventsList.filter((ev) => (ev.minTurn || 1) <= turn);

    // Choose kind first using weights restricted to available kinds
    const kindsPresent = Array.from(new Set(pool.map((e) => e.kind)));
    const chosenKind = rng.pickWeighted(kindsPresent, (k) => weights[k] || 0.2);
    const kindPool = pool.filter((e) => e.kind === chosenKind);

    return rng.pick(kindPool.length > 0 ? kindPool : pool);
  }

  function applyEventEffect(state, eff, config, cardMap, engineHelpers) {
    if (!eff) return;
    const finance = getFinance();
    const pAgg = finance.getProtocolAggregates(state, cardMap);
    const mod = state.turnMods;

    const supplyShield = eff.supplyShock ? (1 - pAgg.supplyShockShield) : 1;
    const priceWarShield = eff.priceWar ? (1 - pAgg.priceWarShield) : 1;
    const outageBlocked = Boolean(eff.outageEvent && pAgg.outageShield);

    if (eff.supplyShock) mod.supplyShockActive = true;
    if (eff.priceWar) mod.priceWarActive = true;

    if (eff.demandPct) {
      const val = eff.demandPct < 0 && eff.priceWar ? eff.demandPct * priceWarShield : eff.demandPct;
      mod.eventDemandPct = (mod.eventDemandPct || 0) + val;
    }

    if (eff.category && eff.categoryDemandPct) {
      mod.categoryDemand[eff.category] = (mod.categoryDemand[eff.category] || 0) + eff.categoryDemandPct;
    }

    if (eff.marginBonus) {
      const val = eff.marginBonus < 0 && eff.priceWar ? eff.marginBonus * priceWarShield : eff.marginBonus;
      mod.marginBonus = (mod.marginBonus || 0) + val;
      mod.eventMarginDelta = (mod.eventMarginDelta || 0) + val;
    }

    if (eff.procurementCostDelta) {
      const val = eff.procurementCostDelta > 0 ? eff.procurementCostDelta * supplyShield : eff.procurementCostDelta;
      mod.procurementCostDelta = (mod.procurementCostDelta || 0) + val;
    }

    if (eff.rdCostDelta) {
      const val = eff.rdCostDelta > 0 ? eff.rdCostDelta * supplyShield : eff.rdCostDelta;
      mod.rdCostDelta = (mod.rdCostDelta || 0) + val;
    }

    if (eff.cogsAddPct) {
      mod.cogsAddPct = (mod.cogsAddPct || 0) + eff.cogsAddPct * supplyShield;
    }

    if (eff.logisticsCostDelta) {
      const val = outageBlocked && eff.logisticsCostDelta > 0 ? eff.logisticsCostDelta * 0.4 : eff.logisticsCostDelta;
      mod.logisticsCostDelta = (mod.logisticsCostDelta || 0) + val;
    }

    if (eff.opsTempPct) {
      const val = outageBlocked && eff.opsTempPct < 0 ? 0 : eff.opsTempPct;
      mod.opsTempPct = (mod.opsTempPct || 0) + val;
    }

    if (eff.marketingCostDelta) {
      mod.marketingCostDelta = (mod.marketingCostDelta || 0) + eff.marketingCostDelta;
    }

    if (eff.fixedCostDelta) {
      mod.fixedCostDelta = (mod.fixedCostDelta || 0) + eff.fixedCostDelta;
    }

    if (eff.returnRateAdd) {
      mod.returnRateAdd = (mod.returnRateAdd || 0) + eff.returnRateAdd;
    }

    if (eff.brandGain) {
      state.brand = Math.max(0, Number((state.brand + eff.brandGain).toFixed(2)));
    }

    if (eff.customerGain) {
      state.customers = Math.max(0, Math.round(state.customers + eff.customerGain));
    }

    if (eff.insightGain) {
      state.marketInsight = Math.min(5, (state.marketInsight || 0) + eff.insightGain);
    }

    if (eff.opsPermanentGain) {
      state.opsCapacity += eff.opsPermanentGain;
    }

    if (eff.apBonus) {
      mod.eventApBonus = (mod.eventApBonus || 0) + eff.apBonus;
    }

    if (eff.instantCashBonus) {
      state.cash += eff.instantCashBonus;
      mod.extraSalesRevenue = (mod.extraSalesRevenue || 0) + eff.instantCashBonus;
      state.turnStats.cashInflowExtra = (state.turnStats.cashInflowExtra || 0) + eff.instantCashBonus;
    }

    if (eff.cashDelta) {
      state.cash += eff.cashDelta;
      if (eff.opExDelta) {
        state.turnStats.opExSpent += eff.opExDelta;
      } else if (eff.cashDelta > 0 && !eff.debtDelta) {
        state.turnStats.otherCashGain = (state.turnStats.otherCashGain || 0) + eff.cashDelta;
      }
    }

    if (eff.debtDelta) {
      state.debt = Math.max(0, state.debt + eff.debtDelta);
      state.turnStats.debtBorrowed = (state.turnStats.debtBorrowed || 0) + Math.max(0, eff.debtDelta);
    }

    if (eff.advanceAllRd && engineHelpers && engineHelpers.advanceDevProjects) {
      engineHelpers.advanceDevProjects(state, eff.advanceAllRd, 0);
    }

    if (eff.lifespanDeltaAll) {
      for (const prod of state.products) {
        prod.remainingLifespan = Math.max(1, prod.remainingLifespan + eff.lifespanDeltaAll);
      }
    }

    if (eff.purgeTrouble && engineHelpers && engineHelpers.purgeTroublesFromPiles) {
      engineHelpers.purgeTroublesFromPiles(state, eff.purgeTrouble);
    }

    if (eff.troubleId && !outageBlocked && engineHelpers && engineHelpers.addTroubleCard) {
      engineHelpers.addTroubleCard(state, eff.troubleId, true);
    }
  }

  const exported = {
    pickMarketEvent,
    applyEventEffect
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.events = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
