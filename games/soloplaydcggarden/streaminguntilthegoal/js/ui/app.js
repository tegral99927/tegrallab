(function (global) {
    'use strict';

    class StreamingGameApp {
        constructor() {
            this.dataStore = new global.STG.dataStore.DataStore();
            this.engine = null;
            this.currentView = 'title';
            this.previousView = 'title';

            // Setup state
            this.setupModeId = 'standard';
            this.setupTalentId = null;
            this.setupForcedTalentId = '';
            this.setupMissionId = '';
            this.setupSeed = '';

            // Active game UI state
            this.selectedHandUid = null;
            this.previewBonusMode = false;
            this.actionLock = false;

            // Inter-season UI state
            this.interChoiceType = 'continue';
            this.interUnlockTalentId = '';
            this.interNextTalentId = '';
            this.interForcedMissionId = '';

            // Result state
            this.lastRecordedResult = null;
            this.lastRunOptions = null;

            // Sub-views state
            this.catalogTab = 'action';
            this.historyFilter = 'all';

            this.devPanel = new global.STG.DevSettingsPanel(
                this.dataStore,
                () => this.syncTopbarFlags(),
                (msg, type) => this.showToast(msg, type)
            );

            this.boardCustomizer = new global.STG.BoardCustomizerPanel(
                this.dataStore,
                () => {},
                (msg, type) => this.showToast(msg, type)
            );
        }

        async init() {
            await this.dataStore.init('./data');
            const bundle = this.dataStore.getActiveBundle();
            this.setupTalentId = bundle.talents[0] ? bundle.talents[0].id : null;
            this.syncTopbarFlags();
            this.bindGlobalChrome();
            if (window.location.hash === '#customize') {
                this.previousView = 'title';
                this.showView('customize');
            } else {
                this.showView('title');
            }
        }

        syncTopbarFlags() {
            const bundle = this.dataStore.getActiveBundle();
            const verEl = document.getElementById('topbar-version');
            if (verEl) verEl.textContent = `v${bundle.config.version}`;

            const customFlag = document.getElementById('topbar-custom-flag');
            if (customFlag) {
                customFlag.hidden = !this.dataStore.isDataCustomized();
            }

            const saveExitBtn = document.getElementById('btn-top-save-exit');
            if (saveExitBtn) {
                const inRun =
                    (this.currentView === 'game' || this.currentView === 'inter-season') &&
                    this.engine &&
                    this.engine.state &&
                    this.engine.state.phase !== 'finished';
                saveExitBtn.hidden = !inRun;
            }
        }

        bindGlobalChrome() {
            document.getElementById('btn-brand-home').addEventListener('click', () => {
                if (this.engine && this.engine.state && this.engine.state.phase !== 'finished') {
                    this.dataStore.saveGameState(this.engine.serialize());
                    this.showToast('進行中のデータを途中保存しました。', 'success');
                }
                this.showView('title');
            });

            const gardenLink = document.getElementById('link-top-garden');
            if (gardenLink) {
                gardenLink.addEventListener('click', () => {
                    if (this.engine && this.engine.state && this.engine.state.phase !== 'finished') {
                        this.dataStore.saveGameState(this.engine.serialize());
                    }
                });
            }

            document.getElementById('btn-top-customize').addEventListener('click', () => {
                if (this.currentView === 'customize') {
                    this.showView(this.previousView || 'title');
                } else {
                    this.previousView = this.currentView;
                    this.showView('customize');
                }
            });

            document.getElementById('btn-top-catalog').addEventListener('click', () => {
                if (this.currentView === 'catalog') {
                    this.showView(this.previousView || 'title');
                } else {
                    this.previousView = this.currentView;
                    this.showView('catalog');
                }
            });

            document.getElementById('btn-top-howto').addEventListener('click', () => {
                if (this.currentView === 'howto') {
                    this.showView(this.previousView || 'title');
                } else {
                    this.previousView = this.currentView;
                    this.showView('howto');
                }
            });

            document.getElementById('btn-top-save-exit').addEventListener('click', () => {
                if (this.engine && this.engine.state && this.engine.state.phase !== 'finished') {
                    this.dataStore.saveGameState(this.engine.serialize());
                    this.showToast('プレイ状態を保存しました。いつでも続きから再開できます。', 'success');
                }
                this.showView('title');
            });

            // Delegated nav buttons inside views
            document.getElementById('app-root').addEventListener('click', (e) => {
                const navBtn = e.target.closest('[data-nav]');
                if (navBtn) {
                    if (navBtn.tagName === 'A') {
                        e.preventDefault();
                    }
                    const target = navBtn.dataset.nav;
                    if (target === 'back') {
                        this.showView(this.previousView || 'title');
                    } else {
                        this.previousView = this.currentView;
                        this.showView(target);
                    }
                }
            });
        }

        showToast(message, type) {
            const container = document.getElementById('toast-container');
            if (!container) return;
            const toast = document.createElement('div');
            toast.className = `toast ${type ? `toast-${type}` : ''}`;
            toast.textContent = message;
            container.appendChild(toast);
            setTimeout(() => {
                toast.remove();
            }, 3200);
        }

        showView(viewName) {
            this.currentView = viewName;
            const views = [
                'title',
                'setup',
                'game',
                'inter-season',
                'result',
                'catalog',
                'howto',
                'history',
                'customize',
                'dev'
            ];
            views.forEach((name) => {
                const el = document.getElementById(`view-${name}`);
                if (!el) return;
                el.hidden = name !== viewName;
                el.classList.toggle('is-active', name === viewName);
            });

            this.syncTopbarFlags();

            if (viewName === 'title') this.renderTitleView();
            else if (viewName === 'setup') this.renderSetupView();
            else if (viewName === 'game') this.renderGameView();
            else if (viewName === 'inter-season') this.renderInterSeasonView();
            else if (viewName === 'result') this.renderResultView();
            else if (viewName === 'catalog') this.renderCatalogView();
            else if (viewName === 'howto') this.renderHowToView();
            else if (viewName === 'history') this.renderHistoryView();
            else if (viewName === 'customize') {
                this.boardCustomizer.render(document.getElementById('view-customize'));
            } else if (viewName === 'dev') {
                this.devPanel.open(document.getElementById('view-dev'));
            }

            window.scrollTo({ top: 0, behavior: 'auto' });
        }

        /* ==================================================================
           View: Title Screen
           ================================================================== */
        renderTitleView() {
            const esc = global.STG.uiIcons.esc;
            const bundle = this.dataStore.getActiveBundle();
            const modes = bundle.config.modes;
            const highScores = this.dataStore.getHighScores();
            const saved = this.dataStore.loadSavedGameState();

            const resumeHtml = saved
                ? `
                <div class="resume-banner">
                    <div>
                        <strong>途中保存された配信データがあります</strong>
                        <div class="muted-text" style="font-size:0.84rem;">
                            モード：${esc((modes[saved.state.state.modeId] && modes[saved.state.state.modeId].fullName) || saved.state.state.modeId)}
                            ／ シーズン ${saved.state.state.currentSeason}/${saved.state.state.totalSeasons}
                            ／ ターン ${saved.state.state.turn}/${saved.state.state.maxTurns}
                            （シード：${esc(saved.state.state.seed)}）
                        </div>
                    </div>
                    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary" data-title-action="resume">続きから再開する</button>
                        <button type="button" class="btn btn-ghost btn-sm" data-title-action="discard-save">セーブ破棄</button>
                    </div>
                </div>`
                : '';

            const modeOrder = ['quick', 'standard', 'three_season'];
            const modeCardsHtml = modeOrder
                .map((mKey) => {
                    const m = modes[mKey];
                    const deckDef = bundle.decks[m.deckKey];
                    const deckCount = deckDef
                        ? deckDef.cards.reduce((sum, c) => sum + (Number(c.count) || 0), 0)
                        : m.deckSize;
                    const hs = highScores[mKey];
                    const hsLine = hs
                        ? `通常ハイスコア：<strong>${hs.totalScore}点</strong>（${esc(hs.talentName)}）`
                        : '通常ハイスコア：まだ記録なし';
                    return `
                        <article class="mode-card">
                            <span class="mode-card-tag">${esc(mKey.toUpperCase())}</span>
                            <h3 class="mode-card-title">${esc(m.fullName)}</h3>
                            <p class="mode-card-desc">${esc(m.description)}</p>
                            <div class="mode-specs">
                                <div class="mode-spec-item"><span class="muted-text">デッキ</span><strong>${deckCount}枚</strong></div>
                                <div class="mode-spec-item"><span class="muted-text">最大ターン</span><strong>${m.maxTurns}T</strong></div>
                                <div class="mode-spec-item"><span class="muted-text">シーズン</span><strong>${m.seasons}回${m.seasons > 1 ? `(${m.requiredWins}勝)` : ''}</strong></div>
                                <div class="mode-spec-item"><span class="muted-text">目安時間</span><strong>${esc(m.playtime)}</strong></div>
                            </div>
                            <div class="mode-highscore-line">${hsLine}</div>
                            <button type="button" class="btn btn-primary" data-select-mode="${esc(mKey)}">${esc(m.name)}で開始する</button>
                        </article>`;
                })
                .join('');

            const boardTheme = this.dataStore.getBoardTheme();
            const playmatStatus = boardTheme.playmatDataUrl ? 'カスタム適用中' : '初期デザイン';
            const sleeveStatus = boardTheme.sleeveDataUrl ? 'カスタム適用中' : '初期デザイン';

            const container = document.getElementById('view-title');
            container.innerHTML = `
                <div class="title-hero">
                    <div class="title-kicker">
                        <span class="title-en">STREAMING UNTIL THE GOAL!</span>
                        <span class="proto-pill">テスト作成中</span>
                        <span class="version-pill">v${esc(bundle.config.version)}</span>
                    </div>
                    <h1 id="title-heading" class="title-main">目標達成まで配信中!</h1>
                    <p class="title-desc">
                        ライバーとして配信・企画・交流・休養のカードを操り、ランダムなイベントに対応しながら
                        同接数・登録者数・活動資金・エネルギーを管理して活動目標の達成を目指す、イラストレス1人用デジタルカードゲーム。
                    </p>
                    <div class="title-notice-box">
                        本ゲームは開発中のプロトタイプです。ルールやカード効果、数値は今後変更される可能性があります。
                    </div>
                </div>

                ${resumeHtml}

                <div class="mode-grid">
                    ${modeCardsHtml}
                </div>

                <section class="customize-banner" aria-label="盤面カスタマイズのご案内">
                    <div class="customize-banner-body">
                        <div class="customize-banner-kicker">
                            <span class="card-kind-badge" style="color:var(--res-energy);background:rgba(52,211,153,0.16);border:1px solid rgba(52,211,153,0.4);">BOARD CUSTOMIZE</span>
                            <span class="version-pill">プレイマット：${playmatStatus}</span>
                            <span class="version-pill">スリーブ：${sleeveStatus}</span>
                        </div>
                        <h2 class="customize-banner-title">プレイマット＆カードスリーブを自由にカスタマイズ</h2>
                        <p class="customize-banner-desc">
                            お気に入りの画像をアップロードして、ゲーム盤面のプレイマット背景や山札のスリーブデザインを変更できます。
                            アップロードした画像は外部サーバーへ送信されず、お使いのブラウザ（localStorage）にのみ保存されます。
                        </p>
                    </div>
                    <div class="customize-banner-action">
                        <a href="#customize" class="btn btn-success" data-nav="customize">盤面カスタムを開く →</a>
                    </div>
                </section>

                <div class="title-utility-bar">
                    <button type="button" class="btn" data-nav="howto">遊び方・ルール</button>
                    <button type="button" class="btn" data-nav="catalog">カード一覧を見る</button>
                    <button type="button" class="btn" data-nav="history">プレイ履歴・スコア</button>
                    <button type="button" class="btn btn-bonus" data-nav="dev">開発者向けテスト設定</button>
                </div>

                <div class="title-garden-footer">
                    <a href="../index.html" class="btn btn-ghost btn-sm">← Solo Play DCG Garden トップページへ戻る</a>
                </div>
            `;

            container.querySelectorAll('[data-select-mode]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    this.setupModeId = btn.dataset.selectMode;
                    const devOpts = this.dataStore.getDevOptions();
                    this.setupSeed = devOpts.defaultSeed || '';
                    this.setupForcedTalentId = '';
                    this.setupMissionId = '';
                    this.showView('setup');
                });
            });

            const resumeBtn = container.querySelector('[data-title-action="resume"]');
            if (resumeBtn) {
                resumeBtn.addEventListener('click', () => {
                    try {
                        this.engine = global.STG.engine.GameEngine.restore(saved.state);
                        this.selectedHandUid = null;
                        this.previewBonusMode = false;
                        this.lastRecordedResult = null;
                        if (this.engine.state.phase === 'inter_season') {
                            this.prepareInterSeasonDefaults();
                            this.showView('inter-season');
                        } else if (this.engine.state.phase === 'finished') {
                            this.showView('result');
                        } else {
                            this.showView('game');
                        }
                        this.showToast('途中保存データから再開しました。', 'success');
                    } catch (err) {
                        this.showToast('セーブデータの復元に失敗しました。', 'error');
                    }
                });
            }

            const discardBtn = container.querySelector('[data-title-action="discard-save"]');
            if (discardBtn) {
                discardBtn.addEventListener('click', () => {
                    this.dataStore.clearSavedGameState();
                    this.renderTitleView();
                    this.showToast('途中保存データを破棄しました。', 'success');
                });
            }
        }

        /* ==================================================================
           View: Setup Screen (Talent, Optional Mission, Seed)
           ================================================================== */
        renderSetupView() {
            const esc = global.STG.uiIcons.esc;
            const uiIcons = global.STG.uiIcons;
            const bundle = this.dataStore.getActiveBundle();
            const mode = bundle.config.modes[this.setupModeId] || bundle.config.modes.standard;
            const isRandomTalentMode = mode.seasons === 1;
            if (!this.setupTalentId && bundle.talents[0]) {
                this.setupTalentId = bundle.talents[0].id;
            }

            const deckDef = bundle.decks[mode.deckKey];
            const deckTotal = deckDef
                ? deckDef.cards.reduce((s, c) => s + (Number(c.count) || 0), 0)
                : mode.deckSize;
            const deckMismatch = deckDef && deckTotal !== deckDef.expectedSize;

            const talentsHtml = bundle.talents
                .map((t) =>
                    uiIcons.renderTalentCard(t, bundle.config, 0, {
                        interactive: !isRandomTalentMode,
                        selected: !isRandomTalentMode && t.id === this.setupTalentId,
                        dataAttr: `data-pick-talent="${esc(t.id)}"`
                    })
                )
                .join('');

            const talentPanelHtml = isRandomTalentMode
                ? `
                    <div class="panel">
                        <div class="panel-header">
                            <h3 class="panel-title">${uiIcons.getIcon('talent')} タレントカード（ランダム決定）</h3>
                            <span class="proto-pill" style="background:rgba(192,132,252,0.16);color:#e9d5ff;border-color:var(--type-talent);">自動選出</span>
                        </div>
                        <div class="random-talent-box">
                            <strong style="display:block;margin-bottom:0.35rem;font-size:1rem;">${esc(mode.fullName)}では開始時にタレントカードがランダムで1枚決定されます</strong>
                            <p class="muted-text" style="margin:0;">
                                同じシード値を指定すれば、タレント・ミッション・山札・イベントまですべて同じ条件で再現できます。下の候補（全${bundle.talents.length}種）から選出されます。
                            </p>
                        </div>
                        <div class="talent-select-grid">
                            ${talentsHtml}
                        </div>
                    </div>`
                : `
                    <div class="panel">
                        <div class="panel-header">
                            <h3 class="panel-title">${uiIcons.getIcon('talent')} 初期タレントカードを選択</h3>
                            <span class="muted-text" style="font-size:0.8rem;">3回モード開始時は選択した1種類のみ所持します（シーズン間に「開拓」で追加可能）</span>
                        </div>
                        <div class="talent-select-grid">
                            ${talentsHtml}
                        </div>
                    </div>`;

            const forcedTalentFieldHtml = isRandomTalentMode
                ? `
                    <div class="form-field">
                        <label class="form-label" for="setup-talent-override">テスト用：タレント固定（任意）</label>
                        <select id="setup-talent-override" class="form-control">
                            <option value="">ランダムで1枚決定（標準ルール）</option>
                            ${bundle.talents
                                .map(
                                    (t) =>
                                        `<option value="${esc(t.id)}" ${this.setupForcedTalentId === t.id ? 'selected' : ''}>${esc(t.name)}（${esc(t.description)}）</option>`
                                )
                                .join('')}
                        </select>
                        <div class="muted-text" style="font-size:0.78rem;margin-top:0.3rem;">
                            ※任意タレントを指定するとテストプレイ扱いになります。
                        </div>
                    </div>`
                : '';

            const missionOptionsHtml = bundle.missions
                .map((m) => {
                    const tText = uiIcons.formatMissionTargetText(
                        m.targetsByMode[mode.missionModeKey] || m.targetsByMode.standard,
                        bundle.config
                    );
                    const sel = this.setupMissionId === m.id ? 'selected' : '';
                    return `<option value="${esc(m.id)}" ${sel}>${esc(m.name)}（${esc(tText)}）</option>`;
                })
                .join('');

            const container = document.getElementById('view-setup');
            container.innerHTML = `
                <div class="section-header-bar">
                    <div>
                        <h2 id="setup-heading" class="page-heading">配信準備：${esc(mode.fullName)}</h2>
                        <p class="muted-text" style="margin:0.25rem 0 0;">
                            デッキ ${deckTotal}枚 ／ 初期手札 ${mode.initialHandSize}枚 ／ 最大 ${mode.maxTurns}ターン ／ ${mode.seasons}シーズン
                        </p>
                    </div>
                    <button type="button" class="btn btn-ghost" data-nav="title">タイトルへ戻る</button>
                </div>

                ${
                    deckMismatch
                        ? `<div class="dev-warning-box">注意：現在のアクションデッキは ${deckTotal}枚です（規定：${deckDef.expectedSize}枚）。開発者テスト設定により変更されています。</div>`
                        : ''
                }

                <div class="setup-grid">
                    ${talentPanelHtml}

                    <div class="panel">
                        <div class="panel-header">
                            <h3 class="panel-title">${uiIcons.getIcon('mission')} 配信オプション</h3>
                        </div>

                        ${forcedTalentFieldHtml}

                        <div class="form-field">
                            <label class="form-label" for="setup-mission-select">ミッション決定方法</label>
                            <select id="setup-mission-select" class="form-control">
                                <option value="">ランダムで1枚決定（標準ルール）</option>
                                ${missionOptionsHtml}
                            </select>
                            <div class="muted-text" style="font-size:0.78rem;margin-top:0.3rem;">
                                ※任意ミッションを指定するとテストプレイ扱いになり、通常ハイスコアには記録されません。
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="form-label" for="setup-seed-input">ランダムシード（再現性・スコア対戦用）</label>
                            <div style="display:flex;gap:0.5rem;">
                                <input type="text" id="setup-seed-input" class="form-control" placeholder="空欄で自動生成（例: 123456）" value="${esc(this.setupSeed)}">
                                <button type="button" class="btn btn-sm" id="btn-gen-seed">生成</button>
                            </div>
                        </div>

                        <div style="display:flex;flex-direction:column;gap:0.6rem;margin-top:1.25rem;">
                            <button type="button" class="btn btn-primary" id="btn-start-stream">配信を開始する</button>
                            <button type="button" class="btn btn-ghost btn-sm" data-nav="dev">カード数値やルールを編集する</button>
                        </div>
                    </div>
                </div>
            `;

            container.querySelectorAll('[data-pick-talent]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    this.setupTalentId = btn.dataset.pickTalent;
                    this.renderSetupView();
                });
            });

            const talentOverrideSel = container.querySelector('#setup-talent-override');
            if (talentOverrideSel) {
                talentOverrideSel.addEventListener('change', () => {
                    this.setupForcedTalentId = talentOverrideSel.value;
                });
            }

            const missionSel = container.querySelector('#setup-mission-select');
            missionSel.addEventListener('change', () => {
                this.setupMissionId = missionSel.value;
            });

            const seedInput = container.querySelector('#setup-seed-input');
            seedInput.addEventListener('input', () => {
                this.setupSeed = seedInput.value;
            });

            container.querySelector('#btn-gen-seed').addEventListener('click', () => {
                this.setupSeed = String(Math.floor(100000 + Math.random() * 900000));
                seedInput.value = this.setupSeed;
            });

            container.querySelector('#btn-start-stream').addEventListener('click', () => {
                this.startRun({
                    modeId: this.setupModeId,
                    talentId: isRandomTalentMode ? null : this.setupTalentId,
                    forcedTalentId: isRandomTalentMode ? this.setupForcedTalentId || null : null,
                    forcedMissionId: this.setupMissionId || null,
                    seed: this.setupSeed.trim() || null
                });
            });
        }

        startRun(opts) {
            const bundle = this.dataStore.getActiveBundle();
            this.engine = new global.STG.engine.GameEngine(bundle);
            const runOptions = {
                modeId: opts.modeId,
                talentId: opts.talentId || null,
                forcedTalentId: opts.forcedTalentId || null,
                forcedMissionId: opts.forcedMissionId || null,
                seed: opts.seed || null,
                isDataCustomized: this.dataStore.isDataCustomized()
            };
            this.engine.startNewGame(runOptions);
            this.lastRunOptions = {
                modeId: runOptions.modeId,
                talentId: runOptions.talentId,
                forcedTalentId: runOptions.forcedTalentId,
                forcedMissionId: runOptions.forcedMissionId,
                seed: this.engine.state.seed
            };
            this.selectedHandUid = null;
            this.previewBonusMode = false;
            this.lastRecordedResult = null;
            this.dataStore.saveGameState(this.engine.serialize());
            this.showView('game');
        }

        /* ==================================================================
           View: Active Game Screen
           ================================================================== */
        renderGameView() {
            if (!this.engine || !this.engine.state) {
                this.showView('title');
                return;
            }
            const esc = global.STG.uiIcons.esc;
            const uiIcons = global.STG.uiIcons;
            const effectsMod = global.STG.effects;
            const state = this.engine.state;
            const bundle = this.engine.bundle;
            const cfg = bundle.config;
            const mode = cfg.modes[state.modeId];
            const talent = bundle.talents.find((t) => t.id === state.activeTalentId);
            const masteryLevel = (state.masteryLevels && state.masteryLevels[state.activeTalentId]) || 0;
            const mission = bundle.missions.find((m) => m.id === state.activeMissionId);
            const missionStatus = this.engine.getMissionStatus();
            const remainingTurns = Math.max(0, state.maxTurns - state.turn);

            // Resolve selected card & preview
            const selectedInst = state.hand.find((h) => h.uid === this.selectedHandUid) || null;
            const selectedCardDef = selectedInst
                ? bundle.actionCards.find((c) => c.id === selectedInst.cardId)
                : null;
            if (!selectedCardDef) {
                this.selectedHandUid = null;
                this.previewBonusMode = false;
            } else if (!selectedCardDef.bonus) {
                this.previewBonusMode = false;
            }

            const normalPreview = selectedCardDef
                ? effectsMod.previewActionCard(state, selectedCardDef, false, bundle)
                : null;
            const bonusPreview =
                selectedCardDef && selectedCardDef.bonus
                    ? effectsMod.previewActionCard(state, selectedCardDef, true, bundle)
                    : null;
            const activePreview = this.previewBonusMode && bonusPreview ? bonusPreview : normalPreview;

            // 4 Resource Dashboard
            const resourceTilesHtml = ['viewers', 'subscribers', 'funds', 'energy']
                .map((key) => {
                    const spec = cfg.resources[key];
                    const current = state.resources[key];
                    const delta = state.lastDeltas ? state.lastDeltas[key] : 0;
                    const gaugeMax = spec.max || spec.gaugeReference || 1000;
                    const pct = Math.max(0, Math.min(100, Math.round((current / gaugeMax) * 100)));

                    const deltaHtml =
                        delta !== 0
                            ? `<span class="res-delta-badge ${delta > 0 ? 'pos' : 'neg'}">${delta > 0 ? '+' : ''}${delta}${esc(spec.unit)}</span>`
                            : '';

                    let previewHtml = '';
                    if (activePreview && activePreview.outcome.deltas[key] !== 0) {
                        const d = activePreview.outcome.deltas[key];
                        const after = activePreview.outcome.after[key];
                        previewHtml = `<div class="res-preview-line">予想：${after.toLocaleString()}${esc(spec.unit)} (${d > 0 ? '+' : ''}${d})</div>`;
                    }

                    const maxSuffix = spec.max ? ` / ${spec.max.toLocaleString()}` : '';

                    return `
                        <div class="res-tile" data-resource="${key}">
                            <div class="res-tile-head">
                                <span class="res-label-group">${uiIcons.getIcon(key)} ${esc(spec.label)}</span>
                                <span class="res-code">${esc(spec.symbol)}</span>
                            </div>
                            <div class="res-value-row">
                                <div>
                                    <span class="res-main-val">${current.toLocaleString()}</span><span class="res-unit">${esc(spec.unit)}${maxSuffix}</span>
                                </div>
                                ${deltaHtml}
                            </div>
                            ${previewHtml}
                            <div class="res-gauge-track" aria-hidden="true">
                                <div class="res-gauge-fill" style="width:${pct}%;"></div>
                            </div>
                        </div>`;
                })
                .join('');

            // Mission progress rows
            const missionCondsHtml = missionStatus.conditions
                .map(
                    (c) => `
                    <div class="mission-cond-row">
                        <div class="mission-cond-head ${c.achieved ? 'is-done' : ''}">
                            <span>${c.achieved ? '[達成] ' : ''}${esc(c.text)}</span>
                            <span>${c.progress}%</span>
                        </div>
                        <div class="mission-bar-track">
                            <div class="mission-bar-fill ${c.achieved ? 'is-done' : ''}" style="width:${c.progress}%;"></div>
                        </div>
                    </div>`
                )
                .join('');

            // Active buffs
            const buffsHtml =
                state.activeBuffs.length > 0
                    ? state.activeBuffs
                          .map((b) => {
                              const scope = b.scope === 'next_matching_action' ? '次回1回' : '継続';
                              return `<span class="buff-chip">${esc(b.name)} (${scope}: ${esc(
                                  effectsMod.formatResourceDelta(b.resource, b.value, cfg)
                              )})</span>`;
                          })
                          .join('')
                    : '<span class="muted-text" style="font-size:0.78rem;">現在有効な継続効果はありません</span>';

            // Hand cards
            const hasPlayable = this.engine.hasPlayableActionCard();
            const allowPass = Boolean(cfg.rules && cfg.rules.allowPass === true);
            const handHtml =
                state.hand.length > 0
                    ? state.hand
                          .map((inst) => {
                              const def = bundle.actionCards.find((c) => c.id === inst.cardId);
                              if (!def) return '';
                              const prev = effectsMod.previewActionCard(state, def, false, bundle);
                              return uiIcons.renderActionCard(def, cfg, {
                                  interactive: true,
                                  selected: inst.uid === this.selectedHandUid,
                                  playability: prev.playability,
                                  talentLabel: prev.talentAppliedLabel,
                                  uid: inst.uid
                              });
                          })
                          .join('')
                    : '<div class="panel" style="text-align:center;color:var(--text-muted);">手札がありません。</div>';

            // Action confirmation bar
            const passBtnHtml = allowPass
                ? '<button type="button" class="btn btn-ghost btn-sm" data-game-action="pass" style="margin-left:auto;">カードを使わずパス</button>'
                : '';
            const forfeitBarHtml =
                !hasPlayable && !allowPass
                    ? `<div class="dev-error-box" style="margin:0;display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">
                           <span>使用できるアクションカードが手札にありません（エネルギー不足等により活動継続不可）。</span>
                           <button type="button" class="btn btn-danger btn-sm" data-game-action="forfeit-stuck">活動継続不可でシーズン終了</button>
                       </div>`
                    : '';

            let actionControlHtml = '';
            if (selectedCardDef && normalPreview) {
                const canNormal = normalPreview.playability.canPlay;
                const hasBonus = Boolean(selectedCardDef.bonus);
                const canBonus = bonusPreview && bonusPreview.playability.canPlay;
                const extraNotes = [];
                if (activePreview.outcome.extraEvents > 0) {
                    extraNotes.push(`イベント追加公開 +${activePreview.outcome.extraEvents}枚`);
                }
                if (activePreview.outcome.drawCards > 0) {
                    extraNotes.push(`追加ドロー +${activePreview.outcome.drawCards}枚`);
                }
                if (activePreview.outcome.addedBuffs.length > 0) {
                    extraNotes.push(
                        `継続効果付与：${activePreview.outcome.addedBuffs.map((b) => b.name).join('、')}`
                    );
                }
                if (activePreview.triggeredBuffs.length > 0) {
                    extraNotes.push(
                        `適用バフ：${activePreview.triggeredBuffs.map((b) => b.name).join('、')}`
                    );
                }

                const willDepleteEnergy =
                    cfg.rules &&
                    (cfg.rules.zeroEnergyBehavior === 'season_end' || cfg.rules.zeroEnergyBehavior === 'game_over') &&
                    canNormal &&
                    activePreview.outcome.after.energy <= 0;
                const depleteWarnMsg =
                    state.totalSeasons > 1
                        ? '警告：このカードを使用するとエネルギーが0になり、このシーズンが強制終了（未達成）となります。'
                        : '警告：このカードを使用するとエネルギーが0になり、ゲームが強制終了します。';

                actionControlHtml = `
                    <div class="action-control-bar">
                        ${forfeitBarHtml}
                        <div class="action-control-head">
                            <div>
                                <strong>選択中：${esc(selectedCardDef.name)}</strong>
                                <span class="muted-text" style="margin-left:0.5rem;font-size:0.82rem;">${esc(selectedCardDef.summary || '')}</span>
                            </div>
                            ${
                                hasBonus
                                    ? `<label style="display:inline-flex;align-items:center;gap:0.4rem;font-size:0.82rem;cursor:pointer;color:var(--res-funds);">
                                           <input type="checkbox" id="chk-preview-bonus" ${this.previewBonusMode ? 'checked' : ''}>
                                           追加経費使用時の変化をプレビュー
                                       </label>`
                                    : ''
                            }
                        </div>
                        ${
                            willDepleteEnergy
                                ? `<div class="card-reason-alert" style="margin:0;">${depleteWarnMsg}</div>`
                                : ''
                        }
                        ${
                            extraNotes.length > 0
                                ? `<div style="font-size:0.82rem;color:#bae6fd;">追加効果：${esc(extraNotes.join(' / '))}</div>`
                                : ''
                        }
                        ${
                            !canNormal
                                ? `<div class="card-reason-alert" style="margin:0;">${esc(normalPreview.playability.reason)}</div>`
                                : ''
                        }
                        ${
                            hasBonus && !canBonus
                                ? `<div class="muted-text" style="font-size:0.8rem;">追加経費不可：${esc(bonusPreview.playability.reason)}</div>`
                                : ''
                        }
                        <div class="action-control-buttons">
                            <button type="button" class="btn btn-primary" data-game-action="play-normal" ${canNormal ? '' : 'disabled'}>
                                通常使用する（EN -${normalPreview.playability.effectiveEnergyCost}${normalPreview.playability.baseFundCost > 0 ? ` / 資金 -${normalPreview.playability.baseFundCost}円` : ''}）
                            </button>
                            ${
                                hasBonus
                                    ? `<button type="button" class="btn btn-bonus" data-game-action="play-bonus" ${canBonus ? '' : 'disabled'}>
                                           追加経費 ${selectedCardDef.bonus.fundCost}円で強化使用
                                       </button>`
                                    : ''
                            }
                            <button type="button" class="btn btn-ghost btn-sm" data-game-action="clear-select">選択解除</button>
                            ${passBtnHtml}
                        </div>
                    </div>
                `;
            } else {
                const energyZeroTip =
                    state.resources.energy === 0 && hasPlayable
                        ? '<div style="font-size:0.82rem;color:var(--warning);">エネルギーが0です。手札の休養・リフレッシュカードで回復してください。</div>'
                        : '';
                actionControlHtml = `
                    <div class="action-control-bar">
                        ${forfeitBarHtml}
                        <div class="action-control-head">
                            <span class="muted-text">手札からアクションカードを1枚選ぶと、リソース変化のプレビューと実行ボタンが表示されます。</span>
                            ${passBtnHtml}
                        </div>
                        ${energyZeroTip}
                    </div>
                `;
            }

            // Events Panel
            const eventsHtml =
                state.lastTurnEvents.length > 0
                    ? state.lastTurnEvents.map((ev) => uiIcons.renderEventCard(ev, cfg, { compact: true })).join('')
                    : '<div class="muted-text" style="font-size:0.84rem;padding:0.5rem 0;">アクションを実行すると、ここに発生したイベントが表示されます。</div>';

            // Logs (newest first)
            const logsHtml = state.logs
                .slice()
                .reverse()
                .map(
                    (log) => `
                    <div class="log-item cat-${esc(log.category)}">
                        <span class="log-meta">S${log.season} T${log.turn}</span>
                        <span>${esc(log.message)}</span>
                    </div>`
                )
                .join('');

            // Owned talents list (all owned talents are active simultaneously)
            const ownedIds =
                Array.isArray(state.ownedTalentIds) && state.ownedTalentIds.length > 0
                    ? state.ownedTalentIds
                    : [state.activeTalentId];
            const ownedTalentsHtml = ownedIds
                .map((tid) => {
                    const t = bundle.talents.find((x) => x.id === tid);
                    if (!t) return '';
                    const lvl = (state.masteryLevels && state.masteryLevels[tid]) || 0;
                    const effVal = effectsMod.getEffectiveTalentValue(t, lvl, cfg);
                    const desc =
                        lvl > 0
                            ? `${t.description}（熟達Lv.${lvl}：実効値 ${
                                  t.ability.modifierType === 'energyCostReduction' ? `-${effVal}` : `+${effVal}`
                              }）`
                            : t.description;
                    return `
                        <div style="${ownedIds.length > 1 ? 'padding:0.42rem 0;border-bottom:1px dashed rgba(148,163,184,0.2);' : ''}">
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;">
                                <strong style="font-size:${ownedIds.length > 1 ? '0.92rem' : '1.04rem'};">${esc(t.name)}</strong>
                                ${lvl > 0 ? `<span style="color:var(--type-talent);font-size:0.74rem;font-weight:700;">熟達 Lv.${lvl}</span>` : `<span class="muted-text" style="font-size:0.72rem;">${esc(t.badge)}</span>`}
                            </div>
                            <p class="muted-text" style="margin:0.2rem 0 0;font-size:0.8rem;">${esc(desc)}</p>
                        </div>`;
                })
                .join('');

            // Board Theme (Playmat & Card Sleeve)
            const boardTheme = this.dataStore.getBoardTheme();
            const themeHelpers = global.STG.boardThemeHelpers;
            const playmatStyle = themeHelpers.buildPlaymatInlineStyle(boardTheme);
            const sleeveStyle = themeHelpers.buildSleeveInlineStyle(boardTheme);
            const hasPlaymatImg = Boolean(boardTheme.playmatDataUrl);
            const hasSleeveImg = Boolean(boardTheme.sleeveDataUrl);

            const deckCount = state.actionDeck.length;
            const deckDepth = deckCount === 0 ? 0 : deckCount <= 3 ? 1 : deckCount <= 8 ? 2 : 3;
            const evDeckCount = state.eventDeck.length;
            const evDepth = evDeckCount === 0 ? 0 : evDeckCount <= 4 ? 1 : evDeckCount <= 10 ? 2 : 3;

            const actionDeckVisualHtml =
                deckCount > 0
                    ? `<div class="deck-stack depth-${deckDepth}" aria-label="アクション山札 残り${deckCount}枚">
                           <div class="deck-stack-layer layer-3"></div>
                           <div class="deck-stack-layer layer-2"></div>
                           <div class="deck-stack-layer layer-1"></div>
                           <div class="sleeve-card ${hasSleeveImg ? 'has-custom-image' : ''}" style="${esc(sleeveStyle)}">
                               <div class="sleeve-default-emblem">
                                   <span class="sleeve-emblem-ring"></span>
                                   <span class="sleeve-emblem-text">ACTION<br>DECK</span>
                               </div>
                           </div>
                       </div>`
                    : `<div class="deck-stack depth-0"><div class="deck-empty-slot"><span>EMPTY</span><span>0枚</span></div></div>`;

            const eventDeckVisualHtml =
                evDeckCount > 0
                    ? `<div class="deck-stack is-mini depth-${evDepth}" aria-label="イベント山札 残り${evDeckCount}枚">
                           <div class="deck-stack-layer layer-3"></div>
                           <div class="deck-stack-layer layer-2"></div>
                           <div class="deck-stack-layer layer-1"></div>
                           <div class="sleeve-card event-sleeve ${hasSleeveImg ? 'has-custom-image' : ''}" style="${esc(sleeveStyle)}">
                               <div class="sleeve-default-emblem">
                                   <span class="sleeve-emblem-ring"></span>
                                   <span class="sleeve-emblem-text">EVENT</span>
                               </div>
                           </div>
                       </div>`
                    : `<div class="deck-stack is-mini depth-0"><div class="deck-empty-slot"><span>RECYCLE</span></div></div>`;

            const lastDiscardInst =
                state.actionDiscard.length > 0 ? state.actionDiscard[state.actionDiscard.length - 1] : null;
            const lastDiscardDef = lastDiscardInst
                ? bundle.actionCards.find((c) => c.id === lastDiscardInst.cardId)
                : null;
            const discardVisualHtml = lastDiscardDef
                ? `<div class="discard-top-card" aria-label="捨て札 一番上のカード: ${esc(lastDiscardDef.name)}">
                       <span class="card-kind-badge" style="font-size:0.6rem;">DISCARD</span>
                       <strong style="font-size:0.82rem;line-height:1.25;">${esc(lastDiscardDef.name)}</strong>
                       <span class="muted-text" style="font-size:0.68rem;">${esc((lastDiscardDef.tags || []).map((t) => cfg.tags[t] || t).join('・'))}</span>
                   </div>`
                : `<div class="deck-stack depth-0"><div class="deck-empty-slot"><span>DISCARD</span><span>0枚</span></div></div>`;

            const container = document.getElementById('view-game');
            container.innerHTML = `
                <!-- Game Status Header -->
                <div class="game-status-strip">
                    <div class="status-chips">
                        <span class="status-chip">${esc(mode.fullName)}</span>
                        <span class="status-chip">シーズン ${state.currentSeason} / ${state.totalSeasons}</span>
                        <span class="status-chip turn-chip">ターン ${state.turn} / ${state.maxTurns}（残り ${remainingTurns}）</span>
                        ${state.isTestPlay ? `<span class="status-chip test-chip">テストプレイ：${esc(state.testReasons.join('・'))}</span>` : ''}
                    </div>
                    <div class="status-chips">
                        <span class="version-pill">SEED: ${esc(state.seed)}</span>
                        <button type="button" class="btn btn-success btn-sm" data-game-action="open-customize">プレイマット・スリーブ</button>
                        <button type="button" class="btn btn-ghost btn-sm" data-game-action="manual-save">途中保存</button>
                    </div>
                </div>

                <!-- 4 Resources Dashboard -->
                <section class="resource-dashboard" aria-label="配信リソースダッシュボード">
                    ${resourceTilesHtml}
                </section>

                <!-- Realistic Tabletop Playmat Board -->
                <section class="playmat-board ${hasPlaymatImg ? 'has-custom-image' : ''}" style="${esc(playmatStyle)}" aria-label="カードゲーム盤面（プレイマット）">
                    <div class="playmat-inner">
                        <!-- Top Row: Talent Zone | Mission & Effects Zone | Event Zone -->
                        <div class="playmat-top-zones">
                            <div class="playmat-zone-box" style="border-left:4px solid var(--type-talent);">
                                <div class="zone-header-label">
                                    <span>TALENT ZONE</span>
                                    <span>有効 ${ownedIds.length}種</span>
                                </div>
                                ${ownedTalentsHtml}
                            </div>

                            <div class="playmat-zone-box" style="border-left:4px solid var(--type-mission);">
                                <div class="zone-header-label">
                                    <span>MISSION &amp; BUFFS</span>
                                    <span>${missionStatus.achieved ? '条件クリア中' : '進行中'}</span>
                                </div>
                                <strong style="font-size:1.02rem;">${esc(mission.name)}</strong>
                                ${missionCondsHtml}
                                <div class="buff-chip-list" style="margin-top:0.65rem;">${buffsHtml}</div>
                            </div>

                            <div class="playmat-zone-box" style="border-left:4px solid var(--res-funds);">
                                <div class="zone-header-label">
                                    <span>EVENT ZONE</span>
                                    <span>山札 ${evDeckCount}枚</span>
                                </div>
                                <div class="event-zone-split">
                                    <div style="text-align:center;">
                                        ${eventDeckVisualHtml}
                                    </div>
                                    <div class="event-zone-revealed">
                                        <div class="event-stack" style="margin-bottom:0;">
                                            ${eventsHtml}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Middle Field Row: Action Deck (Sleeved Stack) | Play Stage | Discard Pile -->
                        <div class="playmat-field-row">
                            <div class="playmat-zone-box pile-zone">
                                <div class="zone-header-label"><span>ACTION DECK</span></div>
                                ${actionDeckVisualHtml}
                                <span class="pile-count-badge">山札 ${deckCount}枚</span>
                            </div>

                            <div class="playmat-zone-box playmat-stage-zone">
                                <div class="zone-header-label">
                                    <span>PLAY STAGE</span>
                                    <span>${allowPass ? 'カード使用またはパス' : '手札から1枚選んで場に出す'}</span>
                                </div>
                                ${actionControlHtml}
                            </div>

                            <div class="playmat-zone-box pile-zone">
                                <div class="zone-header-label"><span>DISCARD PILE</span></div>
                                ${discardVisualHtml}
                                <span class="pile-count-badge">捨て札 ${state.actionDiscard.length}枚</span>
                            </div>
                        </div>

                        <!-- Bottom Row: Player Hand Zone -->
                        <div class="playmat-zone-box playmat-hand-zone">
                            <div class="zone-header-label">
                                <span>HAND ZONE（手札：${state.hand.length}枚）</span>
                                <span>クリックで選択 → 上のプレイステージで実行</span>
                            </div>
                            <div class="hand-grid">
                                ${handHtml}
                            </div>
                        </div>
                    </div>
                </section>

                <!-- Game Log Panel -->
                <details class="panel" open>
                    <summary style="cursor:pointer;font-weight:800;font-size:0.95rem;list-style:none;display:flex;justify-content:space-between;align-items:center;">
                        <span>ゲーム進行ログ（全${state.logs.length}件）</span>
                        <span class="muted-text" style="font-size:0.78rem;">クリックで開閉</span>
                    </summary>
                    <div class="log-list" style="margin-top:0.75rem;max-height:220px;">
                        ${logsHtml}
                    </div>
                </details>

                <!-- Collapsible Live Developer Intervention Panel -->
                <details class="dev-live-details">
                    <summary>開発者向けテスト介入パネル（手札追加・任意イベント・リソース変更 ※実行するとテストプレイ扱い）</summary>
                    <div class="dev-live-grid">
                        <div>
                            <label class="form-label" for="live-dev-card">任意のカードを手札に追加</label>
                            <div style="display:flex;gap:0.4rem;">
                                <select id="live-dev-card" class="form-control">
                                    ${bundle.actionCards.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}
                                </select>
                                <button type="button" class="btn btn-sm" data-live-dev="add-card">追加</button>
                            </div>
                        </div>

                        <div>
                            <label class="form-label" for="live-dev-event">任意のイベントを即時発生</label>
                            <div style="display:flex;gap:0.4rem;">
                                <select id="live-dev-event" class="form-control">
                                    ${bundle.eventCards.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}
                                </select>
                                <button type="button" class="btn btn-sm" data-live-dev="trigger-event">発生</button>
                            </div>
                        </div>

                        <div>
                            <label class="form-label">任意のリソース値へ変更</label>
                            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:0.35rem;margin-bottom:0.4rem;">
                                <input type="number" min="0" id="live-res-viewers" class="form-control" value="${state.resources.viewers}" placeholder="同接">
                                <input type="number" min="0" id="live-res-subscribers" class="form-control" value="${state.resources.subscribers}" placeholder="登録者">
                                <input type="number" min="0" id="live-res-funds" class="form-control" value="${state.resources.funds}" placeholder="資金">
                                <input type="number" min="0" id="live-res-energy" class="form-control" value="${state.resources.energy}" placeholder="EN">
                            </div>
                            <button type="button" class="btn btn-sm btn-danger" data-live-dev="set-resources">リソース適用</button>
                        </div>
                    </div>
                </details>
            `;

            this._bindGameEvents(container);
        }

        _bindGameEvents(container) {
            container.querySelectorAll('[data-action="select-hand-card"]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const uid = btn.dataset.uid;
                    if (this.selectedHandUid === uid) {
                        this.selectedHandUid = null;
                        this.previewBonusMode = false;
                    } else {
                        this.selectedHandUid = uid;
                        this.previewBonusMode = false;
                    }
                    this.renderGameView();
                });
            });

            const bonusChk = container.querySelector('#chk-preview-bonus');
            if (bonusChk) {
                bonusChk.addEventListener('change', () => {
                    this.previewBonusMode = bonusChk.checked;
                    this.renderGameView();
                });
            }

            const playNormal = container.querySelector('[data-game-action="play-normal"]');
            if (playNormal) {
                playNormal.addEventListener('click', () => this._handleExecuteAction(false));
            }

            const playBonus = container.querySelector('[data-game-action="play-bonus"]');
            if (playBonus) {
                playBonus.addEventListener('click', () => this._handleExecuteAction(true));
            }

            const clearBtn = container.querySelector('[data-game-action="clear-select"]');
            if (clearBtn) {
                clearBtn.addEventListener('click', () => {
                    this.selectedHandUid = null;
                    this.previewBonusMode = false;
                    this.renderGameView();
                });
            }

            const passBtn = container.querySelector('[data-game-action="pass"]');
            if (passBtn) {
                passBtn.addEventListener('click', () => this._handlePassTurn());
            }

            const forfeitBtn = container.querySelector('[data-game-action="forfeit-stuck"]');
            if (forfeitBtn) {
                forfeitBtn.addEventListener('click', () => {
                    if (this.actionLock) return;
                    this.actionLock = true;
                    try {
                        const res = this.engine.forfeitSeasonUnableToAct();
                        if (!res.ok) {
                            this.showToast(res.error || '終了処理に失敗しました。', 'error');
                            return;
                        }
                        this.selectedHandUid = null;
                        this.previewBonusMode = false;
                        this._afterTurnTransition();
                    } finally {
                        this.actionLock = false;
                    }
                });
            }

            const openCustomizeBtn = container.querySelector('[data-game-action="open-customize"]');
            if (openCustomizeBtn) {
                openCustomizeBtn.addEventListener('click', () => {
                    this.previousView = 'game';
                    this.showView('customize');
                });
            }

            const saveBtn = container.querySelector('[data-game-action="manual-save"]');
            if (saveBtn) {
                saveBtn.addEventListener('click', () => {
                    this.dataStore.saveGameState(this.engine.serialize());
                    this.showToast('現在の進行状況を保存しました。', 'success');
                });
            }

            // Live developer tools
            const addCardBtn = container.querySelector('[data-live-dev="add-card"]');
            if (addCardBtn) {
                addCardBtn.addEventListener('click', () => {
                    const id = container.querySelector('#live-dev-card').value;
                    const res = this.engine.devAddCardToHand(id);
                    if (res.ok) {
                        this.dataStore.saveGameState(this.engine.serialize());
                        this.renderGameView();
                        this.showToast('手札にカードを追加しました。', 'success');
                    }
                });
            }

            const trigEvBtn = container.querySelector('[data-live-dev="trigger-event"]');
            if (trigEvBtn) {
                trigEvBtn.addEventListener('click', () => {
                    const id = container.querySelector('#live-dev-event').value;
                    const res = this.engine.devTriggerEvent(id);
                    if (res.ok) {
                        this._afterTurnTransition();
                        this.showToast('イベントを強制発生させました。', 'success');
                    }
                });
            }

            const setResBtn = container.querySelector('[data-live-dev="set-resources"]');
            if (setResBtn) {
                setResBtn.addEventListener('click', () => {
                    const res = this.engine.devSetResources({
                        viewers: container.querySelector('#live-res-viewers').value,
                        subscribers: container.querySelector('#live-res-subscribers').value,
                        funds: container.querySelector('#live-res-funds').value,
                        energy: container.querySelector('#live-res-energy').value
                    });
                    if (res.ok) {
                        this.dataStore.saveGameState(this.engine.serialize());
                        this.renderGameView();
                        this.showToast('リソース値を変更しました。', 'success');
                    }
                });
            }
        }

        _handleExecuteAction(useBonus) {
            if (this.actionLock || !this.selectedHandUid) return;
            this.actionLock = true;
            try {
                const res = this.engine.playActionCard(this.selectedHandUid, useBonus);
                if (!res.ok) {
                    this.showToast(res.error || 'カードを使用できませんでした。', 'error');
                    return;
                }
                this.selectedHandUid = null;
                this.previewBonusMode = false;
                this._afterTurnTransition();
            } finally {
                this.actionLock = false;
            }
        }

        _handlePassTurn() {
            if (this.actionLock) return;
            this.actionLock = true;
            try {
                const res = this.engine.passTurn();
                if (!res.ok) {
                    this.showToast(res.error || 'パスできませんでした。', 'error');
                    return;
                }
                this.selectedHandUid = null;
                this.previewBonusMode = false;
                this._afterTurnTransition();
            } finally {
                this.actionLock = false;
            }
        }

        _afterTurnTransition() {
            const phase = this.engine.state.phase;
            if (phase === 'inter_season') {
                this.dataStore.saveGameState(this.engine.serialize());
                this.prepareInterSeasonDefaults();
                this.showView('inter-season');
            } else if (phase === 'finished') {
                this.dataStore.clearSavedGameState();
                this.lastRecordedResult = this.dataStore.recordPlayResult(this.engine.state.finalSummary);
                this.showView('result');
            } else {
                this.dataStore.saveGameState(this.engine.serialize());
                this.renderGameView();
            }
        }

        /* ==================================================================
           View: 3-Season Inter-Season Selection
           ================================================================== */
        prepareInterSeasonDefaults() {
            const state = this.engine.state;
            const bundle = this.engine.bundle;
            const unowned = bundle.talents.filter((t) => !state.ownedTalentIds.includes(t.id));
            this.interChoiceType = 'mastery';
            this.interUnlockTalentId = unowned[0] ? unowned[0].id : '';
            this.interMasteryTargetId = state.ownedTalentIds[0] || state.activeTalentId;
            this.interForcedMissionId = '';
        }

        renderInterSeasonView() {
            if (!this.engine || !this.engine.state || this.engine.state.phase !== 'inter_season') {
                this.showView('title');
                return;
            }
            const esc = global.STG.uiIcons.esc;
            const effectsMod = global.STG.effects;
            const state = this.engine.state;
            const bundle = this.engine.bundle;
            const cfg = bundle.config;
            const lastRec = state.seasonRecords[state.seasonRecords.length - 1];
            const wins = state.seasonRecords.filter((r) => r.achieved).length;

            const ownedTalents = state.ownedTalentIds
                .map((id) => bundle.talents.find((t) => t.id === id))
                .filter(Boolean);
            const ownedNamesText = ownedTalents.map((t) => t.name).join('＋');

            if (!this.interMasteryTargetId || !state.ownedTalentIds.includes(this.interMasteryTargetId)) {
                this.interMasteryTargetId = state.ownedTalentIds[0] || state.activeTalentId;
            }
            const masteryTalent =
                bundle.talents.find((t) => t.id === this.interMasteryTargetId) || ownedTalents[0];
            const curLvl = state.masteryLevels[masteryTalent.id] || 0;
            const curVal = effectsMod.getEffectiveTalentValue(masteryTalent, curLvl, cfg);
            const nextVal = effectsMod.getEffectiveTalentValue(masteryTalent, curLvl + 1, cfg);
            const unownedTalents = bundle.talents.filter((t) => !state.ownedTalentIds.includes(t.id));
            const canPioneer = unownedTalents.length > 0;

            if (this.interChoiceType === 'pioneer' && !canPioneer) {
                this.interChoiceType = 'mastery';
            }

            const uiIcons = global.STG.uiIcons;
            const masterySubPanel =
                this.interChoiceType === 'mastery' && ownedTalents.length > 1
                    ? `
                    <div class="panel" style="margin-top:1rem;">
                        <h3 class="panel-title" style="margin-bottom:0.4rem;">熟達（強化）する所持タレントを選択</h3>
                        <p class="muted-text" style="margin:0 0 0.85rem;font-size:0.84rem;">
                            選択したタレントの固有能力が基礎値の+${Math.round(cfg.interSeason.masteryBonusRate * 100)}%分強化されます。
                        </p>
                        <div class="talent-select-grid">
                            ${ownedTalents
                                .map((t) =>
                                    uiIcons.renderTalentCard(t, cfg, state.masteryLevels[t.id] || 0, {
                                        interactive: true,
                                        selected: t.id === this.interMasteryTargetId,
                                        statusLabel: '所持中',
                                        dataAttr: `data-mastery-target="${esc(t.id)}"`
                                    })
                                )
                                .join('')}
                        </div>
                    </div>`
                    : '';

            const pioneerSubPanel =
                this.interChoiceType === 'pioneer' && canPioneer
                    ? `
                    <div class="panel" style="margin-top:1rem;">
                        <h3 class="panel-title" style="margin-bottom:0.4rem;">新しく開拓（追加）するタレントカードを選択</h3>
                        <p class="muted-text" style="margin:0 0 0.85rem;font-size:0.84rem;">
                            選択したタレントカードがそのまま追加され、現在所持している「${esc(ownedNamesText)}」と<strong>すべての固有能力が同時に有効</strong>になります（ボーナスの適用範囲が広がります）。
                        </p>
                        <div class="talent-select-grid">
                            ${unownedTalents
                                .map((t) =>
                                    uiIcons.renderTalentCard(t, cfg, 0, {
                                        interactive: true,
                                        selected: t.id === this.interUnlockTalentId,
                                        statusLabel: '未所持・追加',
                                        dataAttr: `data-pioneer-unlock="${esc(t.id)}"`
                                    })
                                )
                                .join('')}
                        </div>
                    </div>`
                    : '';

            const container = document.getElementById('view-inter-season');
            container.innerHTML = `
                <div class="result-banner ${lastRec.achieved ? 'is-victory' : 'is-failed'}">
                    <div>
                        <span class="proto-pill" style="margin-bottom:0.4rem;">シーズン ${lastRec.season} / ${state.totalSeasons} 終了</span>
                        <h2 id="inter-season-heading" style="margin:0.2rem 0 0.3rem;font-size:1.5rem;">
                            ${
                                lastRec.achieved
                                    ? 'ミッション達成！'
                                    : lastRec.endReason === 'energy_depleted'
                                    ? 'エネルギー枯渇によりシーズン終了'
                                    : 'ミッション未達成'
                            }：${esc(lastRec.missionName)}
                        </h2>
                        <div class="muted-text">
                            現在の通算成績：<strong>${wins}勝 ${state.seasonRecords.length - wins}敗</strong>（BO3形式：${state.requiredWins}勝先取で総合勝利／2敗で終了）
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <div class="muted-text" style="font-size:0.8rem;">シーズン${lastRec.season} スコア</div>
                        <div class="result-score-big">${lastRec.score.total.toLocaleString()}</div>
                    </div>
                </div>

                <div class="panel">
                    <h3 class="panel-title">次のシーズン（シーズン ${state.currentSeason + 1}）へ向けた方針を選択</h3>
                    <p class="muted-text" style="margin:0.35rem 0 0;">
                        現在の有効タレント：<strong>${esc(ownedNamesText)}</strong> ／ 次シーズン開始時にリソース・山札は初期化され、所持タレントと熟達ボーナスはすべて引き継がれます。
                    </p>

                    <div class="choice-grid-3">
                        <button type="button" class="choice-card ${this.interChoiceType === 'continue' ? 'is-selected' : ''}" data-inter-choice="continue">
                            <span class="card-kind-badge">CONTINUE</span>
                            <strong style="font-size:1.1rem;">継続</strong>
                            <span class="muted-text">現在のタレント構成「${esc(ownedNamesText)}」のまま次のシーズンへ挑戦します。</span>
                        </button>

                        <button type="button" class="choice-card ${this.interChoiceType === 'mastery' ? 'is-selected' : ''}" data-inter-choice="mastery">
                            <span class="card-kind-badge" style="color:var(--type-talent);">MASTERY</span>
                            <strong style="font-size:1.1rem;">熟達（得意分野を強化）</strong>
                            <span class="muted-text">
                                「${esc(masteryTalent.name)}」の固有能力を基礎値の+${Math.round(cfg.interSeason.masteryBonusRate * 100)}%分強化します（累積）。
                            </span>
                            <div style="font-size:0.84rem;color:#e9d5ff;font-weight:700;margin-top:0.2rem;">
                                熟達 Lv.${curLvl} → Lv.${curLvl + 1}（効果量 ${curVal} → ${nextVal}）
                            </div>
                        </button>

                        <button type="button" class="choice-card ${this.interChoiceType === 'pioneer' ? 'is-selected' : ''}" data-inter-choice="pioneer" ${canPioneer ? '' : 'disabled'}>
                            <span class="card-kind-badge" style="color:var(--res-energy);">PIONEER</span>
                            <strong style="font-size:1.1rem;">開拓（タレントを追加）</strong>
                            <span class="muted-text">
                                ${canPioneer ? `未所持タレント1種類を追加獲得します。所持している全タレントの固有能力が同時に有効になり、ボーナスの適用範囲が広がります（残り${unownedTalents.length}種）。` : 'すべてのタレントを開拓済みです。'}
                            </span>
                        </button>
                    </div>

                    ${masterySubPanel}
                    ${pioneerSubPanel}

                    <div style="display:flex;justify-content:flex-end;margin-top:1.25rem;">
                        <button type="button" class="btn btn-primary" id="btn-confirm-inter-season">
                            シーズン ${state.currentSeason + 1} を開始する
                        </button>
                    </div>
                </div>
            `;

            container.querySelectorAll('[data-inter-choice]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    this.interChoiceType = btn.dataset.interChoice;
                    this.renderInterSeasonView();
                });
            });

            container.querySelectorAll('[data-mastery-target]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    this.interMasteryTargetId = btn.dataset.masteryTarget;
                    this.renderInterSeasonView();
                });
            });

            container.querySelectorAll('[data-pioneer-unlock]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    this.interUnlockTalentId = btn.dataset.pioneerUnlock;
                    this.renderInterSeasonView();
                });
            });

            container.querySelector('#btn-confirm-inter-season').addEventListener('click', () => {
                const res = this.engine.proceedInterSeason({
                    type: this.interChoiceType,
                    targetTalentId: this.interMasteryTargetId,
                    unlockTalentId: this.interUnlockTalentId
                });
                if (!res.ok) {
                    this.showToast(res.error || '次シーズンへ進めませんでした。', 'error');
                    return;
                }
                this.selectedHandUid = null;
                this.previewBonusMode = false;
                this.dataStore.saveGameState(this.engine.serialize());
                this.showView('game');
            });
        }

        /* ==================================================================
           View: Result Screen
           ================================================================== */
        renderResultView() {
            if (!this.engine || !this.engine.state || !this.engine.state.finalSummary) {
                this.showView('title');
                return;
            }
            const esc = global.STG.uiIcons.esc;
            const state = this.engine.state;
            const fs = state.finalSummary;
            const lastSeason = state.seasonRecords[state.seasonRecords.length - 1];
            const isNewHigh = this.lastRecordedResult && this.lastRecordedResult.isNewHighScore;

            const allActions = state.seasonRecords.flatMap((r) =>
                r.actionsPlayed.map((a) => Object.assign({ season: r.season }, a))
            );
            const allEvents = state.seasonRecords.flatMap((r) =>
                r.eventsTriggered.map((e) => Object.assign({ season: r.season }, e))
            );

            const seasonTableHtml =
                fs.totalSeasons > 1
                    ? `
                    <div class="panel" style="margin-bottom:1rem;">
                        <h3 class="panel-title" style="margin-bottom:0.75rem;">各シーズンの成績</h3>
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>シーズン</th>
                                    <th>タレント</th>
                                    <th>ミッション</th>
                                    <th>結果</th>
                                    <th class="num">最大同接</th>
                                    <th class="num">スコア</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${state.seasonRecords
                                    .map(
                                        (r) => `
                                        <tr>
                                            <td>S${r.season}</td>
                                            <td>${esc(r.talentName)}${r.masteryLevel > 0 ? ` (熟達Lv.${r.masteryLevel})` : ''}</td>
                                            <td>${esc(r.missionName)}</td>
                                            <td style="color:${r.achieved ? 'var(--success)' : 'var(--danger)'};font-weight:700;">${r.achieved ? '達成' : r.endReason === 'energy_depleted' ? '未達成（EN枯渇）' : '未達成'}</td>
                                            <td class="num">${r.maxViewers.toLocaleString()}人</td>
                                            <td class="num"><strong>${r.score.total.toLocaleString()}</strong></td>
                                        </tr>`
                                    )
                                    .join('')}
                            </tbody>
                        </table>
                    </div>`
                    : '';

            const scoreBreak = lastSeason.score;
            const chartSvg = this._buildTimelineChartSvg(state.resourceTimeline);

            const container = document.getElementById('view-result');
            container.innerHTML = `
                <div class="result-banner ${fs.victory ? 'is-victory' : 'is-failed'}">
                    <div>
                        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.45rem;">
                            <span class="status-chip">${esc(fs.modeFullName)}</span>
                            <span class="version-pill">SEED: ${esc(fs.seed)}</span>
                            ${fs.isTestPlay ? '<span class="status-chip test-chip">テスト設定プレイ（通常ハイスコア対象外）</span>' : ''}
                            ${isNewHigh ? '<span class="proto-pill" style="background:rgba(52,211,153,0.2);color:#a7f3d0;border-color:var(--success);">NEW HIGH SCORE!</span>' : ''}
                        </div>
                        <h2 id="result-heading" style="margin:0 0 0.3rem;font-size:1.7rem;">
                            ${
                                fs.forcedGameOverReason === 'energy_depleted'
                                    ? 'ゲーム強制終了（エネルギーが0になりました）'
                                    : fs.totalSeasons > 1
                                    ? fs.victory
                                        ? `総合勝利！（${fs.wins}勝${fs.losses ?? (fs.playedSeasons - fs.wins)}敗${fs.decidedEarly ? '・BO3早期決着' : ''}）`
                                        : `総合未達成（${fs.wins}勝${fs.losses ?? (fs.playedSeasons - fs.wins)}敗${fs.decidedEarly ? '・BO3決着' : ''}）`
                                    : fs.victory
                                    ? `ミッション達成！：${esc(fs.missionName)}`
                                    : `ミッション未達成：${esc(fs.missionName)}`
                            }
                        </h2>
                        <div class="muted-text">タレント：${esc(fs.talentName)} ／ バージョン：${esc(fs.version)}</div>
                    </div>
                    <div style="text-align:right;">
                        <div class="muted-text" style="font-size:0.8rem;">${fs.totalSeasons > 1 ? '総合スコア' : '最終スコア'}</div>
                        <div class="result-score-big">${fs.totalScore.toLocaleString()}</div>
                    </div>
                </div>

                ${seasonTableHtml}

                <div class="result-grid">
                    <div class="panel">
                        <h3 class="panel-title" style="margin-bottom:0.75rem;">最終リソース・活動統計</h3>
                        <table class="data-table">
                            <tbody>
                                <tr><th>最終 同接数</th><td class="num">${fs.finalResources.viewers.toLocaleString()} 人</td></tr>
                                <tr><th>最大 同接数</th><td class="num"><strong>${fs.maxViewers.toLocaleString()} 人</strong></td></tr>
                                <tr><th>最終 登録者数</th><td class="num">${fs.finalResources.subscribers.toLocaleString()} 人</td></tr>
                                <tr><th>最終 活動資金</th><td class="num">${fs.finalResources.funds.toLocaleString()} 円</td></tr>
                                <tr><th>最終 エネルギー</th><td class="num">${fs.finalResources.energy.toLocaleString()}</td></tr>
                                <tr><th>使用した追加経費合計</th><td class="num">${fs.totalBonusFundsSpent.toLocaleString()} 円</td></tr>
                                <tr><th>消費エネルギー合計</th><td class="num">${fs.totalEnergySpent.toLocaleString()}</td></tr>
                            </tbody>
                        </table>
                    </div>

                    <div class="panel">
                        <h3 class="panel-title" style="margin-bottom:0.75rem;">スコア内訳${fs.totalSeasons > 1 ? `（最終シーズン S${lastSeason.season}）` : ''}</h3>
                        <table class="data-table">
                            <tbody>
                                <tr><th>同接数ボーナス</th><td class="num">${scoreBreak.viewersPts.toLocaleString()} 点</td></tr>
                                <tr><th>登録者数ボーナス</th><td class="num">${scoreBreak.subscribersPts.toLocaleString()} 点</td></tr>
                                <tr><th>活動資金ボーナス</th><td class="num">${scoreBreak.fundsPts.toLocaleString()} 点</td></tr>
                                <tr><th>残りエネルギーボーナス</th><td class="num">${scoreBreak.energyPts.toLocaleString()} 点</td></tr>
                                <tr><th>ミッション達成ボーナス</th><td class="num">${scoreBreak.missionPts.toLocaleString()} 点</td></tr>
                                <tr><th>残りターンボーナス (${lastSeason.remainingTurns}T)</th><td class="num">${scoreBreak.turnPts.toLocaleString()} 点</td></tr>
                                <tr><th><strong>シーズン合計</strong></th><td class="num"><strong>${scoreBreak.total.toLocaleString()} 点</strong></td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="panel" style="margin-bottom:1rem;">
                    <h3 class="panel-title" style="margin-bottom:0.5rem;">リソース推移グラフ（正規化チャート）</h3>
                    <div class="chart-legend">
                        <span><i class="legend-dot" style="background:var(--res-viewers);"></i>同接数</span>
                        <span><i class="legend-dot" style="background:var(--res-subscribers);"></i>登録者数</span>
                        <span><i class="legend-dot" style="background:var(--res-funds);"></i>活動資金</span>
                        <span><i class="legend-dot" style="background:var(--res-energy);"></i>エネルギー</span>
                    </div>
                    <div class="chart-box">${chartSvg}</div>
                </div>

                <div class="result-grid">
                    <div class="panel">
                        <h3 class="panel-title" style="margin-bottom:0.65rem;">使用したアクションカード（${allActions.length}回）</h3>
                        <div class="log-list" style="max-height:220px;">
                            ${
                                allActions.length > 0
                                    ? allActions
                                          .map(
                                              (a) => `
                                              <div class="log-item cat-action">
                                                  <span class="log-meta">S${a.season} T${a.turn}</span>
                                                  <strong>${esc(a.name)}</strong>
                                                  ${a.usedBonus ? `<span style="color:var(--res-funds);"> +追加経費(${a.bonusFundSpent}円)</span>` : ''}
                                              </div>`
                                          )
                                          .join('')
                                    : '<span class="muted-text">使用したカードはありません。</span>'
                            }
                        </div>
                    </div>

                    <div class="panel">
                        <h3 class="panel-title" style="margin-bottom:0.65rem;">発生したイベント（${allEvents.length}件）</h3>
                        <div class="log-list" style="max-height:220px;">
                            ${
                                allEvents.length > 0
                                    ? allEvents
                                          .map(
                                              (e) => `
                                              <div class="log-item cat-event">
                                                  <span class="log-meta">S${e.season} T${e.turn}</span>
                                                  <strong>${esc(e.name)}</strong>
                                                  <span class="muted-text">（${esc(e.effectText)}）</span>
                                              </div>`
                                          )
                                          .join('')
                                    : '<span class="muted-text">発生したイベントはありません。</span>'
                            }
                        </div>
                    </div>
                </div>

                <div class="panel" style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:center;justify-content:space-between;">
                    <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary" data-result-action="replay-same">同じ条件でもう一度遊ぶ（同シード）</button>
                        <button type="button" class="btn btn-success" data-result-action="replay-new-seed">同じ設定で新シード挑戦</button>
                        <button type="button" class="btn btn-ghost" data-nav="title">タイトル画面に戻る</button>
                    </div>
                    <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
                        <button type="button" class="btn btn-bonus" data-result-action="copy-text">結果をテキストとしてコピー</button>
                        <button type="button" class="btn" data-result-action="export-json">プレイデータをJSONエクスポート</button>
                    </div>
                </div>
                ${
                    fs.victory
                        ? `
                <div class="panel" style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;padding:0.75rem 1rem;background:rgba(250,204,21,0.06);border-color:rgba(250,204,21,0.28);">
                    <span class="muted-text" style="font-size:0.86rem;">目標達成おめでとうございます！楽しめたら開発の応援（任意）もいただけると励みになります。</span>
                    <a href="https://tegralshop.booth.pm/items/9460089" target="_blank" rel="noopener noreferrer" class="btn btn-bonus" style="padding:0.45rem 0.9rem;font-size:0.84rem;white-space:nowrap;">☕ BOOTHで応援する</a>
                </div>`
                        : ''
                }
            `;

            container.querySelector('[data-result-action="replay-same"]').addEventListener('click', () => {
                const base = this.lastRunOptions || {
                    modeId: state.modeId,
                    talentId: state.totalSeasons > 1 ? state.seasonRecords[0].talentId : null,
                    forcedTalentId: null,
                    forcedMissionId: null,
                    seed: state.seed
                };
                this.startRun({
                    modeId: base.modeId,
                    talentId: base.talentId,
                    forcedTalentId: base.forcedTalentId,
                    forcedMissionId: base.forcedMissionId,
                    seed: state.seed
                });
            });

            container.querySelector('[data-result-action="replay-new-seed"]').addEventListener('click', () => {
                const base = this.lastRunOptions || {
                    modeId: state.modeId,
                    talentId: state.totalSeasons > 1 ? state.seasonRecords[0].talentId : null,
                    forcedTalentId: null,
                    forcedMissionId: null
                };
                this.startRun({
                    modeId: base.modeId,
                    talentId: base.talentId,
                    forcedTalentId: base.forcedTalentId,
                    forcedMissionId: base.forcedMissionId,
                    seed: null
                });
            });

            container.querySelector('[data-result-action="copy-text"]').addEventListener('click', async () => {
                const text = this.engine.formatShareText();
                try {
                    await navigator.clipboard.writeText(text);
                    this.showToast('結果テキストをクリップボードにコピーしました。', 'success');
                } catch (e) {
                    const ta = document.createElement('textarea');
                    ta.value = text;
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    ta.remove();
                    this.showToast('結果テキストをコピーしました。', 'success');
                }
            });

            container.querySelector('[data-result-action="export-json"]').addEventListener('click', () => {
                const json = this.engine.exportPlayDataJson();
                const blob = new Blob([json], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `playdata-${state.modeId}-seed${state.seed}.json`;
                a.click();
                URL.revokeObjectURL(url);
                this.showToast('プレイデータJSONをエクスポートしました。', 'success');
            });
        }

        _buildTimelineChartSvg(timeline) {
            if (!Array.isArray(timeline) || timeline.length < 2) {
                return '<div class="muted-text">データ点が不足しているためグラフは表示されません。</div>';
            }
            const width = 760;
            const height = 165;
            const padX = 28;
            const padY = 18;
            const innerW = width - padX * 2;
            const innerH = height - padY * 2;

            const series = [
                { key: 'viewers', color: '#38bdf8', max: Math.max(1000, ...timeline.map((p) => p.viewers)) },
                { key: 'subscribers', color: '#c084fc', max: Math.max(500, ...timeline.map((p) => p.subscribers)) },
                { key: 'funds', color: '#facc15', max: Math.max(10000, ...timeline.map((p) => p.funds)) },
                { key: 'energy', color: '#34d399', max: 10000 }
            ];

            const paths = series
                .map((s) => {
                    const pts = timeline
                        .map((pt, i) => {
                            const x = padX + (innerW * i) / (timeline.length - 1);
                            const norm = Math.max(0, Math.min(1, (pt[s.key] || 0) / s.max));
                            const y = padY + innerH * (1 - norm);
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ');
                    return `<polyline fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" points="${pts}" />`;
                })
                .join('');

            return `
                <svg viewBox="0 0 ${width} ${height}" width="100%" style="max-height:175px;display:block;" role="img" aria-label="リソース推移グラフ">
                    <line x1="${padX}" y1="${padY}" x2="${width - padX}" y2="${padY}" stroke="rgba(148,163,184,0.18)" stroke-dasharray="4 4"/>
                    <line x1="${padX}" y1="${padY + innerH / 2}" x2="${width - padX}" y2="${padY + innerH / 2}" stroke="rgba(148,163,184,0.15)" stroke-dasharray="4 4"/>
                    <line x1="${padX}" y1="${height - padY}" x2="${width - padX}" y2="${height - padY}" stroke="rgba(148,163,184,0.3)"/>
                    ${paths}
                </svg>
            `;
        }

        /* ==================================================================
           View: Card Catalog
           ================================================================== */
        renderCatalogView() {
            const uiIcons = global.STG.uiIcons;
            const bundle = this.dataStore.getActiveBundle();
            const cfg = bundle.config;

            let cardsHtml = '';
            if (this.catalogTab === 'action') {
                cardsHtml = bundle.actionCards.map((c) => uiIcons.renderActionCard(c, cfg)).join('');
            } else if (this.catalogTab === 'event') {
                cardsHtml = bundle.eventCards.map((e) => uiIcons.renderEventCard(e, cfg)).join('');
            } else if (this.catalogTab === 'talent') {
                cardsHtml = bundle.talents.map((t) => uiIcons.renderTalentCard(t, cfg, 0)).join('');
            } else if (this.catalogTab === 'mission') {
                cardsHtml = bundle.missions.map((m) => uiIcons.renderMissionCard(m, cfg)).join('');
            }

            const container = document.getElementById('view-catalog');
            container.innerHTML = `
                <div class="section-header-bar">
                    <div>
                        <h2 id="catalog-heading" class="page-heading">カード一覧</h2>
                        <p class="muted-text" style="margin:0.25rem 0 0;">現在適用中のデータ（開発者設定での編集内容を含む）を表示しています。</p>
                    </div>
                    <button type="button" class="btn btn-ghost" data-nav="back">前の画面へ戻る</button>
                </div>

                <div class="tab-bar">
                    <button type="button" class="tab-btn ${this.catalogTab === 'action' ? 'is-active' : ''}" data-cat-tab="action">アクション (${bundle.actionCards.length})</button>
                    <button type="button" class="tab-btn ${this.catalogTab === 'event' ? 'is-active' : ''}" data-cat-tab="event">イベント (${bundle.eventCards.length})</button>
                    <button type="button" class="tab-btn ${this.catalogTab === 'talent' ? 'is-active' : ''}" data-cat-tab="talent">タレント (${bundle.talents.length})</button>
                    <button type="button" class="tab-btn ${this.catalogTab === 'mission' ? 'is-active' : ''}" data-cat-tab="mission">ミッション (${bundle.missions.length})</button>
                </div>

                <div class="catalog-grid">
                    ${cardsHtml}
                </div>
            `;

            container.querySelectorAll('[data-cat-tab]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    this.catalogTab = btn.dataset.catTab;
                    this.renderCatalogView();
                });
            });
        }

        /* ==================================================================
           View: How to Play
           ================================================================== */
        renderHowToView() {
            const container = document.getElementById('view-howto');
            container.innerHTML = `
                <div class="section-header-bar">
                    <h2 id="howto-heading" class="page-heading">遊び方・基本ルール</h2>
                    <button type="button" class="btn btn-ghost" data-nav="back">前の画面へ戻る</button>
                </div>

                <div class="result-grid">
                    <div class="panel">
                        <h3 class="panel-title" style="margin-bottom:0.65rem;">1. ターンの流れ</h3>
                        <ol style="margin:0;padding-left:1.3rem;color:var(--text-secondary);line-height:1.8;">
                            <li><strong>ドローフェイズ</strong>：山札から1枚引きます（山札0枚時はスキップ）。</li>
                            <li><strong>アクションフェイズ</strong>：手札から使用可能なカードを必ず1枚選んで実行します（パス不可）。追加経費があるカードは事前所持資金で強化使用できます。使えるカードが1枚もない場合は活動継続不可でシーズン終了となります。</li>
                            <li><strong>イベントフェイズ</strong>：イベントデッキから1枚（追加効果があれば追加分も）公開し効果を処理します。</li>
                            <li><strong>ミッション判定</strong>：イベント処理後に条件を満たしていればシーズン達成！</li>
                        </ol>
                    </div>

                    <div class="panel">
                        <h3 class="panel-title" style="margin-bottom:0.65rem;">2. 4つのリソース</h3>
                        <ul style="margin:0;padding-left:1.3rem;color:var(--text-secondary);line-height:1.8;">
                            <li><strong style="color:var(--res-viewers);">同時接続者数（青）</strong>：瞬間的な注目度。増減が激しい。</li>
                            <li><strong style="color:var(--res-subscribers);">登録者数（紫）</strong>：長期的な支持者。緩やかに蓄積。</li>
                            <li><strong style="color:var(--res-funds);">活動資金（黄）</strong>：スパチャ収入。カードの追加経費に再投資可能。</li>
                            <li><strong style="color:var(--res-energy);">エネルギー（緑）</strong>：初期5000／上限10000。アクション消費やイベントで<strong>0になった時点でそのシーズンが強制終了</strong>となります（クイック／スタンダードではゲーム終了、3回モードではシーズンのみ終了して次の展開へ）。</li>
                        </ul>
                    </div>

                    <div class="panel">
                        <h3 class="panel-title" style="margin-bottom:0.65rem;">3. 3回モードのBO3＆シーズン間システム</h3>
                        <p style="margin:0;color:var(--text-secondary);line-height:1.75;">
                            最大3シーズンのBO3形式で、<strong>2勝先取</strong>すると総合勝利です。2シーズン連続で達成（2勝0敗）または失敗（0勝2敗）した場合は、3シーズン目を行わずその時点で最終結果へ進みます。
                        </p>
                        <ul style="margin:0.5rem 0 0;padding-left:1.3rem;color:var(--text-secondary);line-height:1.8;">
                            <li><strong>継続</strong>：現在のタレントで次シーズンへ。</li>
                            <li><strong>熟達</strong>：現在のタレント固有能力を基礎値の+50%分ずつ累積強化。</li>
                            <li><strong>開拓</strong>：未所持タレント1種を新しく追加獲得。所持しているすべてのタレント能力が同時に発動し、ボーナスの適用範囲が広がります。</li>
                        </ul>
                    </div>

                    <div class="panel">
                        <h3 class="panel-title" style="margin-bottom:0.65rem;">4. スコア計算（暫定式）</h3>
                        <ul style="margin:0;padding-left:1.3rem;color:var(--text-secondary);line-height:1.8;">
                            <li>同接数：1人につき <strong>1点</strong></li>
                            <li>登録者数：1人につき <strong>2点</strong></li>
                            <li>活動資金：100円につき <strong>1点</strong></li>
                            <li>残りエネルギー：100につき <strong>1点</strong></li>
                            <li>ミッション達成ボーナス：<strong>1000点</strong></li>
                            <li>達成時の残りターン：1ターンにつき <strong>50点</strong></li>
                        </ul>
                    </div>
                </div>
            `;
        }

        /* ==================================================================
           View: Play History & High Scores
           ================================================================== */
        renderHistoryView() {
            const esc = global.STG.uiIcons.esc;
            const highScores = this.dataStore.getHighScores();
            const history = this.dataStore.getHistory();
            const modes = this.dataStore.getActiveBundle().config.modes;

            const filtered = history.filter((h) => {
                if (this.historyFilter === 'normal') return !h.isTestPlay;
                if (this.historyFilter === 'test') return h.isTestPlay;
                return true;
            });

            const hsCards = ['quick', 'standard', 'three_season']
                .map((mKey) => {
                    const hs = highScores[mKey];
                    return `
                        <div class="panel">
                            <div class="card-type-kicker"><span>HIGH SCORE / ${esc(modes[mKey].name)}</span></div>
                            ${
                                hs
                                    ? `<div style="font-size:1.7rem;font-weight:800;color:var(--res-funds);">${hs.totalScore.toLocaleString()} 点</div>
                                       <div class="muted-text" style="font-size:0.8rem;">${esc(hs.talentName)} ／ ${esc(hs.missionName)} ／ SEED:${esc(hs.seed)}</div>`
                                    : '<div class="muted-text">通常プレイの記録はまだありません</div>'
                            }
                        </div>`;
                })
                .join('');

            const container = document.getElementById('view-history');
            container.innerHTML = `
                <div class="section-header-bar">
                    <div>
                        <h2 id="history-heading" class="page-heading">プレイ履歴・ハイスコア</h2>
                        <p class="muted-text" style="margin:0.25rem 0 0;">ハイスコアは通常プレイのみモード別に記録され、テストプレイは分離されます。</p>
                    </div>
                    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
                        <button type="button" class="btn btn-danger btn-sm" id="btn-clear-history">履歴を全消去</button>
                        <button type="button" class="btn btn-ghost" data-nav="title">タイトルへ戻る</button>
                    </div>
                </div>

                <div class="mode-grid" style="margin-bottom:1.25rem;">
                    ${hsCards}
                </div>

                <div class="tab-bar">
                    <button type="button" class="tab-btn ${this.historyFilter === 'all' ? 'is-active' : ''}" data-hist-filter="all">すべて (${history.length})</button>
                    <button type="button" class="tab-btn ${this.historyFilter === 'normal' ? 'is-active' : ''}" data-hist-filter="normal">通常プレイ</button>
                    <button type="button" class="tab-btn ${this.historyFilter === 'test' ? 'is-active' : ''}" data-hist-filter="test">テスト設定</button>
                </div>

                <div class="panel" style="overflow-x:auto;">
                    ${
                        filtered.length > 0
                            ? `<table class="data-table">
                                   <thead>
                                       <tr>
                                           <th>日時</th>
                                           <th>区分</th>
                                           <th>モード</th>
                                           <th>タレント</th>
                                           <th>ミッション</th>
                                           <th>結果</th>
                                           <th class="num">スコア</th>
                                           <th>シード</th>
                                       </tr>
                                   </thead>
                                   <tbody>
                                       ${filtered
                                           .map((item) => {
                                               const dt = new Date(item.playedAt);
                                               const dateStr = Number.isNaN(dt.getTime())
                                                   ? '-'
                                                   : dt.toLocaleString('ja-JP', {
                                                         month: '2-digit',
                                                         day: '2-digit',
                                                         hour: '2-digit',
                                                         minute: '2-digit'
                                                     });
                                               return `
                                                   <tr>
                                                       <td>${esc(dateStr)}</td>
                                                       <td>${item.isTestPlay ? '<span class="status-chip test-chip" style="padding:0.12rem 0.45rem;font-size:0.72rem;">テスト</span>' : '<span class="status-chip" style="padding:0.12rem 0.45rem;font-size:0.72rem;">通常</span>'}</td>
                                                       <td>${esc(item.modeName)}</td>
                                                       <td>${esc(item.talentName)}</td>
                                                       <td>${esc(item.missionName)}</td>
                                                       <td style="color:${item.victory ? 'var(--success)' : 'var(--danger)'};font-weight:700;">${item.victory ? '達成' : '未達成'}</td>
                                                       <td class="num"><strong>${item.totalScore.toLocaleString()}</strong></td>
                                                       <td style="font-family:var(--font-mono);font-size:0.78rem;">${esc(item.seed)}</td>
                                                   </tr>`;
                                           })
                                           .join('')}
                                   </tbody>
                               </table>`
                            : '<div class="muted-text" style="padding:1rem;text-align:center;">該当するプレイ履歴はまだありません。</div>'
                    }
                </div>
            `;

            container.querySelectorAll('[data-hist-filter]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    this.historyFilter = btn.dataset.histFilter;
                    this.renderHistoryView();
                });
            });

            container.querySelector('#btn-clear-history').addEventListener('click', () => {
                this.dataStore.clearHistory();
                this.renderHistoryView();
                this.showToast('プレイ履歴とハイスコアを消去しました。', 'success');
            });
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        const app = new StreamingGameApp();
        global.STG = global.STG || {};
        global.STG.app = app;
        app.init();
    });
})(window);
