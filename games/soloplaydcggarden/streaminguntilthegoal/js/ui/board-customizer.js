(function (global) {
    'use strict';

    function compressImageFile(file, maxWidth, maxHeight, quality) {
        return new Promise((resolve, reject) => {
            if (!file || !file.type || !file.type.startsWith('image/')) {
                reject(new Error('画像ファイル（PNG / JPG / WebP など）を選択してください。'));
                return;
            }
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('画像ファイルの読み込みに失敗しました。'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('画像の解析に失敗しました。別のファイルをお試しください。'));
                img.onload = () => {
                    let targetW = img.naturalWidth || img.width;
                    let targetH = img.naturalHeight || img.height;
                    if (targetW > maxWidth || targetH > maxHeight) {
                        const scale = Math.min(maxWidth / targetW, maxHeight / targetH);
                        targetW = Math.max(1, Math.round(targetW * scale));
                        targetH = Math.max(1, Math.round(targetH * scale));
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = targetW;
                    canvas.height = targetH;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) {
                        reject(new Error('Canvas の初期化に失敗しました。'));
                        return;
                    }
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(0, 0, targetW, targetH);
                    ctx.drawImage(img, 0, 0, targetW, targetH);

                    try {
                        const dataUrl = canvas.toDataURL('image/jpeg', quality);
                        resolve(dataUrl);
                    } catch (e) {
                        reject(new Error('画像の変換に失敗しました。'));
                    }
                };
                img.src = String(reader.result || '');
            };
            reader.readAsDataURL(file);
        });
    }

    function estimateKb(str) {
        if (!str) return 0;
        return Math.max(1, Math.round((str.length * 2) / 1024));
    }

    function buildPlaymatInlineStyle(theme) {
        if (!theme || !theme.playmatDataUrl) return '';
        const dim = Math.max(0, Math.min(85, Number(theme.playmatDim) || 48)) / 100;
        const fit = theme.playmatFit === 'contain' ? 'contain' : 'cover';
        const safeUrl = theme.playmatDataUrl.replace(/"/g, '%22');
        return `--playmat-bg: url("${safeUrl}"); --playmat-dim: ${dim}; --playmat-fit: ${fit};`;
    }

    function buildSleeveInlineStyle(theme) {
        if (!theme || !theme.sleeveDataUrl) return '';
        const fit = theme.sleeveFit === 'contain' ? 'contain' : 'cover';
        const safeUrl = theme.sleeveDataUrl.replace(/"/g, '%22');
        return `--sleeve-bg: url("${safeUrl}"); --sleeve-fit: ${fit};`;
    }

    class BoardCustomizerPanel {
        constructor(dataStore, onChanged, showToast) {
            this.dataStore = dataStore;
            this.onChanged = onChanged;
            this.showToast = showToast;
        }

        render(container) {
            const esc = global.STG.uiIcons.esc;
            const theme = this.dataStore.getBoardTheme();
            const playmatStyle = buildPlaymatInlineStyle(theme);
            const sleeveStyle = buildSleeveInlineStyle(theme);
            const hasPlaymat = Boolean(theme.playmatDataUrl);
            const hasSleeve = Boolean(theme.sleeveDataUrl);
            const totalKb = estimateKb(theme.playmatDataUrl) + estimateKb(theme.sleeveDataUrl);

            container.innerHTML = `
                <div class="section-header-bar">
                    <div>
                        <h2 id="customize-heading" class="page-heading">プレイマット・スリーブ設定</h2>
                        <p class="muted-text" style="margin:0.25rem 0 0;">
                            お好みの画像をアップロードして、ゲーム盤面のプレイマットと山札のスリーブデザインを変更できます。
                        </p>
                    </div>
                    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
                        <button type="button" class="btn btn-danger btn-sm" data-cust="reset-all">すべて初期デザインへ戻す</button>
                        <button type="button" class="btn btn-primary" data-nav="back">盤面・前の画面へ戻る</button>
                    </div>
                </div>

                <div class="dev-warning-box" style="background:rgba(56,189,248,0.1);border-color:rgba(56,189,248,0.4);color:#bae6fd;">
                    保存先について：アップロードした画像は外部サーバーへ送信されず、お使いのブラウザの <strong>localStorage</strong> にのみ保存されます（現在使用量：約 ${totalKb} KB）。保存容量を抑えるため、自動で適正サイズにリサイズ・圧縮されます。
                </div>

                <div class="customize-grid">
                    <!-- Playmat Section -->
                    <section class="panel">
                        <div class="panel-header">
                            <h3 class="panel-title">プレイマット（盤面背景）</h3>
                            <span class="version-pill">${hasPlaymat ? `カスタム適用中 (${estimateKb(theme.playmatDataUrl)} KB)` : 'デフォルト'}</span>
                        </div>

                        <div class="custom-playmat-preview ${hasPlaymat ? 'has-custom-image' : ''}" style="${esc(playmatStyle)}">
                            <div class="playmat-preview-overlay">
                                <div class="preview-zone-box">TALENT</div>
                                <div class="preview-zone-box wide">MISSION / EVENT</div>
                                <div class="preview-zone-box">DECK</div>
                                <div class="preview-zone-box full">HAND ZONE（カードの視認性プレビュー）</div>
                            </div>
                        </div>

                        <div class="form-field" style="margin-top:1rem;">
                            <label class="btn btn-primary" style="width:100%;cursor:pointer;">
                                プレイマット画像をアップロード（推奨 16:9 横長）
                                <input type="file" accept="image/*" data-cust-upload="playmat" style="display:none;">
                            </label>
                        </div>

                        <div class="form-field">
                            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;">
                                <label class="form-label" for="cust-playmat-dim" style="margin:0;">カードの読みやすさ調整（暗さオーバーレイ）</label>
                                <span id="cust-dim-val" class="version-pill">${theme.playmatDim}%</span>
                            </div>
                            <input type="range" id="cust-playmat-dim" min="0" max="85" step="5" value="${theme.playmatDim}" style="width:100%;">
                        </div>

                        <div class="form-field">
                            <label class="form-label" for="cust-playmat-fit">画像のフィット方法</label>
                            <select id="cust-playmat-fit" class="form-control">
                                <option value="cover" ${theme.playmatFit === 'cover' ? 'selected' : ''}>盤面いっぱいに表示（切り抜きあり / 推奨）</option>
                                <option value="contain" ${theme.playmatFit === 'contain' ? 'selected' : ''}>画像全体を表示（余白あり）</option>
                            </select>
                        </div>

                        <button type="button" class="btn btn-ghost btn-sm" data-cust="reset-playmat" ${hasPlaymat ? '' : 'disabled'}>プレイマットを初期デザインに戻す</button>
                    </section>

                    <!-- Card Sleeve Section -->
                    <section class="panel">
                        <div class="panel-header">
                            <h3 class="panel-title">カードスリーブ（山札の裏面）</h3>
                            <span class="version-pill">${hasSleeve ? `カスタム適用中 (${estimateKb(theme.sleeveDataUrl)} KB)` : 'デフォルト'}</span>
                        </div>

                        <div class="custom-sleeve-preview-stage">
                            <div class="deck-pile-visual">
                                <div class="deck-stack depth-3">
                                    <div class="deck-stack-layer layer-3"></div>
                                    <div class="deck-stack-layer layer-2"></div>
                                    <div class="deck-stack-layer layer-1"></div>
                                    <div class="sleeve-card ${hasSleeve ? 'has-custom-image' : ''}" style="${esc(sleeveStyle)}">
                                        <div class="sleeve-default-emblem">
                                            <span class="sleeve-emblem-ring"></span>
                                            <span class="sleeve-emblem-text">STREAM<br>DECK</span>
                                        </div>
                                    </div>
                                </div>
                                <div class="muted-text" style="font-size:0.78rem;margin-top:0.7rem;">山札スタック表示プレビュー</div>
                            </div>
                        </div>

                        <div class="form-field" style="margin-top:1rem;">
                            <label class="btn btn-primary" style="width:100%;cursor:pointer;">
                                スリーブ画像をアップロード（推奨 5:7 縦長）
                                <input type="file" accept="image/*" data-cust-upload="sleeve" style="display:none;">
                            </label>
                        </div>

                        <div class="form-field">
                            <label class="form-label" for="cust-sleeve-fit">画像のフィット方法</label>
                            <select id="cust-sleeve-fit" class="form-control">
                                <option value="cover" ${theme.sleeveFit === 'cover' ? 'selected' : ''}>カード枠いっぱいに表示（切り抜きあり / 推奨）</option>
                                <option value="contain" ${theme.sleeveFit === 'contain' ? 'selected' : ''}>画像全体を表示（余白あり）</option>
                            </select>
                        </div>

                        <button type="button" class="btn btn-ghost btn-sm" data-cust="reset-sleeve" ${hasSleeve ? '' : 'disabled'}>スリーブを初期デザインに戻す</button>
                    </section>
                </div>
            `;

            this._bindEvents(container);
        }

        async _handleUpload(kind, file, container) {
            if (!file) return;
            const attempts =
                kind === 'playmat'
                    ? [
                          { w: 1280, h: 720, q: 0.78 },
                          { w: 960, h: 540, q: 0.65 },
                          { w: 720, h: 405, q: 0.55 }
                      ]
                    : [
                          { w: 360, h: 504, q: 0.82 },
                          { w: 280, h: 392, q: 0.68 }
                      ];

            let lastError = '画像の保存に失敗しました。';
            for (const opt of attempts) {
                try {
                    const dataUrl = await compressImageFile(file, opt.w, opt.h, opt.q);
                    const patch = kind === 'playmat' ? { playmatDataUrl: dataUrl } : { sleeveDataUrl: dataUrl };
                    const saved = this.dataStore.saveBoardTheme(patch);
                    if (saved.ok) {
                        this.onChanged();
                        this.render(container);
                        this.showToast(
                            kind === 'playmat'
                                ? 'プレイマット画像を適用してローカル保存しました。'
                                : 'スリーブ画像を適用してローカル保存しました。',
                            'success'
                        );
                        return;
                    }
                    lastError = saved.error || lastError;
                } catch (err) {
                    this.showToast(err.message || '画像の読み込みに失敗しました。', 'error');
                    return;
                }
            }
            this.showToast(lastError, 'error');
        }

        _bindEvents(container) {
            container.querySelectorAll('[data-cust-upload]').forEach((input) => {
                input.addEventListener('change', () => {
                    const file = input.files && input.files[0];
                    if (file) {
                        this._handleUpload(input.dataset.custUpload, file, container);
                    }
                });
            });

            const dimSlider = container.querySelector('#cust-playmat-dim');
            if (dimSlider) {
                dimSlider.addEventListener('input', () => {
                    const val = Number(dimSlider.value) || 0;
                    const badge = container.querySelector('#cust-dim-val');
                    if (badge) badge.textContent = `${val}%`;
                    const preview = container.querySelector('.custom-playmat-preview');
                    if (preview) preview.style.setProperty('--playmat-dim', String(val / 100));
                });
                dimSlider.addEventListener('change', () => {
                    this.dataStore.saveBoardTheme({ playmatDim: Number(dimSlider.value) || 0 });
                    this.onChanged();
                });
            }

            const playmatFit = container.querySelector('#cust-playmat-fit');
            if (playmatFit) {
                playmatFit.addEventListener('change', () => {
                    this.dataStore.saveBoardTheme({ playmatFit: playmatFit.value });
                    this.onChanged();
                    this.render(container);
                });
            }

            const sleeveFit = container.querySelector('#cust-sleeve-fit');
            if (sleeveFit) {
                sleeveFit.addEventListener('change', () => {
                    this.dataStore.saveBoardTheme({ sleeveFit: sleeveFit.value });
                    this.onChanged();
                    this.render(container);
                });
            }

            const resetPlaymat = container.querySelector('[data-cust="reset-playmat"]');
            if (resetPlaymat) {
                resetPlaymat.addEventListener('click', () => {
                    this.dataStore.resetBoardTheme('playmat');
                    this.onChanged();
                    this.render(container);
                    this.showToast('プレイマットを初期デザインに戻しました。', 'success');
                });
            }

            const resetSleeve = container.querySelector('[data-cust="reset-sleeve"]');
            if (resetSleeve) {
                resetSleeve.addEventListener('click', () => {
                    this.dataStore.resetBoardTheme('sleeve');
                    this.onChanged();
                    this.render(container);
                    this.showToast('スリーブを初期デザインに戻しました。', 'success');
                });
            }

            const resetAll = container.querySelector('[data-cust="reset-all"]');
            if (resetAll) {
                resetAll.addEventListener('click', () => {
                    this.dataStore.resetBoardTheme('all');
                    this.onChanged();
                    this.render(container);
                    this.showToast('プレイマットとスリーブを初期デザインに戻しました。', 'success');
                });
            }
        }
    }

    global.STG = global.STG || {};
    global.STG.boardThemeHelpers = {
        buildPlaymatInlineStyle,
        buildSleeveInlineStyle
    };
    global.STG.BoardCustomizerPanel = BoardCustomizerPanel;
})(window);
