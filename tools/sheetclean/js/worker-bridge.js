/**
 * SheetClean - Dual-Mode Web Worker Bridge
 * Runs heavy operations in an inline Blob Web Worker when supported,
 * and gracefully falls back to async main-thread execution under strict file:// policies.
 * Supports real-time progress reporting and task cancellation.
 */
(function (root) {
  'use strict';

  var worker = null;
  var workerUrl = null;
  var workerFailed = false;
  var nextTaskId = 1;
  var activeTask = null;

  function buildWorkerScript() {
    var factorySource = root.createSheetCleanEngine.toString();
    return [
      '"use strict";',
      factorySource,
      'var engine = createSheetCleanEngine();',
      'self.onmessage = function(ev) {',
      '  var msg = ev.data || {};',
      '  var id = msg.id;',
      '  var onProgress = function(p) {',
      '    self.postMessage({ id: id, type: "progress", progress: p });',
      '  };',
      '  try {',
      '    var result;',
      '    if (msg.action === "executeOperation") {',
      '      result = engine.executeOperation(msg.dataset, msg.op, Object.assign({}, msg.options || {}, { onProgress: onProgress }));',
      '    } else if (msg.action === "analyzeQuality") {',
      '      result = engine.analyzeQuality(msg.dataset, Object.assign({}, msg.options || {}, { onProgress: onProgress }));',
      '    } else if (msg.action === "findDuplicates") {',
      '      result = engine.findDuplicates(msg.dataset, msg.columns, msg.options || {});',
      '    } else {',
      '      throw new Error("Unknown worker action: " + msg.action);',
      '    }',
      '    self.postMessage({ id: id, type: "result", result: result });',
      '  } catch (err) {',
      '    self.postMessage({ id: id, type: "error", error: err && err.message ? err.message : String(err) });',
      '  }',
      '};'
    ].join('\n');
  }

  function ensureWorker() {
    if (workerFailed) return null;
    if (worker) return worker;
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
      workerFailed = true;
      return null;
    }
    try {
      var script = buildWorkerScript();
      var blob = new Blob([script], { type: 'application/javascript' });
      workerUrl = URL.createObjectURL(blob);
      worker = new Worker(workerUrl);
      worker.onmessage = function (ev) {
        var data = ev.data || {};
        if (!activeTask || activeTask.id !== data.id) return;
        if (data.type === 'progress') {
          if (activeTask.onProgress) activeTask.onProgress(data.progress);
        } else if (data.type === 'result') {
          var resolve = activeTask.resolve;
          activeTask = null;
          resolve(data.result);
        } else if (data.type === 'error') {
          var reject = activeTask.reject;
          activeTask = null;
          reject(new Error(data.error));
        }
      };
      worker.onerror = function (err) {
        // Fallback gracefully (e.g. strict file:// CSP/security settings)
        workerFailed = true;
        terminateWorkerOnly();
        if (activeTask) {
          var fallbackTask = activeTask;
          activeTask = null;
          runOnMainThread(fallbackTask.payload, fallbackTask.onProgress)
            .then(fallbackTask.resolve, fallbackTask.reject);
        }
        if (err && err.preventDefault) err.preventDefault();
      };
      return worker;
    } catch (e) {
      workerFailed = true;
      return null;
    }
  }

  function terminateWorkerOnly() {
    if (worker) {
      try { worker.terminate(); } catch (e) { /* ignore */ }
      worker = null;
    }
    if (workerUrl) {
      try { URL.revokeObjectURL(workerUrl); } catch (e) { /* ignore */ }
      workerUrl = null;
    }
  }

  function runOnMainThread(payload, onProgress) {
    return new Promise(function (resolve, reject) {
      var cancelled = false;
      var taskHandle = {
        cancel: function () { cancelled = true; }
      };
      activeTask = {
        id: payload.id,
        isMainThread: true,
        cancel: taskHandle.cancel,
        reject: reject
      };
      setTimeout(function () {
        if (cancelled) {
          activeTask = null;
          reject(new Error('CANCELLED'));
          return;
        }
        try {
          var eng = root.SheetCleanEngine;
          if (onProgress) onProgress(0.1);
          var result;
          if (payload.action === 'executeOperation') {
            result = eng.executeOperation(payload.dataset, payload.op, Object.assign({}, payload.options || {}, { onProgress: onProgress }));
          } else if (payload.action === 'analyzeQuality') {
            result = eng.analyzeQuality(payload.dataset, Object.assign({}, payload.options || {}, { onProgress: onProgress }));
          } else if (payload.action === 'findDuplicates') {
            result = eng.findDuplicates(payload.dataset, payload.columns, payload.options || {});
          } else {
            throw new Error('Unknown action: ' + payload.action);
          }
          if (cancelled) {
            activeTask = null;
            reject(new Error('CANCELLED'));
            return;
          }
          if (onProgress) onProgress(1);
          activeTask = null;
          resolve(result);
        } catch (err) {
          activeTask = null;
          reject(err);
        }
      }, 16);
    });
  }

  /**
   * Executes a task via Web Worker (for datasets >= threshold or when available),
   * or fast synchronous/async main thread for tiny datasets.
   */
  function runTask(action, payload, onProgress) {
    // Cancel any stale task
    if (activeTask) {
      cancelCurrentTask();
    }

    var id = nextTaskId++;
    var fullPayload = Object.assign({ id: id, action: action }, payload);
    var rowCount = (payload.dataset && payload.dataset.rows) ? payload.dataset.rows.length : 0;

    // For small datasets (< 2000 rows), main-thread execution is instant (< 5ms) and avoids structured-clone overhead
    if (rowCount < 2000) {
      return runOnMainThread(fullPayload, onProgress);
    }

    var w = ensureWorker();
    if (!w) {
      return runOnMainThread(fullPayload, onProgress);
    }

    return new Promise(function (resolve, reject) {
      activeTask = {
        id: id,
        payload: fullPayload,
        onProgress: onProgress,
        resolve: resolve,
        reject: reject
      };
      try {
        w.postMessage(fullPayload);
      } catch (err) {
        activeTask = null;
        workerFailed = true;
        terminateWorkerOnly();
        runOnMainThread(fullPayload, onProgress).then(resolve, reject);
      }
    });
  }

  function cancelCurrentTask() {
    if (!activeTask) return false;
    var reject = activeTask.reject;
    var isMain = activeTask.isMainThread;
    if (isMain && activeTask.cancel) {
      activeTask.cancel();
    } else {
      terminateWorkerOnly();
    }
    activeTask = null;
    if (reject) reject(new Error('CANCELLED'));
    return true;
  }

  function isUsingWorker() {
    return !workerFailed && typeof Worker !== 'undefined';
  }

  var api = {
    runTask: runTask,
    cancelCurrentTask: cancelCurrentTask,
    isUsingWorker: isUsingWorker
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.SheetCleanWorker = api;
})(typeof self !== 'undefined' ? self : this);
