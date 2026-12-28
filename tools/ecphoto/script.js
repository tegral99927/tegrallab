(function () {
    'use strict';

    const el = {
        preset: document.getElementById('size-preset'),
        width: document.getElementById('out-width'),
        height: document.getElementById('out-height'),
        fitMode: document.getElementById('fit-mode'),
        bgColor: document.getElementById('bg-color'),
        padOptions: document.getElementById('pad-options'),
        marginOption: document.getElementById('margin-option'),
        padPercent: document.getElementById('pad-percent'),
        padPercentVal: document.getElementById('pad-percent-val'),
        format: document.getElementById('out-format'),
        quality: document.getElementById('out-quality'),
        qualityVal: document.getElementById('quality-val'),
        prefix: document.getElementById('rename-prefix'),
        start: document.getElementById('rename-start'),
        digits: document.getElementById('rename-digits'),
        sep: document.getElementById('rename-sep'),
        dropzone: document.getElementById('dropzone'),
        fileInput: document.getElementById('file-input'),
        btnPick: document.getElementById('btn-pick-files'),
        btnSamples: document.getElementById('btn-add-samples'),
        btnZip: document.getElementById('btn-download-zip'),
        btnClear: document.getElementById('btn-clear-all'),
        stats: document.getElementById('batch-stats'),
        status: document.getElementById('status-msg'),
        grid: document.getElementById('image-grid')
    };

    let items = [];
    let renderToken = 0;

    function getExt(mime) {
        if (mime === 'image/webp') return 'webp';
        if (mime === 'image/png') return 'png';
        return 'jpg';
    }

    function formatBytes(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function getOutputFilename(index) {
        const prefix = (el.prefix.value.trim() || 'item').replace(/[\\/:*?"<>|]/g, '-');
        const startNum = Math.max(0, Math.floor(Number(el.start.value) || 0));
        const digits = Number(el.digits.value) || 2;
        const sep = el.sep.value;
        const numStr = String(startNum + index).padStart(digits, '0');
        return `${prefix}${sep}${numStr}.${getExt(el.format.value)}`;
    }

    function updateControlVisibility() {
        const mode = el.fitMode.value;
        const isPad = mode === 'pad';
        el.padOptions.style.display = (isPad || el.format.value === 'image/jpeg') ? 'flex' : 'none';
        el.marginOption.style.display = isPad ? 'flex' : 'none';
    }

    function processImageToBlob(img) {
        return new Promise((resolve) => {
            const targetW = Math.max(100, Math.min(4096, Math.floor(Number(el.width.value) || 1200)));
            const targetH = Math.max(100, Math.min(4096, Math.floor(Number(el.height.value) || 1200)));
            const mode = el.fitMode.value;
            const bg = el.bgColor.value || '#ffffff';
            const padPct = Math.max(0, Math.min(20, Number(el.padPercent.value) || 0)) / 100;
            const mime = el.format.value;
            const quality = Math.max(0.5, Math.min(1, (Number(el.quality.value) || 88) / 100));

            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            let cw = targetW;
            let ch = targetH;

            if (mode === 'contain-free') {
                const scale = Math.min(1, targetW / img.naturalWidth, targetH / img.naturalHeight);
                cw = Math.max(1, Math.round(img.naturalWidth * scale));
                ch = Math.max(1, Math.round(img.naturalHeight * scale));
                canvas.width = cw;
                canvas.height = ch;
                if (mime === 'image/jpeg') {
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, cw, ch);
                }
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, cw, ch);
            } else if (mode === 'cover') {
                canvas.width = cw;
                canvas.height = ch;
                if (mime === 'image/jpeg') {
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, cw, ch);
                }
                const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
                const dw = img.naturalWidth * scale;
                const dh = img.naturalHeight * scale;
                const dx = (cw - dw) / 2;
                const dy = (ch - dh) / 2;
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, dx, dy, dw, dh);
            } else {
                // pad
                canvas.width = cw;
                canvas.height = ch;
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, cw, ch);
                const innerW = cw * (1 - padPct * 2);
                const innerH = ch * (1 - padPct * 2);
                const scale = Math.min(innerW / img.naturalWidth, innerH / img.naturalHeight);
                const dw = img.naturalWidth * scale;
                const dh = img.naturalHeight * scale;
                const dx = (cw - dw) / 2;
                const dy = (ch - dh) / 2;
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, dx, dy, dw, dh);
            }

            canvas.toBlob((blob) => {
                resolve({ blob, outW: cw, outH: ch });
            }, mime, quality);
        });
    }

    async function reprocessAll() {
        const myToken = ++renderToken;
        updateControlVisibility();

        if (items.length === 0) {
            el.grid.innerHTML = '<div class="empty-state">画像を追加すると、リサイズ・リネーム後のプレビューと出力ファイル容量がここに一覧表示されます。</div>';
            el.stats.innerHTML = '読み込み済み：<strong>0枚</strong>';
            el.btnZip.disabled = true;
            el.btnClear.disabled = true;
            return;
        }

        el.btnZip.disabled = true;
        el.btnClear.disabled = false;
        el.status.textContent = '画像を変換中...';

        let totalOrig = 0;
        let totalOut = 0;

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const res = await processImageToBlob(item.img);
            if (myToken !== renderToken) return;
            if (item.outUrl) URL.revokeObjectURL(item.outUrl);
            item.outBlob = res.blob;
            item.outUrl = URL.createObjectURL(res.blob);
            item.outW = res.outW;
            item.outH = res.outH;
            item.newName = getOutputFilename(i);
            totalOrig += item.origSize;
            totalOut += res.blob.size;
        }

        renderCards();
        el.stats.innerHTML = `読み込み済み：<strong>${items.length}枚</strong>（合計 ${formatBytes(totalOrig)} → <strong>${formatBytes(totalOut)}</strong>）`;
        el.btnZip.disabled = false;
        el.status.textContent = `${items.length}枚の変換プレビューを更新しました。`;
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function renderCards() {
        el.grid.innerHTML = items.map((item, idx) => `
            <article class="img-card" data-idx="${idx}">
                <div class="img-preview-box">
                    <img src="${item.outUrl}" alt="${escapeHtml(item.newName)}">
                </div>
                <div class="img-meta">
                    <div class="img-new-name">${escapeHtml(item.newName)}</div>
                    <div class="img-orig-name" title="${escapeHtml(item.origName)}">元: ${escapeHtml(item.origName)}</div>
                    <div class="img-dims">${item.img.naturalWidth}×${item.img.naturalHeight} → ${item.outW}×${item.outH}</div>
                    <div class="img-dims">${formatBytes(item.origSize)} → ${formatBytes(item.outBlob.size)}</div>
                    <div class="img-card-actions">
                        <button type="button" class="btn btn-primary btn-sm js-dl-one">保存</button>
                        <button type="button" class="btn btn-secondary btn-sm js-move-up" ${idx === 0 ? 'disabled' : ''} aria-label="前へ移動">←</button>
                        <button type="button" class="btn btn-secondary btn-sm js-move-down" ${idx === items.length - 1 ? 'disabled' : ''} aria-label="後へ移動">→</button>
                        <button type="button" class="btn btn-danger btn-sm js-remove">削除</button>
                    </div>
                </div>
            </article>
        `).join('');
    }

    function loadImageFromBlob(blob, origName) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(url);
                resolve({
                    img,
                    origName,
                    origSize: blob.size,
                    outBlob: null,
                    outUrl: null,
                    outW: 0,
                    outH: 0,
                    newName: ''
                });
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error('画像を読み込めませんでした: ' + origName));
            };
            img.src = url;
        });
    }

    async function handleFiles(fileList) {
        const files = Array.from(fileList).filter(f => f.type.startsWith('image/'));
        if (files.length === 0) {
            el.status.textContent = '画像ファイル（JPEG / PNG / WebP等）を選択してください。';
            return;
        }
        for (const file of files) {
            try {
                const loaded = await loadImageFromBlob(file, file.name);
                items.push(loaded);
            } catch (e) {
                console.error(e);
            }
        }
        reprocessAll();
    }

    function createSampleBlob(w, h, colorA, colorB, label) {
        return new Promise(resolve => {
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const ctx = c.getContext('2d');
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, colorA);
            grad.addColorStop(1, colorB);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.beginPath();
            ctx.arc(w * 0.5, h * 0.45, Math.min(w, h) * 0.26, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = `bold ${Math.round(Math.min(w, h) * 0.08)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, w / 2, h * 0.45);
            ctx.font = `${Math.round(Math.min(w, h) * 0.045)}px monospace`;
            ctx.fillText(`${w} x ${h} px`, w / 2, h * 0.62);
            c.toBlob(blob => resolve(blob), 'image/png');
        });
    }

    async function addSampleImages() {
        const specs = [
            { w: 1600, h: 1000, a: '#1d4ed8', b: '#0ea5e9', label: 'SAMPLE 01 (横長)', name: 'DSC_0104_wide.png' },
            { w: 900, h: 1350, a: '#7e22ce', b: '#ec4899', label: 'SAMPLE 02 (縦長)', name: 'IMG_2026_tall.png' },
            { w: 1400, h: 1400, a: '#047857', b: '#10b981', label: 'SAMPLE 03 (正方形)', name: 'photo_square.png' }
        ];
        for (const s of specs) {
            const blob = await createSampleBlob(s.w, s.h, s.a, s.b, s.label);
            const loaded = await loadImageFromBlob(blob, s.name);
            items.push(loaded);
        }
        reprocessAll();
    }

    // --- Minimal zero-dependency STORE ZIP builder with CRC32 ---
    const crcTable = (function () {
        const table = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) {
                c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
            }
            table[n] = c >>> 0;
        }
        return table;
    })();

    function crc32(bytes) {
        let crc = 0xffffffff;
        for (let i = 0; i < bytes.length; i++) {
            crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
        }
        return (crc ^ 0xffffffff) >>> 0;
    }

    async function buildZipBlob(fileEntries) {
        const encoder = new TextEncoder();
        const localParts = [];
        const centralParts = [];
        let offset = 0;

        for (const entry of fileEntries) {
            const nameBytes = encoder.encode(entry.name);
            const dataBytes = new Uint8Array(await entry.blob.arrayBuffer());
            const crc = crc32(dataBytes);
            const size = dataBytes.length;

            // Local file header (30 bytes + name)
            const localHeader = new ArrayBuffer(30);
            const lv = new DataView(localHeader);
            lv.setUint32(0, 0x04034b50, true);
            lv.setUint16(4, 20, true);
            lv.setUint16(6, 0x0800, true); // UTF-8 flag
            lv.setUint16(8, 0, true);      // STORE
            lv.setUint16(10, 0, true);
            lv.setUint16(12, 0, true);
            lv.setUint32(14, crc, true);
            lv.setUint32(18, size, true);
            lv.setUint32(22, size, true);
            lv.setUint16(26, nameBytes.length, true);
            lv.setUint16(28, 0, true);

            localParts.push(new Uint8Array(localHeader), nameBytes, dataBytes);

            // Central directory header (46 bytes + name)
            const centralHeader = new ArrayBuffer(46);
            const cv = new DataView(centralHeader);
            cv.setUint32(0, 0x02014b50, true);
            cv.setUint16(4, 20, true);
            cv.setUint16(6, 20, true);
            cv.setUint16(8, 0x0800, true);
            cv.setUint16(10, 0, true);
            cv.setUint16(12, 0, true);
            cv.setUint16(14, 0, true);
            cv.setUint32(16, crc, true);
            cv.setUint32(20, size, true);
            cv.setUint32(24, size, true);
            cv.setUint16(28, nameBytes.length, true);
            cv.setUint16(30, 0, true);
            cv.setUint16(32, 0, true);
            cv.setUint16(34, 0, true);
            cv.setUint16(36, 0, true);
            cv.setUint32(38, 0, true);
            cv.setUint32(42, offset, true);

            centralParts.push(new Uint8Array(centralHeader), nameBytes);
            offset += 30 + nameBytes.length + size;
        }

        const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
        const eocd = new ArrayBuffer(22);
        const ev = new DataView(eocd);
        ev.setUint32(0, 0x06054b50, true);
        ev.setUint16(4, 0, true);
        ev.setUint16(6, 0, true);
        ev.setUint16(8, fileEntries.length, true);
        ev.setUint16(10, fileEntries.length, true);
        ev.setUint32(12, centralSize, true);
        ev.setUint32(16, offset, true);
        ev.setUint16(20, 0, true);

        return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], { type: 'application/zip' });
    }

    function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // Events
    el.preset.addEventListener('change', () => {
        if (el.preset.value !== 'custom') {
            const [w, h] = el.preset.value.split('x').map(Number);
            el.width.value = w;
            el.height.value = h;
        }
        reprocessAll();
    });

    [el.width, el.height].forEach(inp => {
        inp.addEventListener('change', () => {
            el.preset.value = 'custom';
            reprocessAll();
        });
    });

    el.padPercent.addEventListener('input', () => {
        el.padPercentVal.textContent = el.padPercent.value + '%';
    });
    el.padPercent.addEventListener('change', reprocessAll);

    el.quality.addEventListener('input', () => {
        el.qualityVal.textContent = el.quality.value + '%';
    });
    el.quality.addEventListener('change', reprocessAll);

    [el.fitMode, el.bgColor, el.format, el.prefix, el.start, el.digits, el.sep].forEach(ctrl => {
        ctrl.addEventListener(ctrl.tagName === 'INPUT' && ctrl.type === 'text' ? 'input' : 'change', reprocessAll);
    });

    document.querySelectorAll('.color-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            el.bgColor.value = chip.dataset.color;
            reprocessAll();
        });
    });

    el.btnPick.addEventListener('click', (e) => {
        e.stopPropagation();
        el.fileInput.click();
    });

    el.btnSamples.addEventListener('click', (e) => {
        e.stopPropagation();
        addSampleImages();
    });

    el.dropzone.addEventListener('click', () => el.fileInput.click());
    el.dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            el.fileInput.click();
        }
    });

    el.fileInput.addEventListener('change', () => {
        if (el.fileInput.files.length > 0) {
            handleFiles(el.fileInput.files);
            el.fileInput.value = '';
        }
    });

    ['dragenter', 'dragover'].forEach(evt => {
        el.dropzone.addEventListener(evt, e => {
            e.preventDefault();
            el.dropzone.classList.add('is-dragover');
        });
    });
    ['dragleave', 'drop'].forEach(evt => {
        el.dropzone.addEventListener(evt, e => {
            e.preventDefault();
            el.dropzone.classList.remove('is-dragover');
        });
    });
    el.dropzone.addEventListener('drop', e => {
        if (e.dataTransfer && e.dataTransfer.files.length > 0) {
            handleFiles(e.dataTransfer.files);
        }
    });

    el.grid.addEventListener('click', e => {
        const card = e.target.closest('.img-card');
        if (!card) return;
        const idx = Number(card.dataset.idx);
        const item = items[idx];
        if (!item) return;

        if (e.target.closest('.js-dl-one')) {
            downloadBlob(item.outBlob, item.newName);
            el.status.textContent = `${item.newName} を保存しました。`;
        } else if (e.target.closest('.js-move-up') && idx > 0) {
            [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
            reprocessAll();
        } else if (e.target.closest('.js-move-down') && idx < items.length - 1) {
            [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
            reprocessAll();
        } else if (e.target.closest('.js-remove')) {
            if (item.outUrl) URL.revokeObjectURL(item.outUrl);
            items.splice(idx, 1);
            reprocessAll();
        }
    });

    el.btnZip.addEventListener('click', async () => {
        if (items.length === 0) return;
        el.btnZip.disabled = true;
        el.status.textContent = 'ZIPファイルを作成中...';
        try {
            const zipBlob = await buildZipBlob(items.map(i => ({ name: i.newName, blob: i.outBlob })));
            const prefix = (el.prefix.value.trim() || 'ec-images').replace(/[\\/:*?"<>|]/g, '-');
            downloadBlob(zipBlob, `${prefix}_images.zip`);
            el.status.textContent = `${items.length}枚をまとめたZIPファイル（${formatBytes(zipBlob.size)}）をダウンロードしました。`;
        } finally {
            el.btnZip.disabled = false;
        }
    });

    el.btnClear.addEventListener('click', () => {
        items.forEach(i => { if (i.outUrl) URL.revokeObjectURL(i.outUrl); });
        items = [];
        el.status.textContent = '画像をすべてクリアしました。';
        reprocessAll();
    });

    updateControlVisibility();
})();
