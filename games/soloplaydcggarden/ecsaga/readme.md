# EC Saga

サイバーパンク近未来都市で独立系ネットショップを経営する、イラストレスの1人用ローグライク・デッキ構築型デジタルカードゲームです。

A single-player illustration-free cyberpunk e-commerce roguelike deckbuilding card game built with vanilla HTML, CSS, and JavaScript.

---

## 特徴 / Features

- **2つの事業モデル（開始時ランダム決定）**: 商品開発型 (`R&D Proprietary`) / 仕入れ販売型 (`Wholesale Retail`)
- **2つの勝利ルート + エンドレスモード**:
  - **経営者ルート (CEO Route)**: 直近12か月間の売上合計 **10億円以上**（暦年非依存のローリング12か月判定）
  - **EXITルート (EXIT Route)**: 負債返済・手数料控除後の事業売却純利益 **3億円以上**（任意実行・キャッシュフリー／デットフリー評価）
- **豊富なコンテンツ**:
  - オペレーションカード 36種（8カテゴリー）
  - 永続プロトコルカード 11種（導入費・維持費・重複上限あり）
  - トラブルカード 8種
  - 市場イベントカード 27種（ポジティブ9 / ネガティブ10 / 選択型8）
  - サイバーパンク商品カード 12種（4カテゴリー・3ティア・価格調整対応）
- **資金繰り・会計の厳密分離**: 現金・売上・原価・利益・負債の二重計上を排除。緊急融資・在庫処分・事業縮小・緊急スポット調達による再起手段を搭載。
- **日英バイリンガル対応**: ヘッダーまたは設定画面から即座に日本語 / English を切替可能。
- **完全ローカル動作**: バックエンド不要・外部API不要・アカウント不要。`localStorage` による自動セーブ・設定・プレイ統計保存。
- **乱数シード再現 & 自動プレイシミュレーター**: 同一シードで完全再現可能。4種類のAIエージェントによる統計検証ツールを同梱。

---

## ディレクトリ構成 / Project Structure

```text
ecsaga/
├── index.html                  # アプリ本体
├── icon.svg                    # 幾何学ネオンアイコン
├── readme.md                   # 本ドキュメント
├── game_design.md              # ゲーム設計・経済/会計モデル仕様
├── balance_report.md           # 自動シミュレーターによるバランス検証レポート
├── test_report.md              # 自動テスト・ブラウザ実機検証レポート
├── css/
│   └── style.css               # サイバーパンクダッシュボードUI（イラスト不使用）
├── data/
│   ├── config.json             # バランス調整用一元パラメータ
│   ├── cards.json              # オペレーション・プロトコル・トラブルカード定義
│   ├── products.json           # サイバーパンク商品12種定義
│   ├── events.json             # ランダムイベント27種定義
│   └── i18n.json               # 日本語・英語ローカライズ辞書
├── js/
│   ├── data/embedded_data.js   # file:// 互換用自動同期データバンドル
│   ├── core/                   # UI非依存のゲームエンジン群
│   │   ├── rng.js              # シード付きMulberry32乱数生成器
│   │   ├── finance.js          # 固定費・利息・融資枠・在庫評価
│   │   ├── sales.js            # 需要・価格弾力性・販売処理・月次予測
│   │   ├── valuation.js        # 企業価値(EV)・EXIT純利益算出
│   │   ├── events.js           # 市場イベント抽選・効果処理
│   │   ├── effects.js          # カード使用条件・効果解決・トラブル処理
│   │   ├── engine.js           # 6フェーズ進行・デッキ管理・勝敗判定
│   │   ├── storage.js          # LocalStorage セーブ/統計/設定
│   │   └── i18n.js             # 多言語フォーマッタ
│   ├── sim/                    # 自動プレイシミュレーター
│   │   ├── agents.js           # ランダム/初心者/標準/熟練者 AI
│   │   └── simulator.js        # バッチ集計・95%信頼区間算出
│   └── ui/                     # UI描画レイヤー
│       ├── charts.js           # SVG売上・利益推移グラフ
│       ├── tutorial.js         # インタラクティブチュートリアル
│       └── app.js              # ダッシュボードコントローラー
├── scripts/
│   ├── sync_data.js            # data/*.json → js/data/embedded_data.js 同期
│   └── run_sim.js              # CLIシミュレーター実行スクリプト
└── tests/
    └── engine.test.js          # 自動単体・会計・エッジケーステスト
```

---

## 実行・テスト・シミュレーション方法 / Commands

1. **ブラウザで遊ぶ**: `index.html` をそのままブラウザで開くか、リポジトリルートを任意の静的HTTPサーバーで配信して `games/soloplaydcggarden/ecsaga/` にアクセスしてください。
2. **データ同期**（`data/*.json` 編集後）:
   ```bash
   node scripts/sync_data.js
   ```
3. **自動テスト実行**:
   ```bash
   node tests/engine.test.js
   ```
4. **自動プレイシミュレーター実行**（例：事業モデル別各1,000回）:
   ```bash
   node scripts/run_sim.js 1000 CUSTOM-SEED
   ```
