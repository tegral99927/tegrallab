#!/usr/bin/env node
'use strict';

const Cards = require('../js/cards.js');
const Game = require('../js/game.js');

/**
 * Draw to Zero 自動プレイシミュレーター
 *
 * 厳守事項:
 * すべてのAI方針は公開情報のみ（hand, discard, exile, life, deckCount,
 * playedCount, lastResolvedCard, activeEffects, デッキリストからの残り枚数推定）
 * を利用し、engine.deck の非公開順序には一切アクセスしない。
 */

// --- 共通ヘルパー（公開情報のみ使用） ---

function wilsonCI(wins, n) {
  if (n === 0) return { low: 0, high: 0 };
  const z = 1.959963984540054;
  const p = wins / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
  return {
    low: Math.max(0, center - margin),
    high: Math.min(1, center + margin)
  };
}

/**
 * 現在の公開状態における「手札に保持しておく価値」を算出（捨てる対象選択用）
 * 値が低いカードほど優先的にコストとして捨てる。
 */
function evaluateCardKeepValue(card, state, allHand) {
  const def = card.def;
  const id = def.id;
  const life = state.life;
  const deckCount = state.deckCount;
  const handCount = allHand.length;
  const played = state.playedCount;
  const hasDiscount = Boolean(state.activeEffects.lifeCostDiscount);

  // 即勝利につながるドローカードは最高優先で保持
  if (id === 'bouhatsu') {
    const rawCost = def.cost && def.cost.amount ? def.cost.amount : 9;
    const drawAmt = def.effects && def.effects[0] ? def.effects[0].amount : 6;
    const cost = hasDiscount ? Math.max(1, rawCost - 2) : rawCost;
    if (life - cost >= 1) return deckCount <= drawAmt ? 200 : 88;
    const hasHeal = allHand.some((c) => c.uid !== card.uid && (c.def.category === 'hand_heal' || c.def.category === 'recycle_heal'));
    return hasHeal ? 48 : 18;
  }
  if (id === 'daikoukan') {
    const req = (def.cost && def.cost.amount ? def.cost.amount : 4) + 1;
    const drawAmt = def.effects && def.effects[0] ? def.effects[0].amount : 4;
    if (handCount >= req) return deckCount <= drawAmt ? 195 : 84;
    return handCount >= req - 1 ? 46 : 20;
  }
  if (id === 'kinkyuu_hokyuu') {
    const drawAmt = def.effects && def.effects[0] ? def.effects[0].amount : 3;
    if (handCount <= 3) return deckCount <= drawAmt ? 185 : 80;
    return 32;
  }
  if (id === 'kasoku') {
    const eff = def.effects && def.effects[0] ? def.effects[0] : { perPlayed: 5, maxDraw: 4 };
    const drawAmt = Math.min(eff.maxDraw, Math.floor(played / eff.perPlayed));
    if (drawAmt >= 3) return deckCount <= drawAmt ? 210 : 92;
    if (drawAmt >= 2) return 72;
    if (drawAmt >= 1) return 56;
    return played >= eff.perPlayed - 2 ? 42 : 28;
  }

  // 高効率ドロー
  if (id === 'tenkan') return 90;
  if (id === 'daishou') {
    const raw = def.cost && def.cost.amount ? def.cost.amount : 3;
    const cost = hasDiscount ? Math.max(1, raw - 2) : raw;
    return life - cost >= 1 ? 86 : 45;
  }
  if (id === 'shuchu') {
    const raw = def.cost && def.cost.amount ? def.cost.amount : 8;
    const cost = hasDiscount ? Math.max(1, raw - 2) : raw;
    return life - cost >= 1 ? 85 : 40;
  }
  if (id === 'kindan_no_chishiki') {
    const raw = def.cost && def.cost.amount ? def.cost.amount : 7;
    const cost = hasDiscount ? Math.max(1, raw - 2) : raw;
    return life - cost >= 1 ? 82 : 42;
  }
  if (id === 'kutsuu') {
    const raw = def.cost && def.cost.amount ? def.cost.amount : 5;
    const cost = hasDiscount ? Math.max(1, raw - 2) : raw;
    return life - cost >= 1 ? 78 : 42;
  }
  if (id === 'bichiku') return 82;
  if (id === 'yoken') return 74;
  if (id === 'tansaku') return 84;
  if (id === 'saigo_no_itte') return deckCount <= 5 ? 150 : 12;
  if (id === 'senbetsu') return 26;

  if (id === 'koukan') return 66;
  if (id === 'shusha_sentaku') return 64;
  if (id === 'saikousei') return handCount >= 3 ? 60 : 34;
  if (id === 'touka_koukan') {
    if (hasDiscount) return 82;
    return life >= 3 ? 58 : 30;
  }

  // 特殊コンボ
  if (id === 'keigen') {
    const hasBigLife = allHand.some(
      (c) =>
        c.uid !== card.uid &&
        (c.defId === 'bouhatsu' || c.defId === 'shuchu' || c.defId === 'kindan_no_chishiki' || c.defId === 'kutsuu' || c.defId === 'touka_koukan')
    );
    return hasBigLife ? 84 : 58;
  }
  if (id === 'kaishuu') {
    return state.discard.length >= 2 ? 78 : 46;
  }
  if (id === 'mohou') {
    const last = state.lastResolvedCard;
    if (last && last.copyable && (last.id === 'tenkan' || last.id === 'daishou' || last.id === 'shuchu' || last.id === 'bouhatsu' || last.id === 'kindan_no_chishiki' || last.id === 'daikoukan')) {
      return 88;
    }
    return 54;
  }

  // ライフ回復（ライフが低いほど高価値、満タン近くではコスト要員になりやすい）
  if (id === 'kinkyuu_chiryou') return life <= 5 ? 82 : life <= 7 ? 56 : 26;
  if (id === 'kyuusoku') return life <= 5 ? 74 : life <= 7 ? 48 : 22;
  if (id === 'gisei') return life <= 4 ? 70 : life <= 6 ? 42 : 16;
  if (id === 'katsuryoku') return life <= 4 ? 68 : life <= 6 ? 40 : 18;

  // 捨て札再利用回復（山札を増やしてしまうため通常は価値が低いが、LP危機時は命綱）
  if (id === 'kangen') return life <= 3 ? 55 : 14;
  if (id === 'junkan') return life <= 3 ? 52 : 12;
  if (id === 'saisei') return life <= 3 ? 48 : 10;
  if (id === 'daisaisei') return life <= 3 && state.discard.length >= 5 ? 45 : 8;

  return 40;
}

/**
 * 捨て札から「回収」または「山札に戻す」場合のカード価値
 */
function evaluateDiscardPickupValue(card, state) {
  const id = card.defId;
  const def = card.def;
  const life = state.life;
  const handCount = state.hand.length;
  const deckCount = state.deckCount;
  const disc = state.activeEffects.lifeCostDiscount;
  const effLifeCost = (amt) => (disc ? Math.max(1, amt - disc.amount) : amt);

  if (id === 'bouhatsu') {
    const c = effLifeCost(def.cost.amount);
    const d = def.effects[0].amount;
    if (life - c >= 1) return deckCount <= d ? 200 : 110;
    return 45;
  }
  if (id === 'tenkan') return handCount >= 3 ? 105 : 70;
  if (id === 'daishou') return life - effLifeCost(def.cost.amount) >= 1 ? 98 : 45;
  if (id === 'shuchu') return life - effLifeCost(def.cost.amount) >= 1 ? 95 : 42;
  if (id === 'kindan_no_chishiki') return life - effLifeCost(def.cost.amount) >= 1 ? 90 : 42;
  if (id === 'kutsuu') return life - effLifeCost(def.cost.amount) >= 1 ? 84 : 40;
  if (id === 'daikoukan') return handCount >= (def.cost.amount + 1) ? 92 : 38;
  if (id === 'kinkyuu_chiryou') return life <= 5 ? 96 : 36;
  if (id === 'kyuusoku') return life <= 5 ? 84 : 30;
  if (id === 'gisei') return life <= 4 ? 80 : 24;
  if (id === 'koukan') return 68;
  if (id === 'shusha_sentaku') return 66;
  if (id === 'saikousei') return 58;
  if (id === 'touka_koukan') return 62;
  if (id === 'bichiku') return 88;
  return 25;
}

function chooseLowestValueHandTargets(cardUid, count, state) {
  const others = state.hand.filter((c) => c.uid !== cardUid);
  others.sort((a, b) => evaluateCardKeepValue(a, state, state.hand) - evaluateCardKeepValue(b, state, state.hand));
  return others.slice(0, count).map((c) => c.uid);
}

function chooseBestDiscardTargets(count, state) {
  const pool = state.discard.slice();
  pool.sort((a, b) => evaluateDiscardPickupValue(b, state) - evaluateDiscardPickupValue(a, state));
  return pool.slice(0, count).map((c) => c.uid);
}

/**
 * 与えられたカード＋Xに対する妥当な選択肢（options）を生成する
 */
function buildSmartOptionsForAction(playInfo, chosenX, state) {
  const opts = {};
  if (playInfo.needsX) {
    opts.x = chosenX;
  }
  const cost = playInfo.effectiveDef.cost || { type: 'none' };
  if (cost.type === 'discard_hand') {
    opts.discardHandUids = chooseLowestValueHandTargets(playInfo.card.uid, cost.amount, state);
  } else if (cost.type === 'discard_hand_x') {
    opts.discardHandUids = chooseLowestValueHandTargets(playInfo.card.uid, chosenX, state);
  } else if (cost.type === 'return_discard') {
    opts.returnDiscardUids = chooseBestDiscardTargets(cost.amount, state);
  } else if (cost.type === 'return_discard_x') {
    opts.returnDiscardUids = chooseBestDiscardTargets(chosenX, state);
  }

  if (playInfo.discardTargetMode === 'recover') {
    opts.recoverDiscardUids = chooseBestDiscardTargets(playInfo.discardTargetCount, state);
  }
  return opts;
}

/**
 * 候補アクション（cardUid + chosenX）を全列挙する
 */
function enumerateCandidateActions(engine) {
  const playable = engine.getPlayableCards();
  const actions = [];
  const state = engine.getPublicState();

  for (let i = 0; i < playable.length; i++) {
    const info = playable[i];
    if (info.needsX) {
      for (let k = 0; k < info.validXValues.length; k++) {
        const x = info.validXValues[k];
        actions.push({
          playInfo: info,
          x: x,
          options: buildSmartOptionsForAction(info, x, state)
        });
      }
    } else {
      actions.push({
        playInfo: info,
        x: null,
        options: buildSmartOptionsForAction(info, null, state)
      });
    }
  }
  return actions;
}

/**
 * このアクションで即座に勝利（ドロー枚数 >= 残り山札）できるか判定
 */
function getActionDrawAmount(action, state) {
  const effs = action.playInfo.effectiveDef.effects || [];
  let draw = 0;
  for (let i = 0; i < effs.length; i++) {
    const e = effs[i];
    if (e.type === 'draw') draw += e.amount;
    else if (e.type === 'draw_x') draw += action.x + (e.offset || 0);
    else if (e.type === 'draw_by_played_count') {
      draw += Math.min(e.maxDraw, Math.floor(state.playedCount / e.perPlayed));
    } else if (e.type === 'draw_all_if_deck_lte' && state.deckCount <= e.threshold) {
      draw += state.deckCount;
    } else if (e.type === 'search_deck' || e.type === 'peek_and_pick') {
      draw += 1;
    }
  }
  return draw;
}

function getActionHealAmount(action) {
  const effs = action.playInfo.effectiveDef.effects || [];
  let heal = 0;
  for (let i = 0; i < effs.length; i++) {
    const e = effs[i];
    if (e.type === 'heal') heal += e.amount;
    else if (e.type === 'heal_x') heal += action.x * (e.multiplier || 1);
  }
  return heal;
}

function getActionDeckReturnCount(action) {
  const cost = action.playInfo.effectiveDef.cost || { type: 'none' };
  if (cost.type === 'return_discard') return cost.amount;
  if (cost.type === 'return_discard_x') return action.x;
  return 0;
}

function getActionLifeCost(action) {
  const cost = action.playInfo.effectiveDef.cost || { type: 'none' };
  if (cost.type === 'life') return action.playInfo.effectiveLifeCost;
  if (cost.type === 'life_x') return action.playInfo.lifeCostMap[action.x];
  return 0;
}

function getActionHandDiscardCount(action, state) {
  const cost = action.playInfo.effectiveDef.cost || { type: 'none' };
  if (cost.type === 'discard_hand') return cost.amount;
  if (cost.type === 'discard_hand_x') return action.x;
  if (cost.type === 'discard_all_hand') return state.hand.length - 1;
  return 0;
}

// =========================================================================
// 5つのプレイ方針
// =========================================================================

/**
 * 1. ランダムプレイヤー
 */
const RandomPolicy = {
  name: 'random',
  label: 'ランダムプレイヤー',
  shouldMulligan(engine, rng) {
    if (!engine.canMulligan()) return false;
    if (!engine.hasAnyPlayableCard()) return true;
    return rng() < 0.15;
  },
  chooseAction(engine, rng) {
    const playable = engine.getPlayableCards();
    if (playable.length === 0) return null;
    const info = playable[Math.floor(rng() * playable.length)];
    const state = engine.getPublicState();
    const opts = {};

    let chosenX = null;
    if (info.needsX) {
      chosenX = info.validXValues[Math.floor(rng() * info.validXValues.length)];
      opts.x = chosenX;
    }

    const cost = info.effectiveDef.cost || { type: 'none' };
    if (cost.type === 'discard_hand' || cost.type === 'discard_hand_x') {
      const req = cost.type === 'discard_hand' ? cost.amount : chosenX;
      const pool = state.hand.filter((c) => c.uid !== info.card.uid).slice();
      Game.shuffleInPlace(pool, rng);
      opts.discardHandUids = pool.slice(0, req).map((c) => c.uid);
    } else if (cost.type === 'return_discard' || cost.type === 'return_discard_x') {
      const req = cost.type === 'return_discard' ? cost.amount : chosenX;
      const pool = state.discard.slice();
      Game.shuffleInPlace(pool, rng);
      opts.returnDiscardUids = pool.slice(0, req).map((c) => c.uid);
    }

    if (info.discardTargetMode === 'recover') {
      const pool = state.discard.slice();
      Game.shuffleInPlace(pool, rng);
      opts.recoverDiscardUids = pool.slice(0, info.discardTargetCount).map((c) => c.uid);
    }

    return { cardUid: info.card.uid, options: opts };
  }
};

/**
 * 2. ドロー優先プレイヤー
 */
const DrawFirstPolicy = {
  name: 'draw_first',
  label: 'ドロー優先プレイヤー',
  shouldMulligan(engine) {
    if (!engine.canMulligan()) return false;
    if (!engine.hasAnyPlayableCard()) return true;
    const state = engine.getPublicState();
    let playableDraws = 0;
    const playable = engine.getPlayableCards();
    for (let i = 0; i < playable.length; i++) {
      const d = getActionDrawAmount({ playInfo: playable[i], x: playable[i].validXValues[playable[i].validXValues.length - 1] || 1 }, state);
      if (d > 0) playableDraws++;
    }
    return playableDraws === 0;
  },
  chooseAction(engine) {
    const actions = enumerateCandidateActions(engine);
    if (actions.length === 0) return null;
    const state = engine.getPublicState();

    let best = actions[0];
    let bestScore = -1e9;
    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      const draw = getActionDrawAmount(a, state);
      const heal = getActionHealAmount(a);
      const ret = getActionDeckReturnCount(a);
      const lifeCost = getActionLifeCost(a);
      const handDisc = getActionHandDiscardCount(a, state);

      let score = 0;
      if (draw >= state.deckCount && ret === 0) {
        score = 100000;
      } else if (draw > 0) {
        score = 500 + draw * 40 - handDisc * 12 - lifeCost * 5;
      } else if (a.playInfo.card.defId === 'keigen') {
        score = 480;
      } else if (a.playInfo.card.defId === 'kaishuu') {
        score = 450;
      } else if (heal > 0) {
        score = 100 + heal * 15 - ret * 40;
      }
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return { cardUid: best.playInfo.card.uid, options: best.options };
  }
};

/**
 * 3. ライフ維持優先プレイヤー
 */
const LifeFirstPolicy = {
  name: 'life_first',
  label: 'ライフ維持優先プレイヤー',
  shouldMulligan(engine) {
    if (!engine.canMulligan()) return false;
    if (!engine.hasAnyPlayableCard()) return true;
    const playable = engine.getPlayableCards();
    return playable.length <= 1;
  },
  chooseAction(engine) {
    const actions = enumerateCandidateActions(engine);
    if (actions.length === 0) return null;
    const state = engine.getPublicState();

    let best = actions[0];
    let bestScore = -1e9;
    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      const draw = getActionDrawAmount(a, state);
      const heal = getActionHealAmount(a);
      const ret = getActionDeckReturnCount(a);
      const lifeCost = getActionLifeCost(a);
      const handDisc = getActionHandDiscardCount(a, state);

      let score = 0;
      if (draw >= state.deckCount && ret === 0) {
        score = 100000;
      } else {
        const effHeal = Math.min(state.maxLife - state.life, heal);
        if (state.life <= 7 && effHeal > 0) {
          score += 600 + effHeal * 45 - ret * 30 - handDisc * 15;
        }
        if (a.playInfo.card.defId === 'keigen') {
          score += 520;
        }
        if (draw > 0) {
          score += 350 + draw * 28 - lifeCost * 42 - handDisc * 14;
          if (state.life - lifeCost <= 2) score -= 220;
        }
        if (a.playInfo.card.defId === 'kaishuu') {
          score += 320;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return { cardUid: best.playInfo.card.uid, options: best.options };
  }
};

/**
 * 4. リソース効率重視プレイヤー
 */
const EfficiencyPolicy = {
  name: 'efficiency',
  label: 'リソース効率重視プレイヤー',
  shouldMulligan(engine) {
    if (!engine.canMulligan()) return false;
    if (!engine.hasAnyPlayableCard()) return true;
    const state = engine.getPublicState();
    let score = 0;
    for (let i = 0; i < state.hand.length; i++) {
      const id = state.hand[i].defId;
      if (id === 'daishou' || id === 'kutsuu' || id === 'kindan_no_chishiki' || id === 'shuchu' || id === 'tenkan') score += 2.2;
      else if (id === 'koukan' || id === 'saikousei' || id === 'shusha_sentaku' || id === 'touka_koukan' || id === 'bichiku') score += 1.2;
      else if (id === 'keigen' || id === 'bouhatsu' || id === 'daikoukan') score += 0.8;
      else score -= 0.4;
    }
    return score < 2.2;
  },
  chooseAction(engine) {
    const actions = enumerateCandidateActions(engine);
    if (actions.length === 0) return null;
    const state = engine.getPublicState();

    let best = actions[0];
    let bestScore = -1e9;
    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      const score = scoreSingleActionEfficiency(a, state);
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return { cardUid: best.playInfo.card.uid, options: best.options };
  }
};

function scoreSingleActionEfficiency(a, state) {
  const def = a.playInfo.effectiveDef;
  const cardId = a.playInfo.card.defId;
  const draw = getActionDrawAmount(a, state);
  const heal = getActionHealAmount(a);
  const ret = getActionDeckReturnCount(a);
  const lifeCost = getActionLifeCost(a);
  const handDisc = getActionHandDiscardCount(a, state);

  // 即勝利
  if (draw >= state.deckCount && ret === 0) {
    return 100000 - lifeCost;
  }

  // 軽減は高コストライフカードが手札にあるとき最優先
  if (cardId === 'keigen') {
    const hasHighLife = state.hand.some(
      (c) =>
        c.uid !== a.playInfo.card.uid &&
        (c.defId === 'bouhatsu' || c.defId === 'shuchu' || c.defId === 'kindan_no_chishiki' || c.defId === 'kutsuu' || c.defId === 'touka_koukan')
    );
    return hasHighLife ? 340 : 40;
  }

  // 加速は終盤（3〜5ドロー）まで温存したいが、手札が少ないときは早めに使う
  if (cardId === 'kasoku') {
    if (draw >= 4) return 360 + draw * 20;
    if (draw >= 3 && state.deckCount <= 12) return 310;
    if (state.hand.length <= 2) return 220 + draw * 25;
    return 60 + draw * 25;
  }

  // 模倣は高効率カード直後に使う
  if (cardId === 'mohou') {
    if (def.id === 'tenkan' || def.id === 'daishou' || def.id === 'shuchu' || def.id === 'bouhatsu' || def.id === 'kindan_no_chishiki' || def.id === 'daikoukan') {
      return 330 + draw * 18 - lifeCost * 12;
    }
    if (heal >= 4 && state.life <= 5) return 260;
    return 50 + draw * 12 - lifeCost * 15;
  }

  // 回収
  if (cardId === 'kaishuu') {
    const topTarget = state.discard.length > 0 ? chooseBestDiscardTargets(1, state)[0] : null;
    const targetCard = state.discard.find((c) => c.uid === topTarget);
    const val = targetCard ? evaluateDiscardPickupValue(targetCard, state) : 0;
    return 120 + val * 1.8;
  }

  // 緊急補給：手札が少ないほど神効率、手札が多いと損
  if (cardId === 'kinkyuu_hokyuu') {
    const netHand = draw - (1 + handDisc);
    return 150 + draw * 22 + netHand * 35;
  }

  // 軽減バフが付いている間は低コスト(LP1)カードでバフを浪費しない！
  let discountPenalty = 0;
  if (state.activeEffects.lifeCostDiscount && lifeCost > 0) {
    const rawLife = def.cost.type === 'life' ? def.cost.amount : a.x;
    if (rawLife === 1) discountPenalty = -180; // 軽減が0点しか効かない！
    else if (rawLife === 2) discountPenalty = -30;
    else if (rawLife >= 3) discountPenalty = +140; // 2点まるまる軽減！
  }

  // ネット手札変化とネット山札削減とライフ収支
  const netHand = draw - (1 + handDisc);
  const netDeckDrop = draw - ret;
  const effHeal = Math.min(state.maxLife - state.life, heal);

  // 捨てるカードの質（価値の低いカードを捨てられるならコストが軽い）
  let discardPain = 0;
  if (a.options.discardHandUids && a.options.discardHandUids.length > 0) {
    for (let i = 0; i < a.options.discardHandUids.length; i++) {
      const c = state.hand.find((h) => h.uid === a.options.discardHandUids[i]);
      if (c) discardPain += evaluateCardKeepValue(c, state, state.hand) * 0.45;
    }
  } else if (def.cost && def.cost.type === 'discard_all_hand') {
    for (let i = 0; i < state.hand.length; i++) {
      if (state.hand[i].uid !== a.playInfo.card.uid) {
        discardPain += evaluateCardKeepValue(state.hand[i], state, state.hand) * 0.45;
      }
    }
  }

  // ライフの限界価値（残りライフが少ないほど1LPが重い）
  const lifeWeight = state.life <= 3 ? 34 : state.life <= 5 ? 24 : 16;

  let score =
    netDeckDrop * 34 +
    netHand * 26 +
    effHeal * (state.life <= 4 ? 36 : state.life <= 6 ? 22 : 8) -
    lifeCost * lifeWeight -
    discardPain +
    discountPenalty;

  // 捨て札戻し回復は山札を増やすのでLP余裕時は強いペナルティ
  if (ret > 0) {
    if (state.life >= 5) score -= 180 + ret * 25;
    else score -= ret * 20;
    // ただし手札に大型ライフ消費カードがあってLP不足なら高評価
    const needsLifeForBig = state.hand.some(
      (c) => (c.defId === 'bouhatsu' && state.life <= 7) || (c.defId === 'shuchu' && state.life <= 4)
    );
    if (needsLifeForBig && effHeal >= 4) score += 160;
  }

  // LP残1になってしまう行動は、手札に回復か手札ドローがなければ危険
  if (lifeCost > 0 && state.life - lifeCost === 1) {
    const hasSafeFollowup = state.hand.some(
      (c) => c.uid !== a.playInfo.card.uid && (c.def.category === 'hand_draw' || c.def.category === 'hand_heal' || c.def.category === 'recycle_heal' || c.defId === 'kasoku')
    );
    if (!hasSafeFollowup) score -= 65;
  }

  return score;
}

/**
 * 5. 複数手先の展開を評価する戦略型プレイヤー（公開情報のみ使用！）
 *
 * 仕組み:
 * - 山札の非公開順序は一切見ない。
 * - 「手札内だけで確定実行できる複数手シーケンス」（軽減→暴発、回復→暴発、転換→模倣、回収→即使用など）
 *   および「残り山札の既知組成（公開情報から逆算）に対する期待値」を深さ3までビーム探索して最善手を選ぶ。
 */
const StrategicPolicy = {
  name: 'strategic',
  label: '戦略型プレイヤー（複数手先探索）',

  shouldMulligan(engine) {
    if (!engine.canMulligan()) return false;
    if (!engine.hasAnyPlayableCard()) return true;

    const state = engine.getPublicState();
    // 初期手札の展開力を評価：
    // 1. すぐに使える高効率ドローの枚数と合計ドロー期待値
    // 2. 死に札（捨て札必須の回収/再利用、加速、模倣、大再生など）の枚数
    let immediateDraws = 0;
    let totalNetDrawPotential = 0;
    let deadCards = 0;
    let hasFreeOrCheapEngine = false;

    for (let i = 0; i < state.hand.length; i++) {
      const c = state.hand[i];
      const id = c.defId;
      if (id === 'daishou' || id === 'kutsuu' || id === 'kindan_no_chishiki' || id === 'shuchu') {
        immediateDraws++;
        totalNetDrawPotential += c.def.effects[0].amount;
        hasFreeOrCheapEngine = true;
      } else if (id === 'tenkan') {
        immediateDraws++;
        totalNetDrawPotential += 3;
        hasFreeOrCheapEngine = true;
      } else if (id === 'koukan' || id === 'shusha_sentaku' || id === 'saikousei' || id === 'touka_koukan' || id === 'bichiku') {
        immediateDraws++;
        totalNetDrawPotential += 2;
      } else if (id === 'bouhatsu') {
        immediateDraws++;
        totalNetDrawPotential += 5;
      } else if (id === 'kinkyuu_hokyuu' || id === 'daikoukan') {
        totalNetDrawPotential += 3;
      } else if (id === 'junkan' || id === 'saisei' || id === 'kangen' || id === 'daisaisei' || id === 'kaishuu' || id === 'kasoku' || id === 'mohou') {
        deadCards++;
      }
    }

    // 死に札が3枚以上、または即時ドロー源が1枚以下で展開力不足ならマリガン
    if (deadCards >= 3) return true;
    if (immediateDraws <= 1 && totalNetDrawPotential < 5) return true;
    if (!hasFreeOrCheapEngine && deadCards >= 2) return true;
    return false;
  },

  chooseAction(engine) {
    const actions = enumerateCandidateActions(engine);
    if (actions.length === 0) return null;
    if (actions.length === 1) {
      return { cardUid: actions[0].playInfo.card.uid, options: actions[0].options };
    }

    const publicState = engine.getPublicState();
    const inferredDeck = engine.getInferredRemainingDeckCounts();

    // ステップ1: 手札内だけで確定勝利（山札0達成）できる最大4手シーケンスを探索（非公開情報不使用）
    const winningFirstAction = findGuaranteedHandWin(publicState, 4);
    if (winningFirstAction) {
      return { cardUid: winningFirstAction.playInfo.card.uid, options: winningFirstAction.options };
    }

    // ステップ2: 各初手について「複数手先展開評価」を実行
    // 公開状態のみで作った仮想状態（山札の中身は不明・期待値カードで表現）で先読みする
    let bestAction = actions[0];
    let bestTotalScore = -1e9;

    const deckMetrics = computeRemainingDeckMetrics(inferredDeck, publicState.deckCount);

    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      const totalScore = evaluateStrategicAction(a, publicState, deckMetrics, 2);
      if (totalScore > bestTotalScore) {
        bestTotalScore = totalScore;
        bestAction = a;
      }
    }

    return { cardUid: bestAction.playInfo.card.uid, options: bestAction.options };
  }
};

/**
 * 公開情報（残り山札のカード構成）から平均カード価値・回復率・ドロー率を算出
 */
function computeRemainingDeckMetrics(inferredDeck, deckCount) {
  if (deckCount <= 0) {
    return { avgDraw: 0, lifeDrawRatio: 0, handDrawRatio: 0, healRatio: 0, heavyRatio: 0 };
  }
  const map = Cards.createCardMap(Cards.STANDARD_DECK_CARDS);
  let totalDraw = 0;
  let lifeDraws = 0;
  let handDraws = 0;
  let heals = 0;
  let heavies = 0;
  let counted = 0;

  const keys = Object.keys(inferredDeck);
  for (let i = 0; i < keys.length; i++) {
    const id = keys[i];
    const cnt = inferredDeck[id];
    if (cnt <= 0) continue;
    const def = map[id] || Cards.CANDIDATE_CARDS[id];
    if (!def) continue;
    counted += cnt;
    if (def.category === 'life_draw') lifeDraws += cnt;
    if (def.category === 'hand_draw') handDraws += cnt;
    if (def.category === 'hand_heal' || def.category === 'recycle_heal') heals += cnt;
    if (def.category === 'heavy') heavies += cnt;
    for (let e = 0; e < def.effects.length; e++) {
      const eff = def.effects[e];
      if (eff.type === 'draw') totalDraw += eff.amount * cnt;
      else if (eff.type === 'draw_x') totalDraw += (2 + (eff.offset || 0)) * cnt;
      else if (eff.type === 'draw_by_played_count') totalDraw += 3 * cnt;
    }
  }
  const denom = Math.max(1, counted);
  return {
    avgDraw: totalDraw / denom,
    lifeDrawRatio: lifeDraws / denom,
    handDrawRatio: handDraws / denom,
    healRatio: heals / denom,
    heavyRatio: heavies / denom
  };
}

/**
 * 公開状態のみをコピーした軽量仮想ステート上で1手を適用する
 * （ドローしたカードは「未知カード(unknown)」として枚数だけ増やし、山札順序は絶対に見ない！）
 */
function simulatePublicStep(pState, action) {
  const next = {
    life: pState.life,
    maxLife: pState.maxLife,
    deckCount: pState.deckCount,
    hand: pState.hand.slice(),
    discard: pState.discard.slice(),
    exile: pState.exile.slice(),
    playedCount: pState.playedCount,
    lastResolvedCard: pState.lastResolvedCard,
    activeEffects: {
      lifeCostDiscount: pState.activeEffects.lifeCostDiscount
        ? Object.assign({}, pState.activeEffects.lifeCostDiscount)
        : null
    },
    unknownDraws: pState.unknownDraws || 0
  };

  const cardUid = action.playInfo.card.uid;
  const idx = next.hand.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return null;
  const card = next.hand.splice(idx, 1)[0];

  const effDef = action.playInfo.effectiveDef;
  const cost = effDef.cost || { type: 'none' };

  // コスト支払い
  if (cost.type === 'life' || cost.type === 'life_x') {
    const raw = cost.type === 'life' ? cost.amount : action.x;
    const effCost = Game.getEffectiveLifeCost(raw, next.activeEffects);
    if (next.life - effCost < 1) return null;
    next.life -= effCost;
    next.activeEffects.lifeCostDiscount = null;
  } else if (cost.type === 'discard_hand' || cost.type === 'discard_hand_x') {
    const uids = action.options.discardHandUids || [];
    for (let i = 0; i < uids.length; i++) {
      const hIdx = next.hand.findIndex((c) => c.uid === uids[i]);
      if (hIdx === -1) return null;
      next.discard.push(next.hand.splice(hIdx, 1)[0]);
    }
  } else if (cost.type === 'discard_all_hand') {
    // 未知ドロー分も捨てられる
    while (next.hand.length > 0) {
      next.discard.push(next.hand.shift());
    }
    next.unknownDraws = 0;
  } else if (cost.type === 'return_discard' || cost.type === 'return_discard_x') {
    const uids = action.options.returnDiscardUids || [];
    for (let i = 0; i < uids.length; i++) {
      const dIdx = next.discard.findIndex((c) => c.uid === uids[i]);
      if (dIdx === -1) return null;
      next.discard.splice(dIdx, 1);
      next.deckCount++;
    }
  }

  // 効果解決
  const drawAmt = getActionDrawAmount(action, pState);
  if (drawAmt > 0) {
    const actual = Math.min(drawAmt, next.deckCount);
    next.deckCount -= actual;
    next.unknownDraws += actual;
  }
  const healAmt = getActionHealAmount(action);
  if (healAmt > 0) {
    next.life = Math.min(next.maxLife, next.life + healAmt);
  }
  if (action.playInfo.discardTargetMode === 'recover') {
    const uids = action.options.recoverDiscardUids || [];
    for (let i = 0; i < uids.length; i++) {
      const dIdx = next.discard.findIndex((c) => c.uid === uids[i]);
      if (dIdx !== -1) {
        next.hand.push(next.discard.splice(dIdx, 1)[0]);
      }
    }
  }
  for (let i = 0; i < effDef.effects.length; i++) {
    if (effDef.effects[i].type === 'apply_life_discount') {
      next.activeEffects.lifeCostDiscount = {
        amount: effDef.effects[i].amount,
        minCost: effDef.effects[i].minCost || 1,
        sourceName: card.def.name
      };
    }
  }

  // 使用済み移動
  if (card.def.exileAfterUse) next.exile.push(card);
  else next.discard.push(card);

  next.playedCount++;
  next.lastResolvedCard = card.def;
  return next;
}

/**
 * 仮想公開状態から使用可能なアクション一覧を列挙
 */
function enumeratePublicActions(pState) {
  const actions = [];
  const totalHandSize = pState.hand.length + (pState.unknownDraws || 0);
  const otherKnownCount = pState.hand.length - 1;

  for (let i = 0; i < pState.hand.length; i++) {
    const card = pState.hand[i];
    const isMimic = card.def.cost && card.def.cost.type === 'copy_last';
    let effDef = card.def;
    if (isMimic) {
      if (
        !pState.lastResolvedCard ||
        !pState.lastResolvedCard.copyable ||
        pState.lastResolvedCard.exileAfterUse ||
        pState.lastResolvedCard.persistent ||
        pState.lastResolvedCard.id === 'mohou'
      ) {
        continue;
      }
      effDef = pState.lastResolvedCard;
    }

    const cost = effDef.cost || { type: 'none' };
    const playInfo = {
      card: card,
      effectiveDef: effDef,
      isMimic: isMimic,
      needsX: false,
      validXValues: [],
      discardTargetMode: null,
      discardTargetCount: 0,
      effectiveLifeCost: null,
      lifeCostMap: null
    };

    let ok = true;
    if (cost.type === 'life') {
      const c = Game.getEffectiveLifeCost(cost.amount, pState.activeEffects);
      playInfo.effectiveLifeCost = c;
      if (pState.life - c < 1) ok = false;
    } else if (cost.type === 'life_x') {
      playInfo.needsX = true;
      playInfo.lifeCostMap = Object.create(null);
      for (let x = cost.min; x <= cost.max; x++) {
        const c = Game.getEffectiveLifeCost(x, pState.activeEffects);
        playInfo.lifeCostMap[x] = c;
        if (pState.life - c >= 1) playInfo.validXValues.push(x);
      }
      if (playInfo.validXValues.length === 0) ok = false;
    } else if (cost.type === 'discard_hand') {
      if (otherKnownCount < cost.amount) ok = false;
    } else if (cost.type === 'discard_hand_x') {
      playInfo.needsX = true;
      const mx = Math.min(cost.max, otherKnownCount);
      for (let x = cost.min; x <= mx; x++) playInfo.validXValues.push(x);
      if (playInfo.validXValues.length === 0) ok = false;
    } else if (cost.type === 'discard_all_hand') {
      if (totalHandSize - 1 < (cost.minRequired || 1)) ok = false;
    } else if (cost.type === 'return_discard') {
      if (pState.discard.length < cost.amount) ok = false;
    } else if (cost.type === 'return_discard_x') {
      playInfo.needsX = true;
      const mx = Math.min(cost.max, pState.discard.length);
      for (let x = cost.min; x <= mx; x++) playInfo.validXValues.push(x);
      if (playInfo.validXValues.length === 0) ok = false;
    } else if (cost.type === 'deck_lte') {
      if (pState.deckCount > cost.threshold) ok = false;
    }

    if (!ok) continue;

    for (let e = 0; e < effDef.effects.length; e++) {
      const eff = effDef.effects[e];
      if (eff.type === 'recover_from_discard') {
        if (pState.discard.length < eff.amount) {
          ok = false;
          break;
        }
        playInfo.discardTargetMode = 'recover';
        playInfo.discardTargetCount = eff.amount;
      } else if (eff.type === 'draw_by_played_count') {
        if (Math.floor(pState.playedCount / eff.perPlayed) < 1) {
          ok = false;
          break;
        }
      }
    }
    if (!ok) continue;

    if (playInfo.needsX) {
      for (let k = 0; k < playInfo.validXValues.length; k++) {
        const x = playInfo.validXValues[k];
        actions.push({
          playInfo: playInfo,
          x: x,
          options: buildSmartOptionsForAction(playInfo, x, pState)
        });
      }
    } else {
      actions.push({
        playInfo: playInfo,
        x: null,
        options: buildSmartOptionsForAction(playInfo, null, pState)
      });
    }
  }
  return actions;
}

/**
 * 確定手札のみによる勝利シーケンス探索（山札非公開順序は不使用）
 */
function findGuaranteedHandWin(rootState, maxDepth) {
  function dfs(pState, depth) {
    const actions = enumeratePublicActions(pState);
    // 1手勝利チェック
    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      const ret = getActionDeckReturnCount(a);
      if (ret === 0 && getActionDrawAmount(a, pState) >= pState.deckCount) {
        return a;
      }
    }
    if (depth <= 1) return null;

    // 有望な手（軽減・回復・回収・高ドロー・模倣など）を優先して探索
    const ranked = actions
      .map((a) => ({ a: a, prio: getActionDrawAmount(a, pState) * 10 + (a.playInfo.card.defId === 'keigen' ? 40 : 0) + (a.playInfo.card.defId === 'kaishuu' ? 35 : 0) + getActionHealAmount(a) * 5 - getActionDeckReturnCount(a) * 50 }))
      .sort((x, y) => y.prio - x.prio)
      .slice(0, 6);

    for (let i = 0; i < ranked.length; i++) {
      const next = simulatePublicStep(pState, ranked[i].a);
      if (!next) continue;
      if (next.deckCount === 0) return ranked[i].a;
      if (dfs(next, depth - 1)) {
        return ranked[i].a;
      }
    }
    return null;
  }

  return dfs(
    {
      life: rootState.life,
      maxLife: rootState.maxLife,
      deckCount: rootState.deckCount,
      hand: rootState.hand.slice(),
      discard: rootState.discard.slice(),
      exile: rootState.exile.slice(),
      playedCount: rootState.playedCount,
      lastResolvedCard: rootState.lastResolvedCard,
      activeEffects: {
        lifeCostDiscount: rootState.activeEffects.lifeCostDiscount
          ? Object.assign({}, rootState.activeEffects.lifeCostDiscount)
          : null
      },
      unknownDraws: 0
    },
    maxDepth
  );
}

/**
 * 仮想公開状態の盤面評価関数
 */
function evaluatePublicState(pState, deckMetrics) {
  if (pState.deckCount === 0) return 100000 + pState.life * 100;

  const totalHand = pState.hand.length + (pState.unknownDraws || 0);
  // 残り山札が少ないほど高得点（最重要）
  let score = (30 - pState.deckCount) * 120;

  // ライフ評価（1点は非常に危険、4〜8点は高価値、9〜10点は上限近くで逓減）
  const lifeCurve = [0, 12, 42, 74, 106, 134, 158, 178, 194, 206, 214];
  score += lifeCurve[Math.max(0, Math.min(10, pState.life))] * 1.65;

  // 未知ドロー（山札から引いた新規カード）の期待展開価値
  const unknownVal = 68 + deckMetrics.avgDraw * 14;
  score += (pState.unknownDraws || 0) * unknownVal;

  // 既知手札の質を評価
  let playableKnownCount = 0;
  for (let i = 0; i < pState.hand.length; i++) {
    const c = pState.hand[i];
    score += evaluateCardKeepValue(c, pState, pState.hand) * 0.85;
  }

  // 次に行動できる手札があるか確認（未知ドローが0で既知手札も使用不可なら詰み！）
  const nextActions = enumeratePublicActions(pState);
  playableKnownCount = nextActions.length;
  if (playableKnownCount === 0 && (pState.unknownDraws || 0) === 0) {
    return -50000 - pState.deckCount * 200;
  }

  // 軽減バフ保持ボーナス（手札または未知ドローにライフ消費型が来る期待）
  if (pState.activeEffects.lifeCostDiscount) {
    const hasBig = pState.hand.some(
      (c) => c.defId === 'bouhatsu' || c.defId === 'shuchu' || c.defId === 'kindan_no_chishiki' || c.defId === 'touka_koukan'
    );
    score += hasBig ? 145 : 60 + deckMetrics.lifeDrawRatio * 70;
  }

  // 模倣が手札にあり、直前カードが高効率コピー対象なら大ボーナス
  const hasMimic = pState.hand.some((c) => c.defId === 'mohou');
  if (hasMimic && pState.lastResolvedCard && pState.lastResolvedCard.copyable) {
    const lid = pState.lastResolvedCard.id;
    if (lid === 'tenkan' || lid === 'daishou' || lid === 'shuchu' || lid === 'bouhatsu' || lid === 'daikoukan' || lid === 'kindan_no_chishiki') {
      score += 115;
    } else if (lid === 'kutsuu' || lid === 'kinkyuu_chiryou') {
      score += 65;
    }
  }

  // 手札枚数が極端に少ないと展開が止まりやすい
  if (totalHand === 0) score -= 900;
  else if (totalHand === 1) score -= 180;
  else if (totalHand === 2) score -= 45;

  // コンボ進行（加速の起動準備）
  if (pState.hand.some((c) => c.defId === 'kasoku')) {
    score += Math.min(5, Math.floor(pState.playedCount / 4)) * 32;
  }

  return score;
}

/**
 * 深さ制限付きビーム先読み評価
 */
function evaluateStrategicAction(action, rootPublicState, deckMetrics, remainingDepth) {
  const rootVirtual = {
    life: rootPublicState.life,
    maxLife: rootPublicState.maxLife,
    deckCount: rootPublicState.deckCount,
    hand: rootPublicState.hand.slice(),
    discard: rootPublicState.discard.slice(),
    exile: rootPublicState.exile.slice(),
    playedCount: rootPublicState.playedCount,
    lastResolvedCard: rootPublicState.lastResolvedCard,
    activeEffects: {
      lifeCostDiscount: rootPublicState.activeEffects.lifeCostDiscount
        ? Object.assign({}, rootPublicState.activeEffects.lifeCostDiscount)
        : null
    },
    unknownDraws: 0
  };

  const afterFirst = simulatePublicStep(rootVirtual, action);
  if (!afterFirst) return -1e9;
  if (afterFirst.deckCount === 0) return 200000 + afterFirst.life * 100;

  // 軽減バフの浪費防止（LP1カードでバフを消費すると損）
  let immediateBonus = 0;
  if (rootPublicState.activeEffects.lifeCostDiscount) {
    const lc = getActionLifeCost(action);
    if (lc > 0) {
      const effDef = action.playInfo.effectiveDef;
      const raw = effDef.cost.type === 'life' ? effDef.cost.amount : action.x;
      if (raw === 1) immediateBonus -= 130;
      else if (raw >= 3) immediateBonus += 45;
    }
  }
  // 加速の早打ちペナルティ（手札に他の選択肢があるのに1枚ドローで切るのは勿体ない）
  if (action.playInfo.card.defId === 'kasoku') {
    const drawAmt = getActionDrawAmount(action, rootPublicState);
    if (drawAmt <= 1 && rootPublicState.hand.length >= 3 && rootPublicState.deckCount > 6) {
      immediateBonus -= 95;
    } else if (drawAmt === 2 && rootPublicState.hand.length >= 4 && rootPublicState.deckCount > 10) {
      immediateBonus -= 45;
    }
  }
  // 緊急補給：手札が4枚以上あるのに全部捨てるのは基本的に損（他が手札詰まりでない限り）
  if (action.playInfo.card.defId === 'kinkyuu_hokyuu' && rootPublicState.hand.length >= 5) {
    immediateBonus -= 75;
  }

  function search(pState, depth) {
    const staticVal = evaluatePublicState(pState, deckMetrics);
    if (depth <= 0 || pState.deckCount === 0) return staticVal;

    const nextActions = enumeratePublicActions(pState);
    if (nextActions.length === 0) return staticVal;

    // 枝刈り：上位5手だけ展開
    const candidates = nextActions
      .map((a) => ({ a: a, quick: scoreSingleActionEfficiency(a, pState) }))
      .sort((x, y) => y.quick - x.quick)
      .slice(0, 5);

    let best = staticVal; // 「ここで新規ドローを引いて判断する」ラインも候補に含める
    for (let i = 0; i < candidates.length; i++) {
      const nxt = simulatePublicStep(pState, candidates[i].a);
      if (!nxt) continue;
      const val = search(nxt, depth - 1);
      if (val > best) best = val;
    }
    return best;
  }

  return search(afterFirst, remainingDepth) + immediateBonus;
}

const POLICIES = [RandomPolicy, DrawFirstPolicy, LifeFirstPolicy, EfficiencyPolicy, StrategicPolicy];

// =========================================================================
// シミュレーション実行エンジン
// =========================================================================

function runSimulationForPolicy(policy, deckDefinitions, numGames, seedPrefix) {
  let wins = 0;
  let totalPlayed = 0;
  let totalWinLife = 0;
  let totalDrawn = 0;
  let totalLossDeckRem = 0;
  let mulligans = 0;
  let errors = 0;

  const lossReasons = Object.create(null);
  const cardUses = Object.create(null);
  const cardAppearedInWins = Object.create(null);
  for (let i = 0; i < deckDefinitions.length; i++) {
    cardUses[deckDefinitions[i].id] = 0;
    cardAppearedInWins[deckDefinitions[i].id] = 0;
  }

  const aiRng = Game.createRng(seedPrefix + '_ai_' + policy.name);

  for (let g = 0; g < numGames; g++) {
    const seed = seedPrefix + '_' + g;
    const engine = new Game.GameEngine({
      mode: 'seed',
      seed: seed,
      deckDefinitions: deckDefinitions
    });

    if (policy.shouldMulligan(engine, aiRng)) {
      const mRes = engine.mulligan();
      if (mRes.ok) mulligans++;
    }

    let guard = 0;
    while (engine.status === 'playing' && guard < 220) {
      guard++;
      const decision = policy.chooseAction(engine, aiRng);
      if (!decision) {
        engine.giveUp();
        break;
      }
      const res = engine.playCard(decision.cardUid, decision.options);
      if (!res.ok) {
        errors++;
        break;
      }
    }

    if (engine.status === 'error') {
      errors++;
    } else if (engine.status === 'won') {
      wins++;
      totalWinLife += engine.life;
      const usedIds = Object.keys(engine.cardUsageCounts);
      for (let k = 0; k < usedIds.length; k++) {
        if (engine.cardUsageCounts[usedIds[k]] > 0) {
          cardAppearedInWins[usedIds[k]] = (cardAppearedInWins[usedIds[k]] || 0) + 1;
        }
      }
    } else {
      const r = engine.lossReason || 'unknown';
      lossReasons[r] = (lossReasons[r] || 0) + 1;
      totalLossDeckRem += engine.deck.length;
    }

    totalPlayed += engine.playedCount;
    totalDrawn += engine.totalDrawn;
    const usedKeys = Object.keys(engine.cardUsageCounts);
    for (let k = 0; k < usedKeys.length; k++) {
      cardUses[usedKeys[k]] = (cardUses[usedKeys[k]] || 0) + engine.cardUsageCounts[usedKeys[k]];
    }
  }

  const losses = numGames - wins - errors;
  const ci = wilsonCI(wins, numGames);
  return {
    policy: policy.name,
    label: policy.label,
    games: numGames,
    wins: wins,
    losses: losses,
    errors: errors,
    winRate: wins / numGames,
    ci95Low: ci.low,
    ci95High: ci.high,
    avgPlayed: totalPlayed / numGames,
    avgWinLife: wins > 0 ? totalWinLife / wins : 0,
    avgDrawn: totalDrawn / numGames,
    avgLossDeckRemaining: losses > 0 ? totalLossDeckRem / losses : 0,
    mulliganRate: mulligans / numGames,
    lossReasons: lossReasons,
    cardUsageRatePerGame: Object.keys(cardUses).reduce((acc, id) => {
      acc[id] = cardUses[id] / numGames;
      return acc;
    }, Object.create(null)),
    cardWinPresenceRate: Object.keys(cardAppearedInWins).reduce((acc, id) => {
      acc[id] = wins > 0 ? cardAppearedInWins[id] / wins : 0;
      return acc;
    }, Object.create(null))
  };
}

function formatPct(v) {
  return (v * 100).toFixed(2) + '%';
}

function printReport(title, results, deckDefinitions) {
  console.log('\n=======================================================');
  console.log(' ' + title);
  console.log(' Deck Size: ' + Cards.getTotalDeckCount(deckDefinitions) + ' cards');
  console.log('=======================================================');
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    console.log(
      [
        r.label.padEnd(22, ' '),
        '勝率: ' + formatPct(r.winRate).padStart(7, ' '),
        '(95%CI: ' + formatPct(r.ci95Low) + ' - ' + formatPct(r.ci95High) + ')',
        '| 使用: ' + r.avgPlayed.toFixed(2),
        '| 勝利LP: ' + r.avgWinLife.toFixed(2),
        '| ドロー: ' + r.avgDrawn.toFixed(2),
        '| 敗北残山札: ' + r.avgLossDeckRemaining.toFixed(2),
        '| マリガン: ' + formatPct(r.mulliganRate),
        '| エラー: ' + r.errors
      ].join(' ')
    );
  }
}

// CLI エントリーポイント
if (require.main === module) {
  const args = process.argv.slice(2);
  const modeArg = args[0] || 'standard';
  const gamesArg = parseInt(args[1] || '1000', 10);
  const seedPrefix = args[2] || 'DTZ_SIM_V1';
  const policyFilter = args[3] || 'all';

  const deck = modeArg === 'initial' ? Cards.INITIAL_DECK_CARDS : Cards.STANDARD_DECK_CARDS;
  const targetPolicies =
    policyFilter === 'all' ? POLICIES : POLICIES.filter((p) => p.name === policyFilter);

  const startMs = Date.now();
  const results = [];
  for (let i = 0; i < targetPolicies.length; i++) {
    results.push(runSimulationForPolicy(targetPolicies[i], deck, gamesArg, seedPrefix));
  }
  const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(2);

  printReport(
    'Simulation (' + modeArg + ', N=' + gamesArg + ', seed=' + seedPrefix + ', ' + elapsedSec + 's)',
    results,
    deck
  );

  // 戦略型または先頭ポリシーのカード別使用率表示
  const mainRes = results.find((r) => r.policy === 'strategic') || results[0];
  if (mainRes) {
    console.log('\n--- カード別 平均使用回数/ゲーム (' + mainRes.label + ') ---');
    const rows = deck.map((d) => ({
      id: d.id,
      name: d.name,
      count: d.count,
      rate: mainRes.cardUsageRatePerGame[d.id] || 0,
      perCopy: (mainRes.cardUsageRatePerGame[d.id] || 0) / Math.max(1, d.count)
    }));
    rows.sort((a, b) => b.perCopy - a.perCopy);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      console.log(
        '  ' +
          row.name.padEnd(10, '　') +
          ' (×' +
          row.count +
          ')  使用/戦: ' +
          row.rate.toFixed(3) +
          '  (1枚あたり: ' +
          (row.perCopy * 100).toFixed(1) +
          '%)'
      );
    }
    console.log('敗北原因内訳:', JSON.stringify(mainRes.lossReasons));
  }
}

module.exports = {
  POLICIES: POLICIES,
  RandomPolicy: RandomPolicy,
  DrawFirstPolicy: DrawFirstPolicy,
  LifeFirstPolicy: LifeFirstPolicy,
  EfficiencyPolicy: EfficiencyPolicy,
  StrategicPolicy: StrategicPolicy,
  runSimulationForPolicy: runSimulationForPolicy,
  wilsonCI: wilsonCI
};
