(function (root) {
  'use strict';

  function getFinance() {
    if (typeof module !== 'undefined' && module.exports) {
      return require('./finance');
    }
    return root.ECSaga.finance;
  }

  function getSales() {
    if (typeof module !== 'undefined' && module.exports) {
      return require('./sales');
    }
    return root.ECSaga.sales;
  }

  function getValuation() {
    if (typeof module !== 'undefined' && module.exports) {
      return require('./valuation');
    }
    return root.ECSaga.valuation;
  }

  function getMaxUnlockTier(state) {
    const rev12 = getFinance().computeRolling12Revenue(state);
    if (state.turn >= 14 || rev12 >= 180000000 || state.brand >= 48) return 3;
    if (state.turn >= 5 || rev12 >= 25000000 || state.brand >= 26) return 2;
    return 1;
  }

  function pickCatalogProductForModel(state, productsCatalog, maxTierReq, preferHigherTier, rng) {
    const unlockedTier = Math.min(maxTierReq || 3, getMaxUnlockTier(state));
    const activeIds = new Set(state.products.map((p) => p.productId));
    const devIds = new Set(state.devQueue.map((d) => d.productId));

    let candidates = productsCatalog.filter((p) => p.tier <= unlockedTier && !activeIds.has(p.id) && !devIds.has(p.id));
    if (preferHigherTier) {
      const high = candidates.filter((p) => p.tier >= Math.min(unlockedTier, 2));
      if (high.length > 0) candidates = high;
    }
    if (candidates.length === 0) {
      candidates = productsCatalog.filter((p) => p.tier <= unlockedTier);
    }
    if (candidates.length === 0) {
      candidates = productsCatalog;
    }

    // Deterministic preview when rng is null: choose best candidate by tier then index
    if (!rng) {
      const sorted = candidates.slice().sort((a, b) => (preferHigherTier ? b.tier - a.tier : a.tier - b.tier));
      return sorted[0];
    }
    return rng.pick(candidates);
  }

  function pickBestRestockTarget(state) {
    if (state.products.length === 0) return null;
    // Choose wholesale product with lowest stock relative to baseDemand (or lowest stock)
    const sorted = state.products.slice().sort((a, b) => {
      const ratioA = (a.stock || 0) / Math.max(1, a.baseDemand);
      const ratioB = (b.stock || 0) / Math.max(1, b.baseDemand);
      return ratioA - ratioB;
    });
    return sorted[0];
  }

  function computeEffectiveCardCashCost(cardDef, state, config, cardMap, productsCatalog) {
    const finance = getFinance();
    const pAgg = finance.getProtocolAggregates(state, cardMap);
    const mod = state.turnMods;
    const insightDiscount = (state.marketInsight || 0) > 0 ? 0.15 : 0;

    if (cardDef.type === 'protocol') {
      return Math.max(0, Math.round(cardDef.cashCost));
    }

    if (cardDef.type === 'trouble') {
      return Math.max(0, Math.round(cardDef.cashCost || 0));
    }

    // Dynamic cash cost for R&D and Procurement cards
    const p = cardDef.params || {};
    if (cardDef.effectType === 'rd_develop' || cardDef.effectType === 'rd_prototype' || cardDef.effectType === 'rd_nextgen') {
      // If basic_rd and there's an active dev project and portfolio+devQueue is full, advancing costs less
      if (cardDef.effectType === 'rd_develop' && state.devQueue.length > 0 && (state.products.length + state.devQueue.length) >= config.rules.maxActiveProducts) {
        return Math.round(280000 * Math.max(0.5, 1 + (mod.rdCostDelta || 0)));
      }
      const preferHigh = cardDef.effectType === 'rd_nextgen';
      const tierMax = preferHigh ? 3 : (p.tierMax || 2);
      const sample = pickCatalogProductForModel(state, productsCatalog, tierMax, preferHigh, null);
      const baseCost = sample ? sample.devCost : 650000;
      const mult = (p.costMult || 1.0) * Math.max(0.45, 1 + (mod.rdCostDelta || 0) - (mod.rdDiscountNext || 0) - insightDiscount);
      return Math.max(150000, Math.round(baseCost * mult));
    }

    if (
      cardDef.effectType === 'wholesale_buy' ||
      cardDef.effectType === 'wholesale_underground' ||
      cardDef.effectType === 'wholesale_prime' ||
      cardDef.effectType === 'wholesale_exclusive'
    ) {
      const canAddNew = state.products.length < config.rules.maxActiveProducts;
      const preferNew = cardDef.effectType === 'wholesale_exclusive' && canAddNew;
      let targetUnitCost = 9000;
      let targetUnits = 110;

      if (preferNew || state.products.length === 0) {
        const tierMax = cardDef.effectType === 'wholesale_exclusive' ? 3 : (p.tierMax || 2);
        const sample = pickCatalogProductForModel(state, productsCatalog, tierMax, cardDef.effectType === 'wholesale_exclusive', null);
        targetUnitCost = sample ? sample.unitCostWholesale : 9000;
        targetUnits = sample ? sample.wholesaleBatchUnits : 110;
      } else {
        const restock = pickBestRestockTarget(state);
        // Scale restock batch with market scale so mid/late game wholesale can keep up with demand
        const scaleMult = getSales().getScaleDemandMultiplier(state.turn, config);
        const catalogDef = productsCatalog.find((c) => c.id === restock.productId);
        targetUnitCost = catalogDef ? catalogDef.unitCostWholesale : restock.unitCost;
        targetUnits = Math.round((catalogDef ? catalogDef.wholesaleBatchUnits : 110) * Math.min(8.5, 0.95 + scaleMult * 0.75));
      }

      const permDisc = Math.min(0.25, state.supplierDiscount || 0);
      const baseWhMult = config.economy.wholesaleCostMult || 1.0;
      const costMult =
        baseWhMult *
        (p.costMult || 1.0) *
        Math.max(0.45, 1 - pAgg.procurementCut - permDisc - insightDiscount + (mod.procurementCostDelta || 0));
      const units = Math.max(30, Math.round(targetUnits * (p.batchMult || 1.0)));
      return Math.max(200000, Math.round(units * targetUnitCost * costMult));
    }

    if (cardDef.effectType === 'wholesale_jit') {
      if (state.products.length === 0) return 400000;
      const forecast = getSales().forecastCurrentMonth(state, config, cardMap);
      let totalCost = 0;
      const permDisc = Math.min(0.25, state.supplierDiscount || 0);
      const baseWhMult = config.economy.wholesaleCostMult || 1.0;
      const costMult = baseWhMult * (p.costMult || 0.88) * Math.max(0.45, 1 - pAgg.procurementCut - permDisc - insightDiscount + (mod.procurementCostDelta || 0));
      for (const item of forecast.lineItems) {
        const prod = state.products.find((x) => x.instanceId === item.productInstanceId);
        if (!prod) continue;
        const needed = Math.max(20, Math.ceil(item.demand * 1.15) - (prod.stock || 0));
        if (needed > 0) {
          const catalogDef = productsCatalog.find((c) => c.id === prod.productId);
          const uCost = catalogDef ? catalogDef.unitCostWholesale : prod.unitCost;
          totalCost += Math.round(needed * uCost * costMult);
        }
      }
      return Math.max(250000, totalCost);
    }

    if (cardDef.category === 'marketing') {
      const mMult = Math.max(0.5, 1 + (mod.marketingCostDelta || 0));
      return Math.max(0, Math.round((cardDef.cashCost || 0) * mMult));
    }

    return Math.max(0, Math.round(cardDef.cashCost || 0));
  }

  function canPlayCard(state, cardInstance, config, cardMap, productsCatalog) {
    if (state.phase !== 'decision') {
      return { ok: false, reason: 'wrong_phase' };
    }
    if ((state.turnStats.cardsPlayed || 0) >= config.rules.maxCardsPlayedPerTurn) {
      return { ok: false, reason: 'turn_play_cap' };
    }
    const def = cardMap[cardInstance.cardId];
    if (!def) return { ok: false, reason: 'wrong_phase' };

    if (def.modelScope && def.modelScope !== 'both' && def.modelScope !== state.businessModel) {
      return { ok: false, reason: 'wrong_model' };
    }

    if (state.ap < (def.apCost || 0)) {
      return { ok: false, reason: 'not_enough_ap' };
    }

    if (def.oncePerTurn && state.turnStats.playedCardIds.includes(def.id)) {
      return { ok: false, reason: 'once_per_turn' };
    }

    if (def.type === 'protocol') {
      const existingCount = state.protocols.filter((p) => p.cardId === def.id).length;
      if (existingCount >= (def.maxStacks || 1)) {
        return { ok: false, reason: 'protocol_stack_limit' };
      }
      if (state.protocols.length >= config.rules.maxActiveProtocols) {
        return { ok: false, reason: 'max_protocols' };
      }
    }

    if (def.effectType === 'rd_iterate' || def.effectType === 'sales_b2b') {
      if (state.products.length === 0) {
        return { ok: false, reason: 'no_active_product' };
      }
    }

    if (def.effectType === 'finance_loan') {
      const avail = getFinance().computeAvailableCredit(state, config);
      if (avail < 300000) {
        return { ok: false, reason: 'credit_limit' };
      }
    }

    if (def.effectType === 'ops_restructure') {
      const otherCards = state.hand.filter((c) => c.uid !== cardInstance.uid).length + state.discardPile.length;
      if (otherCards === 0) {
        return { ok: false, reason: 'no_target_card' };
      }
    }

    const cashCost = computeEffectiveCardCashCost(def, state, config, cardMap, productsCatalog);
    if (state.cash < cashCost) {
      return { ok: false, reason: 'not_enough_cash', requiredCash: cashCost };
    }

    return { ok: true, cashCost };
  }

  function createProductInstance(catalogDef, model, qualityMult, lifespanBonus, unitCostOverride, initialStock, nextIdFn) {
    return {
      instanceId: nextIdFn('prod'),
      productId: catalogDef.id,
      name: catalogDef.name,
      category: catalogDef.category,
      tier: catalogDef.tier,
      model,
      basePrice: catalogDef.basePrice,
      unitCost: unitCostOverride || (model === 'rd' ? catalogDef.unitCostRd : catalogDef.unitCostWholesale),
      baseDemand: catalogDef.baseDemand,
      demandVolatility: catalogDef.demandVolatility,
      qualityMultiplier: Number((qualityMult || 1.0).toFixed(3)),
      priceModifier: 0,
      remainingLifespan: Math.max(3, catalogDef.lifespan + (lifespanBonus || 0)),
      maxLifespan: Math.max(3, catalogDef.lifespan + (lifespanBonus || 0)),
      stock: model === 'wholesale' ? Math.max(0, initialStock || 0) : 0
    };
  }

  function resolveCardEffect(state, cardInstance, def, options, ctx) {
    const { config, cardMap, productsCatalog, rng, helpers } = ctx;
    const finance = getFinance();
    const pAgg = finance.getProtocolAggregates(state, cardMap);
    const mod = state.turnMods;
    const p = def.params || {};
    const cashCost = computeEffectiveCardCashCost(def, state, config, cardMap, productsCatalog);

    // Spend AP & Cash
    state.ap -= def.apCost || 0;
    const isWholesalePurchase = [
      'wholesale_buy',
      'wholesale_underground',
      'wholesale_prime',
      'wholesale_jit',
      'wholesale_exclusive'
    ].includes(def.effectType);

    if (cashCost > 0) {
      state.cash -= cashCost;
      if (isWholesalePurchase) {
        // Asset swap: Cash -> Inventory (NOT expensed on P&L until sold!)
        state.turnStats.inventoryCashSpent += cashCost;
      } else if (def.id === 'loan_repayment_notice') {
        // Applied to debt principal if debt exists, otherwise fee
        const principalPay = Math.min(state.debt, cashCost);
        state.debt -= principalPay;
        state.turnStats.debtRepaid += principalPay;
        const remainder = cashCost - principalPay;
        if (remainder > 0) state.turnStats.opExSpent += remainder;
      } else {
        state.turnStats.opExSpent += cashCost;
      }
    }

    const logEntry = { cardId: def.id, cashCost, apCost: def.apCost || 0, notes: [] };

    // Handle Protocol installation
    if (def.type === 'protocol') {
      state.protocols.push({
        instanceId: helpers.nextId('proto'),
        cardId: def.id,
        installedTurn: state.turn
      });
      return { destination: 'protocol', logEntry };
    }

    // Handle Trouble resolution
    if (def.type === 'trouble') {
      return { destination: def.purgeOnPlay ? 'purge' : 'discard', logEntry };
    }

    // Operation card effects
    switch (def.effectType) {
      case 'rd_develop':
      case 'rd_prototype':
      case 'rd_nextgen': {
        const usedInsight = (state.marketInsight || 0) > 0;
        if (usedInsight) state.marketInsight -= 1;
        mod.rdDiscountNext = 0;

        // If basic_rd and slots full & devQueue active, accelerate existing project
        if (
          def.effectType === 'rd_develop' &&
          state.devQueue.length > 0 &&
          (state.products.length + state.devQueue.length) >= config.rules.maxActiveProducts
        ) {
          helpers.advanceDevProjects(state, 1, 0.08);
          break;
        }

        const preferHigh = def.effectType === 'rd_nextgen';
        const tierMax = preferHigh ? 3 : (p.tierMax || 2);
        const catProd = pickCatalogProductForModel(state, productsCatalog, tierMax, preferHigh, rng);

        // Market mismatch check (prevented by Market Insight!)
        let quality = 1.0 + (p.qualityBonus || 0);
        if (usedInsight) {
          quality += 0.14;
        } else if (rng.chance(config.economy.rdMismatchBaseChance)) {
          quality = Math.max(0.76, quality - 0.18);
          logEntry.notes.push('rd_mismatch');
        }

        const devTurns = def.effectType === 'rd_prototype'
          ? 1
          : Math.max(1, (catProd.devTurns || 1) + (p.turnsDelta || 0));
        const lifespanBonus = (pAgg.lifespanBonus || 0) + (preferHigh ? 2 : 0) - (p.lifespanPenalty || 0);

        if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));

        // If devTurns === 1 and player has 0 products, launch immediately for smoother UX, else queue for next turn completion
        if (state.products.length === 0 && devTurns <= 1) {
          const inst = createProductInstance(catProd, 'rd', quality, lifespanBonus, catProd.unitCostRd, 0, helpers.nextId);
          state.products.push(inst);
        } else {
          state.devQueue.push({
            projectId: helpers.nextId('dev'),
            productId: catProd.id,
            name: catProd.name,
            turnsRemaining: devTurns,
            qualityMultiplier: Number(quality.toFixed(3)),
            lifespanBonus
          });
        }
        break;
      }

      case 'rd_accelerate': {
        if (state.devQueue.length > 0) {
          helpers.advanceDevProjects(state, p.advanceTurns || 1, p.qualityBonus || 0.1);
        } else {
          mod.rdDiscountNext = Math.min(0.4, (mod.rdDiscountNext || 0) + 0.2);
        }
        if (p.draw) helpers.drawCards(state, p.draw, true);
        break;
      }

      case 'rd_iterate': {
        if (state.products.length > 0) {
          // Upgrade highest revenue potential product
          const target = state.products.slice().sort((a, b) => (b.basePrice * b.baseDemand) - (a.basePrice * a.baseDemand))[0];
          target.qualityMultiplier = Number((target.qualityMultiplier + (p.demandBoost || 0.24)).toFixed(3));
          target.remainingLifespan += p.lifespanAdd || 3;
          target.maxLifespan = Math.max(target.maxLifespan, target.remainingLifespan);
          if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
        }
        break;
      }

      case 'rd_open_innovation': {
        if (state.devQueue.length > 0) {
          const proj = state.devQueue.shift();
          proj.qualityMultiplier = Number((proj.qualityMultiplier + (p.qualityBonus || 0.18)).toFixed(3));
          helpers.launchDevProject(state, proj);
        } else {
          const catProd = pickCatalogProductForModel(state, productsCatalog, 3, true, rng);
          const inst = createProductInstance(catProd, 'rd', 1 + (p.qualityBonus || 0.18), pAgg.lifespanBonus, catProd.unitCostRd, 0, helpers.nextId);
          if (state.products.length >= config.rules.maxActiveProducts) {
            state.products.shift();
          }
          state.products.push(inst);
        }
        if (p.troubleId) helpers.addTroubleCard(state, p.troubleId, false);
        break;
      }

      case 'wholesale_buy':
      case 'wholesale_underground':
      case 'wholesale_prime':
      case 'wholesale_exclusive': {
        const usedInsight = (state.marketInsight || 0) > 0;
        if (usedInsight) state.marketInsight -= 1;

        const canAddNew = state.products.length < config.rules.maxActiveProducts;
        const unlockedTier = getMaxUnlockTier(state);
        const hasHigherTierAvailable = productsCatalog.some(
          (c) => c.tier <= Math.min(unlockedTier, p.tierMax || 3) &&
            c.tier > Math.max(0, ...state.products.map((x) => x.tier))
        );

        const shouldAddNew =
          state.products.length === 0 ||
          (cardDefIsExclusive(def) && canAddNew) ||
          (canAddNew && (state.products.length < 2 || hasHigherTierAvailable) && rng.chance(0.55));

        const scaleMult = getSales().getScaleDemandMultiplier(state.turn, config);
        const permDisc = Math.min(0.25, state.supplierDiscount || 0);
        const effectiveCostMult =
          (p.costMult || 1.0) *
          Math.max(0.45, 1 - pAgg.procurementCut - permDisc - (usedInsight ? 0.15 : 0) + (mod.procurementCostDelta || 0));

        if (shouldAddNew) {
          const preferHigh = cardDefIsExclusive(def) || hasHigherTierAvailable;
          const catProd = pickCatalogProductForModel(state, productsCatalog, p.tierMax || 3, preferHigh, rng);
          const units = Math.max(35, Math.round(catProd.wholesaleBatchUnits * Math.min(8.5, 0.95 + scaleMult * 0.75) * (p.batchMult || 1.0)));
          const unitCostPaid = Math.max(100, Math.round(cashCost / Math.max(1, units)));
          const quality = 1.0 + (p.qualityBonus || 0) + (p.demandBoost || 0);
          const lifespanBonus = (pAgg.lifespanBonus || 0) + (cardDefIsExclusive(def) ? 2 : 0);
          const inst = createProductInstance(catProd, 'wholesale', quality, lifespanBonus, unitCostPaid, units, helpers.nextId);
          state.products.push(inst);
        } else {
          const target = pickBestRestockTarget(state);
          const catDef = productsCatalog.find((c) => c.id === target.productId);
          const baseUnits = catDef ? catDef.wholesaleBatchUnits : 110;
          const units = Math.max(35, Math.round(baseUnits * Math.min(8.5, 0.95 + scaleMult * 0.75) * (p.batchMult || 1.0)));
          const oldVal = target.stock * target.unitCost;
          const newStock = target.stock + units;
          // Weighted average unit cost (exact accounting!)
          target.unitCost = Math.max(100, Math.round((oldVal + cashCost) / Math.max(1, newStock)));
          target.stock = newStock;
          target.remainingLifespan = Math.min(target.maxLifespan + 2, target.remainingLifespan + 2);
          if (p.demandBoost) {
            target.qualityMultiplier = Number((target.qualityMultiplier + p.demandBoost).toFixed(3));
          }
        }

        if (def.effectType === 'wholesale_prime') {
          state.supplierDiscount = Math.min(0.25, Number(((state.supplierDiscount || 0) + 0.03).toFixed(3)));
        }
        if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
        if (p.troubleId) helpers.addTroubleCard(state, p.troubleId, false);
        // keep unused lint away
        void effectiveCostMult;
        break;
      }

      case 'wholesale_jit': {
        const usedInsight = (state.marketInsight || 0) > 0;
        if (usedInsight) state.marketInsight -= 1;

        if (state.products.length === 0) {
          const catProd = pickCatalogProductForModel(state, productsCatalog, 2, false, rng);
          const units = Math.max(40, Math.round(catProd.wholesaleBatchUnits));
          const uCost = Math.max(100, Math.round(cashCost / units));
          state.products.push(createProductInstance(catProd, 'wholesale', 1.05, pAgg.lifespanBonus, uCost, units, helpers.nextId));
        } else {
          const forecast = getSales().forecastCurrentMonth(state, config, cardMap);
          let totalNewUnits = 0;
          const allocations = [];
          for (const item of forecast.lineItems) {
            const prod = state.products.find((x) => x.instanceId === item.productInstanceId);
            if (!prod) continue;
            const needed = Math.max(20, Math.ceil(item.demand * 1.15) - (prod.stock || 0));
            if (needed > 0) {
              allocations.push({ prod, needed });
              totalNewUnits += needed;
            }
          }
          for (const alloc of allocations) {
            const shareCost = Math.round(cashCost * (alloc.needed / Math.max(1, totalNewUnits)));
            const oldVal = alloc.prod.stock * alloc.prod.unitCost;
            const nextStock = alloc.prod.stock + alloc.needed;
            alloc.prod.unitCost = Math.max(100, Math.round((oldVal + shareCost) / Math.max(1, nextStock)));
            alloc.prod.stock = nextStock;
          }
        }
        if (p.draw) helpers.drawCards(state, p.draw, true);
        break;
      }

      case 'marketing_boost': {
        mod.cardDemandPct = (mod.cardDemandPct || 0) + (p.demandPct || 0.2);
        if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
        if (p.customerGain) state.customers += p.customerGain;
        break;
      }

      case 'marketing_viral': {
        const extra = Math.min(0.45, state.brand * (p.brandScale || 0.004));
        mod.cardDemandPct = (mod.cardDemandPct || 0) + (p.demandPct || 0.62) + extra;
        mod.viralActive = true;
        if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
        if (p.customerGain) state.customers += p.customerGain;
        break;
      }

      case 'marketing_targeted': {
        const usedInsight = (state.marketInsight || 0) > 0;
        let demandAdd = p.demandPct || 0.26;
        let custAdd = p.customerGain || 145;
        if (usedInsight) {
          state.marketInsight -= 1;
          demandAdd += 0.15;
          custAdd += p.insightBonusCustomers || 90;
        }
        mod.cardDemandPct = (mod.cardDemandPct || 0) + demandAdd;
        state.customers += custAdd;
        if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
        break;
      }

      case 'marketing_showcase': {
        if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
        mod.cardDemandPct = (mod.cardDemandPct || 0) + (p.demandPct || 0.3);
        mod.marginBonus = (mod.marginBonus || 0) + (p.marginBonus || 0.08);
        if (p.customerGain) state.customers += p.customerGain;
        break;
      }

      case 'sales_clearance': {
        mod.cardDemandPct = (mod.cardDemandPct || 0) + (p.demandPct || 0.45);
        mod.clearancePricePenalty = (mod.clearancePricePenalty || 0) + (p.pricePenalty || -0.14);
        if (p.purgeOverstock) {
          state.hand = state.hand.filter((c) => c.cardId !== 'overstock');
          state.discardPile = state.discardPile.filter((c) => c.cardId !== 'overstock');
        }
        break;
      }

      case 'sales_dynamic_pricing': {
        mod.marginBonus = (mod.marginBonus || 0) + (p.marginBonus || 0.16);
        mod.cardDemandPct = (mod.cardDemandPct || 0) + (p.demandPct || 0.1);
        break;
      }

      case 'sales_subscription': {
        mod.repeatBoost = (mod.repeatBoost || 0) + (p.repeatBoost || 0.35);
        if (p.customerGain) state.customers += p.customerGain;
        if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
        break;
      }

      case 'sales_b2b': {
        if (state.products.length > 0) {
          const opsCap = finance.computeEffectiveOpsCapacity(state, cardMap);
          const avgPrice = state.products.reduce((s, x) => s + x.basePrice, 0) / state.products.length;
          const dealUnits = Math.max(20, Math.round(opsCap * (p.opsShare || 0.35)));
          const dealRevenue = Math.round(dealUnits * avgPrice * 0.88);
          const dealNetCash = Math.round(dealRevenue * (p.marginRate || 0.42));
          // Book revenue cleanly and net cash profit (production cost absorbed into net cash)
          state.cash += dealNetCash;
          mod.extraSalesRevenue = (mod.extraSalesRevenue || 0) + dealRevenue;
          state.turnStats.opExSpent += (dealRevenue - dealNetCash); // reflects B2B fulfillment COGS
          state.turnStats.cashInflowExtra += dealNetCash;
        }
        break;
      }

      case 'research_insight': {
        state.marketInsight = Math.min(5, (state.marketInsight || 0) + (p.insightGain || 1));
        if (p.draw) helpers.drawCards(state, p.draw, true);
        break;
      }

      case 'research_scan': {
        state.marketInsight = Math.min(5, (state.marketInsight || 0) + (p.insightGain || 1));
        const leadCat = state.products.length > 0 ? state.products[0].category : 'optics_neuro';
        mod.categoryDemand[leadCat] = (mod.categoryDemand[leadCat] || 0) + (p.demandPct || 0.24);
        if (p.draw) helpers.drawCards(state, p.draw, true);
        break;
      }

      case 'research_competitor': {
        mod.negateNegDemand = true;
        if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
        if (p.draw) helpers.drawCards(state, p.draw, true);
        break;
      }

      case 'research_survey': {
        state.marketInsight = Math.min(5, (state.marketInsight || 0) + (p.insightGain || 1));
        if (p.customerGain) state.customers += p.customerGain;
        mod.returnCut = Math.min(0.85, (mod.returnCut || 0) + (p.returnCut || 0.5));
        if (p.purgeTrouble) helpers.purgeTroublesFromPiles(state, 1);
        break;
      }

      case 'finance_loan': {
        const avail = finance.computeAvailableCredit(state, config);
        const revScale = Math.round((state.lastMonthlyRevenue || 0) * (p.revScale || 0.25));
        const amount = Math.min(avail, Math.max(500000, (p.baseAmount || 2200000) + revScale));
        if (amount > 0) {
          state.cash += amount;
          state.debt += amount;
          state.turnStats.debtBorrowed += amount;
          if (p.troubleId) helpers.addTroubleCard(state, p.troubleId, false);
        }
        break;
      }

      case 'finance_investor': {
        const val = getValuation().computeValuation(state, config, cardMap);
        const grant = Math.round(
          (p.baseGrant || 3000000) +
          state.brand * (p.brandMult || 95000) +
          Math.min(12000000, val.enterpriseValue * (p.evRate || 0.04))
        );
        state.cash += grant;
        state.turnStats.otherCashGain = (state.turnStats.otherCashGain || 0) + grant;
        if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
        break;
      }

      case 'finance_repay': {
        if (state.debt > 0) {
          const maxAffordable = Math.max(0, state.cash);
          const targetRepay = Math.min(state.debt, Math.round(maxAffordable * (p.repayRatio || 0.45)));
          const cashNeeded = Math.round(targetRepay * (1 - (p.discountRate || 0.1)));
          if (targetRepay > 0 && state.cash >= cashNeeded) {
            state.cash -= cashNeeded;
            state.debt -= targetRepay;
            state.turnStats.debtRepaid += cashNeeded;
            if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
            // Purge 1 loan notice if present
            helpers.purgeSpecificCard(state, 'loan_repayment_notice', 1);
          }
        } else {
          const yieldGain = Math.min(800000, Math.round(state.cash * 0.02));
          state.cash += yieldGain;
          state.turnStats.otherCashGain = (state.turnStats.otherCashGain || 0) + yieldGain;
          if (p.drawIfZero) helpers.drawCards(state, p.drawIfZero, true);
        }
        break;
      }

      case 'finance_hedge': {
        mod.fixedCostCut = Math.min(0.65, (mod.fixedCostCut || 0) + (p.fixedCostCut || 0.35));
        mod.logisticsCut = Math.min(0.75, (mod.logisticsCut || 0) + (p.logisticsCut || 0.25));
        if (p.draw) helpers.drawCards(state, p.draw, true);
        break;
      }

      case 'ops_cost_cut': {
        mod.fixedCostCut = Math.min(0.65, (mod.fixedCostCut || 0) + (p.fixedCostCut || 0.26));
        mod.logisticsCut = Math.min(0.75, (mod.logisticsCut || 0) + (p.logisticsCut || 0.22));
        mod.opsTempFlat = (mod.opsTempFlat || 0) + (p.opsTempBonus || 35);
        break;
      }

      case 'ops_expand': {
        const gain = Math.max(p.opsGain || 130, Math.round(state.opsCapacity * (p.opsPctGain || 0.14)));
        state.opsCapacity += gain;
        break;
      }

      case 'ops_support': {
        if (p.brandGain) state.brand = Number((state.brand + p.brandGain).toFixed(2));
        if (p.customerGain) state.customers += p.customerGain;
        mod.returnCut = Math.min(0.85, (mod.returnCut || 0) + (p.returnCut || 0.4));
        if (p.purgeHandTrouble) helpers.purgeTroublesFromHand(state, p.purgeHandTrouble);
        break;
      }

      case 'ops_restructure': {
        mod.fixedCostCut = Math.min(0.65, (mod.fixedCostCut || 0) + (p.fixedCostCut || 0.15));
        const targetUid = options && options.targetCardUid;
        helpers.compressDeckCard(state, targetUid, cardInstance.uid);
        if (p.draw) helpers.drawCards(state, p.draw, true);
        break;
      }

      case 'special_ai_assist': {
        helpers.grantBonusAp(state, p.apGain || 1);
        if (p.draw) helpers.drawCards(state, p.draw, true);
        break;
      }

      case 'special_overclock': {
        helpers.grantBonusAp(state, p.apGain || 2);
        mod.opsTempPct = (mod.opsTempPct || 0) + (p.opsTempPct || 0.3);
        if (p.troubleId) helpers.addTroubleCard(state, p.troubleId, false);
        break;
      }

      case 'special_pivot': {
        // Discard remaining hand (excluding this card which is already removed before resolve)
        while (state.hand.length > 0) {
          state.discardPile.push(state.hand.pop());
        }
        helpers.drawCards(state, p.redraw || 5, true);
        helpers.grantBonusAp(state, p.apGain || 1);
        if (p.insightGain) state.marketInsight = Math.min(5, (state.marketInsight || 0) + p.insightGain);
        break;
      }

      default:
        break;
    }

    return {
      destination: def.exhaust ? 'exhaust' : 'discard',
      logEntry
    };
  }

  function cardDefIsExclusive(def) {
    return def.effectType === 'wholesale_exclusive';
  }

  function resolveHeldTroubles(state, cardMap) {
    const pAgg = getFinance().getProtocolAggregates(state, cardMap);
    let shieldsLeft = pAgg.autoShieldTrouble || 0;
    let totalCashLoss = 0;

    for (const card of state.hand) {
      const def = cardMap[card.cardId];
      if (!def || def.type !== 'trouble' || !def.troublePenalty) continue;

      if (shieldsLeft > 0) {
        shieldsLeft -= 1;
        continue;
      }

      const pen = def.troublePenalty;
      if (pen.cashLoss) {
        totalCashLoss += pen.cashLoss;
      }
      if (pen.brandLoss) {
        state.brand = Math.max(0, Number((state.brand - pen.brandLoss).toFixed(2)));
      }
      if (pen.customerLossPct) {
        state.customers = Math.max(0, Math.round(state.customers * (1 - pen.customerLossPct)));
      }
      if (pen.demandPenalty) {
        state.turnMods.troubleDemandPenalty = (state.turnMods.troubleDemandPenalty || 0) + pen.demandPenalty;
      }
      if (pen.opsPenaltyPct && !pAgg.outageShield) {
        state.turnMods.opsTempPct = (state.turnMods.opsTempPct || 0) - pen.opsPenaltyPct;
      }
      if (pen.fixedCostPct) {
        state.turnMods.fixedCostDelta = (state.turnMods.fixedCostDelta || 0) + pen.fixedCostPct;
      }
      if (pen.nextApPenalty) {
        state.nextTurnApPenalty = Math.min(2, (state.nextTurnApPenalty || 0) + pen.nextApPenalty);
      }
    }

    return totalCashLoss;
  }

  const exported = {
    getMaxUnlockTier,
    pickCatalogProductForModel,
    computeEffectiveCardCashCost,
    canPlayCard,
    createProductInstance,
    resolveCardEffect,
    resolveHeldTroubles
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.effects = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
