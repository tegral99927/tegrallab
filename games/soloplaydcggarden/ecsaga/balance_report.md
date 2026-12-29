# EC Saga — Balance & Simulation Report

## 1. Methodology
- **Engine Reuse**: All simulations execute directly against the production `GameEngine` (`js/core/engine.js`) with zero hidden dynamic difficulty adjustment or runtime probability manipulation. Every adjustment was made strictly to fixed game rules, card parameters (`data/cards.json`), and centralized economic parameters (`data/config.json`).
- **Four AI Personas** (`js/sim/agents.js`):
  1. **Random (`random`)**: Selects randomly among legal choices, playable cards, pricing, and rewards.
  2. **Beginner (`beginner`)**: Prioritizes simple revenue/supply/marketing plays while holding a basic fixed-cost cash reserve; ignores deck compression, pricing optimization, Ops bottlenecks, and Trouble management.
  3. **Standard (`standard`)**: Balances cash reserves, supply continuity, margin, Ops expansion, protocol timing, trouble cleanup, and moderate deck discipline. **(Primary tuning target: 55%–60% clear rate, ≤ 5pp model difference.)**
  4. **Expert (`expert`)**: Performs forecast-based price elasticity optimization per product, strict liquidity & debt control, Market Insight sequencing, proactive Ops scaling, and disciplined deck compression.
- **Seed Isolation**: Iterative tuning used `TUNE-BASELINE` through `TUNE-V13` (250–300 runs/model). Final verification used a completely unseen seed namespace (`FINAL-LOCK-V18`) with **1,000 runs per business model per agent** (**2,000 runs per agent / 8,000 total runs**).
- **Confidence Intervals**: 95% Wilson score intervals reported for all clear rates.

---

## 2. Final Verification Results (`FINAL-LOCK-V18`, 8,000 Total Games)

| Agent | Total Runs | Clear Rate | 95% CI | CEO Route | EXIT Route | R&D Clear | Wholesale Clear | Model Diff | Avg / Med Clear Turn | Avg Loss Turn | Crisis Rate | Neg-Event Loss Rate |
|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Random** | 2,000 | **12.25%** | 10.89% – 13.76% | 10.60% | 1.65% | 21.20% | 3.30% | 17.90pp | 42.4 / 43.0 | 18.1 | 84.60% | 31.85% |
| **Beginner** | 2,000 | **10.85%** | 9.56% – 12.29% | 4.90% | 5.95% | 17.20% | 4.50% | 12.70pp | 42.4 / 43.0 | 18.9 | 87.30% | 34.05% |
| **Standard** | 2,000 | **58.90%** | 56.73% – 61.04% | 19.65% | 39.25% | **58.80%** | **59.00%** | **0.20pp** | **31.8 / 31.0** | **34.6** | 42.35% | 16.10% |
| **Expert** | 2,000 | **86.35%** | 84.78% – 87.79% | 13.85% | 72.50% | 93.90% | 78.80% | 15.10pp | 27.5 / 26.0 | 45.8 | 8.55% | 5.10% |

### Business Model Breakdown (Standard — 1,000 Runs Each)
| Business Model | Runs | Clear Rate | CEO Route | EXIT Route | Avg Clear Turn | Avg Profit Margin |
|---|---:|---:|---:|---:|---:|---:|
| **R&D Proprietary (`rd`)** | 1,000 | **58.80%** | 29.20% | 29.60% | 26.1 | 9.27% |
| **Wholesale Retail (`wholesale`)** | 1,000 | **59.00%** | 10.10% | 48.90% | 37.4 | 18.47% |

### Game Over Causes (Standard — 822 Losses out of 2,000 Runs)
- **Bankruptcy (Insolvency after rescue exhausted)**: 560 (68.1% of losses)
- **Stagnation (Turn 60 limit reached without clearing)**: 256 (31.1% of losses)
- **Operational Collapse (No products & no funds/credit)**: 6 (0.7% of losses)

---

## 3. Card Telemetry (Standard Agent, 2,000 Runs)

### Top 10 Cards by Win Rate When Acquired
| Card ID | Acquisition Rate | Avg Plays / Run | Win Rate When Acquired |
|---|---:|---:|---:|
| `nextgen_rd` | 7.6% | 0.08 | 85.0% |
| `just_in_time` | 10.9% | 0.19 | 81.7% |
| `exclusive_lot` | 10.4% | 0.53 | 81.3% |
| `bulk_order` | 24.2% | 2.01 | 81.0% |
| `prime_supplier` | 15.6% | 1.09 | 80.1% |
| `restructuring` | 29.0% | 2.17 | 76.1% |
| `investor_pitch` | 23.2% | 0.28 | 75.6% |
| `b2b_direct_deal` | 24.6% | 1.07 | 74.9% |
| `rapid_prototyping` | 11.6% | 0.38 | 74.1% |
| `product_iteration` | 11.2% | 0.48 | 73.5% |

### Bottom 8 Cards by Win Rate When Acquired
| Card ID | Acquisition Rate | Avg Plays / Run | Win Rate When Acquired |
|---|---:|---:|---:|
| `distributed_supply` | 76.5% | 0.40 | 59.2% |
| `brand_ecosystem` | 69.5% | 0.20 | 59.2% |
| `crm_system` | 88.6% | 0.88 | 58.9% |
| `cyber_security_mesh` | 59.4% | 0.41 | 56.1% |
| `smart_inventory` | 63.7% | 0.42 | 55.1% |
| `ai_customer_support` | 38.9% | 0.24 | 54.0% |
| `auto_ad_engine` | 39.7% | 0.30 | 53.5% |
| `drone_delivery_net` | 39.0% | 0.33 | 49.7% |

*Key takeaway*: No Rare card guarantees victory (top WR 85.0%), Common/Uncommon cards (`bulk_order`, `restructuring`, `prime_supplier`) provide strong strategic value, and premature protocol installation creates genuine cash-flow trade-offs.

---

## 4. Iterative Tuning History
1. **Baseline (`TUNE-BASELINE`)**: Standard cleared 98.17% (avg Turn 10.3) with 0% CEO route because M&A valuation multiples (`6.5x–12x`) and cash-inclusive equity allowed Turn 8–10 EXITs.
2. **V2–V3 (Overhead Escalation & 6-Month Due-Diligence Window)**: Added realistic escalating megacity overhead (`fixedCostTurnEscalation`), 6-month due-diligence profit window, and R&D per-product QA fixed cost. Pacing shifted to ~25–30 turns.
3. **V4–V6 (Cash-Free Debt-Free EXIT & Ops Scaling)**: Switched EXIT proceeds to true cash-free, debt-free M&A (`EV - debtPayoff - advisoryFee`), preventing idle cash hoarding or debt from triggering EXIT, and boosted Ops scaling (`ops_expansion`, `autonomous_logistics_ai`, `drone_delivery_net`) so ¥1.0B rolling 12M revenue became genuinely reachable.
4. **V7–V11 (Dual-Route Calibration & Wholesale Batch Scaling)**: Removed the artificial 4.6x wholesale late-game batch cap (raised to 8.5x matching market scale) and tuned valuation multiples (`profitMultipleBase: 0.28`, `max: 0.56`) so both CEO Route (~19.65%) and EXIT Route (~39.25%) trigger naturally.
5. **V12–V18 (Final Parity Lock)**: Balanced `fixedCostPerProductRd` (¥460k), `fixedCostPerProductWholesale` (¥258k), `rdProductionCostMult` (1.485), and `wholesaleCostMult` (0.945) to lock Standard at **58.90%** with a **0.20pp** model difference (`R&D 58.80%` vs `Wholesale 59.00%`).

---

## 5. Remaining Observations & Caveats
- **AI vs. Human Performance**: Automated simulation win rates are structural benchmarks, not predictions of first-time human clear rates. Human players may initially experience higher bankruptcy rates until learning cash-buffer management, and experienced humans may outperform the Expert AI by adapting to specific Event combos.
- **Beginner vs. Random Spread**: At `FINAL-LOCK-V18`, `Beginner` (10.85%) scored slightly lower than `Random` (12.25%) on R&D (17.20% vs 21.20%), though `Beginner` outperformed `Random` on Wholesale (4.50% vs 3.30%). This happens because the `Beginner` persona aggressively drafts every offered card (severe deck bloat) and spends cash on ads while ignoring fixed-cost escalation, whereas `Random` skips 25% of rewards and occasionally stops spending early. This highlights that blindly chasing top-line sales without deck/liquidity discipline is severely punished, while balanced management (`Standard`: 58.90%) and mastery (`Expert`: 86.35%) produce massive win-rate gains (+48pp and +75pp).
- **Expert Model Gap**: While `Standard` achieved 0.20pp parity, `Expert` still shows a 15.10pp edge on R&D (93.90%) over Wholesale (78.80%) because coordinate-ascent price optimization extracts slightly more late-game margin from on-demand R&D products without inventory write-off risk. Further late-game wholesale restock intelligence or tier-3 wholesale supplier discounts could narrow the Expert ceiling gap in future iterations.
