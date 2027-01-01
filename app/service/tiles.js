/* The tiles above the app's icon on the TV's home screen (Samsung: "Smart Hub Preview"): the pages opened last.
 * app.js writes them to tiles.json; preview.js, a small service of its own, hands them to the TV. The TV starts that one
 * by itself every ten minutes and ends a service that stays longer than five, so the app's own service keeps out of it.
 * Each page gets a card of the same shape (16:9), drawn by card() below, as the TV gives no picture of the screen. */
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
      r.on('end', function () { var s = size(Buffer.concat(l)), k; if (!s || !s[0] || s[1] < 48) { end(null); return; } k = SHAPES.slice().sort(function (a, b) { return Math.abs(Math.log(s[0] / s[1] / a[1])) - Math.abs(Math.log(s[0] / s[1] / b[1])); })[0][0]; end({ u: String(u), s: k, h: s[1], b: Buffer.concat(l) }); });
    });
    q.on('error', function () { end(null); }); q.setTimeout(8000, function () { q.abort(); end(null); });
  } catch (e) { end(null); }
}
// the first picture of a page that is tall enough, else the largest small one
function pick(list, cb) {
  var small = null, i = 0; (function next() { if (i >= list.length) { cb(small); return; } look(list[i++], function (r) { if (r && r.h >= 250) cb(r); else { if (r && (!small || r.h > small.h)) small = r; next(); } }); })();
}

// Runs in the page that is open (Chromium 56), so it uses nothing from out here. o: b the picture (base64), t title, h site, q words of a search
function card(o) {
  var W = 640, H = 360, c = document.createElement('canvas'), x = c.getContext('2d'), F = 'px "SamsungOneUI","Samsung One",sans-serif'; c.width = W; c.height = H;
  function ground(a, b) { var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  function round(l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
  function fits(s, w) { if (x.measureText(s).width <= w) return s; while (s && x.measureText(s + '\u2026').width > w) s = s.slice(0, -1); return s.trim() + '\u2026'; }
  function lines(s, w, most) { var l = [], n = '', p = s.split(/\s+/), i; for (i = 0; i < p.length; i++) { if (n && x.measureText(n + ' ' + p[i]).width > w) { if (l.length === most - 1) { n += ' ' + p.slice(i).join(' '); break; } l.push(n); n = p[i]; } else n = n ? n + ' ' + p[i] : p[i]; } l.push(n); return l.map(function (t) { return fits(t, w); }); }
  function draw(p, k, l, t) { x.drawImage(p, l === undefined ? (W - p.width * k) / 2 : l, t === undefined ? (H - p.height * k) / 2 : t, p.width * k, p.height * k); }
  function out() { return c.toDataURL('image/jpeg', .74).slice(23); }
  function words(icon) {
    var l; ground('#243040', '#10161d'); x.textBaseline = 'alphabetic';
    x.fillStyle = '#fff'; round(48, 48, 92, 92, 20); x.fill(); if (icon) { x.save(); round(54, 54, 80, 80, 14); x.clip(); draw(icon, 80 / Math.max(icon.width, icon.height), 54 + (80 - 80 * Math.min(1, icon.width / icon.height)) / 2, 54 + (80 - 80 * Math.min(1, icon.height / icon.width)) / 2); x.restore(); }
    else { x.fillStyle = '#1a4a80'; x.font = 'bold 56' + F; x.textAlign = 'center'; x.fillText(o.h.charAt(0).toUpperCase(), 94, 114); x.textAlign = 'left'; }
    x.fillStyle = '#9db4cc'; x.font = '30' + F; x.fillText(fits(o.h, 420), 164, 105);
    x.fillStyle = '#fff'; x.font = 'bold 40' + F; l = lines(o.t, W - 96, 3); l.forEach(function (t, i) { x.fillText(t, 48, 206 + i * 50); }); return out();
  }
  function search() {
    var l; ground('#f4f6f8', '#dde3ea'); x.fillStyle = '#fff'; x.shadowColor = 'rgba(20,40,70,.28)'; x.shadowBlur = 22; x.shadowOffsetY = 6; round(44, 104, W - 88, 152, 40); x.fill(); x.shadowColor = 'transparent';
    x.strokeStyle = '#2f6fb4'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.arc(103, 172, 22, 0, 7); x.stroke(); x.beginPath(); x.moveTo(120, 189); x.lineTo(136, 205); x.stroke();
    x.fillStyle = '#17202b'; x.textBaseline = 'middle'; x.font = 'bold 42' + F; l = lines(o.q, W - 88 - 150, 2); l.forEach(function (t, i) { x.fillText(t, 164, 182 + (i - (l.length - 1) / 2) * 50); });
    x.fillStyle = '#5b6b7c'; x.font = '28' + F; x.fillText(o.h, 48, 312); return out();
  }
  if (o.q) return Promise.resolve(search()); if (!o.b) return Promise.resolve(words());
  var s = atob(o.b), n = s.length, a = new Uint8Array(n); while (n--) a[n] = s.charCodeAt(n);
  return createImageBitmap(new Blob([a])).then(function (p) {
    var k = p.width / p.height, small, y; if (p.height < 250 && k < 1.6) return words(p);
    if (k >= 1.25 && k <= 2.6) { draw(p, Math.max(W / p.width, H / p.height)); return out(); }
    // a poster or a wide strip stands whole in front of itself, large and out of focus
    small = document.createElement('canvas'); small.width = 16; small.height = 9; y = small.getContext('2d'); y.imageSmoothingQuality = 'high'; k = Math.max(16 / p.width, 9 / p.height); y.drawImage(p, (16 - p.width * k) / 2, (9 - p.height * k) / 2, p.width * k, p.height * k);
    ground('#243040', '#10161d'); x.imageSmoothingQuality = 'high'; x.drawImage(small, -40, -22, W + 80, H + 44); x.fillStyle = 'rgba(8,12,18,.5)'; x.fillRect(0, 0, W, H);
    k = Math.min((W - 48) / p.width, (H - 32) / p.height); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 24; draw(p, k); return out();
  }).catch(function () { return words(); });
}
function script(o) { return '(' + card + ')(' + JSON.stringify(o).replace(/[\u2028\u2029]/g, '') + ')'; }

// The cards lie in the app's folder. From which kind of address the home screen takes such a file stands nowhere, so it is found out: the
// time a file was last read is set back, and the first two tiles are given in two ways. "none" is in no tile: read as well = something reads all files.
var OLD = 1e9, KINDS = { file: 'file://', path: '' }, NONE = 'card-none.jpg', TRIES = 6;
function unread(f) { try { fs.utimesSync(f, OLD, Date.now() / 1000); } catch (e) {} }
function wasRead(f) { try { return fs.statSync(f).atime.getTime() / 1000 > OLD + 86400; } catch (e) { return false; } }
function state(dir) { try { return JSON.parse(fs.readFileSync(path.join(dir, 'cards.json'), 'utf8')) || {}; } catch (e) { return {}; } }
function keep(dir, k) { try { fs.writeFileSync(path.join(dir, 'cards.json'), JSON.stringify(k)); } catch (e) {} }
// at each start of the app: the way to it leads over the home screen, so the tiles handed over before have been seen
function learn(dir) {
  var k = state(dir), l = last(dir), f; if (k.kind || !k.ask || l.how !== 'ok') return; function at(n) { return path.join(dir, n); }
  if (!Object.keys(k.ask).some(function (x) { return String(l.data).indexOf(k.ask[x]) > 0; })) return;
  if (!k.clock) { f = at('card-clock.jpg'); try { fs.writeFileSync(f, 'x'); unread(f); fs.readFileSync(f); k.clock = wasRead(f) ? 'yes' : 'no'; fs.unlinkSync(f); } catch (e) { k.clock = 'no'; } }
  k.all = wasRead(at(NONE)); k.starts = (k.starts || 0) + 1; if (k.clock === 'yes' && !k.all) Object.keys(KINDS).some(function (x) { return k.ask[x] && wasRead(at(k.ask[x])) && (k.kind = x); });
  if (!k.kind && k.starts >= TRIES) k.kind = 'web'; keep(dir, k);
}
function save(dir, data) {
  var b = new Buffer(String(data || ''), 'base64'), s = size(b), n; if (!s || s[0] !== 640 || s[1] !== 360 || b.length > MOST) return false;
  n = 'card-' + require('crypto').createHash('sha1').update(b).digest('hex').slice(0, 20) + '.jpg'; try { fs.writeFileSync(path.join(dir, n), b); fs.chmodSync(path.join(dir, n), 420); unread(path.join(dir, n)); if (!fs.existsSync(path.join(dir, NONE))) { fs.writeFileSync(path.join(dir, NONE), b.slice(0, 64)); unread(path.join(dir, NONE)); } } catch (e) { return false; } return n;
}
function has(dir, n) { return !!n && fs.existsSync(path.join(dir, n)); }
// cards of pages that are in no list any more; the home screen may still show those handed over last
function prune(dir, pages, now) {
  var l = now ? '' : String(last(dir).data), used = {}; pages.forEach(function (p) { if (p.card) used[p.card] = true; });
  try { fs.readdirSync(dir).forEach(function (f) { if (/^card-[0-9a-f]{20}\.jpg$/.test(f) && !used[f] && l.indexOf(f) < 0) fs.unlinkSync(path.join(dir, f)); }); } catch (e) {}
}
function write(dir, pages, title) {
  var had = {}, k = state(dir), ask = {}, free = k.kind ? [] : Object.keys(KINDS), l = [];
  pages.forEach(function (p) {
    if (l.length >= 10 || had[p.u]) return; var c = k.kind !== 'web' && has(dir, p.card), w = p.tile, way = k.kind || c && free.shift(), t = null;
    if (c && way) { t = { u: KINDS[way] + path.join(dir, p.card), s: '16by9' }; if (!k.kind) ask[way] = p.card; } else if (w && !had[w.u]) { t = w; had[w.u] = true; }
    if (t) { had[p.u] = true; l.push({ p: p, t: t }); }
  });
  if (!l.length) l = [{ p: EMPTY, t: EMPTY.tile }]; if (!k.kind && Object.keys(ask).length) { k.ask = ask; keep(dir, k); }
  var s = JSON.stringify({ sections: [{ title: title, tiles: l.map(function (x, i) { var p = x.p; return { title: p.t.length > 60 ? p.t.slice(0, 58) + '\u2026' : p.t, subtitle: (URL_.parse(p.u).hostname || '').replace(/^www\./, ''), image_ratio: x.t.s, image_url: x.t.u, action_data: JSON.stringify({ open: p.u }), is_playable: false, position: i + 1 }; }) }] });
  try { fs.writeFileSync(path.join(dir, 'tiles.json'), s); } catch (e) {} return s;
}
// for the computer that offers the updates: what the TV said, and what is known about the cards
function tell(dir) { var k = state(dir); return String(last(dir).how || '-').slice(0, 60) + ' cards ' + (k.kind || '?') + (k.starts ? ' starts ' + k.starts + ' clock ' + k.clock + (k.all ? ' all read' : '') : ''); }
function last(dir) { try { return JSON.parse(fs.readFileSync(path.join(dir, 'tiles-last.json'), 'utf8')); } catch (e) { return {}; } }
// hands them over, unless the TV has these already; cb gets what came of it
function publish(dir, cb) {
  var s, was = last(dir), over = false; function end(how) { if (over) return; over = true; if (how !== 'same' && how !== 'none') try { fs.writeFileSync(path.join(dir, 'tiles-last.json'), JSON.stringify({ at: Date.now(), how: how, data: how === 'ok' ? s : '' })); } catch (e) {} cb(how); }
  try { s = fs.readFileSync(path.join(dir, 'tiles.json'), 'utf8'); } catch (e) { end('none'); return; }
  if (was.data === s && Date.now() - was.at < 6 * 3600000 && require('os').uptime() > 900) { end('same'); return; }
  setTimeout(function () { end('no answer'); }, 20000);
  try { webapis.preview.setPreviewData(s, function () { end('ok'); }, function (e) { end('refused: ' + (e && (e.message || e.name))); }); } catch (e) { end('error: ' + e.message); }
}
module.exports = { pick: pick, write: write, last: last, publish: publish, size: size, script: script, save: save, has: has, prune: prune, learn: learn, tell: tell };
