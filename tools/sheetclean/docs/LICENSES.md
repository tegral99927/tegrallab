# 使用ライブラリのライセンス一覧 / Third-Party Licenses

## SheetClean 本体

- **Software**: SheetClean
- **Author**: Tegral Lab
- **License**: MIT License (Web / Repository edition) — commercial local editions distributed via BOOTH / Gumroad are subject to the terms listed on their respective distribution pages.

## 同梱ローカルライブラリ / Bundled Local Modules

SheetClean は外部CDNや外部npmパッケージに依存せず、以下の自己完結型ローカルモジュールを同梱しています。すべてのモジュールは本ツール向けにオリジナル実装されており、オフラインおよび `file://` 環境で動作します。

| モジュール / Module | 用途 / Purpose | ライセンス / License |
| --- | --- | --- |
| `lib/encoding.js` | UTF-8 / UTF-8 BOM / Shift_JIS (CP932) 自動推定・デコード・エンコード（ブラウザ標準 WHATWG `TextDecoder` / `TextEncoder` API を活用） | MIT License (SheetClean Original) |
| `lib/csv-parser.js` | RFC 4180 準拠 CSV / TSV パーサー・シリアライザー・区切り文字自動判定・CSVインジェクション対策 | MIT License (SheetClean Original) |
| `lib/xlsx-codec.js` | RFC 1951 DEFLATE 解凍、ZIP リーダー/ライター、OOXML (`.xlsx`) マルチシート読み書き | MIT License (SheetClean Original) |

## 外部依存関係 / External Dependencies

- 外部CDN: **なし (None)**
- 外部Webフォント: **なし (None)**
- 外部API / AI API: **なし (None)**
- アクセス解析・トラッキング: **なし (None)**
