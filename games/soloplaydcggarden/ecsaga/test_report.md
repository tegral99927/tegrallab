# EC Saga — Test & Verification Report

## 1. Automated Engine & Accounting Tests (`tests/engine.test.js`)
Executed via `node tests/engine.test.js` on Node.js v24.19.0.
**Result: 19 / 19 PASSED (0 Failed)**

| # | Test Area | Verification Scope | Status |
|---|---|---|---|
| 1 | Content Minimums | ≥30 Operations (36), ≥10 Protocols (11), ≥8 Troubles (8), ≥25 Events (27), ≥10 Products (12) | PASS |
| 2 | Naming Convention | All folders and filenames inside `ecsaga/` are strictly lowercase | PASS |
| 3 | Seed Determinism | Identical RNG seed produces identical model, event, and initial hand | PASS |
| 4 | Wholesale Accounting | Inventory purchase recorded as asset swap (not double-counted in OpEx or Settlement cash) | PASS |
| 5 | R&D Accounting | On-demand production cost deducted once at sale time; exact cash & accrual profit invariants hold | PASS |
| 6 | Card Play Conditions | Validates AP cost, dynamic cash cost, model scope, and once-per-turn guard | PASS |
| 7 | Deck Reshuffle | Discard pile reshuffles automatically into draw pile when draw pile empties | PASS |
| 8 | Compression & Exhaust | `restructuring` permanently deletes target card; `exhaust` cards move to `exhaustPile` | PASS |
| 9 | Protocols | Permanent effects active, stack/unique limits enforced, retirement rebate works | PASS |
| 10 | Trouble Cards | End-of-turn penalties apply if held; playing resolves and purges from deck | PASS |
| 11 | Out-of-Stock Handling | Zero-stock wholesale state handles sales cleanly and recovers via Emergency Spot Action | PASS |
| 12 | Cash Crisis & Bankruptcy | Recoverable deficit enters `crisis` phase (recoverable via loan/liquidation); exhausted rescue triggers `bankruptcy` | PASS |
| 13 | Anti-Debt-Exploit Valuation | Borrowing ¥100M (kept as cash or spent on stock) NEVER increases EV and strictly reduces Net EXIT Proceeds | PASS |
| 14 | CEO Route & Endless Mode | Rolling 12-month revenue window (non-calendar, e.g. turns 4–15) triggers CEO victory; Endless Mode preserves `firstClearRecord` | PASS |
| 15 | EXIT Route | Blocked below ¥300M; voluntarily executes victory once Net EXIT Proceeds ≥ ¥300M | PASS |
| 16 | Save/Load Serialization | Serialized state + PRNG restores identically with identical subsequent turn outcomes | PASS |
| 17 | i18n JA/EN Switching | Instant JA/EN formatting (`10.00億円` / `¥1.00B`, `2年目 1月` / `Y2 M1`) | PASS |
| 18 | Infinite Loop Prevention | Enforces per-turn caps on bonus AP, extra draws, and total cards played | PASS |
| 19 | Extreme Value Stability | Extreme inputs (brand 9999, customers 1M, cash ¥100B) produce finite results with zero NaN/Infinity | PASS |

---

## 2. Live Browser End-to-End Playtest (Headless Chrome via CDP)
Executed against local HTTP server serving `games/soloplaydcggarden/ecsaga/` and `games/soloplaydcggarden/`.
**Result: 26 / 26 PASSED — 0 Console Errors, 0 Uncaught Exceptions**

| Category | Checks Verified | Status |
|---|---|---|
| Title & Tutorial | Title renders `EC SAGA`, Seed `PLAYTEST-01` starts tutorial, Next advances (`2 / 7`), Skip hides banner | PASS |
| Core Gameplay Loop | 5-card hand dealt, card inspector opens, card play updates AP (`2 / 3`), price change (+10%) updates live forecast (`188万円 -> 206万円`) | PASS |
| Modals & Auxiliary Screens | Deck Inspector, EXIT Valuation, History, Revenue SVG Chart, Settings, Card Codex, Product Codex, How to Play, Play Stats all open & close cleanly | PASS |
| Localization | Instant toggle JA → EN (`Run Sales & Settlement`) → JA (`販売・月次決算へ進む`) | PASS |
| Turn Settlement & Double-Click Guard | Rapid double-click on End Turn opens Monthly Settlement once cleanly; Proceed opens 3-card Reward Draft; picking card starts Turn #2 | PASS |
| Persistence | Save & Exit → full browser reload → Resume button active → restores Turn #2 (`PLAYTEST-01`) | PASS |
| Mobile Responsiveness | 390×844 mobile viewport verified with zero horizontal overflow (`scrollWidth=390, innerWidth=390`) | PASS |
| Portal Integration | `games/soloplaydcggarden/` displays `EC Saga` card and links to `./ecsaga/` | PASS |
| Console Cleanliness | `consoleErrors = 0`, `uncaughtExceptions = 0` throughout entire session | PASS |
