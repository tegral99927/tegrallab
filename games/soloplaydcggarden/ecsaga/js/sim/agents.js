(function (root) {
  'use strict';

  function getDeps() {
    if (typeof module !== 'undefined' && module.exports) {
      return {
        finance: require('../core/finance'),
        sales: require('../core/sales')
      };
    }
    return {
      finance: root.ECSaga.finance,
      sales: root.ECSaga.sales
    };
  }

  function resolveCrisisCommon(engine, mode) {
    let guard = 0;
    while (engine.state.phase === 'crisis' && guard < 12) {
      guard += 1;
      if (mode === 'random') {
        const actions = [
          () => engine.takeEmergencyLoan(),
          () => engine.liquidateAssets(),
          () => engine.downsizeOperations()
        ];
        const act = actions[Math.floor(engine.rng.next() * actions.length)];
        const res = act();
        if (!res.ok) {
          if (!engine.takeEmergencyLoan().ok && !engine.liquidateAssets().ok && !engine.downsizeOperations().ok) {
            engine.declareBankruptcy();
            break;
          }
        }
      } else {
        // Prefer liquidation/downsize if debt is already heavy, else loan to preserve assets
        const s = engine.state;
        const availCredit = engine.getAvailableCredit();
        if (s.debt < 4000000 && availCredit >= Math.abs(s.cash)) {
          const r = engine.takeEmergencyLoan();
          if (r.ok) continue;
        }
        if (engine.liquidateAssets().ok) continue;
        if (engine.takeEmergencyLoan().ok) continue;
        if (engine.downsizeOperations().ok) continue;
        engine.declareBankruptcy();
        break;
      }
    }
  }

  // 1. Random Agent
  const randomAgent = {
    name: 'random',
    chooseEvent(engine) {
      const choices = (engine.state.currentEvent.choices || []).filter(
        (c) => !c.requiresCash || engine.state.cash >= c.requiresCash
      );
      const pick = engine.rng.pick(choices) || engine.state.currentEvent.choices[0];
      engine.chooseEventOption(pick.id);
    },
    playDecisionPhase(engine) {
      if (engine.state.valuation.netExitProceeds >= engine.config.rules.exitTargetNetProceeds && engine.rng.chance(0.5)) {
        engine.executeExitSale();
        return;
      }
      // Randomly adjust one product price occasionally
      if (engine.state.products.length > 0 && engine.rng.chance(0.25)) {
        const p = engine.rng.pick(engine.state.products);
        const mod = engine.rng.pick(engine.config.priceOptions);
        engine.setProductPrice(p.instanceId, mod);
      }

      let guard = 0;
      while (engine.state.phase === 'decision' && engine.state.ap > 0 && guard < 15) {
        guard += 1;
        const playable = engine.state.hand.filter((c) => engine.canPlayCard(c.uid).ok);
        if (playable.length === 0) break;
        if (engine.rng.chance(0.15)) break;
        const card = engine.rng.pick(playable);
        engine.playCard(card.uid);
      }
    },
    resolveCrisis(engine) {
      resolveCrisisCommon(engine, 'random');
    },
    chooseReward(engine) {
      const opts = engine.state.rewardOptions || [];
      if (opts.length === 0 || engine.rng.chance(0.25)) {
        engine.skipReward();
      } else {
        engine.pickRewardCard(engine.rng.pick(opts));
      }
    }
  };

  // 2. Beginner Agent (chases simple revenue & ads without strict cash/ops/debt discipline)
  const beginnerAgent = {
    name: 'beginner',
    chooseEvent(engine) {
      const choices = engine.state.currentEvent.choices || [];
      const affordable = choices.filter((c) => !c.requiresCash || engine.state.cash >= c.requiresCash);
      // Beginner eagerly takes demand/cash offers
      const sorted = affordable.slice().sort((a, b) => {
        const score = (c) =>
          (c.effect.demandPct || 0) * 100 +
          (c.effect.cashDelta || 0) / 100000 +
          (c.effect.customerGain || 0) * 0.2;
        return score(b) - score(a);
      });
      engine.chooseEventOption((sorted[0] || choices[0]).id);
    },
    playDecisionPhase(engine) {
      const s = engine.state;
      if (s.valuation.netExitProceeds >= engine.config.rules.exitTargetNetProceeds) {
        engine.executeExitSale();
        return;
      }

      // Beginner plays at standard price (occasionally discounts aging wholesale stock)
      for (const prod of s.products) {
        if (prod.model === 'wholesale' && prod.remainingLifespan <= 2) {
          engine.setProductPrice(prod.instanceId, -0.1);
        } else {
          engine.setProductPrice(prod.instanceId, 0);
        }
      }

      let guard = 0;
      while (s.phase === 'decision' && s.ap > 0 && guard < 15) {
        guard += 1;
        const playable = s.hand
          .map((c) => ({ card: c, def: engine.cardMap[c.cardId], check: engine.canPlayCard(c.uid) }))
          .filter((x) => x.check.ok);

        if (playable.length === 0) {
          if (s.products.length === 0 && s.devQueue.length === 0 && s.ap >= 1 && s.cash >= engine.config.economy.emergencySpotCost) {
            engine.useEmergencySpotAction();
            continue;
          }
          break;
        }

        // Beginner prioritizes supply & marketing/sales, keeps visible fixed-cost reserve, ignores ops/deck bloat/troubles
        const fcB = engine.getForecast();
        const basicBuffer = Math.max(650000, Math.round(fcB.fixedCost * 1.15));
        const priority = (x) => {
          const d = x.def;
          const cost = x.check.cashCost || 0;
          if (cost > 0 && s.cash - cost < basicBuffer && !(s.products.length === 0 && (d.category === 'rd' || d.category === 'procurement'))) return 5;
          if (d.category === 'rd') return s.products.length < 2 && s.devQueue.length === 0 ? 95 : 58;
          if (d.category === 'procurement') return s.products.length < 3 ? 95 : 70;
          if (d.category === 'marketing') return 88;
          if (d.category === 'sales') return 84;
          if (d.category === 'special') return 78;
          if (d.type === 'protocol') return s.cash - cost > basicBuffer ? 68 : 8;
          if (d.category === 'research') return 58;
          if (d.category === 'operations') return d.id === 'ops_expansion' ? 62 : 42;
          if (d.category === 'finance') return d.id === 'emergency_funding' ? 12 : 35;
          return 15; // trouble
        };

        playable.sort((a, b) => priority(b) - priority(a));
        const best = playable[0];
        if (priority(best) < 15) break;
        engine.playCard(best.card.uid);
      }
    },
    resolveCrisis(engine) {
      resolveCrisisCommon(engine, 'beginner');
    },
    chooseReward(engine) {
      const opts = engine.state.rewardOptions || [];
      if (opts.length === 0) {
        engine.skipReward();
        return;
      }
      // Beginner almost always grabs a card (bloats deck) preferring marketing/rare
      const scored = opts.map((id) => {
        const d = engine.cardMap[id];
        let sc = d.rarity === 'rare' ? 30 : d.rarity === 'uncommon' ? 18 : 10;
        if (d.category === 'marketing' || d.category === 'sales') sc += 20;
        if (d.type === 'protocol') sc += 15;
        return { id, sc };
      });
      scored.sort((a, b) => b.sc - a.sc);
      engine.pickRewardCard(scored[0].id);
    }
  };

  // 3. Standard Agent (balanced liquidity, supply, margin, ops, deck discipline)
  const standardAgent = {
    name: 'standard',
    chooseEvent(engine) {
      const s = engine.state;
      const choices = engine.state.currentEvent.choices || [];
      const affordable = choices.filter((c) => !c.requiresCash || s.cash >= c.requiresCash);

      const scoreChoice = (c) => {
        const e = c.effect || {};
        let sc = 0;
        const cashAfter = s.cash + (e.cashDelta || 0);
        if (e.cashDelta < 0 && cashAfter < 900000) sc -= 80;
        if (e.cashDelta > 0 && s.cash < 1500000) sc += 30;
        if (e.debtDelta > 0) sc -= (e.debtDelta / 100000) * 1.4;
        if (e.brandGain) sc += e.brandGain * 9;
        if (e.customerGain) sc += e.customerGain * 0.16;
        if (e.demandPct) sc += e.demandPct * 55;
        if (e.marginBonus) sc += e.marginBonus * 140;
        if (e.opsPermanentGain) sc += e.opsPermanentGain * 0.25;
        if (e.insightGain) sc += e.insightGain * 14;
        if (e.fixedCostDelta < 0) sc += Math.abs(e.fixedCostDelta) * 45;
        if (e.purgeTrouble) {
          const troubles = engine.getAllDeckCards().filter((x) => engine.cardMap[x.cardId]?.type === 'trouble').length;
          sc += troubles > 0 ? 35 : 5;
        }
        if (e.troubleId) sc -= 18;
        if (e.apBonus) sc += 18;
        return sc;
      };

      const sorted = affordable.slice().sort((a, b) => scoreChoice(b) - scoreChoice(a));
      engine.chooseEventOption((sorted[0] || choices[0]).id);
    },
    playDecisionPhase(engine) {
      const s = engine.state;
      const { finance } = getDeps();

      if (s.valuation.netExitProceeds >= engine.config.rules.exitTargetNetProceeds) {
        engine.executeExitSale();
        return;
      }

      // Sensible price adjustment based on brand and ops load
      const fc0 = engine.getForecast();
      for (const prod of s.products) {
        let desiredMod = 0;
        if (fc0.desiredUnits > fc0.opsCap * 1.15) {
          desiredMod = s.brand >= 35 ? 0.2 : 0.1;
        } else if (s.brand >= 45) {
          desiredMod = 0.1;
        } else if (prod.model === 'wholesale' && prod.remainingLifespan <= 2 && prod.stock > 50) {
          desiredMod = -0.1;
        }
        engine.setProductPrice(prod.instanceId, desiredMod);
      }

      let guard = 0;
      while (s.phase === 'decision' && s.ap > 0 && guard < 18) {
        guard += 1;
        const fc = engine.getForecast();
        const fixedEst = finance.computeMonthlyFixedCosts(s, engine.config, engine.cardMap, fc.revenue).totalFixedCost;
        const cashFloor = Math.max(600000, Math.round(fixedEst * 0.9 + fc.interest));
        const opsOverflow = fc.desiredUnits > fc.opsCap * 1.05;
        const needProduct = s.products.length < (s.turn >= 8 ? 3 : 2) && s.devQueue.length === 0;
        const lowWholesaleStock =
          s.businessModel === 'wholesale' &&
          s.products.some((p) => (p.stock || 0) < Math.max(45, p.baseDemand * 0.85));

        const playable = s.hand
          .map((c) => ({ card: c, def: engine.cardMap[c.cardId], check: engine.canPlayCard(c.uid) }))
          .filter((x) => x.check.ok);

        if (playable.length === 0) {
          if (s.products.length === 0 && s.devQueue.length === 0 && s.ap >= 1 && s.cash >= engine.config.economy.emergencySpotCost) {
            engine.useEmergencySpotAction();
            continue;
          }
          break;
        }

        const scorePlay = (x) => {
          const d = x.def;
          const cost = x.check.cashCost || 0;
          const cashLeft = s.cash - cost;
          let sc = 0;

          // Cash safety discipline
          if (cost > 0 && cashLeft < cashFloor && d.category !== 'rd' && d.category !== 'procurement' && d.type !== 'trouble') {
            sc -= 60;
          }

          if (d.type === 'trouble') {
            // Clear nasty troubles if affordable
            if (d.id === 'burnout' || d.id === 'system_outage' || d.id === 'customer_complaint') return 72;
            return cashLeft >= 400000 ? 52 : 10;
          }

          if (d.id === 'ai_assist' || d.id === 'overclock') return 95;
          if (d.id === 'market_research' || d.id === 'market_scan' || d.id === 'customer_survey') {
            return (s.marketInsight || 0) === 0 ? 84 : 58;
          }
          if (d.id === 'competitor_analysis') {
            return (s.turnMods.eventDemandPct || 0) < 0 ? 92 : 52;
          }

          if (d.type === 'protocol') {
            if (cashLeft < cashFloor * 1.15) return -30;
            if (opsOverflow && (d.id === 'autonomous_logistics_ai' || d.id === 'drone_delivery_net')) return 94;
            if (d.id === 'lean_operations' || d.id === 'auto_price_opt' || d.id === 'distributed_supply') return 82;
            if (d.id === 'brand_ecosystem' || d.id === 'crm_system' || d.id === 'auto_ad_engine') return 78;
            return 68;
          }

          if (d.category === 'rd') {
            if (d.id === 'rapid_prototyping' && s.devQueue.length > 0) return 90;
            if (d.id === 'product_iteration' && s.products.length > 0) return 76;
            if (needProduct || s.products.length < 4) return 86 - (cashLeft < 300000 ? 35 : 0);
            return 45;
          }

          if (d.category === 'procurement') {
            if (s.products.length === 0 || lowWholesaleStock) return 92;
            if (s.products.length < 4 && cashLeft > cashFloor) return 74;
            return 35;
          }

          if (d.id === 'ops_expansion') {
            return opsOverflow ? 92 : (fc.desiredUnits > fc.opsCap * 0.85 ? 72 : 30);
          }
          if (d.id === 'restructuring') {
            const deckSize = engine.getAllDeckCards().length;
            const troubles = engine.getAllDeckCards().filter((c) => engine.cardMap[c.cardId]?.type === 'trouble').length;
            return troubles > 0 ? 85 : (deckSize > 11 ? 66 : 25);
          }
          if (d.id === 'customer_support') {
            const handTroubles = s.hand.filter((c) => engine.cardMap[c.cardId]?.type === 'trouble').length;
            return handTroubles > 0 ? 88 : 56;
          }
          if (d.id === 'cost_reduction' || d.id === 'cashflow_hedge') {
            return fixedEst > 900000 ? 68 : 44;
          }
          if (d.id === 'debt_repayment') {
            return s.debt > 0 && s.cash > cashFloor * 1.4 ? 78 : (s.debt === 0 ? 55 : 5);
          }
          if (d.id === 'investor_pitch') return 86;
          if (d.id === 'emergency_funding') {
            return s.cash < cashFloor ? 75 : -40;
          }
          if (d.id === 'b2b_direct_deal') return s.products.length > 0 ? 84 : -20;
          if (d.id === 'dynamic_pricing' || d.id === 'brand_showcase' || d.id === 'subscription_bundle') {
            return opsOverflow && d.id === 'dynamic_pricing' ? 88 : 74;
          }
          if (d.category === 'marketing') {
            if (opsOverflow) return 22;
            return s.products.length > 0 ? 66 : 15;
          }
          if (d.id === 'clearance_sale') {
            const hasOverstock = s.hand.some((c) => c.cardId === 'overstock');
            return hasOverstock ? 82 : 20;
          }
          return 40 + sc;
        };

        playable.sort((a, b) => scorePlay(b) - scorePlay(a));
        const best = playable[0];
        if (scorePlay(best) < 12) break;
        engine.playCard(best.card.uid);
      }
    },
    resolveCrisis(engine) {
      resolveCrisisCommon(engine, 'standard');
    },
    chooseReward(engine) {
      const s = engine.state;
      const opts = s.rewardOptions || [];
      if (opts.length === 0) {
        engine.skipReward();
        return;
      }
      const deckSize = engine.getAllDeckCards().length;

      const scoreReward = (id) => {
        const d = engine.cardMap[id];
        let sc = 0;
        if (d.type === 'protocol') {
          sc = s.protocols.length < 4 ? 78 : 30;
          if (['auto_price_opt', 'lean_operations', 'autonomous_logistics_ai', 'brand_ecosystem', 'distributed_supply', 'crm_system'].includes(id)) {
            sc += 16;
          }
          return sc;
        }
        if (['ai_assist', 'dynamic_pricing', 'ops_expansion', 'restructuring', 'b2b_direct_deal', 'investor_pitch'].includes(id)) {
          sc = 74;
        } else if (['nextgen_rd', 'product_iteration', 'rapid_prototyping', 'exclusive_lot', 'just_in_time', 'prime_supplier', 'bulk_order'].includes(id)) {
          sc = 72;
        } else if (['brand_showcase', 'targeted_ads', 'subscription_bundle', 'customer_survey', 'cashflow_hedge'].includes(id)) {
          sc = 64;
        } else if (id === 'emergency_funding' || id === 'underground_wholesale') {
          sc = 22;
        } else {
          sc = 42;
        }
        // Deck compression discipline: raise threshold as deck gets bigger
        if (deckSize >= 15) sc -= 18;
        if (deckSize >= 19) sc -= 20;
        return sc;
      };

      const ranked = opts.map((id) => ({ id, sc: scoreReward(id) })).sort((a, b) => b.sc - a.sc);
      if (ranked[0].sc < 46) {
        engine.skipReward();
      } else {
        engine.pickRewardCard(ranked[0].id);
      }
    }
  };

  // 4. Expert Agent (forecasts multi-turn ROI, optimizes pricing per product, synergies, strict deck compression, EXIT vs CEO focus)
  const expertAgent = {
    name: 'expert',
    chooseEvent(engine) {
      const s = engine.state;
      const choices = engine.state.currentEvent.choices || [];
      const affordable = choices.filter((c) => !c.requiresCash || s.cash >= c.requiresCash);
      const fc = engine.getForecast();

      const scoreChoice = (c) => {
        const e = c.effect || {};
        let sc = 0;
        const cashAfter = s.cash + (e.cashDelta || 0);
        const safeFloor = Math.max(850000, fc.fixedCost * 1.15 + fc.interest);
        if (e.cashDelta < 0 && cashAfter < safeFloor) sc -= 120;
        if (e.cashDelta > 0) sc += (e.cashDelta / 100000) * (s.cash < safeFloor ? 4.5 : 1.5);
        if (e.debtDelta > 0) sc -= (e.debtDelta / 100000) * 2.2;
        if (e.brandGain) sc += e.brandGain * 14;
        if (e.customerGain) sc += e.customerGain * 0.22;
        if (e.demandPct) sc += e.demandPct * (fc.desiredUnits > fc.opsCap ? 15 : 70);
        if (e.marginBonus) sc += e.marginBonus * 210;
        if (e.opsPermanentGain) sc += e.opsPermanentGain * (fc.desiredUnits > fc.opsCap * 0.8 ? 0.55 : 0.25);
        if (e.insightGain) sc += e.insightGain * 22;
        if (e.fixedCostDelta < 0) sc += Math.abs(e.fixedCostDelta) * 55;
        if (e.logisticsCostDelta < 0) sc += Math.abs(e.logisticsCostDelta) * 40;
        if (e.purgeTrouble) {
          const troubles = engine.getAllDeckCards().filter((x) => engine.cardMap[x.cardId]?.type === 'trouble').length;
          sc += troubles * 32;
        }
        if (e.troubleId) sc -= 28;
        if (e.apBonus) sc += 26;
        return sc;
      };

      const sorted = affordable.slice().sort((a, b) => scoreChoice(b) - scoreChoice(a));
      engine.chooseEventOption((sorted[0] || choices[0]).id);
    },
    optimizePrices(engine) {
      const s = engine.state;
      if (s.products.length === 0) return;
      // Coordinate-ascent price optimization maximizing monthly profit (or revenue if close to CEO target)
      const nearCeo = engine.getRolling12Revenue() >= 700000000;
      for (const prod of s.products) {
        let bestMod = prod.priceModifier;
        let bestMetric = -Infinity;
        for (const opt of engine.config.priceOptions) {
          prod.priceModifier = opt;
          const fc = engine.getForecast();
          const metric = nearCeo
            ? fc.revenue + fc.estimatedProfit * 0.35
            : fc.estimatedProfit + fc.revenue * 0.08;
          if (metric > bestMetric) {
            bestMetric = metric;
            bestMod = opt;
          }
        }
        prod.priceModifier = bestMod;
      }
    },
    playDecisionPhase(engine) {
      const s = engine.state;
      const { finance } = getDeps();

      if (s.valuation.netExitProceeds >= engine.config.rules.exitTargetNetProceeds) {
        engine.executeExitSale();
        return;
      }

      // Proactive debt payoff check when flush with cash
      this.optimizePrices(engine);
      let guard = 0;
      while (s.phase === 'decision' && s.ap > 0 && guard < 22) {
        guard += 1;
        const fc = engine.getForecast();
        const fixedEst = finance.computeMonthlyFixedCosts(s, engine.config, engine.cardMap, fc.revenue).totalFixedCost;
        const safetyCash = Math.max(750000, Math.round(fixedEst * 1.1 + fc.interest + (s.businessModel === 'rd' ? 250000 : 400000)));
        const opsLoad = fc.desiredUnits / Math.max(1, fc.opsCap);
        const maxTier = s.turn >= 14 ? 3 : s.turn >= 5 ? 2 : 1;
        const hasTopTierProd = s.products.some((p) => p.tier >= maxTier);
        const needSupply =
          s.businessModel === 'wholesale'
            ? s.products.length < 3 || s.products.some((p) => p.stock < Math.max(60, p.baseDemand * 0.95))
            : (s.products.length + s.devQueue.length) < 4 || (!hasTopTierProd && s.devQueue.length === 0);

        const playable = s.hand
          .map((c) => ({ card: c, def: engine.cardMap[c.cardId], check: engine.canPlayCard(c.uid) }))
          .filter((x) => x.check.ok);

        if (playable.length === 0) {
          if (s.products.length === 0 && s.devQueue.length === 0 && s.ap >= 1 && s.cash >= engine.config.economy.emergencySpotCost) {
            engine.useEmergencySpotAction();
            continue;
          }
          break;
        }

        const scoreCard = (x) => {
          const d = x.def;
          const cost = x.check.cashCost || 0;
          const cashAfter = s.cash - cost;
          const isEssentialSupply = (d.category === 'rd' || d.category === 'procurement') && (s.products.length === 0 || needSupply);

          // Strict liquidity guard
          if (cost > 0 && cashAfter < safetyCash && !isEssentialSupply && d.id !== 'investor_pitch' && d.id !== 'b2b_direct_deal') {
            if (d.type !== 'trouble') return -50;
          }

          // Free AP / draw engines first
          if (d.id === 'ai_assist') return 110;
          if (d.id === 'overclock' && s.ap <= 1 && s.cash > safetyCash) return 96;
          if (d.id === 'cyber_pivot' && playable.length <= 2) return 85;

          // Insight before R&D / Procurement / Targeted Ads!
          if ((d.id === 'market_research' || d.id === 'market_scan' || d.id === 'customer_survey') && (s.marketInsight || 0) === 0) {
            return 104;
          }
          if (d.id === 'competitor_analysis' && (s.turnMods.eventDemandPct || 0) < 0) return 102;

          // Protocols with highest long-term compounding ROI
          if (d.type === 'protocol') {
            if (cashAfter < safetyCash) return -40;
            if (d.id === 'brand_ecosystem') return 100;
            if (d.id === 'auto_price_opt') return 98;
            if (d.id === 'autonomous_logistics_ai' && opsLoad > 0.75) return 99;
            if (d.id === 'distributed_supply') return 95;
            if (d.id === 'lean_operations') return 93;
            if (d.id === 'crm_system') return 90;
            if (d.id === 'drone_delivery_net' && opsLoad > 0.7) return 92;
            if (d.id === 'auto_ad_engine') return 88;
            if (d.id === 'ai_customer_support') return 86;
            if (d.id === 'smart_inventory') return s.businessModel === 'wholesale' ? 88 : 74;
            return 78;
          }

          // Clear high-impact troubles
          if (d.type === 'trouble') {
            if (['burnout', 'system_outage', 'customer_complaint', 'tech_debt'].includes(d.id)) return 86;
            return cashAfter > safetyCash ? 64 : 10;
          }

          // Deck compression
          if (d.id === 'restructuring') {
            const hasTrouble = engine.getAllDeckCards().some((c) => engine.cardMap[c.cardId]?.type === 'trouble');
            return hasTrouble ? 97 : (engine.getAllDeckCards().length > 10 ? 82 : 20);
          }

          // Non-debt financing & B2B
          if (d.id === 'investor_pitch') return 98;
          if (d.id === 'b2b_direct_deal' && s.products.length > 0) return 94;

          // Ops scaling BEFORE overflow hits
          if (d.id === 'ops_expansion') {
            return opsLoad > 0.85 ? 96 : (opsLoad > 0.65 ? 74 : 20);
          }

          // R&D pipeline
          if (d.category === 'rd') {
            if (d.id === 'rapid_prototyping' && s.devQueue.length > 0) return 96;
            if (d.id === 'open_innovation' && s.devQueue.length > 0) return 92;
            if (d.id === 'nextgen_rd' && s.turn >= 5 && cashAfter > 400000) return 95;
            if (d.id === 'product_iteration' && s.products.length > 0) return 89;
            if (needSupply) return 90;
            return 35;
          }

          // Wholesale sourcing
          if (d.category === 'procurement') {
            if (d.id === 'just_in_time' && s.products.length > 0) return 95;
            if (d.id === 'exclusive_lot' && s.turn >= 5 && s.products.length < 5) return 94;
            if (d.id === 'prime_supplier') return 91;
            if (d.id === 'bulk_order' && needSupply) return 88;
            if (d.id === 'basic_procurement' && needSupply) return 86;
            if (d.id === 'underground_wholesale') return s.cash < 1200000 ? 70 : 25;
            return 28;
          }

          // High-value margin / brand / repeat cards
          if (d.id === 'dynamic_pricing') return 92;
          if (d.id === 'brand_showcase') return 91;
          if (d.id === 'subscription_bundle') return 85;
          if (d.id === 'targeted_ads') return (s.marketInsight || 0) > 0 ? 89 : 76;
          if (d.id === 'customer_support') {
            const handTrouble = s.hand.some((c) => engine.cardMap[c.cardId]?.type === 'trouble');
            return handTrouble ? 95 : 68;
          }
          if (d.id === 'debt_repayment') {
            return s.debt > 0 && cashAfter > safetyCash ? 88 : (s.debt === 0 ? 64 : 0);
          }
          if (d.id === 'cashflow_hedge' || d.id === 'cost_reduction') {
            return fixedEst > 800000 ? 76 : 48;
          }
          if (d.category === 'marketing') {
            if (opsLoad > 1.05) return 15; // don't waste marketing if ops capped
            return 72;
          }
          if (d.id === 'emergency_funding') {
            return s.cash < safetyCash * 0.6 && needSupply ? 70 : -60;
          }
          return 40;
        };

        playable.sort((a, b) => scoreCard(b) - scoreCard(a));
        const best = playable[0];
        if (scoreCard(best) < 18) break;
        engine.playCard(best.card.uid);

        // Immediately check if EXIT threshold was just crossed after brand/cash actions
        if (s.valuation.netExitProceeds >= engine.config.rules.exitTargetNetProceeds) {
          engine.executeExitSale();
          return;
        }
      }

      this.optimizePrices(engine);
    },
    resolveCrisis(engine) {
      resolveCrisisCommon(engine, 'expert');
    },
    chooseReward(engine) {
      const s = engine.state;
      const opts = s.rewardOptions || [];
      if (opts.length === 0) {
        engine.skipReward();
        return;
      }
      const deckSize = engine.getAllDeckCards().length;

      const tierScore = {
        brand_ecosystem: 98,
        auto_price_opt: 96,
        autonomous_logistics_ai: 95,
        distributed_supply: 94,
        lean_operations: 92,
        crm_system: 90,
        ai_assist: 94,
        dynamic_pricing: 92,
        investor_pitch: 90,
        brand_showcase: 90,
        b2b_direct_deal: 89,
        restructuring: 88,
        ops_expansion: 87,
        nextgen_rd: 93,
        product_iteration: 90,
        rapid_prototyping: 88,
        exclusive_lot: 93,
        just_in_time: 92,
        prime_supplier: 90,
        bulk_order: 84,
        auto_ad_engine: 86,
        drone_delivery_net: 86,
        ai_customer_support: 85,
        smart_inventory: 82,
        subscription_bundle: 84,
        targeted_ads: 82,
        customer_survey: 78,
        cashflow_hedge: 76,
        cyber_security_mesh: 76
      };

      const ranked = opts
        .map((id) => {
          let sc = tierScore[id] || 42;
          const d = engine.cardMap[id];
          if (d.type === 'protocol' && s.protocols.length >= 5) sc -= 45;
          // Strict deck compression: only add top-tier cards once deck reaches 13+
          if (deckSize >= 13 && d.type !== 'protocol') sc -= 18;
          if (deckSize >= 16 && d.type !== 'protocol') sc -= 22;
          return { id, sc };
        })
        .sort((a, b) => b.sc - a.sc);

      if (ranked[0].sc < 62) {
        engine.skipReward();
      } else {
        engine.pickRewardCard(ranked[0].id);
      }
    }
  };

  const AGENTS = {
    random: randomAgent,
    beginner: beginnerAgent,
    standard: standardAgent,
    expert: expertAgent
  };

  const exported = { AGENTS };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.agents = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
