(function (root) {
  'use strict';

  function getFinance() {
    if (typeof module !== 'undefined' && module.exports) {
      return require('./finance');
    }
    return root.ECSaga.finance;
  }

  function getYearCompetitionFactor(turn, config) {
    const yearIdx = Math.min(
      config.economy.growthYearCompetition.length - 1,
      Math.floor(Math.max(0, turn - 1) / 12)
    );
    return config.economy.growthYearCompetition[yearIdx];
  }

  function getScaleDemandMultiplier(turn, config) {
    const raw = 1 + Math.max(0, turn - 1) * config.economy.scaleDemandGrowthPerTurn;
    return Math.min(config.economy.maxScaleDemandMultiplier, raw);
  }

  function computeProductUnitPrice(prod, mod, pAgg, config) {
    const priceAdjust = prod.priceModifier || 0;
    const rawPrice = prod.basePrice * (1 + priceAdjust);
    let marginMod = (mod.marginBonus || 0) + pAgg.marginBonus;
    if (mod.priceWarActive && pAgg.priceWarShield > 0 && (mod.eventMarginDelta || 0) < 0) {
      marginMod += Math.abs(mod.eventMarginDelta) * pAgg.priceWarShield;
    }
    const pricePenalty = mod.clearancePricePenalty || 0;
    const effectivePrice = Math.max(
      Math.round(prod.unitCost * 1.05),
      Math.round(rawPrice * Math.max(0.6, 1 + marginMod + pricePenalty))
    );
    return effectivePrice;
  }

  function computeProductDemand(prod, state, config, cardMap, rngOrNull) {
    const finance = getFinance();
    const pAgg = finance.getProtocolAggregates(state, cardMap);
    const mod = state.turnMods;
    const eco = config.economy;

    // Base demand scaled by product quality & market maturity over time
    const qualityMult = prod.qualityMultiplier || 1.0;
    const scaleMult = getScaleDemandMultiplier(state.turn, config);
    const modelMult = prod.model === 'wholesale' ? eco.wholesaleDemandBoost : 1.0;

    // Brand power multiplier
    const brandMult = 1 + Math.max(0, state.brand) * eco.brandDemandSlope;

    // Price elasticity damped by Brand Power
    const priceAdj = prod.priceModifier || 0;
    const elasticity = Math.max(0.6, eco.priceElasticityBase - state.brand * eco.priceElasticityBrandDamping);
    let priceDemandMult = 1 - priceAdj * elasticity;
    if (priceAdj < 0) {
      // Lowering price boosts volume nicely
      priceDemandMult = 1 + Math.abs(priceAdj) * (eco.priceElasticityBase * 1.15);
    }
    priceDemandMult = Math.max(0.25, Math.min(2.1, priceDemandMult));

    // Market & card demand modifiers
    let eventDemand = mod.eventDemandPct || 0;
    if (mod.negateNegDemand && eventDemand < 0) {
      eventDemand = 0;
    }
    if (mod.priceWarActive && pAgg.priceWarShield > 0 && eventDemand < 0) {
      eventDemand *= (1 - pAgg.priceWarShield);
    }

    let categoryBonus = 0;
    if (mod.categoryDemand && mod.categoryDemand[prod.category]) {
      categoryBonus += mod.categoryDemand[prod.category];
    }

    const totalDemandMod =
      1 +
      eventDemand +
      (mod.cardDemandPct || 0) +
      pAgg.demandPct +
      categoryBonus -
      (mod.troubleDemandPenalty || 0);

    const compFactor = getYearCompetitionFactor(state.turn, config);

    // Lifespan decay when product is in its last 2 months
    const lifeMult = prod.remainingLifespan <= 1 ? 0.72 : prod.remainingLifespan <= 2 ? 0.88 : 1.0;

    // Organic + repeat customer share split across active products
    const activeCount = Math.max(1, state.products.length);
    const repeatConv = eco.repeatCustomerConversion * (1 + pAgg.repeatBoost + (mod.repeatBoost || 0));
    const repeatUnitsForProduct = (state.customers * repeatConv) / Math.pow(activeCount, 0.78);

    // Volatility (deterministic mean 1.0 when forecasting with rngOrNull === null)
    let volMult = 1.0;
    if (rngOrNull) {
      const v = prod.demandVolatility || 0.15;
      volMult = 1 + rngOrNull.range(-v, v);
    }

    const organicDemand =
      prod.baseDemand *
      qualityMult *
      scaleMult *
      modelMult *
      brandMult *
      priceDemandMult *
      Math.max(0.25, totalDemandMod) *
      compFactor *
      lifeMult *
      volMult;

    return Math.max(0, Math.round(organicDemand + repeatUnitsForProduct * Math.max(0.4, priceDemandMult)));
  }

  function simulateSalesPhase(state, config, cardMap, rngOrNull) {
    const finance = getFinance();
    const pAgg = finance.getProtocolAggregates(state, cardMap);
    const mod = state.turnMods;
    const eco = config.economy;

    const opsCap = finance.computeEffectiveOpsCapacity(state, cardMap);
    const lineItems = [];
    let totalDesiredUnits = 0;
    let totalSupplyLimitedUnits = 0;

    for (const prod of state.products) {
      const demand = computeProductDemand(prod, state, config, cardMap, rngOrNull);
      const unitPrice = computeProductUnitPrice(prod, mod, pAgg, config);

      // Effective COGS per unit (protocols/events)
      let cogsMult = 1 - pAgg.cogsCut + (mod.cogsAddPct || 0);
      if (mod.supplyShockActive && pAgg.supplyShockShield > 0 && (mod.cogsAddPct || 0) > 0) {
        cogsMult = 1 - pAgg.cogsCut + (mod.cogsAddPct || 0) * (1 - pAgg.supplyShockShield);
      }
      const rdCostMult = prod.model === 'rd' ? (eco.rdProductionCostMult || 1.0) : 1.0;
      const effectiveUnitCost = prod.model === 'wholesale'
        ? prod.unitCost // wholesale inventory was already paid at purchase cost
        : Math.max(100, Math.round(prod.unitCost * rdCostMult * Math.max(0.65, cogsMult)));

      const maxByStock = prod.model === 'wholesale' ? Math.max(0, prod.stock) : demand;
      const availableToSell = Math.min(demand, maxByStock);

      totalDesiredUnits += demand;
      totalSupplyLimitedUnits += availableToSell;

      lineItems.push({
        productInstanceId: prod.instanceId,
        productId: prod.productId,
        name: prod.name,
        category: prod.category,
        model: prod.model,
        demand,
        availableToSell,
        unitsSold: availableToSell,
        unitPrice,
        unitCost: effectiveUnitCost,
        revenue: 0,
        cogs: 0,
        rdProductionCashCost: 0
      });
    }

    // Apply Ops Capacity cap proportionally if totalSupplyLimitedUnits > opsCap
    let capacityOverflowRatio = 0;
    if (totalSupplyLimitedUnits > opsCap && totalSupplyLimitedUnits > 0) {
      capacityOverflowRatio = totalSupplyLimitedUnits / opsCap;
      const ratio = opsCap / totalSupplyLimitedUnits;
      let allocated = 0;
      for (let i = 0; i < lineItems.length; i++) {
        const item = lineItems[i];
        item.unitsSold = Math.floor(item.availableToSell * ratio);
        allocated += item.unitsSold;
      }
      // Distribute remainder units to highest margin products
      let remainder = opsCap - allocated;
      const sorted = lineItems.slice().sort((a, b) => (b.unitPrice - b.unitCost) - (a.unitPrice - a.unitCost));
      for (const item of sorted) {
        if (remainder <= 0) break;
        if (item.unitsSold < item.availableToSell) {
          item.unitsSold += 1;
          remainder -= 1;
        }
      }
    } else if (opsCap > 0) {
      capacityOverflowRatio = totalDesiredUnits / opsCap;
    }

    // Calculate revenues, COGS, returns, logistics
    let grossRevenue = 0;
    let totalCogs = 0;
    let totalRdProductionCash = 0;
    let totalUnitsSold = 0;

    for (const item of lineItems) {
      item.revenue = item.unitsSold * item.unitPrice;
      item.cogs = item.unitsSold * item.unitCost;
      if (item.model === 'rd') {
        item.rdProductionCashCost = item.cogs;
      }
      grossRevenue += item.revenue;
      totalCogs += item.cogs;
      totalRdProductionCash += item.rdProductionCashCost;
      totalUnitsSold += item.unitsSold;
    }

    // Add B2B / Event instant sales revenue booked this turn
    const extraRevenue = mod.extraSalesRevenue || 0;
    const totalRevenue = grossRevenue + extraRevenue;

    // Return rate calculation
    const rawReturnRate = Math.max(0.005, eco.baseReturnRate + (mod.returnRateAdd || 0));
    const returnCut = Math.min(0.85, pAgg.returnCut + (mod.returnCut || 0));
    const effectiveReturnRate = Math.max(0.005, rawReturnRate * (1 - returnCut));
    const returnLoss = Math.round(grossRevenue * effectiveReturnRate);

    // Logistics cost per unit sold
    const logisticsCut = Math.min(0.75, pAgg.logisticsCut + (mod.logisticsCut || 0) - (mod.logisticsCostDelta || 0));
    const logisticsPerUnit = Math.max(80, Math.round(eco.baseLogisticsPerUnit * Math.max(0.25, 1 - logisticsCut)));
    const logisticsCost = totalUnitsSold * logisticsPerUnit;

    return {
      lineItems,
      opsCap,
      totalDesiredUnits,
      totalSupplyLimitedUnits,
      totalUnitsSold,
      capacityOverflowRatio,
      grossRevenue,
      extraRevenue,
      totalRevenue,
      totalCogs,
      totalRdProductionCash,
      effectiveReturnRate,
      returnLoss,
      logisticsCost
    };
  }

  function forecastCurrentMonth(state, config, cardMap) {
    const finance = getFinance();
    const sales = simulateSalesPhase(state, config, cardMap, null);
    const fixed = finance.computeMonthlyFixedCosts(state, config, cardMap, sales.totalRevenue);
    const storageCost = finance.computeStorageCost(state, config, cardMap);
    const interest = finance.computeMonthlyInterest(state, config);
    const opEx = state.turnStats.opExSpent || 0;
    const estProfit =
      sales.totalRevenue -
      sales.totalCogs -
      sales.logisticsCost -
      storageCost -
      opEx -
      fixed.totalFixedCost -
      interest -
      sales.returnLoss;

    return {
      revenue: sales.totalRevenue,
      cogs: sales.totalCogs,
      logisticsAndStorage: sales.logisticsCost + storageCost,
      fixedCost: fixed.totalFixedCost,
      interest,
      returnLoss: sales.returnLoss,
      opEx,
      estimatedProfit: estProfit,
      unitsSold: sales.totalUnitsSold,
      desiredUnits: sales.totalDesiredUnits,
      opsCap: sales.opsCap,
      lineItems: sales.lineItems
    };
  }

  const exported = {
    computeProductDemand,
    computeProductUnitPrice,
    simulateSalesPhase,
    forecastCurrentMonth,
    getYearCompetitionFactor,
    getScaleDemandMultiplier
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.sales = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
