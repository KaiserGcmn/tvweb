/* The tiles above the app's icon on the TV's home screen (Samsung: "Smart Hub Preview"): the pages opened last.
 * index.js writes them to tiles.json; preview.js, a small service of its own, hands them to the TV. The TV starts that one
 * by itself every ten minutes and ends a service that stays longer than five, so the app's own service keeps out of it. */
'use strict';
var fs = require('fs'), path = require('path'), URL_ = require('url'), MOST = 360 * 1024; // the TV takes no larger pictures, only PNG and JPEG
var SHAPES = [['16by9', 16 / 9], ['4by3', 4 / 3], ['1by1', 1], ['2by3', 2 / 3]];
var EMPTY = { u: 'https://tr.wikipedia.org/', t: 'Vikipedi', tile: { u: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/80/Wikipedia-logo-v2.svg/500px-Wikipedia-logo-v2.svg.png', s: '1by1' } }; // the TV cannot be given an empty list

function size(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null;
  for (var i = 2, m; i + 9 < b.length;) { if (b[i] !== 0xff) return null; m = b[i + 1]; if (m === 0xff) { i++; continue; } if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); }
  return null;
}
// would the home screen show this picture? It asks without the page's address, so it is asked for the same way here
function look(u, cb, hops) {
  var o = URL_.parse(String(u)), done = false, q; function end(r) { if (!done) { done = true; cb(r); } }
  if (!/^https?:$/.test(o.protocol) || /^(localhost|[\d.]+|\[.*)$/.test(o.hostname) && !process.env.TVWEB_CACHE) { end(null); return; }
  // (only kind and size are read here, and Node 4 knows no certificate newer than 2016)
  o.rejectUnauthorized = false; o.headers = { 'User-Agent': 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 4.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 TV Safari/537.36', Accept: 'image/jpeg,image/png' };
  try {
    q = require(o.protocol === 'https:' ? 'https' : 'http').get(o, function (r) {
      if (r.statusCode > 300 && r.statusCode < 400 && r.headers.location && (hops || 0) < 3) { r.resume(); look(URL_.resolve(u, r.headers.location), end, (hops || 0) + 1); return; }
      var l = [], n = 0; if (r.statusCode !== 200 || +r.headers['content-length'] > MOST) { q.abort(); end(null); return; }
      r.on('data', function (b) { l.push(b); n += b.length; if (n > MOST) { q.abort(); end(null); } });
      r.on('end', function () { var s = size(Buffer.concat(l)), k; if (!s || !s[0] || s[1] < 150) { end(null); return; } k = SHAPES.slice().sort(function (a, b) { return Math.abs(Math.log(s[0] / s[1] / a[1])) - Math.abs(Math.log(s[0] / s[1] / b[1])); })[0][0]; end({ u: String(u), s: k, h: s[1] }); });
    });
    q.on('error', function () { end(null); }); q.setTimeout(8000, function () { q.abort(); end(null); });
  } catch (e) { end(null); }
}
// the first picture of a page that is tall enough, else the first small one
function pick(list, cb) {
  var small = null, i = 0; (function next() { if (i >= list.length) { cb(small); return; } look(list[i++], function (r) { if (r && r.h >= 250) cb(r); else { small = small || r; next(); } }); })();
}
function write(dir, pages, title) {
  var had = {}, l = pages.filter(function (p) { if (!p.tile || had[p.tile.u] || had[p.u]) return false; return had[p.tile.u] = had[p.u] = true; }).slice(0, 10); if (!l.length) l = [EMPTY];
  var s = JSON.stringify({ sections: [{ title: title, tiles: l.map(function (p, i) { return { title: p.t.length > 60 ? p.t.slice(0, 58) + '\u2026' : p.t, subtitle: (URL_.parse(p.u).hostname || '').replace(/^www\./, ''), image_ratio: p.tile.s, image_url: p.tile.u, action_data: JSON.stringify({ open: p.u }), is_playable: false, position: i + 1 }; }) }] });
  try { fs.writeFileSync(path.join(dir, 'tiles.json'), s); } catch (e) {} return s;
}
function last(dir) { try { return JSON.parse(fs.readFileSync(path.join(dir, 'tiles-last.json'), 'utf8')); } catch (e) { return {}; } }
// hands them over, unless the TV has these already; cb gets what came of it
function publish(dir, cb) {
  var s, was = last(dir), over = false; function end(how) { if (over) return; over = true; if (how !== 'same' && how !== 'none') try { fs.writeFileSync(path.join(dir, 'tiles-last.json'), JSON.stringify({ at: Date.now(), how: how, data: how === 'ok' ? s : '' })); } catch (e) {} cb(how); }
  try { s = fs.readFileSync(path.join(dir, 'tiles.json'), 'utf8'); } catch (e) { end('none'); return; }
  if (was.data === s && Date.now() - was.at < 6 * 3600000 && require('os').uptime() > 900) { end('same'); return; }
  setTimeout(function () { end('no answer'); }, 20000);
  try { webapis.preview.setPreviewData(s, function () { end('ok'); }, function (e) { end('refused: ' + (e && (e.message || e.name))); }); } catch (e) { end('error: ' + e.message); }
}
module.exports = { pick: pick, write: write, last: last, publish: publish, size: size };
