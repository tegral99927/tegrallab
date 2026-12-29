(function (root) {
  'use strict';

  function getProtocolAggregates(state, cardMap) {
    const agg = {
      opsFlat: 0,
      opsPct: 0,
      logisticsCut: 0,
      repeatBoost: 0,
      customerDecayCut: 0,
      monthlyCustomers: 0,
      marginBonus: 0,
      priceWarShield: 0,
      demandPct: 0,
      fixedCostCut: 0,
      troubleMitigation: 0,
      cogsCut: 0,
      procurementCut: 0,
      supplyShockShield: 0,
      returnCut: 0,
      monthlyBrand: 0,
      autoShieldTrouble: 0,
      evMultipleBonus: 0,
      storageCut: 0,
      lifespanBonus: 0,
      outageShield: false,
      totalMaintenance: 0
    };

    for (const p of state.protocols) {
      const def = cardMap[p.cardId];
      if (!def || !def.protocolEffects) continue;
      agg.totalMaintenance += def.maintenanceCost || 0;
      const e = def.protocolEffects;
      if (e.opsFlat) agg.opsFlat += e.opsFlat;
      if (e.opsPct) agg.opsPct += e.opsPct;
      if (e.logisticsCut) agg.logisticsCut += e.logisticsCut;
      if (e.repeatBoost) agg.repeatBoost += e.repeatBoost;
      if (e.customerDecayCut) agg.customerDecayCut += e.customerDecayCut;
      if (e.monthlyCustomers) agg.monthlyCustomers += e.monthlyCustomers;
      if (e.marginBonus) agg.marginBonus += e.marginBonus;
      if (e.priceWarShield) agg.priceWarShield = Math.max(agg.priceWarShield, e.priceWarShield);
      if (e.demandPct) agg.demandPct += e.demandPct;
      if (e.fixedCostCut) agg.fixedCostCut += e.fixedCostCut;
      if (e.troubleMitigation) agg.troubleMitigation = Math.min(0.85, agg.troubleMitigation + e.troubleMitigation);
      if (e.cogsCut) agg.cogsCut += e.cogsCut;
      if (e.procurementCut) agg.procurementCut += e.procurementCut;
      if (e.supplyShockShield) agg.supplyShockShield = Math.max(agg.supplyShockShield, e.supplyShockShield);
      if (e.returnCut) agg.returnCut += e.returnCut;
      if (e.monthlyBrand) agg.monthlyBrand += e.monthlyBrand;
      if (e.autoShieldTrouble) agg.autoShieldTrouble += e.autoShieldTrouble;
      if (e.evMultipleBonus) agg.evMultipleBonus += e.evMultipleBonus;
      if (e.storageCut) agg.storageCut += e.storageCut;
      if (e.lifespanBonus) agg.lifespanBonus += e.lifespanBonus;
      if (e.outageShield) agg.outageShield = true;
    }

    // Clamp percentage reductions so costs never go negative
    agg.logisticsCut = Math.min(0.7, agg.logisticsCut);
    agg.fixedCostCut = Math.min(0.6, agg.fixedCostCut);
    agg.customerDecayCut = Math.min(0.7, agg.customerDecayCut);
    agg.cogsCut = Math.min(0.3, agg.cogsCut);
    agg.procurementCut = Math.min(0.35, agg.procurementCut);
    agg.returnCut = Math.min(0.75, agg.returnCut);
    agg.storageCut = Math.min(0.75, agg.storageCut);

    return agg;
  }

  function computeEffectiveOpsCapacity(state, cardMap) {
    const pAgg = getProtocolAggregates(state, cardMap);
    const mod = state.turnMods;
    const base = state.opsCapacity + pAgg.opsFlat + (mod.opsTempFlat || 0);
    let pctMult = 1 + pAgg.opsPct + (mod.opsTempPct || 0);
    if (pAgg.outageShield && mod.opsTempPct < 0) {
      pctMult = 1 + pAgg.opsPct + Math.max(0, mod.opsTempPct);
    }
    return Math.max(40, Math.round(base * Math.max(0.35, pctMult)));
  }

  function computeMonthlyFixedCosts(state, config, cardMap, estimatedRevenue) {
    const eco = config.economy;
    const pAgg = getProtocolAggregates(state, cardMap);
    const mod = state.turnMods;

    const perProdCost = state.businessModel === 'rd'
      ? (eco.fixedCostPerProductRd || eco.fixedCostPerProduct)
      : (eco.fixedCostPerProductWholesale || eco.fixedCostPerProduct);
    const productFixed = state.products.length * perProdCost;
    const opsFixed = Math.round(state.opsCapacity * eco.fixedCostPerOpsUnit);
    const revForScale = Math.max(0, estimatedRevenue || state.lastMonthlyRevenue || 0);
    const scaleOverhead = revForScale > eco.scaleOverheadThreshold
      ? Math.round((revForScale - eco.scaleOverheadThreshold) * eco.scaleOverheadRate)
      : 0;

    // Megacity platform & compliance overhead escalates smoothly over time
    const timeMult = 1 + Math.max(0, state.turn - 1) * (eco.fixedCostTurnEscalation || 0);
    const baseOverhead = Math.round((eco.baseFixedCost + productFixed + opsFixed) * timeMult) + scaleOverhead;
    const cutMult = Math.max(0.35, 1 - pAgg.fixedCostCut - (mod.fixedCostCut || 0) + (mod.fixedCostDelta || 0));
    const adjustedBase = Math.round(baseOverhead * cutMult);
    const protocolMaint = pAgg.totalMaintenance;

    return {
      baseOverhead: adjustedBase,
      protocolMaintenance: protocolMaint,
      totalFixedCost: adjustedBase + protocolMaint
    };
  }

  function computeStorageCost(state, config, cardMap) {
    if (state.businessModel !== 'wholesale') return 0;
    const pAgg = getProtocolAggregates(state, cardMap);
    let totalUnits = 0;
    for (const prod of state.products) {
      totalUnits += Math.max(0, prod.stock || 0);
    }
    const raw = totalUnits * config.economy.storageCostPerUnit;
    return Math.round(raw * (1 - pAgg.storageCut));
  }

  function computeMonthlyInterest(state, config) {
    if (state.debt <= 0) return 0;
    const rate = state.emergencyDebtRatio > 0
      ? config.economy.monthlyDebtInterestRate * (1 - state.emergencyDebtRatio) +
        config.economy.emergencyLoanInterestRate * state.emergencyDebtRatio
      : config.economy.monthlyDebtInterestRate;
    return Math.round(state.debt * rate);
  }

  function computeCreditLimit(state, config) {
    const eco = config.economy;
    const rolling12 = computeRolling12Revenue(state);
    const inventoryBook = computeInventoryBookValue(state, 1.0);
    const dynamicLimit = Math.round(
      eco.debtMinCreditFloor +
      rolling12 * eco.debtRevenueMultiplier +
      (inventoryBook + state.brand * 120000) * eco.debtEquityMultiplier
    );
    return Math.max(eco.debtMinCreditFloor, dynamicLimit);
  }

  function computeAvailableCredit(state, config) {
    return Math.max(0, computeCreditLimit(state, config) - state.debt);
  }

  function computeInventoryBookValue(state, rate) {
    const r = rate == null ? 1.0 : rate;
    let total = 0;
    for (const prod of state.products) {
      if (prod.model === 'wholesale' && prod.stock > 0) {
        total += prod.stock * prod.unitCost;
      }
    }
    return Math.round(total * r);
  }

  function computeRolling12Revenue(state) {
    const hist = state.revenueHistory || [];
    const slice = hist.slice(-12);
    let sum = 0;
    for (let i = 0; i < slice.length; i++) sum += slice[i];
    return Math.round(sum);
  }

  function computeLiquidatableValue(state, config) {
    const invRecovery = computeInventoryBookValue(state, config.economy.liquidationRecoveryRate);
    // Equipment / ops downsizing rebate if ops > 140
    const removableOps = Math.max(0, state.opsCapacity - 140);
    const opsRebate = Math.round(removableOps * 2500);
    // Protocol partial rebate
    const protocolRebate = state.protocols.length * 250000;
    return {
      inventoryRecovery: invRecovery,
      opsRebate,
      protocolRebate,
      total: invRecovery + opsRebate + protocolRebate
    };
  }

  const exported = {
    getProtocolAggregates,
    computeEffectiveOpsCapacity,
    computeMonthlyFixedCosts,
    computeStorageCost,
    computeMonthlyInterest,
    computeCreditLimit,
    computeAvailableCredit,
    computeInventoryBookValue,
    computeRolling12Revenue,
    computeLiquidatableValue
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.finance = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
