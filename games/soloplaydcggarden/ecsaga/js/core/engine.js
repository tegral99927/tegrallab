(function (root) {
  'use strict';

  function getDeps() {
    if (typeof module !== 'undefined' && module.exports) {
      return {
        rngMod: require('./rng'),
        finance: require('./finance'),
        sales: require('./sales'),
        valuation: require('./valuation'),
        events: require('./events'),
        effects: require('./effects')
      };
    }
    return {
      rngMod: root.ECSaga.rng,
      finance: root.ECSaga.finance,
      sales: root.ECSaga.sales,
      valuation: root.ECSaga.valuation,
      events: root.ECSaga.events,
      effects: root.ECSaga.effects
    };
  }

  function createEmptyTurnMods() {
    return {
      eventDemandPct: 0,
      cardDemandPct: 0,
      categoryDemand: {},
      marginBonus: 0,
      eventMarginDelta: 0,
      clearancePricePenalty: 0,
      repeatBoost: 0,
      procurementCostDelta: 0,
      rdCostDelta: 0,
      rdDiscountNext: 0,
      cogsAddPct: 0,
      logisticsCut: 0,
      logisticsCostDelta: 0,
      marketingCostDelta: 0,
      fixedCostCut: 0,
      fixedCostDelta: 0,
      returnRateAdd: 0,
      returnCut: 0,
      opsTempFlat: 0,
      opsTempPct: 0,
      eventApBonus: 0,
      extraSalesRevenue: 0,
      negateNegDemand: false,
      supplyShockActive: false,
      priceWarActive: false,
      viralActive: false,
      troubleDemandPenalty: 0
    };
  }

  function createEmptyTurnStats(startCash) {
    return {
      startCash,
      opExSpent: 0,
      inventoryCashSpent: 0,
      debtBorrowed: 0,
      debtRepaid: 0,
      cashInflowExtra: 0,
      otherCashGain: 0,
      cardsPlayed: 0,
      apBonusGained: 0,
      extraDrawsGained: 0,
      playedCardIds: []
    };
  }

  class GameEngine {
    constructor(data, options) {
      const deps = getDeps();
      this.deps = deps;
      this.data = data;
      this.config = data.config;
      this.productsCatalog = data.products;
      this.eventsCatalog = data.events;
      this.cardMap = {};
      for (const c of data.cards.cards) {
        this.cardMap[c.id] = c;
      }

      if (options && options.serializedState) {
        this.loadSerialized(options.serializedState);
      } else {
        this.initNewGame(options || {});
      }
    }

    nextId(prefix) {
      this.state.idCounter += 1;
      return `${prefix}_${this.state.idCounter}`;
    }

    initNewGame(options) {
      const { SeededRNG } = this.deps.rngMod;
      const rules = this.config.rules;
      this.rng = new SeededRNG(options.seed);

      const model =
        options.businessModel === 'rd' || options.businessModel === 'wholesale'
          ? options.businessModel
          : (this.rng.chance(0.5) ? 'rd' : 'wholesale');

      const startingCash =
        model === 'rd'
          ? (rules.startingCashRd || rules.startingCash)
          : (rules.startingCashWholesale || rules.startingCash);

      this.state = {
        seed: this.rng.seed,
        businessModel: model,
        turn: 1,
        phase: 'event', // event | decision | settlement | crisis | reward | victory | gameover
        initialCash: startingCash,
        cash: startingCash,
        debt: 0,
        emergencyDebtRatio: 0,
        brand: rules.startingBrand,
        customers: rules.startingCustomers,
        opsCapacity: rules.startingOpsCapacity,
        marketInsight: 0,
        supplierDiscount: 0,
        ap: rules.baseApPerTurn,
        nextTurnApPenalty: 0,
        idCounter: 0,
        drawPile: [],
        hand: [],
        discardPile: [],
        exhaustPile: [],
        protocols: [],
        products: [],
        devQueue: [],
        currentEvent: null,
        lastEventKind: null,
        recentEventIds: [],
        turnMods: createEmptyTurnMods(),
        turnStats: createEmptyTurnStats(startingCash),
        rewardOptions: [],
        lastSettlement: null,
        lastMonthlyRevenue: 0,
        lastMonthlyProfit: 0,
        cumulativeRevenue: 0,
        revenueHistory: [],
        profitHistory: [],
        history: [],
        valuation: null,
        victoryRoute: null,
        gameoverReason: null,
        endlessMode: false,
        firstClearRecord: null,
        crisisCount: 0,
        cardPlayCounts: {},
        cardAcquireCounts: {},
        turnLogs: []
      };

      // Build starter 10-card deck
      const starterIds = this.data.cards.starterDecks[model];
      const deck = starterIds.map((cardId) => ({
        uid: this.nextId('card'),
        cardId
      }));
      this.state.drawPile = this.rng.shuffle(deck);

      // Give 1 starter product so Turn 1 has immediate commercial operations
      const starterProdId = model === 'rd' ? 'smart_wear' : 'portable_energy_cell';
      const catDef = this.productsCatalog.find((p) => p.id === starterProdId) || this.productsCatalog[0];
      const initStock = model === 'wholesale' ? catDef.wholesaleBatchUnits : 0;
      const starterProd = this.deps.effects.createProductInstance(
        catDef,
        model,
        1.0,
        0,
        model === 'rd' ? catDef.unitCostRd : catDef.unitCostWholesale,
        initStock,
        (prefix) => this.nextId(prefix)
      );
      this.state.products.push(starterProd);

      this.refreshValuation();
      this.beginTurn();
    }

    getHelpers() {
      return {
        nextId: (prefix) => this.nextId(prefix),
        drawCards: (state, count, isExtra) => this.drawCards(count, isExtra),
        grantBonusAp: (state, amount) => this.grantBonusAp(amount),
        addTroubleCard: (state, troubleId, fromEvent) => this.addTroubleCard(troubleId, fromEvent),
        purgeTroublesFromHand: (state, count) => this.purgeTroublesFromHand(count),
        purgeTroublesFromPiles: (state, count) => this.purgeTroublesFromPiles(count),
        purgeSpecificCard: (state, cardId, count) => this.purgeSpecificCard(cardId, count),
        compressDeckCard: (state, targetUid, selfUid) => this.compressDeckCard(targetUid, selfUid),
        advanceDevProjects: (state, turns, qualityBonus) => this.advanceDevProjects(turns, qualityBonus),
        launchDevProject: (state, proj) => this.launchDevProject(proj)
      };
    }

    beginTurn() {
      const s = this.state;
      s.turnMods = createEmptyTurnMods();
      s.turnStats = createEmptyTurnStats(s.cash);
      s.lastSettlement = null;
      s.rewardOptions = [];

      // Phase 1: Market Event
      const ev = this.deps.events.pickMarketEvent(s, this.eventsCatalog, this.config, this.rng);
      s.currentEvent = ev;
      s.lastEventKind = ev.kind;
      s.recentEventIds.push(ev.id);
      if (s.recentEventIds.length > 10) s.recentEventIds.shift();

      if (ev.kind === 'choice') {
        s.phase = 'event';
      } else {
        this.deps.events.applyEventEffect(s, ev.effect, this.config, this.cardMap, this.getHelpers());
        this.enterDrawAndDecisionPhase();
      }
      this.refreshValuation();
    }

    chooseEventOption(choiceId) {
      const s = this.state;
      if (s.phase !== 'event' || !s.currentEvent || s.currentEvent.kind !== 'choice') {
        return { ok: false, reason: 'wrong_phase' };
      }
      const choice = (s.currentEvent.choices || []).find((c) => c.id === choiceId);
      if (!choice) return { ok: false, reason: 'invalid_choice' };
      if (choice.requiresCash && s.cash < choice.requiresCash) {
        return { ok: false, reason: 'not_enough_cash' };
      }

      this.deps.events.applyEventEffect(s, choice.effect, this.config, this.cardMap, this.getHelpers());
      s.currentEvent = Object.assign({}, s.currentEvent, { chosenId: choiceId });
      this.enterDrawAndDecisionPhase();
      this.refreshValuation();
      return { ok: true };
    }

    enterDrawAndDecisionPhase() {
      const s = this.state;
      const rules = this.config.rules;
      const pAgg = this.deps.finance.getProtocolAggregates(s, this.cardMap);

      // Phase 2: Passive protocol updates & R&D progression
      if (pAgg.monthlyBrand) {
        s.brand = Number((s.brand + pAgg.monthlyBrand).toFixed(2));
      }
      if (pAgg.monthlyCustomers) {
        s.customers += pAgg.monthlyCustomers;
      }

      // Advance R&D queue naturally at start of each month (after Turn 1)
      if (s.turn > 1 && s.devQueue.length > 0) {
        this.advanceDevProjects(1, 0);
      }

      // Refresh AP (apply any burnout penalty from previous turn + event bonus)
      const baseAp = rules.baseApPerTurn - (s.nextTurnApPenalty || 0) + (s.turnMods.eventApBonus || 0);
      s.ap = Math.max(1, baseAp);
      s.nextTurnApPenalty = 0;

      // Draw hand
      this.drawCards(rules.baseHandSize, false);
      s.phase = 'decision';
    }

    drawCards(count, isExtra) {
      const s = this.state;
      const rules = this.config.rules;
      let toDraw = Math.max(0, count);
      if (isExtra) {
        const remainingAllowance = Math.max(0, rules.maxExtraDrawsPerTurn - (s.turnStats.extraDrawsGained || 0));
        toDraw = Math.min(toDraw, remainingAllowance);
      }

      let drawn = 0;
      for (let i = 0; i < toDraw; i++) {
        if (s.hand.length >= rules.maxHandSize) break;
        if (s.drawPile.length === 0) {
          if (s.discardPile.length === 0) break;
          s.drawPile = this.rng.shuffle(s.discardPile);
          s.discardPile = [];
        }
        const card = s.drawPile.pop();
        if (card) {
          s.hand.push(card);
          drawn += 1;
          if (isExtra) s.turnStats.extraDrawsGained += 1;
        }
      }
      return drawn;
    }

    grantBonusAp(amount) {
      const s = this.state;
      const rules = this.config.rules;
      const allowed = Math.max(0, rules.maxApBonusPerTurn - (s.turnStats.apBonusGained || 0));
      const gain = Math.min(Math.max(0, amount), allowed);
      if (gain > 0) {
        s.ap += gain;
        s.turnStats.apBonusGained += gain;
      }
      return gain;
    }

    addTroubleCard(troubleId, fromEvent) {
      const s = this.state;
      if (!this.cardMap[troubleId]) return false;
      const pAgg = this.deps.finance.getProtocolAggregates(s, this.cardMap);
      if (!fromEvent && pAgg.troubleMitigation > 0 && this.rng.chance(pAgg.troubleMitigation)) {
        return false;
      }
      s.discardPile.push({ uid: this.nextId('card'), cardId: troubleId });
      return true;
    }

    purgeTroublesFromHand(count) {
      let removed = 0;
      const nextHand = [];
      for (const c of this.state.hand) {
        const def = this.cardMap[c.cardId];
        if (removed < count && def && def.type === 'trouble') {
          removed += 1;
        } else {
          nextHand.push(c);
        }
      }
      this.state.hand = nextHand;
      return removed;
    }

    purgeTroublesFromPiles(count) {
      let rem = this.purgeTroublesFromHand(count);
      if (rem >= count) return rem;
      const nextDiscard = [];
      for (const c of this.state.discardPile) {
        const def = this.cardMap[c.cardId];
        if (rem < count && def && def.type === 'trouble') {
          rem += 1;
        } else {
          nextDiscard.push(c);
        }
      }
      this.state.discardPile = nextDiscard;
      return rem;
    }

    purgeSpecificCard(cardId, count) {
      let removed = 0;
      const filterPile = (pile) =>
        pile.filter((c) => {
          if (removed < count && c.cardId === cardId) {
            removed += 1;
            return false;
          }
          return true;
        });
      this.state.hand = filterPile(this.state.hand);
      this.state.discardPile = filterPile(this.state.discardPile);
      this.state.drawPile = filterPile(this.state.drawPile);
      return removed;
    }

    compressDeckCard(targetUid, selfUid) {
      const s = this.state;
      // If explicit targetUid supplied, remove it from hand or discard
      if (targetUid && targetUid !== selfUid) {
        const hi = s.hand.findIndex((c) => c.uid === targetUid);
        if (hi >= 0) {
          s.hand.splice(hi, 1);
          return true;
        }
        const di = s.discardPile.findIndex((c) => c.uid === targetUid);
        if (di >= 0) {
          s.discardPile.splice(di, 1);
          return true;
        }
      }
      // Fallback auto-pick: prioritize Trouble cards, then starter basic cards
      const pickFrom = (pile) => {
        let idx = pile.findIndex((c) => c.uid !== selfUid && this.cardMap[c.cardId]?.type === 'trouble');
        if (idx >= 0) {
          pile.splice(idx, 1);
          return true;
        }
        idx = pile.findIndex((c) => c.uid !== selfUid && this.cardMap[c.cardId]?.rarity === 'common');
        if (idx >= 0) {
          pile.splice(idx, 1);
          return true;
        }
        idx = pile.findIndex((c) => c.uid !== selfUid);
        if (idx >= 0) {
          pile.splice(idx, 1);
          return true;
        }
        return false;
      };
      return pickFrom(s.hand) || pickFrom(s.discardPile);
    }

    advanceDevProjects(turns, qualityBonus) {
      const s = this.state;
      const remaining = [];
      for (const proj of s.devQueue) {
        proj.turnsRemaining -= turns;
        if (qualityBonus) {
          proj.qualityMultiplier = Number((proj.qualityMultiplier + qualityBonus).toFixed(3));
        }
        if (proj.turnsRemaining <= 0) {
          this.launchDevProject(proj);
        } else {
          remaining.push(proj);
        }
      }
      s.devQueue = remaining;
    }

    launchDevProject(proj) {
      const s = this.state;
      const catDef = this.productsCatalog.find((p) => p.id === proj.productId) || this.productsCatalog[0];
      const inst = this.deps.effects.createProductInstance(
        catDef,
        'rd',
        proj.qualityMultiplier,
        proj.lifespanBonus,
        catDef.unitCostRd,
        0,
        (prefix) => this.nextId(prefix)
      );
      if (s.products.length >= this.config.rules.maxActiveProducts) {
        // Replace lowest-lifespan or lowest-tier product
        s.products.sort((a, b) => a.remainingLifespan - b.remainingLifespan);
        s.products.shift();
      }
      s.products.push(inst);
    }

    canPlayCard(cardUid) {
      const card = this.state.hand.find((c) => c.uid === cardUid);
      if (!card) return { ok: false, reason: 'not_in_hand' };
      return this.deps.effects.canPlayCard(this.state, card, this.config, this.cardMap, this.productsCatalog);
    }

    getCardCashCost(cardDef) {
      return this.deps.effects.computeEffectiveCardCashCost(
        cardDef,
        this.state,
        this.config,
        this.cardMap,
        this.productsCatalog
      );
    }

    playCard(cardUid, options) {
      const s = this.state;
      const idx = s.hand.findIndex((c) => c.uid === cardUid);
      if (idx < 0) return { ok: false, reason: 'not_in_hand' };
      const cardInstance = s.hand[idx];
      const check = this.deps.effects.canPlayCard(s, cardInstance, this.config, this.cardMap, this.productsCatalog);
      if (!check.ok) return check;

      const def = this.cardMap[cardInstance.cardId];
      // Remove from hand before resolving (prevents self-discard/self-target glitches)
      s.hand.splice(idx, 1);

      const res = this.deps.effects.resolveCardEffect(s, cardInstance, def, options || {}, {
        config: this.config,
        cardMap: this.cardMap,
        productsCatalog: this.productsCatalog,
        rng: this.rng,
        helpers: this.getHelpers()
      });

      if (res.destination === 'discard') {
        s.discardPile.push(cardInstance);
      } else if (res.destination === 'exhaust') {
        s.exhaustPile.push(cardInstance);
      }
      // protocol & purge do not re-enter draw/discard piles

      s.turnStats.cardsPlayed += 1;
      s.turnStats.playedCardIds.push(def.id);
      s.cardPlayCounts[def.id] = (s.cardPlayCounts[def.id] || 0) + 1;

      this.refreshValuation();
      return { ok: true, destination: res.destination, log: res.logEntry };
    }

    setProductPrice(instanceId, priceModifier) {
      const s = this.state;
      if (s.phase !== 'decision') return { ok: false, reason: 'wrong_phase' };
      const prod = s.products.find((p) => p.instanceId === instanceId);
      if (!prod) return { ok: false, reason: 'not_found' };
      if (!this.config.priceOptions.includes(priceModifier)) {
        return { ok: false, reason: 'invalid_price' };
      }
      prod.priceModifier = priceModifier;
      return { ok: true };
    }

    discontinueProduct(instanceId) {
      const s = this.state;
      if (s.phase !== 'decision' && s.phase !== 'crisis') return { ok: false, reason: 'wrong_phase' };
      const idx = s.products.findIndex((p) => p.instanceId === instanceId);
      if (idx < 0) return { ok: false, reason: 'not_found' };
      const prod = s.products[idx];
      let recovered = 0;
      if (prod.model === 'wholesale' && prod.stock > 0) {
        recovered = Math.round(prod.stock * prod.unitCost * this.config.economy.liquidationRecoveryRate);
        s.cash += recovered;
        s.turnStats.otherCashGain += recovered;
      }
      s.products.splice(idx, 1);
      this.refreshValuation();
      return { ok: true, recovered };
    }

    retireProtocol(instanceId) {
      const s = this.state;
      if (s.phase !== 'decision' && s.phase !== 'crisis') return { ok: false, reason: 'wrong_phase' };
      const idx = s.protocols.findIndex((p) => p.instanceId === instanceId);
      if (idx < 0) return { ok: false, reason: 'not_found' };
      s.protocols.splice(idx, 1);
      const rebate = 250000;
      s.cash += rebate;
      s.turnStats.otherCashGain += rebate;
      this.refreshValuation();
      return { ok: true, rebate };
    }

    useEmergencySpotAction() {
      const s = this.state;
      if (s.phase !== 'decision') return { ok: false, reason: 'wrong_phase' };
      const cost = this.config.economy.emergencySpotCost;
      if (s.ap < 1) return { ok: false, reason: 'not_enough_ap' };
      if (s.cash < cost) return { ok: false, reason: 'not_enough_cash' };

      s.ap -= 1;
      s.cash -= cost;
      const catDef = this.productsCatalog.find((p) => p.tier === 1) || this.productsCatalog[0];

      if (s.businessModel === 'wholesale') {
        s.turnStats.inventoryCashSpent += cost;
        const units = Math.max(40, Math.round(cost / catDef.unitCostWholesale));
        if (s.products.length > 0) {
          const t = s.products[0];
          const oldVal = t.stock * t.unitCost;
          t.stock += units;
          t.unitCost = Math.max(100, Math.round((oldVal + cost) / t.stock));
        } else {
          s.products.push(
            this.deps.effects.createProductInstance(catDef, 'wholesale', 0.92, -2, catDef.unitCostWholesale, units, (p) => this.nextId(p))
          );
        }
      } else {
        s.turnStats.opExSpent += cost;
        if (s.products.length >= this.config.rules.maxActiveProducts) {
          s.products.shift();
        }
        s.products.push(
          this.deps.effects.createProductInstance(catDef, 'rd', 0.9, -3, catDef.unitCostRd, 0, (p) => this.nextId(p))
        );
      }

      this.refreshValuation();
      return { ok: true };
    }

    takeEmergencyLoan(requestedAmount) {
      const s = this.state;
      if (s.phase !== 'decision' && s.phase !== 'crisis') return { ok: false, reason: 'wrong_phase' };
      const avail = this.deps.finance.computeAvailableCredit(s, this.config);
      if (avail <= 0) return { ok: false, reason: 'credit_limit' };

      let amount = requestedAmount;
      if (!amount) {
        if (s.phase === 'crisis' && s.cash < 0) {
          amount = Math.min(avail, Math.max(500000, Math.ceil((Math.abs(s.cash) + 400000) / 100000) * 100000));
        } else {
          amount = Math.min(avail, 1500000);
        }
      } else {
        amount = Math.min(avail, Math.max(100000, Math.round(amount)));
      }

      const prevDebt = s.debt;
      const prevEmergencyPortion = prevDebt * (s.emergencyDebtRatio || 0);
      s.cash += amount;
      s.debt += amount;
      s.emergencyDebtRatio = s.debt > 0 ? Math.min(1, (prevEmergencyPortion + amount) / s.debt) : 0;
      s.turnStats.debtBorrowed += amount;
      this.addTroubleCard('loan_repayment_notice', true);

      this.refreshValuation();
      this.checkCrisisResolved();
      return { ok: true, amount };
    }

    liquidateAssets() {
      const s = this.state;
      if (s.phase !== 'decision' && s.phase !== 'crisis') return { ok: false, reason: 'wrong_phase' };
      let raised = 0;

      // Liquidate 60% of wholesale stock first
      for (const prod of s.products) {
        if (prod.model === 'wholesale' && prod.stock > 10) {
          const sellUnits = Math.ceil(prod.stock * 0.6);
          const proceeds = Math.round(sellUnits * prod.unitCost * this.config.economy.liquidationRecoveryRate);
          prod.stock -= sellUnits;
          raised += proceeds;
        }
      }

      // If no wholesale stock raised enough, liquidate ops capacity rebate or brand-backed equipment
      if (raised === 0 && s.opsCapacity > 140) {
        const cut = Math.min(80, s.opsCapacity - 140);
        s.opsCapacity -= cut;
        raised += cut * 2500;
      }

      if (raised === 0 && s.protocols.length > 0) {
        s.protocols.pop();
        raised += 250000;
      }

      if (raised <= 0) return { ok: false, reason: 'nothing_to_liquidate' };

      s.cash += raised;
      s.turnStats.otherCashGain += raised;
      this.refreshValuation();
      this.checkCrisisResolved();
      return { ok: true, raised };
    }

    downsizeOperations() {
      const s = this.state;
      if (s.phase !== 'decision' && s.phase !== 'crisis') return { ok: false, reason: 'wrong_phase' };
      let raised = 0;

      if (s.opsCapacity > 140) {
        const cut = Math.min(80, s.opsCapacity - 140);
        s.opsCapacity -= cut;
        raised += cut * 2500;
      } else if (s.protocols.length > 0) {
        // Retire highest maintenance protocol
        let maxIdx = 0;
        let maxMaint = -1;
        s.protocols.forEach((p, idx) => {
          const m = this.cardMap[p.cardId]?.maintenanceCost || 0;
          if (m > maxMaint) {
            maxMaint = m;
            maxIdx = idx;
          }
        });
        s.protocols.splice(maxIdx, 1);
        raised += 250000;
      }

      if (raised <= 0) return { ok: false, reason: 'cannot_downsize' };

      s.cash += raised;
      s.turnStats.otherCashGain += raised;
      this.refreshValuation();
      this.checkCrisisResolved();
      return { ok: true, raised };
    }

    checkCrisisResolved() {
      const s = this.state;
      if (s.phase === 'crisis' && s.cash >= 0) {
        // Recovered from cash crisis! Re-check collapse or victory then go to settlement
        this.finalizePostSettlement();
      }
    }

    declareBankruptcy() {
      const s = this.state;
      if (s.phase !== 'crisis') return { ok: false, reason: 'wrong_phase' };
      s.phase = 'gameover';
      s.gameoverReason = 'bankruptcy';
      return { ok: true };
    }

    executeExitSale() {
      const s = this.state;
      if (s.phase !== 'decision') return { ok: false, reason: 'wrong_phase' };
      this.refreshValuation();
      if (s.valuation.netExitProceeds < this.config.rules.exitTargetNetProceeds) {
        return { ok: false, reason: 'exit_target_not_met' };
      }
      if (!s.endlessMode) {
        s.victoryRoute = 'exit';
        s.phase = 'victory';
        this.recordFirstClearIfNeeded('exit');
      }
      return { ok: true, netExitProceeds: s.valuation.netExitProceeds };
    }

    endDecisionPhase() {
      const s = this.state;
      if (s.phase !== 'decision') return { ok: false, reason: 'wrong_phase' };

      // Resolve Trouble cards left unplayed in hand
      const troubleCashLoss = this.deps.effects.resolveHeldTroubles(s, this.cardMap);

      // Phase 4: Sales
      const sales = this.deps.sales.simulateSalesPhase(s, this.config, this.cardMap, this.rng);

      // Deduct sold stock from wholesale products
      for (const item of sales.lineItems) {
        const prod = s.products.find((p) => p.instanceId === item.productInstanceId);
        if (prod && prod.model === 'wholesale') {
          prod.stock = Math.max(0, prod.stock - item.unitsSold);
        }
      }

      // Phase 5: Monthly Settlement (Fixed Costs, Storage, Interest, Lifespan expiry)
      const fixed = this.deps.finance.computeMonthlyFixedCosts(s, this.config, this.cardMap, sales.totalRevenue);
      const storageCost = this.deps.finance.computeStorageCost(s, this.config, this.cardMap);
      const interest = this.deps.finance.computeMonthlyInterest(s, this.config);

      // Product lifespan tick & inventory write-off for expired wholesale stock
      let inventoryWriteOff = 0;
      const survivingProducts = [];
      for (const prod of s.products) {
        prod.remainingLifespan -= 1;
        if (prod.remainingLifespan <= 0) {
          if (prod.model === 'wholesale' && prod.stock > 0) {
            inventoryWriteOff += prod.stock * prod.unitCost;
          }
        } else {
          survivingProducts.push(prod);
        }
      }
      s.products = survivingProducts;

      // Update Cash (EXACT cash flow — zero double counting!)
      const cashDeltaSettlement =
        sales.grossRevenue -
        sales.totalRdProductionCash -
        sales.logisticsCost -
        storageCost -
        fixed.totalFixedCost -
        interest -
        sales.returnLoss -
        troubleCashLoss;

      s.cash += cashDeltaSettlement;

      // Exact Accrual Monthly Profit
      const monthlyProfit =
        sales.totalRevenue -
        sales.totalCogs -
        sales.logisticsCost -
        storageCost -
        s.turnStats.opExSpent -
        fixed.totalFixedCost -
        interest -
        sales.returnLoss -
        troubleCashLoss -
        inventoryWriteOff;

      // Update Customer Base (churn mitigated by CRM + new customers from units sold)
      const pAgg = this.deps.finance.getProtocolAggregates(s, this.cardMap);
      const effectiveDecay = this.config.economy.customerNaturalDecay * (1 - pAgg.customerDecayCut);
      const newCustFromSales = Math.round(sales.totalUnitsSold / this.config.economy.customerAcquisitionDivisor);
      s.customers = Math.max(0, Math.round(s.customers * (1 - effectiveDecay) + newCustFromSales));

      // Operational strain check -> possible Trouble card
      if (sales.capacityOverflowRatio > this.config.economy.troubleStrainThreshold) {
        const strainChance = Math.min(0.65, this.config.economy.troubleBaseSpawnChance + (sales.capacityOverflowRatio - 1.15) * 0.35);
        if (this.rng.chance(strainChance)) {
          this.addTroubleCard(s.turnMods.viralActive ? 'customer_complaint' : 'admin_overhead', false);
        }
      }

      // Overstock trouble check for wholesale with excessive aging stock
      if (s.businessModel === 'wholesale') {
        const totalStock = s.products.reduce((sum, p) => sum + (p.stock || 0), 0);
        if (totalStock > Math.max(500, sales.opsCap * 2.5) && this.rng.chance(0.25)) {
          this.addTroubleCard('overstock', false);
        }
      }

      // Discard remaining hand
      while (s.hand.length > 0) {
        s.discardPile.push(s.hand.pop());
      }

      // Record histories
      s.lastMonthlyRevenue = sales.totalRevenue;
      s.lastMonthlyProfit = monthlyProfit;
      s.cumulativeRevenue += sales.totalRevenue;
      s.revenueHistory.push(sales.totalRevenue);
      s.profitHistory.push(monthlyProfit);

      this.refreshValuation();
      const rolling12 = this.deps.finance.computeRolling12Revenue(s);

      const settlement = {
        turn: s.turn,
        revenue: sales.totalRevenue,
        grossRevenue: sales.grossRevenue,
        extraRevenue: sales.extraRevenue,
        cogs: sales.totalCogs,
        rdProductionCash: sales.totalRdProductionCash,
        logisticsCost: sales.logisticsCost,
        storageCost,
        opExSpent: s.turnStats.opExSpent,
        fixedCost: fixed.totalFixedCost,
        baseOverhead: fixed.baseOverhead,
        protocolMaintenance: fixed.protocolMaintenance,
        interest,
        returnLoss: sales.returnLoss,
        troubleCashLoss,
        inventoryWriteOff,
        profit: monthlyProfit,
        cashEnd: s.cash,
        unitsSold: sales.totalUnitsSold,
        opsCap: sales.opsCap,
        rolling12Revenue: rolling12,
        enterpriseValue: s.valuation.enterpriseValue,
        netExitProceeds: s.valuation.netExitProceeds,
        brand: s.brand,
        customers: s.customers,
        debt: s.debt,
        eventId: s.currentEvent ? s.currentEvent.id : null
      };

      s.lastSettlement = settlement;
      s.history.push(settlement);

      // Check cash crisis first
      if (s.cash < 0) {
        s.crisisCount += 1;
        const availCredit = this.deps.finance.computeAvailableCredit(s, this.config);
        const liq = this.deps.finance.computeLiquidatableValue(s, this.config);
        if (availCredit + liq.total >= Math.abs(s.cash)) {
          s.phase = 'crisis';
          return { ok: true, settlement, phase: 'crisis' };
        } else {
          s.phase = 'gameover';
          s.gameoverReason = 'bankruptcy';
          return { ok: true, settlement, phase: 'gameover' };
        }
      }

      this.finalizePostSettlement();
      return { ok: true, settlement, phase: s.phase };
    }

    finalizePostSettlement() {
      const s = this.state;
      this.refreshValuation();

      // Check operational collapse (no products, no devQueue, and unable to afford spot/procurement even with credit)
      const minCost = this.config.economy.emergencySpotCost;
      const availCredit = this.deps.finance.computeAvailableCredit(s, this.config);
      const liq = this.deps.finance.computeLiquidatableValue(s, this.config);
      if (s.products.length === 0 && s.devQueue.length === 0 && (s.cash + availCredit + liq.total) < minCost) {
        s.phase = 'gameover';
        s.gameoverReason = 'collapse';
        return;
      }

      // Check CEO Victory (unless already in Endless mode)
      const rolling12 = this.deps.finance.computeRolling12Revenue(s);
      if (!s.endlessMode && rolling12 >= this.config.rules.ceoTargetRolling12Revenue) {
        s.victoryRoute = 'ceo';
        s.phase = 'victory';
        this.recordFirstClearIfNeeded('ceo');
        return;
      }

      // Turn cap safeguard (prevents infinite stalled runs in sims / extreme cases)
      if (!s.endlessMode && s.turn >= this.config.rules.maxTurnLimit) {
        s.phase = 'gameover';
        s.gameoverReason = 'stagnation';
        return;
      }

      s.phase = 'settlement';
    }

    recordFirstClearIfNeeded(route) {
      const s = this.state;
      if (s.firstClearRecord) return;
      s.firstClearRecord = {
        seed: s.seed,
        businessModel: s.businessModel,
        victoryRoute: route,
        turn: s.turn,
        rolling12Revenue: this.deps.finance.computeRolling12Revenue(s),
        enterpriseValue: s.valuation.enterpriseValue,
        netExitProceeds: s.valuation.netExitProceeds,
        cash: s.cash,
        debt: s.debt,
        brand: s.brand,
        customers: s.customers,
        cleared: true
      };
    }

    enterEndlessMode() {
      const s = this.state;
      if (s.phase !== 'victory') return { ok: false, reason: 'wrong_phase' };
      s.endlessMode = true;
      if (s.lastSettlement) {
        s.phase = 'settlement';
        this.proceedToReward();
      } else {
        s.phase = 'decision';
      }
      return { ok: true };
    }

    proceedToReward() {
      const s = this.state;
      if (s.phase !== 'settlement') return { ok: false, reason: 'wrong_phase' };
      s.rewardOptions = this.generateRewardChoices();
      s.phase = 'reward';
      return { ok: true, rewardOptions: s.rewardOptions };
    }

    generateRewardChoices() {
      const s = this.state;
      const stage = s.turn <= 8 ? 'early' : s.turn <= 20 ? 'mid' : 'late';
      const weights = this.config.rarityWeights[stage];

      const eligible = this.data.cards.cards.filter((c) => {
        if (c.type === 'trouble') return false;
        if (c.modelScope !== 'both' && c.modelScope !== s.businessModel) return false;
        // Avoid offering unique protocol already maxed out
        if (c.type === 'protocol') {
          const owned = s.protocols.filter((p) => p.cardId === c.id).length;
          if (owned >= (c.maxStacks || 1)) return false;
        }
        return true;
      });

      const chosen = [];
      const chosenIds = new Set();
      const count = this.config.rules.rewardChoices;

      for (let i = 0; i < count; i++) {
        const remaining = eligible.filter((c) => !chosenIds.has(c.id));
        if (remaining.length === 0) break;

        // Roll rarity first
        const raritiesPresent = Array.from(new Set(remaining.map((c) => c.rarity)));
        const rarity = this.rng.pickWeighted(raritiesPresent, (r) => weights[r] || 0.2);
        const pool = remaining.filter((c) => c.rarity === rarity);
        const pick = this.rng.pick(pool.length > 0 ? pool : remaining);
        chosen.push(pick.id);
        chosenIds.add(pick.id);
      }

      return chosen;
    }

    pickRewardCard(cardId) {
      const s = this.state;
      if (s.phase !== 'reward') return { ok: false, reason: 'wrong_phase' };
      if (!s.rewardOptions.includes(cardId)) return { ok: false, reason: 'invalid_reward' };

      s.discardPile.push({ uid: this.nextId('card'), cardId });
      s.cardAcquireCounts[cardId] = (s.cardAcquireCounts[cardId] || 0) + 1;
      s.turn += 1;
      this.beginTurn();
      return { ok: true };
    }

    skipReward() {
      const s = this.state;
      if (s.phase !== 'reward') return { ok: false, reason: 'wrong_phase' };
      s.turn += 1;
      this.beginTurn();
      return { ok: true };
    }

    refreshValuation() {
      this.state.valuation = this.deps.valuation.computeValuation(this.state, this.config, this.cardMap);
      return this.state.valuation;
    }

    getForecast() {
      return this.deps.sales.forecastCurrentMonth(this.state, this.config, this.cardMap);
    }

    getRolling12Revenue() {
      return this.deps.finance.computeRolling12Revenue(this.state);
    }

    getEffectiveOpsCapacity() {
      return this.deps.finance.computeEffectiveOpsCapacity(this.state, this.cardMap);
    }

    getAvailableCredit() {
      return this.deps.finance.computeAvailableCredit(this.state, this.config);
    }

    getAllDeckCards() {
      return [...this.state.drawPile, ...this.state.hand, ...this.state.discardPile];
    }

    serialize() {
      return {
        state: JSON.parse(JSON.stringify(this.state)),
        rng: this.rng.serialize()
      };
    }

    loadSerialized(payload) {
      const { SeededRNG } = this.deps.rngMod;
      this.state = JSON.parse(JSON.stringify(payload.state));
      this.rng = SeededRNG.deserialize(payload.rng);
      this.refreshValuation();
    }
  }

  const exported = { GameEngine };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.engine = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
