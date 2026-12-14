(function (global) {
    'use strict';

    const RESOURCE_KEYS = ['viewers', 'subscribers', 'funds', 'energy'];

    function clampResource(resourceKey, rawValue, config) {
        const spec = config && config.resources && config.resources[resourceKey];
        const min = spec && typeof spec.min === 'number' ? spec.min : 0;
        const max = spec && typeof spec.max === 'number' ? spec.max : null;
        let next = Math.round(rawValue);
        if (next < min) next = min;
        if (max !== null && next > max) next = max;
        return next;
    }

    function getEffectiveTalentValue(talent, masteryLevel, config) {
        if (!talent || !talent.ability) return 0;
        const base = Number(talent.ability.baseValue) || 0;
        const rate =
            config && config.interSeason && typeof config.interSeason.masteryBonusRate === 'number'
                ? config.interSeason.masteryBonusRate
                : 0.5;
        const level = Math.max(0, Number(masteryLevel) || 0);
        return Math.round(base * (1 + level * rate));
    }

    function getTalentCardModifiers(card, talent, masteryLevel, config) {
        const result = {
            energyCostReduction: 0,
            resourceBonuses: {},
            appliedLabel: null
        };
        if (!card || !talent || !talent.ability) return result;
        const ab = talent.ability;
        if (ab.trigger !== 'onActionCard') return result;

        const matchesCard =
            (ab.targetCardId && ab.targetCardId === card.id) ||
            (ab.targetTag && Array.isArray(card.tags) && card.tags.includes(ab.targetTag));

        if (!matchesCard) return result;

        const val = getEffectiveTalentValue(talent, masteryLevel, config);
        if (ab.modifierType === 'energyCostReduction') {
            result.energyCostReduction = val;
            result.appliedLabel = `${talent.name}: エネルギー-${val}`;
        } else if (ab.modifierType === 'resourceBonus' && ab.resource) {
            result.resourceBonuses[ab.resource] = (result.resourceBonuses[ab.resource] || 0) + val;
            const resSpec = config && config.resources && config.resources[ab.resource];
            const unit = resSpec ? resSpec.unit : '';
            const shortLabel = resSpec ? resSpec.shortLabel : ab.resource;
            result.appliedLabel = `${talent.name}: ${shortLabel}+${val}${unit}`;
        }
        return result;
    }

    function getOwnedTalentsCardModifiers(card, ownedTalentIds, talents, masteryLevels, config) {
        const result = {
            energyCostReduction: 0,
            resourceBonuses: {},
            appliedLabels: [],
            appliedLabel: null
        };
        if (!card || !Array.isArray(ownedTalentIds) || !Array.isArray(talents)) return result;

        ownedTalentIds.forEach((tid) => {
            const talent = talents.find((t) => t.id === tid);
            if (!talent) return;
            const lvl = (masteryLevels && masteryLevels[tid]) || 0;
            const mod = getTalentCardModifiers(card, talent, lvl, config);
            result.energyCostReduction += mod.energyCostReduction;
            Object.entries(mod.resourceBonuses).forEach(([res, val]) => {
                result.resourceBonuses[res] = (result.resourceBonuses[res] || 0) + val;
            });
            if (mod.appliedLabel) {
                result.appliedLabels.push(mod.appliedLabel);
            }
        });

        result.appliedLabel = result.appliedLabels.length > 0 ? result.appliedLabels.join(' / ') : null;
        return result;
    }

    function getEffectiveEnergyCost(card, talent, masteryLevel, config) {
        const baseCost = Math.max(0, Number(card && card.energyCost) || 0);
        const mod = getTalentCardModifiers(card, talent, masteryLevel, config);
        return Math.max(0, baseCost - mod.energyCostReduction);
    }

    function getEffectiveEnergyCostForState(state, card, bundle) {
        const baseCost = Math.max(0, Number(card && card.energyCost) || 0);
        const ownedIds =
            Array.isArray(state.ownedTalentIds) && state.ownedTalentIds.length > 0
                ? state.ownedTalentIds
                : state.activeTalentId
                ? [state.activeTalentId]
                : [];
        const mod = getOwnedTalentsCardModifiers(card, ownedIds, bundle.talents, state.masteryLevels, bundle.config);
        return Math.max(0, baseCost - mod.energyCostReduction);
    }

    function getMatchingBuffs(activeBuffs, card) {
        if (!Array.isArray(activeBuffs) || !card) return [];
        const tags = Array.isArray(card.tags) ? card.tags : [];
        return activeBuffs.filter((buff) => {
            if (!buff) return false;
            if (buff.targetCardId && buff.targetCardId === card.id) return true;
            if (buff.targetTag && tags.includes(buff.targetTag)) return true;
            return false;
        });
    }

    function evaluateCardPlayability(state, card, useBonus, bundle) {
        const config = bundle.config;
        const effectiveEnergyCost = getEffectiveEnergyCostForState(state, card, bundle);
        const baseFundCost = Math.max(0, Number(card.fundCost) || 0);
        const bonusFundCost = useBonus && card.bonus ? Math.max(0, Number(card.bonus.fundCost) || 0) : 0;

        if (useBonus && !card.bonus) {
            return {
                canPlay: false,
                reason: 'このカードには追加経費ボーナスがありません。',
                effectiveEnergyCost,
                baseFundCost,
                bonusFundCost: 0
            };
        }

        if (state.resources.energy < effectiveEnergyCost) {
            return {
                canPlay: false,
                reason: `エネルギー不足（必要 ${effectiveEnergyCost} / 現在 ${state.resources.energy}）`,
                effectiveEnergyCost,
                baseFundCost,
                bonusFundCost
            };
        }

        const allowFromOwnBase = Boolean(config && config.rules && config.rules.allowBonusFromOwnBaseFunds);
        let availableFundsForBonus = state.resources.funds;
        if (allowFromOwnBase) {
            (card.effects || []).forEach((ef) => {
                if (ef.type === 'modifyResource' && ef.resource === 'funds' && ef.value > 0) {
                    availableFundsForBonus += ef.value;
                }
            });
        }

        if (baseFundCost > 0 && state.resources.funds < baseFundCost) {
            return {
                canPlay: false,
                reason: `活動資金不足（必要 ${baseFundCost}円 / 現在 ${state.resources.funds}円）`,
                effectiveEnergyCost,
                baseFundCost,
                bonusFundCost
            };
        }

        if (useBonus && availableFundsForBonus < baseFundCost + bonusFundCost) {
            return {
                canPlay: false,
                reason: `追加経費の資金不足（必要 ${baseFundCost + bonusFundCost}円 / 現在 ${state.resources.funds}円）`,
                effectiveEnergyCost,
                baseFundCost,
                bonusFundCost
            };
        }

        return {
            canPlay: true,
            reason: '',
            effectiveEnergyCost,
            baseFundCost,
            bonusFundCost
        };
    }

    /**
     * Common effect evaluator used by both action preview, action execution, and event execution.
     */
    function computeEffectsOutcome(initialResources, effectsList, config) {
        const next = Object.assign({}, initialResources);
        const outcome = {
            before: Object.assign({}, initialResources),
            after: next,
            deltas: { viewers: 0, subscribers: 0, funds: 0, energy: 0 },
            rawDeltas: { viewers: 0, subscribers: 0, funds: 0, energy: 0 },
            extraEvents: 0,
            drawCards: 0,
            addedBuffs: []
        };

        (effectsList || []).forEach((ef) => {
            if (!ef || !ef.type) return;
            if (ef.type === 'modifyResource' && RESOURCE_KEYS.includes(ef.resource)) {
                const delta = Number(ef.value) || 0;
                outcome.rawDeltas[ef.resource] += delta;
                next[ef.resource] = clampResource(ef.resource, next[ef.resource] + delta, config);
            } else if (ef.type === 'extraEvent') {
                outcome.extraEvents += Math.max(0, Math.round(Number(ef.value) || 0));
            } else if (ef.type === 'drawCards') {
                outcome.drawCards += Math.max(0, Math.round(Number(ef.value) || 0));
            } else if (ef.type === 'addBuff') {
                outcome.addedBuffs.push({
                    buffId: ef.buffId || `buff_${Date.now()}`,
                    name: ef.name || '継続効果',
                    scope: ef.scope || 'persistent',
                    targetTag: ef.targetTag || null,
                    targetCardId: ef.targetCardId || null,
                    resource: ef.resource,
                    value: Number(ef.value) || 0
                });
            }
        });

        RESOURCE_KEYS.forEach((key) => {
            outcome.deltas[key] = next[key] - outcome.before[key];
        });

        return outcome;
    }

    function previewActionCard(state, card, useBonus, bundle) {
        const config = bundle.config;
        const ownedIds =
            Array.isArray(state.ownedTalentIds) && state.ownedTalentIds.length > 0
                ? state.ownedTalentIds
                : state.activeTalentId
                ? [state.activeTalentId]
                : [];
        const playability = evaluateCardPlayability(state, card, useBonus, bundle);
        const talentMod = getOwnedTalentsCardModifiers(
            card,
            ownedIds,
            bundle.talents,
            state.masteryLevels,
            config
        );
        const matchingBuffs = getMatchingBuffs(state.activeBuffs, card);

        const combinedEffects = [];
        if (playability.effectiveEnergyCost > 0) {
            combinedEffects.push({
                type: 'modifyResource',
                resource: 'energy',
                value: -playability.effectiveEnergyCost
            });
        }
        const totalFundCost = playability.baseFundCost + playability.bonusFundCost;
        if (totalFundCost > 0) {
            combinedEffects.push({
                type: 'modifyResource',
                resource: 'funds',
                value: -totalFundCost
            });
        }

        (card.effects || []).forEach((ef) => combinedEffects.push(ef));

        if (useBonus && card.bonus && Array.isArray(card.bonus.effects)) {
            card.bonus.effects.forEach((ef) => combinedEffects.push(ef));
        }

        Object.entries(talentMod.resourceBonuses).forEach(([resource, value]) => {
            combinedEffects.push({ type: 'modifyResource', resource, value });
        });

        matchingBuffs.forEach((buff) => {
            combinedEffects.push({
                type: 'modifyResource',
                resource: buff.resource,
                value: buff.value
            });
        });

        const outcome = computeEffectsOutcome(state.resources, combinedEffects, config);

        return {
            playability,
            outcome,
            talentAppliedLabel: talentMod.appliedLabel,
            triggeredBuffs: matchingBuffs,
            consumedBuffIndices: matchingBuffs
                .filter((b) => b.scope === 'next_matching_action')
                .map((b) => state.activeBuffs.indexOf(b))
                .filter((idx) => idx >= 0)
        };
    }

    function formatResourceDelta(resourceKey, value, config) {
        const spec = config && config.resources && config.resources[resourceKey];
        const label = spec ? spec.shortLabel : resourceKey;
        const unit = spec ? spec.unit : '';
        const sign = value > 0 ? '+' : '';
        return `${label}${sign}${value}${unit}`;
    }

    function describeEffect(ef, config) {
        if (!ef) return '';
        if (ef.type === 'modifyResource') {
            return formatResourceDelta(ef.resource, ef.value, config);
        }
        if (ef.type === 'extraEvent') {
            return `イベント追加公開+${ef.value}枚`;
        }
        if (ef.type === 'drawCards') {
            return `カード追加ドロー+${ef.value}枚`;
        }
        if (ef.type === 'addBuff') {
            const tagName = (config && config.tags && config.tags[ef.targetTag]) || ef.targetTag || '';
            const scopeLabel = ef.scope === 'next_matching_action' ? '次の' : '以後の';
            const deltaText = formatResourceDelta(ef.resource, ef.value, config);
            return `${scopeLabel}${tagName}系カードで${deltaText}`;
        }
        return '';
    }

    function formatEffectsSummary(effects, config) {
        if (!Array.isArray(effects) || effects.length === 0) return '変化なし';
        return effects.map((ef) => describeEffect(ef, config)).filter(Boolean).join(' / ');
    }

    const exported = {
        RESOURCE_KEYS,
        clampResource,
        getEffectiveTalentValue,
        getTalentCardModifiers,
        getOwnedTalentsCardModifiers,
        getEffectiveEnergyCost,
        getEffectiveEnergyCostForState,
        getMatchingBuffs,
        evaluateCardPlayability,
        computeEffectsOutcome,
        previewActionCard,
        formatResourceDelta,
        describeEffect,
        formatEffectsSummary
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        global.STG = global.STG || {};
        global.STG.effects = exported;
    }
})(typeof window !== 'undefined' ? window : globalThis);
