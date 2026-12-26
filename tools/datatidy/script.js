(function () {
    'use strict';

    // --- Tab switching ---
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.tab;
            document.querySelectorAll('.tab-btn').forEach(b => {
                b.classList.toggle('active', b === btn);
                b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
            });
            document.querySelectorAll('.tab-panel').forEach(p => {
                p.classList.toggle('hidden', p.id !== `panel-${target}`);
            });
        });
    });

    function copyText(text, msgEl, okMsg) {
        if (!text) {
            msgEl.classList.add('is-error');
            msgEl.textContent = 'コピー対象が空です。';
            return;
        }
        msgEl.classList.remove('is-error');
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(() => {
                msgEl.textContent = okMsg;
            });
        } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            msgEl.textContent = okMsg;
        }
    }

    function downloadFile(content, filename, mime) {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // --- Tab 1: Text Processing & Stats ---
    const textInput = document.getElementById('text-input');
    const textOutput = document.getElementById('text-output');
    const textStatus = document.getElementById('text-status');

    function updateTextStats() {
        const val = textInput.value;
        const chars = Array.from(val).length;
        const noSpace = Array.from(val.replace(/\s/g, '')).length;
        const lines = val === '' ? 0 : val.split(/\r?\n/).length;
        const nonEmptyLines = val === '' ? 0 : val.split(/\r?\n/).filter(l => l.trim() !== '').length;
        const words = val.trim() === '' ? 0 : val.trim().split(/\s+/).length;
        const bytes = new TextEncoder().encode(val).length;

        document.getElementById('stat-chars').textContent = chars.toLocaleString('ja-JP');
        document.getElementById('stat-nospace').textContent = noSpace.toLocaleString('ja-JP');
        document.getElementById('stat-lines').textContent = lines.toLocaleString('ja-JP');
        document.getElementById('stat-nonempty').textContent = nonEmptyLines.toLocaleString('ja-JP');
        document.getElementById('stat-words').textContent = words.toLocaleString('ja-JP');
        document.getElementById('stat-bytes').textContent = bytes.toLocaleString('ja-JP');
    }

    textInput.addEventListener('input', updateTextStats);

    function applyTextTransform(fn, label) {
        const result = fn(textInput.value);
        textOutput.value = result;
        textStatus.classList.remove('is-error');
        textStatus.textContent = `「${label}」を出力欄に反映しました。`;
    }

    document.getElementById('btn-trim').addEventListener('click', () => {
        applyTextTransform(v => v.split(/\r?\n/).map(l => l.trim()).join('\n'), '各行の前後空白を削除');
    });

    document.getElementById('btn-no-empty').addEventListener('click', () => {
        applyTextTransform(v => v.split(/\r?\n/).filter(l => l.trim() !== '').join('\n'), '空行を削除');
    });

    document.getElementById('btn-dedupe').addEventListener('click', () => {
        applyTextTransform(v => {
            const seen = new Set();
            return v.split(/\r?\n/).filter(l => {
                if (seen.has(l)) return false;
                seen.add(l);
                return true;
            }).join('\n');
        }, '重複行を削除');
    });

    document.getElementById('btn-sort').addEventListener('click', () => {
        applyTextTransform(v => v.split(/\r?\n/).sort((a, b) => a.localeCompare(b, 'ja')).join('\n'), '昇順ソート');
    });

    document.getElementById('btn-halfwidth').addEventListener('click', () => {
        applyTextTransform(
            v => v.replace(/[Ａ-Ｚａ-ｚ０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' '),
            '全角英数・空白を半角化'
        );
    });

    document.getElementById('btn-join-comma').addEventListener('click', () => {
        applyTextTransform(v => v.split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(', '), 'カンマ区切りに変換');
    });

    document.getElementById('btn-replace').addEventListener('click', () => {
        const find = document.getElementById('replace-find').value;
        const repl = document.getElementById('replace-with').value;
        if (!find) {
            textStatus.classList.add('is-error');
            textStatus.textContent = '検索文字列を入力してください。';
            return;
        }
        applyTextTransform(v => v.split(find).join(repl), `一括置換（${find} → ${repl}）`);
    });

    document.getElementById('btn-copy-text').addEventListener('click', () => {
        copyText(textOutput.value, textStatus, '整形後テキストをコピーしました。');
    });

    document.getElementById('btn-use-output').addEventListener('click', () => {
        if (!textOutput.value) return;
        textInput.value = textOutput.value;
        updateTextStats();
        textStatus.classList.remove('is-error');
        textStatus.textContent = '出力内容を入力欄に戻しました（続けて別の加工を行えます）。';
    });

    // --- Tab 2: CSV <-> JSON Converter & Validator ---
    const dataInput = document.getElementById('data-input');
    const dataOutput = document.getElementById('data-output');
    const dataStatus = document.getElementById('data-status');
    const checkSummary = document.getElementById('check-summary');
    const previewWrap = document.getElementById('preview-table-wrap');

    const SAMPLE_CSV = [
        '商品コード,商品名,カテゴリ,単価,在庫数',
        'P-001,スタンダード計算機,ツール,40000,5',
        'P-002,"診断ツール, 選択式",ツール,40000,3',
        'P-003,業務効率化ツール,業務,40000,8',
        'P-004,オーダーメイド設計,カスタム,60000,'
    ].join('\n');

    function parseCSV(text) {
        const rows = [];
        let row = [];
        let field = '';
        let inQuotes = false;

        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            const next = text[i + 1];
            if (inQuotes) {
                if (ch === '"' && next === '"') {
                    field += '"';
                    i++;
                } else if (ch === '"') {
                    inQuotes = false;
                } else {
                    field += ch;
                }
            } else {
                if (ch === '"') {
                    inQuotes = true;
                } else if (ch === ',') {
                    row.push(field);
                    field = '';
                } else if (ch === '\r' && next === '\n') {
                    row.push(field);
                    rows.push(row);
                    row = [];
                    field = '';
                    i++;
                } else if (ch === '\n' || ch === '\r') {
                    row.push(field);
                    rows.push(row);
                    row = [];
                    field = '';
                } else {
                    field += ch;
                }
            }
        }
        if (field.length > 0 || row.length > 0) {
            row.push(field);
            rows.push(row);
        }
        return rows.filter(r => r.some(cell => cell.trim() !== ''));
    }

    function escapeCsvCell(val) {
        const str = val === null || val === undefined ? '' : String(val);
        if (/[",\r\n]/.test(str)) {
            return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
    }

    function escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function renderPreviewTable(headers, records) {
        if (!headers.length) {
            previewWrap.innerHTML = '';
            return;
        }
        const maxRows = records.slice(0, 10);
        const headHtml = headers.map(h => `<th>${escapeHtml(h)}</th>`).join('');
        const bodyHtml = maxRows.map(rec => `<tr>${headers.map(h => `<td>${escapeHtml(rec[h] ?? '')}</td>`).join('')}</tr>`).join('');
        previewWrap.innerHTML = `<table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`;
    }

    function convertCsvToJson() {
        const raw = dataInput.value.trim();
        if (!raw) {
            dataStatus.classList.add('is-error');
            dataStatus.textContent = 'CSVデータを入力してください。';
            return;
        }
        const rows = parseCSV(raw);
        if (rows.length < 2) {
            dataStatus.classList.add('is-error');
            dataStatus.textContent = 'ヘッダー行＋1行以上のデータが必要です。';
            return;
        }
        const headers = rows[0].map((h, i) => h.trim() || `col_${i + 1}`);
        let emptyCells = 0;
        let mismatchRows = 0;

        const records = rows.slice(1).map(r => {
            if (r.length !== headers.length) mismatchRows++;
            const obj = {};
            headers.forEach((h, i) => {
                const val = r[i] !== undefined ? r[i].trim() : '';
                if (val === '') emptyCells++;
                obj[h] = val;
            });
            return obj;
        });

        dataOutput.value = JSON.stringify(records, null, 2);
        dataStatus.classList.remove('is-error');
        dataStatus.textContent = `CSV → JSON 変換完了（${records.length}件）。`;

        const hasWarn = emptyCells > 0 || mismatchRows > 0;
        checkSummary.className = 'check-summary' + (hasWarn ? ' has-warn' : '');
        checkSummary.textContent = `データ簡易チェック：${records.length}行 × ${headers.length}列 ／ 空セル ${emptyCells}件 ／ 列数不一致行 ${mismatchRows}件`;
        renderPreviewTable(headers, records);
    }

    function convertJsonToCsv() {
        const raw = dataInput.value.trim();
        if (!raw) {
            dataStatus.classList.add('is-error');
            dataStatus.textContent = 'JSON配列を入力してください。';
            return;
        }
        try {
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed) || parsed.length === 0 || typeof parsed[0] !== 'object' || parsed[0] === null) {
                throw new Error('オブジェクトのJSON配列（例: [{"name":"A"}]）を入力してください。');
            }
            const headerSet = new Set();
            parsed.forEach(item => Object.keys(item || {}).forEach(k => headerSet.add(k)));
            const headers = Array.from(headerSet);

            const csvLines = [
                headers.map(escapeCsvCell).join(','),
                ...parsed.map(item => headers.map(h => escapeCsvCell(item ? item[h] : '')).join(','))
            ];
            dataOutput.value = csvLines.join('\n');
            dataStatus.classList.remove('is-error');
            dataStatus.textContent = `JSON → CSV 変換完了（${parsed.length}件）。`;
            checkSummary.className = 'check-summary';
            checkSummary.textContent = `データ簡易チェック：${parsed.length}行 × ${headers.length}列をCSV出力しました。`;
            renderPreviewTable(headers, parsed);
        } catch (err) {
            dataStatus.classList.add('is-error');
            dataStatus.textContent = `JSON解析エラー：${err.message}`;
        }
    }

    function formatJsonOnly() {
        const raw = dataInput.value.trim();
        if (!raw) return;
        try {
            const parsed = JSON.parse(raw);
            dataOutput.value = JSON.stringify(parsed, null, 2);
            dataStatus.classList.remove('is-error');
            dataStatus.textContent = 'JSON構文は正常です（インデント整形しました）。';
        } catch (err) {
            dataStatus.classList.add('is-error');
            dataStatus.textContent = `JSON構文エラー：${err.message}`;
        }
    }

    document.getElementById('btn-load-sample').addEventListener('click', () => {
        dataInput.value = SAMPLE_CSV;
        convertCsvToJson();
    });
    document.getElementById('btn-csv-to-json').addEventListener('click', convertCsvToJson);
    document.getElementById('btn-json-to-csv').addEventListener('click', convertJsonToCsv);
    document.getElementById('btn-pretty-json').addEventListener('click', formatJsonOnly);
    document.getElementById('btn-copy-data').addEventListener('click', () => {
        copyText(dataOutput.value, dataStatus, '変換結果をコピーしました。');
    });
    document.getElementById('btn-download-json').addEventListener('click', () => {
        if (!dataOutput.value) return;
        downloadFile(dataOutput.value, 'datatidy-output.json', 'application/json;charset=utf-8');
    });
    document.getElementById('btn-download-csv').addEventListener('click', () => {
        if (!dataOutput.value) return;
        downloadFile('\uFEFF' + dataOutput.value, 'datatidy-output.csv', 'text/csv;charset=utf-8');
    });

    // Initial sample
    textInput.value = '  りんご  \nみかん\n\nりんご\nバナナ　１２３';
    updateTextStats();
    dataInput.value = SAMPLE_CSV;
    convertCsvToJson();
})();
