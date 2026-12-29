(function (root) {
  'use strict';

  function getFinance() {
    if (typeof module !== 'undefined' && module.exports) {
      return require('./finance');
    }
    return root.ECSaga.finance;
  }

  /**
   * Computes Enterprise Value (EV) and Net EXIT Proceeds.
   * Borrowing CANNOT inflate EV or Net EXIT Proceeds:
   *  - EV excludes Cash and Debt (it values the operating business & intangibles).
   *  - Equity / Net EXIT adds Cash and subtracts Debt * (1 + exitDebtPenaltyRate).
   *  - Inventory is valued conservatively at 70% of cost, so buying stock with debt lowers Net EXIT.
   */
  function computeValuation(state, config, cardMap) {
    const finance = getFinance();
    const val = config.valuation;
    const pAgg = finance.getProtocolAggregates(state, cardMap);

    const rolling12Rev = finance.computeRolling12Revenue(state);
    const profHist = state.profitHistory || [];
    const revHist = state.revenueHistory || [];

    // Annualized operating profit over a 6-month due-diligence window (early months padded with 0)
    // Prevents single-month spikes from inflating EXIT valuation artificially
    let annualizedProfit = 0;
    if (profHist.length > 0) {
      const recent = profHist.slice(-6);
      let sum6 = 0;
      for (let i = 0; i < recent.length; i++) {
        sum6 += recent[i];
      }
      annualizedProfit = sum6 * 2;
    }

    // Revenue growth rate: avg of last 3 months vs previous 3 months
    let growthRate = 0;
    if (revHist.length >= 6) {
      const recent3 = (revHist[revHist.length - 1] + revHist[revHist.length - 2] + revHist[revHist.length - 3]) / 3;
      const prev3 = (revHist[revHist.length - 4] + revHist[revHist.length - 5] + revHist[revHist.length - 6]) / 3;
      if (prev3 > 0) {
        growthRate = Math.max(-0.5, Math.min(1.0, (recent3 - prev3) / prev3));
      }
    }

    // Profit multiple boosted by Brand Power & Growth
    const brandMultBonus = Math.min(1.2, (state.brand / 100) * 1.1);
    const growthMultBonus = Math.max(-0.6, Math.min(0.8, growthRate * 0.9));
    const profitMultiple = Math.min(
      val.profitMultipleMax,
      Math.max(1.2, val.profitMultipleBase + brandMultBonus + growthMultBonus)
    );

    const profitComponent = annualizedProfit >= 0
      ? annualizedProfit * profitMultiple
      : annualizedProfit * val.negativeProfitPenaltyMultiple;

    const revMultiple = val.revenueMultipleBase + Math.max(0, growthRate) * val.revenueMultipleGrowthBonus;
    const revenueComponent = rolling12Rev * revMultiple;

    // Operating value blends profit & revenue so high-margin profitable shops excel at EXIT
    const rawOperatingValue = Math.max(0, profitComponent * 0.72 + revenueComponent * 0.48);

    // Intangibles: Brand Power + Customer Base LTV + Proprietary R&D IP + Protocol Infrastructure
    const brandValue = Math.pow(Math.max(0, state.brand), val.brandValueExponent) * val.brandValueFactor;
    const customerValue = Math.max(0, state.customers) * val.customerLtv;
    const rdProductCount = state.products.filter((p) => p.model === 'rd').length;
    const ipValue = rdProductCount * val.rdProductIpValue;
    const protocolInfraValue = state.protocols.length * val.protocolStrategicValue;

    const intangibleValue = Math.round(brandValue + customerValue + ipValue + protocolInfraValue);

    // Conservative inventory book value (70% of unit cost)
    const inventoryBookValue = finance.computeInventoryBookValue(state, val.inventoryBookRate);

    // Protocol EV strategic multiplier (e.g., Brand Ecosystem, Cyber Security Mesh)
    const evMultiplier = 1 + pAgg.evMultipleBonus;

    const enterpriseValue = Math.max(
      0,
      Math.round((rawOperatingValue + intangibleValue) * evMultiplier + inventoryBookValue)
    );

    // Cash-free, Debt-free M&A EXIT Net Proceeds:
    // Buyer pays Enterprise Value; seller must pay off all Debt (+ early repayment fee) & Advisory Fee.
    // Idle cash is already owned by the founder and does NOT inflate sale profit.
    // Borrowing strictly REDUCES Net EXIT Proceeds (anti-debt-exploit guarantee).
    const debtPayoff = Math.round(state.debt * (1 + val.exitDebtPenaltyRate));
    const advisoryFee = enterpriseValue > 0 ? Math.round(enterpriseValue * val.exitTransactionFeeRate) : 0;
    const netExitProceeds = Math.round(enterpriseValue - debtPayoff - advisoryFee);

    return {
      operatingValue: Math.round(rawOperatingValue * evMultiplier),
      intangibleValue: Math.round(intangibleValue * evMultiplier),
      inventoryBookValue,
      enterpriseValue,
      cashIncluded: 0,
      debtPayoff,
      advisoryFee,
      netExitProceeds,
      annualizedProfit: Math.round(annualizedProfit),
      growthRate: Number(growthRate.toFixed(3)),
      profitMultiple: Number(profitMultiple.toFixed(2))
    };
  }

  const exported = { computeValuation };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.valuation = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
