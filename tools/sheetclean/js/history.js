/**
 * SheetClean - Processing History & Undo/Redo Manager
 * Strictly in-memory only: never persists personal data or history to localStorage/IndexedDB.
 */
(function (root) {
  'use strict';

  function createHistoryManager() {
    var originalDataset = null;
    var undoStack = []; // Array of { dataset, stepsSnapshot }
    var redoStack = [];
    var steps = []; // Array of executed step records

    function cloneDs(ds) {
      if (!ds) return null;
      return root.SheetCleanEngine.cloneDataset(ds);
    }

    function maxUndoDepth(rowCount) {
      if (rowCount >= 50000) return 5;
      if (rowCount >= 10000) return 12;
      return 30;
    }

    function init(dataset) {
      originalDataset = cloneDs(dataset);
      undoStack = [];
      redoStack = [];
      steps = [];
    }

    function record(prevDataset, op, labelJa, labelEn, summary, headersBefore) {
      var maxDepth = maxUndoDepth(prevDataset ? prevDataset.rows.length : 0);
      undoStack.push({
        dataset: cloneDs(prevDataset),
        stepsLength: steps.length
      });
      if (undoStack.length > maxDepth) {
        undoStack.shift();
      }
      redoStack = [];

      var colNames = null;
      if (op && Array.isArray(op.columns) && headersBefore) {
        colNames = op.columns.map(function (i) { return headersBefore[i] || null; }).filter(Boolean);
      } else if (op && typeof op.colIdx === 'number' && headersBefore && headersBefore[op.colIdx]) {
        colNames = [headersBefore[op.colIdx]];
      }

      var entry = {
        id: 'step_' + Date.now() + '_' + steps.length,
        timestamp: new Date().toISOString(),
        labelJa: labelJa,
        labelEn: labelEn,
        op: op ? JSON.parse(JSON.stringify(op)) : null,
        columnNames: colNames,
        summary: {
          changedCells: summary ? (summary.changedCells || 0) : 0,
          removedRows: summary ? (summary.removedRows || 0) : 0,
          addedRows: summary ? (summary.addedRows || 0) : 0,
          removedCols: summary ? (summary.removedCols || 0) : 0,
          addedCols: summary ? (summary.addedCols || 0) : 0,
          flaggedCount: summary ? (summary.flaggedCount || 0) : 0
        }
      };
      steps.push(entry);
      return entry;
    }

    function canUndo() {
      return undoStack.length > 0;
    }

    function canRedo() {
      return redoStack.length > 0;
    }

    function undo(currentDataset) {
      if (!canUndo()) return null;
      var prev = undoStack.pop();
      redoStack.push({
        dataset: cloneDs(currentDataset),
        removedSteps: steps.slice(prev.stepsLength)
      });
      steps = steps.slice(0, prev.stepsLength);
      return cloneDs(prev.dataset);
    }

    function redo(currentDataset) {
      if (!canRedo()) return null;
      var next = redoStack.pop();
      undoStack.push({
        dataset: cloneDs(currentDataset),
        stepsLength: steps.length
      });
      steps = steps.concat(next.removedSteps);
      return cloneDs(next.dataset);
    }

    function restoreOriginal(currentDataset) {
      if (!originalDataset) return null;
      if (currentDataset) {
        undoStack.push({
          dataset: cloneDs(currentDataset),
          stepsLength: steps.length
        });
        redoStack = [];
      }
      steps = [];
      return cloneDs(originalDataset);
    }

    /**
     * Exports processing steps as a replayable JSON recipe.
     * Excludes direct cell edits by default so no personal cell values are exported.
     */
    function exportRecipeJson(includeDirectCellEdits) {
      var recipeSteps = [];
      for (var i = 0; i < steps.length; i++) {
        var s = steps[i];
        if (!s.op || !s.op.type) continue;
        if (s.op.type === 'cell_edit' && !includeDirectCellEdits) continue;
        recipeSteps.push({
          labelJa: s.labelJa,
          labelEn: s.labelEn,
          op: s.op,
          columnNames: s.columnNames
        });
      }
      return JSON.stringify({
        schema: 'sheetclean-recipe-v1',
        exportedAt: new Date().toISOString(),
        note: 'Contains operation parameters only. Personal data rows are not exported.',
        steps: recipeSteps
      }, null, 2);
    }

    function parseRecipeJson(jsonText) {
      var parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (e) {
        throw new Error('Invalid JSON format');
      }
      if (!parsed || !Array.isArray(parsed.steps) || parsed.steps.length === 0) {
        throw new Error('No replayable steps found in JSON');
      }
      var valid = [];
      for (var i = 0; i < parsed.steps.length; i++) {
        var st = parsed.steps[i];
        if (st && st.op && typeof st.op.type === 'string') {
          valid.push(st);
        }
      }
      if (valid.length === 0) {
        throw new Error('No valid operations found in recipe');
      }
      return valid;
    }

    /**
     * Computes Before/After comparison between originalDataset and currentDataset.
     */
    function computeComparison(currentDataset, maxDiffs) {
      var limit = maxDiffs || 200;
      if (!originalDataset || !currentDataset) {
        return {
          origRows: 0, currRows: 0, origCols: 0, currCols: 0,
          removedRowsCount: 0, changedCellsCount: 0, diffs: []
        };
      }

      var origRowMap = new Map();
      var origRowIds = originalDataset.rowIds || [];
      for (var r = 0; r < originalDataset.rows.length; r++) {
        var rid = origRowIds[r] !== undefined ? origRowIds[r] : r;
        origRowMap.set(rid, originalDataset.rows[r]);
      }

      var origColMap = new Map();
      var origColIds = originalDataset.colIds || [];
      for (var c = 0; c < originalDataset.headers.length; c++) {
        var cid = origColIds[c] !== undefined ? origColIds[c] : c;
        origColMap.set(cid, c);
      }

      var diffs = [];
      var changedCellsCount = 0;
      var curRowIds = currentDataset.rowIds || [];
      var curColIds = currentDataset.colIds || [];

      for (var cr = 0; cr < currentDataset.rows.length; cr++) {
        var crid = curRowIds[cr] !== undefined ? curRowIds[cr] : cr;
        var origRow = origRowMap.get(crid);
        if (!origRow) continue;
        for (var cc = 0; cc < currentDataset.headers.length; cc++) {
          var ccid = curColIds[cc] !== undefined ? curColIds[cc] : cc;
          var origC = origColMap.get(ccid);
          if (origC === undefined) continue;
          var before = String(origRow[origC] == null ? '' : origRow[origC]);
          var after = String(currentDataset.rows[cr][cc] == null ? '' : currentDataset.rows[cr][cc]);
          if (before !== after) {
            changedCellsCount++;
            if (diffs.length < limit) {
              diffs.push({
                rowNum: cr + 1,
                origRowNum: crid + 1,
                colName: currentDataset.headers[cc],
                before: before,
                after: after
              });
            }
          }
        }
      }

      return {
        origRows: originalDataset.rows.length,
        currRows: currentDataset.rows.length,
        origCols: originalDataset.headers.length,
        currCols: currentDataset.headers.length,
        removedRowsCount: Math.max(0, originalDataset.rows.length - currentDataset.rows.length),
        changedCellsCount: changedCellsCount,
        diffs: diffs
      };
    }

    /**
     * Looks up the original cell value for a current row/col (for inline diff badge & tooltip).
     */
    function getOriginalCellValue(currentDataset, rowIdx, colIdx) {
      if (!originalDataset || !currentDataset) return undefined;
      var rid = currentDataset.rowIds ? currentDataset.rowIds[rowIdx] : rowIdx;
      var cid = currentDataset.colIds ? currentDataset.colIds[colIdx] : colIdx;
      var origR = originalDataset.rowIds ? originalDataset.rowIds.indexOf(rid) : rid;
      var origC = originalDataset.colIds ? originalDataset.colIds.indexOf(cid) : cid;
      if (origR < 0 || origR >= originalDataset.rows.length) return undefined;
      if (origC < 0 || origC >= originalDataset.headers.length) return undefined;
      return originalDataset.rows[origR][origC];
    }

    function clearAll() {
      originalDataset = null;
      undoStack = [];
      redoStack = [];
      steps = [];
    }

    return {
      init: init,
      record: record,
      canUndo: canUndo,
      canRedo: canRedo,
      undo: undo,
      redo: redo,
      restoreOriginal: restoreOriginal,
      getSteps: function () { return steps.slice(); },
      getOriginalDataset: function () { return originalDataset; },
      exportRecipeJson: exportRecipeJson,
      parseRecipeJson: parseRecipeJson,
      computeComparison: computeComparison,
      getOriginalCellValue: getOriginalCellValue,
      clearAll: clearAll
    };
  }

  var api = {
    createHistoryManager: createHistoryManager
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.SheetCleanHistory = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
