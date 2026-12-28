(function (root) {
  'use strict';

  const DTZ = root.DrawToZero;
  if (!DTZ || !DTZ.Cards || !DTZ.Game || !DTZ.Storage || !DTZ.UI) {
    console.error('Draw to Zero の必須モジュールが読み込まれていません。');
    return;
  }

  const { Game, Storage, UI } = DTZ;

  let settings = Storage.loadSettings();
  let customAssets = {
    sleeveDataUrl: null,
    playmatDataUrl: null
  };

  let engine = null;
  let ui = null;
  let isBusy = false; // 効果解決・アニメーション中の二重操作防止ロック
  let resultRecorded = false;
  let timerHandle = null;

  function startTimerLoop() {
    if (timerHandle != null) return;
    timerHandle = setInterval(function () {
      if (engine && engine.status === 'playing' && engine.startedAt != null) {
        ui.updateTimer(engine.getElapsedMs());
      } else {
        stopTimerLoop();
      }
    }, 250);
  }

  function stopTimerLoop() {
    if (timerHandle != null) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  async function copySeedToClipboard(seedText) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(seedText);
        ui.showToast('シード「' + seedText + '」をコピーしました。');
        return;
      }
    } catch (_e) {}

    // フォールバック
    const temp = document.createElement('textarea');
    temp.value = seedText;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    try {
      document.execCommand('copy');
      ui.showToast('シード「' + seedText + '」をコピーしました。');
    } catch (_e) {
      ui.showToast('コピーに失敗しました。手動で選択してください: ' + seedText, true);
    }
    temp.remove();
  }

  function startNewGame(mode, seed) {
    const targetMode = mode || (engine ? engine.mode : 'normal');
    let targetSeed = seed;
    if (targetMode === 'normal') {
      targetSeed = Game.generateRandomSeed();
    } else if (targetMode === 'seed') {
      targetSeed =
        seed && String(seed).trim() !== ''
          ? String(seed).trim()
          : Game.generateRandomSeed();
    } else if (targetMode === 'tutorial') {
      targetSeed = 'TUTORIAL-FIXED';
    }

    stopTimerLoop();
    isBusy = false;
    resultRecorded = false;
    engine = new Game.GameEngine({
      mode: targetMode,
      seed: targetSeed
    });

    ui.clearInspector();
    ui.renderBoard(engine);

    if (engine.status !== 'playing') {
      handleGameEnded();
    }
  }

  function handleGameEnded() {
    stopTimerLoop();
    if (!resultRecorded && engine && engine.status !== 'playing') {
      resultRecorded = true;
      if (engine.status === 'won' || engine.status === 'lost') {
        Storage.recordGameResult({
          mode: engine.mode,
          seed: engine.seed,
          won: engine.status === 'won',
          elapsedMs: engine.getElapsedMs(),
          playedCount: engine.playedCount,
          totalDrawn: engine.totalDrawn,
          life: engine.life,
          deckRemaining: engine.deck.length,
          lossReason: engine.lossReason
        });
      }
    }

    ui.openResultModal(engine, {
      onCopySeed: (s) => copySeedToClipboard(s),
      onReplaySameSeed: (s) => startNewGame('seed', s),
      onNewGame: () => {
        if (engine.mode === 'tutorial') {
          startNewGame('normal');
        } else if (engine.mode === 'seed') {
          startNewGame('seed', Game.generateRandomSeed());
        } else {
          startNewGame('normal');
        }
      }
    });
  }

  function executeCardPlay(cardUid, options) {
    if (isBusy || !engine || engine.status !== 'playing') return;
    isBusy = true;

    const res = engine.playCard(cardUid, options);
    if (!res.ok) {
      isBusy = false;
      ui.showToast(res.error || 'カードを使用できませんでした。', true);
      if (engine.status === 'error') {
        ui.renderBoard(engine);
        handleGameEnded();
      }
      return;
    }

    if (engine.status === 'playing') {
      startTimerLoop();
    }

    // 新規ドローされたカードUIDを抽出（ドローアニメ用）
    const drawnUids = [];
    for (let i = 0; i < res.events.length; i++) {
      const ev = res.events[i];
      if (ev.type === 'cards_drawn' || ev.type === 'cards_recovered') {
        for (let k = 0; k < ev.cards.length; k++) {
          drawnUids.push(ev.cards[k].uid);
        }
      }
    }

    ui.playEventAnimations(res.events, settings.animationMode, function () {
      ui.renderBoard(engine, drawnUids);
      isBusy = false;
      if (engine.status !== 'playing') {
        handleGameEnded();
      }
    });
  }

  function handleCardClicked(card, playInfo) {
    if (isBusy || !engine || engine.status !== 'playing') return;

    if (!playInfo.playable) {
      ui.showToast(playInfo.reason || 'このカードは現在使用できません。', true);
      return;
    }

    const needsConfirmModal =
      playInfo.requiresModal || (settings.confirmHighImpact && playInfo.highImpact);

    if (needsConfirmModal) {
      ui.openCardPlayModal(engine, card, playInfo, function (opts) {
        executeCardPlay(card.uid, opts);
      });
    } else {
      executeCardPlay(card.uid, {});
    }
  }

  function bindEvents() {
    const byId = (id) => document.getElementById(id);

    // モード切替
    byId('btn-mode-normal').addEventListener('click', () => startNewGame('normal'));
    byId('btn-mode-seed').addEventListener('click', () => {
      const curSeed = engine && engine.mode !== 'tutorial' ? engine.seed : Game.generateRandomSeed();
      startNewGame('seed', curSeed);
    });
    byId('btn-mode-tutorial').addEventListener('click', () => startNewGame('tutorial'));

    // シードバー
    byId('btn-apply-seed').addEventListener('click', () => {
      const val = byId('input-seed').value.trim();
      if (!val) {
        ui.showToast('シード文字列を入力してください。', true);
        return;
      }
      startNewGame('seed', val);
      ui.showToast('シード「' + val + '」で開始しました。');
    });
    byId('input-seed').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        byId('btn-apply-seed').click();
      }
    });
    byId('btn-random-seed').addEventListener('click', () => {
      const next = Game.generateRandomSeed();
      byId('input-seed').value = next;
      startNewGame('seed', next);
    });
    byId('btn-copy-seed-bar').addEventListener('click', () => {
      if (engine) copySeedToClipboard(engine.seed);
    });
    byId('btn-copy-seed-inline').addEventListener('click', () => {
      if (engine && engine.mode !== 'tutorial') copySeedToClipboard(engine.seed);
    });

    // チュートリアルリスタート
    byId('btn-tutorial-restart').addEventListener('click', () => startNewGame('tutorial'));

    // マリガン
    byId('btn-mulligan').addEventListener('click', () => {
      if (isBusy || !engine || !engine.canMulligan()) return;
      const res = engine.mulligan();
      if (!res.ok) {
        ui.showToast(res.error, true);
        return;
      }
      ui.showToast('初期手札を5枚引き直しました。');
      ui.renderBoard(
        engine,
        engine.hand.map((c) => c.uid)
      );
      if (engine.status === 'playing') {
        startTimerLoop();
      } else {
        handleGameEnded();
      }
    });

    // リスタート・ギブアップ
    byId('btn-restart').addEventListener('click', () => {
      if (isBusy || !engine) return;
      if (engine.mode === 'seed') {
        startNewGame('seed', engine.seed);
        ui.showToast('同じシードでリスタートしました。');
      } else if (engine.mode === 'tutorial') {
        startNewGame('tutorial');
      } else {
        startNewGame('normal');
      }
    });

    byId('btn-giveup').addEventListener('click', () => {
      if (isBusy || !engine || engine.status !== 'playing') return;
      ui.openModal({
        title: 'ギブアップ確認',
        body: '<p style="margin:0;color:var(--text-secondary);">現在のゲームをギブアップして終了しますか？</p>',
        footerButtons: [
          { label: 'キャンセル', onClick: () => ui.closeModal() },
          {
            label: 'ギブアップする',
            variant: 'danger',
            onClick: () => {
              ui.closeModal();
              engine.giveUp();
              ui.renderBoard(engine);
              handleGameEnded();
            }
          }
        ]
      });
    });

    // 捨て札・除外領域の一覧表示
    byId('btn-inspect-discard').addEventListener('click', () => {
      if (!engine) return;
      ui.openZoneListModal('捨て札一覧', engine.discard, '現在捨て札はありません。');
    });
    byId('btn-inspect-exile').addEventListener('click', () => {
      if (!engine) return;
      ui.openZoneListModal(
        '除外領域一覧',
        engine.exile,
        '現在除外されたカードはありません（除外されたカードは再利用できません）。'
      );
    });

    // カード拡大表示
    byId('btn-zoom-card').addEventListener('click', () => {
      if (ui.inspectedCard) {
        ui.openCardZoomModal(ui.inspectedCard, ui.inspectedPlayInfo);
      }
    });

    // 上部メニュー各種
    byId('btn-open-rules').addEventListener('click', () => ui.openRulesModal());
    byId('btn-open-hints').addEventListener('click', () => ui.openHintsModal());
    byId('btn-open-deck').addEventListener('click', () => ui.openDeckListModal());
    byId('btn-open-stats').addEventListener('click', () => {
      ui.openStatsModal(Storage.loadStats(), () => {
        Storage.resetStats('all');
        ui.showToast('プレイ統計を初期化しました。');
      });
    });
    byId('btn-open-settings').addEventListener('click', () => {
      ui.openSettingsModal(settings, customAssets, {
        onSaveGeneral: (draft) => {
          settings.animationMode = draft.animationMode;
          settings.confirmHighImpact = draft.confirmHighImpact;
          const saved = Storage.saveSettings(settings);
          if (!saved.ok) {
            ui.showToast(saved.error, true);
            return;
          }
          ui.applySettings(settings, customAssets.sleeveDataUrl, customAssets.playmatDataUrl);
          ui.showToast('表示・操作設定を保存しました。');
        },
        onSaveSleeve: async (sleeveSettings, croppedDataUrl) => {
          const res = await Storage.saveImageAsset('custom_sleeve', croppedDataUrl);
          if (!res.ok) {
            ui.showToast(res.error, true);
            return;
          }
          customAssets.sleeveDataUrl = croppedDataUrl;
          settings.sleeve = Object.assign({}, sleeveSettings, { useCustom: true });
          const saved = Storage.saveSettings(settings);
          if (!saved.ok) {
            ui.showToast(saved.error, true);
            return;
          }
          ui.applySettings(settings, customAssets.sleeveDataUrl, customAssets.playmatDataUrl);
          ui.showToast('カスタムカードスリーブを保存・適用しました。');
        },
        onResetSleeve: async () => {
          await Storage.deleteImageAsset('custom_sleeve');
          customAssets.sleeveDataUrl = null;
          settings.sleeve = Storage.createDefaultSettings().sleeve;
          Storage.saveSettings(settings);
          ui.applySettings(settings, customAssets.sleeveDataUrl, customAssets.playmatDataUrl);
          ui.showToast('カードスリーブをデフォルトに戻しました。');
        },
        onSavePlaymat: async (pmSettings, pmDataUrl) => {
          if (pmSettings.useCustom && pmDataUrl) {
            const res = await Storage.saveImageAsset('custom_playmat', pmDataUrl);
            if (!res.ok) {
              ui.showToast(res.error, true);
              return;
            }
            customAssets.playmatDataUrl = pmDataUrl;
          }
          settings.playmat = Object.assign({}, pmSettings);
          const saved = Storage.saveSettings(settings);
          if (!saved.ok) {
            ui.showToast(saved.error, true);
            return;
          }
          ui.applySettings(settings, customAssets.sleeveDataUrl, customAssets.playmatDataUrl);
          ui.showToast('プレイマット設定を保存・適用しました。');
        },
        onResetPlaymat: async () => {
          await Storage.deleteImageAsset('custom_playmat');
          customAssets.playmatDataUrl = null;
          settings.playmat = Storage.createDefaultSettings().playmat;
          Storage.saveSettings(settings);
          ui.applySettings(settings, customAssets.sleeveDataUrl, customAssets.playmatDataUrl);
          ui.showToast('プレイマットをデフォルトに戻しました。');
        }
      });
    });

    // キーボードショートカット（1〜9で手札フォーカス移動）
    document.addEventListener('keydown', (e) => {
      if (!ui.dom.modalBackdrop.hidden) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1;
        const cards = ui.dom.handList.querySelectorAll('.game-card');
        if (cards[idx]) {
          cards[idx].focus();
        }
      }
    });
  }

  async function init() {
    ui = new UI.GameUI({
      onCardClicked: handleCardClicked
    });

    // 保存済みカスタム画像をIndexedDBから復元
    const [savedSleeve, savedPlaymat] = await Promise.all([
      Storage.loadImageAsset('custom_sleeve'),
      Storage.loadImageAsset('custom_playmat')
    ]);
    customAssets.sleeveDataUrl = savedSleeve;
    customAssets.playmatDataUrl = savedPlaymat;
    ui.applySettings(settings, customAssets.sleeveDataUrl, customAssets.playmatDataUrl);

    bindEvents();
    startNewGame('normal');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
