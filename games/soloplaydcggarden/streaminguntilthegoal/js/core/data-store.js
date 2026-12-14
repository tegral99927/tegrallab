(function (global) {
    'use strict';

    const STORAGE_KEYS = {
        CUSTOM_BUNDLE: 'stg_v1_custom_bundle',
        SAVED_GAME: 'stg_v1_saved_game',
        HISTORY: 'stg_v1_history',
        HIGHSCORES: 'stg_v1_highscores',
        BOARD_THEME: 'stg_v1_board_theme'
    };

    const DEFAULT_BOARD_THEME = {
        themeVersion: 1,
        playmatDataUrl: null,
        sleeveDataUrl: null,
        playmatDim: 48,
        playmatFit: 'cover',
        sleeveFit: 'cover'
    };

    const MAX_HISTORY_ENTRIES = 60;
    const SAVE_FORMAT_VERSION = 1;

    function deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    function getStorage() {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                return window.localStorage;
            }
        } catch (e) {
            return null;
        }
        return null;
    }

    function getValidator() {
        if (typeof module !== 'undefined' && module.exports) {
            return require('./validator');
        }
        return global.STG && global.STG.validator;
    }

    function getFallbackBundle() {
        if (typeof module !== 'undefined' && module.exports) {
            return require('../data/default-data');
        }
        return global.STG && global.STG.defaultData;
    }

    async function fetchJsonFiles(basePath) {
        if (typeof fetch !== 'function') return null;
        const files = {
            actionCards: `${basePath}/action-cards.json`,
            eventCards: `${basePath}/event-cards.json`,
            talents: `${basePath}/talents.json`,
            missions: `${basePath}/missions.json`,
            decks: `${basePath}/decks.json`,
            config: `${basePath}/config.json`
        };
        try {
            const entries = await Promise.all(
                Object.entries(files).map(async ([key, url]) => {
                    const res = await fetch(url, { cache: 'no-store' });
                    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
                    return [key, await res.json()];
                })
            );
            const bundle = {};
            entries.forEach(([k, v]) => {
                bundle[k] = v;
            });
            const validator = getValidator();
            if (validator) {
                const result = validator.validateGameBundle(bundle);
                if (!result.valid) {
                    console.warn('JSON bundle validation failed, falling back:', result.errors);
                    return null;
                }
            }
            return bundle;
        } catch (err) {
            return null;
        }
    }

    class DataStore {
        constructor(initialBundle) {
            this.baseBundle = deepClone(initialBundle || getFallbackBundle());
            this.activeBundle = deepClone(this.baseBundle);
            this.devOptions = {
                defaultSeed: ''
            };
            this.loadedFromJson = false;
        }

        async init(dataDir) {
            const fetched = await fetchJsonFiles(dataDir || './data');
            if (fetched) {
                this.baseBundle = deepClone(fetched);
                this.loadedFromJson = true;
            }
            this.loadCustomFromStorage();
            return this.activeBundle;
        }

        getBaseBundle() {
            return deepClone(this.baseBundle);
        }

        getActiveBundle() {
            return deepClone(this.activeBundle);
        }

        getDevOptions() {
            return deepClone(this.devOptions);
        }

        isDataCustomized() {
            return JSON.stringify(this.activeBundle) !== JSON.stringify(this.baseBundle);
        }

        loadCustomFromStorage() {
            const storage = getStorage();
            if (!storage) return false;
            try {
                const raw = storage.getItem(STORAGE_KEYS.CUSTOM_BUNDLE);
                if (!raw) {
                    this.activeBundle = deepClone(this.baseBundle);
                    return false;
                }
                const parsed = JSON.parse(raw);
                if (!parsed || parsed.schemaVersion !== this.baseBundle.config.dataSchemaVersion) {
                    return false;
                }
                const validator = getValidator();
                if (validator && parsed.bundle) {
                    const check = validator.validateGameBundle(parsed.bundle);
                    if (!check.valid) {
                        console.warn('Stored custom bundle invalid, ignoring:', check.errors);
                        return false;
                    }
                }
                if (parsed.bundle) {
                    this.activeBundle = deepClone(parsed.bundle);
                }
                if (parsed.devOptions && typeof parsed.devOptions === 'object') {
                    this.devOptions = Object.assign({ defaultSeed: '' }, parsed.devOptions);
                }
                return true;
            } catch (e) {
                console.warn('Failed to parse custom bundle from storage:', e);
                return false;
            }
        }

        saveCustomBundle(nextBundle, nextDevOptions) {
            const validator = getValidator();
            if (validator) {
                const check = validator.validateGameBundle(nextBundle);
                if (!check.valid) {
                    return { ok: false, errors: check.errors };
                }
            }
            this.activeBundle = deepClone(nextBundle);
            if (nextDevOptions && typeof nextDevOptions === 'object') {
                this.devOptions = Object.assign({ defaultSeed: '' }, nextDevOptions);
            }
            const storage = getStorage();
            if (storage) {
                try {
                    const payload = {
                        schemaVersion: this.baseBundle.config.dataSchemaVersion,
                        appVersion: this.baseBundle.config.version,
                        updatedAt: new Date().toISOString(),
                        bundle: this.activeBundle,
                        devOptions: this.devOptions
                    };
                    storage.setItem(STORAGE_KEYS.CUSTOM_BUNDLE, JSON.stringify(payload));
                } catch (e) {
                    return { ok: false, errors: ['localStorageへの保存に失敗しました。容量を確認してください。'] };
                }
            }
            return { ok: true, errors: [] };
        }

        resetToDefault() {
            this.activeBundle = deepClone(this.baseBundle);
            this.devOptions = { defaultSeed: '' };
            const storage = getStorage();
            if (storage) {
                storage.removeItem(STORAGE_KEYS.CUSTOM_BUNDLE);
            }
            return this.getActiveBundle();
        }

        exportBundleJson() {
            return JSON.stringify(
                {
                    format: 'streaming-until-the-goal-bundle',
                    schemaVersion: this.activeBundle.config.dataSchemaVersion,
                    appVersion: this.activeBundle.config.version,
                    exportedAt: new Date().toISOString(),
                    bundle: this.activeBundle
                },
                null,
                2
            );
        }

        importBundleJson(jsonText) {
            let parsed;
            try {
                parsed = JSON.parse(jsonText);
            } catch (e) {
                return { ok: false, errors: ['JSONの構文が正しくありません。'] };
            }
            const candidate = parsed && parsed.bundle ? parsed.bundle : parsed;
            return this.saveCustomBundle(candidate, this.devOptions);
        }

        /* Mid-game Save / Load */
        saveGameState(serializedState) {
            const storage = getStorage();
            if (!storage) return false;
            try {
                const payload = {
                    saveVersion: SAVE_FORMAT_VERSION,
                    appVersion: this.activeBundle.config.version,
                    savedAt: new Date().toISOString(),
                    state: serializedState
                };
                storage.setItem(STORAGE_KEYS.SAVED_GAME, JSON.stringify(payload));
                return true;
            } catch (e) {
                console.warn('Failed to save game state:', e);
                return false;
            }
        }

        loadSavedGameState() {
            const storage = getStorage();
            if (!storage) return null;
            try {
                const raw = storage.getItem(STORAGE_KEYS.SAVED_GAME);
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                if (!parsed || parsed.saveVersion !== SAVE_FORMAT_VERSION || !parsed.state) {
                    return null;
                }
                return parsed;
            } catch (e) {
                return null;
            }
        }

        clearSavedGameState() {
            const storage = getStorage();
            if (storage) {
                storage.removeItem(STORAGE_KEYS.SAVED_GAME);
            }
        }

        /* Play History & Mode-separated High Scores */
        getHistory() {
            const storage = getStorage();
            if (!storage) return [];
            try {
                const raw = storage.getItem(STORAGE_KEYS.HISTORY);
                const parsed = raw ? JSON.parse(raw) : [];
                return Array.isArray(parsed) ? parsed : [];
            } catch (e) {
                return [];
            }
        }

        getHighScores() {
            const storage = getStorage();
            const defaults = { quick: null, standard: null, three_season: null };
            if (!storage) return defaults;
            try {
                const raw = storage.getItem(STORAGE_KEYS.HIGHSCORES);
                const parsed = raw ? JSON.parse(raw) : {};
                return Object.assign(defaults, parsed && typeof parsed === 'object' ? parsed : {});
            } catch (e) {
                return defaults;
            }
        }

        recordPlayResult(summary) {
            const storage = getStorage();
            if (!storage || !summary) return { isNewHighScore: false };

            const entry = {
                id: `run_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
                playedAt: new Date().toISOString(),
                version: summary.version,
                modeId: summary.modeId,
                modeName: summary.modeName,
                talentName: summary.talentName,
                missionName: summary.missionName,
                victory: Boolean(summary.victory),
                totalScore: Number(summary.totalScore) || 0,
                seed: summary.seed,
                isTestPlay: Boolean(summary.isTestPlay),
                testReasons: Array.isArray(summary.testReasons) ? summary.testReasons : [],
                finalResources: summary.finalResources,
                maxViewers: summary.maxViewers,
                seasonSummaries: summary.seasonSummaries || []
            };

            const history = this.getHistory();
            history.unshift(entry);
            if (history.length > MAX_HISTORY_ENTRIES) {
                history.length = MAX_HISTORY_ENTRIES;
            }
            try {
                storage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
            } catch (e) {
                console.warn('Failed to save history:', e);
            }

            let isNewHighScore = false;
            if (!entry.isTestPlay) {
                const highScores = this.getHighScores();
                const current = highScores[entry.modeId];
                if (!current || entry.totalScore > current.totalScore) {
                    highScores[entry.modeId] = {
                        totalScore: entry.totalScore,
                        victory: entry.victory,
                        talentName: entry.talentName,
                        missionName: entry.missionName,
                        seed: entry.seed,
                        playedAt: entry.playedAt,
                        version: entry.version
                    };
                    isNewHighScore = true;
                    try {
                        storage.setItem(STORAGE_KEYS.HIGHSCORES, JSON.stringify(highScores));
                    } catch (e) {
                        console.warn('Failed to save highscores:', e);
                    }
                }
            }

            return { isNewHighScore, entry };
        }

        clearHistory() {
            const storage = getStorage();
            if (storage) {
                storage.removeItem(STORAGE_KEYS.HISTORY);
                storage.removeItem(STORAGE_KEYS.HIGHSCORES);
            }
        }

        /* Board Theme (Playmat & Card Sleeve - Stored strictly in localStorage) */
        getBoardTheme() {
            const storage = getStorage();
            if (!storage) return deepClone(DEFAULT_BOARD_THEME);
            try {
                const raw = storage.getItem(STORAGE_KEYS.BOARD_THEME);
                if (!raw) return deepClone(DEFAULT_BOARD_THEME);
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== 'object') {
                    return deepClone(DEFAULT_BOARD_THEME);
                }
                return {
                    themeVersion: 1,
                    playmatDataUrl:
                        typeof parsed.playmatDataUrl === 'string' && parsed.playmatDataUrl.startsWith('data:image/')
                            ? parsed.playmatDataUrl
                            : null,
                    sleeveDataUrl:
                        typeof parsed.sleeveDataUrl === 'string' && parsed.sleeveDataUrl.startsWith('data:image/')
                            ? parsed.sleeveDataUrl
                            : null,
                    playmatDim:
                        typeof parsed.playmatDim === 'number' && Number.isFinite(parsed.playmatDim)
                            ? Math.max(0, Math.min(85, Math.round(parsed.playmatDim)))
                            : DEFAULT_BOARD_THEME.playmatDim,
                    playmatFit: parsed.playmatFit === 'contain' ? 'contain' : 'cover',
                    sleeveFit: parsed.sleeveFit === 'contain' ? 'contain' : 'cover'
                };
            } catch (e) {
                return deepClone(DEFAULT_BOARD_THEME);
            }
        }

        saveBoardTheme(partial) {
            const next = Object.assign(this.getBoardTheme(), partial || {});
            next.themeVersion = 1;
            const storage = getStorage();
            if (!storage) {
                return { ok: false, error: 'この環境では localStorage を利用できません。', theme: next };
            }
            try {
                storage.setItem(STORAGE_KEYS.BOARD_THEME, JSON.stringify(next));
                return { ok: true, error: '', theme: next };
            } catch (e) {
                return {
                    ok: false,
                    error: 'localStorage の保存容量上限を超えました。より小さい画像をお試しください。',
                    theme: this.getBoardTheme()
                };
            }
        }

        resetBoardTheme(target) {
            const cur = this.getBoardTheme();
            if (target === 'playmat') {
                return this.saveBoardTheme({
                    playmatDataUrl: null,
                    playmatDim: DEFAULT_BOARD_THEME.playmatDim,
                    playmatFit: DEFAULT_BOARD_THEME.playmatFit
                });
            }
            if (target === 'sleeve') {
                return this.saveBoardTheme({
                    sleeveDataUrl: null,
                    sleeveFit: DEFAULT_BOARD_THEME.sleeveFit
                });
            }
            const storage = getStorage();
            if (storage) {
                storage.removeItem(STORAGE_KEYS.BOARD_THEME);
            }
            return { ok: true, error: '', theme: deepClone(DEFAULT_BOARD_THEME) };
        }
    }

    const exported = {
        DataStore,
        STORAGE_KEYS,
        DEFAULT_BOARD_THEME,
        SAVE_FORMAT_VERSION,
        deepClone
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        global.STG = global.STG || {};
        global.STG.dataStore = exported;
    }
})(typeof window !== 'undefined' ? window : globalThis);
