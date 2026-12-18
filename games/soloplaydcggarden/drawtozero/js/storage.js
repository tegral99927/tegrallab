(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    window.DrawToZero = window.DrawToZero || {};
    window.DrawToZero.Storage = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STATS_KEY = 'drawtozero_stats_v1';
  const SETTINGS_KEY = 'drawtozero_settings_v1';
  const IDB_NAME = 'drawtozero_assets_db';
  const IDB_VERSION = 1;
  const IDB_STORE = 'images';

  const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
  const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15MB

  const DEFAULT_SLEEVE_PATH = './assets/sleeves/default-sleeve.webp';
  const DEFAULT_PLAYMAT_PATH = './assets/playmats/default-playmat.webp';

  function createEmptyModeStats() {
    return {
      totalPlays: 0,
      wins: 0,
      currentStreak: 0,
      bestStreak: 0,
      fastestWinMs: null,
      minCardsUsedWin: null,
      maxRemainingLifeWin: null,
      recentGames: []
    };
  }

  function createDefaultStats() {
    return {
      normal: createEmptyModeStats(),
      seed: createEmptyModeStats(),
      tutorial: {
        plays: 0,
        wins: 0,
        completed: false
      }
    };
  }

  function prefersReducedMotion() {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  }

  function createDefaultSettings() {
    return {
      animationMode: prefersReducedMotion() ? 'off' : 'full', // 'full' | 'simple' | 'off'
      confirmHighImpact: true,
      sleeve: {
        useCustom: false,
        zoom: 1,
        offsetX: 0,
        offsetY: 0
      },
      playmat: {
        useCustom: false,
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        brightness: 0.78,
        overlayOpacity: 0.52,
        fitMode: 'cover' // 'cover' | 'contain' | 'center'
      }
    };
  }

  function safeGetLocal(key) {
    try {
      if (typeof localStorage === 'undefined') return null;
      return localStorage.getItem(key);
    } catch (_e) {
      return null;
    }
  }

  function safeSetLocal(key, value) {
    try {
      if (typeof localStorage === 'undefined') {
        return { ok: false, error: 'ローカルストレージが利用できません。' };
      }
      localStorage.setItem(key, value);
      return { ok: true };
    } catch (err) {
      const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
      return {
        ok: false,
        error: isQuota
          ? 'ブラウザの保存容量が不足しているため設定を保存できませんでした。'
          : '設定の保存に失敗しました。'
      };
    }
  }

  function loadStats() {
    const raw = safeGetLocal(STATS_KEY);
    const defaults = createDefaultStats();
    if (!raw) return defaults;
    try {
      const parsed = JSON.parse(raw);
      return {
        normal: Object.assign(createEmptyModeStats(), parsed.normal || {}),
        seed: Object.assign(createEmptyModeStats(), parsed.seed || {}),
        tutorial: Object.assign(defaults.tutorial, parsed.tutorial || {})
      };
    } catch (_e) {
      return defaults;
    }
  }

  function saveStats(stats) {
    return safeSetLocal(STATS_KEY, JSON.stringify(stats));
  }

  /**
   * プレイ結果をモード別に分離して記録する
   * チュートリアルおよびシードモードは通常モードの勝率・連勝記録に影響しない。
   */
  function recordGameResult(result) {
    const stats = loadStats();
    const mode = result.mode || 'normal';

    if (mode === 'tutorial') {
      stats.tutorial.plays++;
      if (result.won) {
        stats.tutorial.wins++;
        stats.tutorial.completed = true;
      }
      saveStats(stats);
      return stats;
    }

    const bucket = mode === 'seed' ? stats.seed : stats.normal;
    bucket.totalPlays++;
    if (result.won) {
      bucket.wins++;
      bucket.currentStreak++;
      if (bucket.currentStreak > bucket.bestStreak) {
        bucket.bestStreak = bucket.currentStreak;
      }
      if (bucket.fastestWinMs == null || result.elapsedMs < bucket.fastestWinMs) {
        bucket.fastestWinMs = result.elapsedMs;
      }
      if (bucket.minCardsUsedWin == null || result.playedCount < bucket.minCardsUsedWin) {
        bucket.minCardsUsedWin = result.playedCount;
      }
      if (bucket.maxRemainingLifeWin == null || result.life > bucket.maxRemainingLifeWin) {
        bucket.maxRemainingLifeWin = result.life;
      }
    } else {
      bucket.currentStreak = 0;
    }

    bucket.recentGames.unshift({
      timestamp: Date.now(),
      seed: result.seed,
      won: Boolean(result.won),
      elapsedMs: result.elapsedMs,
      playedCount: result.playedCount,
      totalDrawn: result.totalDrawn,
      life: result.life,
      deckRemaining: result.deckRemaining,
      lossReason: result.lossReason || null
    });
    if (bucket.recentGames.length > 20) {
      bucket.recentGames.length = 20;
    }

    saveStats(stats);
    return stats;
  }

  function resetStats(targetMode) {
    const stats = loadStats();
    if (!targetMode || targetMode === 'all') {
      const fresh = createDefaultStats();
      saveStats(fresh);
      return fresh;
    }
    if (targetMode === 'normal') stats.normal = createEmptyModeStats();
    if (targetMode === 'seed') stats.seed = createEmptyModeStats();
    if (targetMode === 'tutorial') stats.tutorial = { plays: 0, wins: 0, completed: false };
    saveStats(stats);
    return stats;
  }

  function loadSettings() {
    const raw = safeGetLocal(SETTINGS_KEY);
    const defaults = createDefaultSettings();
    if (!raw) return defaults;
    try {
      const parsed = JSON.parse(raw);
      return {
        animationMode: parsed.animationMode || defaults.animationMode,
        confirmHighImpact:
          typeof parsed.confirmHighImpact === 'boolean'
            ? parsed.confirmHighImpact
            : defaults.confirmHighImpact,
        sleeve: Object.assign({}, defaults.sleeve, parsed.sleeve || {}),
        playmat: Object.assign({}, defaults.playmat, parsed.playmat || {})
      };
    } catch (_e) {
      return defaults;
    }
  }

  function saveSettings(settings) {
    return safeSetLocal(SETTINGS_KEY, JSON.stringify(settings));
  }

  // --- IndexedDB 画像ストレージ（ブラウザ内完結・外部送信なし） ---

  function openAssetDb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('このブラウザではIndexedDBが利用できません。'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = function (ev) {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error || new Error('IndexedDBの初期化に失敗しました。'));
      };
    });
  }

  async function saveImageAsset(key, dataUrl) {
    try {
      const db = await openAssetDb();
      return await new Promise(function (resolve, reject) {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const putReq = store.put(dataUrl, key);
        putReq.onerror = function () {
          reject(putReq.error);
        };
        tx.oncomplete = function () {
          db.close();
          resolve({ ok: true });
        };
        tx.onerror = function () {
          db.close();
          reject(tx.error || new Error('画像の保存に失敗しました。'));
        };
      });
    } catch (err) {
      const isQuota =
        err && (err.name === 'QuotaExceededError' || String(err.message || '').indexOf('Quota') !== -1);
      return {
        ok: false,
        error: isQuota
          ? 'ブラウザのストレージ容量が不足しています。画像を小さくするか不要データを削除してください。'
          : err && err.message
          ? err.message
          : '画像の保存に失敗しました。'
      };
    }
  }

  async function loadImageAsset(key) {
    try {
      const db = await openAssetDb();
      return await new Promise(function (resolve, reject) {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const getReq = store.get(key);
        getReq.onsuccess = function () {
          db.close();
          resolve(getReq.result || null);
        };
        getReq.onerror = function () {
          db.close();
          reject(getReq.error);
        };
      });
    } catch (_err) {
      return null;
    }
  }

  async function deleteImageAsset(key) {
    try {
      const db = await openAssetDb();
      return await new Promise(function (resolve, reject) {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.delete(key);
        tx.oncomplete = function () {
          db.close();
          resolve({ ok: true });
        };
        tx.onerror = function () {
          db.close();
          reject(tx.error);
        };
      });
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : '削除に失敗しました。' };
    }
  }

  /**
   * アップロードファイルの形式・容量を検証してImageオブジェクトを読み込む
   */
  function validateAndLoadImageFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error('画像ファイルが選択されていません。'));
        return;
      }
      if (ALLOWED_MIME_TYPES.indexOf(file.type) === -1) {
        reject(new Error('対応形式は PNG / JPEG / WebP のみです。'));
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        reject(new Error('ファイルサイズが大きすぎます（上限 15MB）。'));
        return;
      }

      const reader = new FileReader();
      reader.onload = function () {
        const img = new Image();
        img.onload = function () {
          resolve({ img: img, dataUrl: reader.result });
        };
        img.onerror = function () {
          reject(new Error('画像データの読み込みに失敗しました。破損している可能性があります。'));
        };
        img.src = reader.result;
      };
      reader.onerror = function () {
        reject(new Error('ファイルの読み込みに失敗しました。'));
      };
      reader.readAsDataURL(file);
    });
  }

  /**
   * スリーブ用（縦横比 63:88）に縦横比維持＋ズーム・オフセットで切り抜き・圧縮する
   */
  function renderCroppedSleeveDataUrl(img, opts) {
    const zoom = Math.max(0.5, Math.min(3, Number(opts.zoom) || 1));
    const offsetX = Math.max(-100, Math.min(100, Number(opts.offsetX) || 0));
    const offsetY = Math.max(-100, Math.min(100, Number(opts.offsetY) || 0));

    const outW = 504; // 63 * 8
    const outH = 704; // 88 * 8
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, outW, outH);

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = outW / outH;
    let baseW, baseH;
    if (imgRatio > boxRatio) {
      baseH = outH;
      baseW = outH * imgRatio;
    } else {
      baseW = outW;
      baseH = outW / imgRatio;
    }
    const drawW = baseW * zoom;
    const drawH = baseH * zoom;
    const dx = (outW - drawW) / 2 + (offsetX / 100) * (outW * 0.5);
    const dy = (outH - drawH) / 2 + (offsetY / 100) * (outH * 0.5);

    ctx.drawImage(img, dx, dy, drawW, drawH);

    // WebP圧縮を試み、非対応時はJPEGへフォールバック
    let out = canvas.toDataURL('image/webp', 0.88);
    if (!out || out.indexOf('data:image/webp') !== 0) {
      out = canvas.toDataURL('image/jpeg', 0.88);
    }
    return out;
  }

  /**
   * プレイマット用（最大1920x1080）にリサイズ・圧縮する（元画像を保持し表示位置・ズーム・明るさはCSSでリアルタイム調整）
   */
  function compressPlaymatDataUrl(img) {
    const maxW = 1920;
    const maxH = 1080;
    let w = img.naturalWidth;
    let h = img.naturalHeight;
    const scale = Math.min(1, maxW / w, maxH / h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    let out = canvas.toDataURL('image/webp', 0.85);
    if (!out || out.indexOf('data:image/webp') !== 0) {
      out = canvas.toDataURL('image/jpeg', 0.85);
    }
    return out;
  }

  return {
    DEFAULT_SLEEVE_PATH: DEFAULT_SLEEVE_PATH,
    DEFAULT_PLAYMAT_PATH: DEFAULT_PLAYMAT_PATH,
    ALLOWED_MIME_TYPES: ALLOWED_MIME_TYPES,
    MAX_UPLOAD_BYTES: MAX_UPLOAD_BYTES,
    createDefaultStats: createDefaultStats,
    createDefaultSettings: createDefaultSettings,
    loadStats: loadStats,
    saveStats: saveStats,
    recordGameResult: recordGameResult,
    resetStats: resetStats,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    saveImageAsset: saveImageAsset,
    loadImageAsset: loadImageAsset,
    deleteImageAsset: deleteImageAsset,
    validateAndLoadImageFile: validateAndLoadImageFile,
    renderCroppedSleeveDataUrl: renderCroppedSleeveDataUrl,
    compressPlaymatDataUrl: compressPlaymatDataUrl
  };
});
