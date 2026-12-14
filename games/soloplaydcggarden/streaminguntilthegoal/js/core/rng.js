(function (global) {
    'use strict';

    /**
     * Deterministic seeded PRNG (Mulberry32 + FNV-1a seed hashing)
     * Supports serialization of internal state for mid-game save/resume.
     */
    function hashSeed(seedInput) {
        const str = String(seedInput === undefined || seedInput === null ? '' : seedInput).trim();
        let h = 2166136261 >>> 0;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return (h >>> 0) || 1;
    }

    function normalizeSeed(seedInput) {
        if (seedInput === undefined || seedInput === null || String(seedInput).trim() === '') {
            return String(Math.floor(100000 + Math.random() * 900000));
        }
        return String(seedInput).trim();
    }

    class SeededRNG {
        constructor(seedInput, internalState) {
            this.seed = normalizeSeed(seedInput);
            if (typeof internalState === 'number' && Number.isFinite(internalState)) {
                this.state = internalState >>> 0;
            } else if (/^\d+$/.test(this.seed)) {
                const numeric = Number(this.seed) >>> 0;
                this.state = numeric || 1;
            } else {
                this.state = hashSeed(this.seed);
            }
        }

        next() {
            let t = (this.state += 0x6D2B79F5);
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        }

        nextInt(maxExclusive) {
            if (maxExclusive <= 0) return 0;
            return Math.floor(this.next() * maxExclusive);
        }

        shuffle(list) {
            const arr = list.slice();
            for (let i = arr.length - 1; i > 0; i--) {
                const j = this.nextInt(i + 1);
                const tmp = arr[i];
                arr[i] = arr[j];
                arr[j] = tmp;
            }
            return arr;
        }

        pick(list) {
            if (!Array.isArray(list) || list.length === 0) return null;
            return list[this.nextInt(list.length)];
        }

        serialize() {
            return {
                seed: this.seed,
                state: this.state >>> 0
            };
        }

        static fromSerialized(data) {
            if (!data || typeof data !== 'object') {
                return new SeededRNG();
            }
            return new SeededRNG(data.seed, data.state);
        }
    }

    const exported = { SeededRNG, normalizeSeed, hashSeed };
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        global.STG = global.STG || {};
        global.STG.rng = exported;
    }
})(typeof window !== 'undefined' ? window : globalThis);
