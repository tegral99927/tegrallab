(function (root) {
  'use strict';

  const escapeHtml = (str) =>
    String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const TYPE_SYMBOLS = {
    operation: '◆',
    protocol: '⬡',
    trouble: '▲'
  };

  const RARITY_SYMBOLS = {
    common: '●',
    uncommon: '◈',
    rare: '★'
  };

  function initApp() {
    const data = root.ECSAGA_DATA;
    const { GameEngine } = root.ECSaga.engine;
    const storage = root.ECSaga.storage;
    const { createI18n } = root.ECSaga.i18n;
    const { renderRevenueChartSvg } = root.ECSaga.charts;
    const { TutorialController } = root.ECSaga.tutorial;

    const settings = storage.loadSettings();
    const i18n = createI18n(data.i18n, settings.lang);
    const tutorial = new TutorialController();

    let engine = null;
    let currentView = 'title';
    let selectedCardUid = null;
    let activeModal = null;
    let codexTypeFilter = 'all';
    let codexModelFilter = 'all';
    let actionLock = false;
    let recordedCurrentRunOutcome = false;

    const els = {
      views: {
        title: document.getElementById('view-title'),
        game: document.getElementById('view-game'),
        howto: document.getElementById('view-howto'),
        cards: document.getElementById('view-cards'),
        products: document.getElementById('view-products'),
        stats: document.getElementById('view-stats'),
        result: document.getElementById('view-result')
      },
      modelPill: document.getElementById('topbar-model-pill'),
      endlessPill: document.getElementById('topbar-endless-pill'),
      linkGarden: document.getElementById('link-garden'),
      btnBrandHome: document.getElementById('btn-brand-home'),
      btnHowto: document.getElementById('btn-nav-howto'),
      btnCards: document.getElementById('btn-nav-cards'),
      btnProducts: document.getElementById('btn-nav-products'),
      btnStats: document.getElementById('btn-nav-stats'),
      btnSettings: document.getElementById('btn-nav-settings'),
      btnLang: document.getElementById('btn-lang-toggle'),
      btnSaveExit: document.getElementById('btn-save-exit'),
      tutorialBar: document.getElementById('tutorial-bar'),
      modalBackdrop: document.getElementById('modal-backdrop'),
      modalBox: document.getElementById('modal-box'),
      toastContainer: document.getElementById('toast-container')
    };

    function withLock(fn) {
      if (actionLock) return;
      actionLock = true;
      try {
        fn();
      } finally {
        setTimeout(() => {
          actionLock = false;
        }, 120);
      }
    }

    function showToast(msg, isError) {
      const div = document.createElement('div');
      div.className = `toast${isError ? ' error' : ''}`;
      div.textContent = msg;
      els.toastContainer.appendChild(div);
      setTimeout(() => {
        div.remove();
      }, 2800);
    }

    function persistIfActive() {
      if (!engine) return;
      if (engine.state.phase !== 'gameover') {
        storage.saveGame(engine.serialize());
      } else {
        storage.clearSavedGame();
      }
    }

    function recordOutcomeIfNeeded() {
      if (!engine || recordedCurrentRunOutcome) return;
      const s = engine.state;
      if (s.phase === 'victory' && s.firstClearRecord) {
        storage.recordRunResult(s.firstClearRecord);
        recordedCurrentRunOutcome = true;
      } else if (s.phase === 'gameover') {
        if (!s.firstClearRecord) {
          storage.recordRunResult({
            seed: s.seed,
            businessModel: s.businessModel,
            victoryRoute: null,
            gameoverReason: s.gameoverReason,
            turn: s.turn,
            rolling12Revenue: engine.getRolling12Revenue(),
            enterpriseValue: s.valuation ? s.valuation.enterpriseValue : 0,
            netExitProceeds: s.valuation ? s.valuation.netExitProceeds : 0,
            cleared: false
          });
        }
        recordedCurrentRunOutcome = true;
      }
    }

    function switchView(viewName) {
      currentView = viewName;
      Object.entries(els.views).forEach(([k, el]) => {
        if (el) el.hidden = k !== viewName;
      });
      renderTopbar();
      renderActiveView();
    }

    function openModal(modalName, payload) {
      activeModal = { name: modalName, payload };
      renderModal();
    }

    function closeModal() {
      activeModal = null;
      els.modalBackdrop.hidden = true;
      els.modalBox.innerHTML = '';
    }

    function renderTopbar() {
      document.documentElement.lang = i18n.getLang();
      els.linkGarden.textContent = i18n.t('backToGarden');
      els.btnHowto.textContent = i18n.t('nav.howto');
      els.btnCards.textContent = i18n.t('nav.cardDex');
      els.btnProducts.textContent = i18n.t('nav.productDex');
      els.btnStats.textContent = i18n.t('nav.stats');
      els.btnSettings.textContent = i18n.t('nav.settings');
      els.btnSaveExit.textContent = i18n.t('nav.saveExit');
      els.btnLang.textContent = i18n.getLang() === 'ja' ? 'EN' : '日本語';

      const inGame = Boolean(engine && currentView === 'game');
      els.btnSaveExit.hidden = !inGame;
      if (engine && (currentView === 'game' || currentView === 'result')) {
        els.modelPill.hidden = false;
        els.modelPill.className = `model-pill ${engine.state.businessModel}`;
        els.modelPill.textContent = i18n.t(`models.${engine.state.businessModel}`);
        els.endlessPill.hidden = !engine.state.endlessMode;
        els.endlessPill.textContent = i18n.t('hud.endless');
      } else {
        els.modelPill.hidden = true;
        els.endlessPill.hidden = true;
      }

      tutorial.render(
        els.tutorialBar,
        i18n,
        (total) => {
          tutorial.next(total);
          if (!tutorial.active) {
            settings.tutorialCompleted = true;
            storage.saveSettings(settings);
          }
          renderTopbar();
        },
        () => {
          tutorial.stop();
          settings.tutorialCompleted = true;
          storage.saveSettings(settings);
          renderTopbar();
        }
      );
    }

    function renderActiveView() {
      if (currentView === 'title') renderTitleView();
      else if (currentView === 'game') renderGameView();
      else if (currentView === 'howto') renderHowtoView();
      else if (currentView === 'cards') renderCardsCodexView();
      else if (currentView === 'products') renderProductsCodexView();
      else if (currentView === 'stats') renderStatsView();
      else if (currentView === 'result') renderResultView();

      if (activeModal) renderModal();
    }

    function startNewRun(withTutorial) {
      const seedInput = document.getElementById('input-title-seed');
      const customSeed = seedInput ? seedInput.value.trim() : '';
      engine = new GameEngine(data, { seed: customSeed || undefined });
      selectedCardUid = null;
      recordedCurrentRunOutcome = false;
      closeModal();
      if (withTutorial) {
        tutorial.start();
      } else {
        tutorial.stop();
      }
      persistIfActive();
      switchView('game');
    }

    function resumeSavedRun() {
      const saved = storage.loadSavedGame();
      if (!saved) return;
      engine = new GameEngine(data, { serializedState: saved.state });
      selectedCardUid = null;
      recordedCurrentRunOutcome = Boolean(engine.state.firstClearRecord);
      tutorial.stop();
      closeModal();
      if (engine.state.phase === 'victory' || engine.state.phase === 'gameover') {
        switchView('result');
      } else {
        switchView('game');
        syncPhaseModals();
      }
    }

    function syncPhaseModals() {
      if (!engine) return;
      const p = engine.state.phase;
      if (p === 'settlement') {
        openModal('settlement');
      } else if (p === 'crisis') {
        openModal('crisis');
      } else if (p === 'reward') {
        openModal('reward');
      } else if (p === 'victory' || p === 'gameover') {
        closeModal();
        recordOutcomeIfNeeded();
        persistIfActive();
        switchView('result');
      } else if (activeModal && ['settlement', 'crisis', 'reward'].includes(activeModal.name)) {
        closeModal();
      }
    }

    /* ---------------- VIEW: TITLE ---------------- */
    function renderTitleView() {
      const saved = storage.loadSavedGame();
      const savedMeta = saved && saved.state && saved.state.state
        ? `${i18n.formatDate(saved.state.state.turn)} / ${i18n.t(`models.${saved.state.state.businessModel}`)} / ${i18n.formatYen(saved.state.state.cash)}`
        : i18n.t('title.noSave');

      els.views.title.innerHTML = `
        <div class="title-shell">
          <div class="hero-card">
            <div class="hero-kicker">SOLO PLAY DCG // NEON COMMERCE TERMINAL</div>
            <h1 class="hero-title">${escapeHtml(i18n.t('gameTitle'))}</h1>
            <p class="hero-subtitle">${escapeHtml(i18n.t('gameSubtitle'))}</p>
            <p class="hero-tagline">${escapeHtml(i18n.t('title.tagline'))}</p>

            <div class="title-controls">
              <div class="title-cta-row">
                <button type="button" class="btn btn-primary" id="btn-start-new">▶ ${escapeHtml(i18n.t('title.startRandom'))}</button>
                <button type="button" class="btn btn-magenta" id="btn-start-tutorial">◈ ${escapeHtml(i18n.t('title.startTutorial'))}</button>
                <button type="button" class="btn" id="btn-resume-save" ${saved ? '' : 'disabled'}>
                  ↻ ${escapeHtml(i18n.t('title.resumeBtn'))} <span class="mono" style="font-size:11px;opacity:0.8">(${escapeHtml(savedMeta)})</span>
                </button>
              </div>
              <div class="seed-row">
                <label for="input-title-seed">${escapeHtml(i18n.t('title.seedLabel'))}</label>
                <input type="text" id="input-title-seed" class="seed-input" maxlength="32" placeholder="${escapeHtml(i18n.t('title.seedPlaceholder'))}" autocomplete="off">
              </div>
            </div>
          </div>

          <div class="model-grid">
            <div class="info-panel magenta-head">
              <h3>⬡ ${escapeHtml(i18n.t('title.modelRdTitle'))}</h3>
              <p>${escapeHtml(i18n.t('title.modelRdDesc'))}</p>
            </div>
            <div class="info-panel">
              <h3>◆ ${escapeHtml(i18n.t('title.modelWhTitle'))}</h3>
              <p>${escapeHtml(i18n.t('title.modelWhDesc'))}</p>
            </div>
          </div>
        </div>
      `;

      document.getElementById('btn-start-new').addEventListener('click', () => withLock(() => startNewRun(false)));
      document.getElementById('btn-start-tutorial').addEventListener('click', () => withLock(() => startNewRun(true)));
      const resumeBtn = document.getElementById('btn-resume-save');
      if (resumeBtn && saved) {
        resumeBtn.addEventListener('click', () => withLock(() => resumeSavedRun()));
      }
    }

    /* ---------------- VIEW: MAIN GAME ---------------- */
    function renderCardHtml(cardDef, options) {
      const opts = options || {};
      const typeSym = TYPE_SYMBOLS[cardDef.type] || '◆';
      const rarSym = RARITY_SYMBOLS[cardDef.rarity] || '●';
      const typeLabel = i18n.t(`cardTypes.${cardDef.type}`);
      const catLabel = i18n.t(`categories.${cardDef.category}`);
      const cashCost = opts.cashCost != null ? opts.cashCost : (cardDef.cashCost || 0);
      const selectedClass = opts.selected ? ' is-selected' : '';
      const unplayableClass = opts.unplayable ? ' is-unplayable' : '';
      const uidAttr = opts.uid ? `data-uid="${escapeHtml(opts.uid)}"` : `data-card-id="${escapeHtml(cardDef.id)}"`;

      return `
        <button type="button" class="cyber-card type-${cardDef.type} rarity-${cardDef.rarity}${selectedClass}${unplayableClass}" ${uidAttr}>
          <div class="card-top-bar">
            <span class="card-type-label">${typeSym} ${escapeHtml(cardDef.type === 'operation' ? catLabel : typeLabel)}</span>
            <span class="card-rarity-label">${rarSym} ${escapeHtml(i18n.t(`rarities.${cardDef.rarity}`))}</span>
          </div>
          <div class="card-name">${escapeHtml(i18n.loc(cardDef.name))}</div>
          <div class="card-desc">${escapeHtml(i18n.loc(cardDef.desc))}</div>
          <div class="card-costs">
            <span class="cost-ap">AP ${cardDef.apCost || 0}</span>
            <span class="cost-cash">${cashCost > 0 ? escapeHtml(i18n.formatYen(cashCost, true)) : '¥0'}</span>
          </div>
          ${opts.lockReason ? `<div class="card-lock-note">✕ ${escapeHtml(opts.lockReason)}</div>` : ''}
        </button>
      `;
    }

    function renderGameView() {
      if (!engine) {
        switchView('title');
        return;
      }
      const s = engine.state;
      const forecast = engine.getForecast();
      const rolling12 = engine.getRolling12Revenue();
      const val = s.valuation;
      const opsCap = engine.getEffectiveOpsCapacity();
      const ceoPct = Math.min(100, Math.round((rolling12 / engine.config.rules.ceoTargetRolling12Revenue) * 100));
      const exitPct = Math.min(100, Math.max(0, Math.round((val.netExitProceeds / engine.config.rules.exitTargetNetProceeds) * 100)));
      const canExitNow = s.phase === 'decision' && val.netExitProceeds >= engine.config.rules.exitTargetNetProceeds;

      // AP pips
      const maxPips = Math.max(3, s.ap);
      let apPipsHtml = '';
      for (let i = 0; i < maxPips; i++) {
        apPipsHtml += `<span class="ap-pip${i < s.ap ? '' : ' empty'}"></span>`;
      }

      // Event banner
      const ev = s.currentEvent;
      let eventHtml = '';
      if (ev) {
        const kindTag = ev.kind === 'positive' ? '+ POSITIVE' : ev.kind === 'negative' ? '! NEGATIVE' : '? CHOICE';
        let choicesHtml = '';
        if (ev.kind === 'choice' && s.phase === 'event') {
          choicesHtml = `<div class="event-choices">${ev.choices
            .map((ch) => {
              const disabled = ch.requiresCash && s.cash < ch.requiresCash ? 'disabled' : '';
              return `<button type="button" class="btn btn-sm btn-primary btn-event-choice" data-choice-id="${escapeHtml(ch.id)}" ${disabled}>${escapeHtml(i18n.loc(ch.label))}</button>`;
            })
            .join('')}</div>`;
        }
        eventHtml = `
          <div class="event-banner kind-${ev.kind}">
            <div class="event-top">
              <span class="event-badge ${ev.kind}">${kindTag}</span>
              <span class="event-name">${escapeHtml(i18n.loc(ev.name))}</span>
              <span class="panel-meta">${escapeHtml(i18n.t(`phases.${s.phase}`))}</span>
            </div>
            <p class="event-desc">${escapeHtml(i18n.loc(ev.desc))}</p>
            ${choicesHtml}
          </div>
        `;
      }

      // Products list
      let productsHtml = '';
      if (s.products.length === 0) {
        productsHtml = `<p class="empty-note">${escapeHtml(i18n.t('board.noProducts'))}</p>`;
      } else {
        productsHtml = `<div class="product-list">${s.products
          .map((prod) => {
            const line = forecast.lineItems.find((x) => x.productInstanceId === prod.instanceId);
            const uPrice = line ? line.unitPrice : prod.basePrice;
            const uCost = line ? line.unitCost : prod.unitCost;
            const marginPct = uPrice > 0 ? Math.round(((uPrice - uCost) / uPrice) * 100) : 0;
            const estDemand = line ? line.demand : 0;
            const estSold = line ? line.unitsSold : 0;
            const stockLabel = prod.model === 'wholesale'
              ? `${i18n.t('board.stock')}: <strong>${prod.stock}</strong>`
              : `${i18n.t('board.onDemand')}`;
            const priceBtns = engine.config.priceOptions
              .map((opt) => {
                const label = opt > 0 ? `+${Math.round(opt * 100)}%` : `${Math.round(opt * 100)}%`;
                const active = prod.priceModifier === opt ? ' is-active' : '';
                return `<button type="button" class="price-btn${active}" data-prod-id="${escapeHtml(prod.instanceId)}" data-price-mod="${opt}" ${s.phase !== 'decision' ? 'disabled' : ''}>${label}</button>`;
              })
              .join('');

            return `
              <div class="product-row">
                <div class="product-row-head">
                  <div>
                    <span class="product-name">${escapeHtml(i18n.loc(prod.name))}</span>
                    <span class="tag-chip">T${prod.tier} · ${escapeHtml(i18n.t(`categories.${prod.category}`))}</span>
                  </div>
                  <button type="button" class="btn btn-xs btn-discontinue" data-prod-id="${escapeHtml(prod.instanceId)}" ${s.phase !== 'decision' ? 'disabled' : ''}>${escapeHtml(i18n.t('board.removeProduct'))}</button>
                </div>
                <div class="product-stats">
                  <span>${escapeHtml(i18n.formatYen(uPrice))}</span>
                  <span>${escapeHtml(i18n.t('board.margin'))}: <strong>${marginPct}%</strong></span>
                  <span>${stockLabel}</span>
                  <span>${escapeHtml(i18n.t('board.estDemand'))}: <strong>${estSold}/${estDemand}</strong></span>
                  <span>${escapeHtml(i18n.t('board.lifespan'))}: <strong>${prod.remainingLifespan}${escapeHtml(i18n.t('board.monthsUnit'))}</strong></span>
                </div>
                <div class="price-controls">
                  <span style="font-size:11px;color:var(--text-muted);margin-right:4px;">${escapeHtml(i18n.t('board.priceAdjust'))}:</span>
                  ${priceBtns}
                </div>
              </div>
            `;
          })
          .join('')}</div>`;
      }

      // Dev Queue (R&D)
      let devQueueHtml = '';
      if (s.businessModel === 'rd' || s.devQueue.length > 0) {
        devQueueHtml = `
          <div class="dev-queue-box">
            <div class="panel-meta">${escapeHtml(i18n.t('board.devQueue'))} (${s.devQueue.length})</div>
            ${s.devQueue.length === 0
              ? `<p class="empty-note">—</p>`
              : s.devQueue
                  .map(
                    (d) => `
                  <div class="dev-item">
                    <span>⬡ ${escapeHtml(i18n.loc(d.name))} (Q:${Math.round(d.qualityMultiplier * 100)}%)</span>
                    <strong class="mono">${d.turnsRemaining}${escapeHtml(i18n.t('board.monthsUnit'))}</strong>
                  </div>`
                  )
                  .join('')}
          </div>
        `;
      }

      // Protocols
      const protocolsHtml = s.protocols.length === 0
        ? `<p class="empty-note">${escapeHtml(i18n.t('board.noProtocols'))}</p>`
        : `<div class="protocol-list">${s.protocols
            .map((p) => {
              const def = engine.cardMap[p.cardId];
              return `
                <div class="protocol-item">
                  <div>
                    <strong>⬡ ${escapeHtml(i18n.loc(def.name))}</strong>
                    <div style="font-size:11px;color:var(--text-secondary);">${escapeHtml(i18n.loc(def.desc))}</div>
                  </div>
                  <button type="button" class="btn btn-xs btn-retire-proto" data-proto-id="${escapeHtml(p.instanceId)}" ${s.phase !== 'decision' ? 'disabled' : ''}>${escapeHtml(i18n.t('board.retireProtocol'))}</button>
                </div>
              `;
            })
            .join('')}</div>`;

      // Selected Card Inspector
      let selectedCard = s.hand.find((c) => c.uid === selectedCardUid) || null;
      if (!selectedCard && selectedCardUid) selectedCardUid = null;
      let inspectorHtml = `<span class="empty-note">${escapeHtml(i18n.t('board.selectCardHint'))}</span>`;
      if (selectedCard) {
        const def = engine.cardMap[selectedCard.cardId];
        const check = engine.canPlayCard(selectedCard.uid);
        const cashCost = engine.getCardCashCost(def);
        const reasonText = check.ok ? '' : i18n.t(`reasons.${check.reason}`, check.reason);
        inspectorHtml = `
          <div class="inspector-info">
            <div class="inspector-title">
              ${TYPE_SYMBOLS[def.type]} ${escapeHtml(i18n.loc(def.name))}
              <span class="tag-chip">AP ${def.apCost || 0}</span>
              <span class="tag-chip">${escapeHtml(i18n.formatYen(cashCost, true))}</span>
            </div>
            <div class="inspector-desc">${escapeHtml(i18n.loc(def.desc))}</div>
            ${reasonText ? `<div class="inspector-reason">✕ ${escapeHtml(reasonText)}</div>` : ''}
          </div>
          <div>
            <button type="button" class="btn btn-primary" id="btn-play-selected" ${check.ok ? '' : 'disabled'}>
              ▶ ${escapeHtml(check.ok ? i18n.t('board.playCard') : i18n.t('board.cannotPlay'))}
            </button>
          </div>
        `;
      }

      // Hand Cards
      const handHtml = s.hand
        .map((c) => {
          const def = engine.cardMap[c.cardId];
          const check = engine.canPlayCard(c.uid);
          const cashCost = engine.getCardCashCost(def);
          const lockReason = check.ok ? '' : i18n.t(`reasons.${check.reason}`, check.reason);
          return renderCardHtml(def, {
            uid: c.uid,
            cashCost,
            selected: c.uid === selectedCardUid,
            unplayable: !check.ok,
            lockReason
          });
        })
        .join('');

      const spotDisabled = s.phase !== 'decision' || s.ap < 1 || s.cash < engine.config.economy.emergencySpotCost ? 'disabled' : '';
      const loanDisabled = s.phase !== 'decision' || engine.getAvailableCredit() < 300000 ? 'disabled' : '';
      const opsWarnClass = forecast.desiredUnits > opsCap ? 'val-warn' : '';

      els.views.game.innerHTML = `
        <div class="game-layout">
          <!-- Top HUD -->
          <section class="hud-strip" aria-label="KPI HUD">
            <div class="hud-row-main">
              <div class="kpi-box">
                <div class="kpi-label">${escapeHtml(i18n.t('hud.date'))}</div>
                <div class="kpi-value">${escapeHtml(i18n.formatDate(s.turn))}</div>
                <div class="kpi-sub mono">${escapeHtml(i18n.t('hud.turn'))} #${s.turn} · ${escapeHtml(s.seed)}</div>
              </div>
              <div class="kpi-box ${s.cash < 500000 ? 'danger' : 'highlight-cyan'}">
                <div class="kpi-label">${escapeHtml(i18n.t('hud.cash'))}</div>
                <div class="kpi-value">${escapeHtml(i18n.formatYen(s.cash))}</div>
                <div class="kpi-sub">${escapeHtml(i18n.t('hud.debt'))}: <span class="mono">${escapeHtml(i18n.formatYen(s.debt, true))}</span></div>
              </div>
              <div class="kpi-box">
                <div class="kpi-label">${escapeHtml(i18n.t('hud.rolling12'))}</div>
                <div class="kpi-value">${escapeHtml(i18n.formatYen(rolling12))}</div>
                <div class="kpi-sub">${escapeHtml(i18n.t('hud.cumRev'))}: <span class="mono">${escapeHtml(i18n.formatYen(s.cumulativeRevenue, true))}</span></div>
              </div>
              <div class="kpi-box highlight-magenta">
                <div class="kpi-label">${escapeHtml(i18n.t('hud.ev'))}</div>
                <div class="kpi-value">${escapeHtml(i18n.formatYen(val.enterpriseValue))}</div>
                <div class="kpi-sub">${escapeHtml(i18n.t('hud.exitNet'))}: <strong class="mono">${escapeHtml(i18n.formatYen(val.netExitProceeds, true))}</strong></div>
              </div>
              <div class="kpi-box highlight-cyan">
                <div class="kpi-label">${escapeHtml(i18n.t('hud.ap'))}</div>
                <div class="kpi-value">${s.ap} / ${engine.config.rules.baseApPerTurn}</div>
                <div class="ap-pips">${apPipsHtml}</div>
              </div>
            </div>

            <div class="hud-row-goals">
              <div class="goal-bar-wrap">
                <div class="goal-bar-head">
                  <span>${escapeHtml(i18n.t('hud.ceoGoal'))}</span>
                  <span class="mono">${ceoPct}%</span>
                </div>
                <div class="progress-track"><div class="progress-fill ceo" style="width:${ceoPct}%"></div></div>
              </div>
              <div class="goal-bar-wrap">
                <div class="goal-bar-head">
                  <span>${escapeHtml(i18n.t('hud.exitGoal'))}</span>
                  <span class="mono">${exitPct}%</span>
                </div>
                <div class="progress-track"><div class="progress-fill exit" style="width:${exitPct}%"></div></div>
              </div>
              <div class="hud-tools">
                <button type="button" class="btn btn-sm ${canExitNow ? 'btn-magenta' : ''}" id="btn-open-exit">⬡ ${escapeHtml(i18n.t('nav.exitBtn'))}</button>
                <button type="button" class="btn btn-sm" id="btn-open-history">${escapeHtml(i18n.t('nav.history'))}</button>
                <button type="button" class="btn btn-sm" id="btn-open-chart">${escapeHtml(i18n.t('nav.chart'))}</button>
              </div>
            </div>
          </section>

          <!-- Market Event -->
          ${eventHtml}

          <!-- Center Workspace -->
          <div class="center-grid">
            <!-- Left: Products & R&D -->
            <section class="panel" aria-label="Product Portfolio">
              <div class="panel-head">
                <h2 class="panel-title">${escapeHtml(i18n.t('board.products'))}</h2>
                <span class="panel-meta">${s.products.length} / ${engine.config.rules.maxActiveProducts}</span>
              </div>
              ${productsHtml}
              ${devQueueHtml}
            </section>

            <!-- Right: Protocols & Metrics/Forecast -->
            <div class="side-stack">
              <section class="panel" aria-label="Active Protocols">
                <div class="panel-head">
                  <h2 class="panel-title">${escapeHtml(i18n.t('board.protocols'))}</h2>
                  <span class="panel-meta">${s.protocols.length} / ${engine.config.rules.maxActiveProtocols}</span>
                </div>
                ${protocolsHtml}
              </section>

              <section class="panel" aria-label="Metrics and Forecast">
                <div class="panel-head">
                  <h2 class="panel-title">${escapeHtml(i18n.t('board.metrics'))}</h2>
                  <span class="panel-meta">${escapeHtml(i18n.t('hud.insight'))}: ${s.marketInsight || 0}</span>
                </div>
                <div class="metrics-grid">
                  <div class="metric-cell">
                    <div class="m-k">${escapeHtml(i18n.t('hud.brand'))}</div>
                    <div class="m-v">${s.brand.toFixed(1)}</div>
                  </div>
                  <div class="metric-cell">
                    <div class="m-k">${escapeHtml(i18n.t('hud.customers'))}</div>
                    <div class="m-v">${s.customers.toLocaleString()}</div>
                  </div>
                  <div class="metric-cell">
                    <div class="m-k">${escapeHtml(i18n.t('hud.ops'))}</div>
                    <div class="m-v ${opsWarnClass}">${opsCap.toLocaleString()}</div>
                  </div>
                  <div class="metric-cell">
                    <div class="m-k">${escapeHtml(i18n.t('hud.monthlyProfit'))}</div>
                    <div class="m-v ${s.lastMonthlyProfit >= 0 ? 'val-pos' : 'val-neg'}">${escapeHtml(i18n.formatYen(s.lastMonthlyProfit, true))}</div>
                  </div>
                </div>
                <table class="forecast-table">
                  <tr><td>${escapeHtml(i18n.t('board.forecastUnits'))}</td><td class="${opsWarnClass}">${forecast.unitsSold} / ${opsCap} (${forecast.desiredUnits})</td></tr>
                  <tr><td>${escapeHtml(i18n.t('board.forecastRev'))}</td><td>${escapeHtml(i18n.formatYen(forecast.revenue))}</td></tr>
                  <tr><td>${escapeHtml(i18n.t('board.forecastFixed'))}</td><td>-${escapeHtml(i18n.formatYen(forecast.fixedCost))}</td></tr>
                  <tr><td>${escapeHtml(i18n.t('board.forecastLogistics'))}</td><td>-${escapeHtml(i18n.formatYen(forecast.logisticsAndStorage))}</td></tr>
                  <tr><td>${escapeHtml(i18n.t('board.forecastInterest'))}</td><td>-${escapeHtml(i18n.formatYen(forecast.interest))}</td></tr>
                  <tr>
                    <td><strong>${escapeHtml(i18n.t('board.forecastProfit'))}</strong></td>
                    <td class="${forecast.estimatedProfit >= 0 ? 'val-pos' : 'val-neg'}">${escapeHtml(i18n.formatYen(forecast.estimatedProfit))}</td>
                  </tr>
                </table>

                <div class="emergency-bar">
                  <button type="button" class="btn btn-xs" id="btn-spot-action" ${spotDisabled}>⚡ ${escapeHtml(i18n.t('board.spotAction'))} (${escapeHtml(i18n.formatYen(engine.config.economy.emergencySpotCost, true))})</button>
                  <button type="button" class="btn btn-xs" id="btn-quick-loan" ${loanDisabled}>+ ${escapeHtml(i18n.t('board.emergencyLoan'))}</button>
                  <button type="button" class="btn btn-xs" id="btn-quick-liquidate" ${s.phase !== 'decision' ? 'disabled' : ''}>◈ ${escapeHtml(i18n.t('board.emergencyLiquidate'))}</button>
                </div>
              </section>
            </div>
          </div>

          <!-- Bottom Hand & Action Area -->
          <section class="hand-zone" aria-label="Hand and Turn Controls">
            <div class="hand-header">
              <div class="pile-pills">
                <button type="button" class="pile-pill" id="btn-inspect-deck">
                  ${escapeHtml(i18n.t('board.drawPile'))}: <strong>${s.drawPile.length}</strong> ·
                  ${escapeHtml(i18n.t('board.discardPile'))}: <strong>${s.discardPile.length}</strong> ·
                  ${escapeHtml(i18n.t('board.exhaustPile'))}: <strong>${s.exhaustPile.length}</strong>
                </button>
              </div>
              <button type="button" class="btn btn-primary" id="btn-end-turn" ${s.phase !== 'decision' ? 'disabled' : ''}>
                ⏭ ${escapeHtml(i18n.t('board.endTurn'))}
              </button>
            </div>

            <div class="card-inspector">${inspectorHtml}</div>

            <div class="hand-cards" id="hand-cards-grid">${handHtml}</div>
          </section>
        </div>
      `;

      // Bind game board listeners
      document.querySelectorAll('.btn-event-choice').forEach((btn) => {
        btn.addEventListener('click', () =>
          withLock(() => {
            const res = engine.chooseEventOption(btn.dataset.choiceId);
            if (!res.ok) {
              showToast(i18n.t(`reasons.${res.reason}`, res.reason), true);
              return;
            }
            tutorial.onPlayerEvent('event_resolved', (i18n.t('tutorial.steps') || []).length);
            persistIfActive();
            renderTopbar();
            renderGameView();
          })
        );
      });

      document.querySelectorAll('.price-btn').forEach((btn) => {
        btn.addEventListener('click', () =>
          withLock(() => {
            const res = engine.setProductPrice(btn.dataset.prodId, Number(btn.dataset.priceMod));
            if (res.ok) {
              tutorial.onPlayerEvent('price_changed', (i18n.t('tutorial.steps') || []).length);
              persistIfActive();
              renderTopbar();
              renderGameView();
            }
          })
        );
      });

      document.querySelectorAll('.btn-discontinue').forEach((btn) => {
        btn.addEventListener('click', () =>
          withLock(() => {
            const res = engine.discontinueProduct(btn.dataset.prodId);
            if (res.ok) {
              persistIfActive();
              renderGameView();
            }
          })
        );
      });

      document.querySelectorAll('.btn-retire-proto').forEach((btn) => {
        btn.addEventListener('click', () =>
          withLock(() => {
            const res = engine.retireProtocol(btn.dataset.protoId);
            if (res.ok) {
              persistIfActive();
              renderGameView();
            }
          })
        );
      });

      document.querySelectorAll('#hand-cards-grid .cyber-card').forEach((cardEl) => {
        cardEl.addEventListener('click', () => {
          const uid = cardEl.dataset.uid;
          if (selectedCardUid === uid) {
            // Second click on already-selected playable card plays it smoothly
            attemptPlaySelectedCard();
          } else {
            selectedCardUid = uid;
            renderGameView();
          }
        });
      });

      const playBtn = document.getElementById('btn-play-selected');
      if (playBtn) {
        playBtn.addEventListener('click', () => attemptPlaySelectedCard());
      }

      document.getElementById('btn-end-turn').addEventListener('click', () =>
        withLock(() => {
          const res = engine.endDecisionPhase();
          if (!res.ok) return;
          selectedCardUid = null;
          tutorial.onPlayerEvent('turn_settled', (i18n.t('tutorial.steps') || []).length);
          persistIfActive();
          renderTopbar();
          renderGameView();
          syncPhaseModals();
        })
      );

      document.getElementById('btn-spot-action').addEventListener('click', () =>
        withLock(() => {
          const res = engine.useEmergencySpotAction();
          if (!res.ok) {
            showToast(i18n.t(`reasons.${res.reason}`, res.reason), true);
            return;
          }
          persistIfActive();
          renderGameView();
        })
      );

      document.getElementById('btn-quick-loan').addEventListener('click', () =>
        withLock(() => {
          const res = engine.takeEmergencyLoan();
          if (!res.ok) {
            showToast(i18n.t(`reasons.${res.reason}`, res.reason), true);
            return;
          }
          showToast(`+${i18n.formatYen(res.amount)}`);
          persistIfActive();
          renderGameView();
        })
      );

      document.getElementById('btn-quick-liquidate').addEventListener('click', () =>
        withLock(() => {
          const res = engine.liquidateAssets();
          if (!res.ok) {
            showToast(i18n.getLang() === 'ja' ? '処分可能な資産がありません' : 'No assets available to liquidate', true);
            return;
          }
          showToast(`+${i18n.formatYen(res.raised)}`);
          persistIfActive();
          renderGameView();
        })
      );

      document.getElementById('btn-inspect-deck').addEventListener('click', () => openModal('deck'));
      document.getElementById('btn-open-history').addEventListener('click', () => openModal('history'));
      document.getElementById('btn-open-chart').addEventListener('click', () => openModal('chart'));
      document.getElementById('btn-open-exit').addEventListener('click', () => openModal('exit'));
    }

    function attemptPlaySelectedCard() {
      if (!selectedCardUid || !engine) return;
      const card = engine.state.hand.find((c) => c.uid === selectedCardUid);
      if (!card) return;
      const check = engine.canPlayCard(card.uid);
      if (!check.ok) {
        showToast(i18n.t(`reasons.${check.reason}`, check.reason), true);
        return;
      }
      const def = engine.cardMap[card.cardId];
      if (def.effectType === 'ops_restructure') {
        openModal('compress', { sourceUid: card.uid });
        return;
      }
      withLock(() => {
        const res = engine.playCard(card.uid);
        if (!res.ok) {
          showToast(i18n.t(`reasons.${res.reason}`, res.reason), true);
          return;
        }
        selectedCardUid = null;
        tutorial.onPlayerEvent('card_played', (i18n.t('tutorial.steps') || []).length);
        persistIfActive();
        renderTopbar();
        renderGameView();
      });
    }

    /* ---------------- MODALS ---------------- */
    function renderModal() {
      if (!activeModal) return;
      const { name, payload } = activeModal;
      els.modalBackdrop.hidden = false;

      if (name === 'settlement' && engine && engine.state.lastSettlement) {
        const st = engine.state.lastSettlement;
        els.modalBox.innerHTML = `
          <div class="modal-head">
            <h2>${escapeHtml(i18n.t('settlement.title'))} — ${escapeHtml(i18n.formatDate(st.turn))}</h2>
          </div>
          <table class="data-table">
            <tr><td>${escapeHtml(i18n.t('settlement.unitsSold'))}</td><td class="num">${st.unitsSold.toLocaleString()} / ${st.opsCap.toLocaleString()}</td></tr>
            <tr><td>${escapeHtml(i18n.t('settlement.revenue'))}</td><td class="num val-pos">${escapeHtml(i18n.formatYen(st.revenue))}</td></tr>
            <tr><td>${escapeHtml(i18n.t('settlement.cogs'))}</td><td class="num">-${escapeHtml(i18n.formatYen(st.cogs))}</td></tr>
            <tr><td>${escapeHtml(i18n.t('settlement.logistics'))}</td><td class="num">-${escapeHtml(i18n.formatYen(st.logisticsCost + st.storageCost))}</td></tr>
            <tr><td>${escapeHtml(i18n.t('settlement.opex'))}</td><td class="num">-${escapeHtml(i18n.formatYen(st.opExSpent))}</td></tr>
            <tr><td>${escapeHtml(i18n.t('settlement.fixed'))}</td><td class="num">-${escapeHtml(i18n.formatYen(st.fixedCost))}</td></tr>
            <tr><td>${escapeHtml(i18n.t('settlement.interest'))}</td><td class="num">-${escapeHtml(i18n.formatYen(st.interest))}</td></tr>
            <tr><td>${escapeHtml(i18n.t('settlement.returns'))}</td><td class="num">-${escapeHtml(i18n.formatYen(st.returnLoss + st.troubleCashLoss))}</td></tr>
            ${st.inventoryWriteOff > 0 ? `<tr><td>${escapeHtml(i18n.t('settlement.writeoff'))}</td><td class="num val-neg">-${escapeHtml(i18n.formatYen(st.inventoryWriteOff))}</td></tr>` : ''}
            <tr><th>${escapeHtml(i18n.t('settlement.profit'))}</th><th class="num ${st.profit >= 0 ? 'val-pos' : 'val-neg'}">${escapeHtml(i18n.formatYen(st.profit))}</th></tr>
            <tr><th>${escapeHtml(i18n.t('settlement.cashEnd'))}</th><th class="num">${escapeHtml(i18n.formatYen(st.cashEnd))}</th></tr>
          </table>
          <div style="margin-top:16px;text-align:right;">
            <button type="button" class="btn btn-primary" id="btn-settlement-next">▶ ${escapeHtml(i18n.t('settlement.proceed'))}</button>
          </div>
        `;
        document.getElementById('btn-settlement-next').addEventListener('click', () =>
          withLock(() => {
            engine.proceedToReward();
            persistIfActive();
            renderGameView();
            syncPhaseModals();
          })
        );
        return;
      }

      if (name === 'crisis' && engine) {
        const s = engine.state;
        const availCredit = engine.getAvailableCredit();
        els.modalBox.innerHTML = `
          <div class="modal-head">
            <h2 style="color:var(--accent-red)">▲ ${escapeHtml(i18n.t('crisis.title'))}</h2>
          </div>
          <p>${escapeHtml(i18n.t('crisis.desc'))}</p>
          <p style="font-size:16px;">${escapeHtml(i18n.t('crisis.deficit'))}: <strong class="mono val-neg">${escapeHtml(i18n.formatYen(s.cash))}</strong></p>
          <div style="display:flex;flex-wrap:wrap;gap:10px;margin:16px 0;">
            <button type="button" class="btn btn-primary" id="btn-crisis-loan" ${availCredit <= 0 ? 'disabled' : ''}>+ ${escapeHtml(i18n.t('board.emergencyLoan'))} (max ${escapeHtml(i18n.formatYen(availCredit, true))})</button>
            <button type="button" class="btn" id="btn-crisis-liq">◈ ${escapeHtml(i18n.t('board.emergencyLiquidate'))}</button>
            <button type="button" class="btn" id="btn-crisis-down">▼ ${escapeHtml(i18n.t('board.emergencyDownsize'))}</button>
            <button type="button" class="btn btn-danger" id="btn-crisis-giveup">${escapeHtml(i18n.t('crisis.acceptBankruptcy'))}</button>
          </div>
        `;
        document.getElementById('btn-crisis-loan').addEventListener('click', () =>
          withLock(() => {
            engine.takeEmergencyLoan();
            persistIfActive();
            renderGameView();
            syncPhaseModals();
          })
        );
        document.getElementById('btn-crisis-liq').addEventListener('click', () =>
          withLock(() => {
            const res = engine.liquidateAssets();
            if (!res.ok) showToast('N/A', true);
            persistIfActive();
            renderGameView();
            syncPhaseModals();
          })
        );
        document.getElementById('btn-crisis-down').addEventListener('click', () =>
          withLock(() => {
            const res = engine.downsizeOperations();
            if (!res.ok) showToast('N/A', true);
            persistIfActive();
            renderGameView();
            syncPhaseModals();
          })
        );
        document.getElementById('btn-crisis-giveup').addEventListener('click', () =>
          withLock(() => {
            engine.declareBankruptcy();
            syncPhaseModals();
          })
        );
        return;
      }

      if (name === 'reward' && engine) {
        const opts = engine.state.rewardOptions || [];
        els.modalBox.innerHTML = `
          <div class="modal-head">
            <h2>◈ ${escapeHtml(i18n.t('reward.title'))}</h2>
          </div>
          <p class="empty-note">${escapeHtml(i18n.t('reward.subtitle'))}</p>
          <div class="reward-grid">
            ${opts
              .map((id) => {
                const def = engine.cardMap[id];
                const cost = engine.getCardCashCost(def);
                return renderCardHtml(def, { cashCost: cost });
              })
              .join('')}
          </div>
          <div style="text-align:right;margin-top:12px;">
            <button type="button" class="btn" id="btn-reward-skip">⏭ ${escapeHtml(i18n.t('reward.skip'))}</button>
          </div>
        `;
        els.modalBox.querySelectorAll('.cyber-card').forEach((el) => {
          el.addEventListener('click', () =>
            withLock(() => {
              engine.pickRewardCard(el.dataset.cardId);
              tutorial.onPlayerEvent('reward_resolved', (i18n.t('tutorial.steps') || []).length);
              closeModal();
              persistIfActive();
              renderTopbar();
              renderGameView();
            })
          );
        });
        document.getElementById('btn-reward-skip').addEventListener('click', () =>
          withLock(() => {
            engine.skipReward();
            tutorial.onPlayerEvent('reward_resolved', (i18n.t('tutorial.steps') || []).length);
            closeModal();
            persistIfActive();
            renderTopbar();
            renderGameView();
          })
        );
        return;
      }

      if (name === 'compress' && engine && payload) {
        const s = engine.state;
        const candidates = [
          ...s.hand.filter((c) => c.uid !== payload.sourceUid).map((c) => ({ c, zone: i18n.t('board.hand') })),
          ...s.discardPile.map((c) => ({ c, zone: i18n.t('board.discardPile') }))
        ];
        els.modalBox.innerHTML = `
          <div class="modal-head">
            <h2>${escapeHtml(i18n.t('common.chooseTarget'))}</h2>
            <button type="button" class="btn btn-sm" id="btn-modal-close">${escapeHtml(i18n.t('common.cancel'))}</button>
          </div>
          <div class="codex-grid">
            ${candidates
              .map(({ c, zone }) => {
                const def = engine.cardMap[c.cardId];
                return `
                  <button type="button" class="cyber-card type-${def.type} rarity-${def.rarity} btn-compress-pick" data-target-uid="${escapeHtml(c.uid)}">
                    <div class="card-top-bar">
                      <span class="card-type-label">${TYPE_SYMBOLS[def.type]} ${escapeHtml(zone)}</span>
                      <span class="card-rarity-label">${escapeHtml(i18n.t('common.removeFromDeck'))}</span>
                    </div>
                    <div class="card-name">${escapeHtml(i18n.loc(def.name))}</div>
                    <div class="card-desc">${escapeHtml(i18n.loc(def.desc))}</div>
                  </button>
                `;
              })
              .join('')}
          </div>
        `;
        document.getElementById('btn-modal-close').addEventListener('click', closeModal);
        els.modalBox.querySelectorAll('.btn-compress-pick').forEach((btn) => {
          btn.addEventListener('click', () =>
            withLock(() => {
              const res = engine.playCard(payload.sourceUid, { targetCardUid: btn.dataset.targetUid });
              closeModal();
              if (res.ok) {
                selectedCardUid = null;
                persistIfActive();
                renderGameView();
              }
            })
          );
        });
        return;
      }

      if (name === 'exit' && engine) {
        const val = engine.refreshValuation();
        const ready = engine.state.phase === 'decision' && val.netExitProceeds >= engine.config.rules.exitTargetNetProceeds;
        els.modalBox.innerHTML = `
          <div class="modal-head">
            <h2>⬡ ${escapeHtml(i18n.t('exitModal.title'))}</h2>
            <button type="button" class="btn btn-sm" id="btn-modal-close">${escapeHtml(i18n.t('exitModal.close'))}</button>
          </div>
          <table class="data-table">
            <tr><td>${escapeHtml(i18n.t('exitModal.operatingVal'))}</td><td class="num">${escapeHtml(i18n.formatYen(val.operatingValue))}</td></tr>
            <tr><td>${escapeHtml(i18n.t('exitModal.brandCustomerVal'))}</td><td class="num">${escapeHtml(i18n.formatYen(val.intangibleValue))}</td></tr>
            <tr><td>${escapeHtml(i18n.t('exitModal.inventoryVal'))}</td><td class="num">${escapeHtml(i18n.formatYen(val.inventoryBookValue))}</td></tr>
            <tr><th>${escapeHtml(i18n.t('exitModal.evTotal'))}</th><th class="num">${escapeHtml(i18n.formatYen(val.enterpriseValue))}</th></tr>
            <tr><td>${escapeHtml(i18n.t('exitModal.debtDeduct'))}</td><td class="num val-neg">-${escapeHtml(i18n.formatYen(val.debtPayoff))}</td></tr>
            <tr><td>${escapeHtml(i18n.t('exitModal.feeDeduct'))}</td><td class="num val-neg">-${escapeHtml(i18n.formatYen(val.advisoryFee))}</td></tr>
            <tr><th>${escapeHtml(i18n.t('exitModal.netProceeds'))}</th><th class="num ${ready ? 'val-pos' : ''}">${escapeHtml(i18n.formatYen(val.netExitProceeds))}</th></tr>
          </table>
          <p class="empty-note" style="margin-top:10px;">${escapeHtml(i18n.t('exitModal.target'))}</p>
          ${!ready ? `<p class="val-warn" style="font-size:12.5px;">${escapeHtml(i18n.t('exitModal.notReady'))}</p>` : ''}
          <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:10px;">
            <button type="button" class="btn btn-magenta" id="btn-execute-exit" ${ready ? '' : 'disabled'}>★ ${escapeHtml(i18n.t('exitModal.execute'))}</button>
          </div>
        `;
        document.getElementById('btn-modal-close').addEventListener('click', closeModal);
        document.getElementById('btn-execute-exit').addEventListener('click', () =>
          withLock(() => {
            const res = engine.executeExitSale();
            if (res.ok) {
              closeModal();
              syncPhaseModals();
            }
          })
        );
        return;
      }

      if (name === 'deck' && engine) {
        const s = engine.state;
        const renderGroup = (title, list) => `
          <h3 style="margin:12px 0 6px;font-size:13px;color:var(--accent-cyan);">${escapeHtml(title)} (${list.length})</h3>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${list.length === 0 ? '<span class="empty-note">—</span>' : list.map((c) => {
              const d = engine.cardMap[c.cardId];
              return `<span class="tag-chip">${TYPE_SYMBOLS[d.type]} ${escapeHtml(i18n.loc(d.name))}</span>`;
            }).join('')}
          </div>
        `;
        els.modalBox.innerHTML = `
          <div class="modal-head">
            <h2>${escapeHtml(i18n.t('nav.deck'))} (${engine.getAllDeckCards().length})</h2>
            <button type="button" class="btn btn-sm" id="btn-modal-close">${escapeHtml(i18n.t('common.close'))}</button>
          </div>
          ${renderGroup(i18n.t('board.drawPile'), s.drawPile)}
          ${renderGroup(i18n.t('board.hand'), s.hand)}
          ${renderGroup(i18n.t('board.discardPile'), s.discardPile)}
          ${renderGroup(i18n.t('board.exhaustPile'), s.exhaustPile)}
        `;
        document.getElementById('btn-modal-close').addEventListener('click', closeModal);
        return;
      }

      if (name === 'history' && engine) {
        const rows = engine.state.history.slice().reverse();
        els.modalBox.innerHTML = `
          <div class="modal-head">
            <h2>${escapeHtml(i18n.t('nav.history'))}</h2>
            <button type="button" class="btn btn-sm" id="btn-modal-close">${escapeHtml(i18n.t('common.close'))}</button>
          </div>
          ${rows.length === 0
            ? `<p class="empty-note">—</p>`
            : `<table class="data-table">
                <thead><tr><th>Turn</th><th class="num">${escapeHtml(i18n.t('settlement.revenue'))}</th><th class="num">${escapeHtml(i18n.t('settlement.profit'))}</th><th class="num">${escapeHtml(i18n.t('hud.cash'))}</th><th class="num">${escapeHtml(i18n.t('hud.ev'))}</th></tr></thead>
                <tbody>
                  ${rows.map((r) => `
                    <tr>
                      <td class="mono">${escapeHtml(i18n.formatDate(r.turn))}</td>
                      <td class="num">${escapeHtml(i18n.formatYen(r.revenue, true))}</td>
                      <td class="num ${r.profit >= 0 ? 'val-pos' : 'val-neg'}">${escapeHtml(i18n.formatYen(r.profit, true))}</td>
                      <td class="num">${escapeHtml(i18n.formatYen(r.cashEnd, true))}</td>
                      <td class="num">${escapeHtml(i18n.formatYen(r.enterpriseValue, true))}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>`}
        `;
        document.getElementById('btn-modal-close').addEventListener('click', closeModal);
        return;
      }

      if (name === 'chart' && engine) {
        els.modalBox.innerHTML = `
          <div class="modal-head">
            <h2>${escapeHtml(i18n.t('nav.chart'))}</h2>
            <button type="button" class="btn btn-sm" id="btn-modal-close">${escapeHtml(i18n.t('common.close'))}</button>
          </div>
          ${renderRevenueChartSvg(engine.state.history, i18n)}
        `;
        document.getElementById('btn-modal-close').addEventListener('click', closeModal);
        return;
      }

      if (name === 'settings') {
        els.modalBox.innerHTML = `
          <div class="modal-head">
            <h2>${escapeHtml(i18n.t('settings.title'))}</h2>
            <button type="button" class="btn btn-sm" id="btn-modal-close">${escapeHtml(i18n.t('common.close'))}</button>
          </div>
          <div style="display:grid;gap:14px;">
            <div>
              <div style="margin-bottom:6px;font-weight:600;">${escapeHtml(i18n.t('settings.language'))}</div>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-sm ${i18n.getLang() === 'ja' ? 'btn-primary' : ''}" id="btn-set-ja">日本語</button>
                <button type="button" class="btn btn-sm ${i18n.getLang() === 'en' ? 'btn-primary' : ''}" id="btn-set-en">English</button>
              </div>
            </div>
            <div>
              <div style="margin-bottom:6px;font-weight:600;">${escapeHtml(i18n.t('settings.confirmExit'))}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-danger" id="btn-clear-save">${escapeHtml(i18n.t('settings.clearSave'))}</button>
                <button type="button" class="btn btn-sm btn-danger" id="btn-clear-stats">${escapeHtml(i18n.t('settings.clearStats'))}</button>
              </div>
            </div>
          </div>
        `;
        document.getElementById('btn-modal-close').addEventListener('click', closeModal);
        document.getElementById('btn-set-ja').addEventListener('click', () => setLanguage('ja'));
        document.getElementById('btn-set-en').addEventListener('click', () => setLanguage('en'));
        document.getElementById('btn-clear-save').addEventListener('click', () => {
          storage.clearSavedGame();
          showToast(i18n.t('settings.clearSave'));
          if (currentView === 'title') renderTitleView();
        });
        document.getElementById('btn-clear-stats').addEventListener('click', () => {
          storage.clearStats();
          showToast(i18n.t('settings.clearStats'));
          if (currentView === 'stats') renderStatsView();
        });
      }
    }

    function setLanguage(lang) {
      i18n.setLang(lang);
      settings.lang = lang;
      storage.saveSettings(settings);
      renderTopbar();
      renderActiveView();
    }

    /* ---------------- AUXILIARY VIEWS ---------------- */
    function renderHowtoView() {
      const sections = i18n.t('howto.sections') || [];
      els.views.howto.innerHTML = `
        <div class="page-shell">
          <div class="panel">
            <div class="panel-head">
              <h2 class="panel-title">${escapeHtml(i18n.t('howto.title'))}</h2>
              <button type="button" class="btn btn-sm" id="btn-back-from-howto">${escapeHtml(i18n.t('common.close'))}</button>
            </div>
            <div style="display:grid;gap:14px;">
              ${sections.map((sec) => `<div class="info-panel"><h3>${escapeHtml(sec.h)}</h3><p>${escapeHtml(sec.p)}</p></div>`).join('')}
            </div>
          </div>
        </div>
      `;
      document.getElementById('btn-back-from-howto').addEventListener('click', () => switchView(engine ? 'game' : 'title'));
    }

    function renderCardsCodexView() {
      const cards = data.cards.cards.filter((c) => {
        if (codexTypeFilter !== 'all' && c.type !== codexTypeFilter) return false;
        if (codexModelFilter !== 'all' && c.modelScope !== codexModelFilter) return false;
        return true;
      });
      els.views.cards.innerHTML = `
        <div class="page-shell">
          <div class="panel">
            <div class="panel-head">
              <h2 class="panel-title">${escapeHtml(i18n.t('nav.cardDex'))} (${cards.length}/${data.cards.cards.length})</h2>
              <button type="button" class="btn btn-sm" id="btn-back-from-cards">${escapeHtml(i18n.t('common.close'))}</button>
            </div>
            <div class="filter-row" style="margin-bottom:10px;">
              ${['all', 'operation', 'protocol', 'trouble'].map((t) =>
                `<button type="button" class="filter-chip${codexTypeFilter === t ? ' is-active' : ''}" data-ft="${t}">${t === 'all' ? escapeHtml(i18n.t('common.all')) : escapeHtml(i18n.t(`cardTypes.${t}`))}</button>`
              ).join('')}
              ${['all', 'both', 'rd', 'wholesale'].map((m) =>
                `<button type="button" class="filter-chip${codexModelFilter === m ? ' is-active' : ''}" data-fm="${m}">${m === 'all' ? escapeHtml(i18n.t('common.all')) : m === 'both' ? 'Shared' : escapeHtml(i18n.t(`models.${m}`))}</button>`
              ).join('')}
            </div>
            <div class="codex-grid">
              ${cards.map((c) => renderCardHtml(c, { cashCost: c.cashCost || 0 })).join('')}
            </div>
          </div>
        </div>
      `;
      document.getElementById('btn-back-from-cards').addEventListener('click', () => switchView(engine ? 'game' : 'title'));
      els.views.cards.querySelectorAll('[data-ft]').forEach((b) => {
        b.addEventListener('click', () => {
          codexTypeFilter = b.dataset.ft;
          renderCardsCodexView();
        });
      });
      els.views.cards.querySelectorAll('[data-fm]').forEach((b) => {
        b.addEventListener('click', () => {
          codexModelFilter = b.dataset.fm;
          renderCardsCodexView();
        });
      });
    }

    function renderProductsCodexView() {
      els.views.products.innerHTML = `
        <div class="page-shell">
          <div class="panel">
            <div class="panel-head">
              <h2 class="panel-title">${escapeHtml(i18n.t('nav.productDex'))} (${data.products.length})</h2>
              <button type="button" class="btn btn-sm" id="btn-back-from-products">${escapeHtml(i18n.t('common.close'))}</button>
            </div>
            <div class="codex-grid">
              ${data.products
                .map((p) => `
                  <div class="info-panel">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                      <span class="tag-chip">Tier ${p.tier}</span>
                      <span class="tag-chip">${escapeHtml(i18n.t(`categories.${p.category}`))}</span>
                    </div>
                    <h3>${escapeHtml(i18n.loc(p.name))}</h3>
                    <p style="margin-bottom:8px;">${escapeHtml(i18n.loc(p.desc))}</p>
                    <div class="mono" style="font-size:11.5px;color:var(--text-secondary);display:grid;gap:2px;">
                      <div>Price: ${escapeHtml(i18n.formatYen(p.basePrice))}</div>
                      <div>R&D Unit Cost: ${escapeHtml(i18n.formatYen(p.unitCostRd))} / Dev: ${escapeHtml(i18n.formatYen(p.devCost, true))} (${p.devTurns}m)</div>
                      <div>Wholesale Cost: ${escapeHtml(i18n.formatYen(p.unitCostWholesale))} / Batch: ${p.wholesaleBatchUnits}</div>
                      <div>Demand: ${p.baseDemand} (±${Math.round(p.demandVolatility * 100)}%) / Life: ${p.lifespan}m</div>
                    </div>
                  </div>
                `)
                .join('')}
            </div>
          </div>
        </div>
      `;
      document.getElementById('btn-back-from-products').addEventListener('click', () => switchView(engine ? 'game' : 'title'));
    }

    function renderStatsView() {
      const st = storage.loadStats();
      const wr = st.totalRuns > 0 ? `${((st.clears / st.totalRuns) * 100).toFixed(1)}%` : '0.0%';
      els.views.stats.innerHTML = `
        <div class="page-shell">
          <div class="panel">
            <div class="panel-head">
              <h2 class="panel-title">${escapeHtml(i18n.t('stats.title'))}</h2>
              <button type="button" class="btn btn-sm" id="btn-back-from-stats">${escapeHtml(i18n.t('common.close'))}</button>
            </div>
            <div class="stat-grid">
              <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('stats.totalRuns'))}</div><div class="kpi-value">${st.totalRuns}</div></div>
              <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('stats.clears'))}</div><div class="kpi-value">${st.clears}</div></div>
              <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('stats.winRate'))}</div><div class="kpi-value">${wr}</div></div>
              <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('stats.ceoClears'))}</div><div class="kpi-value">${st.ceoClears}</div></div>
              <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('stats.exitClears'))}</div><div class="kpi-value">${st.exitClears}</div></div>
              <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('stats.bestTurn'))}</div><div class="kpi-value">${st.bestClearTurn != null ? `T${st.bestClearTurn}` : '—'}</div></div>
              <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('stats.maxRolling12'))}</div><div class="kpi-value">${escapeHtml(i18n.formatYen(st.maxRolling12Revenue, true))}</div></div>
              <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('stats.maxExit'))}</div><div class="kpi-value">${escapeHtml(i18n.formatYen(st.maxNetExit, true))}</div></div>
            </div>
            <h3 style="margin:18px 0 8px;font-size:13px;color:var(--accent-cyan);">${escapeHtml(i18n.t('stats.recentRuns'))}</h3>
            ${st.history.length === 0
              ? `<p class="empty-note">${escapeHtml(i18n.t('stats.noRuns'))}</p>`
              : `<table class="data-table">
                  <thead><tr><th>Model</th><th>Result</th><th>Turn</th><th class="num">12M Rev</th><th class="num">EXIT Net</th><th>Seed</th></tr></thead>
                  <tbody>
                    ${st.history.map((h) => `
                      <tr>
                        <td>${escapeHtml(i18n.t(`models.${h.businessModel}`))}</td>
                        <td class="${h.cleared ? 'val-pos' : 'val-neg'}">${h.cleared ? (h.victoryRoute === 'ceo' ? 'CEO CLEAR' : 'EXIT CLEAR') : 'GAME OVER'}</td>
                        <td class="mono">T${h.turn}</td>
                        <td class="num">${escapeHtml(i18n.formatYen(h.rolling12Revenue, true))}</td>
                        <td class="num">${escapeHtml(i18n.formatYen(h.netExitProceeds, true))}</td>
                        <td class="mono">${escapeHtml(h.seed || '')}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>`}
          </div>
        </div>
      `;
      document.getElementById('btn-back-from-stats').addEventListener('click', () => switchView(engine ? 'game' : 'title'));
    }

    function renderResultView() {
      if (!engine) {
        switchView('title');
        return;
      }
      const s = engine.state;
      const isWin = s.phase === 'victory';
      const title = isWin
        ? (s.victoryRoute === 'ceo' ? i18n.t('result.victoryCeo') : i18n.t('result.victoryExit'))
        : i18n.t('result.gameoverTitle');
      const reason = isWin
        ? i18n.t('result.firstClearSaved')
        : (s.gameoverReason === 'collapse' ? i18n.t('result.gameoverCollapse') : i18n.t('result.gameoverBankruptcy'));

      els.views.result.innerHTML = `
        <div class="result-card${isWin ? '' : ' gameover'}">
          <div class="hero-kicker">${escapeHtml(i18n.t(`models.${s.businessModel}`))} · ${escapeHtml(s.seed)}</div>
          <h1 style="margin:6px 0 8px;">${escapeHtml(title)}</h1>
          <p style="color:var(--text-secondary);margin-bottom:16px;">${escapeHtml(reason)}</p>
          <div class="stat-grid" style="margin-bottom:16px;">
            <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('hud.date'))}</div><div class="kpi-value">${escapeHtml(i18n.formatDate(s.turn))}</div></div>
            <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('hud.rolling12'))}</div><div class="kpi-value">${escapeHtml(i18n.formatYen(engine.getRolling12Revenue(), true))}</div></div>
            <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('hud.exitNet'))}</div><div class="kpi-value">${escapeHtml(i18n.formatYen(s.valuation.netExitProceeds, true))}</div></div>
            <div class="kpi-box"><div class="kpi-label">${escapeHtml(i18n.t('hud.cash'))}</div><div class="kpi-value">${escapeHtml(i18n.formatYen(s.cash, true))}</div></div>
          </div>
          ${renderRevenueChartSvg(s.history, i18n)}
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px;">
            ${isWin ? `<button type="button" class="btn btn-magenta" id="btn-endless">∞ ${escapeHtml(i18n.t('result.continueEndless'))}</button>` : ''}
            <button type="button" class="btn btn-primary" id="btn-result-new">▶ ${escapeHtml(i18n.t('result.newRun'))}</button>
            <button type="button" class="btn" id="btn-result-title">${escapeHtml(i18n.t('result.backTitle'))}</button>
          </div>
        </div>
      `;

      const endlessBtn = document.getElementById('btn-endless');
      if (endlessBtn) {
        endlessBtn.addEventListener('click', () =>
          withLock(() => {
            engine.enterEndlessMode();
            persistIfActive();
            switchView('game');
            syncPhaseModals();
          })
        );
      }
      document.getElementById('btn-result-new').addEventListener('click', () => withLock(() => startNewRun(false)));
      document.getElementById('btn-result-title').addEventListener('click', () => switchView('title'));
    }

    /* ---------------- GLOBAL TOPBAR LISTENERS ---------------- */
    els.btnBrandHome.addEventListener('click', () => {
      if (engine && currentView === 'game') persistIfActive();
      closeModal();
      switchView('title');
    });
    els.btnHowto.addEventListener('click', () => switchView('howto'));
    els.btnCards.addEventListener('click', () => switchView('cards'));
    els.btnProducts.addEventListener('click', () => switchView('products'));
    els.btnStats.addEventListener('click', () => switchView('stats'));
    els.btnSettings.addEventListener('click', () => openModal('settings'));
    els.btnLang.addEventListener('click', () => setLanguage(i18n.getLang() === 'ja' ? 'en' : 'ja'));
    els.btnSaveExit.addEventListener('click', () => {
      persistIfActive();
      showToast(i18n.t('common.saved'));
      closeModal();
      switchView('title');
    });

    els.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === els.modalBackdrop && activeModal && !['settlement', 'crisis', 'reward'].includes(activeModal.name)) {
        closeModal();
      }
    });

    // Boot
    renderTopbar();
    switchView('title');
  }

  document.addEventListener('DOMContentLoaded', initApp);
})(typeof globalThis !== 'undefined' ? globalThis : window);
