# EC Saga — Game Design Document

## 1. Concept & Vision
**EC Saga** is a single-player cyberpunk e-commerce roguelike deckbuilder rendered as a sleek, illustration-free neon dashboard. Players launch an independent online shop in a megacorp-dominated near-future metropolis and balance liquidity, inventory/R&D pipelines, demand generation, operational throughput, and deck efficiency to achieve either:
- **CEO Route (経営者ルート)**: Rolling 12-month revenue >= ¥1,000,000,000 (10億円).
- **EXIT Route (EXITルート)**: Voluntary business sale yielding Net EXIT Proceeds >= ¥300,000,000 (3億円) after debt payoff and fees.

## 2. Core Architecture
The codebase strictly separates pure deterministic simulation logic from UI rendering:
- `data/*.json`: Canonical definitions for balance config (`config.json`), cards (`cards.json`), products (`products.json`), events (`events.json`), and localization (`i18n.json`).
- `js/core/rng.js`: Seeded Mulberry32 PRNG with deterministic string-hash seeding for 100% reproducible runs.
- `js/core/finance.js`: Strict accrual & cash-flow separation (Cash vs. Revenue vs. COGS vs. OpEx vs. Debt), credit limits, crisis recovery math.
- `js/core/sales.js`: Product demand, price elasticity damped by Brand Power, customer repeat sales, Ops Capacity fulfillment caps, and monthly sales forecast.
- `js/core/valuation.js`: Enterprise Value (Operating Value + Intangibles + Inventory Book Value at 70% cost) and anti-debt-exploit Net EXIT calculation.
- `js/core/events.js`: Weighted event pool with cooldowns, early-turn protection, and choice event resolution.
- `js/core/effects.js`: Operation, Protocol, and Trouble card resolution with strict anti-infinite-loop caps.
- `js/core/engine.js`: State machine governing all 6 turn phases, deck shuffling, compression, crisis recovery, victory/game-over checks, and endless mode.
- `js/core/storage.js` & `js/core/i18n.js`: LocalStorage persistence and JA/EN formatting.
- `js/sim/agents.js` & `js/sim/simulator.js`: Four AI personas (Random, Beginner, Standard, Expert) reusing the exact game engine for statistical balance validation.

## 3. Accounting Model (Zero Double-Counting)
- **Wholesale Inventory Purchase**: Decreases `cash`, increases inventory asset (`units * unitCost`). Not expensed on P&L until sold (`COGS`) or expired (`inventoryWriteOff`).
- **R&D Proprietary Products**: `devCost` hits `cash` and `monthlyOpEx` immediately. When sold in Phase 4, per-unit manufacturing cost (`unitCost * unitsSold`) is deducted from `cash` and recorded in `COGS`.
- **Debt**: Borrowing increases `cash` and `debt` (never revenue/profit). Interest hits `cash` and `monthlyInterestExpense`. Principal repayment lowers `cash` and `debt` (not an expense).
- **Anti-Exploit EXIT Valuation**: `NetProceeds = (EV + Cash - Debt * 1.05) * (1 - 0.04) - InitialCapital`. Because debt incurs a 5% early payoff surcharge and inventory is valued at 70% of cost, borrowing never inflates Enterprise Value or Net EXIT Proceeds.

## 4. Two Business Models
| Aspect | R&D / Proprietary (`rd`) | Wholesale / Retail (`wholesale`) |
|---|---|---|
| Supply Mechanism | Multi-turn R&D pipeline + on-demand production | Instant inventory purchase ready to sell same turn |
| Gross Margin | High (~62%–68%) | Moderate (~40%–44%, improvable via Bulk/Supplier/Protocols) |
| Primary Risks | Upfront R&D cash drain, dev lead time, market mismatch | Cash tied up in inventory, wholesale price spikes, overstock write-offs |
| Key Strengths | High IP valuation for EXIT, pricing power, zero overstock | Fast early scaling, strong thin-margin volume velocity |

## 5. Content Summary
- **36 Operation Cards** across 8 categories (R&D, Procurement, Marketing, Sales, Research, Finance, Operations, Special)
- **11 Protocol Cards** with setup costs, monthly maintenance, and stack limits
- **8 Trouble Cards** with end-of-turn penalties and active resolution/purge paths
- **12 Cyberpunk Product Cards** across 4 categories (`optics_neuro`, `home_ai`, `cyber_gear`, `mobility_energy`) and 3 tiers
- **27 Market Events** (9 Positive, 10 Negative, 8 Choice)

## 6. Anti-Infinite-Loop & Anti-Frustration Safeguards
- Per-turn caps on bonus AP gained from cards (`maxApBonusPerTurn = 3`), bonus draws (`maxExtraDrawsPerTurn = 8`), and cards played (`maxCardsPlayedPerTurn = 25`).
- AP-granting cards (`ai_assist`, `overclock`, `cyber_pivot`) enforce `oncePerTurn` and/or `exhaust`.
- Emergency recovery actions (Emergency Credit, Inventory/Asset Liquidation, Operations Downsizing, and Emergency Spot Supply/Mini-Prototype) prevent unfair instant game-overs from temporary cash dips or unlucky hand draws.
