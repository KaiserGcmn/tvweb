// The unpacking in src/polyfills.js, held against Node's zlib.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const src = fs.readFileSync(path.join(__dirname, '../src/polyfills.js'), 'utf8'), from = src.indexOf('  function inflate(src, kind)'), to = src.indexOf('  if (!w.DecompressionStream)', from);
const inflate = new Function(src.slice(from, to) + 'return inflate;')();
const list = JSON.stringify(Array.from({ length: 9000 }, (_, i) => ({ id: i, name: 'Kanal ' + i * 7 % 311, url: 'https://example.org/' + (i * 2654435761 >>> 0).toString(36) })));
const inputs = [Buffer.alloc(0), Buffer.from('a'), Buffer.from('ğüşiöç '.repeat(3000)), Buffer.alloc(200000), crypto.randomBytes(150000), Buffer.from(list)];
test('unpacks what zlib packs', () => {
  for (const data of inputs) for (const level of [0, 1, 6, 9]) for (const strategy of [zlib.constants.Z_DEFAULT_STRATEGY, zlib.constants.Z_FIXED, zlib.constants.Z_HUFFMAN_ONLY]) for (const [kind, pack] of [['gzip', zlib.gzipSync], ['deflate', zlib.deflateSync], ['deflate-raw', zlib.deflateRawSync]])
    assert.ok(data.equals(Buffer.from(inflate(new Uint8Array(pack(data, { level, strategy })), kind))), kind + ' ' + level + ' ' + data.length);
});
test('two parts in one file, and a name in the head', () => {
  const a = zlib.gzipSync('one '), named = Buffer.concat([Buffer.from([31, 139, 8, 8, 0, 0, 0, 0, 0, 3]), Buffer.from('list.json\0'), a.subarray(10)]);
  assert.strictEqual(Buffer.from(inflate(new Uint8Array(Buffer.concat([named, zlib.gzipSync('two')])), 'gzip')).toString(), 'one two');
});
test('broken data is refused, not looped over', () => {
  const g = zlib.gzipSync(list); for (const cut of [0, 5, 20, 5000, g.length - 9, g.length - 1]) assert.throws(() => inflate(new Uint8Array(g.subarray(0, cut)), 'gzip'), TypeError);
  assert.throws(() => inflate(new Uint8Array(Buffer.from('<!doctype html>')), 'gzip'), TypeError);
});
