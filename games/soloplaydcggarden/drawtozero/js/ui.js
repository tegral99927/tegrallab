(function (root, factory) {
  const CardsModule = root.DrawToZero && root.DrawToZero.Cards;
  const StorageModule = root.DrawToZero && root.DrawToZero.Storage;
  const api = factory(CardsModule, StorageModule);
  if (typeof window !== 'undefined') {
    window.DrawToZero = window.DrawToZero || {};
    window.DrawToZero.UI = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Cards, Storage) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDuration(ms) {
    const totalSec = Math.floor(Math.max(0, ms) / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    const tenths = Math.floor((Math.max(0, ms) % 1000) / 100);
    const mm = String(min).padStart(2, '0');
    const ss = String(sec).padStart(2, '0');
    return mm + ':' + ss + '.' + tenths;
  }

  function formatClock(ms) {
    const totalSec = Math.floor(Math.max(0, ms) / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return String(min).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }

  function getLossReasonLabel(reason) {
    if (reason === 'life_zero') return 'ライフが0点になりました';
    if (reason === 'no_playable_cards') return '使用可能なカードがなくなりました';
    if (reason === 'give_up') return 'プレイヤーがギブアップしました';
    return 'ゲーム終了';
  }

  /**
   * チュートリアル進行ガイド（操作に合わせて次のおすすめ手順を案内）
   */
  function getTutorialHint(engine) {
    if (engine.status === 'won') {
      return 'クリアおめでとうございます！山札を0枚にしました。通常モードで30枚デッキに挑戦してみましょう。';
    }
    if (engine.status === 'lost') {
      return '手札が止まってしまいました。「最初からやり直す」で別の順番を試してみましょう。';
    }
    const p = engine.playedCount;
    if (p === 0) {
      return 'ステップ1: まず「代償」(LP -3 / 2枚引く) を使って山札を減らしつつ手札を増やしましょう。';
    }
    if (p === 1) {
      return 'ステップ2: ライフが7点になりました。「緊急治療」または「休息」で不要な手札を捨ててライフを回復しましょう。';
    }
    if (p === 2) {
      return 'ステップ3: 「軽減」を使うと、次に使うライフ消費型カードのコストを最大2点減らせます。大型カードの前に使うのがコツです！';
    }
    if (engine.activeEffects.lifeCostDiscount) {
      return 'ステップ4: 「軽減」が有効です！手札の「転換」や「交換」で「暴発」を引き込むか、ライフ消費カードに軽減を活かして山札を0にしましょう！';
    }
    if (engine.deck.length <= 5) {
      return 'ラストスパート！山札は残り' + engine.deck.length + '枚です。残り枚数以上を引くカードを使えば即座に勝利します！';
    }
    return 'ヒント: ライフ回復 → ライフ消費ドロー → 手札交換 の順でリソースを循環させ、山札を0枚まで引き切りましょう！';
  }

  /**
   * 共通カードDOMビルダー（手札・ステージ・モーダル・拡大表示で共用）
   */
  function createCardElement(cardInstance, options) {
    const opts = options || {};
    const def = cardInstance.def || cardInstance;
    const cat = Cards.CATEGORIES[def.category] || Cards.CATEGORIES.special;
    const playInfo = opts.playInfo || null;
    const tagName = opts.interactive ? 'button' : 'div';
    const el = document.createElement(tagName);
    if (tagName === 'button') {
      el.type = 'button';
    }

    const classes = ['game-card'];
    if (opts.sizeClass) classes.push(opts.sizeClass);
    if (opts.interactive) {
      if (playInfo && playInfo.playable) classes.push('is-playable');
      else if (playInfo && !playInfo.playable) classes.push('is-unplayable');
    }
    if (opts.selected) classes.push('is-selected');
    if (opts.justDrawn) classes.push('anim-drawn');
    el.className = classes.join(' ');
    el.dataset.cat = def.category;
    if (cardInstance.uid) el.dataset.uid = cardInstance.uid;

    // コスト表示（軽減適用中は元のコストに取り消し線＋軽減後コストをハイライト）
    let costHtml = esc(def.costSummary);
    let costExtraClass = '';
    if (playInfo && playInfo.discountApplied) {
      costExtraClass = ' is-discounted';
      if (playInfo.effectiveLifeCost != null && playInfo.rawLifeCost != null) {
        costHtml =
          '<span class="cost-old">LP -' +
          playInfo.rawLifeCost +
          '</span> LP -' +
          playInfo.effectiveLifeCost;
      } else if (def.cost && def.cost.type === 'life_x') {
        costHtml = esc(def.costSummary) + ' (軽減中)';
      }
    } else if (playInfo && playInfo.isMimic && playInfo.playable) {
      costHtml = '模倣: ' + esc(playInfo.effectiveDef.name);
    }

    // 状態タグ（使用可否・除外など）
    const tags = [];
    if (def.exileAfterUse) {
      tags.push('<span class="rule-tag exile">使用後除外</span>');
    }
    if (def.category === 'heavy') {
      tags.push('<span class="rule-tag">大型</span>');
    }
    if (playInfo && !playInfo.playable && opts.interactive) {
      tags.push('<span class="rule-tag locked">使用不可</span>');
    }

    // 加速カードの動的ドロー数表示
    let effectMain = def.effectSummary;
    if (playInfo && playInfo.computedDrawAmount != null) {
      effectMain = '現在 ' + playInfo.computedDrawAmount + '枚引く';
    } else if (playInfo && playInfo.isMimic && playInfo.playable) {
      effectMain = playInfo.effectiveDef.effectSummary;
    }

    // カード表面テキスト（拡大表示以外では下部の「使用後除外」バッジと重複する末尾句のみ簡潔化）
    let cardFaceText = def.text || '';
    if (def.exileAfterUse && opts.sizeClass !== 'size-zoom') {
      cardFaceText = cardFaceText
        .replace(/重複せず、使用後に除外する。$/, '重複不可。')
        .replace(/使用後に除外する。$/, '')
        .trim();
    }

    el.innerHTML =
      '<div class="card-top">' +
        '<span class="card-cat-badge"><span aria-hidden="true">' + esc(cat.symbol) + '</span> ' + esc(cat.shortLabel) + '</span>' +
        (opts.hotkey ? '<span class="card-state-badge">' + esc(opts.hotkey) + '</span>' : '') +
      '</div>' +
      '<div class="card-title-block">' +
        '<h3 class="card-name">' + esc(def.name) + '</h3>' +
        '<div class="card-en">' + esc(def.enName || '') + '</div>' +
      '</div>' +
      '<div class="card-cost-pill' + costExtraClass + '">' + costHtml + '</div>' +
      '<div class="card-effect-box">' +
        '<div class="card-effect-main">' + esc(effectMain) + '</div>' +
        '<div class="card-effect-sub">' + esc(cardFaceText) + '</div>' +
      '</div>' +
      '<div class="card-footer-tags">' + tags.join('') + '</div>';

    if (opts.interactive) {
      const ariaState = playInfo && !playInfo.playable ? '（使用不可: ' + playInfo.reason + '）' : '（使用可能）';
      el.setAttribute('aria-label', def.name + ' ' + def.costSummary + ' ' + def.text + ' ' + ariaState);
    }

    return el;
  }

  class GameUI {
    constructor(callbacks) {
      this.cb = callbacks || {};
      this.dom = this._queryDom();
      this.inspectedCard = null;
      this.inspectedPlayInfo = null;
      this.modalCloseHandler = null;
      this.lastFocusedBeforeModal = null;
      this.customSleeveUrl = null;
      this.customPlaymatUrl = null;
      this._buildLifeSegments();
      this._bindGlobalModalEvents();
    }

    _queryDom() {
      const id = (x) => document.getElementById(x);
      return {
        playmatImage: id('playmat-image'),
        playmatOverlay: id('playmat-overlay'),
        fxOverlay: id('fx-overlay'),

        modeButtons: document.querySelectorAll('.mode-btn'),
        seedBar: id('seed-bar'),
        inputSeed: id('input-seed'),
        tutorialBar: id('tutorial-bar'),
        tutorialHintText: id('tutorial-hint-text'),

        lifePanel: id('life-panel'),
        lifeValue: id('life-value'),
        lifeDelta: id('life-delta'),
        lifeSegments: id('life-segments'),
        comboCount: id('combo-count'),
        drawnCount: id('drawn-count'),
        timerValue: id('timer-value'),
        activeEffectsList: id('active-effects-list'),
        lastResolvedInfo: id('last-resolved-info'),

        deckZone: id('deck-zone'),
        deckThickness: id('deck-thickness'),
        deckSleeveImg: id('deck-sleeve-img'),
        deckCount: id('deck-count'),
        deckAlert: id('deck-alert'),

        stagePlaceholder: id('stage-placeholder'),
        stageActiveCard: id('stage-active-card'),
        btnCopySeedInline: id('btn-copy-seed-inline'),
        mulliganBanner: id('mulligan-banner'),
        mulliganMessage: id('mulligan-message'),
        btnMulligan: id('btn-mulligan'),
        latestLog: id('latest-log'),

        discardCount: id('discard-count'),
        discardTopPreview: id('discard-top-preview'),
        exileCount: id('exile-count'),
        exileTopPreview: id('exile-top-preview'),

        inspectorContent: id('inspector-content'),
        btnZoomCard: id('btn-zoom-card'),
        handCount: id('hand-count'),
        playableSummary: id('playable-summary'),
        handList: id('hand-list'),

        modalBackdrop: id('modal-backdrop'),
        modalDialog: id('modal-dialog'),
        modalTitle: id('modal-title'),
        modalBody: id('modal-body'),
        modalFooter: id('modal-footer'),
        btnModalClose: id('btn-modal-close'),
        toastContainer: id('toast-container')
      };
    }

    _buildLifeSegments() {
      this.dom.lifeSegments.innerHTML = '';
      for (let i = 0; i < 10; i++) {
        const seg = document.createElement('span');
        seg.className = 'life-seg is-filled';
        this.dom.lifeSegments.appendChild(seg);
      }
    }

    _bindGlobalModalEvents() {
      this.dom.btnModalClose.addEventListener('click', () => this.closeModal());
      this.dom.modalBackdrop.addEventListener('click', (ev) => {
        if (ev.target === this.dom.modalBackdrop) {
          this.closeModal();
        }
      });
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && !this.dom.modalBackdrop.hidden) {
          ev.preventDefault();
          this.closeModal();
        }
      });
    }

    applySettings(settings, customSleeveDataUrl, customPlaymatDataUrl) {
      document.body.dataset.anim = settings.animationMode || 'full';

      this.customSleeveUrl = settings.sleeve.useCustom && customSleeveDataUrl ? customSleeveDataUrl : null;
      this.dom.deckSleeveImg.src = this.customSleeveUrl || Storage.DEFAULT_SLEEVE_PATH;

      this.customPlaymatUrl = settings.playmat.useCustom && customPlaymatDataUrl ? customPlaymatDataUrl : null;
      const pm = settings.playmat;
      const bgUrl = this.customPlaymatUrl || Storage.DEFAULT_PLAYMAT_PATH;
      this.dom.playmatImage.style.backgroundImage = 'url("' + bgUrl.replace(/"/g, '\\"') + '")';
      this.dom.playmatImage.style.filter = 'brightness(' + pm.brightness + ')';
      this.dom.playmatImage.style.backgroundPosition = (50 + pm.offsetX * 0.5) + '% ' + (50 + pm.offsetY * 0.5) + '%';
      if (pm.fitMode === 'contain') {
        this.dom.playmatImage.style.backgroundSize = 'contain';
      } else if (pm.fitMode === 'center') {
        this.dom.playmatImage.style.backgroundSize = 'auto';
      } else {
        this.dom.playmatImage.style.backgroundSize = 'cover';
      }
      this.dom.playmatImage.style.transform = 'scale(' + pm.zoom + ')';
      this.dom.playmatOverlay.style.opacity = String(pm.overlayOpacity);
    }

    showToast(message, isError) {
      const t = document.createElement('div');
      t.className = 'toast' + (isError ? ' is-error' : '');
      t.textContent = message;
      this.dom.toastContainer.appendChild(t);
      setTimeout(() => {
        t.remove();
      }, 2800);
    }

    updateTimer(ms) {
      this.dom.timerValue.textContent = formatClock(ms);
    }

    renderBoard(engine, newlyDrawnUids) {
      const state = engine.getPublicState();
      const drawnSet = Object.create(null);
      if (Array.isArray(newlyDrawnUids)) {
        for (let i = 0; i < newlyDrawnUids.length; i++) drawnSet[newlyDrawnUids[i]] = true;
      }

      // モード表示
      this.dom.modeButtons.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.mode === state.mode);
      });
      this.dom.seedBar.hidden = state.mode !== 'seed';
      if (state.mode === 'seed' && document.activeElement !== this.dom.inputSeed) {
        this.dom.inputSeed.value = state.seed;
      }
      this.dom.tutorialBar.hidden = state.mode !== 'tutorial';
      if (state.mode === 'tutorial') {
        this.dom.tutorialHintText.textContent = getTutorialHint(engine);
      }

      // シード表示
      this.dom.btnCopySeedInline.textContent =
        state.mode === 'tutorial' ? 'MODE: TUTORIAL' : 'SEED: ' + state.seed;

      // ライフゲージ
      this.dom.lifeValue.textContent = String(state.life);
      this.dom.lifeSegments.setAttribute('aria-valuenow', String(state.life));
      this.dom.lifePanel.classList.toggle('is-low', state.life <= 3);
      this.dom.lifePanel.classList.toggle('is-mid', state.life >= 4 && state.life <= 6);
      const segs = this.dom.lifeSegments.children;
      for (let i = 0; i < segs.length; i++) {
        segs[i].classList.toggle('is-filled', i < state.life);
      }

      // カウンター
      this.dom.comboCount.textContent = String(state.playedCount);
      this.dom.drawnCount.textContent = String(state.totalDrawn);
      this.updateTimer(state.elapsedMs);

      // 持続効果
      if (state.activeEffects.lifeCostDiscount) {
        const d = state.activeEffects.lifeCostDiscount;
        this.dom.activeEffectsList.innerHTML =
          '<span class="chip active-buff">◈ 軽減: 次LPコスト -' +
          d.amount +
          '（最低' +
          d.minCost +
          '）</span>';
      } else {
        this.dom.activeEffectsList.innerHTML = '<span class="chip muted">なし</span>';
      }

      // 直前の解決カード
      if (state.lastResolvedCard) {
        const lrc = state.lastResolvedCard;
        const canCopy = Boolean(lrc.copyable && !lrc.exileAfterUse && !lrc.persistent && lrc.id !== 'mohou');
        this.dom.lastResolvedInfo.innerHTML =
          '<span>' +
          esc(lrc.name) +
          '</span>' +
          '<span class="copy-tag ' +
          (canCopy ? 'ok' : 'ng') +
          '">' +
          (canCopy ? '模倣可' : '模倣不可') +
          '</span>';
      } else {
        this.dom.lastResolvedInfo.innerHTML = '<span class="muted">なし</span>';
      }

      // 山札 & 視覚的厚み
      this.dom.deckCount.textContent = String(state.deckCount);
      const ratio = Math.min(1, state.deckCount / 25);
      const layers = Math.ceil(ratio * 6);
      if (state.deckCount === 0) {
        this.dom.deckThickness.style.opacity = '0';
        this.dom.deckThickness.style.boxShadow = 'none';
      } else {
        this.dom.deckThickness.style.opacity = '1';
        this.dom.deckThickness.style.transform = 'translate(' + layers + 'px, ' + layers + 'px)';
        const shadows = [];
        for (let s = 1; s <= layers; s++) {
          shadows.push(s + 'px ' + s + 'px 0 rgba(160, 195, 240, ' + (0.28 - s * 0.03) + ')');
        }
        this.dom.deckThickness.style.boxShadow = shadows.join(', ');
      }
      this.dom.deckZone.classList.toggle('is-low-deck', state.deckCount > 0 && state.deckCount <= 5);
      this.dom.deckZone.classList.toggle('is-zero-deck', state.deckCount === 0);
      this.dom.deckAlert.hidden = !(state.deckCount > 0 && state.deckCount <= 5);

      // 捨て札・除外領域
      this.dom.discardCount.textContent = String(state.discard.length);
      this.dom.discardTopPreview.textContent =
        state.discard.length > 0
          ? '最新: ' + state.discard[state.discard.length - 1].def.name
          : '空';

      this.dom.exileCount.textContent = String(state.exile.length);
      this.dom.exileTopPreview.textContent =
        state.exile.length > 0
          ? '最新: ' + state.exile[state.exile.length - 1].def.name
          : '再利用不可';

      // マリガンバナー
      const canMull = state.canMulligan;
      this.dom.mulliganBanner.hidden = !canMull;
      if (canMull) {
        const hasPlayable = engine.hasAnyPlayableCard();
        this.dom.mulliganBanner.classList.toggle('is-urgent', !hasPlayable);
        this.dom.mulliganMessage.textContent = hasPlayable
          ? 'ゲーム開始時のみ、初期手札を1回だけ引き直せます。'
          : '現在使用可能なカードがありません。初期手札を引き直してください。';
      }

      // ログ
      if (state.actionLog.length > 0) {
        this.dom.latestLog.textContent = state.actionLog[state.actionLog.length - 1].text;
      }

      // 手札レンダリング
      this.dom.handList.innerHTML = '';
      let playableCount = 0;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < state.hand.length; i++) {
        const card = state.hand[i];
        const info = engine.getCardPlayability(card.uid);
        if (info.playable) playableCount++;

        const cardEl = createCardElement(card, {
          interactive: true,
          playInfo: info,
          justDrawn: Boolean(drawnSet[card.uid]),
          hotkey: i < 9 ? String(i + 1) : null
        });
        cardEl.setAttribute('role', 'listitem');

        cardEl.addEventListener('mouseenter', () => this.showInspector(card, info));
        cardEl.addEventListener('focus', () => this.showInspector(card, info));
        cardEl.addEventListener('click', () => {
          this.showInspector(card, info);
          if (this.cb.onCardClicked) {
            this.cb.onCardClicked(card, info);
          }
        });
        frag.appendChild(cardEl);
      }
      this.dom.handList.appendChild(frag);
      this.dom.handCount.textContent = state.hand.length + '枚';
      this.dom.playableSummary.textContent = '使用可能: ' + playableCount + '枚';

      // インスペクタが消えたカードを指していたらクリア
      if (this.inspectedCard) {
        const stillInHand = state.hand.find((c) => c.uid === this.inspectedCard.uid);
        if (stillInHand) {
          this.showInspector(stillInHand, engine.getCardPlayability(stillInHand.uid));
        } else {
          this.clearInspector();
        }
      }
    }

    showInspector(card, playInfo) {
      this.inspectedCard = card;
      this.inspectedPlayInfo = playInfo || null;
      const def = card.def || card;
      const cat = Cards.CATEGORIES[def.category] || Cards.CATEGORIES.special;

      let costText = def.costSummary;
      if (playInfo && playInfo.discountApplied && playInfo.effectiveLifeCost != null) {
        costText = 'LP -' + playInfo.effectiveLifeCost + '（軽減前: ' + playInfo.rawLifeCost + '）';
      } else if (playInfo && playInfo.isMimic && playInfo.playable) {
        costText = 'コピー対象: ' + playInfo.effectiveDef.name + '（' + playInfo.effectiveDef.costSummary + '）';
      }

      const reasonHtml =
        playInfo && !playInfo.playable && playInfo.reason
          ? '<p class="inspector-reason">使用不可の理由: ' + esc(playInfo.reason) + '</p>'
          : '';

      this.dom.inspectorContent.innerHTML =
        '<div class="inspector-head">' +
          '<span class="inspector-name">' + esc(def.name) + '</span>' +
          '<span class="inspector-cat" style="color:var(--cat-' + cat.colorKey + ');background:var(--cat-' + cat.colorKey + '-bg)">' +
            esc(cat.symbol) + ' ' + esc(cat.label) +
          '</span>' +
          '<span class="inspector-cost">コスト: ' + esc(costText) + '</span>' +
          (def.exileAfterUse ? '<span class="rule-tag exile">使用後除外</span>' : '') +
        '</div>' +
        '<p class="inspector-desc">' + esc(def.text) + '</p>' +
        reasonHtml;
      this.dom.btnZoomCard.disabled = false;
    }

    clearInspector() {
      this.inspectedCard = null;
      this.inspectedPlayInfo = null;
      this.dom.inspectorContent.innerHTML =
        '<span class="inspector-empty">手札のカードにカーソルを合わせるか選択すると、コスト・効果・使用不可の理由を確認できます。</span>';
      this.dom.btnZoomCard.disabled = true;
    }

    /**
     * 効果解決に伴う視覚演出（アニメーション設定がoffのときは即時スキップ）
     */
    playEventAnimations(events, animMode, onComplete) {
      if (animMode === 'off') {
        if (onComplete) onComplete();
        return;
      }

      const isSimple = animMode === 'simple';
      const duration = isSimple ? 140 : 280;

      let playCardEv = null;
      let exiled = false;
      let isHeavy = false;
      let won = false;
      let lifeDeltaTotal = 0;
      let drewAny = false;

      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (e.type === 'card_play_start') {
          playCardEv = e;
          isHeavy = Boolean(e.isHeavy);
        } else if (e.type === 'card_exiled') {
          exiled = true;
        } else if (e.type === 'life_change') {
          lifeDeltaTotal += e.delta;
        } else if (e.type === 'cards_drawn') {
          drewAny = true;
        } else if (e.type === 'game_won') {
          won = true;
        }
      }

      // ライフ変化アニメ
      if (lifeDeltaTotal !== 0) {
        this._animateLifeDelta(lifeDeltaTotal);
      }

      // ドロー時の山札バウンス
      if (drewAny) {
        this.dom.deckZone.classList.remove('anim-draw');
        void this.dom.deckZone.offsetWidth;
        this.dom.deckZone.classList.add('anim-draw');
      }

      // 大型・勝利のエネルギー演出
      if (!isSimple && (won || isHeavy)) {
        this.dom.fxOverlay.className = 'fx-overlay ' + (won ? 'fx-victory' : 'fx-heavy');
        void this.dom.fxOverlay.offsetWidth;
        setTimeout(() => {
          this.dom.fxOverlay.className = 'fx-overlay';
        }, won ? 900 : 560);
      }

      // 中央ステージへの移動 → 捨て札/除外への移動演出
      if (playCardEv) {
        this.dom.stagePlaceholder.hidden = true;
        this.dom.stageActiveCard.hidden = false;
        this.dom.stageActiveCard.className = 'stage-active-card';
        this.dom.stageActiveCard.innerHTML = '';
        this.dom.stageActiveCard.appendChild(
          createCardElement(playCardEv.card, { sizeClass: 'size-stage' })
        );

        setTimeout(() => {
          this.dom.stageActiveCard.classList.add(exiled ? 'anim-to-exile' : 'anim-to-discard');
          setTimeout(() => {
            this.dom.stageActiveCard.hidden = true;
            this.dom.stageActiveCard.innerHTML = '';
            this.dom.stagePlaceholder.hidden = false;
            if (onComplete) onComplete();
          }, isSimple ? 100 : 210);
        }, duration);
      } else {
        if (onComplete) onComplete();
      }
    }

    _animateLifeDelta(delta) {
      this.dom.lifePanel.classList.remove('anim-heal', 'anim-damage');
      this.dom.lifeDelta.className = 'life-delta';
      void this.dom.lifePanel.offsetWidth;
      if (delta > 0) {
        this.dom.lifePanel.classList.add('anim-heal');
        this.dom.lifeDelta.textContent = '+' + delta + ' LP';
        this.dom.lifeDelta.classList.add('is-heal');
      } else {
        this.dom.lifePanel.classList.add('anim-damage');
        this.dom.lifeDelta.textContent = delta + ' LP';
        this.dom.lifeDelta.classList.add('is-damage');
      }
    }

    // =========================================================================
    // モーダル操作基盤
    // =========================================================================

    openModal(config) {
      this.lastFocusedBeforeModal = document.activeElement;
      this.dom.modalDialog.classList.toggle('is-wide', Boolean(config.wide));
      this.dom.modalTitle.textContent = config.title || '';
      this.dom.modalBody.innerHTML = '';
      this.dom.modalFooter.innerHTML = '';

      if (typeof config.body === 'string') {
        this.dom.modalBody.innerHTML = config.body;
      } else if (config.body instanceof Node) {
        this.dom.modalBody.appendChild(config.body);
      }

      if (Array.isArray(config.footerButtons)) {
        config.footerButtons.forEach((b) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn-sm ' + (b.variant || '');
          btn.textContent = b.label;
          if (b.disabled) btn.disabled = true;
          if (b.id) btn.id = b.id;
          btn.addEventListener('click', () => {
            if (b.onClick) b.onClick(btn);
          });
          this.dom.modalFooter.appendChild(btn);
        });
      }

      this.modalCloseHandler = config.onClose || null;
      this.dom.modalBackdrop.hidden = false;
      this.dom.modalDialog.focus();
    }

    closeModal() {
      if (this.dom.modalBackdrop.hidden) return;
      this.dom.modalBackdrop.hidden = true;
      const handler = this.modalCloseHandler;
      this.modalCloseHandler = null;
      if (handler) handler();
      if (this.lastFocusedBeforeModal && this.lastFocusedBeforeModal.focus) {
        try {
          this.lastFocusedBeforeModal.focus();
        } catch (_e) {}
      }
    }

    // =========================================================================
    // カード使用の選択・確認モーダル（確定／キャンセル対応）
    // =========================================================================

    openCardPlayModal(engine, card, playInfo, onConfirm) {
      const state = engine.getPublicState();
      const effDef = playInfo.effectiveDef;
      const cost = effDef.cost || { type: 'none' };

      const container = document.createElement('div');
      container.className = 'control-group';

      // ヘッダーサマリー
      const summary = document.createElement('div');
      summary.innerHTML =
        '<p style="margin:0 0 6px;font-size:0.9rem;"><strong>' +
        esc(card.def.name) +
        '</strong>' +
        (playInfo.isMimic ? '（コピー対象: <strong>' + esc(effDef.name) + '</strong>）' : '') +
        '</p>' +
        '<p style="margin:0;font-size:0.84rem;color:var(--text-secondary);">' +
        esc(effDef.text) +
        '</p>';
      container.appendChild(summary);

      // 状態変数
      let chosenX = playInfo.needsX ? playInfo.validXValues[0] : null;
      let selectedUids = [];
      let confirmBtn = null;

      const getRequiredTargetCount = () => {
        if (cost.type === 'discard_hand') return cost.amount;
        if (cost.type === 'discard_hand_x') return chosenX || 0;
        if (cost.type === 'return_discard') return cost.amount;
        if (cost.type === 'return_discard_x') return chosenX || 0;
        if (playInfo.discardTargetMode === 'recover') return playInfo.discardTargetCount;
        return 0;
      };

      const updateConfirmState = () => {
        if (!confirmBtn) return;
        const req = getRequiredTargetCount();
        confirmBtn.disabled = selectedUids.length !== req;
        const counterEl = container.querySelector('.picker-counter');
        if (counterEl) {
          counterEl.textContent = '選択中: ' + selectedUids.length + ' / ' + req + '枚';
        }
      };

      // ステップ1: X選択UI
      if (playInfo.needsX) {
        const xSection = document.createElement('div');
        xSection.innerHTML = '<div class="hud-label" style="margin-bottom:6px;">Xの値を選択</div>';
        const row = document.createElement('div');
        row.className = 'x-selector-row';

        playInfo.validXValues.forEach((val) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'x-choice-btn' + (val === chosenX ? ' is-active' : '');
          let subText = '';
          if (cost.type === 'life_x') {
            subText = 'LP -' + playInfo.lifeCostMap[val] + ' → ' + val + '枚引く';
          } else if (cost.type === 'discard_hand_x') {
            const eff = effDef.effects[0];
            subText =
              eff.type === 'heal_x'
                ? '手札 -' + val + '枚 → LP +' + val * (eff.multiplier || 1)
                : '手札 -' + val + '枚 → ' + (val + (eff.offset || 0)) + '枚引く';
          } else if (cost.type === 'return_discard_x') {
            const eff = effDef.effects[0];
            subText = '捨て札 ' + val + '枚戻し → LP +' + val * (eff.multiplier || 1);
          }
          btn.innerHTML =
            '<span class="x-choice-title">X = ' + val + '</span>' +
            '<span class="x-choice-sub">' + esc(subText) + '</span>';
          btn.addEventListener('click', () => {
            chosenX = val;
            row.querySelectorAll('.x-choice-btn').forEach((b) => b.classList.remove('is-active'));
            btn.classList.add('is-active');
            // 選択済み枚数が新上限を超えたら切り詰め
            const req = getRequiredTargetCount();
            if (selectedUids.length > req) {
              selectedUids = selectedUids.slice(0, req);
              renderTargetGrid();
            }
            updateConfirmState();
          });
          row.appendChild(btn);
        });
        xSection.appendChild(row);
        container.appendChild(xSection);
      }

      // 緊急補給の全捨て確認表示
      if (cost.type === 'discard_all_hand') {
        const others = state.hand.filter((c) => c.uid !== card.uid);
        const warn = document.createElement('div');
        warn.className = 'stat-box';
        warn.innerHTML =
          '<span class="stat-box-label">捨てられる手札（' + others.length + '枚すべて）</span>' +
          '<span style="font-size:0.86rem;color:#fde68a;">' +
          others.map((c) => esc(c.def.name)).join(' / ') +
          '</span>';
        container.appendChild(warn);
      }

      // 高コストライフ確認表示
      if (cost.type === 'life' && playInfo.effectiveLifeCost != null) {
        const lpBox = document.createElement('div');
        lpBox.className = 'stat-box';
        const afterLp = state.life - playInfo.effectiveLifeCost;
        lpBox.innerHTML =
          '<span class="stat-box-label">ライフ消費の確認</span>' +
          '<span style="font-size:0.9rem;">LP ' +
          state.life +
          ' → <strong style="color:' +
          (afterLp <= 2 ? '#fda4af' : '#f8fafc') +
          '">' +
          afterLp +
          '</strong>（消費: ' +
          playInfo.effectiveLifeCost +
          (playInfo.discountApplied ? ' / 軽減適用中' : '') +
          '）</span>';
        container.appendChild(lpBox);
      }

      // ステップ2: 手札／捨て札ターゲット選択UI
      const targetWrap = document.createElement('div');
      container.appendChild(targetWrap);

      const renderTargetGrid = () => {
        targetWrap.innerHTML = '';
        let pool = null;
        let label = '';

        if (cost.type === 'discard_hand' || cost.type === 'discard_hand_x') {
          pool = state.hand.filter((c) => c.uid !== card.uid);
          label = 'コストとして捨てる手札を選択してください（このカード自身は選べません）';
        } else if (cost.type === 'return_discard' || cost.type === 'return_discard_x') {
          pool = state.discard.slice();
          label = '山札に戻してシャッフルする捨て札を選択してください';
        } else if (playInfo.discardTargetMode === 'recover') {
          pool = state.discard.slice();
          label = '手札に回収する捨て札を1枚選択してください';
        }

        if (!pool) return;
        const req = getRequiredTargetCount();
        const header = document.createElement('div');
        header.style.display = 'flex';
        header.style.justifyContent = 'space-between';
        header.style.alignItems = 'center';
        header.style.marginBottom = '8px';
        header.innerHTML =
          '<span style="font-size:0.84rem;color:var(--text-secondary);">' + esc(label) + '</span>' +
          '<span class="picker-counter">選択中: ' + selectedUids.length + ' / ' + req + '枚</span>';
        targetWrap.appendChild(header);

        const grid = document.createElement('div');
        grid.className = 'card-picker-grid';
        pool.forEach((c) => {
          const isSel = selectedUids.indexOf(c.uid) !== -1;
          const el = createCardElement(c, { interactive: true, selected: isSel });
          el.classList.add('is-playable');
          el.addEventListener('click', () => {
            const idx = selectedUids.indexOf(c.uid);
            const curReq = getRequiredTargetCount();
            if (idx !== -1) {
              selectedUids.splice(idx, 1);
            } else if (curReq === 1) {
              selectedUids = [c.uid];
            } else if (selectedUids.length < curReq) {
              selectedUids.push(c.uid);
            }
            renderTargetGrid();
            updateConfirmState();
          });
          grid.appendChild(el);
        });
        targetWrap.appendChild(grid);
      };

      renderTargetGrid();

      this.openModal({
        title: card.def.name + ' の使用確認',
        body: container,
        wide: playInfo.needsHandTargets || playInfo.needsDiscardTargets,
        footerButtons: [
          {
            label: 'キャンセル',
            onClick: () => this.closeModal()
          },
          {
            id: 'btn-confirm-card-play',
            label: '確定して使用',
            variant: 'primary',
            disabled: getRequiredTargetCount() > 0,
            onClick: () => {
              const opts = {};
              if (playInfo.needsX) opts.x = chosenX;
              if (cost.type === 'discard_hand' || cost.type === 'discard_hand_x') {
                opts.discardHandUids = selectedUids.slice();
              } else if (cost.type === 'return_discard' || cost.type === 'return_discard_x') {
                opts.returnDiscardUids = selectedUids.slice();
              } else if (playInfo.discardTargetMode === 'recover') {
                opts.recoverDiscardUids = selectedUids.slice();
              }
              this.closeModal();
              onConfirm(opts);
            }
          }
        ]
      });
      confirmBtn = document.getElementById('btn-confirm-card-play');
      updateConfirmState();
    }

    // =========================================================================
    // 各種閲覧モーダル（拡大・捨て札・除外・デッキ一覧・ルール・統計・結果・設定）
    // =========================================================================

    openCardZoomModal(card, playInfo) {
      const wrap = document.createElement('div');
      wrap.style.display = 'flex';
      wrap.style.flexWrap = 'wrap';
      wrap.style.gap = '20px';
      wrap.style.alignItems = 'center';
      wrap.style.justifyContent = 'center';

      wrap.appendChild(createCardElement(card, { sizeClass: 'size-zoom', playInfo: playInfo }));

      const def = card.def || card;
      const cat = Cards.CATEGORIES[def.category] || Cards.CATEGORIES.special;
      const details = document.createElement('div');
      details.style.flex = '1';
      details.style.minWidth = '240px';
      details.innerHTML =
        '<div class="rules-block">' +
          '<h3>' + esc(def.name) + '（' + esc(def.enName || '') + '）</h3>' +
          '<ul>' +
            '<li>カテゴリー: ' + esc(cat.symbol + ' ' + cat.label) + '</li>' +
            '<li>コスト: ' + esc(def.costSummary) + '</li>' +
            '<li>効果: ' + esc(def.text) + '</li>' +
            '<li>使用後: ' + (def.exileAfterUse ? '除外領域へ移動（再利用不可）' : '捨て札へ移動') + '</li>' +
            '<li>模倣対象: ' + (def.copyable ? 'コピー可能' : 'コピー不可') + '</li>' +
          '</ul>' +
          (playInfo && !playInfo.playable && playInfo.reason
            ? '<p class="inspector-reason" style="margin-top:10px;">現在の状態: ' + esc(playInfo.reason) + '</p>'
            : '') +
        '</div>';
      wrap.appendChild(details);

      this.openModal({
        title: 'カード拡大表示',
        body: wrap,
        footerButtons: [{ label: '閉じる', variant: 'primary', onClick: () => this.closeModal() }]
      });
    }

    openZoneListModal(title, cards, emptyMessage) {
      const wrap = document.createElement('div');
      if (!cards || cards.length === 0) {
        wrap.innerHTML = '<p style="color:var(--text-muted);margin:8px 0;">' + esc(emptyMessage) + '</p>';
      } else {
        const grid = document.createElement('div');
        grid.className = 'card-picker-grid';
        for (let i = cards.length - 1; i >= 0; i--) {
          const el = createCardElement(cards[i], { interactive: false });
          grid.appendChild(el);
        }
        wrap.appendChild(grid);
      }
      this.openModal({
        title: title + '（' + (cards ? cards.length : 0) + '枚）',
        body: wrap,
        wide: true,
        footerButtons: [{ label: '閉じる', variant: 'primary', onClick: () => this.closeModal() }]
      });
    }

    openDeckListModal() {
      const list = Cards.STANDARD_DECK_CARDS;
      let rowsHtml = '';
      for (let i = 0; i < list.length; i++) {
        const d = list[i];
        const cat = Cards.CATEGORIES[d.category];
        rowsHtml +=
          '<tr>' +
            '<td><strong>' + esc(d.name) + '</strong></td>' +
            '<td style="color:var(--cat-' + cat.colorKey + ')">' + esc(cat.symbol + ' ' + cat.shortLabel) + '</td>' +
            '<td>×' + d.count + '</td>' +
            '<td>' + esc(d.costSummary) + '</td>' +
            '<td>' + esc(d.text) + '</td>' +
          '</tr>';
      }
      const html =
        '<p class="field-note">標準デッキ合計: <strong>' + Cards.getTotalDeckCount(list) + '枚</strong>（バランス調整済み）</p>' +
        '<div style="overflow-x:auto;">' +
        '<table class="deck-table">' +
          '<thead><tr><th>カード名</th><th>分類</th><th>枚数</th><th>コスト</th><th>効果</th></tr></thead>' +
          '<tbody>' + rowsHtml + '</tbody>' +
        '</table>' +
        '</div>';

      this.openModal({
        title: 'デッキ一覧（30枚）',
        body: html,
        wide: true,
        footerButtons: [{ label: '閉じる', variant: 'primary', onClick: () => this.closeModal() }]
      });
    }

    openHintsModal() {
      const html =
        '<div class="rules-block">' +
          '<h3>1. 基本の考え方：ライフと手札の循環</h3>' +
          '<ul>' +
            '<li><strong>ライフ消費型ドロー</strong>は「LPを使って手札と山札削減を得る」、<strong>手札消費型ドロー</strong>は「手札を使ってLP消費なしで山札を削る」、<strong>回復カード</strong>は「手札や捨て札をLPへ戻す」役割を持ちます。</li>' +
            '<li>LPが1点になるとライフ消費カードはすべて使えなくなります。手札に余裕があるうちに回復を挟み、次の大型ドローへ繋げる順番を意識しましょう。</li>' +
          '</ul>' +
        '</div>' +
        '<div class="rules-block">' +
          '<h3>2. 初期手札の引き直し（マリガン）の目安</h3>' +
          '<ul>' +
            '<li>序盤にすぐ使えるドロー源（<strong>代償・苦痛・等価交換・転換</strong>など）が1枚以下だったり、<strong>循環・再生・還元・大再生・回収・加速・模倣</strong>など条件付きのカードが3枚以上固まっている場合は、迷わず引き直すのがおすすめです。</li>' +
          '</ul>' +
        '</div>' +
        '<div class="rules-block">' +
          '<h3>3. 強力なコンボ・切り札の活かし方</h3>' +
          '<ul>' +
            '<li><strong>軽減 → 暴発 / 集中 / 禁断の知識</strong>：「軽減」は次に使うライフ消費を最大2点減らせます（最低1点）。LP-1の行動で消費すると効果が活かせないため、<strong>暴発（LP9→7で6ドロー）</strong>や<strong>集中（LP8→6で5ドロー）</strong>に合わせましょう。</li>' +
            '<li><strong>転換 → 模倣 / 回収</strong>：「転換（手札-2 / 3ドロー）」は手札総数を減らさずに山札を3枚削れる主力カードです。直後に<strong>模倣</strong>で2連打したり、<strong>回収</strong>で捨て札から拾い直すと大きく前進します。</li>' +
            '<li><strong>加速は終盤のフィニッシャー</strong>：使用済みカード5枚ごとに1ドロー（最大4枚）のため、中盤〜終盤（10〜15コンボ以降）まで温存するとノーコストで一気に山札を削れます。</li>' +
            '<li><strong>捨て札再利用回復（循環・再生・還元・大再生）</strong>：山札は増えますが、手札を消費せずにLPを大きく回復できます。<strong>山札に戻すカードは「転換」や高効率ドローを選ぶ</strong>と、再ドロー後の展開力が上がります。</li>' +
            '<li><strong>緊急補給は手札が少ないときに</strong>：他手札をすべて捨てて3枚引くため、手札が2〜3枚まで減ったタイミングが最も高効率です。</li>' +
          '</ul>' +
        '</div>' +
        '<div class="rules-block">' +
          '<h3>4. 捨てるカードの選び方と終盤の詰め方</h3>' +
          '<ul>' +
            '<li>手札コストには、LPに余裕があるときの回復カードや、条件を満たしにくい再利用系カードを優先して充て、主力ドローやコンボパーツを温存しましょう。</li>' +
            '<li>山札は残り枚数以上を引けば即座に勝利します。残り山札が<strong>6枚以下</strong>になったら、温存をやめて「今の手札だけで山札0に届くルート」を最優先で探しましょう。</li>' +
          '</ul>' +
        '</div>';

      this.openModal({
        title: 'クリアのヒント — Draw to Zero',
        body: html,
        wide: true,
        footerButtons: [{ label: '閉じる', variant: 'primary', onClick: () => this.closeModal() }]
      });
    }

    openRulesModal() {
      const html =
        '<div class="rules-block">' +
          '<h3>ゲームの目的</h3>' +
          '<ul>' +
            '<li>30枚のデッキから初期手札5枚を引き、<strong>1ターンですべての山札を引き切る（0枚にする）</strong>と勝利です。</li>' +
            '<li>残り山札より多くの枚数を引くカードを使っても勝利します（山札不足による敗北はありません）。</li>' +
            '<li>時間制限・手札上限・カード使用回数上限はありません。</li>' +
          '</ul>' +
        '</div>' +
        '<div class="rules-block">' +
          '<h3>敗北条件とライフのルール</h3>' +
          '<ul>' +
            '<li>初期ライフは10点、最大ライフも10点です（上限を超えて回復しません）。</li>' +
            '<li><strong>ライフが0点になる消費コストは支払えません</strong>（使用後に最低1点残る必要があります）。</li>' +
            '<li>使用可能なカードが1枚もなくなった場合、またはギブアップした場合に敗北となります。</li>' +
            '<li>ゲーム開始時、1枚も使用する前であれば<strong>初期手札を1回だけ引き直し</strong>できます。</li>' +
          '</ul>' +
        '</div>' +
        '<div class="rules-block">' +
          '<h3>領域・除外・模倣のルール</h3>' +
          '<ul>' +
            '<li>使用中のカード自身をコストとして捨てたり、回収したりすることはできません。</li>' +
            '<li>「使用後除外」を持つカードは再利用できず、捨て札にも置かれません。</li>' +
            '<li>「模倣」は直前に解決された通常カードの効果を、コストを改めて支払って実行します（模倣・除外指定カード・持続型効果「軽減」はコピー不可）。</li>' +
            '<li>「軽減」は次のライフ消費型カードのコストを最大2点軽減します（最低消費1点、重複不可、1回使用で消滅）。</li>' +
          '</ul>' +
        '</div>' +
        '<div class="rules-block">' +
          '<h3>キーボード操作</h3>' +
          '<ul>' +
            '<li>Tab / Shift+Tab で手札やボタンを移動、Enter / Space で実行できます。</li>' +
            '<li>数字キー 1〜9 で対応する手札にフォーカスを移動、Esc でモーダルを閉じます。</li>' +
          '</ul>' +
        '</div>';

      this.openModal({
        title: 'ルール確認 — Draw to Zero',
        body: html,
        wide: true,
        footerButtons: [{ label: '閉じる', variant: 'primary', onClick: () => this.closeModal() }]
      });
    }

    openStatsModal(stats, onResetStats) {
      const renderBucket = (title, b, note) => {
        const winRate = b.totalPlays > 0 ? ((b.wins / b.totalPlays) * 100).toFixed(1) + '%' : '---';
        return (
          '<div class="rules-block">' +
            '<h3>' + esc(title) + '</h3>' +
            (note ? '<p class="field-note" style="margin-bottom:8px;">' + esc(note) + '</p>' : '') +
            '<div class="result-stats-grid">' +
              '<div class="stat-box"><span class="stat-box-label">総プレイ回数</span><span class="stat-box-value">' + b.totalPlays + '</span></div>' +
              '<div class="stat-box"><span class="stat-box-label">勝利回数</span><span class="stat-box-value">' + b.wins + '</span></div>' +
              '<div class="stat-box"><span class="stat-box-label">勝率</span><span class="stat-box-value">' + winRate + '</span></div>' +
              '<div class="stat-box"><span class="stat-box-label">現在 / 最高連勝</span><span class="stat-box-value">' + b.currentStreak + ' / ' + b.bestStreak + '</span></div>' +
              '<div class="stat-box"><span class="stat-box-label">最短クリアタイム</span><span class="stat-box-value">' + (b.fastestWinMs != null ? formatDuration(b.fastestWinMs) : '---') + '</span></div>' +
              '<div class="stat-box"><span class="stat-box-label">最少使用枚数</span><span class="stat-box-value">' + (b.minCardsUsedWin != null ? b.minCardsUsedWin + '枚' : '---') + '</span></div>' +
              '<div class="stat-box"><span class="stat-box-label">最大残存ライフ</span><span class="stat-box-value">' + (b.maxRemainingLifeWin != null ? b.maxRemainingLifeWin + ' LP' : '---') + '</span></div>' +
            '</div>' +
          '</div>'
        );
      };

      const html =
        renderBucket('通常モードの成績', stats.normal, 'ランダムシードによる標準ルールの公式記録です。') +
        renderBucket('シードモードの成績', stats.seed, '通常モードの勝率・連勝記録とは分離して保存されています。') +
        '<div class="rules-block">' +
          '<h3>チュートリアル</h3>' +
          '<p style="margin:0;font-size:0.86rem;color:var(--text-secondary);">状況: ' +
          (stats.tutorial.completed ? 'クリア済み' : '未クリア') +
          '（挑戦回数: ' + stats.tutorial.plays + '回）</p>' +
        '</div>';

      this.openModal({
        title: 'プレイ統計・記録',
        body: html,
        wide: true,
        footerButtons: [
          {
            label: '記録を初期化',
            variant: 'danger',
            onClick: () => {
              if (window.confirm('すべてのプレイ統計を初期化しますか？')) {
                onResetStats();
                this.closeModal();
              }
            }
          },
          { label: '閉じる', variant: 'primary', onClick: () => this.closeModal() }
        ]
      });
    }

    openResultModal(engine, callbacks) {
      const state = engine.getPublicState();
      const isWin = state.status === 'won';
      const isError = state.status === 'error';

      let bodyHtml = '';
      if (isWin) {
        bodyHtml =
          '<div class="result-banner is-win">' +
            '<h3 class="result-headline">DRAW TO ZERO</h3>' +
            '<p class="result-sub">すべての山札を引き切りました！' +
            (state.mode === 'tutorial' ? '（チュートリアル完了）' : '') + '</p>' +
          '</div>' +
          '<div class="result-stats-grid">' +
            '<div class="stat-box"><span class="stat-box-label">クリアタイム</span><span class="stat-box-value">' + formatDuration(state.elapsedMs) + '</span></div>' +
            '<div class="stat-box"><span class="stat-box-label">残存ライフ</span><span class="stat-box-value">' + state.life + ' / 10</span></div>' +
            '<div class="stat-box"><span class="stat-box-label">使用カード枚数</span><span class="stat-box-value">' + state.playedCount + '枚</span></div>' +
            '<div class="stat-box"><span class="stat-box-label">累計ドロー枚数</span><span class="stat-box-value">' + state.totalDrawn + '枚</span></div>' +
            '<div class="stat-box"><span class="stat-box-label">最大手札枚数</span><span class="stat-box-value">' + state.maxHandSize + '枚</span></div>' +
            '<div class="stat-box"><span class="stat-box-label">乱数シード</span><span class="stat-box-value" style="font-size:0.9rem;font-family:monospace;">' + esc(state.seed) + '</span></div>' +
          '</div>' +
          '<div class="result-support-bar" style="margin-top:14px;padding:10px 14px;border-radius:10px;background:rgba(229,190,115,0.08);border:1px solid rgba(229,190,115,0.28);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:0.82rem;color:rgba(241,245,249,0.82);">' +
            '<span>クリアありがとうございます！気に入ったら開発を少し応援してもらえると嬉しいです（任意）</span>' +
            '<a href="https://tegralshop.booth.pm/items/9460089" target="_blank" rel="noopener noreferrer" class="btn-sm accent" style="text-decoration:none;white-space:nowrap;">☕ BOOTHで支援する</a>' +
          '</div>';
      } else if (isError) {
        bodyHtml =
          '<div class="result-banner is-loss">' +
            '<h3 class="result-headline">SAFETY STOP</h3>' +
            '<p class="result-sub">異常な処理を検出したため安全に停止しました: ' + esc(state.errorMessage || '') + '</p>' +
          '</div>';
      } else {
        bodyHtml =
          '<div class="result-banner is-loss">' +
            '<h3 class="result-headline">DEFEAT</h3>' +
            '<p class="result-sub">敗北理由: ' + esc(getLossReasonLabel(state.lossReason)) + '</p>' +
          '</div>' +
          '<div class="result-stats-grid">' +
            '<div class="stat-box"><span class="stat-box-label">残り山札枚数</span><span class="stat-box-value">' + state.deckCount + '枚</span></div>' +
            '<div class="stat-box"><span class="stat-box-label">使用カード枚数</span><span class="stat-box-value">' + state.playedCount + '枚</span></div>' +
            '<div class="stat-box"><span class="stat-box-label">累計ドロー枚数</span><span class="stat-box-value">' + state.totalDrawn + '枚</span></div>' +
            '<div class="stat-box"><span class="stat-box-label">乱数シード</span><span class="stat-box-value" style="font-size:0.9rem;font-family:monospace;">' + esc(state.seed) + '</span></div>' +
          '</div>';
      }

      const buttons = [];
      if (state.mode !== 'tutorial') {
        buttons.push({
          label: 'シードをコピー',
          onClick: () => callbacks.onCopySeed(state.seed)
        });
        buttons.push({
          label: '同じシードで再挑戦',
          variant: isWin ? '' : 'accent',
          onClick: () => {
            this.closeModal();
            callbacks.onReplaySameSeed(state.seed);
          }
        });
      }
      buttons.push({
        label: isWin ? 'もう一度遊ぶ' : '新しいゲームを開始',
        variant: 'primary',
        onClick: () => {
          this.closeModal();
          callbacks.onNewGame();
        }
      });

      this.openModal({
        title: isWin ? '勝利リザルト' : isError ? '安全停止' : '敗北リザルト',
        body: bodyHtml,
        footerButtons: buttons
      });
    }

    // =========================================================================
    // 設定モーダル（一般・カードスリーブ・プレイマット）
    // =========================================================================

    openSettingsModal(currentSettings, currentAssets, callbacks) {
      const draft = JSON.parse(JSON.stringify(currentSettings));
      let activeTab = 'general';

      // スリーブ編集用の一時Imageオブジェクト
      let pendingSleeveImg = null;
      let pendingPlaymatDataUrl = currentAssets.playmatDataUrl || null;

      const rootEl = document.createElement('div');
      rootEl.className = 'control-group';

      const tabsEl = document.createElement('div');
      tabsEl.className = 'settings-tabs';
      const tabSpecs = [
        { id: 'general', label: '表示・操作' },
        { id: 'sleeve', label: 'カードスリーブ' },
        { id: 'playmat', label: 'プレイマット' }
      ];
      const panelEl = document.createElement('div');

      const renderTabs = () => {
        tabsEl.innerHTML = '';
        tabSpecs.forEach((t) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tab-btn' + (activeTab === t.id ? ' is-active' : '');
          btn.textContent = t.label;
          btn.addEventListener('click', () => {
            activeTab = t.id;
            renderTabs();
            renderPanel();
          });
          tabsEl.appendChild(btn);
        });
      };

      const loadPreviewImg = (src) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });

      const renderPanel = () => {
        panelEl.innerHTML = '';

        if (activeTab === 'general') {
          panelEl.innerHTML =
            '<div class="control-group">' +
              '<label style="display:flex;justify-content:space-between;align-items:center;gap:12px;">' +
                '<span>アニメーション演出</span>' +
                '<select id="set-anim-mode" class="seed-input" style="min-width:160px;">' +
                  '<option value="full"' + (draft.animationMode === 'full' ? ' selected' : '') + '>フル演出</option>' +
                  '<option value="simple"' + (draft.animationMode === 'simple' ? ' selected' : '') + '>簡略化</option>' +
                  '<option value="off"' + (draft.animationMode === 'off' ? ' selected' : '') + '>無効（オフ）</option>' +
                '</select>' +
              '</label>' +
              '<label style="display:flex;justify-content:space-between;align-items:center;gap:12px;">' +
                '<span>大型・高ライフ消費カードの確認画面を表示</span>' +
                '<input type="checkbox" id="set-confirm-high"' + (draft.confirmHighImpact ? ' checked' : '') + '>' +
              '</label>' +
              '<p class="field-note">OSの「視差効果を減らす（prefers-reduced-motion）」にも対応しています。</p>' +
              '<div style="display:flex;justify-content:flex-end;margin-top:8px;">' +
                '<button type="button" class="btn-sm primary" id="btn-save-general">設定を保存</button>' +
              '</div>' +
            '</div>';

          panelEl.querySelector('#set-anim-mode').addEventListener('change', (e) => {
            draft.animationMode = e.target.value;
          });
          panelEl.querySelector('#set-confirm-high').addEventListener('change', (e) => {
            draft.confirmHighImpact = e.target.checked;
          });
          panelEl.querySelector('#btn-save-general').addEventListener('click', () => {
            callbacks.onSaveGeneral(draft);
          });
        } else if (activeTab === 'sleeve') {
          panelEl.innerHTML =
            '<div class="customizer-layout">' +
              '<div>' +
                '<div class="sleeve-preview-frame"><canvas id="sleeve-preview-canvas" width="252" height="352"></canvas></div>' +
                '<p class="field-note" style="text-align:center;margin-top:6px;">縦横比 63:88 切り抜きプレビュー</p>' +
              '</div>' +
              '<div class="control-group">' +
                '<div>' +
                  '<label class="btn-sm primary" style="display:inline-block;cursor:pointer;">' +
                    '画像を選択 (PNG / JPEG / WebP)' +
                    '<input type="file" id="input-sleeve-file" accept="image/png,image/jpeg,image/webp" hidden>' +
                  '</label>' +
                  '<p class="field-note" style="margin-top:6px;">アップロードした画像は外部送信されず、お使いのブラウザ内（IndexedDB）にのみ保存されます。</p>' +
                '</div>' +
                '<label class="range-row"><span>拡大縮小</span><input type="range" id="sleeve-zoom" min="0.5" max="3" step="0.05" value="' + draft.sleeve.zoom + '"><span id="sleeve-zoom-val">' + Number(draft.sleeve.zoom).toFixed(2) + 'x</span></label>' +
                '<label class="range-row"><span>横位置</span><input type="range" id="sleeve-ox" min="-100" max="100" step="2" value="' + draft.sleeve.offsetX + '"><span id="sleeve-ox-val">' + draft.sleeve.offsetX + '%</span></label>' +
                '<label class="range-row"><span>縦位置</span><input type="range" id="sleeve-oy" min="-100" max="100" step="2" value="' + draft.sleeve.offsetY + '"><span id="sleeve-oy-val">' + draft.sleeve.offsetY + '%</span></label>' +
                '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">' +
                  '<button type="button" class="btn-sm primary" id="btn-save-sleeve">スリーブを保存して適用</button>' +
                  '<button type="button" class="btn-sm" id="btn-reset-sleeve">デフォルトに戻す</button>' +
                '</div>' +
              '</div>' +
            '</div>';

          const canvas = panelEl.querySelector('#sleeve-preview-canvas');
          const ctx = canvas.getContext('2d');

          const drawSleevePreview = (img) => {
            ctx.fillStyle = '#090d16';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            if (!img) return;
            const z = Number(draft.sleeve.zoom) || 1;
            const ox = Number(draft.sleeve.offsetX) || 0;
            const oy = Number(draft.sleeve.offsetY) || 0;
            const imgRatio = img.naturalWidth / img.naturalHeight;
            const boxRatio = canvas.width / canvas.height;
            let bw, bh;
            if (imgRatio > boxRatio) {
              bh = canvas.height;
              bw = bh * imgRatio;
            } else {
              bw = canvas.width;
              bh = bw / imgRatio;
            }
            const dw = bw * z;
            const dh = bh * z;
            const dx = (canvas.width - dw) / 2 + (ox / 100) * (canvas.width * 0.5);
            const dy = (canvas.height - dh) / 2 + (oy / 100) * (canvas.height * 0.5);
            ctx.drawImage(img, dx, dy, dw, dh);
          };

          const initSrc =
            draft.sleeve.useCustom && currentAssets.sleeveRawDataUrl
              ? currentAssets.sleeveRawDataUrl
              : draft.sleeve.useCustom && currentAssets.sleeveDataUrl
              ? currentAssets.sleeveDataUrl
              : Storage.DEFAULT_SLEEVE_PATH;

          loadPreviewImg(initSrc).then((img) => {
            if (!pendingSleeveImg) pendingSleeveImg = img;
            drawSleevePreview(pendingSleeveImg);
          });

          panelEl.querySelector('#input-sleeve-file').addEventListener('change', async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            try {
              const loaded = await Storage.validateAndLoadImageFile(file);
              pendingSleeveImg = loaded.img;
              draft.sleeve.useCustom = true;
              draft.sleeve.zoom = 1;
              draft.sleeve.offsetX = 0;
              draft.sleeve.offsetY = 0;
              panelEl.querySelector('#sleeve-zoom').value = '1';
              panelEl.querySelector('#sleeve-ox').value = '0';
              panelEl.querySelector('#sleeve-oy').value = '0';
              panelEl.querySelector('#sleeve-zoom-val').textContent = '1.00x';
              panelEl.querySelector('#sleeve-ox-val').textContent = '0%';
              panelEl.querySelector('#sleeve-oy-val').textContent = '0%';
              drawSleevePreview(pendingSleeveImg);
            } catch (err) {
              this.showToast(err.message, true);
            }
          });

          const bindSlider = (id, key, suffix, fmt) => {
            const el = panelEl.querySelector('#' + id);
            const out = panelEl.querySelector('#' + id + '-val');
            el.addEventListener('input', () => {
              draft.sleeve[key] = Number(el.value);
              out.textContent = (fmt ? fmt(draft.sleeve[key]) : draft.sleeve[key]) + suffix;
              drawSleevePreview(pendingSleeveImg);
            });
          };
          bindSlider('sleeve-zoom', 'zoom', 'x', (v) => v.toFixed(2));
          bindSlider('sleeve-ox', 'offsetX', '%');
          bindSlider('sleeve-oy', 'offsetY', '%');

          panelEl.querySelector('#btn-save-sleeve').addEventListener('click', async () => {
            if (!pendingSleeveImg || !draft.sleeve.useCustom) {
              this.showToast('先にスリーブ画像を選択してください。', true);
              return;
            }
            const croppedDataUrl = Storage.renderCroppedSleeveDataUrl(pendingSleeveImg, draft.sleeve);
            await callbacks.onSaveSleeve(draft.sleeve, croppedDataUrl);
          });

          panelEl.querySelector('#btn-reset-sleeve').addEventListener('click', async () => {
            draft.sleeve = { useCustom: false, zoom: 1, offsetX: 0, offsetY: 0 };
            pendingSleeveImg = await loadPreviewImg(Storage.DEFAULT_SLEEVE_PATH);
            await callbacks.onResetSleeve();
            renderPanel();
          });
        } else if (activeTab === 'playmat') {
          const pm = draft.playmat;
          panelEl.innerHTML =
            '<div class="customizer-layout playmat-layout">' +
              '<div class="playmat-preview-frame">' +
                '<div id="pm-preview-img" class="playmat-preview-img"></div>' +
                '<div id="pm-preview-overlay" class="playmat-preview-overlay"></div>' +
                '<div class="playmat-preview-mock">DRAW TO ZERO — 視認性プレビュー</div>' +
              '</div>' +
              '<div class="control-group">' +
                '<div>' +
                  '<label class="btn-sm primary" style="display:inline-block;cursor:pointer;">' +
                    'プレイマット画像を選択 (PNG / JPEG / WebP)' +
                    '<input type="file" id="input-pm-file" accept="image/png,image/jpeg,image/webp" hidden>' +
                  '</label>' +
                  '<p class="field-note" style="margin-top:6px;">画像はブラウザ内でリサイズ・圧縮され、外部には送信されません。</p>' +
                '</div>' +
                '<label class="range-row"><span>表示方法</span>' +
                  '<select id="pm-fit" class="seed-input">' +
                    '<option value="cover"' + (pm.fitMode === 'cover' ? ' selected' : '') + '>全面カバー (cover)</option>' +
                    '<option value="contain"' + (pm.fitMode === 'contain' ? ' selected' : '') + '>全体表示 (contain)</option>' +
                    '<option value="center"' + (pm.fitMode === 'center' ? ' selected' : '') + '>中央配置 (center)</option>' +
                  '</select><span></span></label>' +
                '<label class="range-row"><span>拡大縮小</span><input type="range" id="pm-zoom" min="0.5" max="2.5" step="0.05" value="' + pm.zoom + '"><span id="pm-zoom-val">' + Number(pm.zoom).toFixed(2) + 'x</span></label>' +
                '<label class="range-row"><span>横位置</span><input type="range" id="pm-ox" min="-100" max="100" step="2" value="' + pm.offsetX + '"><span id="pm-ox-val">' + pm.offsetX + '%</span></label>' +
                '<label class="range-row"><span>縦位置</span><input type="range" id="pm-oy" min="-100" max="100" step="2" value="' + pm.offsetY + '"><span id="pm-oy-val">' + pm.offsetY + '%</span></label>' +
                '<label class="range-row"><span>画像の明るさ</span><input type="range" id="pm-bright" min="0.2" max="1.3" step="0.02" value="' + pm.brightness + '"><span id="pm-bright-val">' + Math.round(pm.brightness * 100) + '%</span></label>' +
                '<label class="range-row"><span>暗色オーバーレイ</span><input type="range" id="pm-overlay" min="0" max="0.88" step="0.02" value="' + pm.overlayOpacity + '"><span id="pm-overlay-val">' + Math.round(pm.overlayOpacity * 100) + '%</span></label>' +
                '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">' +
                  '<button type="button" class="btn-sm primary" id="btn-save-pm">プレイマットを保存して適用</button>' +
                  '<button type="button" class="btn-sm" id="btn-reset-pm">デフォルトに戻す</button>' +
                '</div>' +
              '</div>' +
            '</div>';

          const prevImg = panelEl.querySelector('#pm-preview-img');
          const prevOverlay = panelEl.querySelector('#pm-preview-overlay');

          const syncPlaymatPreview = () => {
            const url = draft.playmat.useCustom && pendingPlaymatDataUrl
              ? pendingPlaymatDataUrl
              : Storage.DEFAULT_PLAYMAT_PATH;
            prevImg.style.backgroundImage = 'url("' + url.replace(/"/g, '\\"') + '")';
            prevImg.style.filter = 'brightness(' + draft.playmat.brightness + ')';
            prevImg.style.backgroundSize =
              draft.playmat.fitMode === 'contain'
                ? 'contain'
                : draft.playmat.fitMode === 'center'
                ? 'auto'
                : 'cover';
            prevImg.style.backgroundPosition =
              (50 + draft.playmat.offsetX * 0.5) + '% ' + (50 + draft.playmat.offsetY * 0.5) + '%';
            prevImg.style.transform = 'scale(' + draft.playmat.zoom + ')';
            prevOverlay.style.opacity = String(draft.playmat.overlayOpacity);
          };
          syncPlaymatPreview();

          panelEl.querySelector('#input-pm-file').addEventListener('change', async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            try {
              const loaded = await Storage.validateAndLoadImageFile(file);
              pendingPlaymatDataUrl = Storage.compressPlaymatDataUrl(loaded.img);
              draft.playmat.useCustom = true;
              syncPlaymatPreview();
            } catch (err) {
              this.showToast(err.message, true);
            }
          });

          panelEl.querySelector('#pm-fit').addEventListener('change', (e) => {
            draft.playmat.fitMode = e.target.value;
            syncPlaymatPreview();
          });

          const bindPm = (id, key, fmt) => {
            const el = panelEl.querySelector('#' + id);
            const out = panelEl.querySelector('#' + id + '-val');
            el.addEventListener('input', () => {
              draft.playmat[key] = Number(el.value);
              out.textContent = fmt(draft.playmat[key]);
              syncPlaymatPreview();
            });
          };
          bindPm('pm-zoom', 'zoom', (v) => v.toFixed(2) + 'x');
          bindPm('pm-ox', 'offsetX', (v) => v + '%');
          bindPm('pm-oy', 'offsetY', (v) => v + '%');
          bindPm('pm-bright', 'brightness', (v) => Math.round(v * 100) + '%');
          bindPm('pm-overlay', 'overlayOpacity', (v) => Math.round(v * 100) + '%');

          panelEl.querySelector('#btn-save-pm').addEventListener('click', async () => {
            await callbacks.onSavePlaymat(draft.playmat, draft.playmat.useCustom ? pendingPlaymatDataUrl : null);
          });

          panelEl.querySelector('#btn-reset-pm').addEventListener('click', async () => {
            draft.playmat = Storage.createDefaultSettings().playmat;
            pendingPlaymatDataUrl = null;
            await callbacks.onResetPlaymat();
            renderPanel();
          });
        }
      };

      rootEl.appendChild(tabsEl);
      rootEl.appendChild(panelEl);
      renderTabs();
      renderPanel();

      this.openModal({
        title: '設定・カスタマイズ',
        body: rootEl,
        wide: true,
        footerButtons: [{ label: '閉じる', onClick: () => this.closeModal() }]
      });
    }
  }

  return {
    GameUI: GameUI,
    createCardElement: createCardElement,
    formatDuration: formatDuration
  };
});
