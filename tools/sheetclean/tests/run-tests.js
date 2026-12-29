#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { execFileSync } = require('child_process');

const BASE = path.resolve(__dirname, '..');

// Load SheetClean modules in browser-equivalent global environment
global.SheetCleanEncoding = require(path.join(BASE, 'lib/encoding.js'));
global.SheetCleanCSV = require(path.join(BASE, 'lib/csv-parser.js'));
global.SheetCleanXLSX = require(path.join(BASE, 'lib/xlsx-codec.js'));
const { engine } = require(path.join(BASE, 'js/engine.js'));
global.SheetCleanEngine = engine;
global.SheetCleanPresets = require(path.join(BASE, 'js/presets.js'));
global.SheetCleanHistory = require(path.join(BASE, 'js/history.js'));
global.SheetCleanExporter = require(path.join(BASE, 'js/exporter.js'));
global.SheetCleanI18n = require(path.join(BASE, 'js/i18n.js'));

const Enc = global.SheetCleanEncoding;
const CSV = global.SheetCleanCSV;
const XLSX = global.SheetCleanXLSX;
const Presets = global.SheetCleanPresets;
const Exporter = global.SheetCleanExporter;
const I18n = global.SheetCleanI18n;

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.stack || err.message}`);
    failed++;
  }
}

function makeDs(headers, rows) {
  return {
    headers: headers.slice(),
    rows: rows.map(r => r.slice()),
    rowIds: rows.map((_, i) => i),
    colIds: headers.map((_, i) => i)
  };
}

async function main() {
  console.log('=== SheetClean Automated Verification Suite ===\n');

  // 1. Character Encodings (UTF-8, UTF-8 BOM, Shift_JIS / CP932)
  await test('Encoding: UTF-8, UTF-8 BOM, Shift_JIS (CP932) roundtrip & auto-detection', () => {
    const text = '顧客ID,氏名,住所\r\n00101,山田 太郎,東京都渋谷区～1-2-3\r\n00102,髙橋 ㈱テスト,大阪府大阪市';
    // UTF-8 BOM
    const utf8Bom = Enc.encodeString(text, 'utf-8-bom');
    assert.strictEqual(utf8Bom.bytes[0], 0xEF);
    assert.strictEqual(utf8Bom.bytes[1], 0xBB);
    assert.strictEqual(utf8Bom.bytes[2], 0xBF);
    const decBom = Enc.decodeBytes(utf8Bom.bytes, 'auto');
    assert.strictEqual(decBom.detectedEncoding, 'utf-8-bom');
    assert.strictEqual(decBom.text, text);

    // UTF-8 no BOM
    const utf8 = Enc.encodeString(text, 'utf-8');
    const decUtf8 = Enc.decodeBytes(utf8.bytes, 'auto');
    assert.strictEqual(decUtf8.detectedEncoding, 'utf-8');
    assert.strictEqual(decUtf8.text, text);

    // Shift_JIS (CP932 including 髙 and ㈱!)
    const sjis = Enc.encodeString(text, 'shift_jis');
    assert.strictEqual(sjis.unmappableCount, 0, 'All CP932 characters should map cleanly');
    const decSjis = Enc.decodeBytes(sjis.bytes, 'auto');
    assert.strictEqual(decSjis.detectedEncoding, 'shift_jis');
    assert.strictEqual(decSjis.text, text);

    // Unmappable emoji counter in Shift_JIS
    const sjisEmoji = Enc.encodeString('テスト😊', 'shift_jis');
    assert.strictEqual(sjisEmoji.unmappableCount, 1);
  });

  // 2. CSV & TSV parsing with commas, quotes, newlines, and leading zeros
  await test('CSV/TSV: embedded commas, escaped quotes, multiline cells, leading zeros & long digits', () => {
    const rawCsv = [
      'SKU,Name,Note,LongID',
      '000123,"Coffee, Dark Roast","Line 1\nLine ""2""",12345678901234567890',
      '000456,Tea,"Simple, note",0000000000000001'
    ].join('\r\n');
    const parsed = CSV.parseDelimited(rawCsv, { delimiter: 'auto', hasHeader: true });
    assert.strictEqual(parsed.delimiter, ',');
    assert.deepStrictEqual(parsed.headers, ['SKU', 'Name', 'Note', 'LongID']);
    assert.strictEqual(parsed.rows.length, 2);
    assert.strictEqual(parsed.rows[0][0], '000123');
    assert.strictEqual(parsed.rows[0][1], 'Coffee, Dark Roast');
    assert.strictEqual(parsed.rows[0][2], 'Line 1\nLine "2"');
    assert.strictEqual(parsed.rows[0][3], '12345678901234567890');
    assert.strictEqual(parsed.rows[1][3], '0000000000000001');

    // TSV auto-detect
    const rawTsv = 'ID\tName\tPostal\n001\tTaro\t001-0001\n002\tHanako\t100-0001';
    const parsedTsv = CSV.parseDelimited(rawTsv, { delimiter: 'auto', hasHeader: true });
    assert.strictEqual(parsedTsv.delimiter, '\t');
    assert.strictEqual(parsedTsv.rows[0][2], '001-0001');
  });

  // 3. XLSX Read (multi-sheet openpyxl file) & XLSX Write (cross-verified by openpyxl!)
  await test('XLSX: read openpyxl multi-sheet workbook and write openpyxl-verified workbook', async () => {
    const sampleXlsxPath = path.join(BASE, 'samples/sample_workbook.xlsx');
    const buf = fs.readFileSync(sampleXlsxPath);
    const sheet0 = XLSX.readXlsx(buf, { sheetIndex: 0, hasHeader: true });
    assert.strictEqual(sheet0.sheets.length, 2);
    assert.strictEqual(sheet0.headers[0], '顧客ID');
    assert.strictEqual(sheet0.rows[0][0], '00101'); // Leading zero preserved!

    const sheet1 = XLSX.readXlsx(buf, { sheetIndex: 1, hasHeader: true });
    assert.strictEqual(sheet1.headers[0], '商品コード');
    assert.strictEqual(sheet1.rows[0][0], '000451');
    assert.ok(sheet1.rows[0][6].includes('\n'), 'Multiline cell preserved from XLSX');

    // Write XLSX with leading zeros + formula injection payload and verify via Python openpyxl
    const outBytes = await XLSX.writeXlsxAsync(
      ['顧客ID', '氏名', 'メール', '電話', '備考', '郵便番号'],
      [
        ['00101', '山田太郎', 'taro@example.com', '090-1234-5678', '通常', '001-0001'],
        ['00102', '=SUM(1,2)', 'bad@example.com', '03-1234-5678', '+CMD', '060-0001']
      ],
      { sheetName: 'Cleaned', csvInjectionProtection: true }
    );
    const tmpXlsx = path.join(BASE, 'tests', '_tmp_export_test.xlsx');
    fs.writeFileSync(tmpXlsx, outBytes);

    // Verify reading back with our own codec
    const readBack = XLSX.readXlsx(outBytes, { sheetIndex: 0, hasHeader: true });
    assert.strictEqual(readBack.rows[0][0], '00101');
    assert.strictEqual(readBack.rows[0][5], '001-0001');
    assert.strictEqual(readBack.rows[1][1], "'=SUM(1,2)");

    // Verify reading back with Python openpyxl
    execFileSync('python', [path.join(BASE, 'tests/verify-xlsx.py'), '--verify', tmpXlsx], { stdio: 'inherit' });
    fs.unlinkSync(tmpXlsx);
  });

  // 4. Duplicates (full-row, specific col, multi-col, keep first/last, extract)
  await test('Duplicates: full-row, multi-column, keep first vs last, extract duplicates', () => {
    const ds = makeDs(['ID', 'Email', 'Note'], [
      ['001', 'a@example.com', 'first'],
      ['001', 'a@example.com', 'first'],
      ['001', 'a@example.com', 'last'],
      ['002', 'b@example.com', 'unique']
    ]);

    // Full-row dedupe
    const full = engine.executeOperation(ds, { type: 'dedupe_remove', columns: 'all', keep: 'first' });
    assert.strictEqual(full.dataset.rows.length, 3);
    assert.strictEqual(full.summary.removedRows, 1);

    // Multi-column dedupe keep last
    const multiLast = engine.executeOperation(ds, { type: 'dedupe_remove', columns: [0, 1], keep: 'last' });
    assert.strictEqual(multiLast.dataset.rows.length, 2);
    assert.strictEqual(multiLast.dataset.rows[0][2], 'last');

    // Extract duplicates only
    const ext = engine.executeOperation(ds, { type: 'dedupe_extract', columns: [0, 1] });
    assert.strictEqual(ext.dataset.rows.length, 3);
  });

  // 5. Blank & Missing Data handling
  await test('Blanks: remove blank rows/cols, fill blanks, normalize NULL/N/A, extract/delete by col', () => {
    const ds = makeDs(['A', 'B', 'EmptyCol'], [
      ['val', 'NULL', ''],
      ['  ', '　', ''],
      ['val2', 'N/A', ''],
      ['val3', '', '']
    ]);
    const r1 = engine.executeOperation(ds, { type: 'blank_remove_rows', treatWhitespaceAsEmpty: true });
    assert.strictEqual(r1.dataset.rows.length, 3);

    const r2 = engine.executeOperation(r1.dataset, { type: 'blank_remove_cols' });
    assert.deepStrictEqual(r2.dataset.headers, ['A', 'B']);

    const r3 = engine.executeOperation(r2.dataset, {
      type: 'blank_normalize_nulls', columns: [1], tokens: ['NULL', 'N/A'], replacement: ''
    });
    assert.strictEqual(r3.dataset.rows[0][1], '');
    assert.strictEqual(r3.dataset.rows[1][1], '');

    const r4 = engine.executeOperation(r3.dataset, { type: 'blank_fill', columns: [1], fillValue: '未入力' });
    assert.strictEqual(r4.dataset.rows[2][1], '未入力');
  });

  // 6. String cleansing (scoped to target columns!)
  await test('String Cleansing: trim, collapse, width, case, kana, newlines, symbols, control, Unicode, replace, regex', () => {
    const ds = makeDs(['Text', 'Untouched'], [
      ['　ＡＢＣ１２３　　ｶﾞｷﾞ\t\n★\u200B', '　KEEP　']
    ]);
    let cur = ds;
    cur = engine.executeOperation(cur, { type: 'str_remove_control', columns: [0] }).dataset;
    assert.ok(!cur.rows[0][0].includes('\u200B'));
    cur = engine.executeOperation(cur, { type: 'str_remove_newlines_tabs', columns: [0], mode: 'space' }).dataset;
    cur = engine.executeOperation(cur, { type: 'str_remove_symbols', columns: [0], mode: 'decorative' }).dataset;
    cur = engine.executeOperation(cur, { type: 'str_trim', columns: [0], includeFullWidth: true }).dataset;
    cur = engine.executeOperation(cur, { type: 'str_collapse_spaces', columns: [0], includeFullWidth: true }).dataset;
    cur = engine.executeOperation(cur, { type: 'str_width_convert', columns: [0], mode: 'full_to_half_alnum' }).dataset;
    cur = engine.executeOperation(cur, { type: 'str_width_convert', columns: [0], mode: 'half_to_full_kana' }).dataset;
    assert.strictEqual(cur.rows[0][0], 'ABC123 ガギ');
    assert.strictEqual(cur.rows[0][1], '　KEEP　', 'Out-of-scope column must NEVER be modified');

    // Kana, Case, Literal & Regex Replace
    const ds2 = makeDs(['Val'], [['ひらがな test-123']]);
    let c2 = engine.executeOperation(ds2, { type: 'str_kana', columns: [0], mode: 'hira_to_kata' }).dataset;
    c2 = engine.executeOperation(c2, { type: 'str_case', columns: [0], mode: 'upper' }).dataset;
    c2 = engine.executeOperation(c2, { type: 'str_regex_replace', columns: [0], pattern: 'TEST-(\\d+)', flags: 'g', replaceWith: 'ID:$1' }).dataset;
    assert.strictEqual(c2.rows[0][0], 'ヒラガナ ID:123');
  });

  // 7. Roster: Phone, Postal, Email, URL, Name, Date (JP vs Generic, no guessing!)
  await test('Roster: phone/postal (JP vs Generic), leading zeros, email domain, ambiguous dates never guessed', () => {
    const ds = makeDs(['Email', 'Phone', 'Postal', 'Date', 'Name', 'URL'], [
      ['  User.Name@EXAMPLE.COM ', '０９０−１２３４−５６７８', '〒００１ー０００１', '令和7年4月1日', '　山田　　太郎　', 'https://example.com'],
      ['bad-email', '0422123456', '12345', '03/04/2025', '佐藤 花子', 'no-scheme.jp'],
      ['ok@example.jp', '0312345678', '0600001', '2025-02-30', '鈴木  一郎', 'https://example.jp']
    ]);

    const rEmail = engine.executeOperation(ds, { type: 'roster_email_clean', columns: [0], lowercaseDomain: true });
    assert.strictEqual(rEmail.dataset.rows[0][0], 'User.Name@example.com');
    assert.strictEqual(rEmail.summary.flaggedCount, 1);

    const rPhone = engine.executeOperation(rEmail.dataset, { type: 'roster_phone_format', columns: [1], region: 'jp', action: 'add_hyphen' });
    assert.strictEqual(rPhone.dataset.rows[0][1], '090-1234-5678');
    assert.strictEqual(rPhone.dataset.rows[1][1], '0422123456', 'Ambiguous JP area code must NOT be guessed');
    assert.strictEqual(rPhone.dataset.rows[2][1], '03-1234-5678');
    assert.strictEqual(rPhone.summary.flaggedCount, 1);

    // Generic phone mode (international)
    const genPhone = engine.processPhone('+1 (415) 555-0199', 'generic', 'remove_hyphen');
    assert.strictEqual(genPhone.value, '+14155550199');
    assert.strictEqual(genPhone.needsReview, false);

    const rPostal = engine.executeOperation(rPhone.dataset, { type: 'roster_postal_format', columns: [2], region: 'jp', action: 'add_hyphen' });
    assert.strictEqual(rPostal.dataset.rows[0][2], '001-0001');
    assert.strictEqual(rPostal.dataset.rows[1][2], '12345', 'Invalid 5-digit JP postal left untouched & flagged');
    assert.strictEqual(rPostal.dataset.rows[2][2], '060-0001');
    assert.strictEqual(rPostal.summary.flaggedCount, 1);

    const rDate = engine.executeOperation(rPostal.dataset, { type: 'roster_date_unify', columns: [3], targetFormat: 'YYYY-MM-DD' });
    assert.strictEqual(rDate.dataset.rows[0][3], '2025-04-01');
    assert.strictEqual(rDate.dataset.rows[1][3], '03/04/2025', 'Ambiguous MM/DD vs DD/MM must NOT be auto-converted');
    assert.strictEqual(rDate.dataset.rows[2][3], '2025-02-30', 'Invalid calendar date must NOT be auto-converted');
    assert.strictEqual(rDate.summary.flaggedCount, 2);
  });

  // 8. Columns & Rows (merge, split, sort preserving leading zero, sequential IDs)
  await test('Columns & Rows: merge, split, sort, filter, sequential zero-padded IDs', () => {
    const ds = makeDs(['Last', 'First', 'Code'], [
      ['山田', '太郎', '002'],
      ['佐藤', '花子', '001']
    ]);
    const merged = engine.executeOperation(ds, { type: 'col_merge', columns: [0, 1], separator: ' ', newName: 'FullName' }).dataset;
    assert.strictEqual(merged.rows[0][3], '山田 太郎');

    const sorted = engine.executeOperation(merged, { type: 'row_sort', colIdx: 2, direction: 'asc', sortType: 'auto' }).dataset;
    assert.strictEqual(sorted.rows[0][2], '001');

    const withSeq = engine.executeOperation(sorted, { type: 'row_add_seq', name: 'ID', prefix: 'CUST-', start: 1, step: 1, padLength: 4, position: 'start' }).dataset;
    assert.strictEqual(withSeq.rows[0][0], 'CUST-0001');
    assert.strictEqual(withSeq.rows[1][0], 'CUST-0002');
  });

  // 9. Undo / Redo / Restore Original / Recipe JSON Export & Replay
  await test('History: Undo, Redo, Restore Original, Before/After Diff & Recipe Replay', () => {
    const hist = global.SheetCleanHistory.createHistoryManager();
    const orig = makeDs(['Name'], [['  Alice  '], ['  Bob  ']]);
    hist.init(orig);

    const step1Op = { type: 'str_trim', columns: [0], includeFullWidth: true };
    const r1 = engine.executeOperation(orig, step1Op);
    hist.record(orig, step1Op, 'Trim', 'Trim', r1.summary, orig.headers);

    const step2Op = { type: 'str_case', columns: [0], mode: 'upper' };
    const r2 = engine.executeOperation(r1.dataset, step2Op);
    hist.record(r1.dataset, step2Op, 'Upper', 'Upper', r2.summary, r1.dataset.headers);
    assert.strictEqual(r2.dataset.rows[0][0], 'ALICE');

    // Undo
    const afterUndo = hist.undo(r2.dataset);
    assert.strictEqual(afterUndo.rows[0][0], 'Alice');
    assert.strictEqual(hist.canRedo(), true);

    // Redo
    const afterRedo = hist.redo(afterUndo);
    assert.strictEqual(afterRedo.rows[0][0], 'ALICE');

    // Diff comparison
    const cmp = hist.computeComparison(afterRedo);
    assert.strictEqual(cmp.changedCellsCount, 2);

    // Recipe JSON contains no personal data rows
    const recipeJson = hist.exportRecipeJson(false);
    assert.ok(!recipeJson.includes('ALICE') && !recipeJson.includes('Alice'));
    const parsedSteps = hist.parseRecipeJson(recipeJson);
    assert.strictEqual(parsedSteps.length, 2);

    // Replay on another dataset with different column order
    let otherDs = makeDs(['ID', 'Name'], [['01', '  charlie  ']]);
    for (const st of parsedSteps) {
      const op = Presets.resolveStepOpForDataset(st, otherDs.headers);
      otherDs = engine.executeOperation(otherDs, op).dataset;
    }
    assert.strictEqual(otherDs.rows[0][1], 'CHARLIE');

    // Restore original
    const restored = hist.restoreOriginal(afterRedo);
    assert.strictEqual(restored.rows[0][0], '  Alice  ');
  });

  // 10. Custom Preset JSON Save & Load
  await test('Presets: create custom preset, export JSON, import JSON cleanly', () => {
    Presets.clearCustomPresets();
    const p = Presets.createCustomPreset('MyPreset', 'Test', [
      { op: { type: 'str_trim', columns: [0] } },
      { op: { type: 'cell_edit', rowIdx: 0, colIdx: 0, value: 'SECRET_PII' } } // must be stripped!
    ], ['Email']);
    const json = Presets.exportPresetToJson(p);
    assert.ok(!json.includes('SECRET_PII'), 'Direct cell edits must not leak into preset JSON');

    Presets.clearCustomPresets();
    const imported = Presets.importPresetFromJson(json);
    assert.strictEqual(imported.steps.length, 1);
    assert.strictEqual(imported.steps[0].op.type, 'str_trim');
  });

  // 11. CSV Injection Protection & Export Subsets + Cleansing Report
  await test('Security: CSV Injection protection (=, +, -, @, tab, leading space) & allowNegativeNumbers', () => {
    const headers = ['Formula', 'Plus', 'MinusFormula', 'At', 'Tab', 'NegNum', 'Safe'];
    const rows = [['=CMD|"/C calc"!A0', '+1+1', '-2+3', '@SUM(1,1)', '\t=1+1', '-123.45', 'Normal']];

    const strictCsv = CSV.serializeDelimited(headers, rows, {
      delimiter: ',', csvInjectionProtection: true, allowNegativeNumbers: false
    });
    const parsedStrict = CSV.parseDelimited(strictCsv, { delimiter: ',', hasHeader: true });
    assert.strictEqual(parsedStrict.rows[0][0], '\'=CMD|"/C calc"!A0');
    assert.strictEqual(parsedStrict.rows[0][1], "'+1+1");
    assert.strictEqual(parsedStrict.rows[0][2], "'-2+3");
    assert.strictEqual(parsedStrict.rows[0][3], "'@SUM(1,1)");
    assert.strictEqual(parsedStrict.rows[0][4], "'\t=1+1");
    assert.strictEqual(parsedStrict.rows[0][5], "'-123.45");
    assert.strictEqual(parsedStrict.rows[0][6], 'Normal');

    const allowNegCsv = CSV.serializeDelimited(headers, rows, {
      delimiter: ',', csvInjectionProtection: true, allowNegativeNumbers: true
    });
    const parsedNeg = CSV.parseDelimited(allowNegCsv, { delimiter: ',', hasHeader: true });
    assert.strictEqual(parsedNeg.rows[0][5], '-123.45', 'Pure negative number preserved when option enabled');
    assert.strictEqual(parsedNeg.rows[0][2], "'-2+3", 'Formula starting with minus still escaped');
  });

  // 12. Security Audit: Zero external CDN/analytics, zero innerHTML XSS sinks, file:// compatible
  await test('Security & Offline Audit: no external CDN, no analytics, no innerHTML, no ES module imports', () => {
    const html = fs.readFileSync(path.join(BASE, 'index.html'), 'utf-8');
    const css = fs.readFileSync(path.join(BASE, 'css/style.css'), 'utf-8');
    const jsFiles = [
      'lib/encoding.js', 'lib/csv-parser.js', 'lib/xlsx-codec.js',
      'js/i18n.js', 'js/engine.js', 'js/worker-bridge.js',
      'js/presets.js', 'js/history.js', 'js/exporter.js', 'js/app.js'
    ];

    assert.ok(!/https?:\/\//i.test(html), 'index.html must not contain external HTTP/HTTPS URLs');
    assert.ok(!/gtag|analytics|google-analytics|googletagmanager/i.test(html), 'No analytics allowed');
    assert.ok(!/type\s*=\s*["']module["']/i.test(html), 'Avoid ES module scripts that fail under file://');
    assert.ok(!/https?:\/\//i.test(css), 'style.css must not load external fonts/CDN');

    for (const f of jsFiles) {
      const src = fs.readFileSync(path.join(BASE, f), 'utf-8');
      const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.ok(!/\.innerHTML\s*=/.test(codeOnly), `${f} must not assign innerHTML (XSS prevention)`);
      assert.ok(!/\b(localStorage|sessionStorage|indexedDB)\s*[.\[]/.test(codeOnly), `${f} must not persist user data in browser storage`);
    }
  });

  // 13. i18n parity check (JA vs EN) + HTML data-i18n & DOM ID parity check
  await test('i18n & DOM Wiring: JA/EN parity, all HTML i18n keys exist, all app.js IDs exist in index.html', () => {
    const jaKeys = Object.keys(I18n.DICT.ja).sort();
    const enKeys = Object.keys(I18n.DICT.en).sort();
    assert.deepStrictEqual(jaKeys, enKeys);

    const html = fs.readFileSync(path.join(BASE, 'index.html'), 'utf-8');
    const appJs = fs.readFileSync(path.join(BASE, 'js/app.js'), 'utf-8');

    // Verify all data-i18n / data-i18n-ph keys in HTML exist in both dictionaries
    const i18nMatches = [...html.matchAll(/data-i18n(?:-ph)?="([^"]+)"/g)].map(m => m[1]);
    assert.ok(i18nMatches.length > 50, 'Expected substantial i18n coverage in index.html');
    for (const k of i18nMatches) {
      assert.ok(I18n.DICT.ja[k] !== undefined, `Missing JA i18n key: ${k}`);
      assert.ok(I18n.DICT.en[k] !== undefined, `Missing EN i18n key: ${k}`);
    }

    // Verify every $('id') in js/app.js exists as id="..." in index.html
    const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
    const appIds = [...appJs.matchAll(/\$\('([^']+)'\)/g)].map(m => m[1]);
    assert.ok(appIds.length > 50);
    for (const id of appIds) {
      assert.ok(htmlIds.has(id), `app.js references missing HTML id: #${id}`);
    }

    // Syntax-check all JS files with node --check
    const allJs = [
      'lib/encoding.js', 'lib/csv-parser.js', 'lib/xlsx-codec.js',
      'js/i18n.js', 'js/engine.js', 'js/worker-bridge.js',
      'js/presets.js', 'js/history.js', 'js/exporter.js', 'js/app.js'
    ];
    for (const f of allJs) {
      execFileSync(process.execPath, ['--check', path.join(BASE, f)]);
    }
  });

  // 14. Exporter subsets (cleaned, cleaned_no_errors, errors, duplicates), JSON, Clipboard, Report
  await test('Exporter: cleaned/errors/duplicates subsets, JSON, clipboard TSV & Cleansing Report', async () => {
    const sampleCsv = fs.readFileSync(path.join(BASE, 'samples/sample_customers.csv'), 'utf-8');
    const parsed = CSV.parseDelimited(sampleCsv, { delimiter: 'auto', hasHeader: true });
    const ds = makeDs(parsed.headers, parsed.rows);
    const q = engine.analyzeQuality(ds, { region: 'jp' });

    assert.ok(q.duplicateRowCount >= 2, 'Sample customers should detect duplicates');
    assert.ok(q.invalidCount > 0, 'Sample customers should detect format issues');

    const errExp = await Exporter.exportDataAsync(ds, q, { format: 'csv', encoding: 'utf-8-bom', target: 'errors', lang: 'ja' });
    assert.ok(errExp.rowCount > 0);
    const errText = Enc.decodeBytes(errExp.bytes, 'auto').text;
    assert.ok(errText.includes('確認理由'), 'Error export must append reason column');

    const dupExp = await Exporter.exportDataAsync(ds, q, { format: 'json', target: 'duplicates', lang: 'en' });
    const dupJson = JSON.parse(new TextDecoder('utf-8').decode(dupExp.bytes));
    assert.strictEqual(dupJson.length, q.duplicateRowCount);

    const clip = Exporter.buildClipboardText(ds, q, { target: 'cleaned', clipboardFormat: 'tsv', csvInjectionProtection: true });
    assert.ok(clip.text.includes('\t'));

    const reportJa = Exporter.generateCleansingReport({
      lang: 'ja', fileName: 'sample_customers.csv', originalDataset: ds, currentDataset: ds, quality: q, steps: []
    });
    assert.ok(reportJa.includes('SheetClean クレンジング結果レポート'));
    assert.ok(!reportJa.includes('taro.yamada@EXAMPLE.COM'), 'Report must not leak raw PII rows');
  });

  // 14. 100,000-Row Performance Benchmark (Actual Measured Execution)
  await test('Performance: 100,000-row parse, trim, deduplicate, quality analysis & CSV export', () => {
    const N = 100000;
    const lines = ['ID,Name,Email,Phone,Postal'];
    for (let i = 0; i < N; i++) {
      const dupIdx = i % 50 === 0 && i > 0 ? i - 1 : i;
      lines.push(`${String(dupIdx).padStart(6, '0')},  User ${dupIdx}  ,user${dupIdx}@EXAMPLE.COM,090-${String(dupIdx % 10000).padStart(4, '0')}-1234,001-${String(dupIdx % 10000).padStart(4, '0')}`);
    }
    const bigCsv = lines.join('\n');

    const t0 = Date.now();
    const parsed = CSV.parseDelimited(bigCsv, { delimiter: ',', hasHeader: true });
    const tParse = Date.now() - t0;
    assert.strictEqual(parsed.rows.length, N);

    const ds = makeDs(parsed.headers, parsed.rows);
    const t1 = Date.now();
    const trimmed = engine.executeOperation(ds, { type: 'str_trim', columns: [1] });
    const tTrim = Date.now() - t1;

    const t2 = Date.now();
    const deduped = engine.executeOperation(trimmed.dataset, { type: 'dedupe_remove', columns: 'all', keep: 'first' });
    const tDedupe = Date.now() - t2;
    assert.strictEqual(deduped.summary.removedRows, 1999);

    const t3 = Date.now();
    const quality = engine.analyzeQuality(deduped.dataset, { region: 'jp' });
    const tQuality = Date.now() - t3;
    assert.strictEqual(quality.totalRows, N - 1999);

    const t4 = Date.now();
    const csvOut = CSV.serializeDelimited(deduped.dataset.headers, deduped.dataset.rows, {
      delimiter: ',', csvInjectionProtection: true
    });
    const tExport = Date.now() - t4;
    assert.ok(csvOut.length > 1000000);

    console.log(`    -> Measured 100k rows: parse=${tParse}ms, trim=${tTrim}ms, dedupe=${tDedupe}ms, quality=${tQuality}ms, export=${tExport}ms`);
  });

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
