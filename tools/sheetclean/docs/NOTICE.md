# 利用上の注意事項 / Usage Notices & Disclaimers

## 日本語 (Japanese)

1. **メールアドレス形式チェックの限界について**
   - 本ツールのメールアドレス形式チェックは、文字列の構文（書式）が一般的なメールアドレス形式に合致しているかを確認するものです。
   - **メールアドレスの実在性、メールサーバーの存在、メールの受信可能性・到達性を保証する機能ではありません。**
2. **電話番号・郵便番号の処理（日本国内向け vs 汎用）**
   - 日本国内向け（JP）モードでは、代表的な携帯番号（090/080/070/050等）・フリーダイヤル（0120/0800）・主要市外局番（03/06/011/045等）および7桁郵便番号を基準に整形します。
   - 市外局番の区切り位置が一意に判別できない番号や、国際番号（`+81` 等）は推測で書き換えず、「要確認データ」としてフラグを付けます。
   - 海外の番号や国際書式を扱う場合は「汎用・国際向け（Generic）」モードを選択してください。
3. **曖昧な日付の取り扱い**
   - `03/04/2025`（3月4日か4月3日か判別不可）のような曖昧な日付表記や、`2025-02-30` のような存在しない日付は自動変換せず、「要確認データ」として抽出します。
4. **元データのバックアップ**
   - SheetClean は元のファイルを直接上書きしませんが、重要な業務データを取り扱う際は、念のため作業前に元ファイルのバックアップを保管し、出力結果を必ず目視確認してからシステム等へ取り込んでください。
5. **CSVインジェクション対策について**
   - `=`、`+`、`-`、`@`、タブ等で始まるセルは、Excel等で開いた際に数式として実行される危険性があります。初期設定の「CSVインジェクション対策」を有効にしたまま出力することを推奨します。
6. **数式・マクロについて**
   - `.xlsx` ファイル内の数式は再計算せずキャッシュ済みの値のみを読み取ります。VBAマクロは一切読み込み・実行しません。
7. **Shift_JIS (CP932) 出力時の文字制限**
   - 絵文字や一部のUnicode文字は Shift_JIS (CP932) で表現できないため、`?` に置換されます。警告が表示された場合は UTF-8 (BOM付き) または XLSX 形式での出力をご検討ください。

---

## English

1. **Email Format Validation Disclaimer**
   - Email validation in SheetClean checks syntax format only.
   - **It does NOT verify whether an email address exists, is active, or can receive email.**
2. **Phone & Postal Code Modes (Japan Domestic vs. Generic)**
   - **Japan Domestic (JP)** mode formats standard Japanese 10/11-digit numbers (mobile `090/080/070/050`, toll-free `0120/0800`, unambiguous major area codes like `03/06/045`) and 7-digit Japanese postal codes while preserving leading zeros.
   - Numbers with ambiguous area-code splits or international `+` prefixes are never guessed; they are flagged for manual review.
   - Use **Generic / International** mode for non-Japanese contact lists.
3. **Ambiguous Dates Are Never Guessed**
   - Ambiguous date strings (such as `03/04/2025`, where MM/DD vs. DD/MM is uncertain) and invalid calendar dates (`2025-02-30`) are left unchanged and flagged as Needs Review.
4. **Backup & Verification**
   - Although SheetClean never modifies your original file on disk, always keep a backup of critical business files and verify exported files before importing them into production systems.
5. **CSV Injection Protection**
   - Keep **CSV Injection Protection** enabled (default) when exporting files intended to be opened in Excel or other spreadsheet software.
6. **No Formula or Macro Execution**
   - SheetClean never executes formulas or VBA macros inside `.xlsx` workbooks; only stored cell values are read.
7. **Shift_JIS (CP932) Character Limitations**
   - Characters outside CP932 (such as emojis or certain Unicode symbols) cannot be encoded in Shift_JIS and are replaced with `?`. Use UTF-8 (with BOM) or XLSX when full Unicode preservation is needed.
