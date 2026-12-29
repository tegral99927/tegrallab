# プライバシーポリシー / Privacy Policy

## 日本語 (Japanese)

SheetClean は、顧客名簿や連絡先リストなど個人情報を含むデータを安全に取り扱うために設計されています。

1. **外部サーバーへのデータ送信は一切行いません**
   - 読み込んだ CSV / TSV / XLSX ファイル、貼り付けたテキスト、編集内容、エクスポート結果のすべては、お使いのブラウザ内（クライアントサイド）のみで処理されます。
2. **アクセス解析・トラッキングを組み込んでいません**
   - Google Analytics 等のアクセス解析スクリプト、広告タグ、外部ビーコンは一切含まれていません。
3. **外部CDN・外部APIに依存しません**
   - フォント・スクリプト・スタイルはすべてローカルに完結しており、オフライン環境でも動作します。
4. **個人データの永続保存を行いません**
   - 読み込んだ名簿データや個人情報を含む処理履歴を、`localStorage`、`sessionStorage`、`IndexedDB`、Cookie へ自動保存することはありません。
   - ブラウザのタブを閉じるか、画面右上の「データを消去」ボタンを押すことで、メモリ上のデータはすべて破棄されます。
5. **手順JSON・レポート出力時の配慮**
   - 処理履歴の「手順JSON保存」には操作ルールのみが含まれ、名簿の個別データ行やセル直接編集内容はデフォルトで出力されません。
   - クレンジング結果レポートは集計値と処理手順の要約のみを出力します。

---

## English

SheetClean is designed specifically for handling sensitive customer rosters and contact lists safely.

1. **Zero External Data Transmission**
   - All file loading (CSV, TSV, XLSX), clipboard pasting, cleansing, validation, and exporting happen strictly inside your local browser. No user data is ever transmitted to any external server.
2. **No Analytics or Tracking**
   - SheetClean contains no analytics scripts, telemetry, advertising tags, or third-party trackers.
3. **No External CDN or API Dependencies**
   - All required code runs locally with zero external network requests, supporting fully offline operation.
4. **No Persistent Storage of Personal Data**
   - Loaded datasets and processing histories containing personal data are kept strictly in volatile browser memory and are NEVER automatically saved to `localStorage`, `sessionStorage`, `IndexedDB`, or cookies.
   - Click **Clear All Data** or close the browser tab to clear all loaded data from memory immediately.
5. **Safe Recipe & Report Exports**
   - Exported Recipe JSON files store operation parameters only (excluding data rows and direct cell edits by default).
   - Cleansing Reports output summary metrics and operation counts only, without raw personal data rows.
