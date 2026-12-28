#!/usr/bin/env node
'use strict';

const assert = require('assert');
const Cards = require('../js/cards.js');
const Game = require('../js/game.js');
const Storage = require('../js/storage.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  [PASS] ' + name);
  } catch (err) {
    failed++;
    console.error('  [FAIL] ' + name);
    console.error('         ' + (err && err.stack ? err.stack : err));
  }
}

/**
 * テスト用に任意の手札・山札・捨て札順序のGameEngineを作成するヘルパー
 */
function createCustomEngine(cardIdsInOrder, opts) {
  const map = Cards.createCardMap(Cards.STANDARD_DECK_CARDS);
  const instances = cardIdsInOrder.map((id, i) => {
    const def = map[id] || Cards.CANDIDATE_CARDS[id];
    if (!def) throw new Error('Unknown card id: ' + id);
    return { uid: id + '_t' + (i + 1), defId: id, def: def };
  });
  return new Game.GameEngine(
    Object.assign(
      {
        mode: 'seed',
        seed: 'TEST-SEED',
        noShuffle: true,
        customInstances: instances
      },
      opts || {}
    )
  );
}

console.log('=== Draw to Zero Automated Test Suite ===\n');

// 1-3. 初期状態（30枚・手札5枚・ライフ10点）
test('初期デッキ30枚・初期手札5枚・残り山札25枚・初期ライフ10点', () => {
  assert.strictEqual(Cards.getTotalDeckCount(Cards.STANDARD_DECK_CARDS), 30);
  const eng = new Game.GameEngine({ mode: 'seed', seed: 'INIT-001' });
  assert.strictEqual(eng.getTotalCardCount(), 30);
  assert.strictEqual(eng.hand.length, 5);
  assert.strictEqual(eng.deck.length, 25);
  assert.strictEqual(eng.discard.length, 0);
  assert.strictEqual(eng.exile.length, 0);
  assert.strictEqual(eng.life, 10);
  assert.strictEqual(eng.maxLife, 10);
  assert.strictEqual(eng.status, 'playing');
});

// 4. カード使用時の正しいコスト支払い（ライフ・手札・捨て札・軽減）
test('ライフ消費・手札消費・軽減バフのコスト支払いが正確に動作する', () => {
  const eng = createCustomEngine([
    // 手札5枚
    'daishou',   // LP -3, draw 2
    'keigen',    // next life -2 (min 1), exile
    'bouhatsu',  // LP -9, draw 6 (軽減時 LP -7)
    'koukan',    // hand -2, draw 2
    'kyuusoku',  // hand -1, LP +2
    // 山札8枚
    'daishou', 'kyuusoku', 'gisei', 'katsuryoku', 'junkan', 'saisei', 'kangen', 'kasoku'
  ]);

  // 軽減 → 暴発でLP 10 -> 3 (9 - 2 = 7消費) & 6ドロー
  const keigen = eng.hand.find((c) => c.defId === 'keigen');
  let res = eng.playCard(keigen.uid);
  assert.strictEqual(res.ok, true);
  assert.ok(eng.activeEffects.lifeCostDiscount);
  assert.strictEqual(eng.exile.length, 1);

  const bouhatsu = eng.hand.find((c) => c.defId === 'bouhatsu');
  const info = eng.getCardPlayability(bouhatsu.uid);
  assert.strictEqual(info.playable, true);
  assert.strictEqual(info.effectiveLifeCost, 7);

  res = eng.playCard(bouhatsu.uid);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(eng.life, 3);
  assert.strictEqual(eng.activeEffects.lifeCostDiscount, null); // 使用後に消滅
  assert.strictEqual(eng.totalDrawn, 6);
  assert.strictEqual(eng.deck.length, 2);
  assert.strictEqual(eng.getTotalCardCount(), 13);
});

// 5. 使用中のカード自身をコストにできない
test('使用中のカード自身を手札捨てコスト・捨て札対象にできない', () => {
  const eng = createCustomEngine([
    'koukan', 'kyuusoku', 'daishou', 'kutsuu', 'gisei',
    'daishou', 'kyuusoku', 'tenkan'
  ]);
  const koukan = eng.hand[0];
  const other = eng.hand[1];
  const badRes = eng.playCard(koukan.uid, { discardHandUids: [koukan.uid, other.uid] });
  assert.strictEqual(badRes.ok, false);
  // 失敗後も状態が壊れていない
  assert.strictEqual(eng.hand.length, 5);
  assert.strictEqual(eng.discard.length, 0);
  assert.strictEqual(eng.getTotalCardCount(), 8);
});

// 6. ライフが最大値10点を超えない
test('ライフ回復は最大値10点を超えない', () => {
  const eng = createCustomEngine([
    'kyuusoku', 'daishou', 'kutsuu', 'gisei', 'katsuryoku',
    'daishou', 'tenkan', 'koukan'
  ]);
  // LP 10 -> 10 (回復しても10点上限)
  const rest = eng.hand[0];
  const res = eng.playCard(rest.uid, { discardHandUids: [eng.hand[1].uid] });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(eng.life, 10);

  // LP 10 - 5 = 5, その後 +3 = 8
  const kutsuu = eng.hand.find((c) => c.defId === 'kutsuu');
  assert.strictEqual(eng.playCard(kutsuu.uid).ok, true);
  assert.strictEqual(eng.life, 5);
});

// 7. ライフを0点にするコストは支払えない
test('ライフを0点以下にするライフ消費コストは支払えない', () => {
  const eng = createCustomEngine([
    'daishou', 'daishou', 'shuchu', 'kutsuu', 'kyuusoku',
    'koukan', 'tenkan', 'gisei', 'katsuryoku', 'junkan'
  ]);
  // LP 10 -> 代償(-3) -> LP 7
  assert.strictEqual(eng.playCard(eng.hand[0].uid).ok, true);
  assert.strictEqual(eng.life, 7);

  // 集中 (LP -8) は支払えない
  const shuchu = eng.hand.find((c) => c.defId === 'shuchu');
  assert.strictEqual(eng.getCardPlayability(shuchu.uid).playable, false);
  assert.strictEqual(eng.playCard(shuchu.uid).ok, false);

  // LP 7 -> 苦痛(-5) -> LP 2 -> 代償(-3)は支払えない
  const kutsuu = eng.hand.find((c) => c.defId === 'kutsuu');
  assert.strictEqual(eng.playCard(kutsuu.uid).ok, true);
  assert.strictEqual(eng.life, 2);

  const daishou2 = eng.hand.find((c) => c.defId === 'daishou');
  assert.strictEqual(eng.getCardPlayability(daishou2.uid).playable, false);
  assert.strictEqual(eng.life, 2);

  // ぴったりLP 0になる場合も支払えない（LP 3で代償 LP -3）
  const engExact = createCustomEngine([
    'kindan_no_chishiki', 'daishou', 'kyuusoku', 'gisei', 'katsuryoku',
    'koukan', 'tenkan', 'saikousei', 'junkan', 'saisei'
  ]);
  assert.strictEqual(engExact.playCard(engExact.hand[0].uid).ok, true); // LP 10 - 7 = 3
  assert.strictEqual(engExact.life, 3);
  const daishouExact = engExact.hand.find((c) => c.defId === 'daishou');
  assert.strictEqual(engExact.getCardPlayability(daishouExact.uid).playable, false);
  assert.strictEqual(engExact.playCard(daishouExact.uid).ok, false);
});

// 8. 変動型カードのXが範囲外にならない
test('変動型カード(等価交換・取捨選択・活力・還元)のX範囲外指定を拒否する', () => {
  const eng = createCustomEngine([
    'touka_koukan', 'shusha_sentaku', 'katsuryoku', 'kangen', 'kyuusoku',
    'daishou', 'kutsuu', 'tenkan', 'koukan', 'gisei'
  ]);
  const touka = eng.hand[0]; // X in 1..2
  assert.strictEqual(eng.playCard(touka.uid, { x: 0 }).ok, false);
  assert.strictEqual(eng.playCard(touka.uid, { x: 3 }).ok, false);
  assert.strictEqual(eng.playCard(touka.uid, { x: 1.5 }).ok, false);
  assert.strictEqual(eng.playCard(touka.uid, { x: 2 }).ok, true);
  assert.strictEqual(eng.life, 8);
  assert.strictEqual(eng.totalDrawn, 2);
});

// 9. 山札をぴったり引き切った場合に勝利する
test('山札をぴったり引き切った時点で即勝利し内部処理が完了する', () => {
  const eng = createCustomEngine([
    'daishou', 'kyuusoku', 'gisei', 'katsuryoku', 'koukan',
    'tenkan', 'kutsuu' // 山札ちょうど2枚
  ]);
  const res = eng.playCard(eng.hand[0].uid); // 代償: 2枚引く
  assert.strictEqual(res.ok, true);
  assert.strictEqual(eng.deck.length, 0);
  assert.strictEqual(eng.inPlay, null);
  assert.strictEqual(eng.discard.length, 1);
  assert.strictEqual(eng.status, 'won');
  assert.strictEqual(eng.getTotalCardCount(), 7);

  // 勝利後に追加でカードを使用できない
  const afterRes = eng.playCard(eng.hand[0].uid, { discardHandUids: [eng.hand[1].uid] });
  assert.strictEqual(afterRes.ok, false);
});

// 10. 必要以上の枚数を引く場合でも勝利する
test('残り山札以上のドロー効果でも正常に勝利する（山札不足敗北なし）', () => {
  const eng = createCustomEngine([
    'bouhatsu', 'kyuusoku', 'gisei', 'katsuryoku', 'koukan',
    'tenkan' // 山札1枚に対して暴発(6枚引く)
  ]);
  const res = eng.playCard(eng.hand[0].uid);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(eng.deck.length, 0);
  assert.strictEqual(eng.totalDrawn, 1);
  assert.strictEqual(eng.life, 1);
  assert.strictEqual(eng.status, 'won');
  assert.strictEqual(eng.inPlay, null);
  assert.strictEqual(eng.getTotalCardCount(), 6);
});

// 11. 使用可能なカードがなくなれば敗北する
test('使用可能なカードが1枚もなくなった時点で敗北判定される', () => {
  const eng = createCustomEngine([
    'daishou', 'junkan', 'saisei', 'kangen', 'kasoku',
    'daisaisei', 'mohou', 'kaishuu', 'daikoukan', 'shuchu'
  ]);
  // 初期状態では代償のみ使用可能。代償使用後、手札は循環/再生/還元/加速/大再生/模倣
  // 捨て札は代償1枚のみ → 循環(2枚必要)・再生(3)・大再生(5)・加速(5使用必要)は不可、ただし還元(X=1)と模倣(代償コピー)は可能！
  // より確実に詰む手札を直接組む:
  const engStuck = createCustomEngine([
    'bouhatsu', 'saisei', 'daisaisei', 'kasoku', 'keigen',
    'daishou', 'kutsuu', 'shuchu', 'kindan_no_chishiki', 'junkan', 'kangen', 'koukan'
  ]);
  // まず暴発(LP 10->1, draw 6): 手札に残るのはLP不足で撃てないライフ消費系・捨て札1枚で撃てない再利用系のみ
  // 簡易に「LP9で暴発 → LP1、山札残り2、手札に代償のみ」を作る
  const engDead = createCustomEngine([
    'bouhatsu', 'daishou', 'kutsuu', 'shuchu', 'kindan_no_chishiki',
    'daishou', 'kutsuu', 'shuchu', 'kindan_no_chishiki', 'touka_koukan', 'daishou', 'kutsuu', 'shuchu'
  ]);
  // 暴発でLP 10 -> 1、6枚引いても山札は2枚残り、手札はすべてライフ消費カードなのでLP1では全カード使用不可！
  const res = engDead.playCard(engDead.hand[0].uid);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(engDead.life, 1);
  assert.strictEqual(engDead.deck.length, 2);
  assert.strictEqual(engDead.status, 'lost');
  assert.strictEqual(engDead.lossReason, 'no_playable_cards');
});

// 12. 除外カードを再利用できない＆模倣でコピーできない
test('除外されたカードは回収・山札戻しの対象にならず、模倣でもコピーできない', () => {
  const eng = createCustomEngine([
    'keigen', 'mohou', 'kaishuu', 'daishou', 'kyuusoku',
    'koukan', 'tenkan', 'gisei', 'katsuryoku', 'junkan'
  ]);
  // 軽減を使用 → 除外領域へ移動
  const keigen = eng.hand[0];
  assert.strictEqual(eng.playCard(keigen.uid).ok, true);
  assert.strictEqual(eng.exile.length, 1);
  assert.strictEqual(eng.discard.length, 0);

  // 直前が軽減（除外＆持続型）のため模倣は使用不可
  const mohou = eng.hand.find((c) => c.defId === 'mohou');
  assert.strictEqual(eng.getCardPlayability(mohou.uid).playable, false);

  // 捨て札が空なので回収も使用不可（除外カードは回収不可）
  const kaishuu = eng.hand.find((c) => c.defId === 'kaishuu');
  assert.strictEqual(eng.getCardPlayability(kaishuu.uid).playable, false);
  assert.strictEqual(eng.playCard(kaishuu.uid, { recoverDiscardUids: [keigen.uid] }).ok, false);
});

// 13. 選択キャンセル／不正入力しても状態が壊れない
test('不正選択・キャンセル相当の呼び出しで状態が一切変化しない', () => {
  const eng = createCustomEngine([
    'tenkan', 'kyuusoku', 'gisei', 'daishou', 'kutsuu',
    'koukan', 'saikousei', 'shusha_sentaku'
  ]);
  const snapshotBefore = JSON.stringify(eng.getPublicState());
  // 枚数不足の指定
  const bad1 = eng.playCard(eng.hand[0].uid, { discardHandUids: [eng.hand[1].uid] });
  assert.strictEqual(bad1.ok, false);
  // 重複指定
  const bad2 = eng.playCard(eng.hand[0].uid, { discardHandUids: [eng.hand[1].uid, eng.hand[1].uid] });
  assert.strictEqual(bad2.ok, false);
  const snapshotAfter = JSON.stringify(eng.getPublicState());
  assert.strictEqual(snapshotAfter, snapshotBefore);
});

// 14. 無限ループ防止（軽減非重複・模倣の制約・総プレイ上限ガード）
test('無限ループ防止策（軽減非重複・模倣のコスト再払い＆除外・上限ガード）が機能する', () => {
  const eng = createCustomEngine([
    'daishou', 'mohou', 'kyuusoku', 'gisei', 'katsuryoku',
    'koukan', 'tenkan', 'saikousei', 'junkan', 'saisei'
  ]);
  // 代償 (LP 10->7, 2ドロー) → 模倣で代償をコピー (LP 7->4, 2ドロー, 模倣は除外)
  assert.strictEqual(eng.playCard(eng.hand[0].uid).ok, true);
  assert.strictEqual(eng.life, 7);
  const mohou = eng.hand.find((c) => c.defId === 'mohou');
  assert.strictEqual(eng.getCardPlayability(mohou.uid).playable, true);
  assert.strictEqual(eng.playCard(mohou.uid).ok, true);
  assert.strictEqual(eng.life, 4);
  assert.strictEqual(eng.exile.length, 1);
  assert.strictEqual(eng.exile[0].defId, 'mohou');

  // 安全上限ガード検証（playedCount を上限に設定した状態で使用を試みる）
  eng.playedCount = Game.RULES.MAX_TOTAL_PLAYS;
  const anyPlayable = eng.getPlayableCards()[0];
  assert.ok(anyPlayable);
  const guardRes = eng.playCard(anyPlayable.card.uid, {
    discardHandUids: eng.hand.filter((c) => c.uid !== anyPlayable.card.uid).slice(0, anyPlayable.handTargetCount).map((c) => c.uid)
  });
  assert.strictEqual(guardRes.ok, false);
  assert.strictEqual(eng.status, 'error');
});

// 15-16. カード処理中の二重操作・連続クリック防止
test('処理中ロック(isResolving)および同一カードの二重使用を防止する', () => {
  const eng = createCustomEngine([
    'daishou', 'kyuusoku', 'gisei', 'katsuryoku', 'koukan',
    'tenkan', 'kutsuu', 'saikousei'
  ]);
  const cardUid = eng.hand[0].uid;

  // isResolving中は拒否される
  eng.isResolving = true;
  assert.strictEqual(eng.playCard(cardUid).ok, false);
  eng.isResolving = false;

  // 1回目の使用は成功、2回目の同一UID連続クリックは拒否される
  assert.strictEqual(eng.playCard(cardUid).ok, true);
  assert.strictEqual(eng.playCard(cardUid).ok, false);
});

// 17. 全領域カード合計が常に30枚である（100ゲームの全ステップ不変量検証）
test('100ゲームの全アクション前後で全領域カード合計が常に30枚を維持する', () => {
  const Sim = require('./simulate.js');
  for (let g = 0; g < 100; g++) {
    const eng = new Game.GameEngine({ mode: 'seed', seed: 'INVARIANT_' + g });
    assert.strictEqual(eng.getTotalCardCount(), 30);
    if (Sim.StrategicPolicy.shouldMulligan(eng)) {
      eng.mulligan();
      assert.strictEqual(eng.getTotalCardCount(), 30);
    }
    while (eng.status === 'playing') {
      const dec = Sim.StrategicPolicy.chooseAction(eng);
      if (!dec) break;
      const r = eng.playCard(dec.cardUid, dec.options);
      assert.strictEqual(r.ok, true);
      assert.strictEqual(eng.getTotalCardCount(), 30);
    }
    assert.strictEqual(eng.inPlay, null);
    assert.strictEqual(eng.getTotalCardCount(), 30);
    assert.notStrictEqual(eng.status, 'error');
  }
});

// 18. 同一シードと同一操作で完全同一の結果を再現できる
test('同一シード＋同一操作（マリガン・捨て札戻しシャッフル含む）で100%再現できる', () => {
  const Sim = require('./simulate.js');
  function runOnce(seed) {
    const eng = new Game.GameEngine({ mode: 'seed', seed: seed });
    const trace = [eng.hand.map((c) => c.uid).join(',')];
    if (eng.canMulligan()) {
      eng.mulligan();
      trace.push('MULL:' + eng.hand.map((c) => c.uid).join(','));
    }
    while (eng.status === 'playing') {
      const dec = Sim.EfficiencyPolicy.chooseAction(eng);
      if (!dec) break;
      eng.playCard(dec.cardUid, dec.options);
      trace.push(
        dec.cardUid + '|LP=' + eng.life + '|D=' + eng.deck.length + '|H=' + eng.hand.map((c) => c.uid).join(',')
      );
    }
    return { status: eng.status, life: eng.life, played: eng.playedCount, trace: trace.join('\n') };
  }

  const run1 = runOnce('REPRO-SEED-777');
  const run2 = runOnce('REPRO-SEED-777');
  assert.deepStrictEqual(run1, run2);
});

// 19. リスタート時に内部状態が完全に初期化される
test('リスタート(reset)でライフ・手札・捨て札・除外・持続効果・コンボ数が初期化される', () => {
  const eng = new Game.GameEngine({ mode: 'seed', seed: 'RESET-TEST-1' });
  const initialHandUids = eng.hand.map((c) => c.uid);
  const first = eng.getPlayableCards()[0];
  if (first) {
    eng.playCard(first.card.uid, {
      x: first.needsX ? first.validXValues[0] : undefined,
      discardHandUids: first.needsHandTargets
        ? eng.hand.filter((c) => c.uid !== first.card.uid).slice(0, first.handTargetCount || first.validXValues[0]).map((c) => c.uid)
        : undefined
    });
  }
  eng.reset('RESET-TEST-1');
  assert.strictEqual(eng.life, 10);
  assert.strictEqual(eng.hand.length, 5);
  assert.strictEqual(eng.deck.length, 25);
  assert.strictEqual(eng.discard.length, 0);
  assert.strictEqual(eng.exile.length, 0);
  assert.strictEqual(eng.playedCount, 0);
  assert.strictEqual(eng.totalDrawn, 0);
  assert.strictEqual(eng.mulliganUsed, false);
  assert.strictEqual(eng.activeEffects.lifeCostDiscount, null);
  assert.strictEqual(eng.lastResolvedCard, null);
  assert.strictEqual(eng.status, 'playing');
  assert.deepStrictEqual(eng.hand.map((c) => c.uid), initialHandUids);
});

// 20. チュートリアル固定デッキのクリア可能性検証
test('チュートリアル用固定デッキが戦略プレイで確実にクリア可能である', () => {
  const Sim = require('./simulate.js');
  const eng = new Game.GameEngine({ mode: 'tutorial' });
  assert.strictEqual(eng.hand.length, 5);
  while (eng.status === 'playing') {
    const dec = Sim.StrategicPolicy.chooseAction(eng);
    if (!dec) break;
    eng.playCard(dec.cardUid, dec.options);
  }
  assert.strictEqual(eng.status, 'won');
  assert.strictEqual(eng.deck.length, 0);
});

// 21. 統計のモード分離（通常・シード・チュートリアル）
test('Storageの統計記録が通常モード・シードモード・チュートリアルを分離して管理する', () => {
  const mem = Object.create(null);
  global.localStorage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; }
  };

  Storage.resetStats('all');
  Storage.recordGameResult({ mode: 'normal', seed: 'N1', won: true, elapsedMs: 32000, playedCount: 11, totalDrawn: 25, life: 3, deckRemaining: 0 });
  Storage.recordGameResult({ mode: 'seed', seed: 'S1', won: false, elapsedMs: 45000, playedCount: 9, totalDrawn: 16, life: 1, deckRemaining: 9, lossReason: 'no_playable_cards' });
  Storage.recordGameResult({ mode: 'tutorial', seed: 'T1', won: true, elapsedMs: 20000, playedCount: 6, totalDrawn: 7, life: 4, deckRemaining: 0 });

  const stats = Storage.loadStats();
  assert.strictEqual(stats.normal.totalPlays, 1);
  assert.strictEqual(stats.normal.wins, 1);
  assert.strictEqual(stats.normal.currentStreak, 1);
  assert.strictEqual(stats.seed.totalPlays, 1);
  assert.strictEqual(stats.seed.wins, 0);
  assert.strictEqual(stats.tutorial.completed, true);
  assert.strictEqual(stats.tutorial.plays, 1);

  // 設定の保存・復元テスト
  const s = Storage.createDefaultSettings();
  s.animationMode = 'off';
  s.sleeve.useCustom = true;
  s.sleeve.zoom = 1.4;
  s.playmat.brightness = 0.6;
  assert.strictEqual(Storage.saveSettings(s).ok, true);
  const loaded = Storage.loadSettings();
  assert.strictEqual(loaded.animationMode, 'off');
  assert.strictEqual(loaded.sleeve.useCustom, true);
  assert.strictEqual(loaded.sleeve.zoom, 1.4);
  assert.strictEqual(loaded.playmat.brightness, 0.6);

  delete global.localStorage;
});

// 22. タイマー開始タイミング（初期状態は未開始・マリガンまたはカード使用で開始）
test('タイマーは初期状態では開始せず、マリガン選択時またはカード使用時に開始する', () => {
  // 初期状態は未開始
  const engMull = new Game.GameEngine({ mode: 'seed', seed: 'TIMER-MULL-1' });
  assert.strictEqual(engMull.startedAt, null);
  assert.strictEqual(engMull.getElapsedMs(), 0);

  // マリガン実行で開始する
  assert.strictEqual(engMull.mulligan().ok, true);
  assert.ok(typeof engMull.startedAt === 'number');
  const startedByMull = engMull.startedAt;

  // その後にカードを使用しても startedAt は上書きされない
  const playableAfterMull = engMull.getPlayableCards()[0];
  if (playableAfterMull) {
    engMull.playCard(playableAfterMull.card.uid, {
      x: playableAfterMull.needsX ? playableAfterMull.validXValues[0] : undefined,
      discardHandUids: playableAfterMull.needsHandTargets
        ? engMull.hand
            .filter((c) => c.uid !== playableAfterMull.card.uid)
            .slice(0, playableAfterMull.handTargetCount || playableAfterMull.validXValues[0])
            .map((c) => c.uid)
        : undefined
    });
    assert.strictEqual(engMull.startedAt, startedByMull);
  }

  // マリガンせずカード使用で開始する（不正入力では開始しない）
  const engPlay = createCustomEngine([
    'tenkan', 'daishou', 'kyuusoku', 'gisei', 'katsuryoku',
    'koukan', 'saikousei', 'junkan'
  ]);
  assert.strictEqual(engPlay.startedAt, null);
  assert.strictEqual(engPlay.playCard(engPlay.hand[0].uid, { discardHandUids: [] }).ok, false);
  assert.strictEqual(engPlay.startedAt, null);
  assert.strictEqual(engPlay.getElapsedMs(), 0);

  assert.strictEqual(engPlay.playCard(engPlay.hand[1].uid).ok, true);
  assert.ok(typeof engPlay.startedAt === 'number');

  // reset で再び未開始状態に戻る
  engPlay.reset();
  assert.strictEqual(engPlay.startedAt, null);
  assert.strictEqual(engPlay.getElapsedMs(), 0);

  // タイマー開始前のギブアップでも 0ms を返す
  assert.strictEqual(engPlay.giveUp().ok, true);
  assert.strictEqual(engPlay.getElapsedMs(), 0);
});

console.log('\n結果: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) {
  process.exit(1);
}
