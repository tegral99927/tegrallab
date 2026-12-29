/**
 * SheetClean - Cleansing Presets Manager
 * Provides 4 built-in business presets plus custom JSON preset creation, export, and import.
 */
(function (root) {
  'use strict';

  var BUILTIN_PRESETS = [
    {
      id: 'basic',
      builtin: true,
      nameJa: '基本クレンジング',
      nameEn: 'Basic Cleansing',
      descJa: '前後の空白削除・空白行の削除・完全一致する重複行の削除をまとめて実行します。',
      descEn: 'Trims leading/trailing spaces, removes blank rows, and deletes exact duplicate rows.',
      stepsJa: ['前後の空白削除（全列）', '空白行の削除', '完全一致する重複行の削除（最初の行を残す）'],
      stepsEn: ['Trim leading/trailing spaces (all columns)', 'Delete blank rows', 'Remove exact duplicate rows (keep first)'],
      needsColumns: [],
      buildOps: function () {
        return [
          { type: 'str_trim', columns: 'all', includeFullWidth: true },
          { type: 'blank_remove_rows', treatWhitespaceAsEmpty: true },
          { type: 'dedupe_remove', columns: 'all', keep: 'first' }
        ];
      },
      postFilter: null
    },
    {
      id: 'customer',
      builtin: true,
      nameJa: '顧客名簿整理',
      nameEn: 'Customer List Cleanup',
      descJa: '不要な空白の削除、メールアドレス形式チェック、電話番号の表記統一、重複候補の抽出を行います。',
      descEn: 'Removes extra spaces, checks email syntax, standardizes phone numbers, and highlights duplicate candidates.',
      stepsJa: ['不要な空白の削除（前後・連続空白）', 'メールアドレスの形式チェック', '電話番号の表記統一（日本/汎用）', '重複候補の抽出・確認表示'],
      stepsEn: ['Remove unnecessary spaces', 'Validate email syntax', 'Standardize phone format (JP/Generic)', 'Highlight duplicate candidates for review'],
      needsColumns: ['email', 'phone'],
      buildOps: function (mapping, region) {
        var ops = [
          { type: 'str_trim', columns: 'all', includeFullWidth: true },
          { type: 'str_collapse_spaces', columns: 'all', includeFullWidth: true }
        ];
        if (mapping.email && mapping.email.length > 0) {
          ops.push({ type: 'roster_email_validate', columns: mapping.email });
        }
        if (mapping.phone && mapping.phone.length > 0) {
          ops.push({ type: 'roster_phone_format', columns: mapping.phone, region: region || 'jp', action: 'add_hyphen' });
        }
        return ops;
      },
      postFilter: 'duplicates_or_issues'
    },
    {
      id: 'ec_product',
      builtin: true,
      nameJa: 'EC商品リスト整理',
      nameEn: 'EC Product List Cleanup',
      descJa: '不要な空白・改行の削除、商品コードの重複チェック、空白項目の抽出を行います。',
      descEn: 'Removes unnecessary spaces & line breaks, checks duplicate product codes, and highlights blank fields.',
      stepsJa: ['不要な空白・改行・タブの削除', '商品コード（SKU等）の重複チェック', '空白項目の抽出・確認表示'],
      stepsEn: ['Remove extra spaces, newlines & tabs', 'Check duplicate product codes (SKU)', 'Highlight rows with blank fields'],
      needsColumns: ['code'],
      buildOps: function () {
        return [
          { type: 'str_remove_newlines_tabs', columns: 'all', mode: 'space', newlines: true, tabs: true },
          { type: 'str_trim', columns: 'all', includeFullWidth: true },
          { type: 'str_collapse_spaces', columns: 'all', includeFullWidth: true }
        ];
      },
      postFilter: 'blanks_and_code_dupes'
    },
    {
      id: 'email_list',
      builtin: true,
      nameJa: 'メールリスト整理',
      nameEn: 'Email List Cleanup',
      descJa: '不要な空白の削除、メールドメインの小文字化、重複チェック、形式不正データの抽出を行います。',
      descEn: 'Trims spaces, lowercases email domains, checks duplicates, and highlights invalid email formats.',
      stepsJa: ['不要な空白の削除', 'メールドメイン部分の小文字統一', 'メールアドレスの重複チェック', '形式不正データの抽出・確認表示'],
      stepsEn: ['Remove unnecessary spaces', 'Lowercase email domains', 'Check duplicate emails', 'Highlight invalid email formats'],
      needsColumns: ['email'],
      buildOps: function (mapping) {
        var ops = [
          { type: 'str_trim', columns: 'all', includeFullWidth: true }
        ];
        if (mapping.email && mapping.email.length > 0) {
          ops.push({ type: 'roster_email_clean', columns: mapping.email, lowercaseDomain: true });
        }
        return ops;
      },
      postFilter: 'email_issues_or_dupes'
    }
  ];

  var customPresets = [];

  function getAllPresets() {
    return BUILTIN_PRESETS.concat(customPresets);
  }

  function getPresetById(id) {
    var all = getAllPresets();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return null;
  }

  /**
   * Auto-detects recommended column indices for a dataset (email, phone, postal, code, name, date).
   */
  function detectPresetColumnMapping(dataset) {
    var eng = root.SheetCleanEngine;
    var mapping = { email: [], phone: [], postal: [], code: [], url: [], date: [], name: [] };
    if (!dataset || !dataset.headers) return mapping;

    for (var c = 0; c < dataset.headers.length; c++) {
      var t = eng.detectColumnType(dataset.headers[c], dataset.rows, c);
      if (mapping[t]) mapping[t].push(c);
    }
    return mapping;
  }

  /**
   * Creates a custom preset from a list of steps (e.g. from processing history).
   */
  function createCustomPreset(name, description, steps, headers) {
    var cleanName = String(name || '').trim() || 'Custom Preset';
    var cleanDesc = String(description || '').trim();
    var sanitizedSteps = [];

    for (var i = 0; i < steps.length; i++) {
      var st = steps[i];
      if (!st || !st.op || !st.op.type) continue;
      // Never embed direct personal cell edits into reusable presets
      if (st.op.type === 'cell_edit') continue;

      var opCopy = JSON.parse(JSON.stringify(st.op));
      // Store column names alongside indices so preset works on other files with different column order
      var colNames = null;
      if (Array.isArray(opCopy.columns) && headers) {
        colNames = opCopy.columns.map(function (idx) { return headers[idx] || null; }).filter(Boolean);
      } else if (typeof opCopy.colIdx === 'number' && headers && headers[opCopy.colIdx]) {
        colNames = [headers[opCopy.colIdx]];
      }
      sanitizedSteps.push({
        op: opCopy,
        columnNames: colNames
      });
    }

    var preset = {
      id: 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      builtin: false,
      schema: 'sheetclean-preset-v1',
      nameJa: cleanName,
      nameEn: cleanName,
      descJa: cleanDesc,
      descEn: cleanDesc,
      createdAt: new Date().toISOString(),
      steps: sanitizedSteps
    };
    customPresets.push(preset);
    return preset;
  }

  function removeCustomPreset(id) {
    customPresets = customPresets.filter(function (p) { return p.id !== id; });
  }

  function exportPresetToJson(preset) {
    var payload = {
      schema: 'sheetclean-preset-v1',
      name: preset.nameJa || preset.nameEn || 'Custom Preset',
      description: preset.descJa || preset.descEn || '',
      exportedAt: new Date().toISOString(),
      steps: preset.steps || []
    };
    return JSON.stringify(payload, null, 2);
  }

  function importPresetFromJson(jsonText) {
    var parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e) {
      throw new Error('Invalid JSON format');
    }
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid preset structure');
    }
    var rawSteps = Array.isArray(parsed.steps) ? parsed.steps : [];
    if (rawSteps.length === 0) {
      throw new Error('Preset contains no operations');
    }

    var validSteps = [];
    for (var i = 0; i < rawSteps.length; i++) {
      var item = rawSteps[i];
      var op = item && item.op ? item.op : item;
      if (!op || typeof op !== 'object' || typeof op.type !== 'string') continue;
      if (op.type === 'cell_edit') continue;
      validSteps.push({
        op: op,
        columnNames: Array.isArray(item.columnNames) ? item.columnNames : null
      });
    }
    if (validSteps.length === 0) {
      throw new Error('No valid operations found in preset');
    }

    var preset = {
      id: 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      builtin: false,
      schema: 'sheetclean-preset-v1',
      nameJa: String(parsed.name || 'Imported Preset'),
      nameEn: String(parsed.name || 'Imported Preset'),
      descJa: String(parsed.description || ''),
      descEn: String(parsed.description || ''),
      steps: validSteps
    };
    customPresets.push(preset);
    return preset;
  }

  /**
   * Resolves column names in a saved step against the currently loaded dataset's headers.
   */
  function resolveStepOpForDataset(step, headers) {
    var op = JSON.parse(JSON.stringify(step.op || step));
    var colNames = step.columnNames;
    if (Array.isArray(colNames) && colNames.length > 0 && Array.isArray(headers)) {
      var matchedIndices = [];
      for (var i = 0; i < colNames.length; i++) {
        var idx = headers.indexOf(colNames[i]);
        if (idx !== -1) matchedIndices.push(idx);
      }
      if (matchedIndices.length > 0) {
        if (Array.isArray(op.columns)) {
          op.columns = matchedIndices;
        } else if (typeof op.colIdx === 'number') {
          op.colIdx = matchedIndices[0];
        }
      }
    }
    return op;
  }

  function clearCustomPresets() {
    customPresets = [];
  }

  var api = {
    BUILTIN_PRESETS: BUILTIN_PRESETS,
    getAllPresets: getAllPresets,
    getPresetById: getPresetById,
    detectPresetColumnMapping: detectPresetColumnMapping,
    createCustomPreset: createCustomPreset,
    removeCustomPreset: removeCustomPreset,
    exportPresetToJson: exportPresetToJson,
    importPresetFromJson: importPresetFromJson,
    resolveStepOpForDataset: resolveStepOpForDataset,
    clearCustomPresets: clearCustomPresets
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.SheetCleanPresets = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
