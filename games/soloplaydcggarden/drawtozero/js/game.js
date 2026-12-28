(function (root, factory) {
  const CardsModule =
    typeof module !== 'undefined' && module.exports
      ? require('./cards.js')
      : root.DrawToZero && root.DrawToZero.Cards;
  const api = factory(CardsModule);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    window.DrawToZero = window.DrawToZero || {};
    window.DrawToZero.Game = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Cards) {
  'use strict';

  const RULES = {
    DECK_SIZE: 30,
    INITIAL_LIFE: 10,
    MAX_LIFE: 10,
    INITIAL_HAND: 5,
    MAX_RECURSION_DEPTH: 5,
    MAX_EFFECT_STEPS: 200,
    MAX_TOTAL_PLAYS: 200,
    MAX_EVENTS: 1000
  };

  /**
   * 文字列シードから決定的な32ビットハッシュを生成 (xmur3)
   */
  function xmur3(str) {
    const s = String(str);
    let h = 1779033703 ^ s.length;
    for (let i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
  }

  /**
   * Mulberry32 擬似乱数生成器
   */
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createRng(seed) {
    const seedFn = xmur3(seed == null ? 'default' : String(seed));
    return mulberry32(seedFn());
  }

  function generateRandomSeed() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(8);
      crypto.getRandomValues(buf);
      for (let i = 0; i < 8; i++) {
        code += chars[buf[i] % chars.length];
      }
    } else {
      for (let i = 0; i < 8; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
      }
    }
    return 'DTZ-' + code;
  }

  function shuffleInPlace(array, rng) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = array[i];
      array[i] = array[j];
      array[j] = tmp;
    }
    return array;
  }

  function getEffectiveLifeCost(rawCost, activeEffects) {
    if (activeEffects && activeEffects.lifeCostDiscount) {
      const disc = activeEffects.lifeCostDiscount;
      return Math.max(disc.minCost, rawCost - disc.amount);
    }
    return rawCost;
  }

  class GameEngine {
    constructor(options) {
      const opts = options || {};
      this.mode = opts.mode || 'normal'; // 'normal' | 'seed' | 'tutorial'
      this.deckDefinitions = opts.deckDefinitions || Cards.STANDARD_DECK_CARDS;
      this.seed = opts.seed != null && String(opts.seed).trim() !== ''
        ? String(opts.seed).trim()
        : generateRandomSeed();
      this.noShuffle = Boolean(opts.noShuffle || this.mode === 'tutorial');
      this.customInstances = opts.customInstances || null;
      this.reset();
    }

    reset(newSeed) {
      if (newSeed !== undefined && newSeed !== null && String(newSeed).trim() !== '') {
        this.seed = String(newSeed).trim();
      }
      this.rng = createRng(this.seed);
      this.life = RULES.INITIAL_LIFE;
      this.maxLife = RULES.MAX_LIFE;

      let instances;
      if (this.customInstances) {
        instances = this.customInstances.map(function (c) {
          return { uid: c.uid, defId: c.defId, def: c.def };
        });
      } else if (this.mode === 'tutorial') {
        instances = Cards.buildTutorialInstances(this.deckDefinitions);
      } else {
        instances = Cards.buildDeckInstances(this.deckDefinitions);
      }

      this.initialDeckSize = instances.length;
      this.deck = instances.slice();
      if (!this.noShuffle) {
        shuffleInPlace(this.deck, this.rng);
      }

      this.hand = [];
      this.discard = [];
      this.exile = [];
      this.inPlay = null;

      this.mulliganUsed = this.mode === 'tutorial';
      this.playedCount = 0;
      this.totalDrawn = 0;
      this.maxHandSize = 0;
      this.lastResolvedCard = null;
      this.activeEffects = {
        lifeCostDiscount: null
      };

      this.status = 'playing'; // 'playing' | 'won' | 'lost' | 'error'
      this.lossReason = null; // 'life_zero' | 'no_playable_cards' | 'give_up'
      this.errorMessage = null;
      this.isResolving = false;

      this.startedAt = null;
      this.endedAt = null;
      this.cardUsageCounts = Object.create(null);
      this.actionLog = [];
      this._eventCount = 0;

      // 初期手札ドロー（山札の先頭から5枚）
      const drawCount = Math.min(RULES.INITIAL_HAND, this.deck.length);
      for (let i = 0; i < drawCount; i++) {
        this.hand.push(this.deck.shift());
      }
      this.maxHandSize = this.hand.length;

      this._recordLog('ゲーム開始（シード: ' + this.seed + ' / 山札' + this.deck.length + '枚）');

      // チュートリアルや引き直し不可条件で既に詰んでいる場合のみチェック
      if (this.mulliganUsed && !this.hasAnyPlayableCard()) {
        this._finishLoss('no_playable_cards');
      }
    }

    getTotalCardCount() {
      return (
        this.deck.length +
        this.hand.length +
        this.discard.length +
        this.exile.length +
        (this.inPlay ? 1 : 0)
      );
    }

    canMulligan() {
      return (
        this.status === 'playing' &&
        !this.isResolving &&
        !this.mulliganUsed &&
        this.playedCount === 0 &&
        this.mode !== 'tutorial'
      );
    }

    mulligan() {
      if (!this.canMulligan()) {
        return { ok: false, error: '初期手札の引き直しはゲーム開始時に1回のみ行えます。' };
      }
      this._ensureTimerStarted();
      this.isResolving = true;
      try {
        // 手札をすべて山札に戻してシャッフル
        while (this.hand.length > 0) {
          this.deck.push(this.hand.shift());
        }
        shuffleInPlace(this.deck, this.rng);

        const drawCount = Math.min(RULES.INITIAL_HAND, this.deck.length);
        for (let i = 0; i < drawCount; i++) {
          this.hand.push(this.deck.shift());
        }
        this.mulliganUsed = true;
        this.maxHandSize = this.hand.length;
        this._recordLog('初期手札を引き直しました（5枚再ドロー）');

        const events = [{ type: 'mulligan', handSize: this.hand.length }];
        if (!this.hasAnyPlayableCard()) {
          this._finishLoss('no_playable_cards');
          events.push({ type: 'game_lost', reason: 'no_playable_cards' });
        }
        return { ok: true, events: events };
      } finally {
        this.isResolving = false;
      }
    }

    giveUp() {
      if (this.status !== 'playing' || this.isResolving) {
        return { ok: false, error: '現在ギブアップできません。' };
      }
      this._finishLoss('give_up');
      this._recordLog('ギブアップしました。');
      return { ok: true, events: [{ type: 'game_lost', reason: 'give_up' }] };
    }

    _ensureTimerStarted() {
      if (this.startedAt == null) {
        this.startedAt = Date.now();
      }
    }

    getElapsedMs() {
      if (this.startedAt == null) {
        return 0;
      }
      const end = this.endedAt != null ? this.endedAt : Date.now();
      return Math.max(0, end - this.startedAt);
    }

    /**
     * 指定カードの使用可否・必要選択・コスト詳細を判定する
     */
    getCardPlayability(cardUid) {
      if (this.status !== 'playing') {
        return { playable: false, reason: 'ゲームは終了しています。' };
      }
      const card = this.hand.find(function (c) {
        return c.uid === cardUid;
      });
      if (!card) {
        return { playable: false, reason: '手札に存在しないカードです。' };
      }

      const isMimic = card.def.cost && card.def.cost.type === 'copy_last';
      let effectiveDef = card.def;

      if (isMimic) {
        if (!this.lastResolvedCard) {
          return {
            playable: false,
            reason: '直前に解決されたカードがありません。',
            isMimic: true
          };
        }
        if (
          !this.lastResolvedCard.copyable ||
          this.lastResolvedCard.exileAfterUse ||
          this.lastResolvedCard.persistent ||
          this.lastResolvedCard.id === 'mohou'
        ) {
          return {
            playable: false,
            reason: '直前のカード「' + this.lastResolvedCard.name + '」はコピー対象外です。',
            isMimic: true
          };
        }
        effectiveDef = this.lastResolvedCard;
      }

      const otherHandCount = this.hand.length - 1;
      const discardCount = this.discard.length;
      const deckCount = this.deck.length;
      const cost = effectiveDef.cost || { type: 'none' };
      const effects = effectiveDef.effects || [];

      const info = {
        playable: true,
        reason: null,
        card: card,
        effectiveDef: effectiveDef,
        isMimic: isMimic,
        costType: cost.type,
        needsX: false,
        validXValues: [],
        needsHandTargets: false,
        handTargetCount: 0,
        needsDiscardTargets: false,
        discardTargetCount: 0,
        discardTargetMode: null, // 'return_to_deck' | 'recover'
        needsDeckTargets: false,
        deckTargetMode: null, // 'search' | 'peek_pick' | 'scry'
        deckTargetAmount: 0,
        effectiveLifeCost: null,
        rawLifeCost: null,
        lifeCostMap: null,
        discountApplied: false,
        requiresModal: false
      };

      // コスト判定
      if (cost.type === 'life') {
        const effCost = getEffectiveLifeCost(cost.amount, this.activeEffects);
        info.rawLifeCost = cost.amount;
        info.effectiveLifeCost = effCost;
        info.discountApplied = effCost < cost.amount;
        if (this.life - effCost < 1) {
          info.playable = false;
          info.reason = 'ライフ不足（必要LP: ' + effCost + ' / ライフを0にするコストは支払えません）';
          return info;
        }
      } else if (cost.type === 'life_x') {
        info.needsX = true;
        info.requiresModal = true;
        info.lifeCostMap = Object.create(null);
        for (let x = cost.min; x <= cost.max; x++) {
          const effCost = getEffectiveLifeCost(x, this.activeEffects);
          info.lifeCostMap[x] = effCost;
          if (this.life - effCost >= 1) {
            info.validXValues.push(x);
          }
        }
        info.discountApplied = Boolean(this.activeEffects.lifeCostDiscount);
        if (info.validXValues.length === 0) {
          info.playable = false;
          info.reason = 'ライフ不足（残りLPが1点のためライフ消費コストを支払えません）';
          return info;
        }
      } else if (cost.type === 'discard_hand') {
        if (otherHandCount < cost.amount) {
          info.playable = false;
          info.reason = '手札不足（他に' + cost.amount + '枚の捨てる手札が必要です）';
          return info;
        }
        info.needsHandTargets = true;
        info.handTargetCount = cost.amount;
        info.requiresModal = true;
      } else if (cost.type === 'discard_hand_x') {
        info.needsX = true;
        info.needsHandTargets = true;
        info.requiresModal = true;
        const maxAvailable = Math.min(cost.max, otherHandCount);
        for (let x = cost.min; x <= maxAvailable; x++) {
          info.validXValues.push(x);
        }
        if (info.validXValues.length === 0) {
          info.playable = false;
          info.reason = '手札不足（他に最低' + cost.min + '枚の捨てる手札が必要です）';
          return info;
        }
      } else if (cost.type === 'discard_all_hand') {
        const minReq = cost.minRequired || 1;
        if (otherHandCount < minReq) {
          info.playable = false;
          info.reason = '手札不足（このカード以外に最低' + minReq + '枚の手札が必要です）';
          return info;
        }
        info.requiresModal = true;
      } else if (cost.type === 'return_discard') {
        if (discardCount < cost.amount) {
          info.playable = false;
          info.reason = '捨て札不足（山札に戻す捨て札が' + cost.amount + '枚必要です）';
          return info;
        }
        info.needsDiscardTargets = true;
        info.discardTargetCount = cost.amount;
        info.discardTargetMode = 'return_to_deck';
        info.requiresModal = true;
      } else if (cost.type === 'return_discard_x') {
        info.needsX = true;
        info.needsDiscardTargets = true;
        info.discardTargetMode = 'return_to_deck';
        info.requiresModal = true;
        const maxAvail = Math.min(cost.max, discardCount);
        for (let x = cost.min; x <= maxAvail; x++) {
          info.validXValues.push(x);
        }
        if (info.validXValues.length === 0) {
          info.playable = false;
          info.reason = '捨て札不足（山札に戻せる捨て札がありません）';
          return info;
        }
      } else if (cost.type === 'deck_lte') {
        if (deckCount > cost.threshold) {
          info.playable = false;
          info.reason = '条件未達（山札が' + cost.threshold + '枚以下のときのみ使用できます）';
          return info;
        }
      }

      // 効果側の使用条件判定
      for (let i = 0; i < effects.length; i++) {
        const eff = effects[i];
        if (eff.type === 'recover_from_discard') {
          if (discardCount < eff.amount) {
            info.playable = false;
            info.reason = '捨て札に回収できるカードがありません。';
            return info;
          }
          info.needsDiscardTargets = true;
          info.discardTargetCount = eff.amount;
          info.discardTargetMode = 'recover';
          info.requiresModal = true;
        } else if (eff.type === 'draw_by_played_count') {
          const drawAmt = Math.min(eff.maxDraw, Math.floor(this.playedCount / eff.perPlayed));
          if (drawAmt <= 0) {
            info.playable = false;
            info.reason =
              '使用済みカードが' +
              eff.perPlayed +
              '枚未満のため効果を発動できません（現在' +
              this.playedCount +
              '枚）。';
            return info;
          }
          info.computedDrawAmount = drawAmt;
        } else if (eff.type === 'search_deck') {
          if (deckCount < 1) {
            info.playable = false;
            info.reason = '山札にカードがありません。';
            return info;
          }
          info.needsDeckTargets = true;
          info.deckTargetMode = 'search';
          info.deckTargetAmount = 1;
          info.requiresModal = true;
        } else if (eff.type === 'peek_and_pick') {
          if (deckCount < 1) {
            info.playable = false;
            info.reason = '山札にカードがありません。';
            return info;
          }
          info.needsDeckTargets = true;
          info.deckTargetMode = 'peek_pick';
          info.deckTargetAmount = Math.min(eff.amount, deckCount);
          info.requiresModal = true;
        } else if (eff.type === 'scry_reorder') {
          if (deckCount < 1) {
            info.playable = false;
            info.reason = '山札にカードがありません。';
            return info;
          }
          info.needsDeckTargets = true;
          info.deckTargetMode = 'scry';
          info.deckTargetAmount = Math.min(eff.amount, deckCount);
          info.requiresModal = true;
        }
      }

      // 大型カードや重要な消費（LP4以上消費・模倣）は確認モーダル対象フラグを立てる
      if (
        card.def.category === 'heavy' ||
        isMimic ||
        (info.effectiveLifeCost != null && info.effectiveLifeCost >= 4)
      ) {
        info.highImpact = true;
      }

      return info;
    }

    hasAnyPlayableCard() {
      for (let i = 0; i < this.hand.length; i++) {
        if (this.getCardPlayability(this.hand[i].uid).playable) {
          return true;
        }
      }
      return false;
    }

    getPlayableCards() {
      const result = [];
      for (let i = 0; i < this.hand.length; i++) {
        const info = this.getCardPlayability(this.hand[i].uid);
        if (info.playable) {
          result.push(info);
        }
      }
      return result;
    }

    /**
     * 山札の上からN枚をプレビュー（選別・予見UI用）
     */
    peekTopDeck(count) {
      return this.deck.slice(0, Math.min(count, this.deck.length));
    }

    /**
     * カード使用処理（仕様書セクション7の8段階手順に厳密準拠）
     */
    playCard(cardUid, options) {
      const opts = options || {};
      if (this.isResolving) {
        return { ok: false, error: 'カード効果を処理中のため操作できません。' };
      }
      if (this.status !== 'playing') {
        return { ok: false, error: 'ゲームはすでに終了しています。' };
      }

      // 1-2. カード選択と使用条件確認
      const playInfo = this.getCardPlayability(cardUid);
      if (!playInfo.playable) {
        return { ok: false, error: playInfo.reason || 'このカードは現在使用できません。' };
      }

      // 3-4. Xと選択対象の事前バリデーション（キャンセルや不正入力で状態を壊さない）
      const validation = this._validateSelection(cardUid, playInfo, opts);
      if (!validation.ok) {
        return validation;
      }

      // 無限ループ・暴走防止チェック
      if (this.playedCount >= RULES.MAX_TOTAL_PLAYS) {
        this._triggerLoopError('カード使用回数が安全上限（' + RULES.MAX_TOTAL_PLAYS + '回）を超過しました。');
        return { ok: false, error: this.errorMessage };
      }

      this._ensureTimerStarted();
      this.isResolving = true;
      const events = [];
      const emit = (ev) => {
        this._eventCount++;
        if (this._eventCount > RULES.MAX_EVENTS) {
          throw new Error('イベント発火回数が安全上限（' + RULES.MAX_EVENTS + '回）を超過しました。');
        }
        events.push(ev);
      };

      try {
        // 使用中のカードを手札から取り出し inPlay へ移動（自己コスト・自己回収を物理的に防止）
        const handIdx = this.hand.findIndex(function (c) {
          return c.uid === cardUid;
        });
        const card = this.hand.splice(handIdx, 1)[0];
        this.inPlay = card;

        const effectiveDef = playInfo.effectiveDef;
        const chosenX = validation.chosenX;

        emit({
          type: 'card_play_start',
          card: card,
          effectiveDef: effectiveDef,
          isMimic: playInfo.isMimic,
          isHeavy: card.def.category === 'heavy'
        });

        // 5. コスト支払い
        this._payCost(effectiveDef, playInfo, validation, emit);

        // 6. 効果解決
        const execState = { steps: 0, depth: 0, victoryTriggered: false };
        this._resolveEffects(effectiveDef.effects, chosenX, validation, execState, emit);

        // 7. 使用したカードを捨て札または除外領域へ移動
        this.inPlay = null;
        if (card.def.exileAfterUse) {
          this.exile.push(card);
          emit({ type: 'card_exiled', card: card });
        } else {
          this.discard.push(card);
          emit({ type: 'card_discarded', card: card });
        }

        this.playedCount++;
        this.cardUsageCounts[card.defId] = (this.cardUsageCounts[card.defId] || 0) + 1;
        this.lastResolvedCard = card.def;

        // ログ記録
        const logSummary = playInfo.isMimic
          ? '「模倣」で「' + effectiveDef.name + '」をコピー発動'
          : '「' + card.def.name + '」を使用' + (chosenX != null ? ' (X=' + chosenX + ')' : '');
        this._recordLog(logSummary + ' [LP:' + this.life + ' / 山札:' + this.deck.length + ']');

        // 領域整合性チェック（全領域合計が初期枚数と一致）
        if (this.getTotalCardCount() !== this.initialDeckSize) {
          throw new Error(
            'カード総数の整合性エラーが発生しました（期待: ' +
              this.initialDeckSize +
              ', 実際: ' +
              this.getTotalCardCount() +
              '）'
          );
        }

        // 8. 勝敗判定
        if (this.deck.length === 0) {
          this.status = 'won';
          this.endedAt = Date.now();
          this._recordLog('山札をすべて引き切りました！ DRAW TO ZERO!');
          emit({ type: 'game_won' });
        } else if (this.life <= 0) {
          this._finishLoss('life_zero');
          emit({ type: 'game_lost', reason: 'life_zero' });
        } else if (!this.hasAnyPlayableCard()) {
          this._finishLoss('no_playable_cards');
          emit({ type: 'game_lost', reason: 'no_playable_cards' });
        }

        return { ok: true, events: events };
      } catch (err) {
        // 異常ループや整合性エラーを安全終了
        if (this.inPlay) {
          this.discard.push(this.inPlay);
          this.inPlay = null;
        }
        this._triggerLoopError(err && err.message ? err.message : 'カード効果処理中に異常が発生しました。');
        return { ok: false, error: this.errorMessage, events: events };
      } finally {
        this.isResolving = false;
      }
    }

    _validateSelection(cardUid, playInfo, opts) {
      const cost = playInfo.effectiveDef.cost || { type: 'none' };
      let chosenX = null;

      if (playInfo.needsX) {
        const x = Number(opts.x);
        if (!Number.isInteger(x) || playInfo.validXValues.indexOf(x) === -1) {
          return { ok: false, error: 'Xの値が有効な範囲外です。' };
        }
        chosenX = x;
      }

      // 手札捨てコスト検証
      let discardHandUids = [];
      if (cost.type === 'discard_hand' || cost.type === 'discard_hand_x') {
        const reqCount = cost.type === 'discard_hand' ? cost.amount : chosenX;
        const raw = Array.isArray(opts.discardHandUids) ? opts.discardHandUids : [];
        if (raw.length !== reqCount) {
          return { ok: false, error: '捨てる手札を' + reqCount + '枚選択してください。' };
        }
        const seen = Object.create(null);
        for (let i = 0; i < raw.length; i++) {
          const uid = raw[i];
          if (uid === cardUid) {
            return { ok: false, error: '使用するカード自身をコストとして捨てることはできません。' };
          }
          if (seen[uid]) {
            return { ok: false, error: '同じカードを重複して選択することはできません。' };
          }
          seen[uid] = true;
          const exists = this.hand.some(function (c) {
            return c.uid === uid;
          });
          if (!exists) {
            return { ok: false, error: '選択されたカードが手札に見つかりません。' };
          }
        }
        discardHandUids = raw.slice();
      } else if (cost.type === 'discard_all_hand') {
        discardHandUids = this.hand
          .filter(function (c) {
            return c.uid !== cardUid;
          })
          .map(function (c) {
            return c.uid;
          });
        if (discardHandUids.length < (cost.minRequired || 1)) {
          return { ok: false, error: '捨てる手札が不足しています。' };
        }
      }

      // 捨て札から山札に戻すコスト検証
      let returnDiscardUids = [];
      if (cost.type === 'return_discard' || cost.type === 'return_discard_x') {
        const reqCount = cost.type === 'return_discard' ? cost.amount : chosenX;
        const raw = Array.isArray(opts.returnDiscardUids) ? opts.returnDiscardUids : [];
        if (raw.length !== reqCount) {
          return { ok: false, error: '山札に戻す捨て札を' + reqCount + '枚選択してください。' };
        }
        const seen = Object.create(null);
        for (let i = 0; i < raw.length; i++) {
          const uid = raw[i];
          if (uid === cardUid || seen[uid]) {
            return { ok: false, error: '不正な捨て札の選択です。' };
          }
          seen[uid] = true;
          const exists = this.discard.some(function (c) {
            return c.uid === uid;
          });
          if (!exists) {
            return { ok: false, error: '選択されたカードが捨て札に見つかりません。' };
          }
        }
        returnDiscardUids = raw.slice();
      }

      // 回収ターゲット検証
      let recoverDiscardUids = [];
      if (playInfo.discardTargetMode === 'recover') {
        const reqCount = playInfo.discardTargetCount;
        const raw = Array.isArray(opts.recoverDiscardUids) ? opts.recoverDiscardUids : [];
        if (raw.length !== reqCount) {
          return { ok: false, error: '回収する捨て札を' + reqCount + '枚選択してください。' };
        }
        const seen = Object.create(null);
        for (let i = 0; i < raw.length; i++) {
          const uid = raw[i];
          if (uid === cardUid || seen[uid]) {
            return { ok: false, error: '不正な回収対象です。' };
          }
          seen[uid] = true;
          const exists = this.discard.some(function (c) {
            return c.uid === uid;
          });
          if (!exists) {
            return { ok: false, error: '選択されたカードが捨て札に見つかりません。' };
          }
        }
        recoverDiscardUids = raw.slice();
      }

      // 山札選択系検証（探索・予見・選別）
      let searchDeckUid = null;
      let peekPickUid = null;
      let scryOrderUids = null;

      if (playInfo.deckTargetMode === 'search') {
        const uid = opts.searchDeckUid;
        const exists = this.deck.some(function (c) {
          return c.uid === uid;
        });
        if (!exists) {
          return { ok: false, error: '山札からカードを選択してください。' };
        }
        searchDeckUid = uid;
      } else if (playInfo.deckTargetMode === 'peek_pick') {
        const top = this.peekTopDeck(playInfo.deckTargetAmount);
        const uid = opts.peekPickUid;
        const exists = top.some(function (c) {
          return c.uid === uid;
        });
        if (!exists) {
          return { ok: false, error: '表示された山札の上のカードから1枚選択してください。' };
        }
        peekPickUid = uid;
      } else if (playInfo.deckTargetMode === 'scry') {
        const top = this.peekTopDeck(playInfo.deckTargetAmount);
        const raw = Array.isArray(opts.scryOrderUids) ? opts.scryOrderUids : [];
        if (raw.length !== top.length) {
          return { ok: false, error: '並べ替え順をすべて指定してください。' };
        }
        const topSet = Object.create(null);
        for (let i = 0; i < top.length; i++) topSet[top[i].uid] = true;
        const seen = Object.create(null);
        for (let i = 0; i < raw.length; i++) {
          if (!topSet[raw[i]] || seen[raw[i]]) {
            return { ok: false, error: '不正な並べ替え指定です。' };
          }
          seen[raw[i]] = true;
        }
        scryOrderUids = raw.slice();
      }

      return {
        ok: true,
        chosenX: chosenX,
        discardHandUids: discardHandUids,
        returnDiscardUids: returnDiscardUids,
        recoverDiscardUids: recoverDiscardUids,
        searchDeckUid: searchDeckUid,
        peekPickUid: peekPickUid,
        scryOrderUids: scryOrderUids
      };
    }

    _payCost(effectiveDef, playInfo, validation, emit) {
      const cost = effectiveDef.cost || { type: 'none' };

      if (cost.type === 'life' || cost.type === 'life_x') {
        const rawAmount = cost.type === 'life' ? cost.amount : validation.chosenX;
        const effectiveCost = getEffectiveLifeCost(rawAmount, this.activeEffects);
        if (this.life - effectiveCost < 1) {
          throw new Error('ライフが0以下になるコストは支払えません。');
        }
        const hadDiscount = Boolean(this.activeEffects.lifeCostDiscount);
        if (hadDiscount) {
          this.activeEffects.lifeCostDiscount = null;
          emit({ type: 'buff_consumed', buffType: 'lifeCostDiscount' });
        }
        this.life -= effectiveCost;
        emit({ type: 'life_change', delta: -effectiveCost, life: this.life });
      } else if (
        cost.type === 'discard_hand' ||
        cost.type === 'discard_hand_x' ||
        cost.type === 'discard_all_hand'
      ) {
        const moved = [];
        for (let i = 0; i < validation.discardHandUids.length; i++) {
          const uid = validation.discardHandUids[i];
          const idx = this.hand.findIndex(function (c) {
            return c.uid === uid;
          });
          if (idx === -1) throw new Error('手札コストの移動に失敗しました。');
          const removed = this.hand.splice(idx, 1)[0];
          this.discard.push(removed);
          moved.push(removed);
        }
        emit({ type: 'hand_discarded', cards: moved });
      } else if (cost.type === 'return_discard' || cost.type === 'return_discard_x') {
        const moved = [];
        for (let i = 0; i < validation.returnDiscardUids.length; i++) {
          const uid = validation.returnDiscardUids[i];
          const idx = this.discard.findIndex(function (c) {
            return c.uid === uid;
          });
          if (idx === -1) throw new Error('捨て札戻しコストの移動に失敗しました。');
          const removed = this.discard.splice(idx, 1)[0];
          this.deck.push(removed);
          moved.push(removed);
        }
        shuffleInPlace(this.deck, this.rng);
        emit({ type: 'returned_to_deck', cards: moved, deckRemaining: this.deck.length });
      }
    }

    _resolveEffects(effects, chosenX, validation, execState, emit) {
      execState.depth++;
      if (execState.depth > RULES.MAX_RECURSION_DEPTH) {
        throw new Error('効果の再帰深度が安全上限（' + RULES.MAX_RECURSION_DEPTH + '）を超過しました。');
      }

      try {
        for (let i = 0; i < effects.length; i++) {
          if (execState.victoryTriggered) break;
          execState.steps++;
          if (execState.steps > RULES.MAX_EFFECT_STEPS) {
            throw new Error('効果の処理回数が安全上限（' + RULES.MAX_EFFECT_STEPS + '）を超過しました。');
          }

          const eff = effects[i];
          switch (eff.type) {
            case 'draw':
              this._doDraw(eff.amount, execState, emit);
              break;
            case 'draw_x':
              this._doDraw(chosenX + (eff.offset || 0), execState, emit);
              break;
            case 'draw_by_played_count': {
              const amount = Math.min(eff.maxDraw, Math.floor(this.playedCount / eff.perPlayed));
              this._doDraw(amount, execState, emit);
              break;
            }
            case 'draw_all_if_deck_lte': {
              if (this.deck.length <= eff.threshold) {
                this._doDraw(this.deck.length, execState, emit);
              }
              break;
            }
            case 'heal':
              this._doHeal(eff.amount, emit);
              break;
            case 'heal_x':
              this._doHeal(chosenX * (eff.multiplier || 1), emit);
              break;
            case 'recover_from_discard': {
              const recovered = [];
              for (let k = 0; k < validation.recoverDiscardUids.length; k++) {
                const uid = validation.recoverDiscardUids[k];
                const idx = this.discard.findIndex(function (c) {
                  return c.uid === uid;
                });
                if (idx === -1) throw new Error('回収対象の捨て札が見つかりません。');
                const card = this.discard.splice(idx, 1)[0];
                this.hand.push(card);
                recovered.push(card);
              }
              if (this.hand.length > this.maxHandSize) {
                this.maxHandSize = this.hand.length;
              }
              emit({ type: 'cards_recovered', cards: recovered });
              break;
            }
            case 'apply_life_discount': {
              // 重複させず上書き設定
              this.activeEffects.lifeCostDiscount = {
                amount: eff.amount,
                minCost: eff.minCost || 1,
                sourceName: this.inPlay ? this.inPlay.def.name : '軽減'
              };
              emit({
                type: 'buff_applied',
                buffType: 'lifeCostDiscount',
                buff: this.activeEffects.lifeCostDiscount
              });
              break;
            }
            case 'search_deck': {
              const idx = this.deck.findIndex(function (c) {
                return c.uid === validation.searchDeckUid;
              });
              if (idx === -1) throw new Error('山札に選択カードが見つかりません。');
              const found = this.deck.splice(idx, 1)[0];
              this.hand.push(found);
              this.totalDrawn++;
              if (this.hand.length > this.maxHandSize) {
                this.maxHandSize = this.hand.length;
              }
              shuffleInPlace(this.deck, this.rng);
              emit({ type: 'cards_drawn', cards: [found], deckRemaining: this.deck.length });
              if (this.deck.length === 0) {
                execState.victoryTriggered = true;
              }
              break;
            }
            case 'peek_and_pick': {
              const n = Math.min(eff.amount, this.deck.length);
              const top = this.deck.splice(0, n);
              const pickIdx = top.findIndex(function (c) {
                return c.uid === validation.peekPickUid;
              });
              if (pickIdx === -1) throw new Error('予見の選択カードが見つかりません。');
              const picked = top.splice(pickIdx, 1)[0];
              this.hand.push(picked);
              this.totalDrawn++;
              if (this.hand.length > this.maxHandSize) {
                this.maxHandSize = this.hand.length;
              }
              // 残りを山札の上に戻す
              this.deck = top.concat(this.deck);
              emit({ type: 'cards_drawn', cards: [picked], deckRemaining: this.deck.length });
              if (this.deck.length === 0) {
                execState.victoryTriggered = true;
              }
              break;
            }
            case 'scry_reorder': {
              const n = Math.min(eff.amount, this.deck.length);
              const top = this.deck.splice(0, n);
              const byUid = Object.create(null);
              for (let k = 0; k < top.length; k++) byUid[top[k].uid] = top[k];
              const reordered = validation.scryOrderUids.map(function (u) {
                return byUid[u];
              });
              this.deck = reordered.concat(this.deck);
              emit({ type: 'deck_reordered', count: reordered.length });
              break;
            }
            default:
              throw new Error('未知のカード効果タイプです: ' + eff.type);
          }
        }
      } finally {
        execState.depth--;
      }
    }

    _doDraw(requestedAmount, execState, emit) {
      const actualCount = Math.min(Math.max(0, requestedAmount), this.deck.length);
      const drawn = [];
      for (let i = 0; i < actualCount; i++) {
        const card = this.deck.shift();
        this.hand.push(card);
        drawn.push(card);
      }
      this.totalDrawn += drawn.length;
      if (this.hand.length > this.maxHandSize) {
        this.maxHandSize = this.hand.length;
      }
      if (drawn.length > 0) {
        emit({
          type: 'cards_drawn',
          cards: drawn,
          requested: requestedAmount,
          deckRemaining: this.deck.length
        });
      }
      if (this.deck.length === 0) {
        execState.victoryTriggered = true;
      }
    }

    _doHeal(amount, emit) {
      const before = this.life;
      this.life = Math.min(this.maxLife, this.life + Math.max(0, amount));
      const actual = this.life - before;
      emit({
        type: 'life_change',
        delta: actual,
        rawHeal: amount,
        life: this.life
      });
    }

    _finishLoss(reason) {
      this.status = 'lost';
      this.lossReason = reason;
      this.endedAt = Date.now();
    }

    _triggerLoopError(message) {
      this.status = 'error';
      this.errorMessage = message;
      this.endedAt = Date.now();
      this._recordLog('[異常検出] ' + message);
    }

    _recordLog(text) {
      this.actionLog.push({
        step: this.playedCount,
        text: text
      });
      if (this.actionLog.length > 80) {
        this.actionLog.shift();
      }
    }

    /**
     * 公開情報のみを含む状態ビュー（戦略AIやUI向け。山札の中身・順序は公開しない）
     */
    getPublicState() {
      return {
        mode: this.mode,
        seed: this.seed,
        life: this.life,
        maxLife: this.maxLife,
        deckCount: this.deck.length,
        hand: this.hand.slice(),
        discard: this.discard.slice(),
        exile: this.exile.slice(),
        inPlay: this.inPlay,
        mulliganUsed: this.mulliganUsed,
        canMulligan: this.canMulligan(),
        playedCount: this.playedCount,
        totalDrawn: this.totalDrawn,
        maxHandSize: this.maxHandSize,
        lastResolvedCard: this.lastResolvedCard,
        activeEffects: {
          lifeCostDiscount: this.activeEffects.lifeCostDiscount
            ? Object.assign({}, this.activeEffects.lifeCostDiscount)
            : null
        },
        status: this.status,
        lossReason: this.lossReason,
        errorMessage: this.errorMessage,
        elapsedMs: this.getElapsedMs(),
        actionLog: this.actionLog.slice()
      };
    }

    /**
     * 非公開の山札順序を使わずに「残り山札に残っているはずのカード枚数構成」を算出
     * （人間プレイヤーが公開情報から逆算できる情報のみ）
     */
    getInferredRemainingDeckCounts() {
      const counts = Object.create(null);
      for (let i = 0; i < this.deckDefinitions.length; i++) {
        const d = this.deckDefinitions[i];
        counts[d.id] = d.count || 0;
      }
      const deduct = (list) => {
        for (let i = 0; i < list.length; i++) {
          const id = list[i].defId;
          if (counts[id] != null) counts[id] = Math.max(0, counts[id] - 1);
        }
      };
      deduct(this.hand);
      deduct(this.discard);
      deduct(this.exile);
      if (this.inPlay) deduct([this.inPlay]);
      return counts;
    }
  }

  return {
    RULES: RULES,
    createRng: createRng,
    generateRandomSeed: generateRandomSeed,
    shuffleInPlace: shuffleInPlace,
    getEffectiveLifeCost: getEffectiveLifeCost,
    GameEngine: GameEngine
  };
});
