(function () {
    'use strict';

    const PRESETS = {
        apparel: {
            baseCode: 'TSHIRT01',
            title: 'ベーシックコットンTシャツ',
            price: 3500,
            stock: 10,
            delimiter: '-',
            caseMode: 'upper',
            seq: false,
            axes: [
                { name: 'カラー', values: 'ブラック,BLK,0\nホワイト,WHT,0\nネイビー,NVY,0' },
                { name: 'サイズ', values: 'S,S,0\nM,M,0\nL,L,0\nXL,XL,+300' },
                { name: '', values: '' }
            ]
        },
        coffee: {
            baseCode: 'BEAN-ETH',
            title: 'エチオピア イルガチェフェ 焙煎豆',
            price: 1480,
            stock: 20,
            delimiter: '-',
            caseMode: 'upper',
            seq: false,
            axes: [
                { name: '内容量', values: '200g,200G,0\n400g,400G,+1200\n1kg,1KG,+4200' },
                { name: '挽き方', values: '豆のまま,WHOLE,0\n中細挽き（ドリップ）,DRIP,0\n極細挽き（エスプレッソ）,ESP,0' },
                { name: '', values: '' }
            ]
        },
        goods: {
            baseCode: 'MUG04',
            title: 'セラミックマグカップ',
            price: 2200,
            stock: 8,
            delimiter: '_',
            caseMode: 'upper',
            seq: true,
            axes: [
                { name: 'カラー', values: 'サンドベージュ,BEG,0\nスレートグレー,GRY,0' },
                { name: '仕上げ', values: 'マット,MAT,0\nグロス,GLS,+150' },
                { name: '包装', values: '通常包装,STD,0\nギフト箱入り,GIFT,+400' }
            ]
        }
    };

    const el = {
        baseCode: document.getElementById('base-code'),
        title: document.getElementById('product-title'),
        price: document.getElementById('base-price'),
        stock: document.getElementById('base-stock'),
        delimiter: document.getElementById('sku-delimiter'),
        caseMode: document.getElementById('sku-case'),
        seq: document.getElementById('sku-seq'),
        axes: [
            { name: document.getElementById('axis1-name'), values: document.getElementById('axis1-values') },
            { name: document.getElementById('axis2-name'), values: document.getElementById('axis2-values') },
            { name: document.getElementById('axis3-name'), values: document.getElementById('axis3-values') }
        ],
        tbody: document.getElementById('sku-tbody'),
        statTotal: document.getElementById('stat-total'),
        statActive: document.getElementById('stat-active'),
        statDupes: document.getElementById('stat-dupes'),
        statStock: document.getElementById('stat-stock'),
        status: document.getElementById('status-msg'),
        btnCsv: document.getElementById('btn-download-csv'),
        btnCopyTsv: document.getElementById('btn-copy-tsv'),
        btnCopyCsv: document.getElementById('btn-copy-csv'),
        btnReset: document.getElementById('btn-regenerate')
    };

    let rows = [];
    let activeFormat = 'generic';

    function sanitizeCode(str, fallbackIdx) {
        const cleaned = String(str || '')
            .trim()
            .replace(/[\s/\\]+/g, '-')
            .replace(/[^a-zA-Z0-9\-_]/g, '');
        if (cleaned) return cleaned;
        return 'V' + String(fallbackIdx + 1).padStart(2, '0');
    }

    function applyCase(str, mode) {
        if (mode === 'upper') return str.toUpperCase();
        if (mode === 'lower') return str.toLowerCase();
        return str;
    }

    function parseAxis(axisEl) {
        const name = axisEl.name.value.trim();
        const rawLines = axisEl.values.value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (rawLines.length === 0) return null;

        const options = rawLines.map((line, idx) => {
            const parts = line.split(',').map(p => p.trim());
            const label = parts[0] || `選択肢${idx + 1}`;
            const rawCode = parts[1] !== undefined && parts[1] !== '' ? parts[1] : sanitizeCode(label, idx);
            const delta = parts[2] ? Number(parts[2].replace(/[^\d\-+.]/g, '')) || 0 : 0;
            return { label, code: rawCode, delta };
        });
        return { name: name || 'バリエーション', options };
    }

    function cartesian(arrays) {
        return arrays.reduce(
            (acc, curr) => acc.flatMap(a => curr.map(c => [...a, c])),
            [[]]
        );
    }

    function generateRows() {
        const activeAxes = el.axes.map(parseAxis).filter(Boolean);
        const baseCode = el.baseCode.value.trim() || 'ITEM';
        const basePrice = Math.max(0, Number(el.price.value) || 0);
        const baseStock = Math.max(0, Math.floor(Number(el.stock.value) || 0));
        const delim = el.delimiter.value;
        const caseMode = el.caseMode.value;
        const useSeq = el.seq.checked;

        if (activeAxes.length === 0) {
            rows = [];
            renderTable();
            return;
        }

        const combos = cartesian(activeAxes.map(a => a.options));
        const maxRows = 300;
        const truncated = combos.length > maxRows;
        const limited = combos.slice(0, maxRows);

        rows = limited.map((combo, idx) => {
            const codeParts = [baseCode, ...combo.map(c => c.code)];
            if (useSeq) {
                codeParts.push(String(idx + 1).padStart(2, '0'));
            }
            const sku = applyCase(codeParts.filter(Boolean).join(delim), caseMode);
            const priceDelta = combo.reduce((sum, c) => sum + c.delta, 0);
            return {
                enabled: true,
                sku,
                options: combo.map((c, i) => ({ axis: activeAxes[i].name, label: c.label })),
                variantLabel: combo.map(c => c.label).join(' / '),
                price: Math.max(0, basePrice + priceDelta),
                stock: baseStock,
                note: ''
            };
        });

        if (truncated) {
            setStatus(`組み合わせが${combos.length}件のため、先頭${maxRows}件までを表示しています。`, true);
        } else {
            setStatus('', false);
        }
        renderTable();
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function renderTable() {
        if (rows.length === 0) {
            el.tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:1.25rem;">軸1に1行以上の選択肢を入力するとSKUが自動生成されます。</td></tr>';
            updateStats();
            return;
        }

        el.tbody.innerHTML = rows.map((row, idx) => `
            <tr data-row="${idx}" class="${row.enabled ? '' : 'is-disabled'}">
                <td><input type="checkbox" class="js-row-enabled" ${row.enabled ? 'checked' : ''} aria-label="行${idx + 1}を出力対象にする"></td>
                <td><input type="text" class="cell-input sku-code js-row-sku" value="${escapeHtml(row.sku)}" aria-label="SKUコード"></td>
                <td>${escapeHtml(row.variantLabel)}</td>
                <td><input type="number" min="0" step="10" class="cell-input num-sm js-row-price" value="${row.price}" aria-label="価格"></td>
                <td><input type="number" min="0" step="1" class="cell-input num-sm js-row-stock" value="${row.stock}" aria-label="在庫数"></td>
                <td><input type="text" class="cell-input js-row-note" value="${escapeHtml(row.note)}" placeholder="JAN・備考" aria-label="メモ"></td>
            </tr>
        `).join('');

        updateStats();
    }

    function updateStats() {
        const activeRows = rows.filter(r => r.enabled);
        const skuCount = new Map();
        activeRows.forEach(r => {
            const key = r.sku.trim();
            skuCount.set(key, (skuCount.get(key) || 0) + 1);
        });
        let dupes = 0;
        skuCount.forEach(v => { if (v > 1) dupes++; });
        const totalStock = activeRows.reduce((sum, r) => sum + (Number(r.stock) || 0), 0);

        el.statTotal.textContent = String(rows.length);
        el.statActive.textContent = String(activeRows.length);
        el.statDupes.textContent = dupes === 0 ? 'OK' : `重複 ${dupes}件`;
        el.statDupes.style.color = dupes === 0 ? 'var(--success)' : 'var(--danger)';
        el.statStock.textContent = totalStock.toLocaleString('ja-JP');
    }

    function csvEscape(value) {
        const s = String(value ?? '');
        if (/[",\r\n]/.test(s)) {
            return '"' + s.replace(/"/g, '""') + '"';
        }
        return s;
    }

    function buildExportMatrix(format) {
        const activeRows = rows.filter(r => r.enabled);
        const title = el.title.value.trim() || '商品名未設定';
        const handle = (el.baseCode.value.trim() || 'product').toLowerCase().replace(/[^a-z0-9\-_]+/g, '-');

        if (format === 'base') {
            const header = ['商品コード', '商品名', '種類名', '種類在庫数', '種類価格', '種類商品コード', 'メモ'];
            const body = activeRows.map(r => [
                el.baseCode.value.trim(),
                title,
                r.variantLabel,
                r.stock,
                r.price,
                r.sku,
                r.note
            ]);
            return [header, ...body];
        }

        if (format === 'shopify') {
            const ax1 = activeRows[0]?.options[0]?.axis || 'Option1';
            const ax2 = activeRows[0]?.options[1]?.axis || '';
            const ax3 = activeRows[0]?.options[2]?.axis || '';
            const header = [
                'Handle', 'Title',
                'Option1 Name', 'Option1 Value',
                'Option2 Name', 'Option2 Value',
                'Option3 Name', 'Option3 Value',
                'Variant SKU', 'Variant Price', 'Variant Inventory Qty', 'Variant Barcode'
            ];
            const body = activeRows.map((r, i) => [
                handle,
                i === 0 ? title : '',
                ax1, r.options[0]?.label || '',
                ax2, r.options[1]?.label || '',
                ax3, r.options[2]?.label || '',
                r.sku,
                r.price,
                r.stock,
                r.note
            ]);
            return [header, ...body];
        }

        // generic
        const axNames = (activeRows[0]?.options || []).map(o => o.axis);
        const header = ['親商品コード', '商品名', 'SKUコード', ...axNames, 'バリエーション表示', '価格', '在庫数', 'JAN/メモ'];
        const body = activeRows.map(r => [
            el.baseCode.value.trim(),
            title,
            r.sku,
            ...r.options.map(o => o.label),
            r.variantLabel,
            r.price,
            r.stock,
            r.note
        ]);
        return [header, ...body];
    }

    function matrixToCsv(matrix) {
        return matrix.map(row => row.map(csvEscape).join(',')).join('\r\n');
    }

    function matrixToTsv(matrix) {
        return matrix.map(row => row.map(cell => String(cell ?? '').replace(/\t|\r?\n/g, ' ')).join('\t')).join('\n');
    }

    function setStatus(msg, isWarn) {
        el.status.textContent = msg;
        el.status.classList.toggle('is-warn', !!isWarn);
    }

    function copyText(text, okMsg) {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(() => setStatus(okMsg, false)).catch(() => fallbackCopy(text, okMsg));
        } else {
            fallbackCopy(text, okMsg);
        }
    }

    function fallbackCopy(text, okMsg) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand('copy');
            setStatus(okMsg, false);
        } catch (_) {
            setStatus('コピーに失敗しました。', true);
        }
        document.body.removeChild(ta);
    }

    function loadPreset(key) {
        const p = PRESETS[key];
        if (!p) return;
        el.baseCode.value = p.baseCode;
        el.title.value = p.title;
        el.price.value = p.price;
        el.stock.value = p.stock;
        el.delimiter.value = p.delimiter;
        el.caseMode.value = p.caseMode;
        el.seq.checked = p.seq;
        p.axes.forEach((ax, i) => {
            el.axes[i].name.value = ax.name;
            el.axes[i].values.value = ax.values;
        });
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.preset === key);
        });
        generateRows();
    }

    // Events
    [el.baseCode, el.title, el.price, el.stock, el.delimiter, el.caseMode, el.seq].forEach(input => {
        input.addEventListener(input.tagName === 'SELECT' || input.type === 'checkbox' ? 'change' : 'input', generateRows);
    });
    el.axes.forEach(ax => {
        ax.name.addEventListener('input', generateRows);
        ax.values.addEventListener('input', generateRows);
    });

    el.tbody.addEventListener('input', event => {
        const tr = event.target.closest('tr');
        if (!tr) return;
        const idx = Number(tr.dataset.row);
        const row = rows[idx];
        if (!row) return;
        if (event.target.classList.contains('js-row-sku')) row.sku = event.target.value;
        if (event.target.classList.contains('js-row-price')) row.price = Math.max(0, Number(event.target.value) || 0);
        if (event.target.classList.contains('js-row-stock')) row.stock = Math.max(0, Math.floor(Number(event.target.value) || 0));
        if (event.target.classList.contains('js-row-note')) row.note = event.target.value;
        updateStats();
    });

    el.tbody.addEventListener('change', event => {
        if (!event.target.classList.contains('js-row-enabled')) return;
        const tr = event.target.closest('tr');
        const idx = Number(tr.dataset.row);
        rows[idx].enabled = event.target.checked;
        tr.classList.toggle('is-disabled', !rows[idx].enabled);
        updateStats();
    });

    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => loadPreset(btn.dataset.preset));
    });

    document.querySelectorAll('.format-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            activeFormat = tab.dataset.format;
            document.querySelectorAll('.format-tab').forEach(t => {
                const isAct = t === tab;
                t.classList.toggle('active', isAct);
                t.setAttribute('aria-selected', isAct ? 'true' : 'false');
            });
            setStatus(`出力形式を「${tab.textContent}」に切り替えました。`, false);
        });
    });

    el.btnCsv.addEventListener('click', () => {
        const activeRows = rows.filter(r => r.enabled);
        if (activeRows.length === 0) {
            setStatus('出力対象のSKUがありません。', true);
            return;
        }
        const csv = '\uFEFF' + matrixToCsv(buildExportMatrix(activeFormat));
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const prefix = (el.baseCode.value.trim() || 'sku').replace(/[^a-zA-Z0-9\-_]/g, '');
        a.href = url;
        a.download = `${prefix}_${activeFormat}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        setStatus(`${activeRows.length}件のSKUをCSVでダウンロードしました（${activeFormat}形式）。`, false);
    });

    el.btnCopyTsv.addEventListener('click', () => {
        const activeRows = rows.filter(r => r.enabled);
        if (activeRows.length === 0) {
            setStatus('コピー対象のSKUがありません。', true);
            return;
        }
        const tsv = matrixToTsv(buildExportMatrix(activeFormat));
        copyText(tsv, `${activeRows.length}件をTSV形式でコピーしました（GoogleスプレッドシートやExcelにそのまま貼り付けできます）。`);
    });

    el.btnCopyCsv.addEventListener('click', () => {
        const activeRows = rows.filter(r => r.enabled);
        if (activeRows.length === 0) {
            setStatus('コピー対象のSKUがありません。', true);
            return;
        }
        const csv = matrixToCsv(buildExportMatrix(activeFormat));
        copyText(csv, `${activeRows.length}件をCSV形式でコピーしました。`);
    });

    el.btnReset.addEventListener('click', () => {
        generateRows();
        setStatus('現在の設定からSKU一覧を再生成しました。', false);
    });

    loadPreset('apparel');
})();
