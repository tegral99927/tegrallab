/**
 * SheetClean - Self-Contained Pure-JS ZIP & OOXML XLSX Codec
 * Features:
 * - RFC 1951 raw DEFLATE decompressor (stored, fixed Huffman, dynamic Huffman)
 * - ZIP archive reader (Central Directory based) & writer (DEFLATE via CompressionStream or STORE fallback)
 * - OOXML (.xlsx) multi-sheet reader: sharedStrings, inlineStr, styles/date formatting, sparse cells
 * - Security: never executes formulas or macros (vbaProject ignored)
 * - Accuracy: preserves leading zeros and long numeric strings verbatim; exports text cells cleanly
 * Zero external dependencies; works offline, in Web Workers, Node.js, and under file://.
 */
(function (root) {
  'use strict';

  // =========================================================================
  // 1. CRC32 (IEEE 802.3)
  // =========================================================================
  var crcTable = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      c = crcTable[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  // =========================================================================
  // 2. Pure-JS RFC 1951 Raw Inflate
  // =========================================================================
  var LENGTH_BASE = [
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
    35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258
  ];
  var LENGTH_EXTRA = [
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
    3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0
  ];
  var DIST_BASE = [
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
    257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577
  ];
  var DIST_EXTRA = [
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
    7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13
  ];
  var CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  function buildHuffman(lengths, numSymbols) {
    var maxBits = 0;
    var blCount = new Int32Array(16);
    for (var i = 0; i < numSymbols; i++) {
      var l = lengths[i];
      if (l > 0) {
        blCount[l]++;
        if (l > maxBits) maxBits = l;
      }
    }
    if (maxBits === 0) {
      return { maxBits: 0, table: new Int32Array(1) };
    }
    var nextCode = new Int32Array(16);
    var code = 0;
    for (var bits = 1; bits <= maxBits; bits++) {
      code = (code + blCount[bits - 1]) << 1;
      nextCode[bits] = code;
    }

    var tableSize = 1 << maxBits;
    var table = new Int32Array(tableSize);
    table.fill(-1);

    for (var sym = 0; sym < numSymbols; sym++) {
      var len = lengths[sym];
      if (len === 0) continue;
      var c = nextCode[len]++;
      // Reverse bits of c (len bits) for LSB-first reading
      var rev = 0;
      for (var b = 0; b < len; b++) {
        rev = (rev << 1) | ((c >>> b) & 1);
      }
      var entry = (sym << 5) | len;
      var step = 1 << len;
      for (var idx = rev; idx < tableSize; idx += step) {
        table[idx] = entry;
      }
    }
    return { maxBits: maxBits, mask: tableSize - 1, table: table };
  }

  var FIXED_LIT_TREE = (function () {
    var lens = new Uint8Array(288);
    for (var i = 0; i <= 143; i++) lens[i] = 8;
    for (var j = 144; j <= 255; j++) lens[j] = 9;
    for (var k = 256; k <= 279; k++) lens[k] = 7;
    for (var m = 280; m <= 287; m++) lens[m] = 8;
    return buildHuffman(lens, 288);
  })();

  var FIXED_DIST_TREE = (function () {
    var lens = new Uint8Array(32);
    lens.fill(5);
    return buildHuffman(lens, 32);
  })();

  function inflateRaw(input, expectedSize) {
    var inPos = 0;
    var inLen = input.length;
    var bitBuf = 0;
    var bitCnt = 0;

    var outCap = expectedSize && expectedSize > 0 ? expectedSize : Math.max(input.length * 4, 1024);
    var out = new Uint8Array(outCap);
    var outPos = 0;

    function ensureOut(needed) {
      if (outPos + needed <= out.length) return;
      var newCap = out.length;
      while (newCap < outPos + needed) newCap = Math.max(newCap * 2, outPos + needed);
      var next = new Uint8Array(newCap);
      next.set(out.subarray(0, outPos));
      out = next;
    }

    function needBits(n) {
      while (bitCnt < n) {
        if (inPos >= inLen) {
          // Pad with zeros only for peek past EOF when decoding final Huffman symbol
          bitBuf |= 0;
          bitCnt += 8;
        } else {
          bitBuf |= (input[inPos++] << bitCnt);
          bitCnt += 8;
        }
      }
    }

    function readBits(n) {
      if (n === 0) return 0;
      needBits(n);
      var val = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCnt -= n;
      return val;
    }

    function decodeSymbol(tree) {
      needBits(tree.maxBits);
      var entry = tree.table[bitBuf & tree.mask];
      if (entry < 0) throw new Error('Invalid DEFLATE Huffman code');
      var len = entry & 31;
      bitBuf >>>= len;
      bitCnt -= len;
      return entry >>> 5;
    }

    var bfinal = 0;
    while (!bfinal) {
      bfinal = readBits(1);
      var btype = readBits(2);

      if (btype === 0) {
        // Stored block: discard remaining bits in current byte
        var drop = bitCnt & 7;
        bitBuf >>>= drop;
        bitCnt -= drop;
        // Rewind unused full bytes from bitBuf
        var rewind = bitCnt >>> 3;
        inPos -= rewind;
        bitBuf = 0;
        bitCnt = 0;

        if (inPos + 4 > inLen) throw new Error('Truncated stored DEFLATE block');
        var len = input[inPos] | (input[inPos + 1] << 8);
        var nlen = input[inPos + 2] | (input[inPos + 3] << 8);
        inPos += 4;
        if ((len ^ 0xFFFF) !== nlen) throw new Error('Corrupt stored DEFLATE block length');
        if (inPos + len > inLen) throw new Error('Truncated stored DEFLATE data');
        ensureOut(len);
        out.set(input.subarray(inPos, inPos + len), outPos);
        inPos += len;
        outPos += len;
      } else if (btype === 1 || btype === 2) {
        var litTree, distTree;
        if (btype === 1) {
          litTree = FIXED_LIT_TREE;
          distTree = FIXED_DIST_TREE;
        } else {
          var hlit = readBits(5) + 257;
          var hdist = readBits(5) + 1;
          var hclen = readBits(4) + 4;

          var clLens = new Uint8Array(19);
          for (var ci = 0; ci < hclen; ci++) {
            clLens[CL_ORDER[ci]] = readBits(3);
          }
          var clTree = buildHuffman(clLens, 19);

          var totalCodes = hlit + hdist;
          var allLens = new Uint8Array(totalCodes);
          var idx = 0;
          while (idx < totalCodes) {
            var sym = decodeSymbol(clTree);
            if (sym < 16) {
              allLens[idx++] = sym;
            } else if (sym === 16) {
              if (idx === 0) throw new Error('Invalid repeat code in DEFLATE header');
              var rep16 = readBits(2) + 3;
              var prev = allLens[idx - 1];
              for (var r1 = 0; r1 < rep16 && idx < totalCodes; r1++) allLens[idx++] = prev;
            } else if (sym === 17) {
              var rep17 = readBits(3) + 3;
              for (var r2 = 0; r2 < rep17 && idx < totalCodes; r2++) allLens[idx++] = 0;
            } else if (sym === 18) {
              var rep18 = readBits(7) + 11;
              for (var r3 = 0; r3 < rep18 && idx < totalCodes; r3++) allLens[idx++] = 0;
            } else {
              throw new Error('Invalid code length symbol: ' + sym);
            }
          }
          litTree = buildHuffman(allLens.subarray(0, hlit), hlit);
          distTree = buildHuffman(allLens.subarray(hlit, totalCodes), hdist);
        }

        while (true) {
          var s = decodeSymbol(litTree);
          if (s < 256) {
            ensureOut(1);
            out[outPos++] = s;
          } else if (s === 256) {
            break;
          } else {
            var lenIdx = s - 257;
            if (lenIdx >= LENGTH_BASE.length) throw new Error('Invalid DEFLATE length symbol');
            var matchLen = LENGTH_BASE[lenIdx] + readBits(LENGTH_EXTRA[lenIdx]);
            var distSym = decodeSymbol(distTree);
            if (distSym >= DIST_BASE.length) throw new Error('Invalid DEFLATE distance symbol');
            var dist = DIST_BASE[distSym] + readBits(DIST_EXTRA[distSym]);
            if (dist > outPos) throw new Error('Invalid DEFLATE lookback distance');
            ensureOut(matchLen);
            for (var m = 0; m < matchLen; m++) {
              out[outPos] = out[outPos - dist];
              outPos++;
            }
          }
        }
      } else {
        throw new Error('Invalid DEFLATE block type: 3');
      }
    }

    return out.subarray(0, outPos);
  }

  // =========================================================================
  // 3. ZIP Reader & Writer
  // =========================================================================
  function readU16(bytes, off) {
    return bytes[off] | (bytes[off + 1] << 8);
  }
  function readU32(bytes, off) {
    return (bytes[off] | (bytes[off + 1] << 8) | (bytes[off + 2] << 16) | (bytes[off + 3] << 24)) >>> 0;
  }
  function writeU16(view, off, val) {
    view[off] = val & 0xFF;
    view[off + 1] = (val >>> 8) & 0xFF;
  }
  function writeU32(view, off, val) {
    view[off] = val & 0xFF;
    view[off + 1] = (val >>> 8) & 0xFF;
    view[off + 2] = (val >>> 16) & 0xFF;
    view[off + 3] = (val >>> 24) & 0xFF;
  }

  function unzipArchive(buffer) {
    var bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (bytes.length < 22) throw new Error('Invalid ZIP/XLSX file (too small)');

    // Locate End of Central Directory (0x06054b50)
    var minOff = Math.max(0, bytes.length - 65557);
    var eocdOff = -1;
    for (var i = bytes.length - 22; i >= minOff; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4B && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
        eocdOff = i;
        break;
      }
    }
    if (eocdOff === -1) throw new Error('Invalid ZIP/XLSX file (EOCD not found)');

    var entryCount = readU16(bytes, eocdOff + 10);
    var cdSize = readU32(bytes, eocdOff + 12);
    var cdOff = readU32(bytes, eocdOff + 16);

    var utf8Decoder = new TextDecoder('utf-8');
    var entries = new Map();
    var pos = cdOff;
    var cdEnd = cdOff + cdSize;

    for (var e = 0; e < entryCount && pos < cdEnd; e++) {
      if (readU32(bytes, pos) !== 0x02014B50) throw new Error('Invalid ZIP Central Directory header');
      var method = readU16(bytes, pos + 10);
      var compSize = readU32(bytes, pos + 20);
      var uncompSize = readU32(bytes, pos + 24);
      var nameLen = readU16(bytes, pos + 28);
      var extraLen = readU16(bytes, pos + 30);
      var commentLen = readU16(bytes, pos + 32);
      var localOff = readU32(bytes, pos + 42);

      var name = utf8Decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;

      if (name.endsWith('/')) continue;

      if (readU32(bytes, localOff) !== 0x04034B50) throw new Error('Invalid ZIP Local File Header');
      var lNameLen = readU16(bytes, localOff + 26);
      var lExtraLen = readU16(bytes, localOff + 28);
      var dataOff = localOff + 30 + lNameLen + lExtraLen;
      var compData = bytes.subarray(dataOff, dataOff + compSize);

      var fileData;
      if (method === 0) {
        fileData = compData;
      } else if (method === 8) {
        fileData = inflateRaw(compData, uncompSize);
      } else {
        throw new Error('Unsupported ZIP compression method: ' + method);
      }
      entries.set(name.replace(/^\/+/, ''), fileData);
    }

    return entries;
  }

  /**
   * Optional async DEFLATE using browser/Node CompressionStream('deflate-raw').
   */
  function deflateRawAsync(bytes) {
    if (typeof CompressionStream === 'undefined') {
      return Promise.resolve(null);
    }
    try {
      var cs = new CompressionStream('deflate-raw');
      var writer = cs.writable.getWriter();
      var writePromise = writer.write(bytes).then(function () { return writer.close(); });
      var reader = cs.readable.getReader();
      var chunks = [];
      var total = 0;

      function pump() {
        return reader.read().then(function (res) {
          if (res.done) {
            var out = new Uint8Array(total);
            var offset = 0;
            for (var i = 0; i < chunks.length; i++) {
              out.set(chunks[i], offset);
              offset += chunks[i].length;
            }
            return out;
          }
          chunks.push(res.value);
          total += res.value.length;
          return pump();
        });
      }

      return Promise.all([writePromise, pump()]).then(function (r) { return r[1]; }).catch(function () { return null; });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  /**
   * Builds a ZIP Uint8Array from an array of { name: string, data: Uint8Array }.
   * Async version compresses with DEFLATE when CompressionStream is available, else STORE.
   */
  function buildZipAsync(fileList) {
    var encoder = new TextEncoder();
    var now = new Date();
    var dosTime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | ((now.getSeconds() >>> 1) & 0x1F);
    var dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0x0F) << 5) | (now.getDate() & 0x1F);

    var prepPromises = fileList.map(function (item) {
      var raw = item.data instanceof Uint8Array ? item.data : encoder.encode(String(item.data));
      var nameBytes = encoder.encode(item.name);
      var checksum = crc32(raw);

      // Compress files >= 64 bytes if CompressionStream is available
      if (raw.length >= 64) {
        return deflateRawAsync(raw).then(function (deflated) {
          if (deflated && deflated.length < raw.length) {
            return { nameBytes: nameBytes, raw: raw, payload: deflated, method: 8, crc: checksum };
          }
          return { nameBytes: nameBytes, raw: raw, payload: raw, method: 0, crc: checksum };
        });
      }
      return Promise.resolve({ nameBytes: nameBytes, raw: raw, payload: raw, method: 0, crc: checksum });
    });

    return Promise.all(prepPromises).then(function (prepared) {
      var localTotal = 0;
      var cdTotal = 0;
      for (var i = 0; i < prepared.length; i++) {
        localTotal += 30 + prepared[i].nameBytes.length + prepared[i].payload.length;
        cdTotal += 46 + prepared[i].nameBytes.length;
      }

      var zip = new Uint8Array(localTotal + cdTotal + 22);
      var offset = 0;
      var offsets = [];

      for (var j = 0; j < prepared.length; j++) {
        var f = prepared[j];
        offsets.push(offset);
        writeU32(zip, offset, 0x04034B50);
        writeU16(zip, offset + 4, 20); // version needed
        writeU16(zip, offset + 6, 0x0800); // UTF-8 filename flag
        writeU16(zip, offset + 8, f.method);
        writeU16(zip, offset + 10, dosTime);
        writeU16(zip, offset + 12, dosDate);
        writeU32(zip, offset + 14, f.crc);
        writeU32(zip, offset + 18, f.payload.length);
        writeU32(zip, offset + 22, f.raw.length);
        writeU16(zip, offset + 26, f.nameBytes.length);
        writeU16(zip, offset + 28, 0);
        zip.set(f.nameBytes, offset + 30);
        zip.set(f.payload, offset + 30 + f.nameBytes.length);
        offset += 30 + f.nameBytes.length + f.payload.length;
      }

      var cdStart = offset;
      for (var k = 0; k < prepared.length; k++) {
        var cf = prepared[k];
        writeU32(zip, offset, 0x02014B50);
        writeU16(zip, offset + 4, 20); // version made by
        writeU16(zip, offset + 6, 20); // version needed
        writeU16(zip, offset + 8, 0x0800); // UTF-8
        writeU16(zip, offset + 10, cf.method);
        writeU16(zip, offset + 12, dosTime);
        writeU16(zip, offset + 14, dosDate);
        writeU32(zip, offset + 16, cf.crc);
        writeU32(zip, offset + 20, cf.payload.length);
        writeU32(zip, offset + 24, cf.raw.length);
        writeU16(zip, offset + 28, cf.nameBytes.length);
        writeU16(zip, offset + 30, 0);
        writeU16(zip, offset + 32, 0);
        writeU16(zip, offset + 34, 0);
        writeU16(zip, offset + 36, 0);
        writeU32(zip, offset + 38, 0);
        writeU32(zip, offset + 42, offsets[k]);
        zip.set(cf.nameBytes, offset + 46);
        offset += 46 + cf.nameBytes.length;
      }

      // EOCD
      writeU32(zip, offset, 0x06054B50);
      writeU16(zip, offset + 4, 0);
      writeU16(zip, offset + 6, 0);
      writeU16(zip, offset + 8, prepared.length);
      writeU16(zip, offset + 10, prepared.length);
      writeU32(zip, offset + 12, cdTotal);
      writeU32(zip, offset + 16, cdStart);
      writeU16(zip, offset + 20, 0);

      return zip;
    });
  }

  // =========================================================================
  // 4. Lightweight Zero-DOM XML Helpers (Web Worker & Node.js compatible)
  // =========================================================================
  function decodeXmlEntities(str) {
    if (!str) return '';
    return str
      .replace(/_x([0-9A-Fa-f]{4})_/g, function (_, hex) {
        return String.fromCharCode(parseInt(hex, 16));
      })
      .replace(/&#x([0-9A-Fa-f]+);/g, function (_, hex) {
        var cp = parseInt(hex, 16);
        return cp <= 0xFFFF ? String.fromCharCode(cp) : String.fromCodePoint(cp);
      })
      .replace(/&#(\d+);/g, function (_, dec) {
        var cp = parseInt(dec, 10);
        return cp <= 0xFFFF ? String.fromCharCode(cp) : String.fromCodePoint(cp);
      })
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }

  function escapeXml(str) {
    // Strip XML 1.0 illegal control characters (0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F)
    return String(str == null ? '' : str)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function parseAttributes(attrStr) {
    var attrs = {};
    if (!attrStr) return attrs;
    var re = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    var m;
    while ((m = re.exec(attrStr)) !== null) {
      attrs[m[1]] = decodeXmlEntities(m[2] !== undefined ? m[2] : m[3]);
    }
    return attrs;
  }

  function colLettersToIndex(letters) {
    var col = 0;
    for (var i = 0; i < letters.length; i++) {
      col = col * 26 + (letters.charCodeAt(i) - 64);
    }
    return col - 1;
  }

  function indexToColLetters(index) {
    var n = index + 1;
    var str = '';
    while (n > 0) {
      var rem = (n - 1) % 26;
      str = String.fromCharCode(65 + rem) + str;
      n = Math.floor((n - 1) / 26);
    }
    return str;
  }

  function isDateFormatCode(formatCode) {
    if (!formatCode) return false;
    // Strip quoted literals, escaped chars, and bracketed locale/color tokens
    var cleaned = formatCode
      .replace(/"[^"]*"/g, '')
      .replace(/\\./g, '')
      .replace(/\[[^\]]*\]/g, '');
    return /[yYdDmMhHsS]|年|月|日/.test(cleaned) && !/#|0\.0/.test(cleaned);
  }

  var BUILTIN_DATE_FMT_IDS = new Set([
    14, 15, 16, 17, 18, 19, 20, 21, 22,
    27, 28, 29, 30, 31, 32, 33, 34, 35, 36,
    45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58
  ]);

  function formatExcelSerialDate(serial, is1904) {
    var num = Number(serial);
    if (!isFinite(num) || num < 0) return String(serial);

    var wholeDays = Math.floor(num);
    var fracDay = num - wholeDays;

    var baseUtc;
    if (is1904) {
      baseUtc = Date.UTC(1904, 0, 1) + wholeDays * 86400000;
    } else {
      // Excel 1900 date system includes bogus 1900-02-29 (serial 60)
      var adjustedDays = wholeDays > 60 ? wholeDays - 1 : wholeDays;
      baseUtc = Date.UTC(1899, 11, 31) + adjustedDays * 86400000;
    }

    var d = new Date(baseUtc);
    var yyyy = String(d.getUTCFullYear()).padStart(4, '0');
    var mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    var dd = String(d.getUTCDate()).padStart(2, '0');

    if (fracDay > 0.000001) {
      var totalSec = Math.round(fracDay * 86400);
      var hh = String(Math.floor(totalSec / 3600) % 24).padStart(2, '0');
      var mi = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
      var ss = String(totalSec % 60).padStart(2, '0');
      return yyyy + '-' + mm + '-' + dd + ' ' + hh + ':' + mi + ':' + ss;
    }
    return yyyy + '-' + mm + '-' + dd;
  }

  // =========================================================================
  // 5. OOXML XLSX Reader
  // =========================================================================
  function parseSharedStrings(xmlText) {
    var strings = [];
    if (!xmlText) return strings;
    var siRe = /<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g;
    var tRe = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g;
    var siMatch;
    while ((siMatch = siRe.exec(xmlText)) !== null) {
      var inner = siMatch[1];
      var combined = '';
      var tMatch;
      tRe.lastIndex = 0;
      while ((tMatch = tRe.exec(inner)) !== null) {
        combined += decodeXmlEntities(tMatch[1]);
      }
      strings.push(combined);
    }
    return strings;
  }

  function parseStylesDateMap(xmlText) {
    var dateStyleIndices = new Set();
    if (!xmlText) return dateStyleIndices;

    var customFormats = new Map();
    var numFmtRe = /<(?:\w+:)?numFmt\b([^>]*)\/?>/g;
    var nfMatch;
    while ((nfMatch = numFmtRe.exec(xmlText)) !== null) {
      var attrs = parseAttributes(nfMatch[1]);
      if (attrs.numFmtId !== undefined && attrs.formatCode !== undefined) {
        customFormats.set(parseInt(attrs.numFmtId, 10), attrs.formatCode);
      }
    }

    var cellXfsMatch = /<(?:\w+:)?cellXfs\b[^>]*>([\s\S]*?)<\/(?:\w+:)?cellXfs>/.exec(xmlText);
    if (!cellXfsMatch) return dateStyleIndices;

    var xfRe = /<(?:\w+:)?xf\b([^>]*?)(?:\/>|>[\s\S]*?<\/(?:\w+:)?xf>)/g;
    var xfMatch;
    var idx = 0;
    while ((xfMatch = xfRe.exec(cellXfsMatch[1])) !== null) {
      var xfAttrs = parseAttributes(xfMatch[1]);
      var fmtId = xfAttrs.numFmtId !== undefined ? parseInt(xfAttrs.numFmtId, 10) : 0;
      if (BUILTIN_DATE_FMT_IDS.has(fmtId)) {
        dateStyleIndices.add(idx);
      } else if (customFormats.has(fmtId) && isDateFormatCode(customFormats.get(fmtId))) {
        dateStyleIndices.add(idx);
      }
      idx++;
    }
    return dateStyleIndices;
  }

  function parseWorkbookMeta(entries) {
    var decoder = new TextDecoder('utf-8');
    var wbBytes = entries.get('xl/workbook.xml');
    if (!wbBytes) throw new Error('Invalid XLSX: xl/workbook.xml missing');
    var wbXml = decoder.decode(wbBytes);

    var is1904 = /date1904\s*=\s*["'](?:1|true)["']/i.test(wbXml);

    var relsMap = new Map();
    var relsBytes = entries.get('xl/_rels/workbook.xml.rels');
    if (relsBytes) {
      var relsXml = decoder.decode(relsBytes);
      var relRe = /<(?:\w+:)?Relationship\b([^>]*)\/?>/g;
      var rm;
      while ((rm = relRe.exec(relsXml)) !== null) {
        var ra = parseAttributes(rm[1]);
        if (ra.Id && ra.Target) {
          var target = ra.Target.replace(/^\/+/, '');
          if (!target.startsWith('xl/')) target = 'xl/' + target.replace(/^\.\//, '');
          relsMap.set(ra.Id, target);
        }
      }
    }

    var sheets = [];
    var sheetRe = /<(?:\w+:)?sheet\b([^>]*)\/?>/g;
    var sm;
    var sIdx = 0;
    while ((sm = sheetRe.exec(wbXml)) !== null) {
      var sa = parseAttributes(sm[1]);
      var rid = sa['r:id'] || sa['id'];
      var path = (rid && relsMap.get(rid)) || ('xl/worksheets/sheet' + (sIdx + 1) + '.xml');
      sheets.push({
        index: sIdx,
        name: sa.name || ('Sheet' + (sIdx + 1)),
        path: path
      });
      sIdx++;
    }

    if (sheets.length === 0) throw new Error('No worksheets found in XLSX file');
    return { sheets: sheets, is1904: is1904 };
  }

  function parseWorksheetGrid(sheetXml, sharedStrings, dateStyleIndices, is1904) {
    var rowMap = new Map();
    var maxRow = -1;
    var maxCol = -1;

    var rowRe = /<(?:\w+:)?row\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?row>/g;
    var cellRe = /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g;
    var vRe = /<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/;
    var tRe = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g;

    var autoRowIdx = 0;
    var rowMatch;
    while ((rowMatch = rowRe.exec(sheetXml)) !== null) {
      var rowAttrs = parseAttributes(rowMatch[1]);
      var rIdx = rowAttrs.r ? (parseInt(rowAttrs.r, 10) - 1) : autoRowIdx;
      autoRowIdx = rIdx + 1;

      var rowInner = rowMatch[2];
      var cells = rowMap.get(rIdx) || [];
      var autoColIdx = 0;

      cellRe.lastIndex = 0;
      var cMatch;
      while ((cMatch = cellRe.exec(rowInner)) !== null) {
        var cAttrs = parseAttributes(cMatch[1]);
        var cInner = cMatch[2] || '';

        var colIdx = autoColIdx;
        if (cAttrs.r) {
          var refM = /^([A-Za-z]+)(\d+)$/.exec(cAttrs.r);
          if (refM) {
            colIdx = colLettersToIndex(refM[1].toUpperCase());
          }
        }
        autoColIdx = colIdx + 1;

        var type = cAttrs.t || '';
        var styleIdx = cAttrs.s !== undefined ? parseInt(cAttrs.s, 10) : -1;
        var val = '';

        if (type === 'inlineStr') {
          tRe.lastIndex = 0;
          var tm;
          while ((tm = tRe.exec(cInner)) !== null) {
            val += decodeXmlEntities(tm[1]);
          }
        } else {
          var vm = vRe.exec(cInner);
          var rawV = vm ? decodeXmlEntities(vm[1]) : '';
          if (type === 's') {
            var sIndex = parseInt(rawV, 10);
            val = (sIndex >= 0 && sIndex < sharedStrings.length) ? sharedStrings[sIndex] : '';
          } else if (type === 'b') {
            val = rawV === '1' ? 'TRUE' : 'FALSE';
          } else if (type === 'str' || type === 'e') {
            val = rawV;
          } else {
            // Numeric / untyped cell: format as date ONLY if style explicitly specifies a date format
            if (rawV !== '' && styleIdx >= 0 && dateStyleIndices.has(styleIdx)) {
              val = formatExcelSerialDate(rawV, is1904);
            } else {
              val = rawV;
            }
          }
        }

        if (val !== '') {
          cells[colIdx] = val;
          if (rIdx > maxRow) maxRow = rIdx;
          if (colIdx > maxCol) maxCol = colIdx;
        }
      }
      if (cells.length > 0) {
        rowMap.set(rIdx, cells);
      }
    }

    if (maxRow < 0 || maxCol < 0) return [];

    var colCount = maxCol + 1;
    var grid = new Array(maxRow + 1);
    for (var r = 0; r <= maxRow; r++) {
      var src = rowMap.get(r);
      var outRow = new Array(colCount);
      for (var c = 0; c < colCount; c++) {
        outRow[c] = (src && src[c] !== undefined) ? src[c] : '';
      }
      grid[r] = outRow;
    }
    return grid;
  }

  /**
   * Reads an XLSX ArrayBuffer/Uint8Array and returns sheet list + parsed table for selected sheet.
   */
  function readXlsx(buffer, options) {
    var opts = options || {};
    var hasHeader = opts.hasHeader !== false;
    var colPrefix = opts.colPrefix || 'Column ';
    var decoder = new TextDecoder('utf-8');

    var entries = unzipArchive(buffer);
    var meta = parseWorkbookMeta(entries);

    var sheetIndex = typeof opts.sheetIndex === 'number' ? opts.sheetIndex : 0;
    if (sheetIndex < 0 || sheetIndex >= meta.sheets.length) sheetIndex = 0;
    var targetSheet = meta.sheets[sheetIndex];

    var sheetBytes = entries.get(targetSheet.path);
    if (!sheetBytes) throw new Error('Worksheet not found: ' + targetSheet.path);

    var ssBytes = entries.get('xl/sharedStrings.xml');
    var sharedStrings = ssBytes ? parseSharedStrings(decoder.decode(ssBytes)) : [];

    var stylesBytes = entries.get('xl/styles.xml');
    var dateStyleIndices = stylesBytes ? parseStylesDateMap(decoder.decode(stylesBytes)) : new Set();

    var grid = parseWorksheetGrid(decoder.decode(sheetBytes), sharedStrings, dateStyleIndices, meta.is1904);

    if (grid.length === 0) {
      return {
        sheets: meta.sheets.map(function (s) { return { index: s.index, name: s.name }; }),
        activeSheetIndex: sheetIndex,
        headers: [],
        rows: []
      };
    }

    var headers, dataRows;
    if (hasHeader) {
      headers = grid[0].map(function (h, idx) {
        var val = String(h == null ? '' : h);
        return val.length > 0 ? val : (colPrefix + (idx + 1));
      });
      dataRows = grid.slice(1);
    } else {
      headers = [];
      for (var c = 0; c < grid[0].length; c++) {
        headers.push(colPrefix + (c + 1));
      }
      dataRows = grid;
    }

    return {
      sheets: meta.sheets.map(function (s) { return { index: s.index, name: s.name }; }),
      activeSheetIndex: sheetIndex,
      headers: headers,
      rows: dataRows
    };
  }

  // =========================================================================
  // 6. OOXML XLSX Writer
  // =========================================================================
  function writeXlsxAsync(headers, rows, options) {
    var opts = options || {};
    var sheetName = String(opts.sheetName || 'SheetClean')
      .replace(/[:\\/?*\[\]]/g, '_')
      .slice(0, 31) || 'SheetClean';
    var includeHeader = opts.includeHeader !== false;
    var csvApi = root.SheetCleanCSV;

    var allRows = [];
    if (includeHeader && headers && headers.length > 0) {
      allRows.push(headers);
    }
    for (var r = 0; r < rows.length; r++) {
      allRows.push(rows[r]);
    }

    // Build deduplicated Shared Strings table so leading zeros, long digits, and whitespace are 100% preserved
    var stringIndexMap = new Map();
    var sharedStringsList = [];
    var totalRefs = 0;

    function internString(val) {
      var str = String(val == null ? '' : val);
      if (opts.csvInjectionProtection && csvApi) {
        str = csvApi.sanitizeFormulaCell(str, opts);
      }
      totalRefs++;
      var existing = stringIndexMap.get(str);
      if (existing !== undefined) return existing;
      var idx = sharedStringsList.length;
      stringIndexMap.set(str, idx);
      sharedStringsList.push(str);
      return idx;
    }

    var sheetParts = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      '<sheetData>'
    ];

    for (var ri = 0; ri < allRows.length; ri++) {
      var row = allRows[ri];
      var rowNum = ri + 1;
      var cellParts = [];
      for (var ci = 0; ci < row.length; ci++) {
        var cellVal = row[ci];
        if (cellVal === '' || cellVal === null || cellVal === undefined) continue;
        var ref = indexToColLetters(ci) + rowNum;
        var sIdx = internString(cellVal);
        // Header row gets bold style s="1", data cells get text format s="2" (@)
        var styleAttr = (includeHeader && ri === 0) ? ' s="1"' : ' s="2"';
        cellParts.push('<c r="' + ref + '"' + styleAttr + ' t="s"><v>' + sIdx + '</v></c>');
      }
      sheetParts.push('<row r="' + rowNum + '">' + cellParts.join('') + '</row>');
    }
    sheetParts.push('</sheetData></worksheet>');

    var ssParts = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + totalRefs + '" uniqueCount="' + sharedStringsList.length + '">'
    ];
    for (var si = 0; si < sharedStringsList.length; si++) {
      ssParts.push('<si><t xml:space="preserve">' + escapeXml(sharedStringsList[si]) + '</t></si>');
    }
    ssParts.push('</sst>');

    var contentTypesXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>' +
      '</Types>';

    var rootRelsXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>';

    var workbookXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="' + escapeXml(sheetName) + '" sheetId="1" r:id="rId1"/></sheets>' +
      '</workbook>';

    var workbookRelsXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>' +
      '</Relationships>';

    // numFmtId="49" is Excel's built-in Text (@) format to preserve leading zeros even if edited later
    var stylesXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="2">' +
      '<font><sz val="11"/><name val="Calibri"/></font>' +
      '<font><b/><sz val="11"/><name val="Calibri"/></font>' +
      '</fonts>' +
      '<fills count="2">' +
      '<fill><patternFill patternType="none"/></fill>' +
      '<fill><patternFill patternType="gray125"/></fill>' +
      '</fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="3">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>' +
      '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '</cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '</styleSheet>';

    return buildZipAsync([
      { name: '[Content_Types].xml', data: contentTypesXml },
      { name: '_rels/.rels', data: rootRelsXml },
      { name: 'xl/workbook.xml', data: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
      { name: 'xl/styles.xml', data: stylesXml },
      { name: 'xl/sharedStrings.xml', data: ssParts.join('') },
      { name: 'xl/worksheets/sheet1.xml', data: sheetParts.join('') }
    ]);
  }

  var api = {
    crc32: crc32,
    inflateRaw: inflateRaw,
    unzipArchive: unzipArchive,
    buildZipAsync: buildZipAsync,
    readXlsx: readXlsx,
    writeXlsxAsync: writeXlsxAsync
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.SheetCleanXLSX = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
