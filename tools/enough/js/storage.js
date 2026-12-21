(function () {
  'use strict';

  const STORAGE_KEY = 'tegral_lab_enough_v1';
  const APP_ID = 'tegral-lab-enough';
  const SCHEMA_VERSION = 1;
  const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB safety limit

  const VALID_HAVE_CATEGORIES = new Set([
    '',
    'food',
    'home',
    'relationships',
    'hobbies',
    'free_time',
    'health',
    'creation',
    'safe_environment',
    'other'
  ]);

  const VALID_DESIRE_KINDS = new Set([
    '',
    'needed_for_living',
    'peace_of_mind',
    'pure_enjoyment',
    'from_comparison',
    'unsure'
  ]);

  function nowIso() {
    return new Date().toISOString();
  }

  function todayDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function generateId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return prefix + '_' + window.crypto.randomUUID();
    }
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
  }

  function clampString(val, maxLen) {
    if (typeof val !== 'string') return '';
    return val.length > maxLen ? val.slice(0, maxLen) : val;
  }

  function isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
  }

  function validIsoOrNow(val) {
    if (typeof val === 'string' && val.trim() !== '') {
      const parsed = Date.parse(val);
      if (!Number.isNaN(parsed)) {
        return new Date(parsed).toISOString();
      }
    }
    return nowIso();
  }

  function validDateStr(val) {
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
      return val;
    }
    return todayDateString();
  }

  function detectInitialTheme() {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function createDefaultJoys(lang) {
    const samples = window.EnoughI18n
      ? window.EnoughI18n.getList('defaultJoys')
      : [
          '散歩をする',
          '好きな音楽を聴く',
          '読書をする',
          '温かい飲み物を楽しむ',
          'パズルを解く',
          '創作をする',
          '友人と話す',
          '空を眺める',
          'ゆっくり休む'
        ];
    const ts = nowIso();
    return samples.map(function (title, index) {
      return {
        id: generateId('joy'),
        title: title,
        memo: '',
        isDefaultSample: true,
        sampleIndex: index,
        createdAt: ts,
        updatedAt: ts
      };
    });
  }

  function createEmptyState(options) {
    const opts = options || {};
    const lang = opts.language === 'en' ? 'en' : 'ja';
    const theme = opts.theme === 'dark' || opts.theme === 'light' ? opts.theme : detectInitialTheme();
    const seedJoys = opts.seedJoys !== false;
    return {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: nowIso(),
      preferences: {
        language: lang,
        theme: theme
      },
      have: [],
      desires: [],
      enough: {
        current: {
          q1: '',
          q2: '',
          q3: '',
          q4: '',
          q5: '',
          updatedAt: ''
        },
        history: []
      },
      joys: seedJoys ? createDefaultJoys(lang) : [],
      notes: []
    };
  }

  function sanitizeHaveItem(item) {
    if (!isPlainObject(item)) return null;
    const text = clampString(item.text, 300).trim();
    const memo = clampString(item.memo, 1000);
    if (!text && !memo.trim()) return null;
    const category = typeof item.category === 'string' && VALID_HAVE_CATEGORIES.has(item.category)
      ? item.category
      : '';
    return {
      id: typeof item.id === 'string' && item.id.trim() ? clampString(item.id, 80) : generateId('have'),
      text: text || memo.trim().slice(0, 80),
      category: category,
      memo: memo,
      createdAt: validIsoOrNow(item.createdAt),
      updatedAt: validIsoOrNow(item.updatedAt || item.createdAt)
    };
  }

  function sanitizeDesireItem(item) {
    if (!isPlainObject(item)) return null;
    const title = clampString(item.title, 300).trim();
    const reason = clampString(item.reason, 500).trim();
    const memo = clampString(item.memo, 2000);
    if (!title && !reason && !memo.trim()) return null;
    const kind = typeof item.kind === 'string' && VALID_DESIRE_KINDS.has(item.kind)
      ? item.kind
      : '';
    return {
      id: typeof item.id === 'string' && item.id.trim() ? clampString(item.id, 80) : generateId('desire'),
      title: title,
      reason: reason,
      kind: kind,
      memo: memo,
      createdAt: validIsoOrNow(item.createdAt),
      updatedAt: validIsoOrNow(item.updatedAt || item.createdAt)
    };
  }

  function sanitizeEnoughSnapshot(item) {
    if (!isPlainObject(item)) return null;
    const q1 = clampString(item.q1, 2000);
    const q2 = clampString(item.q2, 2000);
    const q3 = clampString(item.q3, 2000);
    const q4 = clampString(item.q4, 2000);
    const q5 = clampString(item.q5, 3000);
    if (![q1, q2, q3, q4, q5].some(function (s) { return s.trim().length > 0; })) {
      return null;
    }
    return {
      id: typeof item.id === 'string' && item.id.trim() ? clampString(item.id, 80) : generateId('enough'),
      q1: q1,
      q2: q2,
      q3: q3,
      q4: q4,
      q5: q5,
      savedAt: validIsoOrNow(item.savedAt || item.updatedAt || item.createdAt)
    };
  }

  function sanitizeJoyItem(item) {
    if (!isPlainObject(item)) return null;
    const title = clampString(item.title, 200).trim();
    if (!title) return null;
    const memo = clampString(item.memo, 400);
    const isSample = Boolean(item.isDefaultSample) && Number.isInteger(item.sampleIndex) && item.sampleIndex >= 0 && item.sampleIndex <= 20;
    return {
      id: typeof item.id === 'string' && item.id.trim() ? clampString(item.id, 80) : generateId('joy'),
      title: title,
      memo: memo,
      isDefaultSample: isSample,
      sampleIndex: isSample ? item.sampleIndex : null,
      createdAt: validIsoOrNow(item.createdAt),
      updatedAt: validIsoOrNow(item.updatedAt || item.createdAt)
    };
  }

  function sanitizeNoteItem(item) {
    if (!isPlainObject(item)) return null;
    const title = clampString(item.title, 200).trim();
    const body = clampString(item.body, 20000);
    if (!title && !body.trim()) return null;
    const tags = Array.isArray(item.tags)
      ? item.tags
          .filter(function (tag) { return typeof tag === 'string'; })
          .map(function (tag) { return clampString(tag.trim(), 40); })
          .filter(Boolean)
          .filter(function (tag, idx, arr) { return arr.indexOf(tag) === idx; })
          .slice(0, 20)
      : [];
    return {
      id: typeof item.id === 'string' && item.id.trim() ? clampString(item.id, 80) : generateId('note'),
      title: title,
      body: body,
      recordDate: validDateStr(item.recordDate),
      tags: tags,
      createdAt: validIsoOrNow(item.createdAt),
      updatedAt: validIsoOrNow(item.updatedAt || item.createdAt)
    };
  }

  function validateAndMigrate(rawObj) {
    if (!isPlainObject(rawObj)) {
      return { ok: false, reason: 'not-object' };
    }
    if (rawObj.app !== APP_ID) {
      return { ok: false, reason: 'invalid-app' };
    }
    if (!Number.isInteger(rawObj.schemaVersion) || rawObj.schemaVersion < 1 || rawObj.schemaVersion > SCHEMA_VERSION) {
      return { ok: false, reason: 'unsupported-version' };
    }
    if (!Array.isArray(rawObj.have) || !Array.isArray(rawObj.desires) || !Array.isArray(rawObj.joys) || !Array.isArray(rawObj.notes)) {
      return { ok: false, reason: 'invalid-collections' };
    }
    if (!isPlainObject(rawObj.enough) || !isPlainObject(rawObj.enough.current) || !Array.isArray(rawObj.enough.history)) {
      return { ok: false, reason: 'invalid-enough' };
    }

    const prefs = isPlainObject(rawObj.preferences) ? rawObj.preferences : {};
    const language = prefs.language === 'en' ? 'en' : 'ja';
    const theme = prefs.theme === 'dark' ? 'dark' : 'light';

    const have = rawObj.have.map(sanitizeHaveItem).filter(Boolean);
    const desires = rawObj.desires.map(sanitizeDesireItem).filter(Boolean);
    const joys = rawObj.joys.map(sanitizeJoyItem).filter(Boolean);
    const notes = rawObj.notes.map(sanitizeNoteItem).filter(Boolean);
    const history = rawObj.enough.history.map(sanitizeEnoughSnapshot).filter(Boolean);

    const cur = rawObj.enough.current;
    const currentEnough = {
      q1: clampString(cur.q1, 2000),
      q2: clampString(cur.q2, 2000),
      q3: clampString(cur.q3, 2000),
      q4: clampString(cur.q4, 2000),
      q5: clampString(cur.q5, 3000),
      updatedAt: typeof cur.updatedAt === 'string' && cur.updatedAt ? validIsoOrNow(cur.updatedAt) : ''
    };

    const normalized = {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: validIsoOrNow(rawObj.updatedAt),
      preferences: {
        language: language,
        theme: theme
      },
      have: have,
      desires: desires,
      enough: {
        current: currentEnough,
        history: history
      },
      joys: joys,
      notes: notes
    };

    return {
      ok: true,
      data: normalized,
      summary: {
        have: have.length,
        desires: desires.length,
        history: history.length,
        joys: joys.length,
        notes: notes.length
      }
    };
  }

  function parseAndValidateJson(jsonText) {
    if (typeof jsonText !== 'string' || jsonText.trim() === '') {
      return { ok: false, reason: 'empty' };
    }
    if (new Blob([jsonText]).size > MAX_IMPORT_BYTES) {
      return { ok: false, reason: 'too-large' };
    }
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (err) {
      return { ok: false, reason: 'parse-error', error: err };
    }
    return validateAndMigrate(parsed);
  }

  function load() {
    let raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      return {
        status: 'unavailable',
        data: createEmptyState(),
        error: err
      };
    }

    if (raw === null) {
      return {
        status: 'empty',
        data: createEmptyState()
      };
    }

    const validated = parseAndValidateJson(raw);
    if (!validated.ok) {
      return {
        status: 'corrupted',
        data: createEmptyState(),
        rawCorrupt: raw,
        reason: validated.reason
      };
    }

    return {
      status: 'ok',
      data: validated.data
    };
  }

  function isQuotaError(err) {
    if (!err) return false;
    return (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014
    );
  }

  function save(state) {
    const toStore = Object.assign({}, state, {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: nowIso()
    });

    let serialized;
    try {
      serialized = JSON.stringify(toStore);
    } catch (err) {
      return { ok: false, reason: 'serialize-failed', error: err };
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
      // Verify readback so we never claim saved if storage silently dropped it
      const verified = window.localStorage.getItem(STORAGE_KEY);
      if (verified !== serialized) {
        return { ok: false, reason: 'verify-failed' };
      }
      return {
        ok: true,
        updatedAt: toStore.updatedAt,
        bytes: new Blob([serialized]).size
      };
    } catch (err) {
      return {
        ok: false,
        reason: isQuotaError(err) ? 'quota' : 'failed',
        error: err
      };
    }
  }

  function clearAll() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err };
    }
  }

  function estimateSizeKb(state) {
    try {
      const bytes = new Blob([JSON.stringify(state)]).size;
      return (bytes / 1024).toFixed(1);
    } catch (_e) {
      return '0.0';
    }
  }

  function buildJsonExport(state) {
    const payload = Object.assign({}, state, {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: nowIso()
    });
    return JSON.stringify(payload, null, 2);
  }

  function buildMarkdownExport(state, includeAll) {
    const i18n = window.EnoughI18n;
    const t = i18n ? i18n.t : function (k) { return k; };
    const categories = i18n ? i18n.getMap('have.categories') : {};
    const kinds = i18n ? i18n.getMap('desires.kinds') : {};
    const lines = [];

    lines.push('# Enough — ' + t('brand.subtitle'));
    lines.push('');
    lines.push('> ' + t('brand.catchcopy'));
    lines.push('');
    lines.push('- Exported: ' + new Date().toLocaleString(i18n && i18n.getLang() === 'en' ? 'en-US' : 'ja-JP'));
    lines.push('');

    // Free Notes
    lines.push('## ' + t('notes.title'));
    lines.push('');
    if (!state.notes.length) {
      lines.push('_' + t('notes.empty') + '_');
      lines.push('');
    } else {
      state.notes.forEach(function (note) {
        const heading = note.title || t('common.untitled');
        lines.push('### ' + heading);
        const meta = [];
        if (note.recordDate) meta.push(t('notes.recordDate') + ': ' + note.recordDate);
        if (note.tags && note.tags.length) meta.push('Tags: ' + note.tags.map(function (tg) { return '#' + tg; }).join(' '));
        if (meta.length) lines.push('*' + meta.join(' | ') + '*');
        lines.push('');
        if (note.body) {
          lines.push(note.body);
          lines.push('');
        }
      });
    }

    if (includeAll) {
      // What I Have
      lines.push('---');
      lines.push('');
      lines.push('## ' + t('have.title'));
      lines.push('');
      if (!state.have.length) {
        lines.push('_' + t('have.empty') + '_');
        lines.push('');
      } else {
        state.have.forEach(function (item) {
          const catLabel = item.category && categories[item.category] ? '[' + categories[item.category] + '] ' : '';
          lines.push('- ' + catLabel + item.text);
          if (item.memo && item.memo.trim()) {
            lines.push('  - ' + item.memo.trim().replace(/\n/g, '\n    '));
          }
        });
        lines.push('');
      }

      // Sorting Desires
      lines.push('---');
      lines.push('');
      lines.push('## ' + t('desires.title'));
      lines.push('');
      if (!state.desires.length) {
        lines.push('_' + t('desires.empty') + '_');
        lines.push('');
      } else {
        state.desires.forEach(function (item) {
          const kindLabel = item.kind && kinds[item.kind] ? '[' + kinds[item.kind] + '] ' : '';
          lines.push('- ' + kindLabel + (item.title || t('common.untitled')));
          if (item.reason) {
            lines.push('  - ' + t('desires.reasonPrefix') + item.reason);
          }
          if (item.memo && item.memo.trim()) {
            lines.push('  - ' + item.memo.trim().replace(/\n/g, '\n    '));
          }
        });
        lines.push('');
      }

      // My Enough
      lines.push('---');
      lines.push('');
      lines.push('## ' + t('enough.title'));
      lines.push('');
      const qKeys = ['q1', 'q2', 'q3', 'q4', 'q5'];
      const cur = state.enough.current;
      const hasCurrent = qKeys.some(function (k) { return cur[k] && cur[k].trim(); });
      if (hasCurrent) {
        qKeys.forEach(function (k) {
          if (cur[k] && cur[k].trim()) {
            lines.push('### ' + t('enough.' + k));
            lines.push(cur[k].trim());
            lines.push('');
          }
        });
      } else {
        lines.push('_' + t('enough.notSavedYet') + '_');
        lines.push('');
      }

      if (state.enough.history.length) {
        lines.push('### ' + t('enough.historyTitle'));
        lines.push('');
        state.enough.history.forEach(function (snap) {
          lines.push('#### ' + new Date(snap.savedAt).toLocaleString(i18n && i18n.getLang() === 'en' ? 'en-US' : 'ja-JP'));
          qKeys.forEach(function (k) {
            if (snap[k] && snap[k].trim()) {
              lines.push('- **' + t('enough.' + k) + '**');
              lines.push('  ' + snap[k].trim().replace(/\n/g, '\n  '));
            }
          });
          lines.push('');
        });
      }

      // Small Joys
      lines.push('---');
      lines.push('');
      lines.push('## ' + t('joys.title'));
      lines.push('');
      if (!state.joys.length) {
        lines.push('_' + t('joys.empty') + '_');
        lines.push('');
      } else {
        state.joys.forEach(function (joy) {
          const suffix = joy.memo && joy.memo.trim() ? ' — ' + joy.memo.trim() : '';
          lines.push('- ' + joy.title + suffix);
        });
        lines.push('');
      }
    }

    return lines.join('\n');
  }

  window.EnoughStorage = {
    STORAGE_KEY: STORAGE_KEY,
    APP_ID: APP_ID,
    SCHEMA_VERSION: SCHEMA_VERSION,
    VALID_HAVE_CATEGORIES: Array.from(VALID_HAVE_CATEGORIES),
    VALID_DESIRE_KINDS: Array.from(VALID_DESIRE_KINDS),
    nowIso: nowIso,
    todayDateString: todayDateString,
    generateId: generateId,
    createEmptyState: createEmptyState,
    createDefaultJoys: createDefaultJoys,
    load: load,
    save: save,
    clearAll: clearAll,
    parseAndValidateJson: parseAndValidateJson,
    estimateSizeKb: estimateSizeKb,
    buildJsonExport: buildJsonExport,
    buildMarkdownExport: buildMarkdownExport
  };
})();
