import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const defaultData = require(path.join(rootDir, 'js/data/default-data.js'));
const validator = require(path.join(rootDir, 'js/core/validator.js'));
const effects = require(path.join(rootDir, 'js/core/effects.js'));
const engineMod = require(path.join(rootDir, 'js/core/engine.js'));
const dataStoreMod = require(path.join(rootDir, 'js/core/data-store.js'));

const { GameEngine, buildDeckIds, calculateSeasonScore } = engineMod;
const { DataStore } = dataStoreMod;

let passed = 0;
function test(name, fn) {
    try {
        fn();
        console.log(`PASS: ${name}`);
        passed++;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        process.exitCode = 1;
    }
}

function loadJsonBundle() {
    return {
        actionCards: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/action-cards.json'), 'utf8')),
        eventCards: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/event-cards.json'), 'utf8')),
        talents: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/talents.json'), 'utf8')),
        missions: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/missions.json'), 'utf8')),
        decks: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/decks.json'), 'utf8')),
        config: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/config.json'), 'utf8'))
    };
}

test('1. data/*.json の妥当性検証と default-data.js との完全一致', () => {
    const jsonBundle = loadJsonBundle();
    const res = validator.validateGameBundle(jsonBundle);
    assert.equal(res.valid, true, `Validation errors: ${res.errors.join(', ')}`);
    assert.deepEqual(jsonBundle, defaultData);
    assert.equal(jsonBundle.actionCards.length, 20);
    assert.equal(jsonBundle.eventCards.length, 18);
    assert.equal(jsonBundle.talents.length, 7);
    assert.equal(jsonBundle.missions.length, 7);
});

test('2. クイックモード10枚 / スタンダード17枚 / 3回モード17枚のデッキ枚数', () => {
    assert.equal(buildDeckIds(defaultData.decks.quick).length, 10);
    assert.equal(buildDeckIds(defaultData.decks.standard).length, 17);
    assert.equal(buildDeckIds(defaultData.decks.three_season).length, 17);
});

test('3. スタンダード14ターン完走と山札0枚スキップ進行の検証', () => {
    const engine = new GameEngine(defaultData);
    engine.startNewGame({
        modeId: 'standard',
        forcedTalentId: 'talent_singing',
        forcedMissionId: 'mission_big_crowd',
        seed: '999001'
    });
    assert.equal(engine.state.maxTurns, 14, 'スタンダードモードは最大14ターンであること');
    // 初期手札3 + ターン1ドロー1 = 手札4, 山札残り13
    assert.equal(engine.state.hand.length, 4);
    assert.equal(engine.state.actionDeck.length, 13);

    // パスは現行ルールで廃止されていること
    const passAttempt = engine.passTurn();
    assert.equal(passAttempt.ok, false);

    while (engine.state.phase === 'action') {
        engine.devSetResources({ viewers: 0, energy: 5000 });
        const playable = engine.state.hand.find((inst) => {
            const def = defaultData.actionCards.find((c) => c.id === inst.cardId);
            return effects.evaluateCardPlayability(engine.state, def, false, defaultData).canPlay;
        });
        assert.ok(playable, '使用可能なカードがあること');
        const res = engine.playActionCard(playable.uid, false);
        assert.equal(res.ok, true);
    }
    assert.equal(engine.state.phase, 'finished');
    assert.equal(engine.state.turn, 14);
    assert.equal(engine.state.actionDeck.length, 0, '14ターン目で17枚デッキをぴったり引き切ること');
    assert.equal(engine.state.finalSummary.victory, false);

    // 3回モードも各シーズン最大14ターンに揃っていること
    assert.equal(defaultData.config.modes.three_season.maxTurns, 14);

    // カスタム15ターン設定で最大ターン到達前に山札0枚になってもスキップして完走できること
    const custom15 = JSON.parse(JSON.stringify(defaultData));
    custom15.config.modes.three_season.maxTurns = 15;
    const eng15 = new GameEngine(custom15);
    eng15.startNewGame({
        modeId: 'three_season',
        talentId: 'talent_singing',
        forcedMissionId: 'mission_big_crowd',
        seed: '999002'
    });
    let deckHitZeroBeforeEnd = false;
    while (eng15.state.phase === 'action') {
        if (eng15.state.actionDeck.length === 0 && eng15.state.turn < eng15.state.maxTurns) {
            deckHitZeroBeforeEnd = true;
        }
        eng15.devSetResources({ viewers: 0, energy: 5000 });
        const playable = eng15.state.hand.find((inst) => {
            const def = custom15.actionCards.find((c) => c.id === inst.cardId);
            return effects.evaluateCardPlayability(eng15.state, def, false, custom15).canPlay;
        });
        eng15.playActionCard(playable.uid, false);
    }
    assert.equal(deckHitZeroBeforeEnd, true);
    assert.equal(eng15.state.turn, 15);
    assert.equal(eng15.state.phase, 'inter_season');
});

test('4. エネルギー不足時は使用不可・エネルギー0で1シーズンはゲーム終了／3回モードはシーズンのみ終了', () => {
    const engine = new GameEngine(defaultData);
    engine.startNewGame({
        modeId: 'standard',
        forcedTalentId: 'talent_singing',
        forcedMissionId: 'mission_big_crowd',
        seed: '100001'
    });
    engine.devSetResources({ energy: 500 });
    engine.devAddCardToHand('action_singing_stream'); // EN -1000 (不足)
    engine.devAddCardToHand('action_chat_stream'); // EN -500 (ちょうど0になる)

    const singingInst = engine.state.hand.find((h) => h.cardId === 'action_singing_stream');
    const chatInst = engine.state.hand.find((h) => h.cardId === 'action_chat_stream');

    // エネルギー不足カードは使用不可
    const failRes = engine.playActionCard(singingInst.uid, false);
    assert.equal(failRes.ok, false);
    assert.match(failRes.error, /エネルギー不足/);

    // スタンダード（1シーズン）でアクション使用によりエネルギー0 -> 即ゲーム終了
    const depleteRes = engine.playActionCard(chatInst.uid, false);
    assert.equal(depleteRes.ok, true);
    assert.equal(engine.state.resources.energy, 0);
    assert.equal(engine.state.phase, 'finished');
    assert.equal(engine.state.finalSummary.victory, false);
    assert.equal(engine.state.finalSummary.forcedGameOverReason, 'energy_depleted');

    // 3回モードのシーズン1でイベント「活動の疲労」によりエネルギー0 -> シーズンのみ終了し、モード自体は継続（inter_seasonへ）
    const custom = JSON.parse(JSON.stringify(defaultData));
    custom.eventCards = [custom.eventCards.find((e) => e.id === 'event_fatigue')]; // EN -1000
    const threeEng = new GameEngine(custom);
    threeEng.startNewGame({
        modeId: 'three_season',
        talentId: 'talent_singing',
        forcedMissionId: 'mission_big_crowd',
        seed: '100099'
    });
    threeEng.devSetResources({ energy: 1000 });
    threeEng.devAddCardToHand('action_sns_promo'); // EN -300 -> 残700 -> イベント -1000 -> 0でS1終了
    const snsUid = threeEng.state.hand.find((h) => h.cardId === 'action_sns_promo').uid;
    threeEng.playActionCard(snsUid, false);
    assert.equal(threeEng.state.resources.energy, 0);
    assert.equal(threeEng.state.phase, 'inter_season', '3回モードS1のEN0ではゲーム終了せずシーズン間へ進むこと');
    assert.equal(threeEng.state.seasonRecords[0].achieved, false);
    assert.equal(threeEng.state.seasonRecords[0].endReason, 'energy_depleted');

    // S2へ進むとエネルギーが初期値5000に回復して続行できる
    const nextRes = threeEng.proceedInterSeason({ type: 'continue', forcedMissionId: 'mission_big_crowd' });
    assert.equal(nextRes.ok, true);
    assert.equal(threeEng.state.currentSeason, 2);
    assert.equal(threeEng.state.resources.energy, 5000);

    // S2でもエネルギー0（2連敗＝BO3敗北確定）-> 3シーズン目を行わず最終結果へ
    threeEng.devSetResources({ energy: 1000 });
    threeEng.devAddCardToHand('action_sns_promo');
    const snsUid2 = threeEng.state.hand.find((h) => h.cardId === 'action_sns_promo').uid;
    threeEng.playActionCard(snsUid2, false);
    assert.equal(threeEng.state.phase, 'finished', '2連敗確定により3シーズン目なしで終了');
    assert.equal(threeEng.state.seasonRecords.length, 2);
    assert.equal(threeEng.state.finalSummary.wins, 0);
    assert.equal(threeEng.state.finalSummary.losses, 2);
    assert.equal(threeEng.state.finalSummary.decidedEarly, true);
    assert.equal(threeEng.state.finalSummary.victory, false);
});

test('5. 活動資金不足時は追加経費を支払えず、同カード基本資金での相殺も不可', () => {
    const engine = new GameEngine(defaultData);
    engine.startNewGame({
        modeId: 'standard',
        talentId: 'talent_chatting',
        forcedMissionId: 'mission_big_crowd',
        seed: '100002'
    });
    // 雑談配信: 基本資金+1000円、追加経費1000円。使用前資金が0円なので追加経費不可。
    engine.devSetResources({ funds: 0 });
    engine.devAddCardToHand('action_chat_stream');
    const chatInst = engine.state.hand.find((h) => h.cardId === 'action_chat_stream');

    const failBonus = engine.playActionCard(chatInst.uid, true);
    assert.equal(failBonus.ok, false);
    assert.match(failBonus.error, /資金不足/);

    // 1000円あれば追加経費使用可能
    engine.devSetResources({ funds: 1000 });
    const okBonus = engine.playActionCard(chatInst.uid, true);
    assert.equal(okBonus.ok, true);
});

test('6. リソース負数防止とエネルギー上限クランプ', () => {
    const engine = new GameEngine(defaultData);
    engine.startNewGame({
        modeId: 'quick',
        forcedTalentId: 'talent_mypace',
        forcedMissionId: 'mission_big_crowd',
        seed: '100003'
    });
    engine.devSetResources({ viewers: 0, subscribers: 0, funds: 0, energy: 9500 });
    engine.devTriggerEvent('event_warm_comments'); // energy +1000 -> capped at 10000
    assert.equal(engine.state.resources.energy, 10000);

    engine.devTriggerEvent('event_schedule_overlap'); // viewers -300 -> 0
    engine.devTriggerEvent('event_subscriber_dip'); // subscribers -20 -> 0
    engine.devTriggerEvent('event_equipment_failure'); // funds -2000 -> 0
    assert.equal(engine.state.resources.viewers, 0);
    assert.equal(engine.state.resources.subscribers, 0);
    assert.equal(engine.state.resources.funds, 0);

    engine.devSetResources({ energy: 500 });
    engine.devTriggerEvent('event_fatigue'); // energy -1000 -> 0 (負数にならず、強制終了)
    assert.equal(engine.state.resources.energy, 0);
    assert.equal(engine.state.phase, 'finished');
});

test('7. タレント能力6種と継続バフ・次回バフ・追加ドロー・追加イベントの検証', () => {
    // 企画型ライバー: 新企画配信のエネルギーコスト 1500 -> 1200
    const engine = new GameEngine(defaultData);
    engine.startNewGame({
        modeId: 'standard',
        talentId: 'talent_planning',
        forcedMissionId: 'mission_big_crowd',
        seed: '100004'
    });
    const newProj = defaultData.actionCards.find((c) => c.id === 'action_new_project_stream');
    const planTalent = defaultData.talents.find((t) => t.id === 'talent_planning');
    assert.equal(effects.getEffectiveEnergyCost(newProj, planTalent, 0, defaultData.config), 1200);
    // 熟達Lv.1 (基礎300の+50% = 450軽減 -> 1050)
    assert.equal(effects.getEffectiveEnergyCost(newProj, planTalent, 1, defaultData.config), 1050);

    // 機材のアップグレード（継続同接+50）+ 配信の準備（次回同接+200）+ 歌枠配信（基本同接+300）
    const engine2 = new GameEngine(defaultData);
    engine2.startNewGame({
        modeId: 'standard',
        talentId: 'talent_singing',
        forcedMissionId: 'mission_secure_funds',
        seed: '100005'
    });
    engine2.devSetResources({ funds: 5000, energy: 10000 });
    engine2.devAddCardToHand('action_equipment_upgrade');
    engine2.devAddCardToHand('action_stream_prep');
    engine2.devAddCardToHand('action_singing_stream');

    const eqUid = engine2.state.hand.find((h) => h.cardId === 'action_equipment_upgrade').uid;
    assert.equal(engine2.playActionCard(eqUid, false).ok, true);
    assert.equal(engine2.state.activeBuffs.some((b) => b.buffId === 'equipment_upgrade'), true);

    const prepUid = engine2.state.hand.find((h) => h.cardId === 'action_stream_prep').uid;
    assert.equal(engine2.playActionCard(prepUid, false).ok, true);
    assert.equal(engine2.state.activeBuffs.some((b) => b.buffId === 'stream_prep'), true);

    const singCard = defaultData.actionCards.find((c) => c.id === 'action_singing_stream');
    const preview = effects.previewActionCard(engine2.state, singCard, false, defaultData);
    // 基本300 + 歌唱タレント100 + 機材50 + 配信準備200 = +650
    assert.equal(preview.outcome.rawDeltas.viewers, 650);

    const singUid = engine2.state.hand.find((h) => h.cardId === 'action_singing_stream').uid;
    assert.equal(engine2.playActionCard(singUid, false).ok, true);
    // 配信の準備は1回消費、機材アップグレードは残る
    assert.equal(engine2.state.activeBuffs.some((b) => b.buffId === 'stream_prep'), false);
    assert.equal(engine2.state.activeBuffs.some((b) => b.buffId === 'equipment_upgrade'), true);

    // 配信分析（追加ドロー1枚）
    const handBefore = engine2.state.hand.length;
    engine2.devAddCardToHand('action_stream_analysis');
    const anaUid = engine2.state.hand.find((h) => h.cardId === 'action_stream_analysis').uid;
    assert.equal(engine2.playActionCard(anaUid, false).ok, true);
    // +1(add) -1(play) +1(effect draw) +1(next turn draw) = handBefore + 2
    assert.equal(engine2.state.hand.length, handBefore + 2);

    // 新企画配信（追加経費5000円でイベント追加1枚 -> 計2イベント発生）
    engine2.devSetResources({ funds: 6000, energy: 5000 });
    engine2.devAddCardToHand('action_new_project_stream');
    const npUid = engine2.state.hand.find((h) => h.cardId === 'action_new_project_stream').uid;
    assert.equal(engine2.playActionCard(npUid, true).ok, true);
    assert.equal(engine2.state.lastTurnEvents.length, 2);
});

test('8. 3回モードのBO3決着（2連勝早期決着）および1勝1敗→S3勝利・熟達・開拓の検証', () => {
    // 8-A: 2シーズン連続達成（2勝0敗）で3シーズン目を行わず総合勝利
    const bo3Win = new GameEngine(defaultData);
    bo3Win.startNewGame({
        modeId: 'three_season',
        talentId: 'talent_singing',
        forcedMissionId: 'mission_big_crowd',
        seed: '300099'
    });
    bo3Win.devSetResources({ viewers: 2000, energy: 5000 });
    bo3Win.devAddCardToHand('action_rest');
    bo3Win.playActionCard(bo3Win.state.hand[bo3Win.state.hand.length - 1].uid, false);
    assert.equal(bo3Win.state.phase, 'inter_season');
    bo3Win.proceedInterSeason({ type: 'mastery', forcedMissionId: 'mission_newcomer_growth' });

    bo3Win.devSetResources({ subscribers: 1000, energy: 5000 });
    bo3Win.devAddCardToHand('action_rest');
    bo3Win.playActionCard(bo3Win.state.hand[bo3Win.state.hand.length - 1].uid, false);
    assert.equal(bo3Win.state.phase, 'finished', '2連勝で3シーズン目を行わず終了すること');
    assert.equal(bo3Win.state.seasonRecords.length, 2);
    assert.equal(bo3Win.state.finalSummary.wins, 2);
    assert.equal(bo3Win.state.finalSummary.losses, 0);
    assert.equal(bo3Win.state.finalSummary.decidedEarly, true);
    assert.equal(bo3Win.state.finalSummary.victory, true);

    // 8-B: 1勝1敗（S1達成→熟達→S2未達成→開拓）でシーズン3へ進み、3シーズン完走で2勝1敗総合勝利
    const engine = new GameEngine(defaultData);
    engine.startNewGame({
        modeId: 'three_season',
        talentId: 'talent_singing',
        forcedMissionId: 'mission_big_crowd',
        seed: '300001'
    });
    assert.deepEqual(engine.state.ownedTalentIds, ['talent_singing']);

    // Season 1: 達成させる
    engine.devSetResources({ viewers: 2000, energy: 5000 });
    engine.devAddCardToHand('action_rest');
    engine.playActionCard(engine.state.hand[engine.state.hand.length - 1].uid, false);
    assert.equal(engine.state.phase, 'inter_season');
    assert.equal(engine.state.seasonRecords[0].achieved, true);

    // シーズン1→2: 「熟達」を選択
    const inter1 = engine.proceedInterSeason({
        type: 'mastery',
        forcedMissionId: 'mission_secure_funds'
    });
    assert.equal(inter1.ok, true);
    assert.equal(engine.state.currentSeason, 2);
    assert.equal(engine.state.masteryLevels.talent_singing, 1);
    assert.equal(engine.state.resources.viewers, 0, 'シーズン間でリソースがリセットされる');
    assert.equal(engine.state.resources.energy, 5000);

    // Season 2: 未達成（EN0によるシーズン終了）-> 1勝1敗なのでS3へ進める
    engine.devSetResources({ energy: 500 });
    engine.devAddCardToHand('action_chat_stream');
    engine.playActionCard(engine.state.hand[engine.state.hand.length - 1].uid, false);
    assert.equal(engine.state.phase, 'inter_season');
    assert.equal(engine.state.seasonRecords[1].achieved, false);

    // シーズン2→3: 「開拓」でゲーム型ライバーを純粋追加（歌唱型＋ゲーム型の両方が同時に有効）
    const inter2 = engine.proceedInterSeason({
        type: 'pioneer',
        unlockTalentId: 'talent_gaming',
        forcedMissionId: 'mission_newcomer_growth'
    });
    assert.equal(inter2.ok, true);
    assert.equal(engine.state.currentSeason, 3);
    assert.deepEqual(engine.state.ownedTalentIds, ['talent_singing', 'talent_gaming']);

    // 歌唱型（熟達Lv.1 -> 歌枠同接+150）とゲーム型（ゲーム配信登録者+30）の両方が同時に発動すること
    const singCard = defaultData.actionCards.find((c) => c.id === 'action_singing_stream');
    const gameCard = defaultData.actionCards.find((c) => c.id === 'action_gaming_stream');
    const singPrev = effects.previewActionCard(engine.state, singCard, false, defaultData);
    const gamePrev = effects.previewActionCard(engine.state, gameCard, false, defaultData);
    assert.equal(singPrev.outcome.rawDeltas.viewers, 300 + 150, '既存の歌唱型（熟達Lv.1）が維持発動');
    assert.equal(gamePrev.outcome.rawDeltas.subscribers, 70 + 30, '開拓追加したゲーム型も同時に発動');

    // Season 3: 達成して2勝1敗で総合勝利
    engine.devSetResources({ subscribers: 1000, energy: 5000 });
    engine.devAddCardToHand('action_rest');
    engine.playActionCard(engine.state.hand[engine.state.hand.length - 1].uid, false);
    assert.equal(engine.state.phase, 'finished');
    assert.equal(engine.state.seasonRecords.length, 3);
    assert.equal(engine.state.finalSummary.wins, 2);
    assert.equal(engine.state.finalSummary.losses, 1);
    assert.equal(engine.state.finalSummary.victory, true, '3シーズン中2勝で総合勝利');
    const sumScore = engine.state.seasonRecords.reduce((a, r) => a + r.score.total, 0);
    assert.equal(engine.state.finalSummary.totalScore, sumScore);
});

test('9. スコア計算式とテキスト共有フォーマットの検証', () => {
    const score = calculateSeasonScore(
        { viewers: 1150, subscribers: 230, funds: 4500, energy: 2000 },
        true,
        3,
        defaultData.config
    );
    // 1150*1 + 230*2 + 45 + 20 + 1000 + 150 = 2825
    assert.equal(score.viewersPts, 1150);
    assert.equal(score.subscribersPts, 460);
    assert.equal(score.fundsPts, 45);
    assert.equal(score.energyPts, 20);
    assert.equal(score.missionPts, 1000);
    assert.equal(score.turnPts, 150);
    assert.equal(score.total, 2825);

    const engine = new GameEngine(defaultData);
    engine.startNewGame({ modeId: 'quick', forcedTalentId: 'talent_singing', seed: '123456' });
    while (engine.state.phase === 'action') {
        const playable = engine.state.hand.find((inst) => {
            const def = defaultData.actionCards.find((c) => c.id === inst.cardId);
            return effects.evaluateCardPlayability(engine.state, def, false, defaultData).canPlay;
        });
        if (playable) engine.playActionCard(playable.uid, false);
        else engine.forfeitSeasonUnableToAct();
    }
    const text = engine.formatShareText();
    assert.match(text, /目標達成まで配信中!/);
    assert.match(text, /シード：123456/);
    assert.match(text, /バージョン：0\.1\.0-test/);
});

test('10. 同一条件・同一シード・同一操作の完全再現性と途中セーブ復元', () => {
    function runDeterministicPlay(withSaveRestore) {
        let engine = new GameEngine(defaultData);
        engine.startNewGame({
            modeId: 'quick',
            talentId: 'talent_gaming',
            seed: '777777'
        });
        let step = 0;
        while (engine.state.phase === 'action') {
            if (withSaveRestore && step === 2) {
                const snap = engine.serialize();
                engine = GameEngine.restore(snap);
            }
            const playable = engine.state.hand.find((inst) => {
                const def = defaultData.actionCards.find((c) => c.id === inst.cardId);
                return effects.evaluateCardPlayability(engine.state, def, false, defaultData).canPlay;
            });
            if (playable) {
                engine.playActionCard(playable.uid, false);
            } else {
                engine.forfeitSeasonUnableToAct();
            }
            step++;
        }
        return engine.state.finalSummary;
    }

    const r1 = runDeterministicPlay(false);
    const r2 = runDeterministicPlay(true);
    assert.deepEqual(r1, r2, 'シード再現性と途中保存/復元後の結果が完全一致すること');
});

test('11. カードデータ編集・JSONインポート検証と不正JSON拒否', () => {
    const store = new DataStore(defaultData);
    const edited = store.getActiveBundle();
    edited.actionCards[0].energyCost = 200;
    const okRes = store.saveCustomBundle(edited);
    assert.equal(okRes.ok, true);
    assert.equal(store.isDataCustomized(), true);

    const exported = store.exportBundleJson();
    const store2 = new DataStore(defaultData);
    const impOk = store2.importBundleJson(exported);
    assert.equal(impOk.ok, true);
    assert.equal(store2.getActiveBundle().actionCards[0].energyCost, 200);

    const impBad = store2.importBundleJson('{"actionCards":[]}');
    assert.equal(impBad.ok, false);
    assert.ok(impBad.errors.length > 0);
});

test('12. イベント後ミッション判定（一時到達→イベントで下回りなら未達成）と設定切替', () => {
    const custom = JSON.parse(JSON.stringify(defaultData));
    // イベントデッキを「配信時間の重複（同接-300）」のみにする
    custom.eventCards = [custom.eventCards.find((e) => e.id === 'event_schedule_overlap')];
    const engineAfter = new GameEngine(custom);
    engineAfter.startNewGame({
        modeId: 'standard',
        talentId: 'talent_singing',
        forcedMissionId: 'mission_big_crowd',
        seed: '400001'
    });
    engineAfter.devSetResources({ viewers: 800, energy: 5000 });
    engineAfter.devAddCardToHand('action_singing_stream');
    const uid = engineAfter.state.hand.find((h) => h.cardId === 'action_singing_stream').uid;
    // アクション後 800+300+100 = 1200 >= 1000 だが、イベント -300 で 900 < 1000 -> 未達成で継続
    engineAfter.playActionCard(uid, false);
    assert.equal(engineAfter.state.phase, 'action');
    assert.equal(engineAfter.state.resources.viewers, 900);

    // 判定タイミングをアクション直後にも許可するとクリアになる
    custom.config.rules.missionCheckTiming = 'after_action_or_event';
    const engineMid = new GameEngine(custom);
    engineMid.startNewGame({
        modeId: 'standard',
        talentId: 'talent_singing',
        forcedMissionId: 'mission_big_crowd',
        seed: '400001'
    });
    engineMid.devSetResources({ viewers: 800, energy: 5000 });
    engineMid.devAddCardToHand('action_singing_stream');
    const uid2 = engineMid.state.hand.find((h) => h.cardId === 'action_singing_stream').uid;
    engineMid.playActionCard(uid2, false);
    assert.equal(engineMid.state.phase, 'finished');
    assert.equal(engineMid.state.finalSummary.victory, true);
});

test('13. ミッション「活動をやり遂げる」複合条件・イベント山札リサイクル・3回モード1勝で未達成', () => {
    // クイックモードで山札0枚だけでは達成せず、登録者250+EN3500を満たして達成すること
    const qEng = new GameEngine(defaultData);
    qEng.startNewGame({
        modeId: 'quick',
        forcedTalentId: 'talent_chatting',
        forcedMissionId: 'mission_complete_deck',
        seed: '500001'
    });
    while (qEng.state.phase === 'action') {
        if (qEng.state.turn === 7) {
            // 山札0枚になった最終ターンで登録者・ENを条件達成にセットしてプレイ
            qEng.devSetResources({ subscribers: 300, energy: 5000 });
        }
        const playable = qEng.state.hand.find((inst) => {
            const def = defaultData.actionCards.find((c) => c.id === inst.cardId);
            return effects.evaluateCardPlayability(qEng.state, def, false, defaultData).canPlay;
        });
        qEng.playActionCard(playable.uid, false);
    }
    assert.equal(qEng.state.phase, 'finished');
    assert.equal(qEng.state.finalSummary.victory, true);
    assert.equal(qEng.state.actionDeck.length, 0);

    // 山札0枚でも登録者不足なら未達成であること
    const qFail = new GameEngine(defaultData);
    qFail.startNewGame({
        modeId: 'quick',
        forcedTalentId: 'talent_chatting',
        forcedMissionId: 'mission_complete_deck',
        seed: '500001'
    });
    while (qFail.state.phase === 'action') {
        qFail.devSetResources({ subscribers: 0, energy: 5000 });
        qFail.devAddCardToHand('action_rest');
        qFail.playActionCard(qFail.state.hand[qFail.state.hand.length - 1].uid, false);
    }
    assert.equal(qFail.state.actionDeck.length, 0);
    assert.equal(qFail.state.finalSummary.victory, false, '山札0枚だけでは達成不可');

    // 3回モードで1勝2敗 -> 総合未達成 & 19回以上のイベント発生でイベント山札が自動リサイクル
    const custom = JSON.parse(JSON.stringify(defaultData));
    custom.config.modes.three_season.maxTurns = 22;
    const fundsMission = custom.missions.find((m) => m.id === 'mission_secure_funds');
    fundsMission.targetsByMode.three_season[0].value = 999999; // テストで確実に未達成にするための高い目標
    const tEng = new GameEngine(custom);
    tEng.startNewGame({
        modeId: 'three_season',
        talentId: 'talent_chatting',
        forcedMissionId: 'mission_big_crowd',
        seed: '500002'
    });
    // S1: 勝利
    tEng.devSetResources({ viewers: 2000, energy: 5000 });
    tEng.devAddCardToHand('action_rest');
    tEng.playActionCard(tEng.state.hand[tEng.state.hand.length - 1].uid, false);
    tEng.proceedInterSeason({ type: 'continue', forcedMissionId: 'mission_secure_funds' });
    // S2: 22ターン実行（18枚超えてイベント捨て札リサイクルを検証）
    while (tEng.state.phase === 'action') {
        tEng.devAddCardToHand('action_rest');
        tEng.playActionCard(tEng.state.hand[tEng.state.hand.length - 1].uid, false);
    }
    assert.equal(tEng.state.seasonRecords[1].eventsTriggered.length, 22);
    tEng.proceedInterSeason({ type: 'continue', forcedMissionId: 'mission_secure_funds' });
    // S3: 未達成
    while (tEng.state.phase === 'action') {
        tEng.devAddCardToHand('action_rest');
        tEng.playActionCard(tEng.state.hand[tEng.state.hand.length - 1].uid, false);
    }
    assert.equal(tEng.state.phase, 'finished');
    assert.equal(tEng.state.finalSummary.wins, 1);
    assert.equal(tEng.state.finalSummary.victory, false);
});

test('14. HTMLアセット参照・テスト作成中表記・イラストレス構成の検証', () => {
    const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.match(html, /テスト作成中/);
    assert.match(html, /本ゲームは開発中のプロトタイプです。ルールやカード効果、数値は今後変更される可能性があります。/);

    const refs = [...html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map((m) => m[1]);
    assert.ok(refs.length >= 10, 'HTML内に必要なスクリプトとCSS参照があること');
    refs.forEach((rel) => {
        assert.equal(fs.existsSync(path.join(rootDir, rel)), true, `Missing asset: ${rel}`);
    });

    // イラスト画像 (png/jpg/jpeg/gif/webp) が含まれていないこと
    const forbiddenExts = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp']);
    function walk(dir) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else assert.equal(forbiddenExts.has(path.extname(entry.name).toLowerCase()), false, `Raster image found: ${full}`);
        }
    }
    walk(rootDir);
});

test('15. クリエイター型ライバーの創作タグ固有能力・熟達・全タレントのデッキ対応確認', () => {
    const creator = defaultData.talents.find((t) => t.id === 'talent_creator');
    assert.ok(creator, 'クリエイター型ライバーが存在すること');

    const drawing = defaultData.actionCards.find((c) => c.id === 'action_drawing_stream');
    const goods = defaultData.actionCards.find((c) => c.id === 'action_goods_creation');
    const music = defaultData.actionCards.find((c) => c.id === 'action_music_production_stream');
    const work = defaultData.actionCards.find((c) => c.id === 'action_work_stream');
    const singing = defaultData.actionCards.find((c) => c.id === 'action_singing_stream');

    // 創作系4種すべてに +30人 が発動し、非創作カード（歌枠）には発動しないこと
    [drawing, goods, music, work].forEach((card) => {
        const mod0 = effects.getTalentCardModifiers(card, creator, 0, defaultData.config);
        assert.equal(mod0.resourceBonuses.subscribers, 30, `${card.name}に+30人`);
        const mod1 = effects.getTalentCardModifiers(card, creator, 1, defaultData.config);
        assert.equal(mod1.resourceBonuses.subscribers, 45, `${card.name}熟達Lv.1で+45人`);
    });
    const modOther = effects.getTalentCardModifiers(singing, creator, 0, defaultData.config);
    assert.equal(modOther.resourceBonuses.subscribers, undefined);

    // 実際のプレイでお絵かき配信 + 追加経費 + クリエイター型ライバーが正しく合算されること
    const eng = new GameEngine(defaultData);
    eng.startNewGame({
        modeId: 'standard',
        talentId: 'talent_creator',
        forcedMissionId: 'mission_big_crowd',
        seed: '600001'
    });
    eng.devSetResources({ funds: 3000, energy: 5000 });
    eng.devAddCardToHand('action_drawing_stream');
    const preview = effects.previewActionCard(eng.state, drawing, true, defaultData);
    // 登録者: 基本60 + 追加経費ボーナス60 + クリエイター固有30 = +150
    assert.equal(preview.outcome.rawDeltas.subscribers, 150);
    // 同接: 基本120 + 追加経費ボーナス80 = +200
    assert.equal(preview.outcome.rawDeltas.viewers, 200);

    // 全7タレントそれぞれに対応するカードがスタンダードデッキに1枚以上含まれること
    const stdIds = new Set(buildDeckIds(defaultData.decks.standard));
    defaultData.talents.forEach((t) => {
        const ab = t.ability;
        const hasMatch = [...stdIds].some((id) => {
            const card = defaultData.actionCards.find((c) => c.id === id);
            return (
                (ab.targetCardId && ab.targetCardId === card.id) ||
                (ab.targetTag && card.tags.includes(ab.targetTag))
            );
        });
        assert.equal(hasMatch, true, `スタンダードデッキに ${t.name} の対応カードが含まれること`);
    });
});

test('16. クイック/スタンダードのランダムタレント決定・シード再現性・3回モード開拓の未所持付与', () => {
    // クイック・スタンダードは標準開始（talentId未指定）でシード付きランダム決定
    const pickedSet = new Set();
    for (let s = 1; s <= 30; s++) {
        const eng = new GameEngine(defaultData);
        eng.startNewGame({ modeId: 'quick', seed: `rand_seed_${s}` });
        assert.equal(eng.state.isTestPlay, false);
        pickedSet.add(eng.state.activeTalentId);
    }
    assert.ok(pickedSet.size >= 3, 'シードを変えると複数の異なるタレントがランダム決定されること');

    // 同一シードでスタンダードモードのランダムタレントが完全再現されること
    const s1 = new GameEngine(defaultData);
    const s2 = new GameEngine(defaultData);
    s1.startNewGame({ modeId: 'standard', seed: 'std_repro_42' });
    s2.startNewGame({ modeId: 'standard', seed: 'std_repro_42' });
    assert.equal(s1.state.activeTalentId, s2.state.activeTalentId);
    assert.equal(s1.state.isTestPlay, false);

    // 任意タレント固定はテストプレイ扱いになること
    const forced = new GameEngine(defaultData);
    forced.startNewGame({ modeId: 'standard', forcedTalentId: 'talent_creator', seed: 'std_repro_42' });
    assert.equal(forced.state.activeTalentId, 'talent_creator');
    assert.equal(forced.state.isTestPlay, true);

    // 3回モードの開拓：未所持タレント付与OK、所持済みタレントの重複付与は拒否
    const tEng = new GameEngine(defaultData);
    tEng.startNewGame({
        modeId: 'three_season',
        talentId: 'talent_singing',
        forcedMissionId: 'mission_big_crowd',
        seed: 'pioneer_check_1'
    });
    tEng.devSetResources({ viewers: 2000, energy: 5000 });
    tEng.devAddCardToHand('action_rest');
    tEng.playActionCard(tEng.state.hand[tEng.state.hand.length - 1].uid, false);
    assert.equal(tEng.state.phase, 'inter_season');

    // 所持済み(talent_singing)を開拓しようとすると拒否される
    const dupRes = tEng.proceedInterSeason({
        type: 'pioneer',
        unlockTalentId: 'talent_singing',
        nextTalentId: 'talent_singing'
    });
    assert.equal(dupRes.ok, false);

    // 未所持(talent_creator)を開拓して純粋追加すると、既存(talent_singing)と両方同時に有効になる
    const okRes = tEng.proceedInterSeason({
        type: 'pioneer',
        unlockTalentId: 'talent_creator'
    });
    assert.equal(okRes.ok, true);
    assert.deepEqual(tEng.state.ownedTalentIds, ['talent_singing', 'talent_creator']);
    const singingDef = defaultData.actionCards.find((c) => c.id === 'action_singing_stream');
    const drawingDef = defaultData.actionCards.find((c) => c.id === 'action_drawing_stream');
    assert.equal(
        effects.previewActionCard(tEng.state, singingDef, false, defaultData).outcome.rawDeltas.viewers,
        400,
        '既存タレント(歌唱型)が有効'
    );
    assert.equal(
        effects.previewActionCard(tEng.state, drawingDef, false, defaultData).outcome.rawDeltas.subscribers,
        90,
        '追加したタレント(クリエイター型)も同時に有効'
    );
});

test('17. プレイマット・スリーブ設定の localStorage 保存・読み込み・リセット検証', () => {
    const mem = new Map();
    globalThis.window = {
        localStorage: {
            getItem: (k) => (mem.has(k) ? mem.get(k) : null),
            setItem: (k, v) => mem.set(k, String(v)),
            removeItem: (k) => mem.delete(k)
        }
    };
    try {
        const store = new DataStore(defaultData);
        const initTheme = store.getBoardTheme();
        assert.equal(initTheme.playmatDataUrl, null);
        assert.equal(initTheme.sleeveDataUrl, null);

        const saved = store.saveBoardTheme({
            playmatDataUrl: 'data:image/jpeg;base64,/9j/testplaymat',
            sleeveDataUrl: 'data:image/jpeg;base64,/9j/testsleeve',
            playmatDim: 60,
            playmatFit: 'contain',
            sleeveFit: 'cover'
        });
        assert.equal(saved.ok, true);

        const reloaded = store.getBoardTheme();
        assert.equal(reloaded.playmatDataUrl, 'data:image/jpeg;base64,/9j/testplaymat');
        assert.equal(reloaded.sleeveDataUrl, 'data:image/jpeg;base64,/9j/testsleeve');
        assert.equal(reloaded.playmatDim, 60);
        assert.equal(reloaded.playmatFit, 'contain');

        // 個別リセット（スリーブのみ戻す）
        store.resetBoardTheme('sleeve');
        const afterSleeveReset = store.getBoardTheme();
        assert.equal(afterSleeveReset.playmatDataUrl, 'data:image/jpeg;base64,/9j/testplaymat');
        assert.equal(afterSleeveReset.sleeveDataUrl, null);

        // 全リセット
        store.resetBoardTheme('all');
        const afterAll = store.getBoardTheme();
        assert.equal(afterAll.playmatDataUrl, null);
        assert.equal(afterAll.sleeveDataUrl, null);
    } finally {
        delete globalThis.window;
    }
});

console.log(`\nAll ${passed} test groups completed.`);
