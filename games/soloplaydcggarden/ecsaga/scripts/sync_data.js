const fs = require('fs');
const path = require('path');

const baseDir = path.resolve(__dirname, '..');
const dataDir = path.join(baseDir, 'data');
const outFile = path.join(baseDir, 'js', 'data', 'embedded_data.js');

const config = JSON.parse(fs.readFileSync(path.join(dataDir, 'config.json'), 'utf8'));
const cards = JSON.parse(fs.readFileSync(path.join(dataDir, 'cards.json'), 'utf8'));
const products = JSON.parse(fs.readFileSync(path.join(dataDir, 'products.json'), 'utf8'));
const events = JSON.parse(fs.readFileSync(path.join(dataDir, 'events.json'), 'utf8'));
const i18n = JSON.parse(fs.readFileSync(path.join(dataDir, 'i18n.json'), 'utf8'));

const payload = { config, cards, products, events, i18n };

const output = `// Auto-generated from data/*.json via scripts/sync_data.js\n(function (root) {\n  const data = ${JSON.stringify(payload, null, 2)};\n  if (typeof module !== 'undefined' && module.exports) {\n    module.exports = data;\n  }\n  root.ECSAGA_DATA = data;\n})(typeof globalThis !== 'undefined' ? globalThis : window);\n`;

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, output, 'utf8');
console.log('Synced embedded_data.js successfully.');
