import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const bundle = {
    actionCards: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/action-cards.json'), 'utf8')),
    eventCards: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/event-cards.json'), 'utf8')),
    talents: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/talents.json'), 'utf8')),
    missions: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/missions.json'), 'utf8')),
    decks: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/decks.json'), 'utf8')),
    config: JSON.parse(fs.readFileSync(path.join(rootDir, 'data/config.json'), 'utf8'))
};

const output = `(function (global) {
    'use strict';
    const data = ${JSON.stringify(bundle, null, 2)};
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = data;
    } else {
        global.STG = global.STG || {};
        global.STG.defaultData = data;
    }
})(typeof window !== 'undefined' ? window : globalThis);
`;

const targetPath = path.join(rootDir, 'js/data/default-data.js');
fs.mkdirSync(path.dirname(targetPath), { recursive: true });
fs.writeFileSync(targetPath, output, 'utf8');
console.log(`Synced ${targetPath}`);
