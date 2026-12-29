/**
 * SheetClean - Main UI Application Controller
 * Security: All user-supplied text is rendered strictly via textContent (zero innerHTML with user data).
 * Privacy: Loaded datasets and history stay strictly in memory and are wiped via Clear All Data.
 */
(function (root) {
  'use strict';

  var I18n = root.SheetCleanI18n;
  var Enc = root.SheetCleanEncoding;
  var CSV = root.SheetCleanCSV;
  var XLSX = root.SheetCleanXLSX;
  var Engine = root.SheetCleanEngine;
  var WorkerBridge = root.SheetCleanWorker;
  var Presets = root.SheetCleanPresets;
  var History = root.SheetCleanHistory.createHistoryManager();
  var Exporter = root.SheetCleanExporter;

  // =========================================================================
  // Built-in Fictional Sample Datasets (Zero Real Personal Data)
  // =========================================================================
  var SAMPLE_CUSTOMER_CSV = [
    '顧客ID,氏名,フリガナ,メールアドレス,電話番号,郵便番号,登録日,Webサイト',
    '00101,　山田　　太郎　,ﾔﾏﾀﾞ ﾀﾛｳ,  taro.yamada@EXAMPLE.COM ,０９０−１２３４−５６７８,〒００１ー０００１,2025/4/1,https://example.com/yamada',
    '00102,佐藤  花子,ｻﾄｳ ﾊﾅｺ,hanako.sato@Example.co.jp,0312345678,1000001,令和7年4月2日,https://example.co.jp',
    '00102,佐藤  花子,ｻﾄｳ ﾊﾅｺ,hanako.sato@Example.co.jp,0312345678,1000001,令和7年4月2日,https://example.co.jp',
    '00103,鈴木 一郎,スズキ イチロウ,invalid-email-format,08011112222,060-0001,03/04/2025,example-no-scheme.jp',
    '00104,高橋　美咲,タカハシ ミサキ,misaki@example.org,0120999888,〒5300001,2025.04.05,https://example.org/misaki',
    '00105,田中 健太,タナカ ケンタ,NULL,0422123456,12345,2025-02-30,N/A',
    ',,,,,,,',
    '00106,伊藤 裕子,ｲﾄｳ ﾕｳｺ,yuko.ito@EXAMPLE.NET,0459876543,220-0011,2025年04月08日,https://example.net'
  ].join('\r\n');

  var SAMPLE_PRODUCT_CSV = [
    '商品コード,商品名,カテゴリ,単価,在庫数,JANコード,備考',
    '000451,  オーガニック　コーヒー豆 200g  ,飲料,1280,25,4900000000012,"深煎り\n自家焙煎"',
    '000452,ステンレス　タンブラー,雑貨,2400,10,4900000000029,  保温保冷対応  ',
    '000451,オーガニック コーヒー豆 200g,飲料,1280,25,4900000000012,重複SKUサンプル',
    '000453,ドリップフィルター 100枚入,,480,N/A,0012345678901,未分類カテゴリ',
    '000454,★限定★　マグカップ（ネイビー）,雑貨,1650,15,4900000000043,NULL',
    '000455,電気ケトル　０．８Ｌ,家電,5980,,4900000000050,"空焚き防止\t自動オフ"'
  ].join('\r\n');

  // =========================================================================
  // Application State (Strictly In-Memory)
  // =========================================================================
  var state = {
    sourceType: null,      // 'file' | 'paste' | 'sample'
    fileName: '',
    isXlsx: false,
    rawBytes: null,        // Uint8Array for re-parsing on encoding/delimiter/header/sheet change
    rawText: null,         // string for paste/sample re-parsing
    sheets: [],
    activeSheetIndex: 0,
    detectedEncoding: '',
    detectedDelimiter: '',

    dataset: null,         // { headers, rows, rowIds, colIds }
    quality: null,         // output of Engine.analyzeQuality
    extraFlags: [],        // explicit review flags from latest roster/preset operations
    customDupIndices: null,// optional duplicate filter from specific-column duplicate check

    selectedScopeCols: new Set(),
    scopeMode: 'all',      // 'all' | 'selected'

    // Table view state
    searchQuery: '',
    filterMode: 'all',     // 'all' | 'duplicates' | 'blanks' | 'invalid' | 'modified' | 'col_blank' | 'col_invalid' | 'custom_dup'
    filterColIdx: -1,
    filteredIndices: [],
    page: 1,
    pageSize: 100,

    // Pending preview or edit
    pendingOp: null,
    pendingLabelJa: '',
    pendingLabelEn: '',
    pendingPreset: null,
    editingCell: null,

    theme: 'light'
  };

  function $(id) { return document.getElementById(id); }

  // =========================================================================
  // Toast & Progress Helpers
  // =========================================================================
  var toastTimer = null;
  function showToast(msg, isError) {
    var el = $('toast-msg');
    el.textContent = msg;
    el.classList.toggle('toast-err', Boolean(isError));
    el.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.add('hidden');
    }, 4200);
  }

  function showProgress(text, ratio) {
    $('progress-text').textContent = text || I18n.t('progressWorking');
    var pct = Math.max(0, Math.min(100, Math.round((ratio || 0) * 100)));
    $('progress-fill').style.width = pct + '%';
    $('progress-overlay').classList.remove('hidden');
  }

  function hideProgress() {
    $('progress-overlay').classList.add('hidden');
  }

  function openModal(id) {
    $(id).classList.remove('hidden');
  }

  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  // =========================================================================
  // Dataset Initialization & Quality Refresh
  // =========================================================================
  function loadParsedDataset(headers, rows, meta) {
    var rowIds = new Array(rows.length);
    for (var i = 0; i < rows.length; i++) rowIds[i] = i;
    var colIds = new Array(headers.length);
    for (var j = 0; j < headers.length; j++) colIds[j] = j;

    state.dataset = { headers: headers, rows: rows, rowIds: rowIds, colIds: colIds };
    state.extraFlags = [];
    state.customDupIndices = null;
    state.selectedScopeCols = new Set();
    state.scopeMode = 'all';
    $('scope-all').checked = true;
    state.filterMode = 'all';
    state.filterColIdx = -1;
    state.searchQuery = '';
    $('table-search').value = '';
    $('table-filter-mode').value = 'all';
    state.page = 1;

    History.init(state.dataset);

    // Update import status bar
    var delimLabel = meta.delimiter === '\t' ? 'TAB' : (meta.delimiter || 'XLSX');
    var statusEl = $('import-status');
    statusEl.textContent = I18n.t('importInfo', {
      name: state.fileName || '(Paste)',
      rows: rows.length.toLocaleString(),
      cols: headers.length,
      enc: meta.encoding || 'XLSX',
      delim: delimLabel
    });
    statusEl.classList.remove('hidden');
    $('btn-reparse').disabled = false;

    updateColumnSelectors();
    return refreshQualityAndRender();
  }

  function refreshQualityAndRender() {
    if (!state.dataset) {
      renderEmptyState();
      return Promise.resolve();
    }
    var showBar = state.dataset.rows.length >= 5000;
    if (showBar) showProgress(I18n.t('progressWorking'), 0.15);

    var region = $('roster-region') ? $('roster-region').value : 'jp';
    return WorkerBridge.runTask('analyzeQuality', {
      dataset: state.dataset,
      options: {
        region: region,
        originalDataset: History.getOriginalDataset(),
        extraFlags: state.extraFlags
      }
    }, function (p) {
      if (showBar) showProgress(I18n.t('progressWorking'), p);
    }).then(function (q) {
      state.quality = q;
      if (showBar) hideProgress();
      renderQualitySummary();
      applyTableFilterAndRender();
      renderHistory();
      updateActionButtonsState();
    }).catch(function (err) {
      if (showBar) hideProgress();
      if (err && err.message !== 'CANCELLED') {
        showToast(err.message || String(err), true);
      }
    });
  }

  function renderEmptyState() {
    $('quality-empty').classList.remove('hidden');
    $('quality-content').classList.add('hidden');
    $('table-empty').classList.remove('hidden');
    $('table-wrap').classList.add('hidden');
    $('pagination-bar').classList.add('hidden');
    $('active-filter-banner').classList.add('hidden');
    $('import-status').classList.add('hidden');
    $('export-status').classList.add('hidden');
    $('opt-sheet-wrap').classList.add('hidden');
    $('btn-reparse').disabled = true;
    $('scope-col-chips').textContent = '';
    renderHistory();
    updateActionButtonsState();
  }

  function updateActionButtonsState() {
    var hasData = Boolean(state.dataset && state.dataset.headers.length > 0);
    $('btn-undo').disabled = !History.canUndo();
    $('btn-redo').disabled = !History.canRedo();
    $('btn-restore-orig').disabled = !hasData || History.getSteps().length === 0;
    $('btn-compare-diff').disabled = !hasData;
    $('btn-export-recipe').disabled = History.getSteps().length === 0;
    $('btn-replay-recipe').disabled = !hasData;
    $('btn-export-download').disabled = !hasData;
    $('btn-copy-clipboard').disabled = !hasData;
    $('btn-export-report').disabled = !hasData;
  }

  // =========================================================================
  // File & Paste Parsing
  // =========================================================================
  function getImportOptions() {
    var delimVal = $('opt-delimiter').value;
    var delim = delimVal === 'tab' ? '\t' : delimVal;
    return {
      encoding: $('opt-encoding').value,
      delimiter: delim,
      hasHeader: $('opt-has-header').checked,
      sheetIndex: parseInt($('opt-sheet').value || '0', 10) || 0,
      colPrefix: I18n.getLang() === 'en' ? 'Column ' : '列'
    };
  }

  function parseFromCurrentSource() {
    var opts = getImportOptions();
    showProgress(I18n.t('progressWorking'), 0.2);

    return new Promise(function (resolve) {
      setTimeout(function () {
        try {
          if (state.isXlsx && state.rawBytes) {
            var xRes = XLSX.readXlsx(state.rawBytes, {
              sheetIndex: opts.sheetIndex,
              hasHeader: opts.hasHeader,
              colPrefix: opts.colPrefix
            });
            state.sheets = xRes.sheets;
            state.activeSheetIndex = xRes.activeSheetIndex;
            renderSheetSelector();
            hideProgress();
            resolve(loadParsedDataset(xRes.headers, xRes.rows, { encoding: 'XLSX (UTF-8)', delimiter: 'XLSX' }));
            return;
          }

          var text;
          var usedEnc = 'UTF-8';
          if (state.rawBytes) {
            var dec = Enc.decodeBytes(state.rawBytes, opts.encoding);
            text = dec.text;
            usedEnc = dec.usedEncoding.toUpperCase();
          } else if (state.rawText != null) {
            text = state.rawText;
            usedEnc = 'UTF-8 (Paste)';
          } else {
            hideProgress();
            resolve();
            return;
          }

          var parsed = CSV.parseDelimited(text, {
            delimiter: opts.delimiter,
            hasHeader: opts.hasHeader,
            colPrefix: opts.colPrefix
          });
          $('opt-sheet-wrap').classList.add('hidden');
          hideProgress();
          resolve(loadParsedDataset(parsed.headers, parsed.rows, {
            encoding: usedEnc,
            delimiter: parsed.delimiter
          }));
        } catch (err) {
          hideProgress();
          showToast((I18n.getLang() === 'en' ? 'Failed to load file: ' : '読み込みエラー: ') + (err.message || err), true);
          resolve();
        }
      }, 20);
    });
  }

  function renderSheetSelector() {
    var sel = $('opt-sheet');
    sel.textContent = '';
    for (var i = 0; i < state.sheets.length; i++) {
      var opt = document.createElement('option');
      opt.value = String(state.sheets[i].index);
      opt.textContent = state.sheets[i].name;
      if (state.sheets[i].index === state.activeSheetIndex) opt.selected = true;
      sel.appendChild(opt);
    }
    $('opt-sheet-wrap').classList.toggle('hidden', state.sheets.length === 0);
  }

  function handleFileUpload(file) {
    if (!file) return;
    if (file.size > 150 * 1024 * 1024) {
      showToast(I18n.getLang() === 'en'
        ? 'File exceeds 150MB browser safety limit.'
        : 'ファイルサイズが150MBを超えています。分割して読み込んでください。', true);
      return;
    }

    state.sourceType = 'file';
    state.fileName = file.name;
    state.rawText = null;
    state.isXlsx = /\.xlsx$/i.test(file.name);
    state.sheets = [];
    state.activeSheetIndex = 0;

    var reader = new FileReader();
    reader.onerror = function () {
      showToast(I18n.getLang() === 'en' ? 'Could not read file.' : 'ファイルの読み込みに失敗しました。', true);
    };
    reader.onload = function (ev) {
      state.rawBytes = new Uint8Array(ev.target.result);
      // Reset sheet select before parsing new xlsx
      $('opt-sheet').textContent = '';
      parseFromCurrentSource();
    };
    reader.readAsArrayBuffer(file);
  }

  // =========================================================================
  // Column Scope & Selectors
  // =========================================================================
  function updateColumnSelectors() {
    var headers = state.dataset ? state.dataset.headers : [];

    // Rebuild scope chips
    var chipsWrap = $('scope-col-chips');
    chipsWrap.textContent = '';
    var validSelected = new Set();

    for (var i = 0; i < headers.length; i++) {
      (function (idx, name) {
        var chip = document.createElement('label');
        chip.className = 'col-chip' + (state.selectedScopeCols.has(idx) ? ' selected' : '');
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = state.selectedScopeCols.has(idx);
        if (cb.checked) validSelected.add(idx);
        cb.addEventListener('change', function () {
          if (cb.checked) {
            state.selectedScopeCols.add(idx);
            state.scopeMode = 'selected';
            $('scope-selected').checked = true;
          } else {
            state.selectedScopeCols.delete(idx);
          }
          chip.classList.toggle('selected', cb.checked);
        });
        var span = document.createElement('span');
        span.textContent = (idx + 1) + ': ' + name;
        chip.appendChild(cb);
        chip.appendChild(span);
        chipsWrap.appendChild(chip);
      })(i, headers[i]);
    }
    state.selectedScopeCols = validSelected;

    // Populate single-column dropdowns in Columns & Rows tab
    var selectIds = ['cr-target-col', 'cr-split-col', 'cr-sort-col', 'cr-filter-col'];
    for (var s = 0; s < selectIds.length; s++) {
      var sel = $(selectIds[s]);
      if (!sel) continue;
      var prev = sel.value;
      sel.textContent = '';
      for (var c = 0; c < headers.length; c++) {
        var o = document.createElement('option');
        o.value = String(c);
        o.textContent = (c + 1) + ': ' + headers[c];
        sel.appendChild(o);
      }
      if (prev !== '' && Number(prev) < headers.length) sel.value = prev;
    }
  }

  function getSelectedColumnsParam() {
    if (state.scopeMode === 'all' || state.selectedScopeCols.size === 0) {
      return 'all';
    }
    return Array.from(state.selectedScopeCols).sort(function (a, b) { return a - b; });
  }

  function requireDataset() {
    if (!state.dataset || state.dataset.headers.length === 0) {
      showToast(I18n.getLang() === 'en' ? 'Please load a dataset first.' : '先にデータを読み込んでください。', true);
      return false;
    }
    return true;
  }

  // =========================================================================
  // Operation Execution & Preview Flow
  // =========================================================================
  function runOrPreviewOperation(op, labelJa, labelEn, forcePreview) {
    if (!requireDataset()) return;

    var isDestructive = [
      'dedupe_remove', 'dedupe_extract', 'blank_remove_rows', 'blank_remove_cols',
      'blank_extract_rows', 'blank_delete_rows_by_col', 'col_delete',
      'row_filter_extract', 'row_filter_delete'
    ].indexOf(op.type) !== -1;

    var showBar = state.dataset.rows.length >= 5000;
    if (showBar) showProgress(I18n.t('progressWorking'), 0.1);

    // Always run a fast dryRun first when previewing OR when checking for large deletions
    if (forcePreview || isDestructive) {
      WorkerBridge.runTask('executeOperation', {
        dataset: state.dataset,
        op: op,
        options: { dryRun: true, maxSamples: 60 }
      }, function (p) {
        if (showBar) showProgress(I18n.t('progressWorking'), p);
      }).then(function (dryRes) {
        if (showBar) hideProgress();
        var s = dryRes.summary;
        var totalRows = state.dataset.rows.length;
        var isLargeDelete = s.removedRows >= 50 || (totalRows > 0 && (s.removedRows / totalRows) >= 0.25 && s.removedRows > 0);

        if (forcePreview || isLargeDelete || (isDestructive && (s.removedRows > 0 || s.removedCols > 0))) {
          openPreviewModal(op, labelJa, labelEn, dryRes.summary);
        } else {
          commitOperation(op, labelJa, labelEn);
        }
      }).catch(function (err) {
        if (showBar) hideProgress();
        if (err && err.message !== 'CANCELLED') {
          showToast(err.message || String(err), true);
        }
      });
      return;
    }

    commitOperation(op, labelJa, labelEn);
  }

  function openPreviewModal(op, labelJa, labelEn, summary) {
    state.pendingOp = op;
    state.pendingLabelJa = labelJa;
    state.pendingLabelEn = labelEn;

    var totalRows = state.dataset.rows.length;
    var warnEl = $('preview-warn');
    var isLargeDelete = summary.removedRows >= 50 || (totalRows > 0 && (summary.removedRows / totalRows) >= 0.25 && summary.removedRows > 0);
    if (isLargeDelete) {
      var pct = totalRows > 0 ? ((summary.removedRows / totalRows) * 100).toFixed(1) : '0';
      warnEl.textContent = I18n.t('previewLargeDeleteWarn', { count: summary.removedRows.toLocaleString(), pct: pct });
      warnEl.classList.remove('hidden');
    } else {
      warnEl.classList.add('hidden');
    }

    $('preview-summary').textContent = I18n.t('previewSummary', {
      cells: summary.changedCells.toLocaleString(),
      rmRows: summary.removedRows.toLocaleString(),
      addCols: summary.addedCols,
      rmCols: summary.removedCols,
      flags: summary.flaggedCount.toLocaleString()
    });

    var body = $('preview-body');
    body.textContent = '';

    var hasAnyEffect = summary.changedCells > 0 || summary.removedRows > 0 ||
      summary.addedCols > 0 || summary.removedCols > 0 || summary.flaggedCount > 0;

    if (!hasAnyEffect) {
      var p = document.createElement('p');
      p.textContent = I18n.t('previewNoChanges');
      body.appendChild(p);
    } else if (summary.sampleChanges && summary.sampleChanges.length > 0) {
      body.appendChild(buildDiffTable(summary.sampleChanges.map(function (c) {
        return { rowNum: c.rowIdx + 1, colName: c.colName, before: c.before, after: c.after };
      })));
    } else if (summary.removedRowIndices && summary.removedRowIndices.length > 0) {
      var wrap = document.createElement('div');
      wrap.className = 'mini-table-wrap';
      var tbl = document.createElement('table');
      tbl.className = 'mini-table';
      var thead = document.createElement('thead');
      var htr = document.createElement('tr');
      var thNum = document.createElement('th');
      thNum.textContent = I18n.t('previewColRow');
      htr.appendChild(thNum);
      var maxColsShow = Math.min(state.dataset.headers.length, 6);
      for (var hc = 0; hc < maxColsShow; hc++) {
        var th = document.createElement('th');
        th.textContent = state.dataset.headers[hc];
        htr.appendChild(th);
      }
      thead.appendChild(htr);
      tbl.appendChild(thead);

      var tbody = document.createElement('tbody');
      var limit = Math.min(summary.removedRowIndices.length, 40);
      for (var ri = 0; ri < limit; ri++) {
        var rIdx = summary.removedRowIndices[ri];
        var tr = document.createElement('tr');
        var tdN = document.createElement('td');
        tdN.textContent = String(rIdx + 1);
        tr.appendChild(tdN);
        for (var cc = 0; cc < maxColsShow; cc++) {
          var td = document.createElement('td');
          td.textContent = String(state.dataset.rows[rIdx][cc] || '');
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      tbl.appendChild(tbody);
      wrap.appendChild(tbl);
      body.appendChild(wrap);
    } else if (summary.flaggedIssues && summary.flaggedIssues.length > 0) {
      var fWrap = document.createElement('div');
      fWrap.className = 'mini-table-wrap';
      var fTbl = document.createElement('table');
      fTbl.className = 'mini-table';
      var fHead = document.createElement('thead');
      var fHtr = document.createElement('tr');
      [I18n.t('previewColRow'), I18n.t('previewColName'), 'Value', 'Reason'].forEach(function (lbl) {
        var th = document.createElement('th');
        th.textContent = lbl;
        fHtr.appendChild(th);
      });
      fHead.appendChild(fHtr);
      fTbl.appendChild(fHead);
      var fBody = document.createElement('tbody');
      var fLim = Math.min(summary.flaggedIssues.length, 40);
      for (var fi = 0; fi < fLim; fi++) {
        var iss = summary.flaggedIssues[fi];
        var fTr = document.createElement('tr');
        [
          String(iss.rowIdx + 1),
          state.dataset.headers[iss.colIdx] || '',
          String(iss.value || ''),
          I18n.t('reason_' + iss.reason)
        ].forEach(function (txt) {
          var td = document.createElement('td');
          td.textContent = txt;
          fTr.appendChild(td);
        });
        fBody.appendChild(fTr);
      }
      fTbl.appendChild(fBody);
      fWrap.appendChild(fTbl);
      body.appendChild(fWrap);
    }

    $('btn-preview-confirm').disabled = !hasAnyEffect;
    openModal('modal-preview');
  }

  function buildDiffTable(diffs) {
    var wrap = document.createElement('div');
    wrap.className = 'mini-table-wrap';
    var tbl = document.createElement('table');
    tbl.className = 'mini-table';
    var thead = document.createElement('thead');
    var htr = document.createElement('tr');
    [
      I18n.t('previewColRow'),
      I18n.t('previewColName'),
      I18n.t('previewColBefore'),
      I18n.t('previewColAfter')
    ].forEach(function (hText) {
      var th = document.createElement('th');
      th.textContent = hText;
      htr.appendChild(th);
    });
    thead.appendChild(htr);
    tbl.appendChild(thead);

    var tbody = document.createElement('tbody');
    for (var i = 0; i < diffs.length; i++) {
      var d = diffs[i];
      var tr = document.createElement('tr');
      var td1 = document.createElement('td'); td1.textContent = String(d.rowNum);
      var td2 = document.createElement('td'); td2.textContent = String(d.colName);
      var td3 = document.createElement('td'); td3.textContent = String(d.before);
      var td4 = document.createElement('td'); td4.textContent = String(d.after); td4.className = 'cell-mod';
      tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3); tr.appendChild(td4);
      tbody.appendChild(tr);
    }
    tbl.appendChild(tbody);
    wrap.appendChild(tbl);
    return wrap;
  }

  function commitOperation(op, labelJa, labelEn) {
    var prevDs = state.dataset;
    var headersBefore = prevDs.headers.slice();
    var showBar = prevDs.rows.length >= 5000;
    if (showBar) showProgress(I18n.t('progressWorking'), 0.15);

    return WorkerBridge.runTask('executeOperation', {
      dataset: prevDs,
      op: op,
      options: { dryRun: false, maxSamples: 20 }
    }, function (p) {
      if (showBar) showProgress(I18n.t('progressWorking'), p);
    }).then(function (res) {
      if (showBar) hideProgress();
      var s = res.summary;

      // Record in history even if only validation flags were detected or rows/cols changed
      var mutated = s.changedCells > 0 || s.removedRows > 0 || s.addedRows > 0 || s.removedCols > 0 || s.addedCols > 0;
      if (mutated) {
        History.record(prevDs, op, labelJa, labelEn, s, headersBefore);
        state.dataset = res.dataset;
        // Clear stale flags when row indices changed
        if (s.removedRows > 0 || s.removedCols > 0 || s.addedCols > 0 || op.type === 'row_sort') {
          state.extraFlags = [];
        }
      }
      if (s.flaggedIssues && s.flaggedIssues.length > 0) {
        state.extraFlags = s.flaggedIssues;
      }

      updateColumnSelectors();
      return refreshQualityAndRender().then(function () {
        var lbl = I18n.getLang() === 'en' ? labelEn : labelJa;
        showToast(lbl + ' — ' + I18n.t('historyStepMeta', {
          cells: s.changedCells,
          rmRows: s.removedRows,
          flags: s.flaggedCount
        }));
      });
    }).catch(function (err) {
      if (showBar) hideProgress();
      if (err && err.message !== 'CANCELLED') {
        showToast(err.message || String(err), true);
      }
    });
  }

  // =========================================================================
  // Quality Summary Rendering
  // =========================================================================
  function renderQualitySummary() {
    var q = state.quality;
    if (!q) return;

    $('quality-empty').classList.add('hidden');
    $('quality-content').classList.remove('hidden');

    $('q-total-rows').textContent = q.totalRows.toLocaleString();
    $('q-total-cols').textContent = q.totalCols.toLocaleString();
    $('q-duplicates').textContent = q.duplicateRowCount.toLocaleString();
    $('q-blank-cells').textContent = q.blankCellCount.toLocaleString();
    $('q-blank-rate').textContent = q.blankCellRate.toFixed(1) + '%';
    $('q-invalid').textContent = q.invalidCount.toLocaleString();
    $('q-modified').textContent = q.modifiedCellsCount.toLocaleString();

    $('q-card-dup').classList.toggle('has-warn', q.duplicateRowCount > 0);
    $('q-card-blank').classList.toggle('has-warn', q.blankCellCount > 0);
    $('q-card-invalid').classList.toggle('has-issue', q.invalidCount > 0);
    $('q-card-mod').classList.toggle('has-mod', q.modifiedCellsCount > 0);

    var tbody = $('q-col-tbody');
    tbody.textContent = '';
    for (var i = 0; i < q.colStats.length; i++) {
      (function (cs) {
        var tr = document.createElement('tr');
        var tdName = document.createElement('td'); tdName.textContent = cs.name;
        var tdType = document.createElement('td'); tdType.textContent = cs.detectedType;
        var tdUniq = document.createElement('td'); tdUniq.textContent = cs.uniqueCount.toLocaleString();

        var tdBlank = document.createElement('td');
        if (cs.blankCount > 0) {
          var bBtn = document.createElement('button');
          bBtn.type = 'button';
          bBtn.className = 'link-btn';
          bBtn.textContent = cs.blankCount.toLocaleString();
          bBtn.addEventListener('click', function () {
            state.filterMode = 'col_blank';
            state.filterColIdx = cs.colIdx;
            state.page = 1;
            applyTableFilterAndRender();
            $('table-wrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
          tdBlank.appendChild(bBtn);
        } else {
          tdBlank.textContent = '0';
        }

        var tdInv = document.createElement('td');
        if (cs.invalidCount > 0) {
          var iBtn = document.createElement('button');
          iBtn.type = 'button';
          iBtn.className = 'link-btn';
          iBtn.textContent = cs.invalidCount.toLocaleString();
          iBtn.addEventListener('click', function () {
            state.filterMode = 'col_invalid';
            state.filterColIdx = cs.colIdx;
            state.page = 1;
            applyTableFilterAndRender();
            $('table-wrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
          tdInv.appendChild(iBtn);
        } else {
          tdInv.textContent = '0';
        }

        tr.appendChild(tdName); tr.appendChild(tdType); tr.appendChild(tdUniq); tr.appendChild(tdBlank); tr.appendChild(tdInv);
        tbody.appendChild(tr);
      })(q.colStats[i]);
    }
  }

  // =========================================================================
  // Data Preview & Editable Table (Paginated for 100k+ Row Smoothness)
  // =========================================================================
  function applyTableFilterAndRender() {
    if (!state.dataset) return;
    var rows = state.dataset.rows;
    var q = state.quality;
    var mode = state.filterMode;
    var query = state.searchQuery.trim().toLowerCase();

    var baseIndices = null;
    var bannerLabel = '';

    if (mode === 'duplicates' && q) {
      baseIndices = q.duplicateRowIndices;
      bannerLabel = I18n.t('tableFilterDuplicates') + ' (' + baseIndices.length + ')';
    } else if (mode === 'custom_dup' && state.customDupIndices) {
      baseIndices = state.customDupIndices;
      bannerLabel = I18n.t('tableFilterDuplicates') + ' (' + baseIndices.length + ')';
    } else if (mode === 'blanks' && q) {
      baseIndices = q.blankRowIndices;
      bannerLabel = I18n.t('tableFilterBlanks') + ' (' + baseIndices.length + ')';
    } else if (mode === 'invalid' && q) {
      baseIndices = q.invalidRowIndices;
      bannerLabel = I18n.t('tableFilterInvalid') + ' (' + baseIndices.length + ')';
    } else if (mode === 'modified' && q) {
      baseIndices = q.modifiedRowIndices;
      bannerLabel = I18n.t('tableFilterModified') + ' (' + baseIndices.length + ')';
    } else if (mode === 'col_blank' && state.filterColIdx >= 0) {
      baseIndices = [];
      for (var r = 0; r < rows.length; r++) {
        if (String(rows[r][state.filterColIdx] || '').replace(/[\s\u3000]+/g, '') === '') {
          baseIndices.push(r);
        }
      }
      bannerLabel = (state.dataset.headers[state.filterColIdx] || '') + ' — ' + I18n.t('qBlankCells') + ' (' + baseIndices.length + ')';
    } else if (mode === 'col_invalid' && q && state.filterColIdx >= 0) {
      var setC = new Set();
      for (var i = 0; i < q.invalidIssues.length; i++) {
        if (q.invalidIssues[i].colIdx === state.filterColIdx) setC.add(q.invalidIssues[i].rowIdx);
      }
      baseIndices = Array.from(setC).sort(function (a, b) { return a - b; });
      bannerLabel = (state.dataset.headers[state.filterColIdx] || '') + ' — ' + I18n.t('qInvalid') + ' (' + baseIndices.length + ')';
    }

    var filtered = [];
    if (baseIndices) {
      for (var bi = 0; bi < baseIndices.length; bi++) {
        var rIdx = baseIndices[bi];
        if (!query || rowMatchesSearch(rows[rIdx], query)) filtered.push(rIdx);
      }
    } else {
      for (var ri = 0; ri < rows.length; ri++) {
        if (!query || rowMatchesSearch(rows[ri], query)) filtered.push(ri);
      }
    }

    state.filteredIndices = filtered;
    var maxPage = Math.max(1, Math.ceil(filtered.length / state.pageSize));
    if (state.page > maxPage) state.page = maxPage;

    var bannerEl = $('active-filter-banner');
    if (bannerLabel || query) {
      $('active-filter-text').textContent = bannerLabel + (query ? (' | "' + state.searchQuery + '"') : '');
      bannerEl.classList.remove('hidden');
    } else {
      bannerEl.classList.add('hidden');
    }

    renderTablePage();
  }

  function rowMatchesSearch(row, lowerQuery) {
    for (var c = 0; c < row.length; c++) {
      if (String(row[c] == null ? '' : row[c]).toLowerCase().indexOf(lowerQuery) !== -1) {
        return true;
      }
    }
    return false;
  }

  function renderTablePage() {
    var ds = state.dataset;
    var q = state.quality;
    if (!ds || ds.headers.length === 0) {
      $('table-empty').classList.remove('hidden');
      $('table-wrap').classList.add('hidden');
      $('pagination-bar').classList.add('hidden');
      return;
    }

    $('table-empty').classList.add('hidden');
    $('table-wrap').classList.remove('hidden');
    $('pagination-bar').classList.remove('hidden');

    // Build lookup maps for ONLY the visible page (keeps 100k row rendering instantaneous!)
    var dupSet = new Set(state.customDupIndices || (q ? q.duplicateRowIndices : []));
    var issueMap = new Map();
    if (q && q.invalidIssues) {
      for (var ii = 0; ii < q.invalidIssues.length; ii++) {
        var iss = q.invalidIssues[ii];
        issueMap.set(iss.rowIdx + ':' + iss.colIdx, iss);
      }
    }

    // Header
    var thead = $('data-thead');
    thead.textContent = '';
    var htr = document.createElement('tr');
    var thNum = document.createElement('th');
    thNum.textContent = '#';
    htr.appendChild(thNum);
    for (var h = 0; h < ds.headers.length; h++) {
      var th = document.createElement('th');
      th.textContent = ds.headers[h];
      htr.appendChild(th);
    }
    thead.appendChild(htr);

    // Visible page slice
    var totalFiltered = state.filteredIndices.length;
    var totalPages = Math.max(1, Math.ceil(totalFiltered / state.pageSize));
    var startIdx = (state.page - 1) * state.pageSize;
    var endIdx = Math.min(totalFiltered, startIdx + state.pageSize);

    var tbody = $('data-tbody');
    tbody.textContent = '';
    var frag = document.createDocumentFragment();

    for (var p = startIdx; p < endIdx; p++) {
      var rowIdx = state.filteredIndices[p];
      var row = ds.rows[rowIdx];
      var tr = document.createElement('tr');
      var isDup = dupSet.has(rowIdx);
      if (isDup) tr.className = 'row-dup';

      var tdNum = document.createElement('td');
      tdNum.className = 'row-num-cell';
      tdNum.textContent = String(rowIdx + 1);
      if (isDup) {
        var dupBadge = document.createElement('span');
        dupBadge.className = 'badge-tag badge-dup';
        dupBadge.textContent = 'DUP';
        tdNum.appendChild(dupBadge);
      }
      tr.appendChild(tdNum);

      for (var c = 0; c < ds.headers.length; c++) {
        (function (rI, cI) {
          var val = String(row[cI] == null ? '' : row[cI]);
          var td = document.createElement('td');
          td.className = 'editable-cell';

          var origVal = History.getOriginalCellValue(ds, rI, cI);
          var isMod = origVal !== undefined && String(origVal) !== val;
          var issue = issueMap.get(rI + ':' + cI);
          var isBlank = val.replace(/[\s\u3000]+/g, '') === '';

          var textSpan = document.createElement('span');
          textSpan.textContent = val;
          td.appendChild(textSpan);

          if (issue) {
            td.classList.add('cell-err');
            var errBadge = document.createElement('span');
            errBadge.className = 'badge-tag badge-err';
            errBadge.textContent = '!';
            errBadge.title = I18n.t('reason_' + issue.reason);
            td.title = I18n.t('reason_' + issue.reason);
            td.appendChild(errBadge);
          } else if (isMod) {
            td.classList.add('cell-mod');
            var modBadge = document.createElement('span');
            modBadge.className = 'badge-tag badge-mod';
            modBadge.textContent = 'MOD';
            td.title = I18n.t('previewColBefore') + ': ' + String(origVal);
            td.appendChild(modBadge);
          } else if (isBlank) {
            td.classList.add('cell-blank');
            var blkBadge = document.createElement('span');
            blkBadge.className = 'badge-tag badge-blank';
            blkBadge.textContent = '∅';
            td.appendChild(blkBadge);
          }

          td.addEventListener('click', function () {
            openCellEditModal(rI, cI);
          });

          tr.appendChild(td);
        })(rowIdx, c);
      }
      frag.appendChild(tr);
    }
    tbody.appendChild(frag);

    $('table-showing').textContent = I18n.t('tableShowing', {
      from: totalFiltered === 0 ? 0 : (startIdx + 1).toLocaleString(),
      to: endIdx.toLocaleString(),
      total: totalFiltered.toLocaleString(),
      all: ds.rows.length.toLocaleString()
    });
    $('table-page-info').textContent = state.page + ' / ' + totalPages;
    $('btn-page-prev').disabled = state.page <= 1;
    $('btn-page-next').disabled = state.page >= totalPages;
  }

  function openCellEditModal(rowIdx, colIdx) {
    state.editingCell = { rowIdx: rowIdx, colIdx: colIdx };
    var currentVal = String(state.dataset.rows[rowIdx][colIdx] == null ? '' : state.dataset.rows[rowIdx][colIdx]);
    var origVal = History.getOriginalCellValue(state.dataset, rowIdx, colIdx);
    $('cell-edit-meta').textContent = '#' + (rowIdx + 1) + ' — ' + state.dataset.headers[colIdx];
    $('cell-edit-orig').textContent = origVal !== undefined ? String(origVal) : currentVal;
    $('cell-edit-input').value = currentVal;
    openModal('modal-cell-edit');
    $('cell-edit-input').focus();
  }

  // =========================================================================
  // Presets UI & Execution
  // =========================================================================
  function renderPresets() {
    var grid = $('preset-grid');
    grid.textContent = '';
    var isEn = I18n.getLang() === 'en';

    Presets.BUILTIN_PRESETS.forEach(function (preset) {
      var card = document.createElement('div');
      card.className = 'preset-card';

      var h4 = document.createElement('h4');
      h4.textContent = isEn ? preset.nameEn : preset.nameJa;
      var p = document.createElement('p');
      p.textContent = isEn ? preset.descEn : preset.descJa;

      var ul = document.createElement('ul');
      ul.className = 'preset-steps';
      var stList = isEn ? preset.stepsEn : preset.stepsJa;
      for (var i = 0; i < stList.length; i++) {
        var li = document.createElement('li');
        li.textContent = stList[i];
        ul.appendChild(li);
      }

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = I18n.t('presetRun');
      btn.addEventListener('click', function () { startBuiltinPreset(preset); });

      card.appendChild(h4); card.appendChild(p); card.appendChild(ul); card.appendChild(btn);
      grid.appendChild(card);
    });

    // Custom presets
    var cList = $('custom-preset-list');
    cList.textContent = '';
    var all = Presets.getAllPresets().filter(function (pr) { return !pr.builtin; });
    all.forEach(function (cp) {
      var card = document.createElement('div');
      card.className = 'preset-card';
      var h4 = document.createElement('h4');
      h4.textContent = cp.nameJa || cp.nameEn;
      var p = document.createElement('p');
      p.textContent = (cp.descJa || '') + ' (' + cp.steps.length + ' steps)';

      var row = document.createElement('div');
      row.className = 'control-row';

      var runBtn = document.createElement('button');
      runBtn.type = 'button';
      runBtn.className = 'btn btn-primary btn-sm';
      runBtn.textContent = I18n.t('btnExecute');
      runBtn.addEventListener('click', function () { runCustomPreset(cp); });

      var expBtn = document.createElement('button');
      expBtn.type = 'button';
      expBtn.className = 'btn btn-sm';
      expBtn.textContent = I18n.t('presetExportJson');
      expBtn.addEventListener('click', function () {
        var json = Presets.exportPresetToJson(cp);
        Exporter.triggerDownload(json, 'sheetclean-preset-' + (cp.nameJa || 'custom').replace(/[^\w\-一-龥ぁ-んァ-ヶ]/g, '_') + '.json', 'application/json');
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = I18n.t('presetDelete');
      delBtn.addEventListener('click', function () {
        Presets.removeCustomPreset(cp.id);
        renderPresets();
      });

      row.appendChild(runBtn); row.appendChild(expBtn); row.appendChild(delBtn);
      card.appendChild(h4); card.appendChild(p); card.appendChild(row);
      cList.appendChild(card);
    });
  }

  function startBuiltinPreset(preset) {
    if (!requireDataset()) return;
    if (!preset.needsColumns || preset.needsColumns.length === 0) {
      executeOpSequence(preset.buildOps({}, $('roster-region').value), preset.nameJa, preset.nameEn, preset.postFilter, {});
      return;
    }

    state.pendingPreset = preset;
    var detected = Presets.detectPresetColumnMapping(state.dataset);
    var body = $('preset-map-body');
    body.textContent = '';

    preset.needsColumns.forEach(function (role) {
      var fg = document.createElement('div');
      fg.className = 'field-group';
      fg.style.marginBottom = '0.7rem';

      var lbl = document.createElement('label');
      lbl.textContent = role === 'email' ? I18n.t('presetColEmail')
        : (role === 'phone' ? I18n.t('presetColPhone') : I18n.t('presetColCode'));
      var sel = document.createElement('select');
      sel.setAttribute('data-preset-role', role);

      var noneOpt = document.createElement('option');
      noneOpt.value = '';
      noneOpt.textContent = I18n.t('presetColNone');
      sel.appendChild(noneOpt);

      for (var c = 0; c < state.dataset.headers.length; c++) {
        var o = document.createElement('option');
        o.value = String(c);
        o.textContent = (c + 1) + ': ' + state.dataset.headers[c];
        if (detected[role] && detected[role][0] === c) o.selected = true;
        sel.appendChild(o);
      }
      fg.appendChild(lbl);
      fg.appendChild(sel);
      body.appendChild(fg);
    });

    openModal('modal-preset-map');
  }

  function executeOpSequence(ops, labelJa, labelEn, postFilter, mapping) {
    if (!ops || ops.length === 0) return;
    var chain = Promise.resolve();
    ops.forEach(function (op) {
      chain = chain.then(function () {
        return commitOperation(op, labelJa + ' (' + op.type + ')', labelEn + ' (' + op.type + ')');
      });
    });

    chain.then(function () {
      if (postFilter === 'duplicates_or_issues' && state.quality) {
        if (state.quality.duplicateRowCount > 0) {
          state.filterMode = 'duplicates';
          $('table-filter-mode').value = 'duplicates';
        } else if (state.quality.invalidCount > 0) {
          state.filterMode = 'invalid';
          $('table-filter-mode').value = 'invalid';
        }
        applyTableFilterAndRender();
      } else if (postFilter === 'blanks_and_code_dupes') {
        if (mapping && mapping.code && mapping.code.length > 0) {
          var dupCode = Engine.findDuplicates(state.dataset, mapping.code, { keep: 'first' });
          if (dupCode.allDuplicateIndices.length > 0) {
            state.customDupIndices = dupCode.allDuplicateIndices;
            state.filterMode = 'custom_dup';
            applyTableFilterAndRender();
            return;
          }
        }
        if (state.quality && state.quality.blankRowIndices.length > 0) {
          state.filterMode = 'blanks';
          $('table-filter-mode').value = 'blanks';
          applyTableFilterAndRender();
        }
      } else if (postFilter === 'email_issues_or_dupes') {
        if (mapping && mapping.email && mapping.email.length > 0) {
          var dupEmail = Engine.findDuplicates(state.dataset, mapping.email, { keep: 'first', ignoreCase: true });
          if (dupEmail.allDuplicateIndices.length > 0) {
            state.customDupIndices = dupEmail.allDuplicateIndices;
            state.filterMode = 'custom_dup';
            applyTableFilterAndRender();
            return;
          }
        }
        if (state.quality && state.quality.invalidCount > 0) {
          state.filterMode = 'invalid';
          $('table-filter-mode').value = 'invalid';
          applyTableFilterAndRender();
        }
      }
    });
  }

  function runCustomPreset(preset) {
    if (!requireDataset()) return;
    var ops = preset.steps.map(function (st) {
      return Presets.resolveStepOpForDataset(st, state.dataset.headers);
    });
    executeOpSequence(ops, preset.nameJa, preset.nameEn, null, {});
  }

  // =========================================================================
  // History Rendering & Diff Comparison
  // =========================================================================
  function renderHistory() {
    var steps = History.getSteps();
    var listEl = $('history-list');
    var emptyEl = $('history-empty');
    listEl.textContent = '';

    if (steps.length === 0) {
      emptyEl.classList.remove('hidden');
      listEl.classList.add('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    listEl.classList.remove('hidden');
    var isEn = I18n.getLang() === 'en';

    for (var i = steps.length - 1; i >= 0; i--) {
      var st = steps[i];
      var li = document.createElement('li');
      li.className = 'history-item';

      var left = document.createElement('strong');
      left.textContent = '#' + (i + 1) + ' ' + (isEn ? st.labelEn : st.labelJa);

      var right = document.createElement('span');
      right.className = 'history-meta';
      right.textContent = I18n.t('historyStepMeta', {
        cells: st.summary.changedCells,
        rmRows: st.summary.removedRows,
        flags: st.summary.flaggedCount
      });

      li.appendChild(left);
      li.appendChild(right);
      listEl.appendChild(li);
    }
  }

  function openCompareModal() {
    if (!requireDataset()) return;
    var cmp = History.computeComparison(state.dataset, 200);
    $('compare-summary').textContent = I18n.t('compareSummary', {
      origRows: cmp.origRows.toLocaleString(),
      currRows: cmp.currRows.toLocaleString(),
      rmRows: cmp.removedRowsCount.toLocaleString(),
      origCols: cmp.origCols,
      currCols: cmp.currCols,
      cells: cmp.changedCellsCount.toLocaleString()
    });
    var body = $('compare-body');
    body.textContent = '';
    if (cmp.diffs.length === 0) {
      var p = document.createElement('p');
      p.textContent = I18n.t('compareNoDiffs');
      body.appendChild(p);
    } else {
      body.appendChild(buildDiffTable(cmp.diffs));
    }
    openModal('modal-compare');
  }

  // =========================================================================
  // Help Modal Content
  // =========================================================================
  function renderHelpModal() {
    var container = $('help-modal-content');
    container.textContent = '';
    var isEn = I18n.getLang() === 'en';
    var items = isEn ? [
      ['1. 100% Local Processing & Privacy', 'All data parsing, cleansing, validation, and export run strictly inside your browser. Zero data is transmitted externally, zero analytics/tracking are included, and loaded data is never persisted to localStorage or IndexedDB. Use "Clear All Data" to wipe memory at any time.'],
      ['2. Data Accuracy Guarantees', 'Leading zeros (postal codes like 001-0001, phone numbers like 090..., SKUs like 000451) and long numeric IDs are preserved as exact strings and never converted into scientific notation. Ambiguous dates (e.g. 03/04/2025) and uncertain Japanese area codes are never guessed—they are flagged as "Needs Review".'],
      ['3. Email Validation Disclaimer', 'Email format validation checks syntax only. It does NOT verify mailbox existence or deliverability.'],
      ['4. CSV Injection Protection', 'When enabled (default), cells beginning with =, +, -, @, Tab, or CR are prefixed with a single quote (\') on export so spreadsheets do not execute unintended formulas.'],
      ['5. Basic Workflow', 'Load CSV/TSV/XLSX (or paste from Excel/Sheets) → Review Data Quality Summary → Click any issue metric to inspect rows → Choose Target Scope and run Presets or Cleansing tools → Compare Before/After → Export CSV/TSV/XLSX/JSON or Cleansing Report.']
    ] : [
      ['1. ブラウザ内処理とプライバシー保護', 'ファイルの読み込み・クレンジング・チェック・書き出しはすべてブラウザ内のみで実行されます。外部送信やアクセス解析は一切なく、読み込んだ名簿データや個人情報を含む履歴が端末に自動保存されることもありません。「データを消去」ボタンでいつでもメモリから破棄できます。'],
      ['2. データの正確性（先頭ゼロ維持・推測変換しない設計）', '郵便番号（001-0001等）・電話番号（090...）・商品コード（000451等）の先頭ゼロや長い数値は文字列として厳密に維持され、勝手に指数表記へ変換されません。曖昧な日付（03/04/2025等）や判別できない市外局番は推測で修正せず、「要確認データ」として抽出します。'],
      ['3. メールアドレス形式チェックの注意事項', 'メールアドレスの形式チェックは構文（書式）の確認のみを行います。実在性やメールの受信可能性を保証する機能ではありません。'],
      ['4. CSVインジェクション対策', '初期設定で有効になっており、=, +, -, @ などで始まるセルを安全にエスケープして出力し、Excel等で意図しない数式が実行されるリスクを軽減します。'],
      ['5. 基本的な操作手順', 'CSV/TSV/XLSXを読み込む（またはExcel等から貼り付け） → データ品質サマリーで重複・空白・要確認数を確認 → 問題カードをクリックして該当行を確認 → 適用範囲を選んでプリセットやクレンジングを実行 → 処理前後を比較 → CSV/TSV/XLSX/JSONや結果レポートを出力。']
    ];

    items.forEach(function (pair) {
      var h = document.createElement('h3');
      h.style.margin = '0.75rem 0 0.3rem';
      h.style.fontSize = '0.95rem';
      h.textContent = pair[0];
      var p = document.createElement('p');
      p.style.margin = '0 0 0.5rem';
      p.style.fontSize = '0.86rem';
      p.textContent = pair[1];
      container.appendChild(h);
      container.appendChild(p);
    });
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================
  function bindEvents() {
    // Header: Theme
    $('btn-theme-toggle').addEventListener('click', function () {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', state.theme);
      $('btn-theme-toggle').textContent = I18n.t(state.theme === 'dark' ? 'btnThemeLight' : 'btnThemeDark');
    });

    // Header: Language
    $('btn-lang-toggle').addEventListener('click', function () {
      var next = I18n.getLang() === 'ja' ? 'en' : 'ja';
      I18n.setLang(next);
      $('btn-theme-toggle').textContent = I18n.t(state.theme === 'dark' ? 'btnThemeLight' : 'btnThemeDark');
      renderPresets();
      renderHistory();
      renderHelpModal();
      if (state.dataset) {
        renderQualitySummary();
        applyTableFilterAndRender();
      }
    });

    // Header: Help
    $('btn-help').addEventListener('click', function () {
      renderHelpModal();
      openModal('modal-help');
    });

    // Header: Clear All Data (Memory Wipe)
    $('btn-clear-all').addEventListener('click', function () {
      if (!state.dataset && !state.rawBytes) return;
      if (!window.confirm(I18n.t('clearAllConfirm'))) return;
      WorkerBridge.cancelCurrentTask();
      state.sourceType = null;
      state.fileName = '';
      state.isXlsx = false;
      state.rawBytes = null;
      state.rawText = null;
      state.sheets = [];
      state.dataset = null;
      state.quality = null;
      state.extraFlags = [];
      state.customDupIndices = null;
      state.filteredIndices = [];
      state.selectedScopeCols = new Set();
      History.clearAll();
      $('file-input').value = '';
      $('paste-textarea').value = '';
      renderEmptyState();
      showToast(I18n.t('clearedMsg'));
    });

    // Close modal buttons
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close-modal'));
      });
    });

    // Progress Cancel
    $('btn-progress-cancel').addEventListener('click', function () {
      WorkerBridge.cancelCurrentTask();
      hideProgress();
      showToast(I18n.getLang() === 'en' ? 'Operation cancelled.' : '処理をキャンセルしました。');
    });

    // Import: File picker & Drag/Drop
    $('btn-choose-file').addEventListener('click', function () { $('file-input').click(); });
    $('file-input').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) handleFileUpload(e.target.files[0]);
    });

    var dz = $('dropzone');
    dz.addEventListener('dragover', function (e) { e.preventDefault(); dz.classList.add('drag-over'); });
    dz.addEventListener('dragleave', function () { dz.classList.remove('drag-over'); });
    dz.addEventListener('drop', function (e) {
      e.preventDefault();
      dz.classList.remove('drag-over');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFileUpload(e.dataTransfer.files[0]);
      }
    });

    // Import: Paste modal
    $('btn-open-paste').addEventListener('click', function () {
      openModal('modal-paste');
      $('paste-textarea').focus();
    });
    $('btn-paste-apply').addEventListener('click', function () {
      var txt = $('paste-textarea').value;
      if (!txt.trim()) return;
      closeModal('modal-paste');
      state.sourceType = 'paste';
      state.fileName = I18n.getLang() === 'en' ? 'pasted_data' : '貼り付けデータ';
      state.isXlsx = false;
      state.rawBytes = null;
      state.rawText = txt;
      state.sheets = [];
      parseFromCurrentSource();
    });

    // Import: Built-in samples
    $('btn-sample-customer').addEventListener('click', function () {
      state.sourceType = 'sample';
      state.fileName = 'sample_customers.csv';
      state.isXlsx = false;
      state.rawBytes = null;
      state.rawText = SAMPLE_CUSTOMER_CSV;
      state.sheets = [];
      parseFromCurrentSource();
    });
    $('btn-sample-product').addEventListener('click', function () {
      state.sourceType = 'sample';
      state.fileName = 'sample_products.csv';
      state.isXlsx = false;
      state.rawBytes = null;
      state.rawText = SAMPLE_PRODUCT_CSV;
      state.sheets = [];
      parseFromCurrentSource();
    });

    // Import: Reparse options
    $('btn-reparse').addEventListener('click', parseFromCurrentSource);
    $('opt-sheet').addEventListener('change', function () {
      if (state.isXlsx && state.rawBytes) parseFromCurrentSource();
    });

    // Quality Metric Cards Click -> Filter Table
    document.querySelectorAll('[data-qfilter]').forEach(function (card) {
      card.addEventListener('click', function () {
        if (!state.dataset) return;
        var mode = card.getAttribute('data-qfilter');
        state.filterMode = mode;
        state.filterColIdx = -1;
        state.customDupIndices = null;
        $('table-filter-mode').value = mode;
        state.page = 1;
        applyTableFilterAndRender();
        $('table-wrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });

    // Tabs
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('.tab-pane').forEach(function (pane) {
          pane.classList.toggle('active', pane.id === 'pane-' + target);
        });
      });
    });

    // Scope Bar
    $('scope-all').addEventListener('change', function () { if ($('scope-all').checked) state.scopeMode = 'all'; });
    $('scope-selected').addEventListener('change', function () { if ($('scope-selected').checked) state.scopeMode = 'selected'; });
    $('btn-scope-all').addEventListener('click', function () {
      if (!state.dataset) return;
      state.selectedScopeCols = new Set();
      for (var i = 0; i < state.dataset.headers.length; i++) state.selectedScopeCols.add(i);
      state.scopeMode = 'selected';
      $('scope-selected').checked = true;
      updateColumnSelectors();
    });
    $('btn-scope-clear').addEventListener('click', function () {
      state.selectedScopeCols = new Set();
      state.scopeMode = 'all';
      $('scope-all').checked = true;
      updateColumnSelectors();
    });

    // Custom Presets
    $('btn-save-custom-preset').addEventListener('click', function () {
      var steps = History.getSteps();
      if (steps.length === 0) {
        showToast(I18n.t('presetNoHistory'), true);
        return;
      }
      var name = $('custom-preset-name').value.trim() || ('Preset ' + (Presets.getAllPresets().length + 1));
      var desc = $('custom-preset-desc').value.trim();
      Presets.createCustomPreset(name, desc, steps, state.dataset ? state.dataset.headers : null);
      $('custom-preset-name').value = '';
      $('custom-preset-desc').value = '';
      renderPresets();
      showToast(I18n.getLang() === 'en' ? 'Custom preset created.' : 'カスタムプリセットを作成しました。');
    });
    $('btn-import-preset').addEventListener('click', function () { $('preset-file-input').click(); });
    $('preset-file-input').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function (ev) {
        try {
          Presets.importPresetFromJson(ev.target.result);
          renderPresets();
          showToast(I18n.getLang() === 'en' ? 'Preset imported.' : 'プリセットを読み込みました。');
        } catch (err) {
          showToast(err.message, true);
        }
      };
      r.readAsText(f);
      e.target.value = '';
    });

    // Preset Column Mapping Modal Confirm
    $('btn-preset-map-confirm').addEventListener('click', function () {
      var preset = state.pendingPreset;
      if (!preset) return;
      var mapping = {};
      $('preset-map-body').querySelectorAll('select[data-preset-role]').forEach(function (sel) {
        var role = sel.getAttribute('data-preset-role');
        mapping[role] = sel.value !== '' ? [parseInt(sel.value, 10)] : [];
      });
      closeModal('modal-preset-map');
      var ops = preset.buildOps(mapping, $('roster-region').value);
      executeOpSequence(ops, preset.nameJa, preset.nameEn, preset.postFilter, mapping);
    });

    // Duplicates Tab
    function buildDupOp(type) {
      var cols = $('dup-mode-spec').checked ? getSelectedColumnsParam() : 'all';
      return {
        type: type,
        columns: cols,
        keep: $('dup-keep').value,
        ignoreCase: $('dup-ignore-case').checked,
        trimBeforeCompare: $('dup-trim-before').checked
      };
    }
    $('btn-dup-preview').addEventListener('click', function () {
      runOrPreviewOperation(buildDupOp('dedupe_remove'), '重複行の削除', 'Remove Duplicate Rows', true);
    });
    $('btn-dup-remove').addEventListener('click', function () {
      runOrPreviewOperation(buildDupOp('dedupe_remove'), '重複行の削除', 'Remove Duplicate Rows', false);
    });
    $('btn-dup-extract').addEventListener('click', function () {
      runOrPreviewOperation(buildDupOp('dedupe_extract'), '重複データのみ抽出', 'Extract Duplicate Rows', true);
    });
    $('btn-dup-filter').addEventListener('click', function () {
      if (!requireDataset()) return;
      var op = buildDupOp('dedupe_remove');
      var res = Engine.findDuplicates(state.dataset, op.columns, op);
      state.customDupIndices = res.allDuplicateIndices;
      state.filterMode = 'custom_dup';
      state.page = 1;
      applyTableFilterAndRender();
      showToast((I18n.getLang() === 'en' ? 'Found duplicate rows: ' : '重複行を検出: ') + res.allDuplicateIndices.length);
    });

    // Strings Tab
    $('btn-str-trim').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_trim', columns: getSelectedColumnsParam(), includeFullWidth: $('str-trim-fw').checked
      }, '前後の空白削除', 'Trim Spaces', false);
    });
    $('btn-str-collapse').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_collapse_spaces', columns: getSelectedColumnsParam(), includeFullWidth: $('str-trim-fw').checked
      }, '連続空白の統一', 'Collapse Spaces', false);
    });
    $('btn-str-width-prev').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_width_convert', columns: getSelectedColumnsParam(), mode: $('str-width-mode').value
      }, '全角・半角変換', 'Width Conversion', true);
    });
    $('btn-str-width-run').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_width_convert', columns: getSelectedColumnsParam(), mode: $('str-width-mode').value
      }, '全角・半角変換', 'Width Conversion', false);
    });
    $('btn-str-case-run').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_case', columns: getSelectedColumnsParam(), mode: $('str-case-mode').value
      }, '大文字・小文字変換', 'Case Conversion', false);
    });
    $('btn-str-kana-run').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_kana', columns: getSelectedColumnsParam(), mode: $('str-kana-mode').value
      }, 'ひらがな・カタカナ変換', 'Kana Conversion', false);
    });
    $('btn-str-nl-run').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_remove_newlines_tabs', columns: getSelectedColumnsParam(), mode: $('str-nl-mode').value, newlines: true, tabs: true
      }, '改行・タブ文字の処理', 'Clean Newlines & Tabs', false);
    });
    $('str-sym-mode').addEventListener('change', function () {
      $('str-sym-custom').classList.toggle('hidden', $('str-sym-mode').value !== 'custom');
    });
    $('btn-str-sym-run').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_remove_symbols', columns: getSelectedColumnsParam(), mode: $('str-sym-mode').value, customChars: $('str-sym-custom').value
      }, '不要な記号の削除', 'Remove Symbols', true);
    });
    $('btn-str-unicode-run').addEventListener('click', function () {
      var form = $('str-unicode-form').value;
      runOrPreviewOperation({
        type: 'str_unicode_normalize', columns: getSelectedColumnsParam(), form: form
      }, 'Unicode正規化 (' + form + ')', 'Unicode Normalize (' + form + ')', false);
    });
    $('btn-str-ctrl-run').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_remove_control', columns: getSelectedColumnsParam()
      }, '制御文字の削除', 'Remove Control Characters', false);
    });
    $('btn-str-rep-prev').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_replace', columns: getSelectedColumnsParam(),
        find: $('str-rep-find').value, replaceWith: $('str-rep-with').value, caseSensitive: $('str-rep-case').checked
      }, '指定文字列の一括置換', 'Batch Replace', true);
    });
    $('btn-str-rep-run').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_replace', columns: getSelectedColumnsParam(),
        find: $('str-rep-find').value, replaceWith: $('str-rep-with').value, caseSensitive: $('str-rep-case').checked
      }, '指定文字列の一括置換', 'Batch Replace', false);
    });
    $('btn-str-rx-prev').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_regex_replace', columns: getSelectedColumnsParam(),
        pattern: $('str-rx-pat').value, flags: $('str-rx-flags').value, replaceWith: $('str-rx-with').value
      }, '正規表現置換', 'Regex Replace', true);
    });
    $('btn-str-rx-run').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'str_regex_replace', columns: getSelectedColumnsParam(),
        pattern: $('str-rx-pat').value, flags: $('str-rx-flags').value, replaceWith: $('str-rx-with').value
      }, '正規表現置換', 'Regex Replace', false);
    });

    // Blanks Tab
    $('btn-blank-rm-rows').addEventListener('click', function () {
      runOrPreviewOperation({ type: 'blank_remove_rows', treatWhitespaceAsEmpty: true }, '空白行の削除', 'Delete Blank Rows', false);
    });
    $('btn-blank-rm-cols').addEventListener('click', function () {
      runOrPreviewOperation({ type: 'blank_remove_cols' }, '空白列の削除', 'Delete Blank Columns', false);
    });
    $('btn-blank-fill-prev').addEventListener('click', function () {
      runOrPreviewOperation({ type: 'blank_fill', columns: getSelectedColumnsParam(), fillValue: $('blank-fill-val').value }, '空白セルへの値入力', 'Fill Blank Cells', true);
    });
    $('btn-blank-fill-run').addEventListener('click', function () {
      runOrPreviewOperation({ type: 'blank_fill', columns: getSelectedColumnsParam(), fillValue: $('blank-fill-val').value }, '空白セルへの値入力', 'Fill Blank Cells', false);
    });
    $('btn-blank-extract').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'blank_extract_rows', columns: getSelectedColumnsParam(), matchMode: $('blank-match-mode').value
      }, '空白を含む行の抽出', 'Extract Rows with Blanks', true);
    });
    $('btn-blank-delete-by-col').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'blank_delete_rows_by_col', columns: getSelectedColumnsParam(), matchMode: $('blank-match-mode').value
      }, '指定列が空白の行を削除', 'Delete Rows with Blank Columns', true);
    });
    function buildNullOp() {
      var tokens = $('blank-null-tokens').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      return { type: 'blank_normalize_nulls', columns: getSelectedColumnsParam(), tokens: tokens, replacement: $('blank-null-repl').value };
    }
    $('btn-blank-null-prev').addEventListener('click', function () {
      runOrPreviewOperation(buildNullOp(), 'NULL・N/A等の表記統一', 'Unify Missing Tokens', true);
    });
    $('btn-blank-null-run').addEventListener('click', function () {
      runOrPreviewOperation(buildNullOp(), 'NULL・N/A等の表記統一', 'Unify Missing Tokens', false);
    });

    // Roster Tab
    $('roster-region').addEventListener('change', function () {
      if (state.dataset) refreshQualityAndRender();
    });
    $('btn-roster-email-clean').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'roster_email_clean', columns: getSelectedColumnsParam(), lowercaseDomain: true
      }, 'メール空白削除・ドメイン小文字化', 'Clean Email & Lowercase Domain', false);
    });
    $('btn-roster-email-validate').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'roster_email_validate', columns: getSelectedColumnsParam()
      }, 'メール形式チェック', 'Validate Email Syntax', true);
    });
    function buildPhoneOp() {
      return {
        type: 'roster_phone_format', columns: getSelectedColumnsParam(),
        region: $('roster-region').value, action: $('roster-phone-action').value
      };
    }
    $('btn-roster-phone-prev').addEventListener('click', function () {
      runOrPreviewOperation(buildPhoneOp(), '電話番号の整形', 'Format Phone Numbers', true);
    });
    $('btn-roster-phone-run').addEventListener('click', function () {
      runOrPreviewOperation(buildPhoneOp(), '電話番号の整形', 'Format Phone Numbers', false);
    });
    function buildPostalOp() {
      return {
        type: 'roster_postal_format', columns: getSelectedColumnsParam(),
        region: $('roster-region').value, action: $('roster-postal-action').value
      };
    }
    $('btn-roster-postal-prev').addEventListener('click', function () {
      runOrPreviewOperation(buildPostalOp(), '郵便番号の整形・チェック', 'Format/Validate Postal Codes', true);
    });
    $('btn-roster-postal-run').addEventListener('click', function () {
      runOrPreviewOperation(buildPostalOp(), '郵便番号の整形・チェック', 'Format/Validate Postal Codes', false);
    });
    $('btn-roster-url-validate').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'roster_url_validate', columns: getSelectedColumnsParam()
      }, 'URL形式チェック', 'Validate URL Syntax', true);
    });
    $('btn-roster-name-run').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'roster_name_clean', columns: getSelectedColumnsParam(), innerSpaceMode: $('roster-name-mode').value
      }, '氏名の空白整理', 'Clean Name Spaces', false);
    });
    function buildDateOp() {
      return {
        type: 'roster_date_unify', columns: getSelectedColumnsParam(),
        targetFormat: $('roster-date-format').value, allowCompact8Digit: $('roster-date-compact8').checked
      };
    }
    $('btn-roster-date-prev').addEventListener('click', function () {
      runOrPreviewOperation(buildDateOp(), '日付表記の統一', 'Unify Date Format', true);
    });
    $('btn-roster-date-run').addEventListener('click', function () {
      runOrPreviewOperation(buildDateOp(), '日付表記の統一', 'Unify Date Format', false);
    });

    // Columns & Rows Tab
    $('btn-col-rename').addEventListener('click', function () {
      var idx = parseInt($('cr-target-col').value, 10);
      var newName = $('cr-rename-val').value.trim();
      if (!newName) return;
      runOrPreviewOperation({ type: 'col_rename', colIdx: idx, newName: newName }, '列名の変更', 'Rename Column', false);
      $('cr-rename-val').value = '';
    });
    $('btn-col-delete').addEventListener('click', function () {
      var idx = parseInt($('cr-target-col').value, 10);
      runOrPreviewOperation({ type: 'col_delete', columns: [idx] }, '列の削除', 'Delete Column', true);
    });
    $('btn-col-left').addEventListener('click', function () {
      if (!requireDataset()) return;
      var idx = parseInt($('cr-target-col').value, 10);
      if (idx <= 0) return;
      var order = state.dataset.headers.map(function (_, i) { return i; });
      var tmp = order[idx - 1]; order[idx - 1] = order[idx]; order[idx] = tmp;
      runOrPreviewOperation({ type: 'col_reorder', order: order }, '列を左へ移動', 'Move Column Left', false);
    });
    $('btn-col-right').addEventListener('click', function () {
      if (!requireDataset()) return;
      var idx = parseInt($('cr-target-col').value, 10);
      if (idx >= state.dataset.headers.length - 1) return;
      var order = state.dataset.headers.map(function (_, i) { return i; });
      var tmp = order[idx + 1]; order[idx + 1] = order[idx]; order[idx] = tmp;
      runOrPreviewOperation({ type: 'col_reorder', order: order }, '列を右へ移動', 'Move Column Right', false);
    });
    $('btn-col-add').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'col_add',
        name: $('cr-add-name').value.trim() || 'NewCol',
        defaultValue: $('cr-add-def').value,
        position: $('cr-add-pos').value
      }, '列の追加', 'Add Column', false);
      $('cr-add-name').value = '';
    });
    $('btn-col-merge').addEventListener('click', function () {
      var cols = getSelectedColumnsParam();
      if (!Array.isArray(cols) || cols.length < 2) {
        showToast(I18n.getLang() === 'en' ? 'Select at least 2 columns in Target Scope above.' : '上の適用範囲で結合する列を2つ以上選択してください。', true);
        return;
      }
      runOrPreviewOperation({
        type: 'col_merge',
        columns: cols,
        separator: $('cr-merge-sep').value,
        newName: $('cr-merge-name').value.trim() || 'Merged',
        skipEmpty: $('cr-merge-skip-empty').checked,
        removeSources: $('cr-merge-rm-src').checked
      }, '複数列の結合', 'Merge Columns', false);
    });
    $('btn-col-split').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'col_split',
        colIdx: parseInt($('cr-split-col').value, 10),
        delimiter: $('cr-split-delim').value,
        newPrefix: $('cr-split-prefix').value.trim(),
        maxSplits: parseInt($('cr-split-max').value || '0', 10) || 0,
        removeSource: $('cr-split-rm-src').checked
      }, '列の分割', 'Split Column', false);
    });
    $('btn-row-sort').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'row_sort',
        colIdx: parseInt($('cr-sort-col').value, 10),
        direction: $('cr-sort-dir').value,
        sortType: $('cr-sort-type').value
      }, '行の並べ替え', 'Sort Rows', false);
    });
    $('btn-row-extract').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'row_filter_extract',
        colIdx: parseInt($('cr-filter-col').value, 10),
        operator: $('cr-filter-op').value,
        value: $('cr-filter-val').value
      }, '条件に一致する行の抽出', 'Extract Matching Rows', true);
    });
    $('btn-row-delete').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'row_filter_delete',
        colIdx: parseInt($('cr-filter-col').value, 10),
        operator: $('cr-filter-op').value,
        value: $('cr-filter-val').value
      }, '条件に一致する行の削除', 'Delete Matching Rows', true);
    });
    $('btn-row-seq').addEventListener('click', function () {
      runOrPreviewOperation({
        type: 'row_add_seq',
        name: $('cr-seq-name').value.trim() || 'No',
        prefix: $('cr-seq-prefix').value,
        start: parseInt($('cr-seq-start').value || '1', 10) || 1,
        step: 1,
        padLength: parseInt($('cr-seq-pad').value || '0', 10) || 0,
        position: 'start'
      }, '連番列の自動付与', 'Add Sequential Numbers', false);
    });

    // Preview Modal Confirm
    $('btn-preview-confirm').addEventListener('click', function () {
      if (!state.pendingOp) return;
      var op = state.pendingOp;
      var lj = state.pendingLabelJa;
      var le = state.pendingLabelEn;
      state.pendingOp = null;
      closeModal('modal-preview');
      commitOperation(op, lj, le);
    });

    // Direct Cell Edit Save
    $('btn-cell-edit-save').addEventListener('click', function () {
      if (!state.editingCell) return;
      var c = state.editingCell;
      var newVal = $('cell-edit-input').value;
      closeModal('modal-cell-edit');
      commitOperation({
        type: 'cell_edit', rowIdx: c.rowIdx, colIdx: c.colIdx, value: newVal
      }, 'セルの直接編集', 'Direct Cell Edit');
    });

    // Table Controls
    var searchTimer = null;
    $('table-search').addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.searchQuery = $('table-search').value;
        state.page = 1;
        applyTableFilterAndRender();
      }, 180);
    });
    $('table-filter-mode').addEventListener('change', function () {
      state.filterMode = $('table-filter-mode').value;
      state.filterColIdx = -1;
      state.customDupIndices = null;
      state.page = 1;
      applyTableFilterAndRender();
    });
    $('btn-clear-filter').addEventListener('click', function () {
      state.filterMode = 'all';
      state.filterColIdx = -1;
      state.customDupIndices = null;
      state.searchQuery = '';
      $('table-search').value = '';
      $('table-filter-mode').value = 'all';
      state.page = 1;
      applyTableFilterAndRender();
    });
    $('table-page-size').addEventListener('change', function () {
      state.pageSize = parseInt($('table-page-size').value, 10) || 100;
      state.page = 1;
      renderTablePage();
    });
    $('btn-page-prev').addEventListener('click', function () {
      if (state.page > 1) { state.page--; renderTablePage(); }
    });
    $('btn-page-next').addEventListener('click', function () {
      var maxPage = Math.max(1, Math.ceil(state.filteredIndices.length / state.pageSize));
      if (state.page < maxPage) { state.page++; renderTablePage(); }
    });
    $('table-jump-row').addEventListener('change', function () {
      var rowNum = parseInt($('table-jump-row').value, 10);
      if (!rowNum || rowNum < 1) return;
      var targetIdx = rowNum - 1;
      var pos = state.filteredIndices.indexOf(targetIdx);
      if (pos !== -1) {
        state.page = Math.floor(pos / state.pageSize) + 1;
        renderTablePage();
      }
    });

    // History Controls
    $('btn-undo').addEventListener('click', function () {
      var prev = History.undo(state.dataset);
      if (!prev) return;
      state.dataset = prev;
      state.extraFlags = [];
      updateColumnSelectors();
      refreshQualityAndRender();
    });
    $('btn-redo').addEventListener('click', function () {
      var next = History.redo(state.dataset);
      if (!next) return;
      state.dataset = next;
      state.extraFlags = [];
      updateColumnSelectors();
      refreshQualityAndRender();
    });
    $('btn-restore-orig').addEventListener('click', function () {
      var orig = History.restoreOriginal(state.dataset);
      if (!orig) return;
      state.dataset = orig;
      state.extraFlags = [];
      updateColumnSelectors();
      refreshQualityAndRender();
      showToast(I18n.getLang() === 'en' ? 'Restored original dataset.' : '元データへ復元しました。');
    });
    $('btn-compare-diff').addEventListener('click', openCompareModal);
    $('btn-export-recipe').addEventListener('click', function () {
      var json = History.exportRecipeJson(false);
      Exporter.triggerDownload(json, 'sheetclean-recipe.json', 'application/json');
    });
    $('btn-replay-recipe').addEventListener('click', function () { $('recipe-file-input').click(); });
    $('recipe-file-input').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f || !requireDataset()) return;
      var r = new FileReader();
      r.onload = function (ev) {
        try {
          var steps = History.parseRecipeJson(ev.target.result);
          var ops = steps.map(function (st) {
            return Presets.resolveStepOpForDataset(st, state.dataset.headers);
          });
          executeOpSequence(ops, '手順JSON再適用', 'Replay Recipe', null, {});
        } catch (err) {
          showToast(err.message, true);
        }
      };
      r.readAsText(f);
      e.target.value = '';
    });

    // Export Controls
    $('btn-export-download').addEventListener('click', function () {
      if (!requireDataset()) return;
      var format = $('exp-format').value;
      var encoding = $('exp-encoding').value;
      var target = $('exp-target').value;
      var baseName = (state.fileName || 'sheetclean').replace(/\.[^.]+$/, '');
      var suffix = target === 'cleaned' ? '_cleaned' : ('_' + target);

      showProgress(I18n.t('progressWorking'), 0.3);
      Exporter.exportDataAsync(state.dataset, state.quality, {
        format: format,
        encoding: encoding,
        target: target,
        lang: I18n.getLang(),
        csvInjectionProtection: $('exp-csv-injection').checked,
        allowNegativeNumbers: $('exp-allow-negative').checked
      }).then(function (res) {
        hideProgress();
        Exporter.triggerDownload(res.bytes, baseName + suffix + '.' + res.extension, res.mimeType);
        var msg = I18n.t('exportSuccess', { rows: res.rowCount.toLocaleString() });
        if (res.unmappableCount > 0) {
          msg += ' ' + I18n.t('exportSjisWarn', { count: res.unmappableCount });
        }
        var st = $('export-status');
        st.textContent = msg;
        st.classList.remove('hidden');
        showToast(msg);
      }).catch(function (err) {
        hideProgress();
        showToast(err.message || String(err), true);
      });
    });

    $('btn-copy-clipboard').addEventListener('click', function () {
      if (!requireDataset()) return;
      var res = Exporter.buildClipboardText(state.dataset, state.quality, {
        target: $('exp-target').value,
        lang: I18n.getLang(),
        clipboardFormat: 'tsv',
        csvInjectionProtection: $('exp-csv-injection').checked,
        allowNegativeNumbers: $('exp-allow-negative').checked
      });
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(res.text).then(function () {
          showToast(I18n.t('copySuccess', { rows: res.rowCount.toLocaleString() }));
        }).catch(function () {
          fallbackCopyText(res.text, res.rowCount);
        });
      } else {
        fallbackCopyText(res.text, res.rowCount);
      }
    });

    $('btn-export-report').addEventListener('click', function () {
      if (!requireDataset()) return;
      var report = Exporter.generateCleansingReport({
        lang: I18n.getLang(),
        fileName: state.fileName,
        originalDataset: History.getOriginalDataset(),
        currentDataset: state.dataset,
        quality: state.quality,
        steps: History.getSteps()
      });
      var baseName = (state.fileName || 'sheetclean').replace(/\.[^.]+$/, '');
      Exporter.triggerDownload(report, baseName + '_report.md', 'text/markdown');
      showToast(I18n.getLang() === 'en' ? 'Cleansing report downloaded.' : 'クレンジング結果レポートを出力しました。');
    });
  }

  function fallbackCopyText(text, rowCount) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(I18n.t('copySuccess', { rows: rowCount.toLocaleString() }));
    } catch (e) {
      showToast(I18n.getLang() === 'en' ? 'Clipboard copy failed.' : 'クリップボードへのコピーに失敗しました。', true);
    }
    document.body.removeChild(ta);
  }

  // =========================================================================
  // Bootstrap
  // =========================================================================
  function init() {
    var defaultLang = I18n.initLang();
    I18n.setLang(defaultLang);

    // Respect system dark mode preference cleanly (no PII stored)
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      state.theme = 'dark';
      document.documentElement.setAttribute('data-theme', 'dark');
    }
    $('btn-theme-toggle').textContent = I18n.t(state.theme === 'dark' ? 'btnThemeLight' : 'btnThemeDark');

    renderPresets();
    renderHelpModal();
    bindEvents();
    renderEmptyState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
