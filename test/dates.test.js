// The parts of a date that src/polyfills.js makes for the TV's engine, held against the ones of this Node.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../src/polyfills.js'), 'utf8'), from = src.indexOf('var WORD = '), end = 'digits(t.slice(last)); return out;\n    });', to = src.indexOf(end, from) + end.length;
const mine = {}; new Function('add', 'F', src.slice(from, to))((o, name, f) => { mine[name] = f; }, null);
const same = (x) => JSON.stringify(x).replace(/\s/g, ' ');
const days = [Date.UTC(2026, 11, 12, 12, 12, 12), Date.UTC(2026, 11, 30, 9, 5, 7), Date.UTC(2001, 0, 1), Date.UTC(2020, 1, 29, 23, 59, 59)].map((t) => new Date(t));
const luxon = { hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', era: 'short' };
const forms = [luxon, {}, { hour: 'numeric', minute: 'numeric' }, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, { month: 'short', day: 'numeric' }, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }, { weekday: 'short' }, { year: '2-digit', month: 'numeric', day: 'numeric' }, { month: 'long' }];
for (const lang of ['en-US', 'tr']) test('parts of a date: ' + lang, () => {
  for (const timeZone of ['UTC', 'Europe/Istanbul', 'America/New_York', 'Asia/Kathmandu']) for (const f of forms) for (const d of days) {
    const own = new Intl.DateTimeFormat(lang, Object.assign({ timeZone }, f)); assert.strictEqual(same(mine.formatToParts.call(own, d)), same(own.formatToParts(d)));
  }
});
