/**
 * SheetClean - Core Data Cleansing, Validation & Quality Analysis Engine
 * Self-contained factory so the exact same engine runs in Main Thread, Blob Web Worker, and Node.js.
 */
(function (root) {
  'use strict';

  function createSheetCleanEngine() {
    // =========================================================================
    // Character Conversion Maps
    // =========================================================================
    var HALF_KANA_MAP = {
      'ｶﾞ': 'ガ', 'ｷﾞ': 'ギ', 'ｸﾞ': 'グ', 'ｹﾞ': 'ゲ', 'ｺﾞ': 'ゴ',
      'ｻﾞ': 'ザ', 'ｼﾞ': 'ジ', 'ｽﾞ': 'ズ', 'ｾﾞ': 'ゼ', 'ｿﾞ': 'ゾ',
      'ﾀﾞ': 'ダ', 'ﾁﾞ': 'ヂ', 'ﾂﾞ': 'ヅ', 'ﾃﾞ': 'デ', 'ﾄﾞ': 'ド',
      'ﾊﾞ': 'バ', 'ﾋﾞ': 'ビ', 'ﾌﾞ': 'ブ', 'ﾍﾞ': 'ベ', 'ﾎﾞ': 'ボ',
      'ﾊﾟ': 'パ', 'ﾋﾟ': 'ピ', 'ﾌﾟ': 'プ', 'ﾍﾟ': 'ペ', 'ﾎﾟ': 'ポ',
      'ｳﾞ': 'ヴ', 'ﾜﾞ': 'ヷ', 'ｦﾞ': 'ヺ',
      'ｱ': 'ア', 'ｲ': 'イ', 'ｳ': 'ウ', 'ｴ': 'エ', 'ｵ': 'オ',
      'ｶ': 'カ', 'ｷ': 'キ', 'ｸ': 'ク', 'ｹ': 'ケ', 'ｺ': 'コ',
      'ｻ': 'サ', 'ｼ': 'シ', 'ｽ': 'ス', 'ｾ': 'セ', 'ｿ': 'ソ',
      'ﾀ': 'タ', 'ﾁ': 'チ', 'ﾂ': 'ツ', 'ﾃ': 'テ', 'ﾄ': 'ト',
      'ﾅ': 'ナ', 'ﾆ': 'ニ', 'ﾇ': 'ヌ', 'ﾈ': 'ネ', 'ﾉ': 'ノ',
      'ﾊ': 'ハ', 'ﾋ': 'ヒ', 'ﾌ': 'フ', 'ﾍ': 'ヘ', 'ﾎ': 'ホ',
      'ﾏ': 'マ', 'ﾐ': 'ミ', 'ﾑ': 'ム', 'ﾒ': 'メ', 'ﾓ': 'モ',
      'ﾔ': 'ヤ', 'ﾕ': 'ユ', 'ﾖ': 'ヨ',
      'ﾗ': 'ラ', 'ﾘ': 'リ', 'ﾙ': 'ル', 'ﾚ': 'レ', 'ﾛ': 'ロ',
      'ﾜ': 'ワ', 'ｦ': 'ヲ', 'ﾝ': 'ン',
      'ｧ': 'ァ', 'ｨ': 'ィ', 'ｩ': 'ゥ', 'ｪ': 'ェ', 'ｫ': 'ォ',
      'ｯ': 'ッ', 'ｬ': 'ャ', 'ｭ': 'ュ', 'ｮ': 'ョ',
      '｡': '。', '｢': '「', '｣': '」', '､': '、', '･': '・',
      'ｰ': 'ー', 'ﾞ': '゛', 'ﾟ': '゜'
    };

    var FULL_KANA_TO_HALF = {};
    var hkKeys = Object.keys(HALF_KANA_MAP);
    for (var hki = 0; hki < hkKeys.length; hki++) {
      FULL_KANA_TO_HALF[HALF_KANA_MAP[hkKeys[hki]]] = hkKeys[hki];
    }

    var HALF_KANA_RE = new RegExp('(' + hkKeys.join('|') + ')', 'g');
    var FULL_KANA_KEYS_RE = new RegExp('(' + Object.keys(FULL_KANA_TO_HALF).join('|') + ')', 'g');

    // Unambiguous major Japanese 3-digit area codes (10-digit numbers: 3-3-4)
    var JP_AREA_3 = {
      '011': 1, '022': 1, '045': 1, '048': 1, '052': 1,
      '075': 1, '078': 1, '082': 1, '092': 1, '098': 1,
      '015': 0 // 015 has 4/5-digit subcodes, intentionally omitted!
    };
    delete JP_AREA_3['015'];

    // =========================================================================
    // Helper Functions
    // =========================================================================
    function cloneDataset(ds) {
      var rows = new Array(ds.rows.length);
      for (var i = 0; i < ds.rows.length; i++) {
        rows[i] = ds.rows[i].slice();
      }
      return {
        headers: ds.headers.slice(),
        rows: rows,
        rowIds: ds.rowIds ? ds.rowIds.slice() : rows.map(function (_, idx) { return idx; }),
        colIds: ds.colIds ? ds.colIds.slice() : ds.headers.map(function (_, idx) { return idx; })
      };
    }

    function resolveTargetCols(headers, columns) {
      if (!columns || columns === 'all' || (Array.isArray(columns) && columns.length === 0)) {
        var all = [];
        for (var i = 0; i < headers.length; i++) all.push(i);
        return all;
      }
      var valid = [];
      for (var j = 0; j < columns.length; j++) {
        var idx = Number(columns[j]);
        if (idx >= 0 && idx < headers.length && valid.indexOf(idx) === -1) {
          valid.push(idx);
        }
      }
      return valid;
    }

    function toHalfWidthDigits(str) {
      return str.replace(/[０-９]/g, function (s) {
        return String.fromCharCode(s.charCodeAt(0) - 0xFEE0);
      });
    }

    function toHalfWidthHyphens(str) {
      return str.replace(/[ー－―‐−–—ｰ]/g, '-');
    }

    function convertWidth(str, mode) {
      if (!str) return str;
      switch (mode) {
        case 'full_to_half_alnum':
          return str.replace(/[Ａ-Ｚａ-ｚ０-９]/g, function (s) {
            return String.fromCharCode(s.charCodeAt(0) - 0xFEE0);
          });
        case 'full_to_half_digits':
          return toHalfWidthDigits(str);
        case 'full_to_half_alpha':
          return str.replace(/[Ａ-Ｚａ-ｚ]/g, function (s) {
            return String.fromCharCode(s.charCodeAt(0) - 0xFEE0);
          });
        case 'full_to_half_symbols':
          return str
            .replace(/\u3000/g, ' ')
            .replace(/[！-／：-＠［-｀｛-～]/g, function (s) {
              return String.fromCharCode(s.charCodeAt(0) - 0xFEE0);
            });
        case 'full_to_half_all_ascii':
          return str
            .replace(/\u3000/g, ' ')
            .replace(/[！-～]/g, function (s) {
              return String.fromCharCode(s.charCodeAt(0) - 0xFEE0);
            });
        case 'half_to_full_alnum':
          return str.replace(/[A-Za-z0-9]/g, function (s) {
            return String.fromCharCode(s.charCodeAt(0) + 0xFEE0);
          });
        case 'half_to_full_kana':
          return str.replace(HALF_KANA_RE, function (m) {
            return HALF_KANA_MAP[m] || m;
          });
        case 'full_to_half_kana':
          return str.replace(FULL_KANA_KEYS_RE, function (m) {
            return FULL_KANA_TO_HALF[m] || m;
          });
        default:
          return str;
      }
    }

    function convertCase(str, mode) {
      if (!str) return str;
      if (mode === 'upper') {
        return str.replace(/[a-z]+/g, function (m) { return m.toUpperCase(); });
      }
      if (mode === 'lower') {
        return str.replace(/[A-Z]+/g, function (m) { return m.toLowerCase(); });
      }
      if (mode === 'title') {
        return str.replace(/[A-Za-z]+/g, function (w) {
          return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        });
      }
      return str;
    }

    function convertKana(str, mode) {
      if (!str) return str;
      if (mode === 'hira_to_kata') {
        return str.replace(/[\u3041-\u3096]/g, function (ch) {
          return String.fromCharCode(ch.charCodeAt(0) + 0x60);
        });
      }
      if (mode === 'kata_to_hira') {
        return str.replace(/[\u30A1-\u30F6]/g, function (ch) {
          return String.fromCharCode(ch.charCodeAt(0) - 0x60);
        });
      }
      return str;
    }

    // =========================================================================
    // Validation Helpers (Strictly format-only; never guess ambiguous data)
    // =========================================================================
    function isValidEmailSyntax(val) {
      if (!val) return true; // Empty handled by blank checks, not format error
      var s = String(val);
      if (s.length > 254) return false;
      if (/[\s\u3000]/.test(s)) return false;
      var parts = s.split('@');
      if (parts.length !== 2) return false;
      var local = parts[0];
      var domain = parts[1];
      if (!local || local.length > 64 || !domain || domain.length > 253) return false;
      if (local.startsWith('.') || local.endsWith('.') || local.indexOf('..') !== -1) return false;
      if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;
      if (domain.indexOf('.') === -1 || domain.startsWith('.') || domain.endsWith('.') || domain.indexOf('..') !== -1) return false;
      var labels = domain.split('.');
      for (var i = 0; i < labels.length; i++) {
        var lbl = labels[i];
        if (!lbl || lbl.length > 63 || !/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(lbl)) {
          return false;
        }
      }
      var tld = labels[labels.length - 1];
      if (tld.length < 2 || /^\d+$/.test(tld)) return false;
      return true;
    }

    function isValidUrlSyntax(val) {
      if (!val) return true;
      var s = String(val).trim();
      if (/[\s\u3000]/.test(s)) return false;
      if (!/^https?:\/\//i.test(s)) return false;
      try {
        var u = new URL(s);
        if (!u.hostname) return false;
        if (u.hostname !== 'localhost' && u.hostname.indexOf('.') === -1) return false;
        return true;
      } catch (e) {
        return false;
      }
    }

    function isValidPostalSyntax(val, region) {
      if (!val) return true;
      var s = String(val).trim();
      if (region === 'generic') {
        return /^[A-Za-z0-9][A-Za-z0-9 -]{1,10}[A-Za-z0-9]$/.test(s);
      }
      // Japan mode: exact 7 digits or NNN-NNNN
      return /^\d{3}-\d{4}$/.test(s) || /^\d{7}$/.test(s);
    }

    function isValidPhoneSyntax(val, region) {
      if (!val) return true;
      var s = String(val).trim();
      if (region === 'generic') {
        var cleaned = s.replace(/[\s()-]/g, '');
        return /^\+?\d{7,15}$/.test(cleaned);
      }
      // Japan mode: starts with 0, digits and hyphens only, total 10 or 11 digits
      if (!/^0[\d-]+$/.test(s)) return false;
      if (s.indexOf('--') !== -1 || s.endsWith('-')) return false;
      var digits = s.replace(/-/g, '');
      return digits.length === 10 || digits.length === 11;
    }

    function isValidCalendarDate(year, month, day) {
      if (year < 1800 || year > 2200) return false;
      if (month < 1 || month > 12) return false;
      if (day < 1 || day > 31) return false;
      var d = new Date(Date.UTC(year, month - 1, day));
      return d.getUTCFullYear() === year && (d.getUTCMonth() + 1) === month && d.getUTCDate() === day;
    }

    function formatDateOutput(year, month, day, targetFormat) {
      var y = String(year).padStart(4, '0');
      var m = String(month).padStart(2, '0');
      var d = String(day).padStart(2, '0');
      if (targetFormat === 'YYYY/MM/DD') return y + '/' + m + '/' + d;
      if (targetFormat === 'YYYY年MM月DD日') return y + '年' + m + '月' + d + '日';
      return y + '-' + m + '-' + d;
    }

    /**
     * Parses ONLY unambiguous date strings.
     * Returns { status: 'empty' | 'ok' | 'ambiguous' | 'invalid', year, month, day }
     */
    function parseUnambiguousDate(raw, allowCompact8Digit) {
      var s = String(raw == null ? '' : raw).trim();
      if (!s) return { status: 'empty' };

      // Convert full-width digits/separators for inspection
      var norm = toHalfWidthDigits(s)
        .replace(/／/g, '/')
        .replace(/－|ー|―/g, '-')
        .replace(/．/g, '.')
        .replace(/\u3000/g, ' ')
        .trim();

      // 1. YYYY-M-D, YYYY/M/D, YYYY.M.D (optionally with time — keep only unambiguous date-only strings or note time)
      var isoM = /^(\d{4})([-/\.])(\d{1,2})\2(\d{1,2})$/.exec(norm);
      if (isoM) {
        var y1 = parseInt(isoM[1], 10);
        var m1 = parseInt(isoM[3], 10);
        var d1 = parseInt(isoM[4], 10);
        if (isValidCalendarDate(y1, m1, d1)) {
          return { status: 'ok', year: y1, month: m1, day: d1 };
        }
        return { status: 'invalid' };
      }

      // 2. Japanese YYYY年M月D日
      var jpM = /^(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?$/.exec(norm);
      if (jpM) {
        var y2 = parseInt(jpM[1], 10);
        var m2 = parseInt(jpM[2], 10);
        var d2 = parseInt(jpM[3], 10);
        if (isValidCalendarDate(y2, m2, d2)) {
          return { status: 'ok', year: y2, month: m2, day: d2 };
        }
        return { status: 'invalid' };
      }

      // 3. Japanese Era dates: 令和/平成/昭和/大正 or R/H/S/T
      var eraM = /^(令和|平成|昭和|大正|[RHSTrhst])\s*(元|\d{1,2})\s*(?:年|[-\/\.])\s*(\d{1,2})\s*(?:月|[-\/\.])\s*(\d{1,2})\s*日?$/.exec(norm);
      if (eraM) {
        var era = eraM[1].toUpperCase();
        var eraYear = eraM[2] === '元' ? 1 : parseInt(eraM[2], 10);
        var em = parseInt(eraM[3], 10);
        var ed = parseInt(eraM[4], 10);
        var baseYear = 0;
        if (era === '令和' || era === 'R') baseYear = 2018;
        else if (era === '平成' || era === 'H') baseYear = 1988;
        else if (era === '昭和' || era === 'S') baseYear = 1925;
        else if (era === '大正' || era === 'T') baseYear = 1911;
        var y3 = baseYear + eraYear;
        if (eraYear >= 1 && isValidCalendarDate(y3, em, ed)) {
          return { status: 'ok', year: y3, month: em, day: ed };
        }
        return { status: 'invalid' };
      }

      // 4. Compact 8-digit YYYYMMDD (only if explicitly enabled)
      if (allowCompact8Digit && /^\d{8}$/.test(norm)) {
        var y4 = parseInt(norm.slice(0, 4), 10);
        var m4 = parseInt(norm.slice(4, 6), 10);
        var d4 = parseInt(norm.slice(6, 8), 10);
        if (y4 >= 1900 && y4 <= 2100 && isValidCalendarDate(y4, m4, d4)) {
          return { status: 'ok', year: y4, month: m4, day: d4 };
        }
        return { status: 'invalid' };
      }

      // 5. Explicitly detect ambiguous patterns (MM/DD/YYYY, DD/MM/YYYY, YY/MM/DD, M/D) -> NEVER auto-convert!
      if (/^\d{1,2}[-\/\.]\d{1,2}[-\/\.]\d{2,4}$/.test(norm) || /^\d{1,2}[-\/\.]\d{1,2}$/.test(norm)) {
        return { status: 'ambiguous' };
      }

      return { status: 'invalid' };
    }

    /**
     * Formats Japanese or Generic phone numbers conservatively.
     * Returns { value, changed, needsReview, reason }
     */
    function processPhone(raw, region, action) {
      var orig = String(raw == null ? '' : raw);
      if (!orig.trim()) return { value: orig, changed: false, needsReview: false };

      var half = toHalfWidthHyphens(toHalfWidthDigits(orig)).replace(/\u3000/g, ' ').trim();

      if (action === 'halfwidth_digits_only') {
        return { value: half, changed: half !== orig, needsReview: false };
      }

      if (region === 'generic') {
        var hasPlus = half.startsWith('+');
        var stripped = half.replace(/[\s().-]/g, '');
        if (hasPlus && !stripped.startsWith('+')) stripped = '+' + stripped;
        var digitsOnly = stripped.replace(/^\+/, '');
        if (!/^\d{7,15}$/.test(digitsOnly)) {
          return { value: orig, changed: false, needsReview: true, reason: 'invalid_phone_generic' };
        }
        if (action === 'remove_hyphen') {
          return { value: stripped, changed: stripped !== orig, needsReview: false };
        }
        // Generic add_hyphen: normalize fullwidth digits/hyphens & trim without forcing country-specific hyphen rules
        var normGen = half.replace(/\s+/g, '-').replace(/-+/g, '-');
        return { value: normGen, changed: normGen !== orig, needsReview: false };
      }

      // Japan Domestic Mode ('jp')
      // Do not guess international numbers (+81 etc.) -> flag for review
      if (half.startsWith('+')) {
        return { value: orig, changed: false, needsReview: true, reason: 'needs_review_phone_intl' };
      }

      // Strip spaces and parentheses like 03(1234)5678
      var compact = half.replace(/[()\s]/g, '');
      // Check if remaining characters are strictly digits and hyphens
      if (!/^[\d-]+$/.test(compact)) {
        return { value: orig, changed: false, needsReview: true, reason: 'invalid_phone_chars' };
      }
      var digits = compact.replace(/-/g, '');
      if (!digits.startsWith('0') || (digits.length !== 10 && digits.length !== 11)) {
        return { value: orig, changed: false, needsReview: true, reason: 'invalid_phone_jp' };
      }

      if (action === 'remove_hyphen') {
        return { value: digits, changed: digits !== orig, needsReview: false };
      }

      // action === 'add_hyphen'
      if (digits.length === 11) {
        if (/^(090|080|070|050|020)/.test(digits)) {
          var mob = digits.slice(0, 3) + '-' + digits.slice(3, 7) + '-' + digits.slice(7);
          return { value: mob, changed: mob !== orig, needsReview: false };
        }
        if (digits.startsWith('0800')) {
          var f800 = digits.slice(0, 4) + '-' + digits.slice(4, 7) + '-' + digits.slice(7);
          return { value: f800, changed: f800 !== orig, needsReview: false };
        }
        return { value: orig, changed: false, needsReview: true, reason: 'needs_review_phone_jp_prefix' };
      }

      // 10-digit domestic Japanese number
      if (/^(0120|0570|0990)/.test(digits)) {
        var f10 = digits.slice(0, 4) + '-' + digits.slice(4, 7) + '-' + digits.slice(7);
        return { value: f10, changed: f10 !== orig, needsReview: false };
      }
      if (digits.startsWith('03') || digits.startsWith('06')) {
        var c2 = digits.slice(0, 2) + '-' + digits.slice(2, 6) + '-' + digits.slice(6);
        return { value: c2, changed: c2 !== orig, needsReview: false };
      }
      var p3 = digits.slice(0, 3);
      if (JP_AREA_3[p3]) {
        var c3 = digits.slice(0, 3) + '-' + digits.slice(3, 6) + '-' + digits.slice(6);
        return { value: c3, changed: c3 !== orig, needsReview: false };
      }

      // If input already had valid 3-part hyphenation (e.g. 0422-12-3456), preserve it normalized
      var existingParts = compact.split('-').filter(Boolean);
      if (existingParts.length === 3 &&
          existingParts[0].length >= 2 && existingParts[0].length <= 5 &&
          existingParts[2].length === 4) {
        var kept = existingParts.join('-');
        return { value: kept, changed: kept !== orig, needsReview: false };
      }

      // Ambiguous 10-digit area code without hyphens -> do NOT guess!
      return { value: orig, changed: false, needsReview: true, reason: 'needs_review_phone_area_code' };
    }

    function processPostal(raw, region, action) {
      var orig = String(raw == null ? '' : raw);
      if (!orig.trim()) return { value: orig, changed: false, needsReview: false };

      if (region === 'generic') {
        var normG = convertWidth(orig, 'full_to_half_all_ascii').trim().replace(/\s+/g, ' ');
        var validG = isValidPostalSyntax(normG, 'generic');
        if (action === 'validate_only') {
          return { value: orig, changed: false, needsReview: !validG, reason: validG ? null : 'invalid_postal_generic' };
        }
        if (!validG) {
          return { value: orig, changed: false, needsReview: true, reason: 'invalid_postal_generic' };
        }
        return { value: normG, changed: normG !== orig, needsReview: false };
      }

      // Japan mode ('jp')
      var cleaned = toHalfWidthHyphens(toHalfWidthDigits(orig))
        .replace(/^[〒\s\u3000]+/, '')
        .replace(/[\s\u3000]+/g, '')
        .trim();

      if (action === 'validate_only') {
        var validJp = /^\d{3}-\d{4}$/.test(orig.trim()) || /^\d{7}$/.test(orig.trim());
        return { value: orig, changed: false, needsReview: !validJp, reason: validJp ? null : 'invalid_postal_jp' };
      }

      var digits = cleaned.replace(/-/g, '');
      if (!/^\d{7}$/.test(digits)) {
        return { value: orig, changed: false, needsReview: true, reason: 'invalid_postal_jp' };
      }

      var formatted = action === 'remove_hyphen'
        ? digits
        : (digits.slice(0, 3) + '-' + digits.slice(3));
      return { value: formatted, changed: formatted !== orig, needsReview: false };
    }

    // =========================================================================
    // Condition Evaluator for Row Filter / Delete
    // =========================================================================
    function matchesCondition(cellValue, operator, targetValue, caseSensitive) {
      var val = String(cellValue == null ? '' : cellValue);
      var cmpVal = caseSensitive ? val : val.toLowerCase();
      var cmpTarget = caseSensitive ? String(targetValue || '') : String(targetValue || '').toLowerCase();

      switch (operator) {
        case 'equals': return cmpVal === cmpTarget;
        case 'not_equals': return cmpVal !== cmpTarget;
        case 'contains': return cmpVal.indexOf(cmpTarget) !== -1;
        case 'not_contains': return cmpVal.indexOf(cmpTarget) === -1;
        case 'starts_with': return cmpVal.startsWith(cmpTarget);
        case 'ends_with': return cmpVal.endsWith(cmpTarget);
        case 'empty': return val.trim() === '';
        case 'not_empty': return val.trim() !== '';
        case 'regex':
          try {
            var re = new RegExp(String(targetValue || ''), caseSensitive ? '' : 'i');
            return re.test(val);
          } catch (e) {
            return false;
          }
        case 'gt':
        case 'gte':
        case 'lt':
        case 'lte': {
          var n1 = Number(val.replace(/,/g, ''));
          var n2 = Number(String(targetValue || '').replace(/,/g, ''));
          if (val.trim() === '' || isNaN(n1) || isNaN(n2)) return false;
          if (operator === 'gt') return n1 > n2;
          if (operator === 'gte') return n1 >= n2;
          if (operator === 'lt') return n1 < n2;
          return n1 <= n2;
        }
        default:
          return false;
      }
    }

    // =========================================================================
    // Duplicate Detection
    // =========================================================================
    function findDuplicates(dataset, columns, options) {
      var opts = options || {};
      var targetCols = resolveTargetCols(dataset.headers, columns);
      var ignoreCase = Boolean(opts.ignoreCase);
      var trimBefore = Boolean(opts.trimBeforeCompare);
      var keep = opts.keep || 'first';

      var groups = new Map();
      var rows = dataset.rows;

      for (var r = 0; r < rows.length; r++) {
        var row = rows[r];
        var parts = new Array(targetCols.length);
        for (var c = 0; c < targetCols.length; c++) {
          var v = String(row[targetCols[c]] == null ? '' : row[targetCols[c]]);
          if (trimBefore) v = v.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '');
          if (ignoreCase) v = v.toLowerCase();
          parts[c] = v;
        }
        var key = parts.join('\x1F');
        var list = groups.get(key);
        if (!list) {
          groups.set(key, [r]);
        } else {
          list.push(r);
        }
      }

      var allDuplicateIndices = [];
      var removeIndices = [];
      var groupCount = 0;

      groups.forEach(function (indices) {
        if (indices.length > 1) {
          groupCount++;
          for (var i = 0; i < indices.length; i++) {
            allDuplicateIndices.push(indices[i]);
          }
          if (keep === 'last') {
            for (var j = 0; j < indices.length - 1; j++) {
              removeIndices.push(indices[j]);
            }
          } else {
            for (var k = 1; k < indices.length; k++) {
              removeIndices.push(indices[k]);
            }
          }
        }
      });

      allDuplicateIndices.sort(function (a, b) { return a - b; });
      removeIndices.sort(function (a, b) { return a - b; });

      return {
        groupCount: groupCount,
        allDuplicateIndices: allDuplicateIndices,
        removeIndices: removeIndices
      };
    }

    // =========================================================================
    // Main Operation Executor (supports dryRun & progress callback)
    // =========================================================================
    function executeOperation(dataset, op, opts) {
      var options = opts || {};
      var dryRun = Boolean(options.dryRun);
      var onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
      var maxSamples = options.maxSamples || 50;

      var ds = dryRun ? dataset : cloneDataset(dataset);
      var rows = ds.rows;
      var headers = ds.headers;
      var rowIds = ds.rowIds ? ds.rowIds.slice() : rows.map(function (_, i) { return i; });
      var colIds = ds.colIds ? ds.colIds.slice() : headers.map(function (_, i) { return i; });

      var changedCells = 0;
      var removedRows = 0;
      var addedRows = 0;
      var removedCols = 0;
      var addedCols = 0;
      var sampleChanges = [];
      var removedRowIndices = [];
      var flaggedIssues = [];
      var progressStep = Math.max(1000, Math.floor(rows.length / 20));

      function recordChange(rIdx, cIdx, before, after) {
        changedCells++;
        if (sampleChanges.length < maxSamples) {
          sampleChanges.push({
            rowIdx: rIdx,
            colIdx: cIdx,
            colName: headers[cIdx] || '',
            before: before,
            after: after
          });
        }
      }

      function recordFlag(rIdx, cIdx, type, reason, value) {
        flaggedIssues.push({
          rowIdx: rIdx,
          colIdx: cIdx,
          type: type,
          reason: reason,
          value: value
        });
      }

      function transformCells(columns, fn) {
        var cols = resolveTargetCols(headers, columns);
        for (var r = 0; r < rows.length; r++) {
          if (onProgress && r % progressStep === 0) onProgress(r / Math.max(1, rows.length));
          var row = rows[r];
          for (var ci = 0; ci < cols.length; ci++) {
            var c = cols[ci];
            var before = String(row[c] == null ? '' : row[c]);
            var res = fn(before, r, c);
            if (typeof res === 'string') {
              if (res !== before) {
                recordChange(r, c, before, res);
                if (!dryRun) row[c] = res;
              }
            } else if (res && typeof res === 'object') {
              if (res.changed && res.value !== before) {
                recordChange(r, c, before, res.value);
                if (!dryRun) row[c] = res.value;
              }
              if (res.needsReview) {
                recordFlag(r, c, res.issueType || 'format', res.reason || 'needs_review', before);
              }
            }
          }
        }
      }

      // ---- Dispatch by Operation Type ----
      switch (op.type) {
        // 1. DUPLICATES
        case 'dedupe_remove': {
          var dupRes = findDuplicates(dataset, op.columns, op);
          removedRowIndices = dupRes.removeIndices;
          removedRows = dupRes.removeIndices.length;
          if (!dryRun && removedRows > 0) {
            var rmSet = new Set(dupRes.removeIndices);
            var keptRows = [];
            var keptIds = [];
            for (var r = 0; r < rows.length; r++) {
              if (!rmSet.has(r)) {
                keptRows.push(rows[r]);
                keptIds.push(rowIds[r]);
              }
            }
            ds.rows = keptRows;
            ds.rowIds = keptIds;
          }
          break;
        }

        case 'dedupe_extract': {
          var extRes = findDuplicates(dataset, op.columns, op);
          var keepSet = new Set(op.includeFirstOccurrence === false ? extRes.removeIndices : extRes.allDuplicateIndices);
          for (var er = 0; er < rows.length; er++) {
            if (!keepSet.has(er)) removedRowIndices.push(er);
          }
          removedRows = removedRowIndices.length;
          if (!dryRun) {
            var outR = [];
            var outI = [];
            for (var er2 = 0; er2 < rows.length; er2++) {
              if (keepSet.has(er2)) {
                outR.push(rows[er2]);
                outI.push(rowIds[er2]);
              }
            }
            ds.rows = outR;
            ds.rowIds = outI;
          }
          break;
        }

        // 2. STRING CLEANSING
        case 'str_trim': {
          var includeFW = op.includeFullWidth !== false;
          var trimRe = includeFW ? /^[\s\u3000]+|[\s\u3000]+$/g : /^[ \t\r\n]+|[ \t\r\n]+$/g;
          transformCells(op.columns, function (v) { return v.replace(trimRe, ''); });
          break;
        }

        case 'str_collapse_spaces': {
          var collapseFW = op.includeFullWidth !== false;
          var collapseNL = Boolean(op.includeNewlines);
          var colRe = collapseNL
            ? (collapseFW ? /[\s\u3000]+/g : /\s+/g)
            : (collapseFW ? /[ \t\u3000]+/g : /[ \t]+/g);
          transformCells(op.columns, function (v) { return v.replace(colRe, ' '); });
          break;
        }

        case 'str_width_convert': {
          transformCells(op.columns, function (v) { return convertWidth(v, op.mode); });
          break;
        }

        case 'str_case': {
          transformCells(op.columns, function (v) { return convertCase(v, op.mode); });
          break;
        }

        case 'str_kana': {
          transformCells(op.columns, function (v) { return convertKana(v, op.mode); });
          break;
        }

        case 'str_remove_newlines_tabs': {
          var repl = op.mode === 'space' ? ' ' : '';
          var rmNL = op.newlines !== false;
          var rmTab = op.tabs !== false;
          transformCells(op.columns, function (v) {
            var out = v;
            if (rmNL) out = out.replace(/\r\n|\r|\n/g, repl);
            if (rmTab) out = out.replace(/\t/g, repl);
            return out;
          });
          break;
        }

        case 'str_remove_symbols': {
          var symRe = null;
          if (op.mode === 'custom' && op.customChars) {
            var escaped = op.customChars.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
            symRe = new RegExp('[' + escaped + ']', 'g');
          } else if (op.mode === 'brackets') {
            symRe = /[()（）「」『』【】\[\]<>＜＞{}｛｝]/g;
          } else if (op.mode === 'decorative') {
            symRe = /[★☆♪♫※■□▲△▼▽●○◆◇◎〒→←↑↓⇒⇔・•]/g;
          } else {
            // Standard punctuation/symbols excluding alphanumeric, Japanese chars, space
            symRe = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~！＂＃＄％＆＇（）＊＋，－．／：；＜＝＞？＠［＼］＾＿｀｛｜｝～、。・※★☆■□●○◆◇【】「」『』]/g;
          }
          if (symRe) {
            transformCells(op.columns, function (v) { return v.replace(symRe, ''); });
          }
          break;
        }

        case 'str_replace': {
          var findStr = String(op.find || '');
          if (findStr.length > 0) {
            var replaceStr = String(op.replaceWith || '');
            var escFind = findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            var findRe = new RegExp(escFind, op.caseSensitive === false ? 'gi' : 'g');
            transformCells(op.columns, function (v) {
              return v.replace(findRe, function () { return replaceStr; });
            });
          }
          break;
        }

        case 'str_regex_replace': {
          var pat = String(op.pattern || '');
          if (pat.length > 0) {
            var flags = String(op.flags || 'g');
            if (flags.indexOf('g') === -1 && op.replaceAll !== false) flags += 'g';
            var rx;
            try {
              rx = new RegExp(pat, flags);
            } catch (e) {
              throw new Error('Invalid regular expression: ' + e.message);
            }
            var rxRepl = String(op.replaceWith || '');
            transformCells(op.columns, function (v) { return v.replace(rx, rxRepl); });
          }
          break;
        }

        case 'str_unicode_normalize': {
          var form = op.form || 'NFC';
          if (['NFC', 'NFKC', 'NFD', 'NFKD'].indexOf(form) === -1) form = 'NFC';
          transformCells(op.columns, function (v) { return v.normalize(form); });
          break;
        }

        case 'str_remove_control': {
          var ctrlRe = op.includeNewlines
            ? /[\x00-\x1F\x7F-\x9F\u200B-\u200D\uFEFF\u2060\u00AD]/g
            : /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\u200B-\u200D\uFEFF\u2060\u00AD]/g;
          transformCells(op.columns, function (v) { return v.replace(ctrlRe, ''); });
          break;
        }

        // 3. BLANK & MISSING DATA
        case 'blank_remove_rows': {
          var wsEmpty = op.treatWhitespaceAsEmpty !== false;
          for (var br = 0; br < rows.length; br++) {
            var isBlankRow = true;
            for (var bc = 0; bc < rows[br].length; bc++) {
              var cell = String(rows[br][bc] == null ? '' : rows[br][bc]);
              if (wsEmpty ? cell.replace(/[\s\u3000]+/g, '') !== '' : cell !== '') {
                isBlankRow = false;
                break;
              }
            }
            if (isBlankRow) removedRowIndices.push(br);
          }
          removedRows = removedRowIndices.length;
          if (!dryRun && removedRows > 0) {
            var rmBSet = new Set(removedRowIndices);
            var nRows = [];
            var nIds = [];
            for (var br2 = 0; br2 < rows.length; br2++) {
              if (!rmBSet.has(br2)) {
                nRows.push(rows[br2]);
                nIds.push(rowIds[br2]);
              }
            }
            ds.rows = nRows;
            ds.rowIds = nIds;
          }
          break;
        }

        case 'blank_remove_cols': {
          var emptyColSet = new Set();
          for (var cIdx = 0; cIdx < headers.length; cIdx++) {
            var allBlank = true;
            for (var rr = 0; rr < rows.length; rr++) {
              var cv = String(rows[rr][cIdx] == null ? '' : rows[rr][cIdx]);
              if (cv.replace(/[\s\u3000]+/g, '') !== '') {
                allBlank = false;
                break;
              }
            }
            if (allBlank) emptyColSet.add(cIdx);
          }
          removedCols = emptyColSet.size;
          if (!dryRun && removedCols > 0) {
            ds.headers = headers.filter(function (_, idx) { return !emptyColSet.has(idx); });
            ds.colIds = colIds.filter(function (_, idx) { return !emptyColSet.has(idx); });
            ds.rows = rows.map(function (row) {
              return row.filter(function (_, idx) { return !emptyColSet.has(idx); });
            });
          }
          break;
        }

        case 'blank_fill': {
          var fillVal = String(op.fillValue == null ? '' : op.fillValue);
          var treatWs = op.treatWhitespaceAsEmpty !== false;
          transformCells(op.columns, function (v) {
            var isEmpty = treatWs ? v.replace(/[\s\u3000]+/g, '') === '' : v === '';
            return isEmpty ? fillVal : v;
          });
          break;
        }

        case 'blank_extract_rows':
        case 'blank_delete_rows_by_col': {
          var bCols = resolveTargetCols(headers, op.columns);
          var matchAll = op.matchMode === 'all';
          var isExtract = op.type === 'blank_extract_rows';

          for (var dr = 0; dr < rows.length; dr++) {
            var blankCount = 0;
            for (var dc = 0; dc < bCols.length; dc++) {
              var vStr = String(rows[dr][bCols[dc]] == null ? '' : rows[dr][bCols[dc]]);
              if (vStr.replace(/[\s\u3000]+/g, '') === '') blankCount++;
            }
            var isMatch = matchAll ? (blankCount === bCols.length && bCols.length > 0) : (blankCount > 0);
            var shouldRemove = isExtract ? !isMatch : isMatch;
            if (shouldRemove) removedRowIndices.push(dr);
          }
          removedRows = removedRowIndices.length;
          if (!dryRun && removedRows > 0) {
            var delSet = new Set(removedRowIndices);
            var outRows = [];
            var outIds = [];
            for (var dr2 = 0; dr2 < rows.length; dr2++) {
              if (!delSet.has(dr2)) {
                outRows.push(rows[dr2]);
                outIds.push(rowIds[dr2]);
              }
            }
            ds.rows = outRows;
            ds.rowIds = outIds;
          }
          break;
        }

        case 'blank_normalize_nulls': {
          var tokens = Array.isArray(op.tokens) && op.tokens.length > 0
            ? op.tokens
            : ['null', 'n/a', 'na', '#n/a', 'undefined', 'nan', 'none', '-'];
          var tokenSet = new Set(tokens.map(function (t) { return String(t).trim().toLowerCase(); }));
          var targetRepl = String(op.replacement == null ? '' : op.replacement);
          transformCells(op.columns, function (v) {
            var trimmed = v.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '').toLowerCase();
            if (trimmed && tokenSet.has(trimmed)) {
              return targetRepl;
            }
            return v;
          });
          break;
        }

        // 4. DIRECTORY / CUSTOMER ROSTER TOOLS
        case 'roster_email_clean': {
          var lowerDomain = op.lowercaseDomain !== false;
          var lowerAll = Boolean(op.lowercaseAll);
          transformCells(op.columns, function (v) {
            if (!v) return v;
            var cleaned = v.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '');
            if (lowerAll) {
              cleaned = cleaned.toLowerCase();
            } else if (lowerDomain && cleaned.indexOf('@') !== -1) {
              var atIdx = cleaned.lastIndexOf('@');
              cleaned = cleaned.slice(0, atIdx + 1) + cleaned.slice(atIdx + 1).toLowerCase();
            }
            var valid = isValidEmailSyntax(cleaned);
            return {
              value: cleaned,
              changed: cleaned !== v,
              needsReview: !valid,
              issueType: 'email',
              reason: valid ? null : 'invalid_email'
            };
          });
          break;
        }

        case 'roster_email_validate': {
          transformCells(op.columns, function (v) {
            if (!v) return { value: v, changed: false, needsReview: false };
            var valid = isValidEmailSyntax(v);
            return {
              value: v,
              changed: false,
              needsReview: !valid,
              issueType: 'email',
              reason: valid ? null : 'invalid_email'
            };
          });
          break;
        }

        case 'roster_phone_format': {
          var pRegion = op.region || 'jp';
          var pAction = op.action || 'add_hyphen';
          transformCells(op.columns, function (v) {
            var r = processPhone(v, pRegion, pAction);
            r.issueType = 'phone';
            return r;
          });
          break;
        }

        case 'roster_postal_format': {
          var zRegion = op.region || 'jp';
          var zAction = op.action || 'add_hyphen';
          transformCells(op.columns, function (v) {
            var r = processPostal(v, zRegion, zAction);
            r.issueType = 'postal';
            return r;
          });
          break;
        }

        case 'roster_url_validate': {
          transformCells(op.columns, function (v) {
            if (!v) return { value: v, changed: false, needsReview: false };
            var valid = isValidUrlSyntax(v);
            return {
              value: v,
              changed: false,
              needsReview: !valid,
              issueType: 'url',
              reason: valid ? null : 'invalid_url'
            };
          });
          break;
        }

        case 'roster_name_clean': {
          var innerMode = op.innerSpaceMode || 'single_half';
          transformCells(op.columns, function (v) {
            if (!v) return v;
            var out = v.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '');
            if (innerMode === 'single_half') {
              out = out.replace(/[ \t\u3000]+/g, ' ');
            } else if (innerMode === 'single_full') {
              out = out.replace(/[ \t\u3000]+/g, '\u3000');
            } else if (innerMode === 'remove_all') {
              out = out.replace(/[ \t\u3000]+/g, '');
            }
            return out;
          });
          break;
        }

        case 'roster_date_unify': {
          var dFmt = op.targetFormat || 'YYYY-MM-DD';
          var allow8 = Boolean(op.allowCompact8Digit);
          transformCells(op.columns, function (v) {
            var parsed = parseUnambiguousDate(v, allow8);
            if (parsed.status === 'empty') {
              return { value: v, changed: false, needsReview: false };
            }
            if (parsed.status === 'ok') {
              var formatted = formatDateOutput(parsed.year, parsed.month, parsed.day, dFmt);
              return { value: formatted, changed: formatted !== v, needsReview: false };
            }
            // Ambiguous or invalid -> DO NOT MODIFY, flag for review!
            return {
              value: v,
              changed: false,
              needsReview: true,
              issueType: 'date',
              reason: parsed.status === 'ambiguous' ? 'ambiguous_date' : 'invalid_date'
            };
          });
          break;
        }

        // 5. COLUMNS & ROWS
        case 'col_rename': {
          var rnIdx = Number(op.colIdx);
          var newTitle = String(op.newName || '').trim();
          if (rnIdx >= 0 && rnIdx < headers.length && newTitle) {
            if (headers[rnIdx] !== newTitle) {
              changedCells = 1;
              if (!dryRun) ds.headers[rnIdx] = newTitle;
            }
          }
          break;
        }

        case 'col_delete': {
          var delCols = new Set(resolveTargetCols(headers, op.columns));
          if (delCols.size >= headers.length && headers.length > 0) {
            throw new Error('Cannot delete all columns');
          }
          removedCols = delCols.size;
          if (!dryRun && removedCols > 0) {
            ds.headers = headers.filter(function (_, i) { return !delCols.has(i); });
            ds.colIds = colIds.filter(function (_, i) { return !delCols.has(i); });
            ds.rows = rows.map(function (row) {
              return row.filter(function (_, i) { return !delCols.has(i); });
            });
          }
          break;
        }

        case 'col_add': {
          var addName = String(op.name || 'New Column').trim() || 'New Column';
          var defVal = String(op.defaultValue == null ? '' : op.defaultValue);
          var insertAt = op.position === 'start' ? 0 : (typeof op.position === 'number' ? Math.max(0, Math.min(headers.length, op.position)) : headers.length);
          addedCols = 1;
          if (!dryRun) {
            var nextColId = colIds.length > 0 ? Math.max.apply(null, colIds) + 1 : 0;
            ds.headers.splice(insertAt, 0, addName);
            ds.colIds.splice(insertAt, 0, nextColId);
            for (var ar = 0; ar < ds.rows.length; ar++) {
              ds.rows[ar].splice(insertAt, 0, defVal);
            }
          }
          break;
        }

        case 'col_reorder': {
          var order = Array.isArray(op.order) ? op.order : [];
          if (order.length === headers.length) {
            changedCells = 1;
            if (!dryRun) {
              ds.headers = order.map(function (i) { return headers[i]; });
              ds.colIds = order.map(function (i) { return colIds[i]; });
              ds.rows = rows.map(function (row) {
                return order.map(function (i) { return row[i]; });
              });
            }
          }
          break;
        }

        case 'col_merge': {
          var mCols = resolveTargetCols(headers, op.columns);
          if (mCols.length < 2) throw new Error('Select at least 2 columns to merge');
          var sep = String(op.separator == null ? ' ' : op.separator);
          var skipEmpty = op.skipEmpty !== false;
          var rmSrc = Boolean(op.removeSources);
          var mergedName = String(op.newName || 'Merged').trim() || 'Merged';
          addedCols = 1;
          if (rmSrc) removedCols = mCols.length;
          changedCells = rows.length;

          if (!dryRun) {
            var nextId = colIds.length > 0 ? Math.max.apply(null, colIds) + 1 : 0;
            var rmSetM = rmSrc ? new Set(mCols) : new Set();
            var newHeaders = [];
            var newColIds = [];
            for (var mh = 0; mh < headers.length; mh++) {
              if (!rmSetM.has(mh)) {
                newHeaders.push(headers[mh]);
                newColIds.push(colIds[mh]);
              }
            }
            newHeaders.push(mergedName);
            newColIds.push(nextId);

            var newRows = new Array(rows.length);
            for (var mr = 0; mr < rows.length; mr++) {
              var srcRow = rows[mr];
              var vals = [];
              for (var mc = 0; mc < mCols.length; mc++) {
                var sv = String(srcRow[mCols[mc]] == null ? '' : srcRow[mCols[mc]]);
                if (!skipEmpty || sv.trim() !== '') vals.push(sv);
              }
              var outRow = [];
              for (var oc = 0; oc < srcRow.length; oc++) {
                if (!rmSetM.has(oc)) outRow.push(srcRow[oc]);
              }
              outRow.push(vals.join(sep));
              newRows[mr] = outRow;
            }
            ds.headers = newHeaders;
            ds.colIds = newColIds;
            ds.rows = newRows;
          }
          break;
        }

        case 'col_split': {
          var sCol = Number(op.colIdx);
          var sDelim = String(op.delimiter == null ? ',' : op.delimiter);
          if (sCol < 0 || sCol >= headers.length) throw new Error('Invalid column index');
          if (!sDelim) throw new Error('Delimiter is required');
          var maxSplits = op.maxSplits > 0 ? Number(op.maxSplits) : 0;
          var rmOrig = Boolean(op.removeSource);
          var prefix = String(op.newPrefix || (headers[sCol] + '_')).trim() || 'Part_';

          var splitGrid = new Array(rows.length);
          var maxParts = 1;
          for (var sr = 0; sr < rows.length; sr++) {
            var rawVal = String(rows[sr][sCol] == null ? '' : rows[sr][sCol]);
            var parts;
            if (maxSplits > 0) {
              var allP = rawVal.split(sDelim);
              if (allP.length > maxSplits) {
                parts = allP.slice(0, maxSplits - 1);
                parts.push(allP.slice(maxSplits - 1).join(sDelim));
              } else {
                parts = allP;
              }
            } else {
              parts = rawVal.split(sDelim);
            }
            if (parts.length > maxParts) maxParts = parts.length;
            splitGrid[sr] = parts;
          }
          maxParts = Math.min(maxParts, 50); // guard against pathological split count
          addedCols = maxParts;
          if (rmOrig) removedCols = 1;
          changedCells = rows.length;

          if (!dryRun) {
            var nextCid = colIds.length > 0 ? Math.max.apply(null, colIds) + 1 : 0;
            var newH = headers.slice();
            var newCids = colIds.slice();
            var insertPos = sCol + 1;
            var addHeaders = [];
            var addCids = [];
            for (var p = 0; p < maxParts; p++) {
              addHeaders.push(prefix + (p + 1));
              addCids.push(nextCid++);
            }
            if (rmOrig) {
              newH.splice(sCol, 1);
              newCids.splice(sCol, 1);
              insertPos = sCol;
            }
            Array.prototype.splice.apply(newH, [insertPos, 0].concat(addHeaders));
            Array.prototype.splice.apply(newCids, [insertPos, 0].concat(addCids));

            var outSplitRows = new Array(rows.length);
            for (var sr2 = 0; sr2 < rows.length; sr2++) {
              var rowCopy = rows[sr2].slice();
              var pArr = new Array(maxParts);
              for (var pi = 0; pi < maxParts; pi++) {
                pArr[pi] = splitGrid[sr2][pi] !== undefined ? splitGrid[sr2][pi] : '';
              }
              if (rmOrig) rowCopy.splice(sCol, 1);
              Array.prototype.splice.apply(rowCopy, [insertPos, 0].concat(pArr));
              outSplitRows[sr2] = rowCopy;
            }
            ds.headers = newH;
            ds.colIds = newCids;
            ds.rows = outSplitRows;
          }
          break;
        }

        case 'row_sort': {
          var sortCol = Number(op.colIdx);
          var dir = op.direction === 'desc' ? -1 : 1;
          var sortType = op.sortType || 'auto';
          if (sortCol >= 0 && sortCol < headers.length) {
            changedCells = rows.length;
            if (!dryRun) {
              var paired = rows.map(function (row, idx) {
                return { row: row, id: rowIds[idx] };
              });
              paired.sort(function (a, b) {
                var va = String(a.row[sortCol] == null ? '' : a.row[sortCol]).trim();
                var vb = String(b.row[sortCol] == null ? '' : b.row[sortCol]).trim();
                // Always keep empty values at the bottom
                if (va === '' && vb === '') return 0;
                if (va === '') return 1;
                if (vb === '') return -1;

                if (sortType === 'number' || sortType === 'auto') {
                  var na = Number(va.replace(/,/g, ''));
                  var nb = Number(vb.replace(/,/g, ''));
                  // Avoid numeric sort on leading-zero strings like '001' unless explicit 'number'
                  var safeA = !isNaN(na) && (sortType === 'number' || !/^0\d+/.test(va));
                  var safeB = !isNaN(nb) && (sortType === 'number' || !/^0\d+/.test(vb));
                  if (safeA && safeB && na !== nb) {
                    return (na - nb) * dir;
                  }
                }
                return va.localeCompare(vb, 'ja', { numeric: false }) * dir;
              });
              ds.rows = paired.map(function (p) { return p.row; });
              ds.rowIds = paired.map(function (p) { return p.id; });
            }
          }
          break;
        }

        case 'row_filter_extract':
        case 'row_filter_delete': {
          var fCol = Number(op.colIdx);
          var isDel = op.type === 'row_filter_delete';
          if (fCol >= 0 && fCol < headers.length) {
            for (var fr = 0; fr < rows.length; fr++) {
              var matched = matchesCondition(rows[fr][fCol], op.operator, op.value, Boolean(op.caseSensitive));
              var shouldRm = isDel ? matched : !matched;
              if (shouldRm) removedRowIndices.push(fr);
            }
            removedRows = removedRowIndices.length;
            if (!dryRun && removedRows > 0) {
              var fRmSet = new Set(removedRowIndices);
              var keptR = [];
              var keptI = [];
              for (var fr2 = 0; fr2 < rows.length; fr2++) {
                if (!fRmSet.has(fr2)) {
                  keptR.push(rows[fr2]);
                  keptI.push(rowIds[fr2]);
                }
              }
              ds.rows = keptR;
              ds.rowIds = keptI;
            }
          }
          break;
        }

        case 'row_add_seq': {
          var seqName = String(op.name || 'No').trim() || 'No';
          var seqPrefix = String(op.prefix || '');
          var seqStart = isFinite(Number(op.start)) ? Number(op.start) : 1;
          var seqStep = isFinite(Number(op.step)) && Number(op.step) !== 0 ? Number(op.step) : 1;
          var seqPad = Math.max(0, Math.min(20, Number(op.padLength) || 0));
          var seqPos = op.position === 'end' ? headers.length : 0;
          addedCols = 1;
          changedCells = rows.length;

          if (!dryRun) {
            var nextSeqCid = colIds.length > 0 ? Math.max.apply(null, colIds) + 1 : 0;
            ds.headers.splice(seqPos, 0, seqName);
            ds.colIds.splice(seqPos, 0, nextSeqCid);
            for (var qr = 0; qr < ds.rows.length; qr++) {
              var num = seqStart + qr * seqStep;
              var numStr = seqPad > 0 ? String(num).padStart(seqPad, '0') : String(num);
              ds.rows[qr].splice(seqPos, 0, seqPrefix + numStr);
            }
          }
          break;
        }

        case 'cell_edit': {
          var ceRow = Number(op.rowIdx);
          var ceCol = Number(op.colIdx);
          var ceVal = String(op.value == null ? '' : op.value);
          if (ceRow >= 0 && ceRow < rows.length && ceCol >= 0 && ceCol < headers.length) {
            var prevVal = String(rows[ceRow][ceCol] == null ? '' : rows[ceRow][ceCol]);
            if (prevVal !== ceVal) {
              recordChange(ceRow, ceCol, prevVal, ceVal);
              if (!dryRun) ds.rows[ceRow][ceCol] = ceVal;
            }
          }
          break;
        }

        default:
          throw new Error('Unknown operation: ' + op.type);
      }

      if (onProgress) onProgress(1);

      return {
        dataset: ds,
        summary: {
          changedCells: changedCells,
          removedRows: removedRows,
          addedRows: addedRows,
          removedCols: removedCols,
          addedCols: addedCols,
          flaggedCount: flaggedIssues.length,
          sampleChanges: sampleChanges,
          removedRowIndices: removedRowIndices,
          flaggedIssues: flaggedIssues
        }
      };
    }

    // =========================================================================
    // Column Semantic Auto-Detection (for Quality Check & Presets)
    // =========================================================================
    function detectColumnType(headerName, rows, colIdx) {
      var h = String(headerName || '').toLowerCase();
      if (/mail|メール|e-mail|email/.test(h)) return 'email';
      if (/tel|phone|携帯|電話|fax|連絡先/.test(h)) return 'phone';
      if (/zip|postal|郵便|〒|post.?code/.test(h)) return 'postal';
      if (/url|website|サイト|hp|homepage|link|リンク/.test(h)) return 'url';
      if (/date|日付|生年月日|誕生日|登録日|作成日|更新日|birthday|created|updated/.test(h)) return 'date';
      if (/sku|jan|商品コード|品番|管理番号|product.?id|item.?code|code/.test(h)) return 'code';
      if (/name|氏名|名前|担当者|顧客名|フルネーム/.test(h)) return 'name';

      // Light value-based heuristic on up to 50 non-empty samples (only for clear email/URL)
      var checked = 0;
      var emailHits = 0;
      var urlHits = 0;
      for (var r = 0; r < rows.length && checked < 50; r++) {
        var v = String(rows[r][colIdx] == null ? '' : rows[r][colIdx]).trim();
        if (!v) continue;
        checked++;
        if (v.indexOf('@') > 0 && v.indexOf('.') > 0) emailHits++;
        if (/^https?:\/\//i.test(v)) urlHits++;
      }
      if (checked >= 3) {
        if (emailHits / checked >= 0.6) return 'email';
        if (urlHits / checked >= 0.6) return 'url';
      }
      return 'text';
    }

    // =========================================================================
    // Data Quality Analysis
    // =========================================================================
    function analyzeQuality(dataset, options) {
      var opts = options || {};
      var headers = dataset.headers || [];
      var rows = dataset.rows || [];
      var rowCount = rows.length;
      var colCount = headers.length;
      var totalCells = rowCount * colCount;

      var region = opts.region || 'jp';
      var originalDataset = opts.originalDataset || null;
      var extraFlags = Array.isArray(opts.extraFlags) ? opts.extraFlags : [];
      var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;

      // 1. Exact duplicate rows
      var dupInfo = findDuplicates(dataset, 'all', { keep: 'first' });

      // 2. Per-column types, unique counts, blank counts, format validation
      var colTypes = new Array(colCount);
      var colStats = new Array(colCount);
      var blankCellCount = 0;
      var blankRowIndicesSet = new Set();
      var invalidIssues = [];
      var invalidRowIndicesSet = new Set();
      var invalidCellKeys = new Set();

      for (var c = 0; c < colCount; c++) {
        var detected = detectColumnType(headers[c], rows, c);
        colTypes[c] = detected;
        var uniqueSet = new Set();
        var colBlanks = 0;
        var colInvalids = 0;

        for (var r = 0; r < rowCount; r++) {
          var val = String(rows[r][c] == null ? '' : rows[r][c]);
          if (val.replace(/[\s\u3000]+/g, '') === '') {
            colBlanks++;
            blankCellCount++;
            blankRowIndicesSet.add(r);
          } else {
            uniqueSet.add(val);
            // Automatic non-destructive syntax check for clearly typed columns
            var invalidReason = null;
            if (detected === 'email' && !isValidEmailSyntax(val)) {
              invalidReason = 'invalid_email';
            } else if (detected === 'url' && !isValidUrlSyntax(val)) {
              invalidReason = 'invalid_url';
            } else if (detected === 'postal' && !isValidPostalSyntax(val, region)) {
              invalidReason = region === 'jp' ? 'invalid_postal_jp' : 'invalid_postal_generic';
            } else if (detected === 'phone' && !isValidPhoneSyntax(val, region)) {
              invalidReason = region === 'jp' ? 'invalid_phone_jp' : 'invalid_phone_generic';
            } else if (detected === 'date') {
              var dp = parseUnambiguousDate(val, false);
              if (dp.status === 'ambiguous') invalidReason = 'ambiguous_date';
              else if (dp.status === 'invalid') invalidReason = 'invalid_date';
            }
            if (invalidReason) {
              colInvalids++;
              invalidRowIndicesSet.add(r);
              var key = r + ':' + c;
              invalidCellKeys.add(key);
              if (invalidIssues.length < 50000) {
                invalidIssues.push({ rowIdx: r, colIdx: c, type: detected, reason: invalidReason, value: val });
              }
            }
          }
        }

        colStats[c] = {
          colIdx: c,
          name: headers[c],
          detectedType: detected,
          uniqueCount: uniqueSet.size,
          blankCount: colBlanks,
          invalidCount: colInvalids
        };
        if (onProgress && colCount > 0) onProgress(0.5 + (c + 1) / (colCount * 2));
      }

      // Merge any explicit extraFlags from roster operations (deduplicated by cell key)
      for (var ef = 0; ef < extraFlags.length; ef++) {
        var flag = extraFlags[ef];
        if (flag.rowIdx >= 0 && flag.rowIdx < rowCount && flag.colIdx >= 0 && flag.colIdx < colCount) {
          var fk = flag.rowIdx + ':' + flag.colIdx;
          if (!invalidCellKeys.has(fk)) {
            invalidCellKeys.add(fk);
            invalidRowIndicesSet.add(flag.rowIdx);
            invalidIssues.push(flag);
            if (colStats[flag.colIdx]) colStats[flag.colIdx].invalidCount++;
          }
        }
      }

      // 3. Modified cells vs original dataset (matched by stable rowIds & colIds)
      var modifiedCellsCount = 0;
      var modifiedRowIndices = [];
      if (originalDataset && originalDataset.rows) {
        var origRowMap = new Map();
        var origRowIds = originalDataset.rowIds || [];
        for (var or = 0; or < originalDataset.rows.length; or++) {
          var oid = origRowIds[or] !== undefined ? origRowIds[or] : or;
          origRowMap.set(oid, originalDataset.rows[or]);
        }
        var origColMap = new Map();
        var origColIds = originalDataset.colIds || [];
        for (var oc = 0; oc < originalDataset.headers.length; oc++) {
          var ocid = origColIds[oc] !== undefined ? origColIds[oc] : oc;
          origColMap.set(ocid, oc);
        }

        var curRowIds = dataset.rowIds || [];
        var curColIds = dataset.colIds || [];
        for (var cr = 0; cr < rowCount; cr++) {
          var rid = curRowIds[cr] !== undefined ? curRowIds[cr] : cr;
          var origRow = origRowMap.get(rid);
          var rowChanged = false;
          for (var cc = 0; cc < colCount; cc++) {
            var cid = curColIds[cc] !== undefined ? curColIds[cc] : cc;
            var origColIdx = origColMap.get(cid);
            if (origRow && origColIdx !== undefined) {
              var curVal = String(rows[cr][cc] == null ? '' : rows[cr][cc]);
              var origVal = String(origRow[origColIdx] == null ? '' : origRow[origColIdx]);
              if (curVal !== origVal) {
                modifiedCellsCount++;
                rowChanged = true;
              }
            }
          }
          if (rowChanged) modifiedRowIndices.push(cr);
        }
      }

      return {
        totalRows: rowCount,
        totalCols: colCount,
        totalCells: totalCells,
        duplicateRowCount: dupInfo.allDuplicateIndices.length,
        redundantDuplicateCount: dupInfo.removeIndices.length,
        duplicateGroupCount: dupInfo.groupCount,
        duplicateRowIndices: dupInfo.allDuplicateIndices,
        blankCellCount: blankCellCount,
        blankCellRate: totalCells > 0 ? (blankCellCount / totalCells) * 100 : 0,
        blankRowIndices: Array.from(blankRowIndicesSet).sort(function (a, b) { return a - b; }),
        invalidCount: invalidIssues.length,
        invalidRowIndices: Array.from(invalidRowIndicesSet).sort(function (a, b) { return a - b; }),
        invalidIssues: invalidIssues,
        modifiedCellsCount: modifiedCellsCount,
        modifiedRowIndices: modifiedRowIndices,
        colStats: colStats
      };
    }

    return {
      cloneDataset: cloneDataset,
      executeOperation: executeOperation,
      findDuplicates: findDuplicates,
      analyzeQuality: analyzeQuality,
      detectColumnType: detectColumnType,
      isValidEmailSyntax: isValidEmailSyntax,
      isValidUrlSyntax: isValidUrlSyntax,
      isValidPostalSyntax: isValidPostalSyntax,
      isValidPhoneSyntax: isValidPhoneSyntax,
      parseUnambiguousDate: parseUnambiguousDate,
      processPhone: processPhone,
      processPostal: processPostal,
      convertWidth: convertWidth,
      convertCase: convertCase,
      convertKana: convertKana
    };
  }

  var engineInstance = createSheetCleanEngine();

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      createSheetCleanEngine: createSheetCleanEngine,
      engine: engineInstance
    };
  }
  root.createSheetCleanEngine = createSheetCleanEngine;
  root.SheetCleanEngine = engineInstance;
})(typeof self !== 'undefined' ? self : this);
