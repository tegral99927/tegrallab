(function (root) {
  'use strict';

  function hashSeed(seedInput) {
    const str = String(seedInput == null ? '' : seedInput);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h === 0 ? 0x9e3779b9 : h;
  }

  class SeededRNG {
    constructor(seed, internalState) {
      this.seed = String(seed == null || seed === '' ? SeededRNG.generateSeed() : seed);
      this.state = typeof internalState === 'number' ? (internalState >>> 0) : hashSeed(this.seed);
    }

    static generateSeed() {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let out = 'EC-';
      for (let i = 0; i < 6; i++) {
        out += chars[Math.floor(Math.random() * chars.length)];
      }
      return out;
    }

    next() {
      let t = (this.state += 0x6d2b79f5) >>> 0;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    range(min, max) {
      return min + this.next() * (max - min);
    }

    int(min, maxInclusive) {
      return Math.floor(this.range(min, maxInclusive + 1));
    }

    chance(prob) {
      return this.next() < prob;
    }

    pick(arr) {
      if (!arr || arr.length === 0) return null;
      return arr[Math.floor(this.next() * arr.length)];
    }

    pickWeighted(items, weightFn) {
      if (!items || items.length === 0) return null;
      let total = 0;
      const weights = items.map((item) => {
        const w = Math.max(0, Number(weightFn(item)) || 0);
        total += w;
        return w;
      });
      if (total <= 0) return items[0];
      let roll = this.next() * total;
      for (let i = 0; i < items.length; i++) {
        roll -= weights[i];
        if (roll <= 0) return items[i];
      }
      return items[items.length - 1];
    }

    shuffle(arr) {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    }

    serialize() {
      return { seed: this.seed, state: this.state };
    }

    static deserialize(obj) {
      if (!obj) return new SeededRNG();
      return new SeededRNG(obj.seed, obj.state);
    }
  }

  const exported = { SeededRNG, hashSeed };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.rng = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
