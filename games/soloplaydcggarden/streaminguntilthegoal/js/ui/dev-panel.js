(function (global) {
    'use strict';

    class DevSettingsPanel {
        constructor(dataStore, onUpdated, showToast) {
            this.dataStore = dataStore;
            this.onUpdated = onUpdated;
            this.showToast = showToast;
            this.activeTab = 'general';
            this.deckModeKey = 'standard';
            this.draftBundle = null;
            this.draftDevOptions = null;
            this.lastErrors = [];
        }

        open(container) {
            this.draftBundle = this.dataStore.getActiveBundle();
            this.draftDevOptions = this.dataStore.getDevOptions();
            this.lastErrors = [];
            this.render(container);
        }

        render(container) {
            const esc = global.STG.uiIcons.esc;
            const bundle = this.draftBundle;
            const isCustomized = this.dataStore.isDataCustomized();

            const deckDef = bundle.decks[this.deckModeKey];
            const deckTotal = deckDef
                ? deckDef.cards.reduce((sum, item) => sum + (Number(item.count) || 0), 0)
                : 0;
            const expectedSize = deckDef ? Number(deckDef.expectedSize) || 0 : 0;
            const deckMismatch = deckDef && deckTotal !== expectedSize;

            const errorHtml =
                this.lastErrors.length > 0
                    ? `<div class="dev-error-box"><strong>検証エラー：</strong><ul style="margin:0.4rem 0 0;padding-left:1.2rem;">${this.lastErrors
                          .map((e) => `<li>${esc(e)}</li>`)
                          .join('')}</ul></div>`
                    : '';

            const deckWarnHtml = deckMismatch
                ? `<div class="dev-warning-box">警告：選択中モード（${esc(
                      this.deckModeKey
                  )}）の現在デッキ枚数は <strong>${deckTotal}枚</strong> です（規定枚数：${expectedSize}枚）。バランス検証用としてそのまま保存できますが、規定枚数と一致していません。</div>`
                : '';

            container.innerHTML = `
                <div class="section-header-bar">
                    <div>
                        <h2 id="dev-heading" class="page-heading">開発者向けテスト設定</h2>
                        <p class="muted-text" style="margin:0.25rem 0 0;">
                            編集内容はブラウザの localStorage に保存され、カスタム設定中のプレイは通常ハイスコアと分離されます。
                        </p>
                    </div>
                    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary" data-dev="save">変更を保存する</button>
                        <button type="button" class="btn btn-danger" data-dev="reset">初期設定にリセット</button>
                        <button type="button" class="btn btn-ghost" data-nav="title">タイトルへ戻る</button>
                    </div>
                </div>

                ${
                    isCustomized
                        ? '<div class="dev-warning-box">現在カスタム設定が保存されています。通常プレイ扱いに戻す場合は「初期設定にリセット」を実行してください。</div>'
                        : ''
                }
                ${errorHtml}
                ${deckWarnHtml}

                <div class="tab-bar" role="tablist">
                    ${this._tabBtn('general', '基本・モード・ルール')}
                    ${this._tabBtn('actions', `アクションカード (${bundle.actionCards.length})`)}
                    ${this._tabBtn('events', `イベントカード (${bundle.eventCards.length})`)}
                    ${this._tabBtn('missions', `ミッション (${bundle.missions.length})`)}
                    ${this._tabBtn('decks', 'デッキ構成')}
                    ${this._tabBtn('json', 'JSON入出力')}
                </div>

                <div class="panel" id="dev-tab-body">
                    ${this._renderTabBody()}
                </div>
            `;

            this._bindEvents(container);
        }

        _tabBtn(id, label) {
            const active = this.activeTab === id ? ' is-active' : '';
            return `<button type="button" class="tab-btn${active}" data-dev-tab="${id}">${label}</button>`;
        }

        _renderTabBody() {
            if (this.activeTab === 'general') return this._renderGeneralTab();
            if (this.activeTab === 'actions') return this._renderActionsTab();
            if (this.activeTab === 'events') return this._renderEventsTab();
            if (this.activeTab === 'missions') return this._renderMissionsTab();
            if (this.activeTab === 'decks') return this._renderDecksTab();
            if (this.activeTab === 'json') return this._renderJsonTab();
            return '';
        }

        _renderGeneralTab() {
            const esc = global.STG.uiIcons.esc;
            const cfg = this.draftBundle.config;
            const res = cfg.resources;
            const modes = cfg.modes;
            return `
                <div class="dev-editor-grid">
                    <div class="dev-item-box">
                        <h3 class="panel-title" style="margin-bottom:0.6rem;">初期リソース設定</h3>
                        <div class="dev-inline-row">
                            <label>初期 同接数</label>
                            <input type="number" min="0" class="dev-num-input" data-cfg-res="viewers" value="${res.viewers.initial}">
                        </div>
                        <div class="dev-inline-row">
                            <label>初期 登録者数</label>
                            <input type="number" min="0" class="dev-num-input" data-cfg-res="subscribers" value="${res.subscribers.initial}">
                        </div>
                        <div class="dev-inline-row">
                            <label>初期 活動資金（円）</label>
                            <input type="number" min="0" class="dev-num-input" data-cfg-res="funds" value="${res.funds.initial}">
                        </div>
                        <div class="dev-inline-row">
                            <label>初期 エネルギー</label>
                            <input type="number" min="0" class="dev-num-input" data-cfg-res="energy" value="${res.energy.initial}">
                        </div>
                        <div class="dev-inline-row">
                            <label>最大 エネルギー</label>
                            <input type="number" min="100" class="dev-num-input" data-cfg-energy-max value="${res.energy.max}">
                        </div>
                    </div>

                    <div class="dev-item-box">
                        <h3 class="panel-title" style="margin-bottom:0.6rem;">モード別 ターン数・初期手札</h3>
                        ${['quick', 'standard', 'three_season']
                            .map((mKey) => {
                                const m = modes[mKey];
                                return `
                                <div style="margin-top:0.6rem;padding-top:0.5rem;border-top:1px solid var(--border-subtle);">
                                    <strong>${esc(m.fullName)}</strong>
                                    <div class="dev-inline-row">
                                        <label>最大ターン数</label>
                                        <input type="number" min="1" max="50" class="dev-num-input" data-cfg-mode="${mKey}" data-field="maxTurns" value="${m.maxTurns}">
                                    </div>
                                    <div class="dev-inline-row">
                                        <label>初期手札枚数</label>
                                        <input type="number" min="0" max="10" class="dev-num-input" data-cfg-mode="${mKey}" data-field="initialHandSize" value="${m.initialHandSize}">
                                    </div>
                                </div>`;
                            })
                            .join('')}
                    </div>

                    <div class="dev-item-box">
                        <h3 class="panel-title" style="margin-bottom:0.6rem;">判定ルール・シード既定値</h3>
                        <div class="form-field" style="margin-top:0.5rem;">
                            <label class="form-label" for="dev-allow-pass">パス操作（バランス比較用）</label>
                            <select id="dev-allow-pass" class="form-control" data-cfg-rule="allowPass">
                                <option value="false" ${cfg.rules.allowPass ? '' : 'selected'}>廃止（毎ターンカード使用必須・現行ルール）</option>
                                <option value="true" ${cfg.rules.allowPass ? 'selected' : ''}>許可（旧ルール比較用）</option>
                            </select>
                        </div>
                        <div class="form-field">
                            <label class="form-label" for="dev-zero-energy">エネルギー0時の挙動</label>
                            <select id="dev-zero-energy" class="form-control" data-cfg-rule="zeroEnergyBehavior">
                                <option value="season_end" ${cfg.rules.zeroEnergyBehavior === 'season_end' || cfg.rules.zeroEnergyBehavior === 'game_over' ? 'selected' : ''}>0になった時点でシーズン強制終了（1シーズンはゲーム終了・現行ルール）</option>
                                <option value="allow_recover_only" ${cfg.rules.zeroEnergyBehavior === 'allow_recover_only' ? 'selected' : ''}>回復カードがあれば続行可能（旧ルール比較用）</option>
                            </select>
                        </div>
                        <div class="form-field">
                            <label class="form-label" for="dev-mission-timing">ミッション判定タイミング</label>
                            <select id="dev-mission-timing" class="form-control" data-cfg-rule="missionCheckTiming">
                                <option value="after_event" ${cfg.rules.missionCheckTiming === 'after_event' ? 'selected' : ''}>イベント処理後に判定（暫定既定）</option>
                                <option value="after_action_or_event" ${cfg.rules.missionCheckTiming === 'after_action_or_event' ? 'selected' : ''}>アクション直後にも即時達成判定</option>
                            </select>
                        </div>
                        <div class="form-field">
                            <label class="form-label" for="dev-default-seed">テスト用 デフォルトシード（空欄で毎回ランダム）</label>
                            <input type="text" id="dev-default-seed" class="form-control" data-dev-opt="defaultSeed" placeholder="例: 123456" value="${esc(
                                this.draftDevOptions.defaultSeed || ''
                            )}">
                        </div>
                        <div class="dev-inline-row">
                            <label>熟達ボーナス倍率 (0.5 = +50%)</label>
                            <input type="number" step="0.1" min="0" max="5" class="dev-num-input" data-cfg-mastery-rate value="${cfg.interSeason.masteryBonusRate}">
                        </div>
                    </div>
                </div>
            `;
        }

        _renderActionsTab() {
            const esc = global.STG.uiIcons.esc;
            const cfg = this.draftBundle.config;
            return `
                <div class="dev-editor-grid">
                    ${this.draftBundle.actionCards
                        .map((card, cIdx) => {
                            const effectsRows = (card.effects || [])
                                .map((ef, eIdx) => {
                                    const lbl =
                                        ef.type === 'modifyResource'
                                            ? `基本: ${cfg.resources[ef.resource].shortLabel}`
                                            : `基本: ${ef.type}`;
                                    return `
                                        <div class="dev-inline-row">
                                            <label>${esc(lbl)}</label>
                                            <input type="number" class="dev-num-input" data-act-idx="${cIdx}" data-act-eff="${eIdx}" value="${ef.value}">
                                        </div>`;
                                })
                                .join('');

                            const bonusRows = card.bonus
                                ? `
                                    <div class="dev-inline-row" style="border-top:1px dashed var(--border-subtle);padding-top:0.4rem;">
                                        <label style="color:var(--res-funds);">追加経費（円）</label>
                                        <input type="number" min="0" class="dev-num-input" data-act-idx="${cIdx}" data-act-bonus-cost value="${card.bonus.fundCost}">
                                    </div>
                                    ${(card.bonus.effects || [])
                                        .map((ef, eIdx) => {
                                            const lbl =
                                                ef.type === 'modifyResource'
                                                    ? `ボーナス: ${cfg.resources[ef.resource].shortLabel}`
                                                    : `ボーナス: ${ef.type}`;
                                            return `
                                                <div class="dev-inline-row">
                                                    <label style="color:var(--res-funds);">${esc(lbl)}</label>
                                                    <input type="number" class="dev-num-input" data-act-idx="${cIdx}" data-act-bonus-eff="${eIdx}" value="${ef.value}">
                                                </div>`;
                                        })
                                        .join('')}`
                                : '';

                            return `
                                <div class="dev-item-box">
                                    <strong>${esc(card.name)}</strong>
                                    <div class="muted-text" style="font-size:0.72rem;font-family:var(--font-mono);">${esc(card.id)}</div>
                                    <div class="dev-inline-row">
                                        <label>消費エネルギー</label>
                                        <input type="number" min="0" class="dev-num-input" data-act-idx="${cIdx}" data-act-energy-cost value="${card.energyCost}">
                                    </div>
                                    ${
                                        card.fundCost > 0
                                            ? `<div class="dev-inline-row">
                                                   <label>基本資金コスト</label>
                                                   <input type="number" min="0" class="dev-num-input" data-act-idx="${cIdx}" data-act-fund-cost value="${card.fundCost}">
                                               </div>`
                                            : ''
                                    }
                                    ${effectsRows}
                                    ${bonusRows}
                                </div>`;
                        })
                        .join('')}
                </div>
            `;
        }

        _renderEventsTab() {
            const esc = global.STG.uiIcons.esc;
            const cfg = this.draftBundle.config;
            return `
                <div class="dev-editor-grid">
                    ${this.draftBundle.eventCards
                        .map((ev, eIdx) => {
                            const rows =
                                ev.effects.length === 0
                                    ? '<div class="muted-text" style="font-size:0.78rem;margin-top:0.4rem;">効果なし（JSON編集で追加可能）</div>'
                                    : ev.effects
                                          .map((ef, fIdx) => {
                                              const lbl =
                                                  ef.type === 'modifyResource'
                                                      ? cfg.resources[ef.resource].shortLabel
                                                      : ef.type;
                                              return `
                                                <div class="dev-inline-row">
                                                    <label>${esc(lbl)}</label>
                                                    <input type="number" class="dev-num-input" data-ev-idx="${eIdx}" data-ev-eff="${fIdx}" value="${ef.value}">
                                                </div>`;
                                          })
                                          .join('');
                            return `
                                <div class="dev-item-box">
                                    <strong>${esc(ev.name)}</strong>
                                    <div class="muted-text" style="font-size:0.72rem;">${esc(ev.polarity)} / ${esc(ev.id)}</div>
                                    ${rows}
                                </div>`;
                        })
                        .join('')}
                </div>
            `;
        }

        _renderMissionsTab() {
            const esc = global.STG.uiIcons.esc;
            const cfg = this.draftBundle.config;
            return `
                <div class="dev-editor-grid">
                    ${this.draftBundle.missions
                        .map((m, mIdx) => {
                            const modeBlocks = ['quick', 'standard', 'three_season']
                                .map((modeKey) => {
                                    const targets = m.targetsByMode[modeKey] || [];
                                    return targets
                                        .map((cond, cIdx) => {
                                            const lbl =
                                                cond.kind === 'deckRemaining'
                                                    ? `${modeKey}: 山札残り`
                                                    : `${modeKey}: ${cfg.resources[cond.resource].shortLabel}`;
                                            return `
                                                <div class="dev-inline-row">
                                                    <label>${esc(lbl)}</label>
                                                    <input type="number" min="0" class="dev-num-input" data-mis-idx="${mIdx}" data-mis-mode="${modeKey}" data-mis-cond="${cIdx}" value="${cond.value}">
                                                </div>`;
                                        })
                                        .join('');
                                })
                                .join('');
                            return `
                                <div class="dev-item-box">
                                    <strong>${esc(m.name)}</strong>
                                    <div class="muted-text" style="font-size:0.74rem;margin-bottom:0.35rem;">${esc(m.description)}</div>
                                    ${modeBlocks}
                                </div>`;
                        })
                        .join('')}
                </div>
            `;
        }

        _renderDecksTab() {
            const esc = global.STG.uiIcons.esc;
            const deckDef = this.draftBundle.decks[this.deckModeKey];
            const countMap = {};
            (deckDef.cards || []).forEach((c) => {
                countMap[c.id] = Number(c.count) || 0;
            });
            const total = Object.values(countMap).reduce((a, b) => a + b, 0);

            return `
                <div class="panel-header">
                    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
                        <label for="dev-deck-mode-select"><strong>編集対象デッキ：</strong></label>
                        <select id="dev-deck-mode-select" class="form-control" style="width:auto;" data-dev-deck-mode>
                            <option value="quick" ${this.deckModeKey === 'quick' ? 'selected' : ''}>クイックモード（規定 10枚）</option>
                            <option value="standard" ${this.deckModeKey === 'standard' ? 'selected' : ''}>スタンダードモード（規定 17枚）</option>
                            <option value="three_season" ${this.deckModeKey === 'three_season' ? 'selected' : ''}>3回モード（規定 17枚）</option>
                        </select>
                    </div>
                    <div class="status-chip ${total !== deckDef.expectedSize ? 'test-chip' : 'turn-chip'}">
                        現在合計：${total}枚 / 規定：${deckDef.expectedSize}枚
                    </div>
                </div>
                <p class="muted-text" style="margin-top:0;">
                    初期デッキに含まれていない「機材のアップグレード」「配信分析」などのアクションカードもここで自由に組み込めます。
                </p>
                <div class="dev-editor-grid">
                    ${this.draftBundle.actionCards
                        .map((card) => {
                            const cnt = countMap[card.id] || 0;
                            return `
                                <div class="dev-item-box" style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                                    <div>
                                        <strong>${esc(card.name)}</strong>
                                        <div class="muted-text" style="font-size:0.72rem;">EN:${card.energyCost} / ${esc(card.id)}</div>
                                    </div>
                                    <input type="number" min="0" max="10" class="dev-num-input" style="width:72px;" data-deck-card-id="${esc(card.id)}" value="${cnt}">
                                </div>`;
                        })
                        .join('')}
                </div>
            `;
        }

        _renderJsonTab() {
            const esc = global.STG.uiIcons.esc;
            const currentJson = JSON.stringify(
                {
                    format: 'streaming-until-the-goal-bundle',
                    schemaVersion: this.draftBundle.config.dataSchemaVersion,
                    appVersion: this.draftBundle.config.version,
                    bundle: this.draftBundle
                },
                null,
                2
            );
            return `
                <div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-bottom:0.85rem;">
                    <button type="button" class="btn btn-primary btn-sm" data-dev="download-json">JSONファイルとしてダウンロード</button>
                    <button type="button" class="btn btn-sm" data-dev="copy-json">JSONをコピー</button>
                    <label class="btn btn-sm" style="cursor:pointer;">
                        JSONファイルから読み込み
                        <input type="file" accept=".json,application/json" data-dev="upload-json" style="display:none;">
                    </label>
                </div>
                <div class="form-field">
                    <label class="form-label" for="dev-json-editor">カード＆設定バンドル JSON（直接編集・貼り付けしてインポート可能）</label>
                    <textarea id="dev-json-editor" class="json-textarea">${esc(currentJson)}</textarea>
                </div>
                <button type="button" class="btn btn-success" data-dev="import-json-text">テキスト欄のJSONを検証してインポート</button>
            `;
        }

        _syncInputsToDraft(container) {
            const cfg = this.draftBundle.config;

            container.querySelectorAll('[data-cfg-res]').forEach((el) => {
                const key = el.dataset.cfgRes;
                cfg.resources[key].initial = Math.max(0, Number(el.value) || 0);
            });
            const maxEnergyEl = container.querySelector('[data-cfg-energy-max]');
            if (maxEnergyEl) {
                cfg.resources.energy.max = Math.max(100, Number(maxEnergyEl.value) || 10000);
            }
            container.querySelectorAll('[data-cfg-mode]').forEach((el) => {
                const mKey = el.dataset.cfgMode;
                const field = el.dataset.field;
                cfg.modes[mKey][field] = Math.max(field === 'maxTurns' ? 1 : 0, Number(el.value) || 0);
            });
            const allowPassEl = container.querySelector('[data-cfg-rule="allowPass"]');
            if (allowPassEl) {
                cfg.rules.allowPass = allowPassEl.value === 'true';
            }
            const zeroEnergyEl = container.querySelector('[data-cfg-rule="zeroEnergyBehavior"]');
            if (zeroEnergyEl) {
                cfg.rules.zeroEnergyBehavior = zeroEnergyEl.value;
            }
            const timingEl = container.querySelector('[data-cfg-rule="missionCheckTiming"]');
            if (timingEl) {
                cfg.rules.missionCheckTiming = timingEl.value;
            }
            const seedEl = container.querySelector('[data-dev-opt="defaultSeed"]');
            if (seedEl) {
                this.draftDevOptions.defaultSeed = seedEl.value.trim();
            }
            const masteryEl = container.querySelector('[data-cfg-mastery-rate]');
            if (masteryEl) {
                cfg.interSeason.masteryBonusRate = Math.max(0, Number(masteryEl.value) || 0);
            }

            // Action cards
            container.querySelectorAll('[data-act-idx]').forEach((el) => {
                const idx = Number(el.dataset.actIdx);
                const card = this.draftBundle.actionCards[idx];
                if (!card) return;
                if (el.hasAttribute('data-act-energy-cost')) {
                    card.energyCost = Math.max(0, Number(el.value) || 0);
                } else if (el.hasAttribute('data-act-fund-cost')) {
                    card.fundCost = Math.max(0, Number(el.value) || 0);
                } else if (el.hasAttribute('data-act-eff')) {
                    const eIdx = Number(el.dataset.actEff);
                    if (card.effects[eIdx]) card.effects[eIdx].value = Number(el.value) || 0;
                } else if (el.hasAttribute('data-act-bonus-cost') && card.bonus) {
                    card.bonus.fundCost = Math.max(0, Number(el.value) || 0);
                } else if (el.hasAttribute('data-act-bonus-eff') && card.bonus) {
                    const eIdx = Number(el.dataset.actBonusEff);
                    if (card.bonus.effects[eIdx]) card.bonus.effects[eIdx].value = Number(el.value) || 0;
                }
            });

            // Event cards
            container.querySelectorAll('[data-ev-idx]').forEach((el) => {
                const idx = Number(el.dataset.evIdx);
                const fIdx = Number(el.dataset.evEff);
                const ev = this.draftBundle.eventCards[idx];
                if (ev && ev.effects[fIdx]) {
                    ev.effects[fIdx].value = Number(el.value) || 0;
                }
            });

            // Missions
            container.querySelectorAll('[data-mis-idx]').forEach((el) => {
                const mIdx = Number(el.dataset.misIdx);
                const mKey = el.dataset.misMode;
                const cIdx = Number(el.dataset.misCond);
                const m = this.draftBundle.missions[mIdx];
                if (m && m.targetsByMode[mKey] && m.targetsByMode[mKey][cIdx]) {
                    m.targetsByMode[mKey][cIdx].value = Math.max(0, Number(el.value) || 0);
                }
            });

            // Decks
            const deckInputs = container.querySelectorAll('[data-deck-card-id]');
            if (deckInputs.length > 0) {
                const cards = [];
                deckInputs.forEach((el) => {
                    const cnt = Math.max(0, Math.floor(Number(el.value) || 0));
                    if (cnt > 0) {
                        cards.push({ id: el.dataset.deckCardId, count: cnt });
                    }
                });
                this.draftBundle.decks[this.deckModeKey].cards = cards;
            }
        }

        _bindEvents(container) {
            container.querySelectorAll('[data-dev-tab]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    this._syncInputsToDraft(container);
                    this.activeTab = btn.dataset.devTab;
                    this.render(container);
                });
            });

            const deckSelect = container.querySelector('[data-dev-deck-mode]');
            if (deckSelect) {
                deckSelect.addEventListener('change', () => {
                    this._syncInputsToDraft(container);
                    this.deckModeKey = deckSelect.value;
                    this.render(container);
                });
            }

            // Live deck count refresh on input change
            container.querySelectorAll('[data-deck-card-id]').forEach((input) => {
                input.addEventListener('change', () => {
                    this._syncInputsToDraft(container);
                    this.render(container);
                });
            });

            const saveBtn = container.querySelector('[data-dev="save"]');
            if (saveBtn) {
                saveBtn.addEventListener('click', () => {
                    this._syncInputsToDraft(container);
                    const result = this.dataStore.saveCustomBundle(this.draftBundle, this.draftDevOptions);
                    if (!result.ok) {
                        this.lastErrors = result.errors;
                        this.render(container);
                        this.showToast('入力データに検証エラーがあります。', 'error');
                        return;
                    }
                    this.lastErrors = [];
                    this.onUpdated();
                    this.render(container);
                    this.showToast('開発者テスト設定を保存しました。', 'success');
                });
            }

            const resetBtn = container.querySelector('[data-dev="reset"]');
            if (resetBtn) {
                resetBtn.addEventListener('click', () => {
                    this.dataStore.resetToDefault();
                    this.draftBundle = this.dataStore.getActiveBundle();
                    this.draftDevOptions = this.dataStore.getDevOptions();
                    this.lastErrors = [];
                    this.onUpdated();
                    this.render(container);
                    this.showToast('すべての設定を初期状態にリセットしました。', 'success');
                });
            }

            const dlBtn = container.querySelector('[data-dev="download-json"]');
            if (dlBtn) {
                dlBtn.addEventListener('click', () => {
                    const text = this.dataStore.exportBundleJson();
                    const blob = new Blob([text], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `streaming-until-the-goal-data-${this.draftBundle.config.version}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    this.showToast('カードデータJSONをダウンロードしました。', 'success');
                });
            }

            const copyBtn = container.querySelector('[data-dev="copy-json"]');
            if (copyBtn) {
                copyBtn.addEventListener('click', async () => {
                    const ta = container.querySelector('#dev-json-editor');
                    if (!ta) return;
                    try {
                        await navigator.clipboard.writeText(ta.value);
                        this.showToast('JSONをクリップボードにコピーしました。', 'success');
                    } catch (e) {
                        ta.select();
                        document.execCommand('copy');
                        this.showToast('JSONをコピーしました。', 'success');
                    }
                });
            }

            const importTextBtn = container.querySelector('[data-dev="import-json-text"]');
            if (importTextBtn) {
                importTextBtn.addEventListener('click', () => {
                    const ta = container.querySelector('#dev-json-editor');
                    if (!ta) return;
                    const res = this.dataStore.importBundleJson(ta.value);
                    if (!res.ok) {
                        this.lastErrors = res.errors;
                        this.render(container);
                        this.showToast('JSONインポートに失敗しました。', 'error');
                        return;
                    }
                    this.draftBundle = this.dataStore.getActiveBundle();
                    this.lastErrors = [];
                    this.onUpdated();
                    this.render(container);
                    this.showToast('JSONデータを検証しインポートしました。', 'success');
                });
            }

            const uploadInput = container.querySelector('[data-dev="upload-json"]');
            if (uploadInput) {
                uploadInput.addEventListener('change', () => {
                    const file = uploadInput.files && uploadInput.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                        const res = this.dataStore.importBundleJson(String(reader.result || ''));
                        if (!res.ok) {
                            this.lastErrors = res.errors;
                            this.render(container);
                            this.showToast('JSONファイルの検証に失敗しました。', 'error');
                            return;
                        }
                        this.draftBundle = this.dataStore.getActiveBundle();
                        this.lastErrors = [];
                        this.onUpdated();
                        this.render(container);
                        this.showToast('JSONファイルを読み込みました。', 'success');
                    };
                    reader.readAsText(file, 'utf-8');
                });
            }
        }
    }

    global.STG = global.STG || {};
    global.STG.DevSettingsPanel = DevSettingsPanel;
})(window);
