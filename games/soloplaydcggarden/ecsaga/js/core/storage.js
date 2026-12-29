(function (root) {
  'use strict';

  const KEYS = {
    save: 'ecsaga_save_v1',
    settings: 'ecsaga_settings_v1',
    stats: 'ecsaga_stats_v1'
  };

  function getStore() {
    try {
      if (typeof localStorage !== 'undefined') return localStorage;
    } catch (_) {
      return null;
    }
    return null;
  }

  function safeParse(str, fallback) {
    if (!str) return fallback;
    try {
      return JSON.parse(str);
    } catch (_) {
      return fallback;
    }
  }

  function loadSettings() {
    const store = getStore();
    const def = { lang: 'ja', tutorialCompleted: false };
    if (!store) return def;
    return Object.assign({}, def, safeParse(store.getItem(KEYS.settings), {}));
  }

  function saveSettings(settings) {
    const store = getStore();
    if (!store) return false;
    try {
      store.setItem(KEYS.settings, JSON.stringify(settings));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadSavedGame() {
    const store = getStore();
    if (!store) return null;
    const parsed = safeParse(store.getItem(KEYS.save), null);
    if (!parsed || !parsed.state || !parsed.version) return null;
    return parsed;
  }

  function saveGame(serializedEngine) {
    const store = getStore();
    if (!store) return false;
    try {
      const payload = {
        version: '1.0.0',
        savedAt: new Date().toISOString(),
        state: serializedEngine
      };
      store.setItem(KEYS.save, JSON.stringify(payload));
      return true;
    } catch (_) {
      return false;
    }
  }

  function clearSavedGame() {
    const store = getStore();
    if (!store) return;
    try {
      store.removeItem(KEYS.save);
    } catch (_) {
      // ignore
    }
  }

  function defaultStats() {
    return {
      totalRuns: 0,
      clears: 0,
      ceoClears: 0,
      exitClears: 0,
      rdRuns: 0,
      rdClears: 0,
      wholesaleRuns: 0,
      wholesaleClears: 0,
      bestClearTurn: null,
      maxRolling12Revenue: 0,
      maxNetExit: 0,
      history: []
    };
  }

  function loadStats() {
    const store = getStore();
    if (!store) return defaultStats();
    return Object.assign(defaultStats(), safeParse(store.getItem(KEYS.stats), {}));
  }

  function recordRunResult(record) {
    const store = getStore();
    const stats = loadStats();
    stats.totalRuns += 1;
    if (record.businessModel === 'rd') stats.rdRuns += 1;
    if (record.businessModel === 'wholesale') stats.wholesaleRuns += 1;

    if (record.cleared) {
      stats.clears += 1;
      if (record.businessModel === 'rd') stats.rdClears += 1;
      if (record.businessModel === 'wholesale') stats.wholesaleClears += 1;
      if (record.victoryRoute === 'ceo') stats.ceoClears += 1;
      if (record.victoryRoute === 'exit') stats.exitClears += 1;
      if (stats.bestClearTurn == null || record.turn < stats.bestClearTurn) {
        stats.bestClearTurn = record.turn;
      }
    }

    if ((record.rolling12Revenue || 0) > stats.maxRolling12Revenue) {
      stats.maxRolling12Revenue = record.rolling12Revenue;
    }
    if ((record.netExitProceeds || 0) > stats.maxNetExit) {
      stats.maxNetExit = record.netExitProceeds;
    }

    stats.history.unshift(Object.assign({ date: new Date().toISOString() }, record));
    if (stats.history.length > 30) {
      stats.history = stats.history.slice(0, 30);
    }

    if (store) {
      try {
        store.setItem(KEYS.stats, JSON.stringify(stats));
      } catch (_) {
        // ignore quota errors
      }
    }
    return stats;
  }

  function clearStats() {
    const store = getStore();
    if (!store) return;
    try {
      store.removeItem(KEYS.stats);
    } catch (_) {
      // ignore
    }
  }

  const exported = {
    KEYS,
    loadSettings,
    saveSettings,
    loadSavedGame,
    saveGame,
    clearSavedGame,
    loadStats,
    recordRunResult,
    clearStats
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.storage = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
