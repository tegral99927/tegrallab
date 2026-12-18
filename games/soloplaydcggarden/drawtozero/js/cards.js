(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    window.DrawToZero = window.DrawToZero || {};
    window.DrawToZero.Cards = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * カードカテゴリー定義
   * 色だけでなく、ラベルと抽象シンボルで識別可能にする。
   */
  const CATEGORIES = {
    life_draw: {
      id: 'life_draw',
      label: 'ライフ消費型ドロー',
      shortLabel: '代償ドロー',
      symbol: '◆',
      colorKey: 'red'
    },
    hand_draw: {
      id: 'hand_draw',
      label: '手札消費型ドロー',
      shortLabel: '手札交換',
      symbol: '⇄',
      colorKey: 'blue'
    },
    hand_heal: {
      id: 'hand_heal',
      label: '手札消費型ライフ回復',
      shortLabel: 'ライフ回復',
      symbol: '✚',
      colorKey: 'green'
    },
    recycle_heal: {
      id: 'recycle_heal',
      label: '捨て札再利用型ライフ回復',
      shortLabel: '捨て札還元',
      symbol: '↻',
      colorKey: 'purple'
    },
    heavy: {
      id: 'heavy',
      label: '大型カード',
      shortLabel: '大型',
      symbol: '★',
      colorKey: 'gold'
    },
    special: {
      id: 'special',
      label: '特殊コンボカード',
      shortLabel: '特殊',
      symbol: '◈',
      colorKey: 'silver'
    }
  };

  /**
   * 初期案デッキ（バランス調整前のベースライン：30枚）
   * balance-report.md での比較・検証用に保持する。
   */
  const INITIAL_DECK_CARDS = [
    // 【ライフ消費型ドロー：8枚】
    {
      id: 'daishou',
      name: '代償',
      enName: 'PRICE',
      category: 'life_draw',
      count: 2,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -1',
      effectSummary: '2枚引く',
      text: 'ライフを1点消費し、2枚引く。',
      cost: { type: 'life', amount: 1 },
      effects: [{ type: 'draw', amount: 2 }]
    },
    {
      id: 'kutsuu',
      name: '苦痛',
      enName: 'AGONY',
      category: 'life_draw',
      count: 2,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -2',
      effectSummary: '3枚引く',
      text: 'ライフを2点消費し、3枚引く。',
      cost: { type: 'life', amount: 2 },
      effects: [{ type: 'draw', amount: 3 }]
    },
    {
      id: 'kindan_no_chishiki',
      name: '禁断の知識',
      enName: 'FORBIDDEN LORE',
      category: 'life_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -3',
      effectSummary: '4枚引く',
      text: 'ライフを3点消費し、4枚引く。',
      cost: { type: 'life', amount: 3 },
      effects: [{ type: 'draw', amount: 4 }]
    },
    {
      id: 'shuchu',
      name: '集中',
      enName: 'FOCUS',
      category: 'life_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -4',
      effectSummary: '5枚引く',
      text: 'ライフを4点消費し、5枚引く。',
      cost: { type: 'life', amount: 4 },
      effects: [{ type: 'draw', amount: 5 }]
    },
    {
      id: 'touka_koukan',
      name: '等価交換',
      enName: 'EQUIVALENT',
      category: 'life_draw',
      count: 2,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -X (1〜3)',
      effectSummary: 'X枚引く',
      text: 'ライフをX点消費し、X枚引く。（Xは1〜3）',
      cost: { type: 'life_x', min: 1, max: 3 },
      effects: [{ type: 'draw_x', offset: 0 }]
    },

    // 【手札消費型ドロー：6枚】
    {
      id: 'koukan',
      name: '交換',
      enName: 'EXCHANGE',
      category: 'hand_draw',
      count: 2,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -1',
      effectSummary: '2枚引く',
      text: '手札を1枚捨て、2枚引く。',
      cost: { type: 'discard_hand', amount: 1 },
      effects: [{ type: 'draw', amount: 2 }]
    },
    {
      id: 'saikousei',
      name: '再構成',
      enName: 'REBUILD',
      category: 'hand_draw',
      count: 2,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -2',
      effectSummary: '3枚引く',
      text: '手札を2枚捨て、3枚引く。',
      cost: { type: 'discard_hand', amount: 2 },
      effects: [{ type: 'draw', amount: 3 }]
    },
    {
      id: 'shusha_sentaku',
      name: '取捨選択',
      enName: 'TRIAGE',
      category: 'hand_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -X (1〜3)',
      effectSummary: 'X+1枚引く',
      text: '手札をX枚捨て、X+1枚引く。（Xは1〜3）',
      cost: { type: 'discard_hand_x', min: 1, max: 3 },
      effects: [{ type: 'draw_x', offset: 1 }]
    },
    {
      id: 'tenkan',
      name: '転換',
      enName: 'SHIFT',
      category: 'hand_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -1',
      effectSummary: '3枚引く',
      text: '手札を1枚捨て、3枚引く。',
      cost: { type: 'discard_hand', amount: 1 },
      effects: [{ type: 'draw', amount: 3 }]
    },

    // 【手札消費型ライフ回復：5枚】
    {
      id: 'kyuusoku',
      name: '休息',
      enName: 'REST',
      category: 'hand_heal',
      count: 2,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -1',
      effectSummary: 'LP +3',
      text: '手札を1枚捨て、ライフを3点回復する。',
      cost: { type: 'discard_hand', amount: 1 },
      effects: [{ type: 'heal', amount: 3 }]
    },
    {
      id: 'gisei',
      name: '犠牲',
      enName: 'SACRIFICE',
      category: 'hand_heal',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -2',
      effectSummary: 'LP +5',
      text: '手札を2枚捨て、ライフを5点回復する。',
      cost: { type: 'discard_hand', amount: 2 },
      effects: [{ type: 'heal', amount: 5 }]
    },
    {
      id: 'katsuryoku',
      name: '活力',
      enName: 'VITALITY',
      category: 'hand_heal',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -X (1〜3)',
      effectSummary: 'LP +X×2',
      text: '手札をX枚捨て、ライフをX×2点回復する。（Xは1〜3）',
      cost: { type: 'discard_hand_x', min: 1, max: 3 },
      effects: [{ type: 'heal_x', multiplier: 2 }]
    },
    {
      id: 'kinkyuu_chiryou',
      name: '緊急治療',
      enName: 'FIRST AID',
      category: 'hand_heal',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -1',
      effectSummary: 'LP +4',
      text: '手札を1枚捨て、ライフを4点回復する。',
      cost: { type: 'discard_hand', amount: 1 },
      effects: [{ type: 'heal', amount: 4 }]
    },

    // 【捨て札再利用型ライフ回復：3枚】
    {
      id: 'junkan',
      name: '循環',
      enName: 'CYCLE',
      category: 'recycle_heal',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '捨て札 2枚戻し',
      effectSummary: 'LP +3 / 除外',
      text: '捨て札から2枚を山札に戻してシャッフルし、ライフを3点回復する。使用後に除外する。',
      cost: { type: 'return_discard', amount: 2 },
      effects: [{ type: 'heal', amount: 3 }]
    },
    {
      id: 'saisei',
      name: '再生',
      enName: 'REGENERATE',
      category: 'recycle_heal',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '捨て札 3枚戻し',
      effectSummary: 'LP +5 / 除外',
      text: '捨て札から3枚を山札に戻してシャッフルし、ライフを5点回復する。使用後に除外する。',
      cost: { type: 'return_discard', amount: 3 },
      effects: [{ type: 'heal', amount: 5 }]
    },
    {
      id: 'kangen',
      name: '還元',
      enName: 'RETURN',
      category: 'recycle_heal',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '捨て札 X枚戻し (1〜3)',
      effectSummary: 'LP +X×2 / 除外',
      text: '捨て札からX枚を山札に戻してシャッフルし、ライフをX×2点回復する。（Xは1〜3）使用後に除外する。',
      cost: { type: 'return_discard_x', min: 1, max: 3 },
      effects: [{ type: 'heal_x', multiplier: 2 }]
    },

    // 【大型カード：4枚】
    {
      id: 'bouhatsu',
      name: '暴発',
      enName: 'OVERLOAD',
      category: 'heavy',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -7',
      effectSummary: '7枚引く',
      text: 'ライフを7点消費し、7枚引く。',
      cost: { type: 'life', amount: 7 },
      effects: [{ type: 'draw', amount: 7 }]
    },
    {
      id: 'daikoukan',
      name: '大交換',
      enName: 'GRAND SHIFT',
      category: 'heavy',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -4',
      effectSummary: '7枚引く',
      text: '手札を4枚捨て、7枚引く。',
      cost: { type: 'discard_hand', amount: 4 },
      effects: [{ type: 'draw', amount: 7 }]
    },
    {
      id: 'daisaisei',
      name: '大再生',
      enName: 'GRAND REVIVE',
      category: 'heavy',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '捨て札 5枚戻し',
      effectSummary: 'LP +8 / 除外',
      text: '捨て札から5枚を山札に戻してシャッフルし、ライフを8点回復する。使用後に除外する。',
      cost: { type: 'return_discard', amount: 5 },
      effects: [{ type: 'heal', amount: 8 }]
    },
    {
      id: 'kinkyuu_hokyuu',
      name: '緊急補給',
      enName: 'EMERGENCY SUPPLY',
      category: 'heavy',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '他手札すべて (最低1枚)',
      effectSummary: '5枚引く / 除外',
      text: 'このカード以外の手札をすべて捨て、5枚引く。最低1枚の手札を捨てる必要がある。使用後に除外する。',
      cost: { type: 'discard_all_hand', minRequired: 1 },
      effects: [{ type: 'draw', amount: 5 }]
    },

    // 【特殊コンボカード：4枚】
    {
      id: 'mohou',
      name: '模倣',
      enName: 'MIMIC',
      category: 'special',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '直前カードのコスト',
      effectSummary: '直前効果コピー / 除外',
      text: '直前に解決された対応カードの効果を、必要なコストを改めて支払って実行する。模倣、除外指定カード、持続型効果はコピーできない。使用後に除外する。',
      cost: { type: 'copy_last' },
      effects: [{ type: 'copy_last_resolved' }]
    },
    {
      id: 'kaishuu',
      name: '回収',
      enName: 'SALVAGE',
      category: 'special',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '捨て札1枚選択',
      effectSummary: '手札へ回収 / 除外',
      text: '捨て札からカードを1枚選び、手札に加える。使用後に除外する。',
      cost: { type: 'none' },
      effects: [{ type: 'recover_from_discard', amount: 1 }]
    },
    {
      id: 'keigen',
      name: '軽減',
      enName: 'MITIGATE',
      category: 'special',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      persistent: true,
      costSummary: 'コストなし',
      effectSummary: '次LPコスト-2 / 除外',
      text: '次に使用するライフ消費型カードのコストを最大2点軽減する。最低消費ライフは1点とする。重複せず、使用後に除外する。',
      cost: { type: 'none' },
      effects: [{ type: 'apply_life_discount', amount: 2, minCost: 1 }]
    },
    {
      id: 'kasoku',
      name: '加速',
      enName: 'ACCELERATE',
      category: 'special',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '使用済4枚〜',
      effectSummary: '4枚毎に1ドロー / 除外',
      text: 'このカードを除き、ゲーム中に使用したカード4枚につき1枚引く（最大5枚）。使用後に除外する。',
      cost: { type: 'none' },
      effects: [{ type: 'draw_by_played_count', perPlayed: 4, maxDraw: 5 }]
    }
  ];

  /**
   * 追加候補カード定義（バランス調整・拡張用）
   */
  const CANDIDATE_CARDS = {
    senbetsu: {
      id: 'senbetsu',
      name: '選別',
      enName: 'FILTER',
      category: 'special',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'コストなし',
      effectSummary: '山札上3枚を並替',
      text: '山札の上から3枚を見て、好きな順番に並べ替える。',
      cost: { type: 'none' },
      effects: [{ type: 'scry_reorder', amount: 3 }]
    },
    tansaku: {
      id: 'tansaku',
      name: '探索',
      enName: 'SEARCH',
      category: 'special',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: 'コストなし',
      effectSummary: '山札から1枚サーチ / 除外',
      text: '山札から好きなカード1枚を手札に加え、山札をシャッフルする。使用後に除外する。',
      cost: { type: 'none' },
      effects: [{ type: 'search_deck', amount: 1 }]
    },
    saigo_no_itte: {
      id: 'saigo_no_itte',
      name: '最後の一手',
      enName: 'FINAL DRAW',
      category: 'special',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '山札3枚以下',
      effectSummary: '山札を全て引く / 除外',
      text: '山札が3枚以下ならすべて引く。使用後に除外する。',
      cost: { type: 'deck_lte', threshold: 3 },
      effects: [{ type: 'draw_all_if_deck_lte', threshold: 3 }]
    },
    yoken: {
      id: 'yoken',
      name: '予見',
      enName: 'FORESIGHT',
      category: 'special',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'コストなし',
      effectSummary: '上3枚から1枚手札',
      text: '山札の上から3枚を見て、1枚を手札に加え、残りを山札の上に戻す。',
      cost: { type: 'none' },
      effects: [{ type: 'peek_and_pick', amount: 3, pick: 1 }]
    },
    bichiku: {
      id: 'bichiku',
      name: '備蓄',
      enName: 'STOCKPILE',
      category: 'hand_heal',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'コストなし',
      effectSummary: '1枚引く / LP +1',
      text: 'カードを1枚引き、ライフを1点回復する。',
      cost: { type: 'none' },
      effects: [
        { type: 'draw', amount: 1 },
        { type: 'heal', amount: 1 }
      ]
    }
  };

  /**
   * 現行の標準デッキ（バランス調整済み最終版：30枚）
   * 戦略型プレイヤー勝率 55〜60% 目標に基づき、LP・手札・捨て札・山札の
   * リソース変換効率とカード使用順の重要性を最適化した構成。
   */
  const STANDARD_DECK_CARDS = [
    // 【ライフ消費型ドロー：6枚】
    {
      id: 'daishou',
      name: '代償',
      enName: 'PRICE',
      category: 'life_draw',
      count: 2,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -3',
      effectSummary: '2枚引く',
      text: 'ライフを3点消費し、2枚引く。',
      cost: { type: 'life', amount: 3 },
      effects: [{ type: 'draw', amount: 2 }]
    },
    {
      id: 'kutsuu',
      name: '苦痛',
      enName: 'AGONY',
      category: 'life_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -5',
      effectSummary: '3枚引く',
      text: 'ライフを5点消費し、3枚引く。',
      cost: { type: 'life', amount: 5 },
      effects: [{ type: 'draw', amount: 3 }]
    },
    {
      id: 'kindan_no_chishiki',
      name: '禁断の知識',
      enName: 'FORBIDDEN LORE',
      category: 'life_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -7',
      effectSummary: '4枚引く',
      text: 'ライフを7点消費し、4枚引く。',
      cost: { type: 'life', amount: 7 },
      effects: [{ type: 'draw', amount: 4 }]
    },
    {
      id: 'shuchu',
      name: '集中',
      enName: 'FOCUS',
      category: 'life_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -8',
      effectSummary: '5枚引く',
      text: 'ライフを8点消費し、5枚引く。',
      cost: { type: 'life', amount: 8 },
      effects: [{ type: 'draw', amount: 5 }]
    },
    {
      id: 'touka_koukan',
      name: '等価交換',
      enName: 'EQUIVALENT',
      category: 'life_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -X (1〜2)',
      effectSummary: 'X枚引く',
      text: 'ライフをX点消費し、X枚引く。（Xは1〜2）',
      cost: { type: 'life_x', min: 1, max: 2 },
      effects: [{ type: 'draw_x', offset: 0 }]
    },

    // 【手札消費型ドロー：4枚】
    {
      id: 'koukan',
      name: '交換',
      enName: 'EXCHANGE',
      category: 'hand_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -2',
      effectSummary: '2枚引く',
      text: '手札を2枚捨て、2枚引く。',
      cost: { type: 'discard_hand', amount: 2 },
      effects: [{ type: 'draw', amount: 2 }]
    },
    {
      id: 'saikousei',
      name: '再構成',
      enName: 'REBUILD',
      category: 'hand_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -3',
      effectSummary: '3枚引く',
      text: '手札を3枚捨て、3枚引く。',
      cost: { type: 'discard_hand', amount: 3 },
      effects: [{ type: 'draw', amount: 3 }]
    },
    {
      id: 'shusha_sentaku',
      name: '取捨選択',
      enName: 'TRIAGE',
      category: 'hand_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -X (1〜2)',
      effectSummary: 'X枚引く',
      text: '手札をX枚捨て、X枚引く。（Xは1〜2）',
      cost: { type: 'discard_hand_x', min: 1, max: 2 },
      effects: [{ type: 'draw_x', offset: 0 }]
    },
    {
      id: 'tenkan',
      name: '転換',
      enName: 'SHIFT',
      category: 'hand_draw',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -2',
      effectSummary: '3枚引く',
      text: '手札を2枚捨て、3枚引く。',
      cost: { type: 'discard_hand', amount: 2 },
      effects: [{ type: 'draw', amount: 3 }]
    },

    // 【手札消費型ライフ回復：8枚】
    {
      id: 'kyuusoku',
      name: '休息',
      enName: 'REST',
      category: 'hand_heal',
      count: 3,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -1',
      effectSummary: 'LP +2',
      text: '手札を1枚捨て、ライフを2点回復する。',
      cost: { type: 'discard_hand', amount: 1 },
      effects: [{ type: 'heal', amount: 2 }]
    },
    {
      id: 'gisei',
      name: '犠牲',
      enName: 'SACRIFICE',
      category: 'hand_heal',
      count: 2,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -2',
      effectSummary: 'LP +3',
      text: '手札を2枚捨て、ライフを3点回復する。',
      cost: { type: 'discard_hand', amount: 2 },
      effects: [{ type: 'heal', amount: 3 }]
    },
    {
      id: 'katsuryoku',
      name: '活力',
      enName: 'VITALITY',
      category: 'hand_heal',
      count: 2,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -X (1〜3)',
      effectSummary: 'LP +X',
      text: '手札をX枚捨て、ライフをX点回復する。（Xは1〜3）',
      cost: { type: 'discard_hand_x', min: 1, max: 3 },
      effects: [{ type: 'heal_x', multiplier: 1 }]
    },
    {
      id: 'kinkyuu_chiryou',
      name: '緊急治療',
      enName: 'FIRST AID',
      category: 'hand_heal',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -1',
      effectSummary: 'LP +3',
      text: '手札を1枚捨て、ライフを3点回復する。',
      cost: { type: 'discard_hand', amount: 1 },
      effects: [{ type: 'heal', amount: 3 }]
    },

    // 【捨て札再利用型ライフ回復：4枚】
    {
      id: 'junkan',
      name: '循環',
      enName: 'CYCLE',
      category: 'recycle_heal',
      count: 2,
      exileAfterUse: true,
      copyable: false,
      costSummary: '捨て札 2枚戻し',
      effectSummary: 'LP +3 / 除外',
      text: '捨て札から2枚を山札に戻してシャッフルし、ライフを3点回復する。使用後に除外する。',
      cost: { type: 'return_discard', amount: 2 },
      effects: [{ type: 'heal', amount: 3 }]
    },
    {
      id: 'saisei',
      name: '再生',
      enName: 'REGENERATE',
      category: 'recycle_heal',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '捨て札 3枚戻し',
      effectSummary: 'LP +5 / 除外',
      text: '捨て札から3枚を山札に戻してシャッフルし、ライフを5点回復する。使用後に除外する。',
      cost: { type: 'return_discard', amount: 3 },
      effects: [{ type: 'heal', amount: 5 }]
    },
    {
      id: 'kangen',
      name: '還元',
      enName: 'RETURN',
      category: 'recycle_heal',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '捨て札 X枚戻し (1〜3)',
      effectSummary: 'LP +X×2 / 除外',
      text: '捨て札からX枚を山札に戻してシャッフルし、ライフをX×2点回復する。（Xは1〜3）使用後に除外する。',
      cost: { type: 'return_discard_x', min: 1, max: 3 },
      effects: [{ type: 'heal_x', multiplier: 2 }]
    },

    // 【大型カード：4枚】
    {
      id: 'bouhatsu',
      name: '暴発',
      enName: 'OVERLOAD',
      category: 'heavy',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: 'LP -9',
      effectSummary: '6枚引く',
      text: 'ライフを9点消費し、6枚引く。',
      cost: { type: 'life', amount: 9 },
      effects: [{ type: 'draw', amount: 6 }]
    },
    {
      id: 'daikoukan',
      name: '大交換',
      enName: 'GRAND SHIFT',
      category: 'heavy',
      count: 1,
      exileAfterUse: false,
      copyable: true,
      costSummary: '手札 -4',
      effectSummary: '4枚引く',
      text: '手札を4枚捨て、4枚引く。',
      cost: { type: 'discard_hand', amount: 4 },
      effects: [{ type: 'draw', amount: 4 }]
    },
    {
      id: 'daisaisei',
      name: '大再生',
      enName: 'GRAND REVIVE',
      category: 'heavy',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '捨て札 5枚戻し',
      effectSummary: 'LP +8 / 除外',
      text: '捨て札から5枚を山札に戻してシャッフルし、ライフを8点回復する。使用後に除外する。',
      cost: { type: 'return_discard', amount: 5 },
      effects: [{ type: 'heal', amount: 8 }]
    },
    {
      id: 'kinkyuu_hokyuu',
      name: '緊急補給',
      enName: 'EMERGENCY SUPPLY',
      category: 'heavy',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '他手札すべて (最低1枚)',
      effectSummary: '3枚引く / 除外',
      text: 'このカード以外の手札をすべて捨て、3枚引く。最低1枚の手札を捨てる必要がある。使用後に除外する。',
      cost: { type: 'discard_all_hand', minRequired: 1 },
      effects: [{ type: 'draw', amount: 3 }]
    },

    // 【特殊コンボカード：4枚】
    {
      id: 'mohou',
      name: '模倣',
      enName: 'MIMIC',
      category: 'special',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '直前カードのコスト',
      effectSummary: '直前効果コピー / 除外',
      text: '直前に解決された対応カードの効果を、必要なコストを改めて支払って実行する。模倣、除外指定カード、持続型効果はコピーできない。使用後に除外する。',
      cost: { type: 'copy_last' },
      effects: [{ type: 'copy_last_resolved' }]
    },
    {
      id: 'kaishuu',
      name: '回収',
      enName: 'SALVAGE',
      category: 'special',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '捨て札1枚選択',
      effectSummary: '手札へ回収 / 除外',
      text: '捨て札からカードを1枚選び、手札に加える。使用後に除外する。',
      cost: { type: 'none' },
      effects: [{ type: 'recover_from_discard', amount: 1 }]
    },
    {
      id: 'keigen',
      name: '軽減',
      enName: 'MITIGATE',
      category: 'special',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      persistent: true,
      costSummary: 'コストなし',
      effectSummary: '次LPコスト-2 / 除外',
      text: '次に使用するライフ消費型カードのコストを最大2点軽減する。最低消費ライフは1点とする。重複せず、使用後に除外する。',
      cost: { type: 'none' },
      effects: [{ type: 'apply_life_discount', amount: 2, minCost: 1 }]
    },
    {
      id: 'kasoku',
      name: '加速',
      enName: 'ACCELERATE',
      category: 'special',
      count: 1,
      exileAfterUse: true,
      copyable: false,
      costSummary: '使用済5枚〜',
      effectSummary: '5枚毎に1ドロー / 除外',
      text: 'このカードを除き、ゲーム中に使用したカード5枚につき1枚引く（最大4枚）。使用後に除外する。',
      cost: { type: 'none' },
      effects: [{ type: 'draw_by_played_count', perPlayed: 5, maxDraw: 4 }]
    }
  ];

  /**
   * チュートリアル用の固定12枚デッキ（引き順固定で基本ルール・回復・軽減・大型コンボを体験）
   */
  const TUTORIAL_DECK_ORDER = [
    // 初期手札 5枚
    'daishou',       // 1. ライフ消費ドロー (LP -3 / 2ドロー)
    'touka_koukan',  // 2. X選択カード (LP -X / Xドロー)
    'kyuusoku',      // 3. 手札消費回復 (手札 -1 / LP +2)
    'keigen',        // 4. 持続効果 (次LPコスト -2)
    'koukan',        // 5. 手札消費ドロー (手札 -2 / 2ドロー)
    // 山札 7枚（上から順に引かれる）
    'kinkyuu_chiryou',
    'tenkan',
    'bouhatsu',
    'kaishuu',
    'shusha_sentaku',
    'kutsuu',
    'kasoku'
  ];

  function createCardMap(deckDefinitions) {
    const map = Object.create(null);
    const list = deckDefinitions || STANDARD_DECK_CARDS;
    for (let i = 0; i < list.length; i++) {
      map[list[i].id] = list[i];
    }
    return map;
  }

  function buildDeckInstances(deckDefinitions) {
    const list = deckDefinitions || STANDARD_DECK_CARDS;
    const instances = [];
    let serial = 1;
    for (let i = 0; i < list.length; i++) {
      const def = list[i];
      const count = def.count || 0;
      for (let c = 0; c < count; c++) {
        instances.push({
          uid: def.id + '_' + serial,
          defId: def.id,
          def: def
        });
        serial++;
      }
    }
    return instances;
  }

  function buildTutorialInstances(deckDefinitions) {
    const map = createCardMap(deckDefinitions || STANDARD_DECK_CARDS);
    const fallbackMap = createCardMap(INITIAL_DECK_CARDS);
    const instances = [];
    for (let i = 0; i < TUTORIAL_DECK_ORDER.length; i++) {
      const id = TUTORIAL_DECK_ORDER[i];
      const def = map[id] || fallbackMap[id] || CANDIDATE_CARDS[id];
      if (!def) continue;
      instances.push({
        uid: 'tut_' + id + '_' + (i + 1),
        defId: def.id,
        def: def
      });
    }
    return instances;
  }

  function getTotalDeckCount(deckDefinitions) {
    const list = deckDefinitions || STANDARD_DECK_CARDS;
    let total = 0;
    for (let i = 0; i < list.length; i++) {
      total += list[i].count || 0;
    }
    return total;
  }

  return {
    CATEGORIES: CATEGORIES,
    INITIAL_DECK_CARDS: INITIAL_DECK_CARDS,
    CANDIDATE_CARDS: CANDIDATE_CARDS,
    STANDARD_DECK_CARDS: STANDARD_DECK_CARDS,
    TUTORIAL_DECK_ORDER: TUTORIAL_DECK_ORDER,
    createCardMap: createCardMap,
    buildDeckInstances: buildDeckInstances,
    buildTutorialInstances: buildTutorialInstances,
    getTotalDeckCount: getTotalDeckCount
  };
});
