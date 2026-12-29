(function (root) {
  'use strict';

  function getNested(obj, keyPath) {
    if (!obj || !keyPath) return undefined;
    const parts = keyPath.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function createI18n(dict, initialLang) {
    let lang = initialLang === 'en' ? 'en' : 'ja';

    function setLang(next) {
      lang = next === 'en' ? 'en' : 'ja';
      return lang;
    }

    function getLang() {
      return lang;
    }

    function t(keyPath, fallback) {
      const val = getNested(dict[lang], keyPath);
      if (val !== undefined) return val;
      const jaVal = getNested(dict.ja, keyPath);
      if (jaVal !== undefined) return jaVal;
      return fallback !== undefined ? fallback : keyPath;
    }

    function loc(obj) {
      if (obj == null) return '';
      if (typeof obj === 'string') return obj;
      return obj[lang] || obj.ja || obj.en || '';
    }

    function formatYen(amount, compact) {
      const n = Math.round(Number(amount) || 0);
      const sign = n < 0 ? '-' : '';
      const abs = Math.abs(n);

      if (lang === 'ja') {
        if (abs >= 100000000) {
          return `${sign}${(abs / 100000000).toFixed(2)}億円`;
        }
        if (abs >= 10000) {
          const man = abs / 10000;
          const decimals = abs >= 1000000 || compact ? 0 : (man % 1 === 0 ? 0 : 1);
          return `${sign}${man.toLocaleString('ja-JP', { maximumFractionDigits: decimals })}万円`;
        }
        return `${sign}${abs.toLocaleString('ja-JP')}円`;
      } else {
        if (abs >= 1000000000) {
          return `${sign}¥${(abs / 1000000000).toFixed(2)}B`;
        }
        if (abs >= 1000000) {
          return `${sign}¥${(abs / 1000000).toFixed(abs >= 100000000 ? 1 : 2)}M`;
        }
        if (abs >= 1000) {
          return `${sign}¥${Math.round(abs / 1000).toLocaleString('en-US')}k`;
        }
        return `${sign}¥${abs.toLocaleString('en-US')}`;
      }
    }

    function formatDate(turn) {
      const y = Math.floor((turn - 1) / 12) + 1;
      const m = ((turn - 1) % 12) + 1;
      return lang === 'ja' ? `${y}年目 ${m}月` : `Y${y} M${m}`;
    }

    return { setLang, getLang, t, loc, formatYen, formatDate };
  }

  const exported = { createI18n };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.i18n = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
