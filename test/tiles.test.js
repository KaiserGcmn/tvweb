'use strict';
// the cards of the home screen: which address the TV is given, how the app learns it, and what is deleted when
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const tiles = require('../app/service/tiles.js');
// the head of a JPEG of 640x360 is all that save() reads; n makes each a different file
const jpeg = (n) => Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 360 >> 8, 360 & 255, 640 >> 8, 640 & 255, 3, 1, 0x22, 0, n]).toString('base64');
const room = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tiles-'));
const pages = (d) => [1, 2, 3].map((n) => ({ u: 'https://s' + n + '.tr/', t: 'Page ' + n, card: tiles.save(d, jpeg(n)), tile: { u: 'https://s' + n + '.tr/p.jpg', s: '2by3' } }));
const urls = (d, p) => JSON.parse(tiles.write(d, p, 'Opened last')).sections[0].tiles.map((t) => t.image_url);
const handed = (d) => fs.writeFileSync(path.join(d, 'tiles-last.json'), JSON.stringify({ at: 1, how: 'ok', data: fs.readFileSync(path.join(d, 'tiles.json'), 'utf8') }));
const read = (d, f) => fs.utimesSync(path.join(d, f), Date.now() / 1000, Date.now() / 1000); // as a filesystem does it that notes the time
const clock = (d) => { const f = path.join(d, 'cards.json'), k = JSON.parse(fs.readFileSync(f)); k.clock = 'yes'; fs.writeFileSync(f, JSON.stringify(k)); };

for (const [n, way] of [[0, 'file'], [1, 'path']]) test('a card read as ' + way + ' settles the address', () => {
  const d = room(), p = pages(d), u = urls(d, p);
  assert.deepStrictEqual(u, ['file://' + d + '/' + p[0].card, d + '/' + p[1].card, p[2].tile.u]);
  handed(d); clock(d); read(d, p[n].card); tiles.learn(d);
  assert.deepStrictEqual(urls(d, p), p.map((x) => (way === 'file' ? 'file://' : '') + d + '/' + x.card)); fs.rmSync(d, { recursive: true });
});
test('something that reads every file settles nothing; after six starts the pictures come from the web', () => {
  const d = room(), p = pages(d); urls(d, p); handed(d); clock(d); read(d, p[0].card); read(d, 'card-none.jpg');
  for (let i = 0; i < 5; i++) tiles.learn(d); assert.strictEqual(urls(d, p)[0], 'file://' + d + '/' + p[0].card);
  tiles.learn(d); assert.deepStrictEqual(urls(d, p), p.map((x) => x.tile.u)); assert.match(tiles.tell(d), /^ok cards web starts 6 clock yes all read$/); fs.rmSync(d, { recursive: true });
});
test('a list the TV has not taken teaches nothing', () => { const d = room(), p = pages(d); urls(d, p); tiles.learn(d); assert.strictEqual(tiles.tell(d), '- cards ?'); fs.rmSync(d, { recursive: true }); });
test('cards go with their pages, those still on the home screen a list later, all at once when the history is cleared', () => {
  const d = room(), p = pages(d), there = () => p.map((x) => tiles.has(d, x.card)); urls(d, p.slice(0, 2)); handed(d);
  tiles.prune(d, []); assert.deepStrictEqual(there(), [true, true, false]); tiles.prune(d, [p[0]], true); assert.deepStrictEqual(there(), [true, false, false]); tiles.prune(d, [], true); assert.deepStrictEqual(there(), [false, false, false]); fs.rmSync(d, { recursive: true });
});
test('only a JPEG of the right size is kept', () => { const d = room(); for (const x of ['', 'abc', Buffer.from('<html>').toString('base64'), null]) assert.strictEqual(tiles.save(d, x), false); assert.deepStrictEqual(fs.readdirSync(d), []); fs.rmSync(d, { recursive: true }); });
