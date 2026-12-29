/**
 * SheetClean - Local RFC 4180 CSV/TSV Parser & Serializer
 * Features:
 * - Delimiter auto-detection (comma, tab, semicolon, pipe)
 * - Quoted fields with embedded commas, tabs, quotes, and newlines
 * - Exact string preservation (leading zeros, long numeric IDs, dates never mutated)
 * - CSV Injection (Formula Injection) protection
 */
(function (root) {
  'use strict';

  /**
   * Detects the most likely delimiter from sample text while respecting quoted fields.
   */
  function detectDelimiter(text) {
    if (!text) return ',';
    var candidates = [',', '\t', ';', '|'];
    var sample = text.length > 65536 ? text.slice(0, 65536) : text;

    var bestDelim = ',';
    var bestScore = -1;

    for (var c = 0; c < candidates.length; c++) {
      var delim = candidates[c];
      var counts = [];
      var inQuotes = false;
      var colCount = 0;
      var linesParsed = 0;

      for (var i = 0; i < sample.length && linesParsed < 25; i++) {
        var ch = sample[i];
        if (inQuotes) {
          if (ch === '"') {
            if (sample[i + 1] === '"') {
              i++;
            } else {
              inQuotes = false;
            }
          }
        } else {
          if (ch === '"') {
            inQuotes = true;
          } else if (ch === delim) {
            colCount++;
          } else if (ch === '\r' || ch === '\n') {
            if (ch === '\r' && sample[i + 1] === '\n') i++;
            counts.push(colCount + 1);
            colCount = 0;
            linesParsed++;
          }
        }
      }
      if (colCount > 0 || counts.length === 0) {
        counts.push(colCount + 1);
      }

      // Remove trailing empty single-col line if file ends with newline
      while (counts.length > 1 && counts[counts.length - 1] === 1 && sample.endsWith('\n')) {
        counts.pop();
      }

      var nonSingle = 0;
      var freq = new Map();
      var maxFreq = 0;
      var modeCols = 1;
      for (var j = 0; j < counts.length; j++) {
        var n = counts[j];
        if (n > 1) nonSingle++;
        var f = (freq.get(n) || 0) + 1;
        freq.set(n, f);
        if (f > maxFreq || (f === maxFreq && n > modeCols)) {
          maxFreq = f;
          modeCols = n;
        }
      }

      if (modeCols <= 1 || nonSingle === 0) continue;

      var consistency = maxFreq / counts.length;
      // Prefer tabs slightly when perfectly consistent (clipboard paste from Excel/Sheets)
      var tieBonus = delim === '\t' ? 0.05 : (delim === ',' ? 0.04 : 0);
      var score = consistency * 100 + Math.min(modeCols, 30) * 0.5 + tieBonus;
      if (score > bestScore) {
        bestScore = score;
        bestDelim = delim;
      }
    }

    return bestDelim;
  }

  /**
   * Parses CSV/TSV text into a 2D array of strings.
   * Preserves every cell as an exact string (no numeric/date coercion).
   */
  function parseRawGrid(text, delimiter) {
    if (!text) return [];
    var delim = delimiter || ',';
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;
    var atFieldStart = true;
    var len = text.length;

    // Strip leading BOM if still present
    var start = text.charCodeAt(0) === 0xFEFF ? 1 : 0;

    for (var i = start; i < len; i++) {
      var ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < len && text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else {
        if (atFieldStart && ch === '"') {
          inQuotes = true;
          atFieldStart = false;
        } else if (ch === delim) {
          row.push(field);
          field = '';
          atFieldStart = true;
        } else if (ch === '\r' || ch === '\n') {
          if (ch === '\r' && i + 1 < len && text[i + 1] === '\n') {
            i++;
          }
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
          atFieldStart = true;
        } else {
          field += ch;
          atFieldStart = false;
        }
      }
    }

    // Push final row unless the input ended cleanly on a newline with empty trailing buffer
    if (!atFieldStart || row.length > 0 || (rows.length === 0 && field.length > 0)) {
      row.push(field);
      rows.push(row);
    }

    return rows;
  }

  /**
   * Normalizes a 2D grid into { headers, rows, delimiter } with consistent column counts.
   */
  function parseDelimited(text, options) {
    var opts = options || {};
    var delimiter = (!opts.delimiter || opts.delimiter === 'auto')
      ? detectDelimiter(text)
      : opts.delimiter;
    var hasHeader = opts.hasHeader !== false;
    var colPrefix = opts.colPrefix || 'Column ';

    var grid = parseRawGrid(text, delimiter);
    if (grid.length === 0) {
      return { headers: [], rows: [], delimiter: delimiter };
    }

    // Determine max column count across all rows
    var maxCols = 0;
    for (var r = 0; r < grid.length; r++) {
      if (grid[r].length > maxCols) maxCols = grid[r].length;
    }

    // Pad ragged rows to maxCols
    for (var pr = 0; pr < grid.length; pr++) {
      while (grid[pr].length < maxCols) {
        grid[pr].push('');
      }
    }

    var headers;
    var dataRows;
    if (hasHeader) {
      headers = grid[0].map(function (h, idx) {
        var val = String(h == null ? '' : h);
        return val.length > 0 ? val : (colPrefix + (idx + 1));
      });
      dataRows = grid.slice(1);
    } else {
      headers = [];
      for (var c = 0; c < maxCols; c++) {
        headers.push(colPrefix + (c + 1));
      }
      dataRows = grid;
    }

    return {
      headers: headers,
      rows: dataRows,
      delimiter: delimiter
    };
  }

  /**
   * Detects whether a cell value could be interpreted as a spreadsheet formula (CSV Injection).
   */
  function isPotentialFormula(value, allowNegativeNumbers) {
    if (value == null) return false;
    var str = String(value);
    if (str.length === 0) return false;

    var first = str[0];
    // Leading tab or carriage return is a known CSV injection vector
    if (first === '\t' || first === '\r') return true;

    // Also inspect first non-space character (some spreadsheet tools trim spaces before '=')
    var trimmed = str.replace(/^[ \u3000]+/, '');
    if (trimmed.length === 0) return false;
    var lead = trimmed[0];

    if (lead === '=' || lead === '+' || lead === '@') {
      return true;
    }
    if (lead === '-') {
      if (allowNegativeNumbers && /^-\d+(\.\d+)?$/.test(trimmed)) {
        return false;
      }
      return true;
    }
    return false;
  }

  /**
   * Neutralizes dangerous formula prefixes for safe spreadsheet opening.
   */
  function sanitizeFormulaCell(value, options) {
    var str = String(value == null ? '' : value);
    var opts = options || {};
    if (!opts.csvInjectionProtection) return str;
    if (isPotentialFormula(str, Boolean(opts.allowNegativeNumbers))) {
      return "'" + str;
    }
    return str;
  }

  /**
   * Escapes a single cell according to RFC 4180.
   */
  function escapeField(value, delimiter) {
    var str = String(value == null ? '' : value);
    var needsQuotes = str.indexOf(delimiter) !== -1 ||
      str.indexOf('"') !== -1 ||
      str.indexOf('\n') !== -1 ||
      str.indexOf('\r') !== -1;
    if (needsQuotes) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  /**
   * Serializes headers and rows into CSV or TSV string.
   */
  function serializeDelimited(headers, rows, options) {
    var opts = options || {};
    var delimiter = opts.delimiter || ',';
    var lineEnding = opts.lineEnding || '\r\n';
    var includeHeader = opts.includeHeader !== false;
    var lines = [];

    if (includeHeader && headers && headers.length > 0) {
      var hCells = new Array(headers.length);
      for (var h = 0; h < headers.length; h++) {
        var hVal = sanitizeFormulaCell(headers[h], opts);
        hCells[h] = escapeField(hVal, delimiter);
      }
      lines.push(hCells.join(delimiter));
    }

    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var outCells = new Array(row.length);
      for (var c = 0; c < row.length; c++) {
        var val = sanitizeFormulaCell(row[c], opts);
        outCells[c] = escapeField(val, delimiter);
      }
      lines.push(outCells.join(delimiter));
    }

    return lines.join(lineEnding);
  }

  var api = {
    detectDelimiter: detectDelimiter,
    parseRawGrid: parseRawGrid,
    parseDelimited: parseDelimited,
    isPotentialFormula: isPotentialFormula,
    sanitizeFormulaCell: sanitizeFormulaCell,
    serializeDelimited: serializeDelimited
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.SheetCleanCSV = api;
})(typeof self !== 'undefined' ? self : this);
