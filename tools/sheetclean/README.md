# SheetClean

**名簿・顧客リスト・商品リストのためのブラウザ完結型データ一括クレンジングツール**
**Browser-based Batch Data Cleansing Tool for Customer Lists, Contact Rosters & Product Sheets**

SheetClean は、CSV・TSV・Excel（`.xlsx`）のデータを、プログラミング知識なしで直感的に一括クレンジング・品質チェック・書き出しできるクライアントサイドWebツールです。

---

## 主な特長 / Key Features

- **100% ブラウザ内完結（外部送信なし・オフライン対応）**: データ読み込み・整形・出力のすべてがローカルブラウザ内で完結します。外部サーバーや外部CDN・アクセス解析を一切使用しません。
- **幅広いファイル・文字コード対応**: CSV / TSV / XLSX 読み込み・書き出し、Excel・Googleスプレッドシートからの直接貼り付け、UTF-8 / UTF-8 (BOM付き) / Shift_JIS (CP932) の自動推定および手動選択に対応。
- **データ品質サマリー＆クリック絞り込み**: 総行数・重複行数・空白セル数・空白率・形式不正・変更セル数を集計。各指標をクリックして該当行を即座に確認できます。
- **豊富なクレンジング機能**: 重複削除・抽出、文字列整形（前後空白・全半角・かな・大文字小文字・記号・制御文字・Unicode正規化・正規表現置換）、空白/欠損処理、名簿専用機能（メール・電話・郵便番号・URL・氏名・日付）、列/行編集、直接セル編集。
- **安全・正確設計**: 先頭ゼロの維持（郵便番号・電話番号・商品コード）、長い数値の指数表記化防止、曖昧な日付や判別できない市外局番は推測せず「要確認」として抽出、CSVインジェクション対策、大量削除前の確認ダイアログ、元ファイル非破壊設計。
- **プリセット＆処理手順の再利用**: 4種類の業務プリセット＋独自プリセットのJSON保存/読込、Undo/Redo、処理前後比較、手順レシピの別ファイル再適用。
- **日英バイリンガル・ライト/ダークモード・レスポンシブ対応**。

---

## 起動方法 / Quick Start

1. **Web版**: ブラウザで `index.html` にアクセスします。
2. **ローカル版（BOOTH / Gumroad）**: 配布ZIPを展開し、`index.html` をダブルクリックしてブラウザ（Chrome / Edge / Firefox / Safari）で開くだけでオフラインのまま利用できます。

---

## 同梱ドキュメント / Documentation

- [日本語ユーザーマニュアル](docs/MANUAL_JA.md)
- [English User Manual](docs/MANUAL_EN.md)
- [プライバシーポリシー / Privacy Policy](docs/PRIVACY.md)
- [利用上の注意事項 / Usage Notices](docs/NOTICE.md)
- [ライセンス一覧 / Licenses](docs/LICENSES.md)
- サンプルデータ:
  - `samples/sample_customers.csv`（架空の顧客名簿サンプル）
  - `samples/sample_products.csv`（架空のEC商品リストサンプル）
  - `samples/sample_workbook.xlsx`（架空データの複数シートExcelサンプル）

---

## 配布パッケージ / Distribution Editions

同一コードベースから以下の3形式を作成しています。

1. **Tegral Lab Web版**: `tools/sheetclean/`
2. **BOOTH 日本語ローカル版**: `dist/SheetClean-BOOTH-ja.zip`（初期表示：日本語、英語切替可）
3. **Gumroad 英語ローカル版**: `dist/SheetClean-Gumroad-en.zip`（初期表示：英語、日本語切替可）
