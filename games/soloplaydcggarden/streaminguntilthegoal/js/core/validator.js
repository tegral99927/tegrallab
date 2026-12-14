(function (global) {
    'use strict';

    const RESOURCE_KEYS = ['viewers', 'subscribers', 'funds', 'energy'];
    const VALID_EFFECT_TYPES = ['modifyResource', 'extraEvent', 'addBuff', 'drawCards'];
    const VALID_POLARITIES = ['positive', 'negative', 'neutral'];

    function isPlainObject(v) {
        return v !== null && typeof v === 'object' && !Array.isArray(v);
    }

    function isFiniteNumber(v) {
        return typeof v === 'number' && Number.isFinite(v);
    }

    function validateEffect(effect, path, errors) {
        if (!isPlainObject(effect)) {
            errors.push(`${path}: 効果はオブジェクトである必要があります。`);
            return;
        }
        if (!VALID_EFFECT_TYPES.includes(effect.type)) {
            errors.push(`${path}.type: 未対応の効果種別 "${effect.type}" です。`);
            return;
        }
        if (effect.type === 'modifyResource') {
            if (!RESOURCE_KEYS.includes(effect.resource)) {
                errors.push(`${path}.resource: 不正なリソース "${effect.resource}" です。`);
            }
            if (!isFiniteNumber(effect.value)) {
                errors.push(`${path}.value: 数値である必要があります。`);
            }
        } else if (effect.type === 'extraEvent' || effect.type === 'drawCards') {
            if (!isFiniteNumber(effect.value) || effect.value < 0) {
                errors.push(`${path}.value: 0以上の数値である必要があります。`);
            }
        } else if (effect.type === 'addBuff') {
            if (!RESOURCE_KEYS.includes(effect.resource)) {
                errors.push(`${path}.resource: 不正なリソース "${effect.resource}" です。`);
            }
            if (!isFiniteNumber(effect.value)) {
                errors.push(`${path}.value: 数値である必要があります。`);
            }
            if (typeof effect.name !== 'string' || !effect.name.trim()) {
                errors.push(`${path}.name: バフ名が必要です。`);
            }
        }
    }

    function validateActionCards(cards, errors) {
        if (!Array.isArray(cards) || cards.length === 0) {
            errors.push('actionCards: 1件以上の配列である必要があります。');
            return;
        }
        const ids = new Set();
        cards.forEach((card, idx) => {
            const p = `actionCards[${idx}]`;
            if (!isPlainObject(card)) {
                errors.push(`${p}: オブジェクトである必要があります。`);
                return;
            }
            if (typeof card.id !== 'string' || !card.id.trim()) {
                errors.push(`${p}.id: IDが必要です。`);
            } else if (ids.has(card.id)) {
                errors.push(`${p}.id: ID "${card.id}" が重複しています。`);
            } else {
                ids.add(card.id);
            }
            if (typeof card.name !== 'string' || !card.name.trim()) {
                errors.push(`${p}.name: カード名が必要です。`);
            }
            if (!isFiniteNumber(card.energyCost) || card.energyCost < 0) {
                errors.push(`${p}.energyCost: 0以上の数値である必要があります。`);
            }
            if (card.fundCost !== undefined && (!isFiniteNumber(card.fundCost) || card.fundCost < 0)) {
                errors.push(`${p}.fundCost: 0以上の数値である必要があります。`);
            }
            if (!Array.isArray(card.tags)) {
                errors.push(`${p}.tags: 配列である必要があります。`);
            }
            if (!Array.isArray(card.effects)) {
                errors.push(`${p}.effects: 配列である必要があります。`);
            } else {
                card.effects.forEach((ef, eIdx) => validateEffect(ef, `${p}.effects[${eIdx}]`, errors));
            }
            if (card.bonus !== null && card.bonus !== undefined) {
                if (!isPlainObject(card.bonus)) {
                    errors.push(`${p}.bonus: オブジェクトまたはnullである必要があります。`);
                } else {
                    if (!isFiniteNumber(card.bonus.fundCost) || card.bonus.fundCost < 0) {
                        errors.push(`${p}.bonus.fundCost: 0以上の数値である必要があります。`);
                    }
                    if (!Array.isArray(card.bonus.effects)) {
                        errors.push(`${p}.bonus.effects: 配列である必要があります。`);
                    } else {
                        card.bonus.effects.forEach((ef, eIdx) =>
                            validateEffect(ef, `${p}.bonus.effects[${eIdx}]`, errors)
                        );
                    }
                }
            }
        });
    }

    function validateEventCards(cards, errors) {
        if (!Array.isArray(cards) || cards.length === 0) {
            errors.push('eventCards: 1件以上の配列である必要があります。');
            return;
        }
        const ids = new Set();
        cards.forEach((card, idx) => {
            const p = `eventCards[${idx}]`;
            if (!isPlainObject(card)) {
                errors.push(`${p}: オブジェクトである必要があります。`);
                return;
            }
            if (typeof card.id !== 'string' || !card.id.trim()) {
                errors.push(`${p}.id: IDが必要です。`);
            } else if (ids.has(card.id)) {
                errors.push(`${p}.id: ID "${card.id}" が重複しています。`);
            } else {
                ids.add(card.id);
            }
            if (typeof card.name !== 'string' || !card.name.trim()) {
                errors.push(`${p}.name: イベント名が必要です。`);
            }
            if (!VALID_POLARITIES.includes(card.polarity)) {
                errors.push(`${p}.polarity: positive / negative / neutral のいずれかを指定してください。`);
            }
            if (!Array.isArray(card.effects)) {
                errors.push(`${p}.effects: 配列である必要があります。`);
            } else {
                card.effects.forEach((ef, eIdx) => validateEffect(ef, `${p}.effects[${eIdx}]`, errors));
            }
        });
    }

    function validateTalents(talents, errors) {
        if (!Array.isArray(talents) || talents.length === 0) {
            errors.push('talents: 1件以上の配列である必要があります。');
            return;
        }
        talents.forEach((t, idx) => {
            const p = `talents[${idx}]`;
            if (!isPlainObject(t) || typeof t.id !== 'string' || typeof t.name !== 'string') {
                errors.push(`${p}: id と name が必要です。`);
                return;
            }
            if (!isPlainObject(t.ability) || !isFiniteNumber(t.ability.baseValue)) {
                errors.push(`${p}.ability: ability.baseValue は数値である必要があります。`);
            }
        });
    }

    function validateMissions(missions, errors) {
        if (!Array.isArray(missions) || missions.length === 0) {
            errors.push('missions: 1件以上の配列である必要があります。');
            return;
        }
        missions.forEach((m, idx) => {
            const p = `missions[${idx}]`;
            if (!isPlainObject(m) || typeof m.id !== 'string' || typeof m.name !== 'string') {
                errors.push(`${p}: id と name が必要です。`);
                return;
            }
            if (!isPlainObject(m.targetsByMode)) {
                errors.push(`${p}.targetsByMode: モード別目標オブジェクトが必要です。`);
                return;
            }
            Object.entries(m.targetsByMode).forEach(([modeKey, list]) => {
                if (!Array.isArray(list) || list.length === 0) {
                    errors.push(`${p}.targetsByMode.${modeKey}: 1件以上の条件が必要です。`);
                    return;
                }
                list.forEach((cond, cIdx) => {
                    if (!isPlainObject(cond) || !isFiniteNumber(cond.value)) {
                        errors.push(`${p}.targetsByMode.${modeKey}[${cIdx}]: 不正な条件です。`);
                    }
                });
            });
        });
    }

    function validateDecks(decks, actionCards, errors) {
        if (!isPlainObject(decks)) {
            errors.push('decks: オブジェクトである必要があります。');
            return;
        }
        const actionIds = new Set((actionCards || []).map((c) => c.id));
        Object.entries(decks).forEach(([modeKey, deckDef]) => {
            const p = `decks.${modeKey}`;
            if (!isPlainObject(deckDef) || !Array.isArray(deckDef.cards)) {
                errors.push(`${p}: cards 配列が必要です。`);
                return;
            }
            deckDef.cards.forEach((entry, idx) => {
                if (!isPlainObject(entry) || typeof entry.id !== 'string') {
                    errors.push(`${p}.cards[${idx}]: id が必要です。`);
                    return;
                }
                if (actionIds.size > 0 && !actionIds.has(entry.id)) {
                    errors.push(`${p}.cards[${idx}]: 存在しないカードID "${entry.id}" です。`);
                }
                if (!isFiniteNumber(entry.count) || entry.count < 0) {
                    errors.push(`${p}.cards[${idx}].count: 0以上の数値が必要です。`);
                }
            });
        });
    }

    function validateConfig(config, errors) {
        if (!isPlainObject(config)) {
            errors.push('config: オブジェクトである必要があります。');
            return;
        }
        if (!isPlainObject(config.resources)) {
            errors.push('config.resources: オブジェクトが必要です。');
        } else {
            RESOURCE_KEYS.forEach((key) => {
                const r = config.resources[key];
                if (!isPlainObject(r) || !isFiniteNumber(r.initial) || !isFiniteNumber(r.min)) {
                    errors.push(`config.resources.${key}: initial と min は数値である必要があります。`);
                }
            });
        }
        if (!isPlainObject(config.modes)) {
            errors.push('config.modes: オブジェクトが必要です。');
        } else {
            ['quick', 'standard', 'three_season'].forEach((mKey) => {
                const m = config.modes[mKey];
                if (!isPlainObject(m)) {
                    errors.push(`config.modes.${mKey}: モード設定が必要です。`);
                    return;
                }
                if (!isFiniteNumber(m.maxTurns) || m.maxTurns < 1) {
                    errors.push(`config.modes.${mKey}.maxTurns: 1以上の数値が必要です。`);
                }
                if (!isFiniteNumber(m.initialHandSize) || m.initialHandSize < 0) {
                    errors.push(`config.modes.${mKey}.initialHandSize: 0以上の数値が必要です。`);
                }
            });
        }
        if (!isPlainObject(config.scoring)) {
            errors.push('config.scoring: スコア設定が必要です。');
        }
    }

    function validateGameBundle(bundle) {
        const errors = [];
        if (!isPlainObject(bundle)) {
            return { valid: false, errors: ['データ全体はJSONオブジェクトである必要があります。'] };
        }
        validateActionCards(bundle.actionCards, errors);
        validateEventCards(bundle.eventCards, errors);
        validateTalents(bundle.talents, errors);
        validateMissions(bundle.missions, errors);
        validateDecks(bundle.decks, bundle.actionCards, errors);
        validateConfig(bundle.config, errors);
        return {
            valid: errors.length === 0,
            errors
        };
    }

    const exported = {
        RESOURCE_KEYS,
        validateGameBundle
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        global.STG = global.STG || {};
        global.STG.validator = exported;
    }
})(typeof window !== 'undefined' ? window : globalThis);
