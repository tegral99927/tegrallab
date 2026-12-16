(function (global) {
    'use strict';
    const data = {
  "actionCards": [
    {
      "id": "action_chat_stream",
      "name": "雑談配信",
      "type": "action",
      "tags": [
        "stream",
        "social"
      ],
      "energyCost": 500,
      "fundCost": 0,
      "summary": "バランスよく全リソースを伸ばす基本配信",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 100
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 30
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 1200
        }
      ],
      "bonus": {
        "fundCost": 1000,
        "label": "企画小物を用意",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "subscribers",
            "value": 30
          }
        ]
      }
    },
    {
      "id": "action_singing_stream",
      "name": "歌枠配信",
      "type": "action",
      "tags": [
        "stream"
      ],
      "energyCost": 1000,
      "fundCost": 0,
      "summary": "同接数を大きく伸ばす歌唱配信",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 300
        }
      ],
      "bonus": {
        "fundCost": 3000,
        "label": "音響演出を強化",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "viewers",
            "value": 300
          }
        ]
      }
    },
    {
      "id": "action_gaming_stream",
      "name": "ゲーム配信",
      "type": "action",
      "tags": [
        "stream"
      ],
      "energyCost": 1000,
      "fundCost": 0,
      "summary": "同接・登録者・資金を安定して獲得",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 150
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 70
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 1000
        }
      ],
      "bonus": {
        "fundCost": 2000,
        "label": "注目タイトルを準備",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "viewers",
            "value": 150
          }
        ]
      }
    },
    {
      "id": "action_long_stream",
      "name": "長時間配信",
      "type": "action",
      "tags": [
        "stream"
      ],
      "energyCost": 2500,
      "fundCost": 0,
      "summary": "大きなエネルギーを消費して全指標を大幅に伸ばす",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 400
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 150
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 2000
        }
      ],
      "bonus": null
    },
    {
      "id": "action_new_project_stream",
      "name": "新企画配信",
      "type": "action",
      "tags": [
        "stream",
        "planning"
      ],
      "energyCost": 1500,
      "fundCost": 0,
      "summary": "登録者を獲得し、追加投資で波乱を呼ぶ",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 100
        }
      ],
      "bonus": {
        "fundCost": 5000,
        "label": "大型企画を実行",
        "effects": [
          {
            "type": "extraEvent",
            "value": 1
          }
        ]
      }
    },
    {
      "id": "action_collab_stream",
      "name": "コラボ配信",
      "type": "action",
      "tags": [
        "stream",
        "social"
      ],
      "energyCost": 1500,
      "fundCost": 0,
      "summary": "他ライバーとの共演で同接と登録者を拡大",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 250
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 120
        }
      ],
      "bonus": {
        "fundCost": 3000,
        "label": "特別コラボ演出",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "subscribers",
            "value": 80
          }
        ]
      }
    },
    {
      "id": "action_anniversary_stream",
      "name": "記念配信",
      "type": "action",
      "tags": [
        "stream",
        "planning"
      ],
      "energyCost": 1500,
      "fundCost": 0,
      "summary": "注目度と活動資金を大きく稼ぐ特別枠",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 300
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 3000
        }
      ],
      "bonus": {
        "fundCost": 2000,
        "label": "記念グッズ連動",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "viewers",
            "value": 200
          }
        ]
      }
    },
    {
      "id": "action_endurance_stream",
      "name": "耐久配信",
      "type": "action",
      "tags": [
        "stream",
        "planning"
      ],
      "energyCost": 3000,
      "fundCost": 0,
      "summary": "高負荷と引き換えに最大級のリターンを得る",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 500
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 150
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 4000
        }
      ],
      "bonus": null
    },
    {
      "id": "action_short_video",
      "name": "ショート動画投稿",
      "type": "action",
      "tags": [
        "promotion"
      ],
      "energyCost": 500,
      "fundCost": 0,
      "summary": "低消費で着実に登録者と動画収益を得る",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 80
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 500
        }
      ],
      "bonus": {
        "fundCost": 1000,
        "label": "編集を外注",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "subscribers",
            "value": 40
          }
        ]
      }
    },
    {
      "id": "action_sns_promo",
      "name": "SNSでの宣伝",
      "type": "action",
      "tags": [
        "promotion"
      ],
      "energyCost": 300,
      "fundCost": 0,
      "summary": "軽いコストで配信前の注目度を高める",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 100
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 20
        }
      ],
      "bonus": {
        "fundCost": 1000,
        "label": "プロモーション投稿",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "viewers",
            "value": 150
          }
        ]
      }
    },
    {
      "id": "action_fan_interaction",
      "name": "ファン交流",
      "type": "action",
      "tags": [
        "social"
      ],
      "energyCost": 500,
      "fundCost": 0,
      "summary": "コミュニティを温めて登録者と資金を得る",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 50
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 2000
        }
      ],
      "bonus": null
    },
    {
      "id": "action_equipment_upgrade",
      "name": "機材のアップグレード",
      "type": "action",
      "tags": [
        "investment"
      ],
      "energyCost": 0,
      "fundCost": 3000,
      "summary": "資金3000円を投資し、以後の配信系カードの同接+50",
      "effects": [
        {
          "type": "addBuff",
          "buffId": "equipment_upgrade",
          "name": "機材アップグレード",
          "scope": "persistent",
          "targetTag": "stream",
          "resource": "viewers",
          "value": 50
        }
      ],
      "bonus": null
    },
    {
      "id": "action_stream_prep",
      "name": "配信の準備",
      "type": "action",
      "tags": [
        "prep"
      ],
      "energyCost": 500,
      "fundCost": 0,
      "summary": "次の配信系カードによる同接増加量+200",
      "effects": [
        {
          "type": "addBuff",
          "buffId": "stream_prep",
          "name": "配信の準備",
          "scope": "next_matching_action",
          "targetTag": "stream",
          "resource": "viewers",
          "value": 200
        }
      ],
      "bonus": null
    },
    {
      "id": "action_stream_analysis",
      "name": "配信分析",
      "type": "action",
      "tags": [
        "prep"
      ],
      "energyCost": 300,
      "fundCost": 0,
      "summary": "アクションカードを1枚追加で引く",
      "effects": [
        {
          "type": "drawCards",
          "value": 1
        }
      ],
      "bonus": null
    },
    {
      "id": "action_rest",
      "name": "休養",
      "type": "action",
      "tags": [
        "rest"
      ],
      "energyCost": 0,
      "fundCost": 0,
      "summary": "しっかり休んでエネルギーを回復する",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "energy",
          "value": 2000
        }
      ],
      "bonus": {
        "fundCost": 3000,
        "label": "贅沢なケアを追加",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "energy",
            "value": 2000
          }
        ]
      }
    },
    {
      "id": "action_refresh",
      "name": "リフレッシュ",
      "type": "action",
      "tags": [
        "rest"
      ],
      "energyCost": 0,
      "fundCost": 0,
      "summary": "大きくエネルギーを回復して次の勝負へ備える",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "energy",
          "value": 3000
        }
      ],
      "bonus": null
    },
    {
      "id": "action_drawing_stream",
      "name": "お絵かき配信",
      "type": "action",
      "tags": [
        "stream",
        "creative"
      ],
      "energyCost": 800,
      "fundCost": 0,
      "summary": "イラスト制作を見せながらコアファンと資金をバランスよく獲得",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 120
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 60
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 1200
        }
      ],
      "bonus": {
        "fundCost": 2000,
        "label": "タイムラプス動画を公開",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "viewers",
            "value": 80
          },
          {
            "type": "modifyResource",
            "resource": "subscribers",
            "value": 60
          }
        ]
      }
    },
    {
      "id": "action_goods_creation",
      "name": "自作グッズ企画",
      "type": "action",
      "tags": [
        "planning",
        "creative"
      ],
      "energyCost": 800,
      "fundCost": 0,
      "summary": "自作イラストやデザインを活かして活動資金と登録者を伸ばす",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 80
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 40
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 2000
        }
      ],
      "bonus": {
        "fundCost": 1500,
        "label": "限定特典を追加制作",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "funds",
            "value": 3000
          },
          {
            "type": "modifyResource",
            "resource": "subscribers",
            "value": 30
          }
        ]
      }
    },
    {
      "id": "action_music_production_stream",
      "name": "楽曲制作配信",
      "type": "action",
      "tags": [
        "stream",
        "creative"
      ],
      "energyCost": 1200,
      "fundCost": 0,
      "summary": "オリジナル楽曲やBGMの制作過程を配信して支持者を増やす",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 150
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 90
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 1000
        }
      ],
      "bonus": {
        "fundCost": 2500,
        "label": "MIX・マスタリング強化",
        "effects": [
          {
            "type": "modifyResource",
            "resource": "viewers",
            "value": 200
          },
          {
            "type": "modifyResource",
            "resource": "subscribers",
            "value": 50
          }
        ]
      }
    },
    {
      "id": "action_work_stream",
      "name": "作業雑談配信",
      "type": "action",
      "tags": [
        "stream",
        "creative",
        "social"
      ],
      "energyCost": 400,
      "fundCost": 0,
      "summary": "低コストで創作作業と雑談を両立する安定枠",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 80
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 40
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 600
        }
      ],
      "bonus": null
    }
  ],
  "eventCards": [
    {
      "id": "event_featured_recommended",
      "name": "おすすめに掲載された",
      "type": "event",
      "polarity": "positive",
      "summary": "配信プラットフォームのおすすめ欄に取り上げられた。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 300
        }
      ]
    },
    {
      "id": "event_clip_viral",
      "name": "切り抜き動画が話題に",
      "type": "event",
      "polarity": "positive",
      "summary": "リスナーが作った切り抜きが拡散され、新しい視聴者が流入した。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 200
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 50
        }
      ]
    },
    {
      "id": "event_big_superchat",
      "name": "大口スーパーチャット",
      "type": "event",
      "polarity": "positive",
      "summary": "熱心なファンから大きな支援が届いた。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 5000
        }
      ]
    },
    {
      "id": "event_new_listeners",
      "name": "新規リスナーの増加",
      "type": "event",
      "polarity": "positive",
      "summary": "初見リスナーが定着し、チャンネル登録が増えた。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 100
        }
      ]
    },
    {
      "id": "event_warm_comments",
      "name": "温かい応援コメント",
      "type": "event",
      "polarity": "positive",
      "summary": "コメント欄の優しい声に励まされ、元気が湧いた。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "energy",
          "value": 1000
        }
      ]
    },
    {
      "id": "event_liver_shoutout",
      "name": "他のライバーからの紹介",
      "type": "event",
      "polarity": "positive",
      "summary": "知り合いのライバーが配信で紹介してくれた。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 150
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 50
        }
      ]
    },
    {
      "id": "event_network_trouble",
      "name": "通信トラブル",
      "type": "event",
      "polarity": "negative",
      "summary": "回線が不安定になり、一時的に視聴者が離れた。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": -200
        }
      ]
    },
    {
      "id": "event_schedule_overlap",
      "name": "配信時間の重複",
      "type": "event",
      "polarity": "negative",
      "summary": "大型配信と時間が重なり、同接が伸び悩んだ。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": -300
        }
      ]
    },
    {
      "id": "event_viewer_dropoff",
      "name": "視聴者の離脱",
      "type": "event",
      "polarity": "negative",
      "summary": "時間帯の変わり目で視聴者が減少した。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": -150
        }
      ]
    },
    {
      "id": "event_fatigue",
      "name": "活動の疲労",
      "type": "event",
      "polarity": "negative",
      "summary": "連日の配信活動の疲れが表に出てきた。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "energy",
          "value": -1000
        }
      ]
    },
    {
      "id": "event_equipment_failure",
      "name": "機材の故障",
      "type": "event",
      "polarity": "negative",
      "summary": "周辺機器の不具合で急な修理・買い替え費用が発生した。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": -2000
        }
      ]
    },
    {
      "id": "event_subscriber_dip",
      "name": "登録者の微減",
      "type": "event",
      "polarity": "negative",
      "summary": "アカウント整理や好みの変化により登録者がわずかに減った。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": -20
        }
      ]
    },
    {
      "id": "event_calm_day",
      "name": "穏やかな一日",
      "type": "event",
      "polarity": "neutral",
      "summary": "大きな波乱はなく、落ち着いた時間が流れた。",
      "effects": []
    },
    {
      "id": "event_regular_listeners",
      "name": "常連リスナーの来訪",
      "type": "event",
      "polarity": "neutral",
      "summary": "いつもの顔ぶれが集まり、ささやかな支援が届いた。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 50
        },
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": 500
        }
      ]
    },
    {
      "id": "event_policy_review",
      "name": "活動方針の見直し",
      "type": "event",
      "polarity": "neutral",
      "summary": "瞬間的な注目は落ち着いたが、長期的な支持者を得た。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": -100
        },
        {
          "type": "modifyResource",
          "resource": "subscribers",
          "value": 30
        }
      ]
    },
    {
      "id": "event_setup_cleanup",
      "name": "配信環境の整理",
      "type": "event",
      "polarity": "neutral",
      "summary": "デスク周りを整えて費用はかかったが、気分が軽くなった。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "funds",
          "value": -1000
        },
        {
          "type": "modifyResource",
          "resource": "energy",
          "value": 500
        }
      ]
    },
    {
      "id": "event_brief_attention",
      "name": "一時的な注目",
      "type": "event",
      "polarity": "neutral",
      "summary": "SNSの話題と重なり、一時的に視聴者が集まった。",
      "effects": [
        {
          "type": "modifyResource",
          "resource": "viewers",
          "value": 200
        }
      ]
    },
    {
      "id": "event_business_as_usual",
      "name": "平常運転",
      "type": "event",
      "polarity": "neutral",
      "summary": "いつも通りのペースで配信活動が進んだ。",
      "effects": []
    }
  ],
  "talents": [
    {
      "id": "talent_singing",
      "name": "歌唱型ライバー",
      "type": "talent",
      "badge": "VOCAL",
      "accent": "viewers",
      "description": "歌枠配信による同接増加量+100人",
      "ability": {
        "trigger": "onActionCard",
        "targetCardId": "action_singing_stream",
        "modifierType": "resourceBonus",
        "resource": "viewers",
        "baseValue": 100
      }
    },
    {
      "id": "talent_gaming",
      "name": "ゲーム型ライバー",
      "type": "talent",
      "badge": "GAMING",
      "accent": "subscribers",
      "description": "ゲーム配信による登録者増加量+30人",
      "ability": {
        "trigger": "onActionCard",
        "targetCardId": "action_gaming_stream",
        "modifierType": "resourceBonus",
        "resource": "subscribers",
        "baseValue": 30
      }
    },
    {
      "id": "talent_chatting",
      "name": "雑談型ライバー",
      "type": "talent",
      "badge": "TALK",
      "accent": "funds",
      "description": "雑談配信による資金獲得量+500円",
      "ability": {
        "trigger": "onActionCard",
        "targetCardId": "action_chat_stream",
        "modifierType": "resourceBonus",
        "resource": "funds",
        "baseValue": 500
      }
    },
    {
      "id": "talent_planning",
      "name": "企画型ライバー",
      "type": "talent",
      "badge": "PLAN",
      "accent": "energy",
      "description": "新企画配信に必要なエネルギー-300",
      "ability": {
        "trigger": "onActionCard",
        "targetCardId": "action_new_project_stream",
        "modifierType": "energyCostReduction",
        "resource": "energy",
        "baseValue": 300
      }
    },
    {
      "id": "talent_mypace",
      "name": "マイペース型ライバー",
      "type": "talent",
      "badge": "CARE",
      "accent": "energy",
      "description": "休養によるエネルギー回復量+500",
      "ability": {
        "trigger": "onActionCard",
        "targetCardId": "action_rest",
        "modifierType": "resourceBonus",
        "resource": "energy",
        "baseValue": 500
      }
    },
    {
      "id": "talent_social",
      "name": "交流型ライバー",
      "type": "talent",
      "badge": "SOCIAL",
      "accent": "subscribers",
      "description": "コラボ配信による登録者増加量+50人",
      "ability": {
        "trigger": "onActionCard",
        "targetCardId": "action_collab_stream",
        "modifierType": "resourceBonus",
        "resource": "subscribers",
        "baseValue": 50
      }
    },
    {
      "id": "talent_creator",
      "name": "クリエイター型ライバー",
      "type": "talent",
      "badge": "CREATOR",
      "accent": "subscribers",
      "description": "創作系カード（お絵かき配信など）による登録者増加量+30人",
      "ability": {
        "trigger": "onActionCard",
        "targetTag": "creative",
        "modifierType": "resourceBonus",
        "resource": "subscribers",
        "baseValue": 30
      }
    }
  ],
  "missions": [
    {
      "id": "mission_big_crowd",
      "name": "大盛況の配信",
      "type": "mission",
      "description": "注目度を一気に高め、大規模な同接を達成する。",
      "targetsByMode": {
        "quick": [
          {
            "kind": "resource",
            "resource": "viewers",
            "operator": ">=",
            "value": 600
          }
        ],
        "standard": [
          {
            "kind": "resource",
            "resource": "viewers",
            "operator": ">=",
            "value": 1000
          }
        ],
        "three_season": [
          {
            "kind": "resource",
            "resource": "viewers",
            "operator": ">=",
            "value": 1000
          }
        ]
      }
    },
    {
      "id": "mission_newcomer_growth",
      "name": "新人ライバーの成長",
      "type": "mission",
      "description": "継続的な発信で着実に登録者を増やす。",
      "targetsByMode": {
        "quick": [
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 250
          }
        ],
        "standard": [
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 500
          }
        ],
        "three_season": [
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 500
          }
        ]
      }
    },
    {
      "id": "mission_secure_funds",
      "name": "活動資金の確保",
      "type": "mission",
      "description": "今後の展開に向けて十分な活動資金を貯める。",
      "targetsByMode": {
        "quick": [
          {
            "kind": "resource",
            "resource": "funds",
            "operator": ">=",
            "value": 4500
          }
        ],
        "standard": [
          {
            "kind": "resource",
            "resource": "funds",
            "operator": ">=",
            "value": 8500
          }
        ],
        "three_season": [
          {
            "kind": "resource",
            "resource": "funds",
            "operator": ">=",
            "value": 8500
          }
        ]
      }
    },
    {
      "id": "mission_complete_deck",
      "name": "活動をやり遂げる",
      "type": "mission",
      "description": "予定したアクションデッキをすべて引き切り、成果と余力を残して完走する。",
      "targetsByMode": {
        "quick": [
          {
            "kind": "deckRemaining",
            "operator": "==",
            "value": 0
          },
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 250
          },
          {
            "kind": "resource",
            "resource": "energy",
            "operator": ">=",
            "value": 3500
          }
        ],
        "standard": [
          {
            "kind": "deckRemaining",
            "operator": "==",
            "value": 0
          },
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 300
          },
          {
            "kind": "resource",
            "resource": "energy",
            "operator": ">=",
            "value": 1500
          }
        ],
        "three_season": [
          {
            "kind": "deckRemaining",
            "operator": "==",
            "value": 0
          },
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 300
          },
          {
            "kind": "resource",
            "resource": "energy",
            "operator": ">=",
            "value": 1500
          }
        ]
      }
    },
    {
      "id": "mission_stable_activity",
      "name": "安定した活動",
      "type": "mission",
      "description": "無理のないコンディションを保ちつつ登録者を伸ばす。",
      "targetsByMode": {
        "quick": [
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 150
          },
          {
            "kind": "resource",
            "resource": "energy",
            "operator": ">=",
            "value": 3000
          }
        ],
        "standard": [
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 300
          },
          {
            "kind": "resource",
            "resource": "energy",
            "operator": ">=",
            "value": 3000
          }
        ],
        "three_season": [
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 300
          },
          {
            "kind": "resource",
            "resource": "energy",
            "operator": ">=",
            "value": 3000
          }
        ]
      }
    },
    {
      "id": "mission_rising_star",
      "name": "小さな人気者",
      "type": "mission",
      "description": "瞬間的な盛り上がりも、長期的なファンも両立する。",
      "targetsByMode": {
        "quick": [
          {
            "kind": "resource",
            "resource": "viewers",
            "operator": ">=",
            "value": 350
          },
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 150
          }
        ],
        "standard": [
          {
            "kind": "resource",
            "resource": "viewers",
            "operator": ">=",
            "value": 500
          },
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 300
          }
        ],
        "three_season": [
          {
            "kind": "resource",
            "resource": "viewers",
            "operator": ">=",
            "value": 500
          },
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 300
          }
        ]
      }
    },
    {
      "id": "mission_steady_management",
      "name": "堅実な活動経営",
      "type": "mission",
      "description": "支持者と活動資金をバランスよく蓄える。",
      "targetsByMode": {
        "quick": [
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 150
          },
          {
            "kind": "resource",
            "resource": "funds",
            "operator": ">=",
            "value": 2500
          }
        ],
        "standard": [
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 300
          },
          {
            "kind": "resource",
            "resource": "funds",
            "operator": ">=",
            "value": 4500
          }
        ],
        "three_season": [
          {
            "kind": "resource",
            "resource": "subscribers",
            "operator": ">=",
            "value": 300
          },
          {
            "kind": "resource",
            "resource": "funds",
            "operator": ">=",
            "value": 4500
          }
        ]
      }
    }
  ],
  "decks": {
    "quick": {
      "expectedSize": 10,
      "cards": [
        {
          "id": "action_chat_stream",
          "count": 1
        },
        {
          "id": "action_drawing_stream",
          "count": 1
        },
        {
          "id": "action_gaming_stream",
          "count": 1
        },
        {
          "id": "action_singing_stream",
          "count": 1
        },
        {
          "id": "action_new_project_stream",
          "count": 1
        },
        {
          "id": "action_anniversary_stream",
          "count": 1
        },
        {
          "id": "action_short_video",
          "count": 1
        },
        {
          "id": "action_sns_promo",
          "count": 1
        },
        {
          "id": "action_rest",
          "count": 2
        }
      ]
    },
    "standard": {
      "expectedSize": 17,
      "cards": [
        {
          "id": "action_chat_stream",
          "count": 1
        },
        {
          "id": "action_singing_stream",
          "count": 1
        },
        {
          "id": "action_gaming_stream",
          "count": 1
        },
        {
          "id": "action_drawing_stream",
          "count": 1
        },
        {
          "id": "action_goods_creation",
          "count": 1
        },
        {
          "id": "action_long_stream",
          "count": 1
        },
        {
          "id": "action_new_project_stream",
          "count": 1
        },
        {
          "id": "action_collab_stream",
          "count": 1
        },
        {
          "id": "action_anniversary_stream",
          "count": 1
        },
        {
          "id": "action_endurance_stream",
          "count": 1
        },
        {
          "id": "action_short_video",
          "count": 1
        },
        {
          "id": "action_sns_promo",
          "count": 1
        },
        {
          "id": "action_fan_interaction",
          "count": 1
        },
        {
          "id": "action_stream_prep",
          "count": 1
        },
        {
          "id": "action_rest",
          "count": 2
        },
        {
          "id": "action_refresh",
          "count": 1
        }
      ]
    },
    "three_season": {
      "expectedSize": 17,
      "cards": [
        {
          "id": "action_chat_stream",
          "count": 1
        },
        {
          "id": "action_singing_stream",
          "count": 1
        },
        {
          "id": "action_gaming_stream",
          "count": 1
        },
        {
          "id": "action_drawing_stream",
          "count": 1
        },
        {
          "id": "action_goods_creation",
          "count": 1
        },
        {
          "id": "action_long_stream",
          "count": 1
        },
        {
          "id": "action_new_project_stream",
          "count": 1
        },
        {
          "id": "action_collab_stream",
          "count": 1
        },
        {
          "id": "action_anniversary_stream",
          "count": 1
        },
        {
          "id": "action_endurance_stream",
          "count": 1
        },
        {
          "id": "action_short_video",
          "count": 1
        },
        {
          "id": "action_sns_promo",
          "count": 1
        },
        {
          "id": "action_fan_interaction",
          "count": 1
        },
        {
          "id": "action_stream_prep",
          "count": 1
        },
        {
          "id": "action_rest",
          "count": 2
        },
        {
          "id": "action_refresh",
          "count": 1
        }
      ]
    }
  },
  "config": {
    "version": "0.1.0-test",
    "dataSchemaVersion": 1,
    "resources": {
      "viewers": {
        "label": "同時接続者数",
        "shortLabel": "同接数",
        "unit": "人",
        "initial": 0,
        "min": 0,
        "max": null,
        "gaugeReference": 1000,
        "color": "#38bdf8",
        "symbol": "LIVE"
      },
      "subscribers": {
        "label": "登録者数",
        "shortLabel": "登録者",
        "unit": "人",
        "initial": 0,
        "min": 0,
        "max": null,
        "gaugeReference": 500,
        "color": "#c084fc",
        "symbol": "SUB"
      },
      "funds": {
        "label": "活動資金",
        "shortLabel": "資金",
        "unit": "円",
        "initial": 0,
        "min": 0,
        "max": null,
        "gaugeReference": 10000,
        "color": "#facc15",
        "symbol": "JPY"
      },
      "energy": {
        "label": "エネルギー",
        "shortLabel": "EN",
        "unit": "",
        "initial": 5000,
        "min": 0,
        "max": 10000,
        "gaugeReference": 10000,
        "color": "#34d399",
        "symbol": "EN"
      }
    },
    "tags": {
      "stream": "配信",
      "planning": "企画",
      "creative": "創作",
      "social": "交流",
      "promotion": "宣伝",
      "prep": "準備",
      "investment": "投資",
      "rest": "休養"
    },
    "modes": {
      "quick": {
        "id": "quick",
        "name": "クイック",
        "fullName": "クイックモード",
        "description": "少ないカードと短いターンでゲームの基本を体験できる簡易モード。",
        "playtime": "3〜5分",
        "deckKey": "quick",
        "deckSize": 10,
        "initialHandSize": 3,
        "maxTurns": 7,
        "seasons": 1,
        "requiredWins": 1,
        "missionModeKey": "quick"
      },
      "standard": {
        "id": "standard",
        "name": "スタンダード",
        "fullName": "スタンダードモード",
        "description": "17枚のアクションデッキと14ターンでじっくり戦略を練る基本モード。",
        "playtime": "5〜15分",
        "deckKey": "standard",
        "deckSize": 17,
        "initialHandSize": 3,
        "maxTurns": 14,
        "seasons": 1,
        "requiredWins": 1,
        "missionModeKey": "standard"
      },
      "three_season": {
        "id": "three_season",
        "name": "3回モード",
        "fullName": "3回モード（BO3・最大3シーズン）",
        "description": "BO3形式で熟達・開拓を行い、2勝先取で総合勝利（2連勝・2連敗で決着）。",
        "playtime": "15〜35分",
        "deckKey": "three_season",
        "deckSize": 17,
        "initialHandSize": 3,
        "maxTurns": 14,
        "seasons": 3,
        "requiredWins": 2,
        "missionModeKey": "three_season"
      }
    },
    "rules": {
      "allowPass": false,
      "noPlayableCardBehavior": "end_season_failed",
      "missionCheckTiming": "after_event",
      "zeroEnergyBehavior": "season_end",
      "allowBonusFromOwnBaseFunds": false,
      "drawPerTurn": 1,
      "eventsPerTurn": 1,
      "recycleEventDiscard": true
    },
    "interSeason": {
      "masteryBonusRate": 0.5,
      "resetResources": {
        "viewers": true,
        "subscribers": true,
        "funds": true,
        "energy": true
      },
      "rebuildActionDeck": true,
      "rebuildEventDeck": true,
      "keepOwnedTalents": true,
      "keepMasteryLevels": true,
      "keepSeasonRecords": true
    },
    "scoring": {
      "viewersMultiplier": 1,
      "subscribersMultiplier": 2,
      "fundsUnit": 100,
      "fundsPointsPerUnit": 1,
      "energyUnit": 100,
      "energyPointsPerUnit": 1,
      "missionClearBonus": 1000,
      "remainingTurnBonus": 50
    }
  }
};
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = data;
    } else {
        global.STG = global.STG || {};
        global.STG.defaultData = data;
    }
})(typeof window !== 'undefined' ? window : globalThis);
