(function (global) {
    'use strict';

    function getDeps() {
        if (typeof module !== 'undefined' && module.exports) {
            return {
                rng: require('./rng'),
                effects: require('./effects'),
                deepClone: (o) => JSON.parse(JSON.stringify(o))
            };
        }
        return {
            rng: global.STG.rng,
            effects: global.STG.effects,
            deepClone: global.STG.dataStore.deepClone
        };
    }

    function buildDeckIds(deckDef) {
        const list = [];
        if (!deckDef || !Array.isArray(deckDef.cards)) return list;
        deckDef.cards.forEach((entry) => {
            const count = Math.max(0, Math.floor(Number(entry.count) || 0));
            for (let i = 0; i < count; i++) {
                list.push(entry.id);
            }
        });
        return list;
    }

    function createInitialResources(config) {
        const res = {};
        ['viewers', 'subscribers', 'funds', 'energy'].forEach((k) => {
            const spec = config.resources[k];
            res[k] = spec ? Number(spec.initial) || 0 : 0;
        });
        return res;
    }

    function evaluateMissionStatus(state, mission, modeId, config) {
        if (!mission || !mission.targetsByMode) {
            return { achieved: false, conditions: [] };
        }
        const modeDef = config.modes[modeId] || config.modes.standard;
        const modeKey = (modeDef && modeDef.missionModeKey) || modeId;
        const targets = mission.targetsByMode[modeKey] || mission.targetsByMode.standard || [];

        const conditions = targets.map((cond) => {
            let current = 0;
            let label = '';
            let unit = '';
            let achieved = false;

            if (cond.kind === 'resource') {
                current = state.resources[cond.resource] || 0;
                const spec = config.resources[cond.resource];
                label = spec ? spec.shortLabel : cond.resource;
                unit = spec ? spec.unit : '';
                if (cond.operator === '>=') achieved = current >= cond.value;
                else if (cond.operator === '<=') achieved = current <= cond.value;
                else if (cond.operator === '==') achieved = current === cond.value;
            } else if (cond.kind === 'deckRemaining') {
                current = state.actionDeck.length;
                label = '山札残り';
                unit = '枚';
                if (cond.operator === '==') achieved = current === cond.value;
                else if (cond.operator === '<=') achieved = current <= cond.value;
            }

            let progress = 0;
            if (cond.kind === 'deckRemaining') {
                const initialDeck = Math.max(1, state.seasonDeckInitialSize || 1);
                progress = Math.max(0, Math.min(100, Math.round(((initialDeck - current) / initialDeck) * 100)));
            } else if (cond.value > 0) {
                progress = Math.max(0, Math.min(100, Math.round((current / cond.value) * 100)));
            } else {
                progress = achieved ? 100 : 0;
            }

            return {
                kind: cond.kind,
                resource: cond.resource || null,
                operator: cond.operator,
                target: cond.value,
                current,
                label,
                unit,
                achieved,
                progress,
                text:
                    cond.kind === 'deckRemaining'
                        ? `山札残り${cond.value}枚（現在 ${current}枚）`
                        : `${label} ${cond.value}${unit}以上（現在 ${current}${unit}）`
            };
        });

        return {
            achieved: conditions.length > 0 && conditions.every((c) => c.achieved),
            conditions
        };
    }

    function calculateSeasonScore(resources, achieved, remainingTurns, config) {
        const sc = config.scoring;
        const viewersPts = Math.floor((resources.viewers || 0) * (sc.viewersMultiplier ?? 1));
        const subscribersPts = Math.floor((resources.subscribers || 0) * (sc.subscribersMultiplier ?? 2));
        const fundsUnit = Math.max(1, Number(sc.fundsUnit) || 100);
        const fundsPts = Math.floor((resources.funds || 0) / fundsUnit) * (sc.fundsPointsPerUnit ?? 1);
        const energyUnit = Math.max(1, Number(sc.energyUnit) || 100);
        const energyPts = Math.floor((resources.energy || 0) / energyUnit) * (sc.energyPointsPerUnit ?? 1);
        const missionPts = achieved ? Number(sc.missionClearBonus) || 0 : 0;
        const turnPts = achieved ? Math.max(0, remainingTurns) * (Number(sc.remainingTurnBonus) || 0) : 0;

        const total = viewersPts + subscribersPts + fundsPts + energyPts + missionPts + turnPts;
        return {
            viewersPts,
            subscribersPts,
            fundsPts,
            energyPts,
            missionPts,
            turnPts,
            total
        };
    }

    class GameEngine {
        constructor(bundle) {
            const deps = getDeps();
            this.bundle = deps.deepClone(bundle);
            this.state = null;
            this.rng = null;
            this.isBusy = false;
            this._instanceSeq = 1;
        }

        _nextCardUid() {
            return `c_${this._instanceSeq++}`;
        }

        _getActionCard(id) {
            return this.bundle.actionCards.find((c) => c.id === id) || null;
        }

        _getEventCard(id) {
            return this.bundle.eventCards.find((c) => c.id === id) || null;
        }

        _getTalent(id) {
            return this.bundle.talents.find((t) => t.id === id) || null;
        }

        _formatOwnedTalentNames() {
            const ids =
                this.state && Array.isArray(this.state.ownedTalentIds) && this.state.ownedTalentIds.length > 0
                    ? this.state.ownedTalentIds
                    : this.state && this.state.activeTalentId
                    ? [this.state.activeTalentId]
                    : [];
            return ids
                .map((id) => {
                    const t = this._getTalent(id);
                    return t ? t.name : '';
                })
                .filter(Boolean)
                .join('＋');
        }

        _getMission(id) {
            return this.bundle.missions.find((m) => m.id === id) || null;
        }

        _addLog(category, message, detail) {
            if (!this.state) return;
            this.state.logs.push({
                id: this.state.logs.length + 1,
                season: this.state.currentSeason,
                turn: this.state.turn,
                category,
                message,
                detail: detail || null
            });
        }

        _recordResourceSnapshot(label) {
            if (!this.state) return;
            const r = this.state.resources;
            if (r.viewers > this.state.stats.maxViewers) {
                this.state.stats.maxViewers = r.viewers;
            }
            this.state.resourceTimeline.push({
                season: this.state.currentSeason,
                turn: this.state.turn,
                label,
                viewers: r.viewers,
                subscribers: r.subscribers,
                funds: r.funds,
                energy: r.energy
            });
        }

        startNewGame(options) {
            const deps = getDeps();
            const opts = options || {};
            const modeId = opts.modeId || 'standard';
            const mode = this.bundle.config.modes[modeId];
            if (!mode) {
                throw new Error(`Unknown mode: ${modeId}`);
            }

            const seed = deps.rng.normalizeSeed(opts.seed);
            this.rng = new deps.rng.SeededRNG(seed);
            this._instanceSeq = 1;

            const isRandomTalentMode = mode.seasons === 1;
            let talentId = opts.talentId || null;
            const testReasons = [];
            if (opts.isDataCustomized) testReasons.push('カスタム設定');
            if (opts.forcedMissionId) testReasons.push('任意ミッション指定');

            if (isRandomTalentMode) {
                if (opts.forcedTalentId) {
                    talentId = opts.forcedTalentId;
                    testReasons.push('任意タレント指定');
                } else if (!talentId) {
                    const picked = this.rng.pick(this.bundle.talents);
                    talentId = picked ? picked.id : this.bundle.talents[0].id;
                }
            } else {
                if (!talentId) {
                    const picked = this.rng.pick(this.bundle.talents);
                    talentId = picked ? picked.id : this.bundle.talents[0].id;
                }
            }

            if (!this._getTalent(talentId)) {
                throw new Error(`Unknown talent: ${talentId}`);
            }

            this.state = {
                version: this.bundle.config.version,
                modeId,
                seed,
                rngState: this.rng.serialize(),
                isTestPlay: testReasons.length > 0,
                testReasons,
                phase: 'action', // 'action' | 'inter_season' | 'finished'
                currentSeason: 1,
                totalSeasons: mode.seasons,
                requiredWins: mode.requiredWins,
                turn: 0,
                maxTurns: mode.maxTurns,
                activeTalentId: talentId,
                ownedTalentIds: [talentId],
                masteryLevels: { [talentId]: 0 },
                activeMissionId: null,
                usedMissionIds: [],
                resources: createInitialResources(this.bundle.config),
                lastDeltas: { viewers: 0, subscribers: 0, funds: 0, energy: 0 },
                actionDeck: [],
                hand: [],
                actionDiscard: [],
                eventDeck: [],
                eventDiscard: [],
                seasonDeckInitialSize: 0,
                activeBuffs: [],
                lastTurnEvents: [],
                lastActionSummary: null,
                logs: [],
                resourceTimeline: [],
                stats: this._createEmptySeasonStats(),
                seasonRecords: [],
                finalSummary: null,
                instanceSeq: 1
            };

            this._setupSeason({
                forcedMissionId: opts.forcedMissionId || null,
                isFirstSeason: true
            });

            return this.getState();
        }

        _createEmptySeasonStats() {
            return {
                maxViewers: 0,
                actionsPlayed: [],
                eventsTriggered: [],
                totalBonusFundsSpent: 0,
                totalEnergySpent: 0,
                passesCount: 0
            };
        }

        _setupSeason(options) {
            const opts = options || {};
            const mode = this.bundle.config.modes[this.state.modeId];
            const inter = this.bundle.config.interSeason;

            // Reset resources per inter-season rules (or first season)
            const initialRes = createInitialResources(this.bundle.config);
            if (opts.isFirstSeason) {
                this.state.resources = initialRes;
            } else {
                ['viewers', 'subscribers', 'funds', 'energy'].forEach((k) => {
                    if (!inter || !inter.resetResources || inter.resetResources[k] !== false) {
                        this.state.resources[k] = initialRes[k];
                    }
                });
            }

            this.state.lastDeltas = { viewers: 0, subscribers: 0, funds: 0, energy: 0 };
            this.state.activeBuffs = [];
            this.state.lastTurnEvents = [];
            this.state.lastActionSummary = null;
            this.state.stats = this._createEmptySeasonStats();
            this.state.stats.maxViewers = this.state.resources.viewers;
            this.state.turn = 0;
            this.state.maxTurns = mode.maxTurns;
            this.state.phase = 'action';

            // Choose mission
            let mission = null;
            if (opts.forcedMissionId) {
                mission = this._getMission(opts.forcedMissionId);
            }
            if (!mission) {
                const unused = this.bundle.missions.filter(
                    (m) => !this.state.usedMissionIds.includes(m.id)
                );
                const pool = unused.length > 0 ? unused : this.bundle.missions;
                mission = this.rng.pick(pool);
            }
            this.state.activeMissionId = mission.id;
            if (!this.state.usedMissionIds.includes(mission.id)) {
                this.state.usedMissionIds.push(mission.id);
            }

            // Prepare & shuffle action deck
            const deckDef = this.bundle.decks[mode.deckKey] || this.bundle.decks.standard;
            const rawActionIds = buildDeckIds(deckDef);
            const shuffledActionIds = this.rng.shuffle(rawActionIds);
            this.state.actionDeck = shuffledActionIds.map((cardId) => ({
                uid: this._nextCardUid(),
                cardId
            }));
            this.state.seasonDeckInitialSize = this.state.actionDeck.length;
            this.state.hand = [];
            this.state.actionDiscard = [];

            // Prepare & shuffle event deck (18 cards default)
            const rawEventIds = this.bundle.eventCards.map((e) => e.id);
            this.state.eventDeck = this.rng.shuffle(rawEventIds);
            this.state.eventDiscard = [];

            const talentNames = this._formatOwnedTalentNames();
            this._addLog(
                'system',
                `シーズン${this.state.currentSeason}開始（タレント：${talentNames} / ミッション：${mission.name}）`
            );

            // Initial hand draw
            const initHandSize = Math.max(0, Number(mode.initialHandSize) || 3);
            this._drawActionCards(initHandSize, '初期手札');
            this._recordResourceSnapshot('開始');

            // Begin Turn 1 (Draw Phase)
            this._startNextTurn();
        }

        _drawActionCards(count, reasonLabel) {
            const drawnNames = [];
            for (let i = 0; i < count; i++) {
                if (this.state.actionDeck.length === 0) {
                    if (reasonLabel === 'ドローフェイズ') {
                        this._addLog('draw', '山札が0枚のためドローをスキップしました。');
                    }
                    break;
                }
                const cardInst = this.state.actionDeck.shift();
                this.state.hand.push(cardInst);
                const cardDef = this._getActionCard(cardInst.cardId);
                if (cardDef) drawnNames.push(cardDef.name);
            }
            if (drawnNames.length > 0) {
                this._addLog(
                    'draw',
                    `${reasonLabel}：${drawnNames.join('、')} を引いた（山札残り ${this.state.actionDeck.length}枚）`
                );
            }
            return drawnNames;
        }

        _startNextTurn() {
            this.state.turn += 1;
            const drawCount = Math.max(0, Number(this.bundle.config.rules.drawPerTurn) || 1);
            this._drawActionCards(drawCount, 'ドローフェイズ');
            this.state.rngState = this.rng.serialize();
            this.state.instanceSeq = this._instanceSeq;
        }

        _drawOneEventCard() {
            if (this.state.eventDeck.length === 0) {
                if (this.bundle.config.rules.recycleEventDiscard && this.state.eventDiscard.length > 0) {
                    this.state.eventDeck = this.rng.shuffle(this.state.eventDiscard);
                    this.state.eventDiscard = [];
                    this._addLog('system', 'イベント山札が空になったため、捨て札をシャッフルして再構成しました。');
                } else {
                    return null;
                }
            }
            const eventId = this.state.eventDeck.shift();
            if (!eventId) return null;
            this.state.eventDiscard.push(eventId);
            return this._getEventCard(eventId);
        }

        _processEvents(eventCount) {
            const deps = getDeps();
            const triggered = [];
            for (let i = 0; i < eventCount; i++) {
                const ev = this._drawOneEventCard();
                if (!ev) break;
                const outcome = deps.effects.computeEffectsOutcome(
                    this.state.resources,
                    ev.effects || [],
                    this.bundle.config
                );
                this.state.resources = Object.assign({}, outcome.after);
                if (this.state.resources.viewers > this.state.stats.maxViewers) {
                    this.state.stats.maxViewers = this.state.resources.viewers;
                }
                const record = {
                    turn: this.state.turn,
                    id: ev.id,
                    name: ev.name,
                    polarity: ev.polarity,
                    summary: ev.summary,
                    deltas: outcome.deltas,
                    effectText: deps.effects.formatEffectsSummary(ev.effects, this.bundle.config)
                };
                triggered.push(record);
                this.state.stats.eventsTriggered.push(record);
                this._addLog('event', `イベント発生：${ev.name}（${record.effectText}）`);

                if (this._isZeroEnergySeasonEnd()) {
                    break;
                }
            }
            this.state.lastTurnEvents = triggered;
            return triggered;
        }

        _isZeroEnergySeasonEnd() {
            const behavior =
                this.bundle.config.rules && this.bundle.config.rules.zeroEnergyBehavior;
            return (
                this.state &&
                this.state.resources.energy <= 0 &&
                (behavior === 'season_end' || behavior === 'game_over')
            );
        }

        _triggerZeroEnergySeasonEnd(beforeTurnResources, snapshotLabel) {
            const d = {};
            ['viewers', 'subscribers', 'funds', 'energy'].forEach((k) => {
                d[k] = this.state.resources[k] - beforeTurnResources[k];
            });
            this.state.lastDeltas = d;
            this._recordResourceSnapshot(snapshotLabel || `T${this.state.turn}枯渇`);
            this._addLog(
                'system',
                this.state.totalSeasons > 1
                    ? `エネルギーが0になったため、シーズン${this.state.currentSeason}を強制終了しました。`
                    : 'エネルギーが0になったため、ゲームを強制終了しました。'
            );
            this._finalizeSeason(false, 'energy_depleted');
        }

        _checkMission() {
            const mission = this._getMission(this.state.activeMissionId);
            return evaluateMissionStatus(this.state, mission, this.state.modeId, this.bundle.config);
        }

        _finalizeSeason(achieved, reason, options) {
            const opts = options || {};
            const remainingTurns = Math.max(0, this.state.maxTurns - this.state.turn);
            const scoreBreakdown = calculateSeasonScore(
                this.state.resources,
                achieved,
                remainingTurns,
                this.bundle.config
            );
            const talentNames = this._formatOwnedTalentNames();
            const mission = this._getMission(this.state.activeMissionId);

            const seasonRecord = {
                season: this.state.currentSeason,
                talentId: this.state.activeTalentId,
                ownedTalentIds: this.state.ownedTalentIds.slice(),
                talentName: talentNames,
                masteryLevel: this.state.masteryLevels[this.state.activeTalentId] || 0,
                masteryLevels: Object.assign({}, this.state.masteryLevels),
                missionId: this.state.activeMissionId,
                missionName: mission ? mission.name : '',
                achieved,
                endReason: reason,
                turnsUsed: this.state.turn,
                remainingTurns,
                finalResources: Object.assign({}, this.state.resources),
                maxViewers: this.state.stats.maxViewers,
                actionsPlayed: this.state.stats.actionsPlayed.slice(),
                eventsTriggered: this.state.stats.eventsTriggered.slice(),
                totalBonusFundsSpent: this.state.stats.totalBonusFundsSpent,
                totalEnergySpent: this.state.stats.totalEnergySpent,
                passesCount: this.state.stats.passesCount,
                score: scoreBreakdown
            };

            this.state.seasonRecords.push(seasonRecord);
            this._addLog(
                achieved ? 'victory' : 'system',
                achieved
                    ? `シーズン${this.state.currentSeason} ミッション達成！（スコア: ${scoreBreakdown.total}点）`
                    : reason === 'energy_depleted'
                    ? `シーズン${this.state.currentSeason} 終了：エネルギー枯渇（スコア: ${scoreBreakdown.total}点）`
                    : `シーズン${this.state.currentSeason} 終了：ミッション未達成（スコア: ${scoreBreakdown.total}点）`
            );

            const mode = this.bundle.config.modes[this.state.modeId];
            const wins = this.state.seasonRecords.filter((r) => r.achieved).length;
            const played = this.state.seasonRecords.length;
            const remainingSeasons = Math.max(0, this.state.totalSeasons - played);
            const isDecidedWin = wins >= mode.requiredWins;
            const isDecidedLoss = wins + remainingSeasons < mode.requiredWins;
            const isSeriesFinished =
                Boolean(opts.forceGameOver) ||
                this.state.currentSeason >= this.state.totalSeasons ||
                isDecidedWin ||
                isDecidedLoss;

            if (!isSeriesFinished) {
                this.state.phase = 'inter_season';
            } else {
                const singleSeasonDepleted =
                    this.state.totalSeasons === 1 && reason === 'energy_depleted';
                this._finalizeGame({
                    forcedGameOverReason:
                        opts.forceGameOver || singleSeasonDepleted ? reason : null,
                    decidedEarly: this.state.totalSeasons > 1 && played < this.state.totalSeasons
                });
            }

            this.state.rngState = this.rng.serialize();
            this.state.instanceSeq = this._instanceSeq;
        }

        _finalizeGame(options) {
            const opts = options || {};
            const mode = this.bundle.config.modes[this.state.modeId];
            const wins = this.state.seasonRecords.filter((r) => r.achieved).length;
            const playedSeasons = this.state.seasonRecords.length;
            const losses = playedSeasons - wins;
            const totalScore = this.state.seasonRecords.reduce((acc, r) => acc + r.score.total, 0);
            const forcedGameOverReason = opts.forcedGameOverReason || null;
            const overallVictory = forcedGameOverReason ? false : wins >= mode.requiredWins;
            const decidedEarly = Boolean(opts.decidedEarly);
            const lastSeason = this.state.seasonRecords[this.state.seasonRecords.length - 1];
            const maxViewersAll = this.state.seasonRecords.reduce(
                (m, r) => Math.max(m, r.maxViewers || 0),
                0
            );
            const totalBonusFundsSpent = this.state.seasonRecords.reduce(
                (acc, r) => acc + (r.totalBonusFundsSpent || 0),
                0
            );
            const totalEnergySpent = this.state.seasonRecords.reduce(
                (acc, r) => acc + (r.totalEnergySpent || 0),
                0
            );

            this.state.phase = 'finished';
            this.state.finalSummary = {
                version: this.state.version,
                modeId: this.state.modeId,
                modeName: mode.name,
                modeFullName: mode.fullName,
                seed: this.state.seed,
                isTestPlay: this.state.isTestPlay,
                testReasons: this.state.testReasons.slice(),
                talentName: lastSeason ? lastSeason.talentName : '',
                missionName:
                    this.state.totalSeasons > 1
                        ? `${wins}勝${losses}敗（全${playedSeasons}シーズン実施）`
                        : lastSeason
                        ? lastSeason.missionName
                        : '',
                wins,
                losses,
                playedSeasons,
                totalSeasons: this.state.totalSeasons,
                requiredWins: mode.requiredWins,
                decidedEarly,
                victory: overallVictory,
                forcedGameOverReason,
                totalScore,
                finalResources: lastSeason ? Object.assign({}, lastSeason.finalResources) : Object.assign({}, this.state.resources),
                maxViewers: maxViewersAll,
                totalBonusFundsSpent,
                totalEnergySpent,
                seasonSummaries: this.state.seasonRecords
            };
        }

        playActionCard(handUid, useBonus) {
            if (this.isBusy) {
                return { ok: false, error: '処理中です。' };
            }
            if (!this.state || this.state.phase !== 'action') {
                return { ok: false, error: '現在はアクションを実行できません。' };
            }

            this.isBusy = true;
            try {
                const deps = getDeps();
                const handIdx = this.state.hand.findIndex((h) => h.uid === handUid);
                if (handIdx < 0) {
                    return { ok: false, error: '指定されたカードが手札に見つかりません。' };
                }

                const cardInst = this.state.hand[handIdx];
                const cardDef = this._getActionCard(cardInst.cardId);
                if (!cardDef) {
                    return { ok: false, error: 'カードデータが見つかりません。' };
                }

                const preview = deps.effects.previewActionCard(
                    this.state,
                    cardDef,
                    Boolean(useBonus),
                    this.bundle
                );
                if (!preview.playability.canPlay) {
                    return { ok: false, error: preview.playability.reason };
                }

                const beforeTurnResources = Object.assign({}, this.state.resources);

                // Remove from hand and move to discard
                this.state.hand.splice(handIdx, 1);
                this.state.actionDiscard.push(cardInst);

                // Consume next_matching_action buffs (in descending index order)
                const toConsume = preview.consumedBuffIndices.slice().sort((a, b) => b - a);
                toConsume.forEach((idx) => {
                    this.state.activeBuffs.splice(idx, 1);
                });

                // Apply outcome
                this.state.resources = Object.assign({}, preview.outcome.after);
                if (this.state.resources.viewers > this.state.stats.maxViewers) {
                    this.state.stats.maxViewers = this.state.resources.viewers;
                }

                // Add new buffs
                preview.outcome.addedBuffs.forEach((b) => {
                    this.state.activeBuffs.push(b);
                });

                // Stats
                this.state.stats.totalEnergySpent += preview.playability.effectiveEnergyCost;
                this.state.stats.totalBonusFundsSpent += preview.playability.bonusFundCost;
                const actionRec = {
                    turn: this.state.turn,
                    id: cardDef.id,
                    name: cardDef.name,
                    usedBonus: Boolean(useBonus),
                    energySpent: preview.playability.effectiveEnergyCost,
                    bonusFundSpent: preview.playability.bonusFundCost,
                    deltas: preview.outcome.deltas
                };
                this.state.stats.actionsPlayed.push(actionRec);
                this.state.lastActionSummary = actionRec;

                const bonusTag = useBonus ? `（追加経費 ${preview.playability.bonusFundCost}円）` : '';
                this._addLog(
                    'action',
                    `アクション：${cardDef.name}${bonusTag}` +
                        (preview.talentAppliedLabel ? ` [${preview.talentAppliedLabel}]` : '')
                );

                // Check immediate season end if energy hits 0 right after action
                if (this._isZeroEnergySeasonEnd()) {
                    this.state.lastTurnEvents = [];
                    this._triggerZeroEnergySeasonEnd(beforeTurnResources, `T${this.state.turn}枯渇`);
                    return { ok: true, state: this.getState() };
                }

                // Additional draw from action effects (e.g. 配信分析)
                if (preview.outcome.drawCards > 0) {
                    this._drawActionCards(preview.outcome.drawCards, 'カード効果');
                }

                this._finishTurnAfterAction(beforeTurnResources, preview.outcome.extraEvents);
                return { ok: true, state: this.getState() };
            } finally {
                this.isBusy = false;
            }
        }

        hasPlayableActionCard() {
            if (!this.state || this.state.phase !== 'action') return false;
            const deps = getDeps();
            return this.state.hand.some((inst) => {
                const def = this._getActionCard(inst.cardId);
                if (!def) return false;
                return deps.effects.evaluateCardPlayability(this.state, def, false, this.bundle).canPlay;
            });
        }

        forfeitSeasonUnableToAct() {
            if (this.isBusy) {
                return { ok: false, error: '処理中です。' };
            }
            if (!this.state || this.state.phase !== 'action') {
                return { ok: false, error: '現在は終了できません。' };
            }
            if (this.hasPlayableActionCard()) {
                return { ok: false, error: '使用可能なアクションカードが手札にあります。' };
            }
            this.isBusy = true;
            try {
                this._addLog('system', '使用できるアクションカードがないため、活動継続不可としてシーズンを終了しました。');
                this._finalizeSeason(false, 'no_playable_cards');
                return { ok: true, state: this.getState() };
            } finally {
                this.isBusy = false;
            }
        }

        passTurn() {
            if (this.isBusy) {
                return { ok: false, error: '処理中です。' };
            }
            if (!this.state || this.state.phase !== 'action') {
                return { ok: false, error: '現在はパスできません。' };
            }
            if (!this.bundle.config.rules || this.bundle.config.rules.allowPass !== true) {
                return { ok: false, error: '現在のルールではパスは廃止されています。手札からカードを使用してください。' };
            }

            this.isBusy = true;
            try {
                const beforeTurnResources = Object.assign({}, this.state.resources);
                this.state.stats.passesCount += 1;
                this.state.lastActionSummary = {
                    turn: this.state.turn,
                    id: 'pass',
                    name: 'パス（様子見）',
                    usedBonus: false,
                    energySpent: 0,
                    bonusFundSpent: 0,
                    deltas: { viewers: 0, subscribers: 0, funds: 0, energy: 0 }
                };
                this._addLog('action', 'アクション：パス（カードを使用せずイベントへ）');

                this._finishTurnAfterAction(beforeTurnResources, 0);
                return { ok: true, state: this.getState() };
            } finally {
                this.isBusy = false;
            }
        }

        _finishTurnAfterAction(beforeTurnResources, extraEvents) {
            const timing = this.bundle.config.rules.missionCheckTiming || 'after_event';
            const computeTurnDeltas = () => {
                const d = {};
                ['viewers', 'subscribers', 'funds', 'energy'].forEach((k) => {
                    d[k] = this.state.resources[k] - beforeTurnResources[k];
                });
                this.state.lastDeltas = d;
            };

            if (timing === 'after_action_or_event') {
                const midStatus = this._checkMission();
                if (midStatus.achieved) {
                    this.state.lastTurnEvents = [];
                    computeTurnDeltas();
                    this._recordResourceSnapshot(`T${this.state.turn}達成`);
                    this._finalizeSeason(true, 'mission_cleared_before_event');
                    return;
                }
            }

            const baseEvents = Math.max(0, Number(this.bundle.config.rules.eventsPerTurn) || 1);
            this._processEvents(baseEvents + (extraEvents || 0));

            if (this._isZeroEnergySeasonEnd()) {
                this._triggerZeroEnergySeasonEnd(beforeTurnResources, `T${this.state.turn}枯渇`);
                return;
            }

            computeTurnDeltas();
            this._recordResourceSnapshot(`T${this.state.turn}`);

            const endStatus = this._checkMission();
            if (endStatus.achieved) {
                this._finalizeSeason(true, 'mission_cleared');
                return;
            }

            if (this.state.turn >= this.state.maxTurns) {
                this._finalizeSeason(false, 'max_turns_reached');
                return;
            }

            this._startNextTurn();
        }

        /* 3-Season Inter-season Action: continue / mastery / pioneer */
        proceedInterSeason(choice) {
            if (!this.state || this.state.phase !== 'inter_season') {
                return { ok: false, error: '現在はシーズン間選択のタイミングではありません。' };
            }

            const type = choice && choice.type;
            if (!['continue', 'mastery', 'pioneer'].includes(type)) {
                return { ok: false, error: '無効な選択です。' };
            }

            if (type === 'continue') {
                this._addLog('inter_season', `シーズン間選択「継続」：${this._formatOwnedTalentNames()} で次シーズンへ`);
            } else if (type === 'mastery') {
                const tid =
                    choice.targetTalentId && this.state.ownedTalentIds.includes(choice.targetTalentId)
                        ? choice.targetTalentId
                        : this.state.activeTalentId;
                this.state.masteryLevels[tid] = (this.state.masteryLevels[tid] || 0) + 1;
                const targetTalent = this._getTalent(tid);
                this._addLog(
                    'inter_season',
                    `シーズン間選択「熟達」：${targetTalent.name} が熟達Lv.${this.state.masteryLevels[tid]} に強化された`
                );
            } else if (type === 'pioneer') {
                const unlockId = choice.unlockTalentId;
                if (!unlockId || !this._getTalent(unlockId)) {
                    return { ok: false, error: '開拓して追加するタレントを選択してください。' };
                }
                if (this.state.ownedTalentIds.includes(unlockId)) {
                    return { ok: false, error: 'すでに所持しているタレントです。' };
                }
                this.state.ownedTalentIds.push(unlockId);
                if (this.state.masteryLevels[unlockId] === undefined) {
                    this.state.masteryLevels[unlockId] = 0;
                }
                const unlocked = this._getTalent(unlockId);
                this._addLog(
                    'inter_season',
                    `シーズン間選択「開拓」：${unlocked.name} を追加（有効タレント：${this._formatOwnedTalentNames()}）`
                );
            }

            this.state.currentSeason += 1;
            this._setupSeason({
                forcedMissionId: choice.forcedMissionId || null,
                isFirstSeason: false
            });
            return { ok: true, state: this.getState() };
        }

        /* Developer live interventions (marks run as test play) */
        _markTestIntervention(reason) {
            if (!this.state) return;
            this.state.isTestPlay = true;
            if (!this.state.testReasons.includes(reason)) {
                this.state.testReasons.push(reason);
            }
        }

        devAddCardToHand(cardId) {
            if (!this.state || this.state.phase !== 'action') return { ok: false, error: 'アクションフェイズ中のみ実行可能です。' };
            const def = this._getActionCard(cardId);
            if (!def) return { ok: false, error: 'カードが見つかりません。' };
            this.state.hand.push({ uid: this._nextCardUid(), cardId: def.id });
            this._markTestIntervention('開発者介入(手札追加)');
            this._addLog('dev', `[DEV] 手札に「${def.name}」を追加しました。`);
            return { ok: true, state: this.getState() };
        }

        devTriggerEvent(eventId) {
            if (!this.state || this.state.phase !== 'action') return { ok: false, error: 'アクションフェイズ中のみ実行可能です。' };
            const ev = this._getEventCard(eventId);
            if (!ev) return { ok: false, error: 'イベントが見つかりません。' };
            const deps = getDeps();
            const outcome = deps.effects.computeEffectsOutcome(
                this.state.resources,
                ev.effects || [],
                this.bundle.config
            );
            this.state.resources = Object.assign({}, outcome.after);
            this.state.lastDeltas = outcome.deltas;
            if (this.state.resources.viewers > this.state.stats.maxViewers) {
                this.state.stats.maxViewers = this.state.resources.viewers;
            }
            const record = {
                turn: this.state.turn,
                id: ev.id,
                name: ev.name,
                polarity: ev.polarity,
                summary: ev.summary,
                deltas: outcome.deltas,
                effectText: deps.effects.formatEffectsSummary(ev.effects, this.bundle.config)
            };
            this.state.lastTurnEvents = [record];
            this.state.stats.eventsTriggered.push(record);
            this._markTestIntervention('開発者介入(任意イベント)');
            this._addLog('dev', `[DEV] イベント「${ev.name}」を強制発生させました（${record.effectText}）。`);
            if (this._isZeroEnergySeasonEnd()) {
                this._triggerZeroEnergySeasonEnd(outcome.before, `T${this.state.turn}枯渇`);
            }
            return { ok: true, state: this.getState() };
        }

        devSetResources(partialResources) {
            if (!this.state) return { ok: false, error: 'ゲームが開始されていません。' };
            const deps = getDeps();
            ['viewers', 'subscribers', 'funds', 'energy'].forEach((k) => {
                if (partialResources[k] !== undefined && partialResources[k] !== '') {
                    const num = Number(partialResources[k]);
                    if (Number.isFinite(num)) {
                        this.state.resources[k] = deps.effects.clampResource(k, num, this.bundle.config);
                    }
                }
            });
            if (this.state.resources.viewers > this.state.stats.maxViewers) {
                this.state.stats.maxViewers = this.state.resources.viewers;
            }
            this._markTestIntervention('開発者介入(リソース編集)');
            this._addLog(
                'dev',
                `[DEV] リソースを変更（同接:${this.state.resources.viewers} / 登録者:${this.state.resources.subscribers} / 資金:${this.state.resources.funds} / EN:${this.state.resources.energy}）`
            );
            return { ok: true, state: this.getState() };
        }

        getMissionStatus() {
            if (!this.state) return { achieved: false, conditions: [] };
            return this._checkMission();
        }

        getState() {
            const deps = getDeps();
            return this.state ? deps.deepClone(this.state) : null;
        }

        serialize() {
            if (!this.state) return null;
            this.state.rngState = this.rng ? this.rng.serialize() : this.state.rngState;
            this.state.instanceSeq = this._instanceSeq;
            const deps = getDeps();
            return {
                bundle: deps.deepClone(this.bundle),
                state: deps.deepClone(this.state)
            };
        }

        static restore(serialized) {
            const deps = getDeps();
            if (!serialized || !serialized.bundle || !serialized.state) {
                throw new Error('Invalid saved game payload');
            }
            const engine = new GameEngine(serialized.bundle);
            engine.state = deps.deepClone(serialized.state);
            engine.rng = deps.rng.SeededRNG.fromSerialized(engine.state.rngState);
            engine._instanceSeq = Number(engine.state.instanceSeq) || 100;
            return engine;
        }

        formatShareText() {
            if (!this.state || !this.state.finalSummary) return '';
            const fs = this.state.finalSummary;
            const res = fs.finalResources;
            const resultLabel =
                fs.forcedGameOverReason === 'energy_depleted'
                    ? '強制終了（エネルギー枯渇）'
                    : fs.totalSeasons > 1
                    ? fs.victory
                        ? `総合勝利（${fs.wins}勝${fs.losses ?? (fs.playedSeasons - fs.wins)}敗${fs.decidedEarly ? '・BO3決着' : ''}）`
                        : `総合未達成（${fs.wins}勝${fs.losses ?? (fs.playedSeasons - fs.wins)}敗${fs.decidedEarly ? '・BO3決着' : ''}）`
                    : fs.victory
                    ? 'ミッション達成'
                    : 'ミッション未達成';

            const lines = [
                '目標達成まで配信中!',
                `モード：${fs.modeName}${fs.isTestPlay ? '（テスト設定）' : ''}`,
                `タレント：${fs.talentName}`,
                `ミッション：${fs.missionName}`,
                `結果：${resultLabel}`,
                `スコア：${fs.totalScore}`,
                `最終同接数：${res.viewers}人`,
                `登録者数：${res.subscribers}人`,
                `活動資金：${res.funds}円`,
                `エネルギー：${res.energy}`,
                `シード：${fs.seed}`,
                `バージョン：${fs.version}`
            ];
            return lines.join('\n');
        }

        exportPlayDataJson() {
            if (!this.state) return '{}';
            return JSON.stringify(
                {
                    format: 'streaming-until-the-goal-playlog',
                    exportedAt: new Date().toISOString(),
                    version: this.state.version,
                    modeId: this.state.modeId,
                    seed: this.state.seed,
                    isTestPlay: this.state.isTestPlay,
                    testReasons: this.state.testReasons,
                    finalSummary: this.state.finalSummary,
                    resourceTimeline: this.state.resourceTimeline,
                    logs: this.state.logs
                },
                null,
                2
            );
        }
    }

    const exported = {
        GameEngine,
        buildDeckIds,
        evaluateMissionStatus,
        calculateSeasonScore
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        global.STG = global.STG || {};
        global.STG.engine = exported;
    }
})(typeof window !== 'undefined' ? window : globalThis);
