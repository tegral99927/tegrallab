// Auto-generated from data/*.json via scripts/sync_data.js
(function (root) {
  const data = {
  "config": {
    "version": "1.0.0",
    "rules": {
      "startingCash": 2400000,
      "startingCashRd": 2300000,
      "startingCashWholesale": 2700000,
      "startingBrand": 16,
      "startingCustomers": 200,
      "startingOpsCapacity": 380,
      "baseApPerTurn": 3,
      "baseHandSize": 5,
      "maxHandSize": 9,
      "maxApBonusPerTurn": 3,
      "maxExtraDrawsPerTurn": 8,
      "maxCardsPlayedPerTurn": 25,
      "rewardChoices": 3,
      "ceoTargetRolling12Revenue": 1000000000,
      "exitTargetNetProceeds": 300000000,
      "maxActiveProducts": 5,
      "maxActiveProtocols": 6,
      "eventCooldownTurns": 5,
      "earlySafeTurns": 3,
      "maxTurnLimit": 60
    },
    "economy": {
      "baseFixedCost": 575000,
      "fixedCostPerProduct": 240000,
      "fixedCostPerProductRd": 460000,
      "fixedCostPerProductWholesale": 258000,
      "fixedCostPerOpsUnit": 490,
      "fixedCostTurnEscalation": 0.103,
      "scaleOverheadThreshold": 15500000,
      "scaleOverheadRate": 0.112,
      "baseLogisticsPerUnit": 550,
      "storageCostPerUnit": 140,
      "baseReturnRate": 0.05,
      "monthlyDebtInterestRate": 0.04,
      "emergencyLoanInterestRate": 0.068,
      "debtMinCreditFloor": 3800000,
      "debtRevenueMultiplier": 0.34,
      "debtEquityMultiplier": 0.35,
      "liquidationRecoveryRate": 0.62,
      "emergencySpotCost": 350000,
      "priceElasticityBase": 1.65,
      "priceElasticityBrandDamping": 0.0055,
      "repeatCustomerConversion": 0.25,
      "customerNaturalDecay": 0.05,
      "customerAcquisitionDivisor": 3,
      "brandDemandSlope": 0.023,
      "growthYearCompetition": [
        1,
        0.92,
        0.85,
        0.78,
        0.72
      ],
      "rdMismatchBaseChance": 0.28,
      "rdProductionCostMult": 1.485,
      "wholesaleCostMult": 0.945,
      "wholesaleDemandBoost": 1.26,
      "scaleDemandGrowthPerTurn": 0.185,
      "maxScaleDemandMultiplier": 16,
      "troubleStrainThreshold": 1.15,
      "troubleBaseSpawnChance": 0.23
    },
    "valuation": {
      "profitMultipleBase": 0.28,
      "profitMultipleMax": 0.56,
      "revenueMultipleBase": 0.022,
      "revenueMultipleGrowthBonus": 0.024,
      "brandValueFactor": 145000,
      "brandValueExponent": 1.18,
      "customerLtv": 2300,
      "rdProductIpValue": 2600000,
      "protocolStrategicValue": 2400000,
      "inventoryBookRate": 0.7,
      "exitDebtPenaltyRate": 0.05,
      "exitTransactionFeeRate": 0.04,
      "negativeProfitPenaltyMultiple": 2.5
    },
    "rarityWeights": {
      "early": {
        "common": 0.66,
        "uncommon": 0.27,
        "rare": 0.07
      },
      "mid": {
        "common": 0.48,
        "uncommon": 0.36,
        "rare": 0.16
      },
      "late": {
        "common": 0.38,
        "uncommon": 0.38,
        "rare": 0.24
      }
    },
    "eventTypeWeights": {
      "early": {
        "positive": 0.46,
        "negative": 0.24,
        "choice": 0.3
      },
      "normal": {
        "positive": 0.31,
        "negative": 0.39,
        "choice": 0.3
      }
    },
    "priceOptions": [
      -0.2,
      -0.1,
      0,
      0.1,
      0.2,
      0.35
    ]
  },
  "cards": {
    "starterDecks": {
      "rd": [
        "basic_rd",
        "basic_rd",
        "basic_rd",
        "basic_rd",
        "basic_marketing",
        "basic_marketing",
        "market_research",
        "market_research",
        "cost_reduction",
        "customer_support"
      ],
      "wholesale": [
        "basic_procurement",
        "basic_procurement",
        "basic_procurement",
        "basic_procurement",
        "basic_marketing",
        "basic_marketing",
        "market_research",
        "market_research",
        "cost_reduction",
        "customer_support"
      ]
    },
    "cards": [
      {
        "id": "basic_rd",
        "type": "operation",
        "category": "rd",
        "rarity": "common",
        "modelScope": "rd",
        "apCost": 1,
        "cashCost": 0,
        "dynamicCashTag": "rd_project",
        "effectType": "rd_develop",
        "params": {
          "tierMax": 2,
          "costMult": 1,
          "turnsDelta": 0,
          "qualityBonus": 0
        },
        "name": {
          "ja": "基礎商品開発",
          "en": "Basic Product R&D"
        },
        "desc": {
          "ja": "新商品の開発を開始（進行中プロジェクトがある場合は開発を1か月短縮し品質+8%）。開発費は商品ティアに応じる。",
          "en": "Start a new product R&D project (or advance an active project by 1 month with +8% quality). Cash cost scales with tier."
        }
      },
      {
        "id": "prototype_dev",
        "type": "operation",
        "category": "rd",
        "rarity": "common",
        "modelScope": "rd",
        "apCost": 1,
        "cashCost": 0,
        "dynamicCashTag": "rd_proto",
        "effectType": "rd_prototype",
        "params": {
          "costMult": 0.65,
          "lifespanPenalty": 2,
          "brandGain": 2
        },
        "name": {
          "ja": "プロトタイプ開発",
          "en": "Prototype Development"
        },
        "desc": {
          "ja": "開発費35%割引で1か月完成の試作商品を開発（寿命-2か月）。ブランド力+2。",
          "en": "Launch a fast 1-month prototype at 35% lower R&D cost (-2 mo lifespan). +2 Brand."
        }
      },
      {
        "id": "rapid_prototyping",
        "type": "operation",
        "category": "rd",
        "rarity": "uncommon",
        "modelScope": "rd",
        "apCost": 1,
        "cashCost": 350000,
        "effectType": "rd_accelerate",
        "params": {
          "advanceTurns": 1,
          "draw": 1,
          "qualityBonus": 0.1
        },
        "name": {
          "ja": "高速プロトタイピング",
          "en": "Rapid Prototyping"
        },
        "desc": {
          "ja": "進行中の全開発プロジェクトを1か月進め、品質+10%。カードを1枚引く。（進行中が無い場合は開発費軽減バフ獲得）",
          "en": "Advance all R&D projects by 1 month with +10% quality and draw 1 card (or gain -20% next R&D cost if none active)."
        }
      },
      {
        "id": "nextgen_rd",
        "type": "operation",
        "category": "rd",
        "rarity": "rare",
        "modelScope": "rd",
        "apCost": 2,
        "cashCost": 0,
        "dynamicCashTag": "rd_nextgen",
        "effectType": "rd_nextgen",
        "params": {
          "costMult": 1.1,
          "qualityBonus": 0.28,
          "brandGain": 6
        },
        "name": {
          "ja": "次世代商品開発",
          "en": "Next-Gen Product R&D"
        },
        "desc": {
          "ja": "高単価ティア2〜3のフラッグシップ商品を開発（品質+28%、寿命+2か月）。ブランド力+6。",
          "en": "Develop a flagship Tier 2-3 product (+28% quality, +2 mo lifespan). +6 Brand."
        }
      },
      {
        "id": "product_iteration",
        "type": "operation",
        "category": "rd",
        "rarity": "uncommon",
        "modelScope": "rd",
        "apCost": 1,
        "cashCost": 450000,
        "effectType": "rd_iterate",
        "params": {
          "demandBoost": 0.24,
          "lifespanAdd": 3,
          "brandGain": 2
        },
        "name": {
          "ja": "プロダクト改良",
          "en": "Product Iteration"
        },
        "desc": {
          "ja": "販売中の主力自社商品を改良：基本需要+24%、寿命+3か月、ブランド力+2。",
          "en": "Upgrade your lead proprietary product: +24% demand, +3 mo lifespan, +2 Brand."
        }
      },
      {
        "id": "open_innovation",
        "type": "operation",
        "category": "rd",
        "rarity": "rare",
        "modelScope": "rd",
        "apCost": 1,
        "cashCost": 500000,
        "effectType": "rd_open_innovation",
        "params": {
          "troubleId": "tech_debt",
          "qualityBonus": 0.18
        },
        "name": {
          "ja": "オープンイノベーション",
          "en": "Open Innovation"
        },
        "desc": {
          "ja": "進行中の開発を即時完了（無い場合は新商品を即時リリース）。品質+18%。捨て札に「技術的負債」1枚を追加。",
          "en": "Instantly complete an R&D project (or launch a new product immediately) with +18% quality. Adds 1 Tech Debt to discard."
        }
      },
      {
        "id": "basic_procurement",
        "type": "operation",
        "category": "procurement",
        "rarity": "common",
        "modelScope": "wholesale",
        "apCost": 1,
        "cashCost": 0,
        "dynamicCashTag": "wholesale_std",
        "effectType": "wholesale_buy",
        "params": {
          "batchMult": 1,
          "costMult": 1,
          "tierMax": 2
        },
        "name": {
          "ja": "基礎仕入れ",
          "en": "Basic Procurement"
        },
        "desc": {
          "ja": "販売中商品の在庫を補充、または新商品を1枠仕入れて即販売可能にする。",
          "en": "Restock an active product or procure a new catalog product ready to sell immediately."
        }
      },
      {
        "id": "bulk_order",
        "type": "operation",
        "category": "procurement",
        "rarity": "common",
        "modelScope": "wholesale",
        "apCost": 1,
        "cashCost": 0,
        "dynamicCashTag": "wholesale_bulk",
        "effectType": "wholesale_buy",
        "params": {
          "batchMult": 1.65,
          "costMult": 0.82,
          "tierMax": 3
        },
        "name": {
          "ja": "バルクオーダー",
          "en": "Bulk Order"
        },
        "desc": {
          "ja": "通常より1.65倍の数量を仕入れ単価18%割引で一括発注。薄利多売・規模拡大に最適。",
          "en": "Order 1.65x batch volume at an 18% unit cost discount. Ideal for scale and volume plays."
        }
      },
      {
        "id": "underground_wholesale",
        "type": "operation",
        "category": "procurement",
        "rarity": "uncommon",
        "modelScope": "wholesale",
        "apCost": 1,
        "cashCost": 0,
        "dynamicCashTag": "wholesale_ug",
        "effectType": "wholesale_underground",
        "params": {
          "batchMult": 1.35,
          "costMult": 0.68,
          "troubleId": "return_handling"
        },
        "name": {
          "ja": "地下卸売ネットワーク",
          "en": "Underground Wholesale Net"
        },
        "desc": {
          "ja": "裏ルートから単価32%割引で1.35倍の在庫を調達。捨て札に「返品対応」1枚を追加。",
          "en": "Source 1.35x inventory at 32% off via grey-market channels. Adds 1 Return Handling to discard."
        }
      },
      {
        "id": "prime_supplier",
        "type": "operation",
        "category": "procurement",
        "rarity": "uncommon",
        "modelScope": "wholesale",
        "apCost": 1,
        "cashCost": 0,
        "dynamicCashTag": "wholesale_prime",
        "effectType": "wholesale_prime",
        "params": {
          "batchMult": 1.15,
          "costMult": 0.92,
          "demandBoost": 0.16,
          "brandGain": 3
        },
        "name": {
          "ja": "優良サプライヤー",
          "en": "Prime Supplier"
        },
        "desc": {
          "ja": "高品質ロットを8%割引で仕入れ、対象商品の需要+16%、ブランド力+3、永続仕入れ効率+3%。",
          "en": "Procure quality stock at 8% off, +16% product demand, +3 Brand, and permanent -3% procurement cost."
        }
      },
      {
        "id": "just_in_time",
        "type": "operation",
        "category": "procurement",
        "rarity": "rare",
        "modelScope": "wholesale",
        "apCost": 1,
        "cashCost": 0,
        "dynamicCashTag": "wholesale_jit",
        "effectType": "wholesale_jit",
        "params": {
          "costMult": 0.88,
          "draw": 1
        },
        "name": {
          "ja": "ジャストインタイム調達",
          "en": "Just-In-Time Sourcing"
        },
        "desc": {
          "ja": "販売中の全商品に対し、今月の予測需要に合わせて不足分を12%割引で無駄なく補充。カードを1枚引く。",
          "en": "Restock every active product precisely to forecasted demand at 12% off. Draw 1 card."
        }
      },
      {
        "id": "exclusive_lot",
        "type": "operation",
        "category": "procurement",
        "rarity": "rare",
        "modelScope": "wholesale",
        "apCost": 2,
        "cashCost": 0,
        "dynamicCashTag": "wholesale_excl",
        "effectType": "wholesale_exclusive",
        "params": {
          "batchMult": 1.25,
          "costMult": 0.86,
          "brandGain": 5,
          "qualityBonus": 0.22
        },
        "name": {
          "ja": "限定ロット買い付け",
          "en": "Exclusive Lot Buyout"
        },
        "desc": {
          "ja": "高単価ティア2〜3商品を14%割引で独占仕入れ（需要+22%、寿命+2か月）。ブランド力+5。",
          "en": "Acquire an exclusive Tier 2-3 lot at 14% off (+22% demand, +2 mo lifespan). +5 Brand."
        }
      },
      {
        "id": "basic_marketing",
        "type": "operation",
        "category": "marketing",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 180000,
        "effectType": "marketing_boost",
        "params": {
          "demandPct": 0.22,
          "brandGain": 2,
          "customerGain": 35
        },
        "name": {
          "ja": "基礎マーケティング",
          "en": "Basic Marketing"
        },
        "desc": {
          "ja": "今月の全商品需要+22%、ブランド力+2、顧客基盤+35。",
          "en": "+22% demand across all products this month, +2 Brand, +35 Customers."
        }
      },
      {
        "id": "neon_ads",
        "type": "operation",
        "category": "marketing",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 420000,
        "effectType": "marketing_boost",
        "params": {
          "demandPct": 0.44,
          "brandGain": 3,
          "customerGain": 75
        },
        "name": {
          "ja": "ネオン広告",
          "en": "Neon Billboards"
        },
        "desc": {
          "ja": "都市中心部にホロ広告を展開。今月の需要+44%、ブランド力+3、顧客基盤+75。",
          "en": "Deploy megacity holo-ads. +44% demand this month, +3 Brand, +75 Customers."
        }
      },
      {
        "id": "viral_campaign",
        "type": "operation",
        "category": "marketing",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 520000,
        "effectType": "marketing_viral",
        "params": {
          "demandPct": 0.62,
          "brandGain": 5,
          "customerGain": 130,
          "brandScale": 0.004
        },
        "name": {
          "ja": "バイラルキャンペーン",
          "en": "Viral Campaign"
        },
        "desc": {
          "ja": "今月の需要+62%（ブランド力に応じて更に上昇）、ブランド力+5、顧客+130。処理能力不足時はクレーム発生の恐れ。",
          "en": "+62% demand (scales with Brand), +5 Brand, +130 Customers. May spawn complaints if Ops Capacity overflows."
        }
      },
      {
        "id": "targeted_ads",
        "type": "operation",
        "category": "marketing",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 300000,
        "effectType": "marketing_targeted",
        "params": {
          "demandPct": 0.26,
          "customerGain": 145,
          "insightBonusCustomers": 90,
          "brandGain": 2
        },
        "name": {
          "ja": "ターゲット広告",
          "en": "Targeted Ads"
        },
        "desc": {
          "ja": "今月の需要+26%、顧客基盤+145、ブランド力+2。市場インサイト保有時はさらに顧客+90・需要+15%。",
          "en": "+26% demand, +145 Customers, +2 Brand. With Market Insight: extra +90 Customers & +15% demand."
        }
      },
      {
        "id": "brand_showcase",
        "type": "operation",
        "category": "marketing",
        "rarity": "rare",
        "modelScope": "both",
        "apCost": 2,
        "cashCost": 850000,
        "effectType": "marketing_showcase",
        "params": {
          "brandGain": 9,
          "demandPct": 0.3,
          "customerGain": 110,
          "marginBonus": 0.08
        },
        "name": {
          "ja": "ブランドショーケース",
          "en": "Brand Showcase"
        },
        "desc": {
          "ja": "ブランド力+9、今月の需要+30%、利益率+8%、顧客+110。高級路線とEXIT企業価値の大幅向上に有効。",
          "en": "+9 Brand, +30% demand, +8% margin this month, +110 Customers. Strong for Luxury & EXIT builds."
        }
      },
      {
        "id": "clearance_sale",
        "type": "operation",
        "category": "sales",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 0,
        "effectType": "sales_clearance",
        "params": {
          "demandPct": 0.45,
          "pricePenalty": -0.14,
          "purgeOverstock": true
        },
        "name": {
          "ja": "クリアランスセール",
          "en": "Clearance Sale"
        },
        "desc": {
          "ja": "今月の需要+45%（販売単価-14%）。手札の「過剰在庫」をすべて除外し、滞留資産を即時現金化。",
          "en": "+45% demand this month (-14% selling price). Purges any Overstock trouble in hand and liquidates aging stock."
        }
      },
      {
        "id": "dynamic_pricing",
        "type": "operation",
        "category": "sales",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 180000,
        "effectType": "sales_dynamic_pricing",
        "params": {
          "marginBonus": 0.16,
          "demandPct": 0.1
        },
        "name": {
          "ja": "ダイナミックプライシング",
          "en": "Dynamic Pricing"
        },
        "desc": {
          "ja": "需要弾力性をリアルタイム制御。今月の販売価格・利益率を+16%押し上げ、需要も+10%。",
          "en": "Real-time algorithmic pricing. Boosts effective revenue/margin by +16% and demand by +10% this month."
        }
      },
      {
        "id": "subscription_bundle",
        "type": "operation",
        "category": "sales",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 220000,
        "effectType": "sales_subscription",
        "params": {
          "repeatBoost": 0.35,
          "customerGain": 95,
          "brandGain": 2
        },
        "name": {
          "ja": "サブスクバンドル",
          "en": "Subscription Bundle"
        },
        "desc": {
          "ja": "今月のリピート購買率+35%、顧客基盤+95、ブランド力+2。顧客基盤重視戦略の主力。",
          "en": "+35% repeat customer demand this month, +95 Customers, +2 Brand. Core of Retention builds."
        }
      },
      {
        "id": "b2b_direct_deal",
        "type": "operation",
        "category": "sales",
        "rarity": "rare",
        "modelScope": "both",
        "apCost": 2,
        "cashCost": 300000,
        "effectType": "sales_b2b",
        "params": {
          "opsShare": 0.35,
          "marginRate": 0.42
        },
        "name": {
          "ja": "法人ダイレクト契約",
          "en": "B2B Direct Contract"
        },
        "desc": {
          "ja": "販売中商品と運営能力に応じた大口法人契約を締結し、今月の売上と現金を大幅加算（販売中商品が1件以上必要）。",
          "en": "Close a corporate bulk deal scaled to your active catalog & Ops Capacity, adding immediate revenue and cash."
        }
      },
      {
        "id": "market_research",
        "type": "operation",
        "category": "research",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 80000,
        "effectType": "research_insight",
        "params": {
          "insightGain": 1,
          "draw": 1
        },
        "name": {
          "ja": "市場調査",
          "en": "Market Research"
        },
        "desc": {
          "ja": "市場インサイト+1（開発失敗防止・仕入れ15%割引・広告強化）を獲得し、カードを1枚引く。",
          "en": "Gain +1 Market Insight (prevents R&D mismatch, -15% procurement cost, boosts ads) and draw 1 card."
        }
      },
      {
        "id": "market_scan",
        "type": "operation",
        "category": "research",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 120000,
        "effectType": "research_scan",
        "params": {
          "demandPct": 0.24,
          "draw": 1,
          "insightGain": 1
        },
        "name": {
          "ja": "マーケットスキャン",
          "en": "Market Scan"
        },
        "desc": {
          "ja": "主力商品カテゴリーの今月需要+24%、市場インサイト+1、カードを1枚引く。",
          "en": "+24% demand for your lead category this month, +1 Market Insight, draw 1 card."
        }
      },
      {
        "id": "competitor_analysis",
        "type": "operation",
        "category": "research",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 150000,
        "effectType": "research_competitor",
        "params": {
          "brandGain": 3,
          "draw": 1,
          "negateNegDemand": true
        },
        "name": {
          "ja": "競合分析",
          "en": "Competitor Analysis"
        },
        "desc": {
          "ja": "今月の市場マイナス需要補正を打ち消し、ブランド力+3、カードを1枚引く。",
          "en": "Neutralize negative market demand penalties this month, +3 Brand, draw 1 card."
        }
      },
      {
        "id": "customer_survey",
        "type": "operation",
        "category": "research",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 100000,
        "effectType": "research_survey",
        "params": {
          "insightGain": 1,
          "customerGain": 65,
          "returnCut": 0.5,
          "purgeTrouble": true
        },
        "name": {
          "ja": "顧客調査",
          "en": "Customer Survey"
        },
        "desc": {
          "ja": "市場インサイト+1、顧客+65、今月の返品率を半減。手札/捨て札のトラブル1枚を解消。",
          "en": "+1 Market Insight, +65 Customers, halve return rate this month, and purge 1 Trouble card."
        }
      },
      {
        "id": "emergency_funding",
        "type": "operation",
        "category": "finance",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 0,
        "effectType": "finance_loan",
        "params": {
          "baseAmount": 2200000,
          "revScale": 0.25,
          "troubleId": "loan_repayment_notice"
        },
        "name": {
          "ja": "緊急資金調達",
          "en": "Emergency Financing"
        },
        "desc": {
          "ja": "事業規模に応じた運転資金を借入（現金・負債が増加）。捨て札に「借入金返済」1枚を追加。",
          "en": "Raise working capital via credit (increases Cash & Debt). Adds 1 Loan Repayment Notice to discard."
        }
      },
      {
        "id": "investor_pitch",
        "type": "operation",
        "category": "finance",
        "rarity": "rare",
        "modelScope": "both",
        "apCost": 2,
        "cashCost": 200000,
        "exhaust": true,
        "effectType": "finance_investor",
        "params": {
          "baseGrant": 3000000,
          "brandMult": 95000,
          "evRate": 0.04,
          "brandGain": 3
        },
        "name": {
          "ja": "投資家との交渉",
          "en": "Investor Negotiation"
        },
        "desc": {
          "ja": "ブランド力と企業価値に応じた無借金出資を獲得しブランド力+3。（使用後このデッキ周回から除外）",
          "en": "Secure debt-free strategic capital scaled by Brand & EV, +3 Brand. Exhausts after use."
        }
      },
      {
        "id": "debt_repayment",
        "type": "operation",
        "category": "finance",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 0,
        "effectType": "finance_repay",
        "params": {
          "repayRatio": 0.45,
          "discountRate": 0.1,
          "brandGain": 2,
          "drawIfZero": 1
        },
        "name": {
          "ja": "負債返済",
          "en": "Debt Repayment"
        },
        "desc": {
          "ja": "手元資金で負債を10%金利割引で繰り上げ返済し「借入金返済」を1枚除外。無借金時はカード1枚ドロー＆利息収入。",
          "en": "Prepay debt with a 10% rebate and purge 1 Loan Notice. If debt-free, draw 1 card and earn treasury yield."
        }
      },
      {
        "id": "cashflow_hedge",
        "type": "operation",
        "category": "finance",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 0,
        "effectType": "finance_hedge",
        "params": {
          "fixedCostCut": 0.35,
          "logisticsCut": 0.25,
          "draw": 1
        },
        "name": {
          "ja": "キャッシュフローヘッジ",
          "en": "Cashflow Hedge"
        },
        "desc": {
          "ja": "今月の固定費-35%、物流費-25%。カードを1枚引く。",
          "en": "Cut this month's Fixed Costs by 35% and Logistics Costs by 25%. Draw 1 card."
        }
      },
      {
        "id": "cost_reduction",
        "type": "operation",
        "category": "operations",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 0,
        "effectType": "ops_cost_cut",
        "params": {
          "fixedCostCut": 0.26,
          "logisticsCut": 0.22,
          "opsTempBonus": 35
        },
        "name": {
          "ja": "コスト削減",
          "en": "Cost Reduction"
        },
        "desc": {
          "ja": "今月の固定費-26%、物流費-22%、今月の運営能力+35。",
          "en": "-26% Fixed Costs, -22% Logistics Costs, and +35 Ops Capacity this month."
        }
      },
      {
        "id": "ops_expansion",
        "type": "operation",
        "category": "operations",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 450000,
        "effectType": "ops_expand",
        "params": {
          "opsGain": 240,
          "opsPctGain": 0.28
        },
        "name": {
          "ja": "オペレーション拡充",
          "en": "Ops Expansion"
        },
        "desc": {
          "ja": "運営能力を永続的に増加（+240または現在値の+28%の大きい方）。売上拡大に伴う処理上限を解放。",
          "en": "Permanently increase Ops Capacity (+240 or +28%, whichever is higher) to scale fulfillment."
        }
      },
      {
        "id": "customer_support",
        "type": "operation",
        "category": "operations",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 90000,
        "effectType": "ops_support",
        "params": {
          "brandGain": 3,
          "customerGain": 45,
          "returnCut": 0.4,
          "purgeHandTrouble": 1
        },
        "name": {
          "ja": "顧客サポート",
          "en": "Customer Support"
        },
        "desc": {
          "ja": "ブランド力+3、顧客+45、今月の返品率-40%。手札のトラブルカード1枚を即座に解消・除外。",
          "en": "+3 Brand, +45 Customers, -40% return rate this month. Resolves & purges 1 Trouble card in hand."
        }
      },
      {
        "id": "restructuring",
        "type": "operation",
        "category": "operations",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 120000,
        "effectType": "ops_restructure",
        "params": {
          "draw": 1,
          "fixedCostCut": 0.15
        },
        "name": {
          "ja": "業務リストラクチャリング",
          "en": "Ops Restructuring"
        },
        "desc": {
          "ja": "デッキ圧縮：手札または捨て札の不要カード（トラブル含む）を1枚永久削除。今月の固定費-15%、1枚ドロー。",
          "en": "Deck Compression: permanently remove 1 unwanted card (incl. Trouble) from hand/discard. -15% fixed cost, draw 1."
        }
      },
      {
        "id": "ai_assist",
        "type": "operation",
        "category": "special",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 0,
        "cashCost": 160000,
        "oncePerTurn": true,
        "effectType": "special_ai_assist",
        "params": {
          "apGain": 1,
          "draw": 2
        },
        "name": {
          "ja": "AI業務支援",
          "en": "AI Ops Assist"
        },
        "desc": {
          "ja": "AP+1、カードを2枚引く。（1ターン1回まで・AP獲得上限あり）",
          "en": "Gain +1 AP and draw 2 cards. (Limit once per turn; subject to AP gain cap.)"
        }
      },
      {
        "id": "overclock",
        "type": "operation",
        "category": "special",
        "rarity": "rare",
        "modelScope": "both",
        "apCost": 0,
        "cashCost": 250000,
        "exhaust": true,
        "oncePerTurn": true,
        "effectType": "special_overclock",
        "params": {
          "apGain": 2,
          "opsTempPct": 0.3,
          "troubleId": "burnout"
        },
        "name": {
          "ja": "オーバークロック",
          "en": "Overclock"
        },
        "desc": {
          "ja": "AP+2、今月の運営能力+30%。捨て札に「業務疲弊」1枚を追加。（使用後除外・1ターン1回）",
          "en": "Gain +2 AP and +30% Ops Capacity this month. Adds 1 Burnout to discard. Exhausts."
        }
      },
      {
        "id": "cyber_pivot",
        "type": "operation",
        "category": "special",
        "rarity": "rare",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 300000,
        "exhaust": true,
        "oncePerTurn": true,
        "effectType": "special_pivot",
        "params": {
          "redraw": 5,
          "apGain": 1,
          "insightGain": 1
        },
        "name": {
          "ja": "サイバーピボット",
          "en": "Cyber Pivot"
        },
        "desc": {
          "ja": "手札を全て捨てて5枚引き直し、AP+1、市場インサイト+1。（使用後除外）",
          "en": "Discard your hand, draw 5 fresh cards, +1 AP, +1 Market Insight. Exhausts."
        }
      },
      {
        "id": "autonomous_logistics_ai",
        "type": "protocol",
        "category": "protocol",
        "rarity": "rare",
        "modelScope": "both",
        "apCost": 2,
        "cashCost": 1800000,
        "maintenanceCost": 420000,
        "maxStacks": 1,
        "protocolEffects": {
          "opsFlat": 420,
          "opsPct": 0.35,
          "logisticsCut": 0.3
        },
        "name": {
          "ja": "自律型物流AI",
          "en": "Autonomous Logistics AI"
        },
        "desc": {
          "ja": "【永続】運営能力+420かつ+35%、物流費-30%。（維持費 42万円/月・重複不可）",
          "en": "[Permanent] +420 & +35% Ops Capacity, -30% logistics cost. (Maint: ¥420k/mo, Unique)"
        }
      },
      {
        "id": "crm_system",
        "type": "protocol",
        "category": "protocol",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 950000,
        "maintenanceCost": 220000,
        "maxStacks": 2,
        "protocolEffects": {
          "repeatBoost": 0.22,
          "customerDecayCut": 0.3,
          "monthlyCustomers": 45
        },
        "name": {
          "ja": "CRMシステム",
          "en": "CRM System"
        },
        "desc": {
          "ja": "【永続】リピート需要+22%、顧客離脱率-30%、毎ターン顧客+45。（維持費 22万円/月・最大2）",
          "en": "[Permanent] +22% repeat demand, -30% customer churn, +45 Customers/mo. (Maint: ¥220k/mo, Max 2)"
        }
      },
      {
        "id": "auto_price_opt",
        "type": "protocol",
        "category": "protocol",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 1250000,
        "maintenanceCost": 280000,
        "maxStacks": 1,
        "protocolEffects": {
          "marginBonus": 0.12,
          "priceWarShield": 0.5
        },
        "name": {
          "ja": "自動価格最適化",
          "en": "Auto Price Optimizer"
        },
        "desc": {
          "ja": "【永続】全商品の実効利益率+12%、価格競争イベントの悪影響を半減。（維持費 28万円/月・重複不可）",
          "en": "[Permanent] +12% effective gross margin, halves price-war penalties. (Maint: ¥280k/mo, Unique)"
        }
      },
      {
        "id": "drone_delivery_net",
        "type": "protocol",
        "category": "protocol",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 2,
        "cashCost": 1450000,
        "maintenanceCost": 320000,
        "maxStacks": 2,
        "protocolEffects": {
          "opsFlat": 300,
          "demandPct": 0.16,
          "logisticsCut": 0.18
        },
        "name": {
          "ja": "無人配送ネットワーク",
          "en": "Drone Delivery Network"
        },
        "desc": {
          "ja": "【永続】運営能力+300、全商品需要+16%、物流費-18%。（維持費 32万円/月・最大2）",
          "en": "[Permanent] +300 Ops Capacity, +16% demand, -18% logistics cost. (Maint: ¥320k/mo, Max 2)"
        }
      },
      {
        "id": "lean_operations",
        "type": "protocol",
        "category": "protocol",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 800000,
        "maintenanceCost": 160000,
        "maxStacks": 2,
        "protocolEffects": {
          "fixedCostCut": 0.22,
          "troubleMitigation": 0.5
        },
        "name": {
          "ja": "リーンオペレーション",
          "en": "Lean Operations"
        },
        "desc": {
          "ja": "【永続】月次固定費-22%、業務負荷によるトラブルカード発生率を半減。（維持費 16万円/月・最大2）",
          "en": "[Permanent] -22% monthly fixed overhead, halves operational trouble generation. (Maint: ¥160k/mo, Max 2)"
        }
      },
      {
        "id": "distributed_supply",
        "type": "protocol",
        "category": "protocol",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 1200000,
        "maintenanceCost": 260000,
        "maxStacks": 1,
        "protocolEffects": {
          "cogsCut": 0.12,
          "procurementCut": 0.14,
          "supplyShockShield": 0.5
        },
        "name": {
          "ja": "分散型サプライチェーン",
          "en": "Distributed Supply Chain"
        },
        "desc": {
          "ja": "【永続】原価・仕入れ単価を12〜14%削減、供給網ショックを半減。（維持費 26万円/月・重複不可）",
          "en": "[Permanent] -12% COGS / -14% procurement cost, halves supply shock events. (Maint: ¥260k/mo, Unique)"
        }
      },
      {
        "id": "ai_customer_support",
        "type": "protocol",
        "category": "protocol",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 1100000,
        "maintenanceCost": 240000,
        "maxStacks": 1,
        "protocolEffects": {
          "returnCut": 0.5,
          "monthlyBrand": 1.5,
          "autoShieldTrouble": 1
        },
        "name": {
          "ja": "AIカスタマーサポート",
          "en": "AI Customer Support"
        },
        "desc": {
          "ja": "【永続】返品率-50%、毎ターンブランド力+1.5、毎ターン手札トラブルの罰則を1件自動無効化。（維持費 24万円/月）",
          "en": "[Permanent] -50% return rate, +1.5 Brand/mo, auto-neutralizes 1 Trouble penalty/turn. (Maint: ¥240k/mo)"
        }
      },
      {
        "id": "brand_ecosystem",
        "type": "protocol",
        "category": "protocol",
        "rarity": "rare",
        "modelScope": "both",
        "apCost": 2,
        "cashCost": 1950000,
        "maintenanceCost": 390000,
        "maxStacks": 1,
        "protocolEffects": {
          "monthlyBrand": 2.5,
          "evMultipleBonus": 0.2,
          "demandPct": 0.16
        },
        "name": {
          "ja": "ブランドエコシステム",
          "en": "Brand Ecosystem"
        },
        "desc": {
          "ja": "【永続】毎ターンブランド力+2.5、需要+16%、企業価値評価+20%。（維持費 39万円/月・重複不可）",
          "en": "[Permanent] +2.5 Brand/mo, +16% demand, +20% Enterprise Value bonus. (Maint: ¥390k/mo, Unique)"
        }
      },
      {
        "id": "smart_inventory",
        "type": "protocol",
        "category": "protocol",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 850000,
        "maintenanceCost": 180000,
        "maxStacks": 1,
        "protocolEffects": {
          "storageCut": 0.45,
          "lifespanBonus": 2,
          "opsFlat": 75
        },
        "name": {
          "ja": "スマート在庫管理",
          "en": "Smart Inventory"
        },
        "desc": {
          "ja": "【永続】保管費-45%、新規商品の寿命+2か月、運営能力+75。（維持費 18万円/月・重複不可）",
          "en": "[Permanent] -45% storage cost, +2 mo lifespan on new products, +75 Ops Capacity. (Maint: ¥180k/mo, Unique)"
        }
      },
      {
        "id": "auto_ad_engine",
        "type": "protocol",
        "category": "protocol",
        "rarity": "uncommon",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 1350000,
        "maintenanceCost": 330000,
        "maxStacks": 2,
        "protocolEffects": {
          "demandPct": 0.2,
          "monthlyCustomers": 80
        },
        "name": {
          "ja": "自動広告運用",
          "en": "Automated Ad Engine"
        },
        "desc": {
          "ja": "【永続】AP消費なしで毎ターン全商品需要+20%、顧客+80。（維持費 33万円/月・最大2）",
          "en": "[Permanent] Automatic +20% demand and +80 Customers every turn with 0 AP. (Maint: ¥330k/mo, Max 2)"
        }
      },
      {
        "id": "cyber_security_mesh",
        "type": "protocol",
        "category": "protocol",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 750000,
        "maintenanceCost": 160000,
        "maxStacks": 1,
        "protocolEffects": {
          "evMultipleBonus": 0.1,
          "opsPct": 0.12,
          "outageShield": true
        },
        "name": {
          "ja": "サイバー防衛メッシュ",
          "en": "Cyber Security Mesh"
        },
        "desc": {
          "ja": "【永続】システム障害を無効化、運営能力+12%、企業価値評価+10%。（維持費 16万円/月・重複不可）",
          "en": "[Permanent] Blocks system outage penalties, +12% Ops Capacity, +10% EV bonus. (Maint: ¥160k/mo, Unique)"
        }
      },
      {
        "id": "return_handling",
        "type": "trouble",
        "category": "trouble",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 120000,
        "purgeOnPlay": true,
        "troublePenalty": {
          "cashLoss": 280000,
          "brandLoss": 1.5
        },
        "name": {
          "ja": "返品対応",
          "en": "Return Handling"
        },
        "desc": {
          "ja": "【トラブル】手札に残すと返金損失28万円＆ブランド-1.5。1AP+12万円で対処しデッキから除外。",
          "en": "[Trouble] If held at turn end: -¥280k loss & -1.5 Brand. Play (1 AP + ¥120k) to resolve & purge."
        }
      },
      {
        "id": "customer_complaint",
        "type": "trouble",
        "category": "trouble",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 100000,
        "purgeOnPlay": true,
        "troublePenalty": {
          "brandLoss": 3,
          "customerLossPct": 0.05
        },
        "name": {
          "ja": "顧客クレーム",
          "en": "Customer Complaint"
        },
        "desc": {
          "ja": "【トラブル】手札に残すとブランド-3＆顧客-5%。1AP+10万円で謝罪対応し除外。",
          "en": "[Trouble] If held at turn end: -3 Brand & -5% Customers. Play (1 AP + ¥100k) to resolve & purge."
        }
      },
      {
        "id": "overstock",
        "type": "trouble",
        "category": "trouble",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 80000,
        "purgeOnPlay": true,
        "troublePenalty": {
          "cashLoss": 240000,
          "demandPenalty": 0.1
        },
        "name": {
          "ja": "過剰在庫",
          "en": "Overstock"
        },
        "desc": {
          "ja": "【トラブル】手札に残すと保管損24万円＆需要-10%。1AP+8万円（またはクリアランスセール）で除外。",
          "en": "[Trouble] If held at turn end: -¥240k storage loss & -10% demand. Play (1 AP + ¥80k) or Clearance Sale to purge."
        }
      },
      {
        "id": "system_outage",
        "type": "trouble",
        "category": "trouble",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 180000,
        "purgeOnPlay": true,
        "troublePenalty": {
          "opsPenaltyPct": 0.25,
          "cashLoss": 200000
        },
        "name": {
          "ja": "システム障害",
          "en": "System Outage"
        },
        "desc": {
          "ja": "【トラブル】手札に残すと今月の運営能力-25%＆復旧損20万円。1AP+18万円で復旧し除外。",
          "en": "[Trouble] If held at turn end: -25% Ops Capacity & -¥200k loss. Play (1 AP + ¥180k) to fix & purge."
        }
      },
      {
        "id": "loan_repayment_notice",
        "type": "trouble",
        "category": "trouble",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 250000,
        "purgeOnPlay": true,
        "troublePenalty": {
          "cashLoss": 220000,
          "brandLoss": 1
        },
        "name": {
          "ja": "借入金返済",
          "en": "Loan Repayment Notice"
        },
        "desc": {
          "ja": "【トラブル】手札に残すと遅延手数料22万円＆ブランド-1。1AP+25万円（元本返済に充当）で除外。",
          "en": "[Trouble] If held at turn end: -¥220k late fee & -1 Brand. Play (1 AP + ¥250k toward principal) to purge."
        }
      },
      {
        "id": "tech_debt",
        "type": "trouble",
        "category": "trouble",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 160000,
        "purgeOnPlay": true,
        "troublePenalty": {
          "fixedCostPct": 0.16,
          "cashLoss": 150000
        },
        "name": {
          "ja": "技術的負債",
          "en": "Technical Debt"
        },
        "desc": {
          "ja": "【トラブル】手札に残すと固定費+16%＆保守損15万円。1AP+16万円でリファクタリングし除外。",
          "en": "[Trouble] If held at turn end: +16% fixed cost & -¥150k loss. Play (1 AP + ¥160k) to refactor & purge."
        }
      },
      {
        "id": "admin_overhead",
        "type": "trouble",
        "category": "trouble",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 0,
        "purgeOnPlay": true,
        "troublePenalty": {
          "cashLoss": 160000
        },
        "name": {
          "ja": "管理業務",
          "en": "Admin Overhead"
        },
        "desc": {
          "ja": "【トラブル】手札を圧迫し、残すと事務損失16万円。1APで処理してデッキから除外。",
          "en": "[Trouble] Clogs hand; if held at turn end: -¥160k overhead loss. Play (1 AP) to clear & purge."
        }
      },
      {
        "id": "burnout",
        "type": "trouble",
        "category": "trouble",
        "rarity": "common",
        "modelScope": "both",
        "apCost": 1,
        "cashCost": 0,
        "purgeOnPlay": true,
        "troublePenalty": {
          "nextApPenalty": 1
        },
        "name": {
          "ja": "業務疲弊",
          "en": "Operational Burnout"
        },
        "desc": {
          "ja": "【トラブル】手札に残すと翌ターンのAP-1。1AP消費して休息・回復し除外。",
          "en": "[Trouble] If held at turn end: -1 AP next turn. Play (1 AP) to recover & purge."
        }
      }
    ]
  },
  "products": [
    {
      "id": "smart_wear",
      "category": "cyber_gear",
      "tier": 1,
      "basePrice": 18000,
      "unitCostRd": 6800,
      "unitCostWholesale": 10600,
      "baseDemand": 115,
      "demandVolatility": 0.14,
      "lifespan": 10,
      "devCost": 650000,
      "devTurns": 1,
      "wholesaleBatchUnits": 110,
      "name": {
        "ja": "スマートウェア",
        "en": "Smart Wear"
      },
      "desc": {
        "ja": "生体モニタリング機能を備えた次世代アパレル。安定した回転率。",
        "en": "Biometric-enabled apparel with steady urban turnover."
      }
    },
    {
      "id": "portable_energy_cell",
      "category": "mobility_energy",
      "tier": 1,
      "basePrice": 12500,
      "unitCostRd": 4800,
      "unitCostWholesale": 7400,
      "baseDemand": 155,
      "demandVolatility": 0.12,
      "lifespan": 12,
      "devCost": 550000,
      "devTurns": 1,
      "wholesaleBatchUnits": 150,
      "name": {
        "ja": "ポータブルエネルギーセル",
        "en": "Portable Energy Cell"
      },
      "desc": {
        "ja": "高密度マイクロバッテリー。薄利多売・生活必需品枠の定番。",
        "en": "High-density micro battery cell. Staple high-volume essential."
      }
    },
    {
      "id": "cyber_prosthetic_acc",
      "category": "cyber_gear",
      "tier": 1,
      "basePrice": 26000,
      "unitCostRd": 9600,
      "unitCostWholesale": 15200,
      "baseDemand": 85,
      "demandVolatility": 0.18,
      "lifespan": 10,
      "devCost": 780000,
      "devTurns": 1,
      "wholesaleBatchUnits": 85,
      "name": {
        "ja": "サイバー義肢用アクセサリー",
        "en": "Cybernetic Prosthetic Accessories"
      },
      "desc": {
        "ja": "カスタム外装と神経保護パーツ。ニッチだが高単価。",
        "en": "Custom shells and neural guards. Niche market with strong margins."
      }
    },
    {
      "id": "virtual_avatar",
      "category": "home_ai",
      "tier": 1,
      "basePrice": 15000,
      "unitCostRd": 4500,
      "unitCostWholesale": 8400,
      "baseDemand": 135,
      "demandVolatility": 0.22,
      "lifespan": 8,
      "devCost": 700000,
      "devTurns": 1,
      "wholesaleBatchUnits": 130,
      "name": {
        "ja": "仮想空間用アバター",
        "en": "Virtual Space Avatar"
      },
      "desc": {
        "ja": "高精細メタバース用アバターパック。流行の影響を受けやすい。",
        "en": "High-fidelity metaverse identity suite. Sensitive to trend waves."
      }
    },
    {
      "id": "ar_contact_lens",
      "category": "optics_neuro",
      "tier": 2,
      "basePrice": 46000,
      "unitCostRd": 16500,
      "unitCostWholesale": 26800,
      "baseDemand": 130,
      "demandVolatility": 0.18,
      "lifespan": 11,
      "devCost": 1800000,
      "devTurns": 2,
      "wholesaleBatchUnits": 120,
      "name": {
        "ja": "拡張現実コンタクトレンズ",
        "en": "AR Contact Lenses"
      },
      "desc": {
        "ja": "網膜投影HUDを内蔵したARレンズ。都市層の主力トレンド商品。",
        "en": "Retinal-HUD AR lenses. Flagship mainstream cyberpunk wearables."
      }
    },
    {
      "id": "encrypted_comm",
      "category": "optics_neuro",
      "tier": 2,
      "basePrice": 58000,
      "unitCostRd": 21000,
      "unitCostWholesale": 34000,
      "baseDemand": 105,
      "demandVolatility": 0.15,
      "lifespan": 12,
      "devCost": 2100000,
      "devTurns": 2,
      "wholesaleBatchUnits": 95,
      "name": {
        "ja": "個人向け暗号化通信端末",
        "en": "Personal Encrypted Communicator"
      },
      "desc": {
        "ja": "巨大企業の監視網を回避する量子暗号端末。堅実な需要。",
        "en": "Quantum-encrypted personal handset bypassing megacorp surveillance."
      }
    },
    {
      "id": "compact_delivery_drone",
      "category": "mobility_energy",
      "tier": 2,
      "basePrice": 72000,
      "unitCostRd": 27000,
      "unitCostWholesale": 42500,
      "baseDemand": 95,
      "demandVolatility": 0.17,
      "lifespan": 11,
      "devCost": 2400000,
      "devTurns": 2,
      "wholesaleBatchUnits": 90,
      "name": {
        "ja": "小型配送ドローン",
        "en": "Compact Delivery Drone"
      },
      "desc": {
        "ja": "自律飛行型パーソナルドローン。物流需要の高まりで好調。",
        "en": "Autonomous personal courier drone riding urban logistics growth."
      }
    },
    {
      "id": "stealth_pack",
      "category": "cyber_gear",
      "tier": 2,
      "basePrice": 38000,
      "unitCostRd": 14000,
      "unitCostWholesale": 22000,
      "baseDemand": 145,
      "demandVolatility": 0.16,
      "lifespan": 10,
      "devCost": 1500000,
      "devTurns": 1,
      "wholesaleBatchUnits": 140,
      "name": {
        "ja": "都市型ステルスバックパック",
        "en": "Urban Stealth Backpack"
      },
      "desc": {
        "ja": "電磁遮蔽ポケットと太陽光発電シートを備えた機能バッグ。",
        "en": "EMP-shielded commuter pack with woven solar charging fabric."
      }
    },
    {
      "id": "home_hologram",
      "category": "home_ai",
      "tier": 2,
      "basePrice": 86000,
      "unitCostRd": 31000,
      "unitCostWholesale": 50500,
      "baseDemand": 110,
      "demandVolatility": 0.19,
      "lifespan": 12,
      "devCost": 2800000,
      "devTurns": 2,
      "wholesaleBatchUnits": 100,
      "name": {
        "ja": "家庭用ホログラム端末",
        "en": "Home Hologram Terminal"
      },
      "desc": {
        "ja": "立体映像で遠隔会議・娯楽を実現するリビング中核デバイス。",
        "en": "Volumetric display hub for telepresence and immersive entertainment."
      }
    },
    {
      "id": "ai_companion",
      "category": "home_ai",
      "tier": 3,
      "basePrice": 155000,
      "unitCostRd": 52000,
      "unitCostWholesale": 88000,
      "baseDemand": 125,
      "demandVolatility": 0.2,
      "lifespan": 13,
      "devCost": 5200000,
      "devTurns": 2,
      "wholesaleBatchUnits": 110,
      "name": {
        "ja": "AIコンパニオン",
        "en": "AI Companion"
      },
      "desc": {
        "ja": "感情適応型パーソナルAIコア。高いリピート率とブランド価値。",
        "en": "Emotion-adaptive personal AI core driving high retention and brand equity."
      }
    },
    {
      "id": "neuro_interface",
      "category": "optics_neuro",
      "tier": 3,
      "basePrice": 215000,
      "unitCostRd": 74000,
      "unitCostWholesale": 124000,
      "baseDemand": 105,
      "demandVolatility": 0.21,
      "lifespan": 14,
      "devCost": 6800000,
      "devTurns": 2,
      "wholesaleBatchUnits": 95,
      "name": {
        "ja": "ニューロインターフェース",
        "en": "Neuro-Interface"
      },
      "desc": {
        "ja": "非侵襲型ブレイン・マシン・リンク。最高峰の単価と成長性。",
        "en": "Non-invasive brain-machine link. Top-tier ticket size and margin."
      }
    },
    {
      "id": "biometric_sleep_pod",
      "category": "mobility_energy",
      "tier": 3,
      "basePrice": 178000,
      "unitCostRd": 64000,
      "unitCostWholesale": 104000,
      "baseDemand": 115,
      "demandVolatility": 0.16,
      "lifespan": 13,
      "devCost": 5800000,
      "devTurns": 2,
      "wholesaleBatchUnits": 100,
      "name": {
        "ja": "バイオメトリック睡眠ポッド",
        "en": "Biometric Sleep Pod"
      },
      "desc": {
        "ja": "都市生活者の疲労を最適回復する高付加価値リカバリー装置。",
        "en": "Precision neural-recovery sleep chamber for overworked megacity citizens."
      }
    }
  ],
  "events": [
    {
      "id": "ev_influencer",
      "kind": "positive",
      "minTurn": 1,
      "effect": {
        "demandPct": 0.35,
        "brandGain": 3,
        "customerGain": 90
      },
      "name": {
        "ja": "インフルエンサーによる商品紹介",
        "en": "Cyber-Influencer Spotlight"
      },
      "desc": {
        "ja": "人気ホロ配信者が自社ショップを紹介！今月の全商品需要+35%、ブランド力+3、顧客+90。",
        "en": "A top holo-streamer featured your store! +35% demand, +3 Brand, +90 Customers this month."
      }
    },
    {
      "id": "ev_competitor_exit",
      "kind": "positive",
      "minTurn": 2,
      "effect": {
        "demandPct": 0.28,
        "customerGain": 130,
        "marginBonus": 0.06
      },
      "name": {
        "ja": "競合ショップの撤退",
        "en": "Competitor Market Exit"
      },
      "desc": {
        "ja": "近隣地区の競合ECが事業撤退。今月の需要+28%、利益率+6%、顧客+130。",
        "en": "A rival sector store shut down. +28% demand, +6% margin, +130 Customers this month."
      }
    },
    {
      "id": "ev_cat_trend_optics",
      "kind": "positive",
      "minTurn": 1,
      "effect": {
        "category": "optics_neuro",
        "categoryDemandPct": 0.55,
        "demandPct": 0.12
      },
      "name": {
        "ja": "光学・神経デバイスの大流行",
        "en": "Optics & Neuro Boom"
      },
      "desc": {
        "ja": "都市部でAR・神経リンク端末がトレンド化。光学/神経カテゴリー需要+55%（その他+12%）。",
        "en": "AR & neural gadgets surge across the city. Optics/Neuro demand +55% (+12% others)."
      }
    },
    {
      "id": "ev_cat_trend_home_ai",
      "kind": "positive",
      "minTurn": 1,
      "effect": {
        "category": "home_ai",
        "categoryDemandPct": 0.55,
        "demandPct": 0.12
      },
      "name": {
        "ja": "ホームAIカテゴリーの流行",
        "en": "Home AI Trend Wave"
      },
      "desc": {
        "ja": "在宅ホロ端末とAIコンパニオンがSNSで話題に。ホームAIカテゴリー需要+55%（その他+12%）。",
        "en": "Volumetric hubs & AI companions go viral. Home AI demand +55% (+12% others)."
      }
    },
    {
      "id": "ev_wholesale_drop",
      "kind": "positive",
      "minTurn": 1,
      "effect": {
        "procurementCostDelta": -0.25,
        "rdCostDelta": -0.18
      },
      "name": {
        "ja": "仕入れ・部材価格の低下",
        "en": "Component & Wholesale Price Drop"
      },
      "desc": {
        "ja": "半導体・量産パーツの供給過剰でコスト低下。今月の仕入れ費-25%、開発費-18%。",
        "en": "Component oversupply lowers input prices. -25% procurement cost, -18% R&D cost this month."
      }
    },
    {
      "id": "ev_logistics_innovation",
      "kind": "positive",
      "minTurn": 1,
      "effect": {
        "logisticsCostDelta": -0.4,
        "opsTempPct": 0.25
      },
      "name": {
        "ja": "物流技術の革新",
        "en": "Logistics Grid Breakthrough"
      },
      "desc": {
        "ja": "都市地下チューブ配送網が高速化。今月の物流費-40%、運営能力+25%。",
        "en": "Subterranean mag-tube couriers upgraded. -40% logistics cost, +25% Ops Capacity this month."
      }
    },
    {
      "id": "ev_bulk_order_in",
      "kind": "positive",
      "minTurn": 2,
      "effect": {
        "instantCashBonus": 900000,
        "demandPct": 0.2
      },
      "name": {
        "ja": "大口注文の舞い込み",
        "en": "Unexpected Bulk Order"
      },
      "desc": {
        "ja": "都市インフラ企業からスポット発注を獲得！即時現金+90万円（売上計上）、今月の需要+20%。",
        "en": "A municipal contractor placed a spot order! +¥900k revenue/cash, +20% demand this month."
      }
    },
    {
      "id": "ev_rd_breakthrough",
      "kind": "positive",
      "minTurn": 1,
      "effect": {
        "rdCostDelta": -0.3,
        "advanceAllRd": 1,
        "brandGain": 2,
        "procurementCostDelta": -0.12
      },
      "name": {
        "ja": "開発技術の進歩",
        "en": "Fabrication Tech Advance"
      },
      "desc": {
        "ja": "新型ナノ造形ツールが公開。開発中プロジェクト1か月前進・今月の開発費-30%・仕入れ費-12%、ブランド+2。",
        "en": "Nano-fab tools released. Active R&D advances 1 mo, -30% R&D / -12% procurement cost, +2 Brand."
      }
    },
    {
      "id": "ev_neon_festival",
      "kind": "positive",
      "minTurn": 3,
      "effect": {
        "category": "cyber_gear",
        "categoryDemandPct": 0.45,
        "demandPct": 0.25,
        "customerGain": 80
      },
      "name": {
        "ja": "ネオン都市商戦フェスティバル",
        "en": "Neon Megacity Shopping Festival"
      },
      "desc": {
        "ja": "大規模サイバー商戦が開幕！サイバーギア需要+45%、全体需要+25%、顧客+80。",
        "en": "City-wide cyber shopping festival! Cyber Gear +45%, overall demand +25%, +80 Customers."
      }
    },
    {
      "id": "ev_wholesale_spike",
      "kind": "negative",
      "minTurn": 4,
      "effect": {
        "procurementCostDelta": 0.28,
        "rdCostDelta": 0.2,
        "supplyShock": true
      },
      "name": {
        "ja": "仕入れ価格の高騰",
        "en": "Wholesale & Parts Price Surge"
      },
      "desc": {
        "ja": "レアメタル規制により供給コストが上昇。今月の仕入れ費+28%、開発費+20%。（分散型サプライチェーンで半減）",
        "en": "Rare-earth tariffs push costs up. +28% procurement, +20% R&D cost this month. (Halved by Distributed Supply)"
      }
    },
    {
      "id": "ev_megacorp_price_war",
      "kind": "negative",
      "minTurn": 5,
      "effect": {
        "demandPct": -0.22,
        "marginBonus": -0.1,
        "priceWar": true
      },
      "name": {
        "ja": "大企業の値下げ攻勢",
        "en": "Megacorp Price War"
      },
      "desc": {
        "ja": "巨大財閥系ECがダンピング攻勢を開始。今月の需要-22%、利益率-10%。（自動価格最適化で半減）",
        "en": "Megacorp marketplaces slash prices aggressively. -22% demand, -10% margin. (Halved by Auto Price Optimizer)"
      }
    },
    {
      "id": "ev_return_spike",
      "kind": "negative",
      "minTurn": 4,
      "effect": {
        "returnRateAdd": 0.08,
        "troubleId": "return_handling"
      },
      "name": {
        "ja": "返品率の上昇",
        "en": "Return Rate Spike"
      },
      "desc": {
        "ja": "互換性トラブルの噂が拡散。今月の返品率+8%、捨て札に「返品対応」1枚追加。",
        "en": "Compatibility rumors trigger returns. +8% return rate this month & adds 1 Return Handling to discard."
      }
    },
    {
      "id": "ev_delivery_disruption",
      "kind": "negative",
      "minTurn": 4,
      "effect": {
        "opsTempPct": -0.25,
        "logisticsCostDelta": 0.3,
        "outageEvent": true
      },
      "name": {
        "ja": "配送システムの障害",
        "en": "Delivery Network Disruption"
      },
      "desc": {
        "ja": "都市配送AIに大規模バグ発生。今月の運営能力-25%、物流費+30%。（サイバー防衛メッシュで軽減）",
        "en": "City routing AI suffers cascading errors. -25% Ops Capacity, +30% logistics cost."
      }
    },
    {
      "id": "ev_market_contraction",
      "kind": "negative",
      "minTurn": 5,
      "effect": {
        "demandPct": -0.26
      },
      "name": {
        "ja": "市場の縮小",
        "en": "Urban Credit Contraction"
      },
      "desc": {
        "ja": "金融引き締めで個人消費が冷え込む。今月の全商品需要-26%。",
        "en": "Credit tightening cools consumer spending. -26% demand across all categories this month."
      }
    },
    {
      "id": "ev_ad_cost_spike",
      "kind": "negative",
      "minTurn": 4,
      "effect": {
        "marketingCostDelta": 0.45,
        "demandPct": -0.1
      },
      "name": {
        "ja": "広告費の高騰",
        "en": "Ad Network Auction Spike"
      },
      "desc": {
        "ja": "大企業の広告枠買い占めで単価高騰。今月のマーケティングカード費用+45%、需要-10%。",
        "en": "Megacorps corner ad slots. +45% Marketing card cash cost, -10% demand this month."
      }
    },
    {
      "id": "ev_lifespan_shortened",
      "kind": "negative",
      "minTurn": 6,
      "effect": {
        "lifespanDeltaAll": -1,
        "category": "mobility_energy",
        "categoryDemandPct": -0.18
      },
      "name": {
        "ja": "技術陳腐化・商品寿命の短縮",
        "en": "Rapid Tech Obsolescence"
      },
      "desc": {
        "ja": "新規格発表により既存製品の陳腐化が加速。販売中全商品の残り寿命-1か月、モビリティ系需要-18%。",
        "en": "New standards accelerate obsolescence. All active products lose 1 month lifespan; Mobility/Energy -18% demand."
      }
    },
    {
      "id": "ev_maintenance_surge",
      "kind": "negative",
      "minTurn": 5,
      "effect": {
        "fixedCostDelta": 0.3,
        "troubleId": "admin_overhead"
      },
      "name": {
        "ja": "システム維持費の増加",
        "en": "Cloud & Grid Fee Hike"
      },
      "desc": {
        "ja": "インフラ事業者がサーバー・電力料金を改定。今月の固定費+30%、捨て札に「管理業務」1枚追加。",
        "en": "Grid providers hike compute & power tariffs. +30% fixed costs this month & adds 1 Admin Overhead."
      }
    },
    {
      "id": "ev_grid_blackout",
      "kind": "negative",
      "minTurn": 6,
      "effect": {
        "opsTempPct": -0.2,
        "troubleId": "system_outage",
        "outageEvent": true
      },
      "name": {
        "ja": "ネオングリッド局地停電",
        "en": "Neon Grid Sector Blackout"
      },
      "desc": {
        "ja": "商業区画の電力供給が不安定化。今月の運営能力-20%、捨て札に「システム障害」1枚追加。",
        "en": "Commercial district power brownout. -20% Ops Capacity this month & adds 1 System Outage."
      }
    },
    {
      "id": "ev_supply_fragmentation",
      "kind": "negative",
      "minTurn": 5,
      "effect": {
        "cogsAddPct": 0.12,
        "supplyShock": true
      },
      "name": {
        "ja": "サプライチェーン分断",
        "en": "Supply Chain Fragmentation"
      },
      "desc": {
        "ja": "港湾封鎖で部品調達が遅延。今月の売上原価+12%。（分散型サプライチェーンで半減）",
        "en": "Port lockdown delays parts. +12% COGS this month. (Halved by Distributed Supply Chain)"
      }
    },
    {
      "id": "ev_choice_investor",
      "kind": "choice",
      "minTurn": 2,
      "name": {
        "ja": "投資家からの出資提案",
        "en": "Venture Capital Offer"
      },
      "desc": {
        "ja": "サイバーVCが成長資金の融資・出資を提案してきた。条件をどう判断するか？",
        "en": "A cyberpunk VC fund offers growth capital with strict covenants. How do you respond?"
      },
      "choices": [
        {
          "id": "accept_vc",
          "label": {
            "ja": "資金を受け入れる（現金+350万円 / 負債+200万円・管理業務+1）",
            "en": "Accept Package (+¥3.5M Cash / +¥2.0M Debt & +1 Admin Overhead)"
          },
          "effect": {
            "cashDelta": 3500000,
            "debtDelta": 2000000,
            "brandGain": 2,
            "troubleId": "admin_overhead"
          }
        },
        {
          "id": "decline_vc",
          "label": {
            "ja": "独立経営を維持する（ブランド+3・市場インサイト+1）",
            "en": "Stay Independent (+3 Brand, +1 Market Insight)"
          },
          "effect": {
            "brandGain": 3,
            "insightGain": 1
          }
        }
      ]
    },
    {
      "id": "ev_choice_megacorp_deal",
      "kind": "choice",
      "minTurn": 3,
      "name": {
        "ja": "大企業との独占契約",
        "en": "Megacorp Exclusive Deal"
      },
      "desc": {
        "ja": "メガコーポの物流モールから優先掲載の独占契約を持ちかけられた。",
        "en": "A megacorp mall offers featured placement in exchange for exclusivity and margin cuts."
      },
      "choices": [
        {
          "id": "sign_exclusive",
          "label": {
            "ja": "独占契約を結ぶ（今月需要+55%・顧客+160 / 利益率-12%・ブランド-3）",
            "en": "Sign Exclusivity (+55% Demand, +160 Customers / -12% Margin, -3 Brand)"
          },
          "effect": {
            "demandPct": 0.55,
            "customerGain": 160,
            "marginBonus": -0.12,
            "brandGain": -3
          }
        },
        {
          "id": "reject_exclusive",
          "label": {
            "ja": "独自ブランドを守る（ブランド+5・今月利益率+6%）",
            "en": "Protect Independence (+5 Brand, +6% Margin this month)"
          },
          "effect": {
            "brandGain": 5,
            "marginBonus": 0.06
          }
        }
      ]
    },
    {
      "id": "ev_choice_new_market",
      "kind": "choice",
      "minTurn": 3,
      "name": {
        "ja": "新市場セクターへの進出",
        "en": "New District Expansion"
      },
      "desc": {
        "ja": "新興の衛星居住区でEC需要が急拡大中。先行投資して参入するか？",
        "en": "A booming orbital commuter district opens up. Invest upfront to enter early?"
      },
      "choices": [
        {
          "id": "expand_sector",
          "label": {
            "ja": "先行投資で進出（現金-90万円 / 顧客+240・今月需要+30%・ブランド+4）",
            "en": "Invest & Enter (-¥900k Cash / +240 Customers, +30% Demand, +4 Brand)"
          },
          "requiresCash": 900000,
          "effect": {
            "cashDelta": -900000,
            "opExDelta": 900000,
            "customerGain": 240,
            "demandPct": 0.3,
            "brandGain": 4
          }
        },
        {
          "id": "skip_sector",
          "label": {
            "ja": "既存市場に集中（今月の固定費-20%）",
            "en": "Focus on Core Market (-20% Fixed Cost this month)"
          },
          "effect": {
            "fixedCostDelta": -0.2
          }
        }
      ]
    },
    {
      "id": "ev_choice_dump_unprofitable",
      "kind": "choice",
      "minTurn": 3,
      "name": {
        "ja": "不採算ラインの整理提案",
        "en": "Portfolio Cleanup Opportunity"
      },
      "desc": {
        "ja": "再生業者が旧型在庫や低収益ラインの一括引き取りを申し出た。",
        "en": "A liquidator offers to clear aging stock and streamline operations."
      },
      "choices": [
        {
          "id": "clean_portfolio",
          "label": {
            "ja": "整理を実行（現金+75万円・トラブル1枚除外 / ブランド-2）",
            "en": "Execute Cleanup (+¥750k Cash, purge 1 Trouble / -2 Brand)"
          },
          "effect": {
            "cashDelta": 750000,
            "purgeTrouble": 1,
            "brandGain": -2
          }
        },
        {
          "id": "keep_portfolio",
          "label": {
            "ja": "顧客向け保守を継続（ブランド+3・顧客+60）",
            "en": "Maintain Full Support (+3 Brand, +60 Customers)"
          },
          "effect": {
            "brandGain": 3,
            "customerGain": 60
          }
        }
      ]
    },
    {
      "id": "ev_choice_acquisition_offer",
      "kind": "choice",
      "minTurn": 6,
      "name": {
        "ja": "買収・資本提携の打診",
        "en": "Strategic Acquisition Inquiry"
      },
      "desc": {
        "ja": "大手コングロマリットから部分売却または提携の打診が届いた。",
        "en": "A conglomerate pitches a strategic buyout or minority alliance."
      },
      "choices": [
        {
          "id": "sell_data_rights",
          "label": {
            "ja": "データ提携のみ承諾（現金+180万円・運営能力+60 / ブランド-3）",
            "en": "License Data Only (+¥1.8M Cash, +60 Ops Capacity / -3 Brand)"
          },
          "effect": {
            "cashDelta": 1800000,
            "opsPermanentGain": 60,
            "brandGain": -3
          }
        },
        {
          "id": "counter_brand",
          "label": {
            "ja": "独立路線を公表しPRに活用（ブランド+6・今月需要+20%）",
            "en": "Reject Publicly for PR (+6 Brand, +20% Demand this month)"
          },
          "effect": {
            "brandGain": 6,
            "demandPct": 0.2
          }
        }
      ]
    },
    {
      "id": "ev_choice_ai_capex",
      "kind": "choice",
      "minTurn": 4,
      "name": {
        "ja": "AIシステムへの設備投資",
        "en": "AI Infrastructure Upgrade"
      },
      "desc": {
        "ja": "次世代オーケストレーションAIの割引導入枠が回ってきた。",
        "en": "A discounted enterprise AI automation cluster is available this month."
      },
      "choices": [
        {
          "id": "buy_ai_upgrade",
          "label": {
            "ja": "設備投資する（現金-120万円 / 運営能力+180・市場インサイト+1・技術的負債+1）",
            "en": "Invest (-¥1.2M Cash / +180 Ops Capacity, +1 Insight, +1 Tech Debt)"
          },
          "requiresCash": 1200000,
          "effect": {
            "cashDelta": -1200000,
            "opExDelta": 1200000,
            "opsPermanentGain": 180,
            "insightGain": 1,
            "troubleId": "tech_debt"
          }
        },
        {
          "id": "defer_ai",
          "label": {
            "ja": "見送って手元資金を温存（AP+1今月のみ）",
            "en": "Defer & Stay Nimble (+1 AP this month)"
          },
          "effect": {
            "apBonus": 1
          }
        }
      ]
    },
    {
      "id": "ev_choice_data_broker",
      "kind": "choice",
      "minTurn": 2,
      "name": {
        "ja": "地下データブローカーの取引",
        "en": "Underground Data Broker"
      },
      "desc": {
        "ja": "非公式な購買予測データセットが安く売りに出されている。",
        "en": "An illicit consumer telemetry dataset is on sale in the neon undernet."
      },
      "choices": [
        {
          "id": "buy_data",
          "label": {
            "ja": "購入する（現金-35万円 / 市場インサイト+2・今月需要+32% / クレーム+1）",
            "en": "Buy Dataset (-¥350k / +2 Insight, +32% Demand / +1 Complaint)"
          },
          "requiresCash": 350000,
          "effect": {
            "cashDelta": -350000,
            "opExDelta": 350000,
            "insightGain": 2,
            "demandPct": 0.32,
            "troubleId": "customer_complaint"
          }
        },
        {
          "id": "refuse_data",
          "label": {
            "ja": "コンプライアンスを重視（ブランド+2・返品率-3%）",
            "en": "Enforce Compliance (+2 Brand, -3% Return Rate this month)"
          },
          "effect": {
            "brandGain": 2,
            "returnRateAdd": -0.03
          }
        }
      ]
    },
    {
      "id": "ev_choice_indie_guild",
      "kind": "choice",
      "minTurn": 2,
      "name": {
        "ja": "独立系EC連合への参加",
        "en": "Indie Commerce Coalition"
      },
      "desc": {
        "ja": "独立系ネットショップ同士の共同配送・共同仕入れ連合から招待が届いた。",
        "en": "An alliance of independent e-commerce founders invites you to pool logistics."
      },
      "choices": [
        {
          "id": "join_guild",
          "label": {
            "ja": "共同配送に参加（現金-40万円 / 運営能力+90・今月物流費-35%）",
            "en": "Join Pool (-¥400k / +90 Ops Capacity, -35% Logistics this month)"
          },
          "requiresCash": 400000,
          "effect": {
            "cashDelta": -400000,
            "opExDelta": 400000,
            "opsPermanentGain": 90,
            "logisticsCostDelta": -0.35
          }
        },
        {
          "id": "stay_solo",
          "label": {
            "ja": "単独路線で機動力維持（今月AP+1・仕入れ/開発費-10%）",
            "en": "Stay Solo (+1 AP, -10% Supply/R&D Cost this month)"
          },
          "effect": {
            "apBonus": 1,
            "procurementCostDelta": -0.1,
            "rdCostDelta": -0.1
          }
        }
      ]
    }
  ],
  "i18n": {
    "ja": {
      "gameTitle": "EC SAGA",
      "gameSubtitle": "サイバーパンク EC経営ローグライク・デッキ構築DCG",
      "backToGarden": "← Gardenトップへ",
      "nav": {
        "newGame": "新規ゲーム",
        "resume": "ゲーム再開",
        "howto": "遊び方",
        "cardDex": "カード図鑑",
        "productDex": "商品図鑑",
        "stats": "プレイ統計",
        "settings": "設定",
        "saveExit": "保存して終了",
        "deck": "デッキ確認",
        "history": "経営履歴",
        "chart": "売上グラフ",
        "exitBtn": "事業売却 (EXIT)"
      },
      "title": {
        "tagline": "巨大企業が支配するネオン都市で、独立系ECショップを年商10億円またはEXIT3億円へ導け。",
        "startRandom": "新規ゲーム開始（事業モデルランダム）",
        "startTutorial": "チュートリアル付きで開始",
        "resumeBtn": "前回の続きから再開",
        "seedLabel": "乱数シード（任意・空欄でランダム）",
        "seedPlaceholder": "例: CYBER-2099",
        "noSave": "保存データなし",
        "modelInfoTitle": "事業モデル（開始時にランダム決定）",
        "modelRdTitle": "商品開発型 (R&D)",
        "modelRdDesc": "自社商品を開発して販売。開発費と期間が必要だが高利益率・高ブランド。生産コストは販売数に応じて発生。",
        "modelWhTitle": "仕入れ販売型 (WHOLESALE)",
        "modelWhDesc": "卸売から仕入れて即販売。立ち上がりが速く薄利多売に強いが、在庫リスクと価格競争の影響を受ける。"
      },
      "models": {
        "rd": "商品開発型",
        "wholesale": "仕入れ販売型"
      },
      "phases": {
        "event": "フェーズ1：市場イベント",
        "draw": "フェーズ2：ドロー",
        "decision": "フェーズ3：経営判断",
        "sales": "フェーズ4：販売処理",
        "settlement": "フェーズ5：月次決算",
        "crisis": "緊急資金繰り対応",
        "reward": "フェーズ6：カード獲得",
        "victory": "クリア達成！",
        "gameover": "ゲームオーバー"
      },
      "hud": {
        "date": "年月",
        "year": "年",
        "month": "月",
        "turn": "ターン",
        "cash": "現金残高",
        "rolling12": "直近12か月売上",
        "ev": "企業価値 (EV)",
        "exitNet": "想定EXIT純利益",
        "ap": "行動力 (AP)",
        "brand": "ブランド力",
        "customers": "顧客基盤",
        "ops": "運営能力",
        "debt": "負債残高",
        "insight": "市場インサイト",
        "monthlyRev": "前月売上",
        "monthlyProfit": "前月利益",
        "cumRev": "累計売上",
        "ceoGoal": "経営者ルート (年商10億円)",
        "exitGoal": "EXITルート (売却純利益3億円)",
        "endless": "エンドレスモード"
      },
      "board": {
        "marketEvent": "今月の市場イベント",
        "products": "商品管理エリア",
        "devQueue": "開発中プロジェクト",
        "protocols": "運営中のプロトコル",
        "metrics": "経営指標・今月予測",
        "forecastRev": "予想月間売上",
        "forecastProfit": "予想月間利益",
        "forecastUnits": "予想販売数 / 処理上限",
        "forecastFixed": "予想固定費・維持費",
        "forecastLogistics": "予想物流・保管費",
        "forecastInterest": "予想支払利息",
        "hand": "手札",
        "drawPile": "山札",
        "discardPile": "捨て札",
        "exhaustPile": "除外",
        "endTurn": "販売・月次決算へ進む",
        "spotAction": "緊急スポット調達 / 試作 (1AP)",
        "emergencyPanel": "救済・財務アクション",
        "emergencyLoan": "緊急融資を受ける",
        "emergencyLiquidate": "在庫・資産を緊急処分",
        "emergencyDownsize": "事業縮小（固定費削減）",
        "selectCardHint": "カードを選択すると詳細・コスト・使用条件を確認できます。",
        "playCard": "このカードを使用",
        "cannotPlay": "使用不可",
        "noProducts": "現在販売可能な商品がありません。仕入れ・開発または緊急スポット調達を実行してください。",
        "noProtocols": "稼働中のプロトコルはありません。",
        "priceAdjust": "価格調整",
        "stock": "在庫",
        "onDemand": "受注生産",
        "lifespan": "残寿命",
        "monthsUnit": "か月",
        "margin": "粗利率",
        "estDemand": "予想需要",
        "retireProtocol": "停止",
        "removeProduct": "終売"
      },
      "cardTypes": {
        "operation": "オペレーション",
        "protocol": "プロトコル",
        "trouble": "トラブル"
      },
      "categories": {
        "rd": "商品開発",
        "procurement": "仕入れ",
        "marketing": "マーケティング",
        "sales": "販売",
        "research": "市場調査",
        "finance": "財務",
        "operations": "業務管理",
        "special": "特殊",
        "protocol": "プロトコル",
        "trouble": "トラブル",
        "optics_neuro": "光学・神経",
        "home_ai": "ホームAI",
        "cyber_gear": "サイバーギア",
        "mobility_energy": "モビリティ・電力"
      },
      "rarities": {
        "common": "Common",
        "uncommon": "Uncommon",
        "rare": "Rare"
      },
      "reasons": {
        "wrong_phase": "現在は経営判断フェーズではありません",
        "not_enough_ap": "APが不足しています",
        "not_enough_cash": "現金が不足しています",
        "once_per_turn": "このカードは1ターンに1回までです",
        "wrong_model": "現在の事業モデルでは使用できません",
        "max_protocols": "プロトコル稼働枠が上限に達しています",
        "protocol_stack_limit": "このプロトコルは重複上限に達しています",
        "no_active_product": "対象となる販売中商品がありません",
        "product_slots_full": "商品管理枠が上限です（既存商品の補充・改良のみ可）",
        "credit_limit": "融資上限に達しています",
        "turn_play_cap": "1ターンのカード使用上限に達しました",
        "no_target_card": "対象となる不要カードがありません",
        "no_debt_and_empty": "返済対象がありません"
      },
      "reward": {
        "title": "フェーズ6：カード獲得",
        "subtitle": "経営デッキに追加するカードを1枚選択してください（スキップでデッキ圧縮を維持できます）。",
        "pick": "デッキに追加",
        "skip": "獲得をスキップして翌月へ"
      },
      "settlement": {
        "title": "月次決算レポート",
        "revenue": "月間売上",
        "cogs": "売上原価 (COGS)",
        "logistics": "物流・保管費",
        "opex": "販管・カード・開発費",
        "fixed": "固定費・プロトコル維持費",
        "interest": "支払利息",
        "returns": "返品・トラブル損失",
        "writeoff": "在庫廃棄損",
        "profit": "月間純利益",
        "cashEnd": "月末現金残高",
        "unitsSold": "販売個数",
        "proceed": "カード獲得フェーズへ"
      },
      "crisis": {
        "title": "資金ショート危機！緊急救済措置",
        "desc": "月次決算の結果、現金残高がマイナスになりました。融資・資産処分・事業縮小によってプラスへ回復できれば経営を継続できます。",
        "deficit": "現在の不足額",
        "acceptBankruptcy": "再起不能を受け入れる（ゲームオーバー）"
      },
      "exitModal": {
        "title": "事業売却 (EXIT) 評価レポート",
        "operatingVal": "事業収益価値（利益・売上・成長性）",
        "brandCustomerVal": "無形資産（ブランド・顧客・IP）",
        "inventoryVal": "棚卸資産評価（原価70%）",
        "evTotal": "企業価値 (EV)",
        "cashAdd": "売却方式（キャッシュフリー）",
        "debtDeduct": "負債一括返済（早期手数料5%含）",
        "feeDeduct": "売却アドバイザリー手数料 (4%)",
        "netProceeds": "想定EXIT純利益",
        "target": "EXITクリア目標：3億円以上",
        "execute": "事業売却を実行してEXITクリア！",
        "notReady": "目標の3億円に未達のため、まだEXITクリア条件を満たしていません。",
        "close": "閉じる"
      },
      "result": {
        "victoryCeo": "経営者ルート達成！",
        "victoryExit": "EXITルート達成！",
        "gameoverTitle": "経営破綻 — GAME OVER",
        "gameoverBankruptcy": "支払い義務を履行できず、利用可能な融資・資産処分手段も尽きました。",
        "gameoverCollapse": "販売可能な商品も新規仕入れ・開発の手段も失われました。",
        "continueEndless": "エンドレスモードで続ける",
        "backTitle": "タイトルへ戻る",
        "newRun": "新しい経営を始める",
        "firstClearSaved": "初回クリア記録をプレイ統計に保存しました。"
      },
      "settings": {
        "title": "設定",
        "language": "表示言語 / Language",
        "confirmExit": "セーブデータの管理",
        "clearSave": "途中セーブを削除",
        "clearStats": "プレイ統計をリセット",
        "confirmClear": "本当に削除しますか？"
      },
      "stats": {
        "title": "プレイ統計・履歴",
        "totalRuns": "総プレイ回数",
        "clears": "クリア回数",
        "winRate": "勝率",
        "ceoClears": "経営者ルート",
        "exitClears": "EXITルート",
        "bestTurn": "最短クリアターン",
        "maxRolling12": "最高年商",
        "maxExit": "最高EXIT純利益",
        "recentRuns": "最近のプレイ履歴",
        "noRuns": "まだプレイ履歴がありません。"
      },
      "howto": {
        "title": "遊び方・経営マニュアル",
        "sections": [
          {
            "h": "1. ゲームの目的と2つの勝利ルート",
            "p": "近未来サイバーパンク都市で独立系ネットショップを経営し、いずれかの勝利条件を達成してください。①経営者ルート：直近12か月間の売上合計が10億円以上。②EXITルート：負債返済後の事業売却純利益3億円以上（任意実行）。"
          },
          {
            "h": "2. 2つの事業モデル",
            "p": "開始時に「商品開発型（高利益率・開発期間あり・受注生産）」または「仕入れ販売型（即販売可・在庫リスクと薄利多売向き）」がランダムに決定されます。"
          },
          {
            "h": "3. 1ターン（1か月）の流れ",
            "p": "①市場イベント → ②カード5枚ドロー＆AP3獲得 → ③経営判断（カード使用・価格調整・EXIT検討） → ④自動販売処理 → ⑤月次決算（固定費・物流費・利息精算） → ⑥報酬カード3択（スキップ可）。"
          },
          {
            "h": "4. 現金・売上・利益と資金繰り",
            "p": "黒字でも仕入れや開発への先行投資で現金が不足すると資金ショートします。一時的な赤字や手札事故では即ゲームオーバーにならず、緊急融資・在庫処分・固定費削減・緊急スポット調達で再起できます。"
          },
          {
            "h": "5. デッキ構築とトラブル対策",
            "p": "永続効果の「プロトコル」で自動化・効率化を進めつつ、業務負荷やイベントで混入する「トラブルカード」はサポートやリストラクチャリングで除去しましょう。不要カードを省くデッキ圧縮も強力です。"
          }
        ]
      },
      "tutorial": {
        "skip": "チュートリアルをスキップ",
        "next": "次へ",
        "finish": "チュートリアル完了",
        "steps": [
          {
            "title": "ようこそ EC Saga へ（事業モデル）",
            "body": "あなたは近未来都市の独立系EC経営者です。今回の事業モデルは画面上部に表示されています。「商品開発型」は高利益な自社商品を開発し、「仕入れ販売型」は卸売から即座に在庫を仕入れて売ります。"
          },
          {
            "title": "市場イベントを確認しよう",
            "body": "毎ターン最初に「市場イベント」が発生します。選択型イベントの場合は、メリットとデメリットを見比べて方針を選んでください。"
          },
          {
            "title": "APと現金の違い",
            "body": "カードを使うには「AP（行動力・毎ターン3回復）」と「現金」が必要です。APは毎ターン回復しますが、現金は売上や融資で増やさないと尽きてしまいます。"
          },
          {
            "title": "手札のカードを使ってみよう",
            "body": "下部の手札からカードをクリックすると詳細が見えます。まずは商品を増やすカード（基礎商品開発／基礎仕入れ）や、需要を上げるマーケティングカードを使ってみましょう！"
          },
          {
            "title": "商品管理と価格調整",
            "body": "中央の「商品管理エリア」で商品の価格を調整できます。値上げすると利益率が上がり需要が減り、値下げすると薄利多売になります。運営能力（処理上限）を超えた需要は売り逃すので注意！"
          },
          {
            "title": "販売・決算と資金ショート回避",
            "body": "「販売・月次決算へ進む」を押すと商品が売れ、固定費や物流費が精算されます。現金がマイナスになっても、緊急融資・在庫処分・固定費削減で再起可能です。"
          },
          {
            "title": "デッキ構築・企業価値・勝利条件",
            "body": "決算後は3枚から1枚カードを獲得（スキップ可）できます。直近12か月売上10億円（経営者ルート）、または企業価値を育てて売却純利益3億円（EXITルート）を目指しましょう！"
          }
        ]
      },
      "common": {
        "close": "閉じる",
        "all": "すべて",
        "filter": "絞り込み",
        "seed": "シード",
        "ok": "OK",
        "cancel": "キャンセル",
        "saved": "進行状況を保存しました",
        "copied": "コピーしました",
        "chooseTarget": "対象カードを選択",
        "removeFromDeck": "永久削除する"
      }
    },
    "en": {
      "gameTitle": "EC SAGA",
      "gameSubtitle": "Cyberpunk E-Commerce Roguelike Deckbuilder",
      "backToGarden": "← Back to Garden",
      "nav": {
        "newGame": "New Game",
        "resume": "Resume",
        "howto": "How to Play",
        "cardDex": "Card Codex",
        "productDex": "Product Codex",
        "stats": "Statistics",
        "settings": "Settings",
        "saveExit": "Save & Exit",
        "deck": "Deck",
        "history": "History",
        "chart": "Revenue Chart",
        "exitBtn": "EXIT Valuation"
      },
      "title": {
        "tagline": "Build an independent cyberpunk online store to ¥1.0B rolling revenue or a ¥300M net EXIT.",
        "startRandom": "Start New Run (Random Business Model)",
        "startTutorial": "Start with Interactive Tutorial",
        "resumeBtn": "Resume Saved Run",
        "seedLabel": "RNG Seed (Optional)",
        "seedPlaceholder": "e.g. CYBER-2099",
        "noSave": "No saved game",
        "modelInfoTitle": "Business Models (Assigned Randomly at Start)",
        "modelRdTitle": "R&D / Proprietary Brand",
        "modelRdDesc": "Develop original products. Requires R&D cost & lead time, rewarded with high margins, brand moat, and on-demand production.",
        "modelWhTitle": "Wholesale / Retail",
        "modelWhDesc": "Source inventory from wholesalers and sell immediately. Fast ramp and volume power, exposed to stock risk & price wars."
      },
      "models": {
        "rd": "R&D Proprietary",
        "wholesale": "Wholesale Retail"
      },
      "phases": {
        "event": "Phase 1: Market Event",
        "draw": "Phase 2: Draw",
        "decision": "Phase 3: Executive Decision",
        "sales": "Phase 4: Sales",
        "settlement": "Phase 5: Monthly Settlement",
        "crisis": "Liquidity Crisis Recovery",
        "reward": "Phase 6: Card Acquisition",
        "victory": "VICTORY!",
        "gameover": "GAME OVER"
      },
      "hud": {
        "date": "Date",
        "year": "Y",
        "month": "M",
        "turn": "Turn",
        "cash": "Cash",
        "rolling12": "Rolling 12M Rev",
        "ev": "Enterprise Value",
        "exitNet": "Est. Net EXIT",
        "ap": "Action Points",
        "brand": "Brand Power",
        "customers": "Customers",
        "ops": "Ops Capacity",
        "debt": "Debt",
        "insight": "Market Insight",
        "monthlyRev": "Last Revenue",
        "monthlyProfit": "Last Profit",
        "cumRev": "Total Revenue",
        "ceoGoal": "CEO Route (¥1.0B / 12M)",
        "exitGoal": "EXIT Route (¥300M Net)",
        "endless": "ENDLESS MODE"
      },
      "board": {
        "marketEvent": "Current Market Event",
        "products": "Product Portfolio",
        "devQueue": "R&D Pipeline",
        "protocols": "Active Protocols",
        "metrics": "Metrics & Monthly Forecast",
        "forecastRev": "Est. Monthly Revenue",
        "forecastProfit": "Est. Monthly Profit",
        "forecastUnits": "Est. Units / Ops Cap",
        "forecastFixed": "Est. Fixed & Maint",
        "forecastLogistics": "Est. Logistics & Storage",
        "forecastInterest": "Est. Debt Interest",
        "hand": "Hand",
        "drawPile": "Draw Pile",
        "discardPile": "Discard",
        "exhaustPile": "Exhausted",
        "endTurn": "Run Sales & Settlement",
        "spotAction": "Emergency Spot Supply / Mini-Proto (1AP)",
        "emergencyPanel": "Emergency & Finance Actions",
        "emergencyLoan": "Take Emergency Credit",
        "emergencyLiquidate": "Liquidate Stock / Assets",
        "emergencyDownsize": "Downsize Operations",
        "selectCardHint": "Select a card to inspect its effect, costs, and play conditions.",
        "playCard": "Play Card",
        "cannotPlay": "Unavailable",
        "noProducts": "No sellable products! Procure/develop a product or use Emergency Spot Supply.",
        "noProtocols": "No active protocols installed.",
        "priceAdjust": "Pricing",
        "stock": "Stock",
        "onDemand": "On-Demand",
        "lifespan": "Lifespan",
        "monthsUnit": "mo",
        "margin": "Margin",
        "estDemand": "Est. Demand",
        "retireProtocol": "Retire",
        "removeProduct": "Discontinue"
      },
      "cardTypes": {
        "operation": "Operation",
        "protocol": "Protocol",
        "trouble": "Trouble"
      },
      "categories": {
        "rd": "R&D",
        "procurement": "Procurement",
        "marketing": "Marketing",
        "sales": "Sales",
        "research": "Research",
        "finance": "Finance",
        "operations": "Operations",
        "special": "Special",
        "protocol": "Protocol",
        "trouble": "Trouble",
        "optics_neuro": "Optics & Neuro",
        "home_ai": "Home AI",
        "cyber_gear": "Cyber Gear",
        "mobility_energy": "Mobility & Energy"
      },
      "rarities": {
        "common": "Common",
        "uncommon": "Uncommon",
        "rare": "Rare"
      },
      "reasons": {
        "wrong_phase": "Only playable during Decision phase",
        "not_enough_ap": "Not enough AP",
        "not_enough_cash": "Insufficient Cash",
        "once_per_turn": "Limit once per turn",
        "wrong_model": "Incompatible with current business model",
        "max_protocols": "Active Protocol slots full",
        "protocol_stack_limit": "Protocol stack limit reached",
        "no_active_product": "Requires at least one active product",
        "product_slots_full": "Product portfolio slots full",
        "credit_limit": "Credit limit reached",
        "turn_play_cap": "Turn card play limit reached",
        "no_target_card": "No eligible card to remove",
        "no_debt_and_empty": "Nothing to repay"
      },
      "reward": {
        "title": "Phase 6: Card Acquisition",
        "subtitle": "Choose 1 card to add to your executive deck, or skip to keep your deck lean.",
        "pick": "Add to Deck",
        "skip": "Skip & Next Month"
      },
      "settlement": {
        "title": "Monthly Settlement Report",
        "revenue": "Monthly Revenue",
        "cogs": "Cost of Goods Sold",
        "logistics": "Logistics & Storage",
        "opex": "OpEx / Cards / R&D",
        "fixed": "Fixed & Protocol Maint",
        "interest": "Debt Interest",
        "returns": "Returns & Trouble Loss",
        "writeoff": "Inventory Write-off",
        "profit": "Net Monthly Profit",
        "cashEnd": "Ending Cash",
        "unitsSold": "Units Sold",
        "proceed": "Proceed to Card Draft"
      },
      "crisis": {
        "title": "Liquidity Crisis! Emergency Recovery",
        "desc": "Ending cash dropped below zero. Raise emergency credit, liquidate assets, or downsize to return to positive cash and survive.",
        "deficit": "Current Deficit",
        "acceptBankruptcy": "Declare Bankruptcy (Game Over)"
      },
      "exitModal": {
        "title": "Business Sale (EXIT) Valuation",
        "operatingVal": "Operating Business Value (Profit / Rev / Growth)",
        "brandCustomerVal": "Intangibles (Brand, Customers, IP)",
        "inventoryVal": "Inventory Book Value (70% Cost)",
        "evTotal": "Enterprise Value (EV)",
        "cashAdd": "Plus Cash on Hand",
        "debtDeduct": "Less Debt Payoff (incl. 5% early fee)",
        "feeDeduct": "Less Advisory Fee (4%)",
        "netProceeds": "Estimated Net EXIT Proceeds",
        "target": "EXIT Victory Target: ¥300M+",
        "execute": "Execute Sale & Win EXIT Route!",
        "notReady": "Net EXIT proceeds must reach ¥300M to trigger EXIT victory.",
        "close": "Close"
      },
      "result": {
        "victoryCeo": "CEO ROUTE VICTORY!",
        "victoryExit": "EXIT ROUTE VICTORY!",
        "gameoverTitle": "INSOLVENCY — GAME OVER",
        "gameoverBankruptcy": "Unable to meet payment obligations with all rescue and credit options exhausted.",
        "gameoverCollapse": "No sellable products left and no viable means to restock or develop.",
        "continueEndless": "Continue in Endless Mode",
        "backTitle": "Back to Title",
        "newRun": "Start New Run",
        "firstClearSaved": "Official first-clear record saved to statistics."
      },
      "settings": {
        "title": "Settings",
        "language": "Language / 表示言語",
        "confirmExit": "Save Data Management",
        "clearSave": "Delete Saved Run",
        "clearStats": "Reset Play Statistics",
        "confirmClear": "Are you sure you want to delete this data?"
      },
      "stats": {
        "title": "Play Statistics & History",
        "totalRuns": "Total Runs",
        "clears": "Clears",
        "winRate": "Win Rate",
        "ceoClears": "CEO Route",
        "exitClears": "EXIT Route",
        "bestTurn": "Fastest Clear",
        "maxRolling12": "Peak 12M Rev",
        "maxExit": "Peak Net EXIT",
        "recentRuns": "Recent Runs",
        "noRuns": "No completed runs recorded yet."
      },
      "howto": {
        "title": "How to Play — Executive Manual",
        "sections": [
          {
            "h": "1. Objective & Two Victory Routes",
            "p": "Grow an independent cyberpunk e-commerce shop to achieve either: (1) CEO Route — Rolling 12-month revenue of ¥1.0B+, or (2) EXIT Route — Voluntarily sell your company for ¥300M+ net proceeds after paying off debt."
          },
          {
            "h": "2. Two Business Models",
            "p": "At run start you are randomly assigned either R&D Proprietary (develop original high-margin products with lead time & on-demand production) or Wholesale Retail (buy inventory for immediate sale, balancing stock risk and margin)."
          },
          {
            "h": "3. Monthly Turn Flow",
            "p": "1. Market Event -> 2. Draw 5 Cards & Gain 3 AP -> 3. Executive Decisions (play cards, adjust prices, check EXIT) -> 4. Automated Sales -> 5. Monthly Settlement -> 6. Draft 1 of 3 Cards (or Skip)."
          },
          {
            "h": "4. Cash vs. Profit & Survival",
            "p": "A profitable company can still suffer a cash crunch if over-investing in stock or R&D. Temporary losses won't instantly end your run — use Emergency Credit, Asset Liquidation, Downsizing, or Spot Supply to recover."
          },
          {
            "h": "5. Deckbuilding & Trouble Control",
            "p": "Install permanent Protocols to automate scaling, remove Trouble cards via Support or Restructuring, and skip unnecessary draft cards to keep your deck sharp."
          }
        ]
      },
      "tutorial": {
        "skip": "Skip Tutorial",
        "next": "Next",
        "finish": "Finish Tutorial",
        "steps": [
          {
            "title": "Welcome to EC Saga (Business Model)",
            "body": "You are an independent cyberpunk e-commerce founder. Check the top bar for your assigned model: R&D develops high-margin original tech, while Wholesale sources inventory for fast turnover."
          },
          {
            "title": "Read the Market Event",
            "body": "Every month opens with a Market Event. When a Choice Event appears, weigh the trade-offs carefully before picking a side."
          },
          {
            "title": "AP vs. Cash",
            "body": "Cards cost AP (Action Points, refilling to 3 every month) and Cash. AP refreshes automatically, but Cash must be managed across supply, marketing, and monthly fixed costs."
          },
          {
            "title": "Play Cards from Your Hand",
            "body": "Click any card in your hand below to inspect its effect and cost. Try playing a Supply/R&D card or a Marketing card right now!"
          },
          {
            "title": "Product Portfolio & Pricing",
            "body": "Use the center Product Portfolio to adjust prices (-20% to +35%). Higher prices raise margin but reduce demand; lower prices boost volume. Watch your Ops Capacity cap!"
          },
          {
            "title": "Sales, Settlement & Crisis Rescue",
            "body": "Click 'Run Sales & Settlement' when ready. Even if Cash turns negative after fixed costs, you can use Emergency Credit, Liquidation, or Downsizing to survive."
          },
          {
            "title": "Deckbuilding, Valuation & Victory",
            "body": "After settlement, pick 1 of 3 cards (or skip to compress your deck). Aim for ¥1.0B rolling 12M revenue (CEO Route) or ¥300M net EXIT proceeds!"
          }
        ]
      },
      "common": {
        "close": "Close",
        "all": "All",
        "filter": "Filter",
        "seed": "Seed",
        "ok": "OK",
        "cancel": "Cancel",
        "saved": "Game saved",
        "copied": "Copied",
        "chooseTarget": "Choose a card to remove",
        "removeFromDeck": "Remove Permanently"
      }
    }
  }
};
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = data;
  }
  root.ECSAGA_DATA = data;
})(typeof globalThis !== 'undefined' ? globalThis : window);
