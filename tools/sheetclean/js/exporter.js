/**
 * SheetClean - Data Exporter & Cleansing Report Generator
 * Supports CSV, TSV, XLSX, JSON, Clipboard copy, encoding selection,
 * target subset extraction (cleaned / errors / duplicates), CSV Injection protection,
 * and cleansing summary reports.
 */
(function (root) {
  'use strict';

  /**
   * Builds the subset dataset to export based on target mode.
   * target: 'cleaned' | 'cleaned_no_errors' | 'errors' | 'duplicates'
   */
  function buildExportSubset(dataset, quality, target, lang) {
    var headers = dataset.headers.slice();
    var rows = dataset.rows;
    var isJa = lang !== 'en';

    if (target === 'cleaned' || !quality) {
      return { headers: headers, rows: rows };
    }

    if (target === 'cleaned_no_errors') {
      var errSet = new Set(quality.invalidRowIndices || []);
      return {
        headers: headers,
        rows: rows.filter(function (_, idx) { return !errSet.has(idx); })
      };
    }

    if (target === 'duplicates') {
      var dupIndices = quality.duplicateRowIndices || [];
      return {
        headers: headers,
        rows: dupIndices.map(function (idx) { return rows[idx]; }).filter(Boolean)
      };
    }

    if (target === 'errors') {
      var issuesByRow = new Map();
      var issues = quality.invalidIssues || [];
      for (var i = 0; i < issues.length; i++) {
        var iss = issues[i];
        var list = issuesByRow.get(iss.rowIdx) || [];
        var colName = headers[iss.colIdx] || ('Col ' + (iss.colIdx + 1));
        list.push(colName + ': ' + iss.reason);
        issuesByRow.set(iss.rowIdx, list);
      }
      var errHeaders = headers.concat([isJa ? '確認理由' : 'Validation_Issue']);
      var errRows = [];
      var errIndices = quality.invalidRowIndices || [];
      for (var r = 0; r < errIndices.length; r++) {
        var rIdx = errIndices[r];
        if (!rows[rIdx]) continue;
        var reasons = (issuesByRow.get(rIdx) || []).join('; ');
        errRows.push(rows[rIdx].concat([reasons]));
      }
      return { headers: errHeaders, rows: errRows };
    }

    return { headers: headers, rows: rows };
  }

  /**
   * Serializes dataset to JSON string (array of objects with unique keys).
   */
  function serializeJson(headers, rows, options) {
    var opts = options || {};
    var uniqueKeys = [];
    var seen = new Map();
    for (var i = 0; i < headers.length; i++) {
      var base = String(headers[i] || ('column_' + (i + 1)));
      var cnt = seen.get(base) || 0;
      seen.set(base, cnt + 1);
      uniqueKeys.push(cnt === 0 ? base : (base + '_' + (cnt + 1)));
    }

    if (opts.asArrayOfArrays) {
      return JSON.stringify([headers].concat(rows), null, 2);
    }

    var objects = new Array(rows.length);
    for (var r = 0; r < rows.length; r++) {
      var obj = {};
      for (var c = 0; c < uniqueKeys.length; c++) {
        obj[uniqueKeys[c]] = rows[r][c] == null ? '' : String(rows[r][c]);
      }
      objects[r] = obj;
    }
    return JSON.stringify(objects, null, 2);
  }

  /**
   * Produces binary payload (Uint8Array) and mimeType for download.
   */
  function exportDataAsync(dataset, quality, options) {
    var opts = options || {};
    var format = opts.format || 'csv';
    var encoding = opts.encoding || 'utf-8-bom';
    var target = opts.target || 'cleaned';
    var lang = opts.lang || 'ja';

    var subset = buildExportSubset(dataset, quality, target, lang);
    var csvOpts = {
      delimiter: format === 'tsv' ? '\t' : ',',
      lineEnding: '\r\n',
      includeHeader: opts.includeHeader !== false,
      csvInjectionProtection: opts.csvInjectionProtection !== false,
      allowNegativeNumbers: Boolean(opts.allowNegativeNumbers)
    };

    if (format === 'csv' || format === 'tsv') {
      var text = root.SheetCleanCSV.serializeDelimited(subset.headers, subset.rows, csvOpts);
      var encoded = root.SheetCleanEncoding.encodeString(text, encoding);
      return Promise.resolve({
        bytes: encoded.bytes,
        unmappableCount: encoded.unmappableCount,
        rowCount: subset.rows.length,
        mimeType: format === 'tsv' ? 'text/tab-separated-values' : 'text/csv',
        extension: format
      });
    }

    if (format === 'json') {
      var jsonText = serializeJson(subset.headers, subset.rows, opts);
      var jsonBytes = new TextEncoder().encode(jsonText);
      return Promise.resolve({
        bytes: jsonBytes,
        unmappableCount: 0,
        rowCount: subset.rows.length,
        mimeType: 'application/json',
        extension: 'json'
      });
    }

    if (format === 'xlsx') {
      return root.SheetCleanXLSX.writeXlsxAsync(subset.headers, subset.rows, {
        sheetName: opts.sheetName || 'SheetClean',
        includeHeader: opts.includeHeader !== false,
        csvInjectionProtection: opts.csvInjectionProtection !== false,
        allowNegativeNumbers: Boolean(opts.allowNegativeNumbers)
      }).then(function (xlsxBytes) {
        return {
          bytes: xlsxBytes,
          unmappableCount: 0,
          rowCount: subset.rows.length,
          mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          extension: 'xlsx'
        };
      });
    }

    return Promise.reject(new Error('Unsupported export format: ' + format));
  }

  /**
   * Formats clipboard text (default TSV for direct Excel/Google Sheets pasting).
   */
  function buildClipboardText(dataset, quality, options) {
    var opts = options || {};
    var subset = buildExportSubset(dataset, quality, opts.target || 'cleaned', opts.lang || 'ja');
    var format = opts.clipboardFormat || 'tsv';
    if (format === 'json') {
      return { text: serializeJson(subset.headers, subset.rows, opts), rowCount: subset.rows.length };
    }
    var text = root.SheetCleanCSV.serializeDelimited(subset.headers, subset.rows, {
      delimiter: format === 'csv' ? ',' : '\t',
      lineEnding: '\n',
      includeHeader: opts.includeHeader !== false,
      csvInjectionProtection: opts.csvInjectionProtection !== false,
      allowNegativeNumbers: Boolean(opts.allowNegativeNumbers)
    });
    return { text: text, rowCount: subset.rows.length };
  }

  /**
   * Generates a Cleansing Result Report (Markdown) without leaking raw personal data rows.
   */
  function generateCleansingReport(meta) {
    var isJa = (meta.lang || 'ja') !== 'en';
    var orig = meta.originalDataset;
    var curr = meta.currentDataset;
    var q = meta.quality;
    var steps = meta.steps || [];
    var now = new Date().toLocaleString(isJa ? 'ja-JP' : 'en-US');

    var lines = [];
    if (isJa) {
      lines.push('# SheetClean クレンジング結果レポート');
      lines.push('');
      lines.push('- **作成日時**: ' + now);
      lines.push('- **対象ファイル**: ' + (meta.fileName || '(貼り付けデータ)'));
      lines.push('- **プライバシー注記**: すべての処理はブラウザ内で完結しています。本レポートには個人情報を含む個別のデータ行は出力していません。');
      lines.push('');
      lines.push('## 1. データ件数の推移');
      lines.push('');
      lines.push('| 項目 | 読み込み時 | クレンジング後 | 差分 |');
      lines.push('| --- | ---: | ---: | ---: |');
      lines.push('| 行数 | ' + (orig ? orig.rows.length : 0) + ' | ' + curr.rows.length + ' | ' + (curr.rows.length - (orig ? orig.rows.length : 0)) + ' |');
      lines.push('| 列数 | ' + (orig ? orig.headers.length : 0) + ' | ' + curr.headers.length + ' | ' + (curr.headers.length - (orig ? orig.headers.length : 0)) + ' |');
      lines.push('');
      lines.push('## 2. 現在のデータ品質サマリー');
      lines.push('');
      lines.push('- **総行数**: ' + q.totalRows);
      lines.push('- **総列数**: ' + q.totalCols);
      lines.push('- **重複行数**: ' + q.duplicateRowCount + '（重複グループ数: ' + q.duplicateGroupCount + '）');
      lines.push('- **空白セル数**: ' + q.blankCellCount + '（空白率: ' + q.blankCellRate.toFixed(2) + '%）');
      lines.push('- **形式不正・要確認セル数**: ' + q.invalidCount);
      lines.push('- **元データからの修正セル数**: ' + q.modifiedCellsCount);
      lines.push('');
      lines.push('## 3. 列ごとの品質内訳');
      lines.push('');
      lines.push('| 列名 | 推定種別 | ユニーク値数 | 空白数 | 要確認数 |');
      lines.push('| --- | --- | ---: | ---: | ---: |');
      for (var c = 0; c < q.colStats.length; c++) {
        var cs = q.colStats[c];
        lines.push('| ' + cs.name.replace(/\|/g, '\\|') + ' | ' + cs.detectedType + ' | ' + cs.uniqueCount + ' | ' + cs.blankCount + ' | ' + cs.invalidCount + ' |');
      }
      lines.push('');
      lines.push('## 4. 実行した処理履歴（' + steps.length + ' 件）');
      lines.push('');
      if (steps.length === 0) {
        lines.push('実行されたクレンジング処理はありません。');
      } else {
        lines.push('| # | 処理名 | 変更セル数 | 削除行数 | 要確認件数 |');
        lines.push('| ---: | --- | ---: | ---: | ---: |');
        for (var i = 0; i < steps.length; i++) {
          var s = steps[i];
          lines.push('| ' + (i + 1) + ' | ' + (s.labelJa || s.labelEn) + ' | ' + s.summary.changedCells + ' | ' + s.summary.removedRows + ' | ' + s.summary.flaggedCount + ' |');
        }
      }
    } else {
      lines.push('# SheetClean Cleansing Result Report');
      lines.push('');
      lines.push('- **Generated**: ' + now);
      lines.push('- **Source File**: ' + (meta.fileName || '(Pasted Data)'));
      lines.push('- **Privacy Note**: All processing completed locally in the browser. Raw data rows are excluded from this summary report.');
      lines.push('');
      lines.push('## 1. Dataset Overview');
      lines.push('');
      lines.push('| Metric | Original | After Cleansing | Delta |');
      lines.push('| --- | ---: | ---: | ---: |');
      lines.push('| Rows | ' + (orig ? orig.rows.length : 0) + ' | ' + curr.rows.length + ' | ' + (curr.rows.length - (orig ? orig.rows.length : 0)) + ' |');
      lines.push('| Columns | ' + (orig ? orig.headers.length : 0) + ' | ' + curr.headers.length + ' | ' + (curr.headers.length - (orig ? orig.headers.length : 0)) + ' |');
      lines.push('');
      lines.push('## 2. Current Data Quality Summary');
      lines.push('');
      lines.push('- **Total Rows**: ' + q.totalRows);
      lines.push('- **Total Columns**: ' + q.totalCols);
      lines.push('- **Duplicate Rows**: ' + q.duplicateRowCount + ' (Groups: ' + q.duplicateGroupCount + ')');
      lines.push('- **Blank Cells**: ' + q.blankCellCount + ' (' + q.blankCellRate.toFixed(2) + '%)');
      lines.push('- **Invalid / Needs Review Cells**: ' + q.invalidCount);
      lines.push('- **Modified Cells vs Original**: ' + q.modifiedCellsCount);
      lines.push('');
      lines.push('## 3. Column Breakdown');
      lines.push('');
      lines.push('| Column | Detected Type | Unique Values | Blanks | Issues |');
      lines.push('| --- | --- | ---: | ---: | ---: |');
      for (var c2 = 0; c2 < q.colStats.length; c2++) {
        var cs2 = q.colStats[c2];
        lines.push('| ' + cs2.name.replace(/\|/g, '\\|') + ' | ' + cs2.detectedType + ' | ' + cs2.uniqueCount + ' | ' + cs2.blankCount + ' | ' + cs2.invalidCount + ' |');
      }
      lines.push('');
      lines.push('## 4. Applied Operations (' + steps.length + ')');
      lines.push('');
      if (steps.length === 0) {
        lines.push('No cleansing operations were executed.');
      } else {
        lines.push('| # | Operation | Changed Cells | Removed Rows | Flagged |');
        lines.push('| ---: | --- | ---: | ---: | ---: |');
        for (var j = 0; j < steps.length; j++) {
          var s2 = steps[j];
          lines.push('| ' + (j + 1) + ' | ' + (s2.labelEn || s2.labelJa) + ' | ' + s2.summary.changedCells + ' | ' + s2.summary.removedRows + ' | ' + s2.summary.flaggedCount + ' |');
        }
      }
    }

    return lines.join('\n');
  }

  /**
   * Triggers a local file download using Blob URL (works offline & under file://).
   */
  function triggerDownload(bytesOrText, fileName, mimeType) {
    var blob = bytesOrText instanceof Uint8Array
      ? new Blob([bytesOrText], { type: mimeType })
      : new Blob([String(bytesOrText)], { type: mimeType + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
  }

  var api = {
    buildExportSubset: buildExportSubset,
    serializeJson: serializeJson,
    exportDataAsync: exportDataAsync,
    buildClipboardText: buildClipboardText,
    generateCleansingReport: generateCleansingReport,
    triggerDownload: triggerDownload
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.SheetCleanExporter = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
