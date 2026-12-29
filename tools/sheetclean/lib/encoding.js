/**
 * SheetClean - Local Character Encoding Library
 * Supports UTF-8, UTF-8 with BOM, and Shift_JIS (CP932 / Windows-31J).
 * Zero external dependencies; works offline, in Web Workers, and under file://.
 */
(function (root) {
  'use strict';

  var cp932EncodeMap = null;

  /**
   * Lazily builds a complete Unicode -> CP932 (Shift_JIS / Windows-31J) encoding map
   * using the runtime's standard WHATWG TextDecoder('shift_jis') implementation.
   */
  function getCp932EncodeMap() {
    if (cp932EncodeMap) return cp932EncodeMap;

    var map = new Map();
    var decoder = new TextDecoder('shift_jis', { fatal: false });

    // Single-byte ASCII (0x00 - 0x7F)
    for (var i = 0; i <= 0x7F; i++) {
      map.set(String.fromCharCode(i), [i]);
    }

    // Single-byte half-width Katakana (0xA1 - 0xDF)
    var kanaBytes = new Uint8Array(0xDF - 0xA1 + 1);
    for (var k = 0xA1; k <= 0xDF; k++) {
      kanaBytes[k - 0xA1] = k;
    }
    var kanaChars = decoder.decode(kanaBytes);
    for (var ki = 0; ki < kanaChars.length; ki++) {
      var ch = kanaChars[ki];
      if (ch !== '\uFFFD' && !map.has(ch)) {
        map.set(ch, [0xA1 + ki]);
      }
    }

    // Double-byte Shift_JIS / CP932 lead ranges: 0x81-0x9F, 0xE0-0xFC
    // Trail ranges: 0x40-0x7E, 0x80-0xFC
    var leadBytes = [];
    for (var l1 = 0x81; l1 <= 0x9F; l1++) leadBytes.push(l1);
    for (var l2 = 0xE0; l2 <= 0xFC; l2++) leadBytes.push(l2);

    var trailBytes = [];
    for (var t1 = 0x40; t1 <= 0x7E; t1++) trailBytes.push(t1);
    for (var t2 = 0x80; t2 <= 0xFC; t2++) trailBytes.push(t2);

    var pairBuf = new Uint8Array(2);
    for (var li = 0; li < leadBytes.length; li++) {
      var b1 = leadBytes[li];
      pairBuf[0] = b1;
      for (var ti = 0; ti < trailBytes.length; ti++) {
        var b2 = trailBytes[ti];
        pairBuf[1] = b2;
        var decoded = decoder.decode(pairBuf);
        if (decoded.length === 1 && decoded !== '\uFFFD' && !map.has(decoded)) {
          map.set(decoded, [b1, b2]);
        }
      }
    }

    // Standard Windows-31J / JIS compatibility fallbacks
    if (!map.has('\u301C') && map.has('\uFF5E')) {
      map.set('\u301C', map.get('\uFF5E')); // WAVE DASH -> FULLWIDTH TILDE
    }
    if (!map.has('\u2212') && map.has('\uFF0D')) {
      map.set('\u2212', map.get('\uFF0D')); // MINUS SIGN -> FULLWIDTH HYPHEN-MINUS
    }
    if (!map.has('\u2014') && map.has('\u2015')) {
      map.set('\u2014', map.get('\u2015')); // EM DASH -> HORIZONTAL BAR
    }
    if (!map.has('\u2016') && map.has('\u2225')) {
      map.set('\u2016', map.get('\u2225')); // DOUBLE VERTICAL LINE -> PARALLEL TO
    }
    if (!map.has('\u00A5')) {
      map.set('\u00A5', [0x5C]); // YEN SIGN -> 0x5C in JIS/CP932
    }
    if (!map.has('\u203E')) {
      map.set('\u203E', [0x7E]); // OVERLINE -> 0x7E
    }

    cp932EncodeMap = map;
    return map;
  }

  /**
   * Validates whether a byte buffer is valid UTF-8 and counts multibyte sequences.
   */
  function analyzeUtf8(bytes) {
    var len = bytes.length;
    var i = 0;
    var multibyteCount = 0;

    while (i < len) {
      var b = bytes[i];
      if (b <= 0x7F) {
        i++;
      } else if (b >= 0xC2 && b <= 0xDF) {
        if (i + 1 >= len || (bytes[i + 1] & 0xC0) !== 0x80) return { valid: false, multibyteCount: multibyteCount };
        multibyteCount++;
        i += 2;
      } else if (b >= 0xE0 && b <= 0xEF) {
        if (i + 2 >= len) return { valid: false, multibyteCount: multibyteCount };
        var b1 = bytes[i + 1];
        var b2 = bytes[i + 2];
        if ((b1 & 0xC0) !== 0x80 || (b2 & 0xC0) !== 0x80) return { valid: false, multibyteCount: multibyteCount };
        if (b === 0xE0 && b1 < 0xA0) return { valid: false, multibyteCount: multibyteCount };
        if (b === 0xED && b1 >= 0xA0) return { valid: false, multibyteCount: multibyteCount };
        multibyteCount++;
        i += 3;
      } else if (b >= 0xF0 && b <= 0xF4) {
        if (i + 3 >= len) return { valid: false, multibyteCount: multibyteCount };
        var c1 = bytes[i + 1];
        var c2 = bytes[i + 2];
        var c3 = bytes[i + 3];
        if ((c1 & 0xC0) !== 0x80 || (c2 & 0xC0) !== 0x80 || (c3 & 0xC0) !== 0x80) {
          return { valid: false, multibyteCount: multibyteCount };
        }
        if (b === 0xF0 && c1 < 0x90) return { valid: false, multibyteCount: multibyteCount };
        if (b === 0xF4 && c1 >= 0x90) return { valid: false, multibyteCount: multibyteCount };
        multibyteCount++;
        i += 4;
      } else {
        return { valid: false, multibyteCount: multibyteCount };
      }
    }
    return { valid: true, multibyteCount: multibyteCount };
  }

  /**
   * Scores whether a byte buffer conforms to Shift_JIS (CP932).
   */
  function analyzeShiftJis(bytes) {
    var len = bytes.length;
    var i = 0;
    var sjisPairs = 0;
    var invalidCount = 0;

    while (i < len) {
      var b = bytes[i];
      if (b <= 0x7F) {
        i++;
      } else if (b >= 0xA1 && b <= 0xDF) {
        sjisPairs++;
        i++;
      } else if ((b >= 0x81 && b <= 0x9F) || (b >= 0xE0 && b <= 0xFC)) {
        if (i + 1 < len) {
          var b2 = bytes[i + 1];
          if ((b2 >= 0x40 && b2 <= 0x7E) || (b2 >= 0x80 && b2 <= 0xFC)) {
            sjisPairs++;
            i += 2;
            continue;
          }
        }
        invalidCount++;
        i++;
      } else {
        invalidCount++;
        i++;
      }
    }
    return { valid: invalidCount === 0, sjisPairs: sjisPairs, invalidCount: invalidCount };
  }

  /**
   * Auto-detects character encoding of a Uint8Array.
   * Returns { encoding: 'utf-8-bom' | 'utf-8' | 'shift_jis' | 'utf-16le' | 'utf-16be', hasBom: boolean, confidence: 'high' | 'medium' | 'low' }
   */
  function detectEncoding(bytes) {
    if (!bytes || bytes.length === 0) {
      return { encoding: 'utf-8', hasBom: false, confidence: 'high' };
    }

    // Check BOMs
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      return { encoding: 'utf-8-bom', hasBom: true, confidence: 'high' };
    }
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
      return { encoding: 'utf-16le', hasBom: true, confidence: 'high' };
    }
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
      return { encoding: 'utf-16be', hasBom: true, confidence: 'high' };
    }

    // Sample up to 256KB for fast detection on very large files
    var sample = bytes.length > 262144 ? bytes.subarray(0, 262144) : bytes;

    // Trim potential trailing incomplete multibyte sequence when slicing
    if (bytes.length > 262144) {
      var trimEnd = sample.length;
      while (trimEnd > 0 && (sample[trimEnd - 1] & 0x80) !== 0 && sample.length - trimEnd < 4) {
        trimEnd--;
      }
      sample = sample.subarray(0, trimEnd);
    }

    var utf8Res = analyzeUtf8(sample);
    if (utf8Res.valid) {
      return {
        encoding: 'utf-8',
        hasBom: false,
        confidence: utf8Res.multibyteCount > 0 ? 'high' : 'medium'
      };
    }

    var sjisRes = analyzeShiftJis(sample);
    if (sjisRes.valid && sjisRes.sjisPairs > 0) {
      return { encoding: 'shift_jis', hasBom: false, confidence: 'high' };
    }
    if (sjisRes.sjisPairs > sjisRes.invalidCount * 4) {
      return { encoding: 'shift_jis', hasBom: false, confidence: 'medium' };
    }

    return { encoding: 'utf-8', hasBom: false, confidence: 'low' };
  }

  /**
   * Decodes Uint8Array to string using auto or explicit encoding.
   */
  function decodeBytes(bytes, requestedEncoding) {
    var arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var detected = detectEncoding(arr);
    var mode = (!requestedEncoding || requestedEncoding === 'auto') ? detected.encoding : requestedEncoding;

    var slice = arr;
    var decoderLabel = 'utf-8';

    if (mode === 'utf-8-bom' || mode === 'utf-8') {
      if (slice.length >= 3 && slice[0] === 0xEF && slice[1] === 0xBB && slice[2] === 0xBF) {
        slice = slice.subarray(3);
      }
      decoderLabel = 'utf-8';
    } else if (mode === 'shift_jis' || mode === 'cp932') {
      decoderLabel = 'shift_jis';
    } else if (mode === 'utf-16le') {
      if (slice.length >= 2 && slice[0] === 0xFF && slice[1] === 0xFE) slice = slice.subarray(2);
      decoderLabel = 'utf-16le';
    } else if (mode === 'utf-16be') {
      if (slice.length >= 2 && slice[0] === 0xFE && slice[1] === 0xFF) slice = slice.subarray(2);
      decoderLabel = 'utf-16be';
    }

    var decoder = new TextDecoder(decoderLabel, { fatal: false });
    var text = decoder.decode(slice);

    return {
      text: text,
      detectedEncoding: detected.encoding,
      usedEncoding: mode,
      confidence: detected.confidence
    };
  }

  /**
   * Encodes a string into Uint8Array in UTF-8, UTF-8 with BOM, or Shift_JIS (CP932).
   */
  function encodeString(text, encodingMode) {
    var str = String(text == null ? '' : text);
    var mode = encodingMode || 'utf-8-bom';

    if (mode === 'utf-8') {
      var encoder = new TextEncoder();
      return { bytes: encoder.encode(str), unmappableCount: 0 };
    }

    if (mode === 'utf-8-bom') {
      var enc = new TextEncoder();
      var body = enc.encode(str);
      var out = new Uint8Array(3 + body.length);
      out[0] = 0xEF;
      out[1] = 0xBB;
      out[2] = 0xBF;
      out.set(body, 3);
      return { bytes: out, unmappableCount: 0 };
    }

    if (mode === 'shift_jis' || mode === 'cp932') {
      var map = getCp932EncodeMap();
      // Pre-allocate conservatively (max 2 bytes per code unit)
      var buf = new Uint8Array(str.length * 2);
      var pos = 0;
      var unmappableCount = 0;

      for (var i = 0; i < str.length; i++) {
        var code = str.charCodeAt(i);
        // Handle surrogate pairs (outside BMP, cannot be represented in CP932)
        if (code >= 0xD800 && code <= 0xDBFF && i + 1 < str.length) {
          var next = str.charCodeAt(i + 1);
          if (next >= 0xDC00 && next <= 0xDFFF) {
            i++;
            buf[pos++] = 0x3F; // '?'
            unmappableCount++;
            continue;
          }
        }
        var ch = str[i];
        var mapped = map.get(ch);
        if (mapped) {
          for (var m = 0; m < mapped.length; m++) {
            buf[pos++] = mapped[m];
          }
        } else {
          buf[pos++] = 0x3F; // '?'
          unmappableCount++;
        }
      }
      return { bytes: buf.subarray(0, pos), unmappableCount: unmappableCount };
    }

    throw new Error('Unsupported encoding: ' + mode);
  }

  var api = {
    detectEncoding: detectEncoding,
    decodeBytes: decodeBytes,
    encodeString: encodeString
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.SheetCleanEncoding = api;
})(typeof self !== 'undefined' ? self : this);
