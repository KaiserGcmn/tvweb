'use strict';
/* Runs on the TV (Node 4). Starts the app under the TV's debugger and adds main.js to every page.
 * Listens on this TV only. Started by index.js, which also takes in updates; host is what that file gives. */
var http = require('http'), net = require('net'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
var PORT = 8099, APP = 'tvWebKgcmn.TVWeb', SDB = 26101;
var host = require('./host.js'), transform = require('./transform.js'), CODE = require('crypto').createHash('sha1').update(host.read('service/transform.js')).digest('hex').slice(0, 8), /* scripts that another converter has rewritten are not used */ VERSION = host.read('service/version.txt').trim();
var state = { attached: false, busy: false, error: '' }, script = '', server = null, run = 0;

// ---- rewriting of scripts, kept on the TV so that the next visit does not wait
var store = null, LIMIT = 40 * 1048576;
function openStore() {
  store = host.dir;
  google = readFile('google.json', {}); recent = readFile('recent.json', []); past = readFile('history.json', []); marks = readFile('bookmarks.json', []); settings = readFile('settings.json', {});
  if (!settings.both) { delete settings.remote; settings.both = true; keepFile('settings.json', settings); } // before 1.7.1 "frame" meant something else
  if (store) try { old = JSON.parse(fs.readFileSync(path.join(store, 'sites.json'), 'utf8')); } catch (e) {}
  if (store) try {
    var sum = 0; fs.readdirSync(store).filter(function (f) { return /^[0-9a-f]{40}$/.test(f); }).map(function (f) { var s = fs.statSync(path.join(store, f)); return { f: f, n: s.size, t: s.mtime.getTime() }; }).sort(function (a, b) { return b.t - a.t; }).forEach(function (x) { sum += x.n; if (sum > LIMIT) fs.unlinkSync(path.join(store, x.f)); });
  } catch (e) {}
}
// a large script leaves 100 MB behind, which this old Node only looks at when it needs more: given back when it is quiet
var tidyT = null, collect = null;
function tidy() { clearTimeout(tidyT); tidyT = setTimeout(function () { try { if (!collect) { require('v8').setFlagsFromString('--expose_gc'); collect = require('vm').runInNewContext('gc'); } collect(); collect(); } catch (e) {} }, 4000); }
function convert(src, url, module_) {
  var h = crypto.createHash('sha1').update(CODE + (module_ ? 'm' : /\bimport\s*\(/.test(src) ? url : 's') + '\n' + src, 'utf8').digest('hex'), f = store && path.join(store, h), t, i, r;
  if (f) try { t = fs.readFileSync(f, 'utf8'); i = t.indexOf('\n'); return { deps: JSON.parse(t.slice(0, i)), code: t.slice(i + 1) }; } catch (e) {}
  r = transform(src, { id: h.slice(0, 8), module: module_, url: url }); if (src.length > 1e5) tidy(); if (f && r.changed) try { fs.writeFileSync(f, JSON.stringify(r.deps || []) + '\n' + r.code); } catch (e) {} return r;
}

// Made anew at each start. OWN: the start screen's requests carry it, so that no site can change settings or read the history by asking 127.0.0.1.
// SIGN: marks what our script tells the debugger; it stands inside the script's own scope, where the code of a page cannot read it.
var OWN = crypto.randomBytes(16).toString('hex'), SIGN = crypto.randomBytes(16).toString('hex');
var leave = null, live = null, failed = [], jobs = { n: 0 }, given = {}, givenN = 0; // scripts being rewritten; those a page has fetched itself
var google = {}, old = {}, NEWER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'; // sites that want a newer browser
// Google gets the app's own name with the version of the TV's engine. The TV leaves both out of the name that it gives to apps.
var GOOGLE = /^((www|consent)\.)?google\.[a-z.]{2,6}$/;
function ownName(ua) { var me = 'TVWeb/' + VERSION; return / Chrome\/\d/.test(ua) ? ua.replace(/ Chrome\//, ' ' + me + '$&') : / Version\/[\d.]+/.test(ua) ? ua.replace(/ Version\/[\d.]+/, ' ' + me + (/Tizen 4\.0/.test(ua) ? ' Chrome/56.0.2924.0' : '')) : ua + ' ' + me; }
function keepOld() { keepFile('sites.json', old); }
function digest(s) { return crypto.createHash('sha1').update(s, 'utf8').digest('hex'); }
// the debugger of Chromium 56 drops a message with one of these characters in it, without an answer; in code they stand in strings and patterns
function wire(c) { return c.replace(/[\ufdd0-\ufdef\ufffe\uffff]|[\ud83f\ud87f\ud8bf\ud8ff\ud93f\ud97f\ud9bf\ud9ff\uda3f\uda7f\udabf\udaff\udb3f\udb7f\udbbf\udbff][\udffe\udfff]/g, function (x) { return x.split('').map(function (y) { return '\\u' + y.charCodeAt(0).toString(16); }).join(''); }); }
function text_(o) { return wire(JSON.stringify(o)).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'); } // as a part of a script
function work(j) { if (j.done) return; j.done = true; try { var r = convert(j.src, j.url, false); if (r.changed !== false) j.code = r.code; } catch (e) {} }

function buf(s) { return new Buffer(s); }
function fail(n, t) { if (n !== run) return; state.busy = false; state.attached = false; state.error = t; }

// ---- developer mode of the TV
function developer(cb) {
  var said = false, q; function end(ok) { if (!said) { said = true; cb(ok); } }
  q = http.get({ host: '127.0.0.1', port: 8001, path: '/api/v2/', agent: false }, function (r) {
    var d = ''; r.on('data', function (c) { d += c; }); r.on('end', function () { var ok = true; try { var v = JSON.parse(d).device; ok = v.developerMode === '1' && /^(127\.0\.0\.1|1\.0\.0\.127)$/.test(v.developerIP); } catch (e) {} end(ok); });
  }); q.on('error', function () { end(true); }); q.setTimeout(4000, function () { q.abort(); end(true); }); // Node 4 knows no "timeout" among the options
}

// ---- the TV's own debug bridge: starts the app, answers with a port
// one command: h.data(text) for its output, h.open(write, close) once it runs, h.end(error) when it is over
function bridge(cmd, h) {
  var s = net.connect(SDB, '127.0.0.1'), inb = new Buffer(0), him = 0, over = false, opened = false, next = null, names = { CNXN: 1, OPEN: 1, OKAY: 1, CLSE: 1, WRTE: 1 };
  function end(e) { if (over) return; over = true; setTimeout(function () { s.destroy(); }, h.quick ? 0 : 1000); h.end(e); }
  function send(c, a, b, d) {
    var p = new Buffer(24), i, sum = 0; d = d || new Buffer(0); for (i = 0; i < d.length; i++) sum += d[i];
    p.write(c, 0, 4, 'ascii'); p.writeUInt32LE(a, 4); p.writeUInt32LE(b, 8); p.writeUInt32LE(d.length, 12); p.writeUInt32LE(sum >>> 0, 16); p.writeUInt32LE((p.readUInt32LE(0) ^ 0xffffffff) >>> 0, 20); s.write(Buffer.concat([p, d]));
  }
  s.on('connect', function () { send('CNXN', 0x01000000, 4096, buf('host::\0')); });
  s.on('error', function (e) { end(T('No connection to the TV\'s developer service.') + ' (' + e.code + ')'); });
  s.on('close', function () { end(T('The TV closed its developer service.')); });
  s.on('data', function (d) {
    inb = Buffer.concat([inb, d]);
    while (inb.length >= 24) {
      var c = inb.toString('ascii', 0, 4), a = inb.readUInt32LE(4), n = inb.readUInt32LE(12), f; if (!names[c]) { end(T('Unknown answer from the TV.')); return; }
      if (inb.length < 24 + n) return; var body = inb.slice(24, 24 + n); inb = inb.slice(24 + n);
      if (c === 'CNXN') send('OPEN', 1, 0, buf(cmd + '\0'));
      else if (c === 'OKAY') { him = a; if (!opened) { opened = true; if (h.open) h.open(function (d, f) { next = f || null; send('WRTE', 1, him, d); }); } else if (next) { f = next; next = null; f(); } }
      else if (c === 'WRTE') { send('OKAY', 1, a || him); if (h.data) h.data(body); }
      else if (c === 'CLSE') end(null);
    }
  });
  return end;
}
function debugLaunch(version, cb, wait) {
  var out = '', done = false, t = setTimeout(function () { end(T('The TV did not start the app again. ') + out.trim()); }, wait || 15000);
  function end(e, p) { if (done) return; done = true; clearTimeout(t); cb(e, p); }
  bridge('shell:0 debug ' + APP + (/^3/.test(version) ? ' 0' : ''), {
    data: function (b) { out += b.toString(); var m = /port:\s*(\d+)/.exec(out); if (m) end(null, +m[1]); },
    end: function (e) { setTimeout(function () { end(e ? e + ' ' + out.trim() : T('The TV did not start the app: ') + out.trim()); }, 50); }
  });
}

// ---- update: a computer in the home network or GitHub offers a newer version
var OFFER = 8098, offer = null, github = require('./github.js'), lists = require('./lists.js'), later = null, DAY = 864e5;
function own_(n) { try { return fs.readFileSync(path.join(host.pack, 'service', n)); } catch (e) { return null; } }
function computer() { var h = own_('update-host.txt'); return h ? h.toString().trim() : String(readFile('own.json', {}).host || ''); }
// The package on GitHub has neither the address of the own computer nor pictures of sites: those of an earlier package stay on the TV.
function keepOwn() {
  var o = readFile('own.json', {}), from = path.join(host.pack, 'sites'), to = path.join(store, 'sites'); if (o.v === VERSION) return;
  try { var l = fs.readdirSync(from); try { fs.mkdirSync(to); } catch (e) {} l.forEach(function (f) { fs.writeFileSync(path.join(to, f), fs.readFileSync(path.join(from, f))); }); } catch (e) {}
  keepFile('own.json', { v: VERSION, host: computer() });
}
function fetch(host, p, cb, tell) { var done = false, r = http.get({ host: host, port: OFFER, path: p, agent: false }, function (q) { var b = [], n = 0; q.on('data', function (x) { b.push(x); n += x.length; if (tell) tell(n, +q.headers['content-length']); }); q.on('end', function () { end(q.statusCode === 200 ? Buffer.concat(b) : null); }); }); function end(v) { if (!done) { done = true; cb(v); } } r.on('error', function () { end(null); }); r.setTimeout(/^\/TVWeb/.test(p) ? 20000 : 1500, function () { r.abort(); end(null); }); }
function newerThan(a, b) { a = String(a).split('.'); b = String(b).split('.'); for (var i = 0; i < 3; i++) if ((+a[i] || 0) !== (+b[i] || 0)) return (+a[i] || 0) > (+b[i] || 0); return false; }
function near(cb) { // the computer in the home network
  var pc = computer(); if (!pc) { cb(null); return; } var bad = host.note(); bad = bad.bad ? bad.bad + ': ' + bad.why : '';
  var fl = readFile('film.json', {}); fl = fl.v ? '&film=' + encodeURIComponent(fl.v + '-' + ['m', 'w', 's', 'j', 'a', 'z', 'f', 'p'].map(function (k) { return k + Math.round((fl[k] || 0) * 10) / 10; }).join('-')) : ''; // minutes, stops and their seconds, jumps and theirs, sizes, pictures that stood still, a busy page
  if (!speed) { var sp = readFile('speed.json', {}); speed = sp.s ? sp.v + '-' + sp.s : ''; }
  fetch(pc, '/tvweb.json' + (started ? '?start=' + started + (speed ? '&speed=' + encodeURIComponent(speed) : '') + fl + (google.asked ? '&google=' + google.refused + 'of' + google.asked + '-next' + (google.moreRefused || 0) + 'of' + (google.more || 0) + '-' + (google.way || []).join('') : '') + (back ? '&update=' + encodeURIComponent(back) : '') + (bad ? '&bad=' + encodeURIComponent(bad) : '') + '&ads=' + encodeURIComponent(adsSay) + '&tiles=' + encodeURIComponent(store ? tiles.tell(store) : '-') : ''), function (b) { var v = null; try { v = JSON.parse(b.toString()).version; } catch (e) {} cb(v && newerThan(v, VERSION) ? { host: pc, version: v } : null); });
}
function far(cb) { github.latest(function (e, v) { var k = readFile('github.json', {}); keepFile('github.json', e ? { t: Date.now() - DAY + 72e5, v: k.v } : { t: Date.now(), v: v }); if (cb) cb(e, v); }); }
// now: asked for in the settings. By itself GitHub is asked once a day at most, half a minute after the start; what it says is offered from then on.
function look(cb, now) {
  renew();
  near(function (mine) {
    function best(v) { var g = v && newerThan(v, VERSION) ? { github: true, version: v } : null; offer = !g || mine && !newerThan(g.version, mine.version) ? mine : g; cb(offer); }
    if (!github.on) { best(); return; }
    if (now) { far(function (e, v) { if (e && !mine) { offer = null; cb(null, true); } else best(v); }); return; }
    var k = readFile('github.json', {}); best(k.v); if (!(Math.abs(Date.now() - k.t) < DAY) && !later) later = setTimeout(function () { later = null; far(); }, 30000);
  });
}
// the list of ad servers, once a week and for each version; pages that open from then on get the new one
var adsT = null, adsSay = '-';
function renew() {
  var k = readFile('ads.json', null); adsSay = k && k.keys && k.v === VERSION ? k.keys.length / 6 + '-' + Math.round((Date.now() - (k.of || 0)) / DAY) + 'd' : 'built in'; if (k && k.why) adsSay += ' ' + k.why;
  if (adsT || !store || !setting('ads') || !lists.due(k, VERSION)) return;
  adsT = setTimeout(function () { lists.refresh(github.get, function (e, keys) {
    adsT = null; if (stopped) return; var same = k && k.v === VERSION && k.keys;
    if (e) { keepFile('ads.json', { v: VERSION, t: Date.now() - lists.WEEK + DAY, of: same ? k.of : 0, keys: same || '', why: String(e).slice(0, 60) }); return; } // tried again tomorrow
    k = { v: VERSION, t: Date.now(), of: Date.now(), keys: keys }; keepFile('ads.json', k); script = lists.put(script, k, VERSION); if (live) live.settings();
  }); }, 45000);
}
// Two ways: as a part of the app, which index.js takes in while the app stays open, or as a package for the TV to install.
// The TV closes the app to install a package. An alarm of the TV opens it again; more than one, as the first may come before the TV is done.
var job = null, BACK = [12, 25, 45], back = '';
function alarms() { return typeof tizen !== 'undefined' && !!tizen.alarm; }
function wake() {
  var n = 0, why = ''; BACK.forEach(function (s) { try { tizen.alarm.add(new tizen.AlarmRelative(s), APP); n++; } catch (e) { why = e.name || 'error'; } });
  job.back = n > 0; keepFile('updated.json', { from: VERSION, to: offer.version, t: Date.now(), alarm: n ? 'alarm' : why });
}
function awake() { // at the start: is this the first one after an update?
  var u = readFile('updated.json', null); if (!u || !u.t) return; back = u.from + 'to' + u.to + '-' + Math.round((Date.now() - u.t) / 1000) + 's-' + u.alarm; calm();
}
function calm() { try { tizen.alarm.removeAll(); } catch (e) {} try { fs.unlinkSync(path.join(store, 'updated.json')); } catch (e) {} }
function install(done) { // done(error, the new version can start in this place)
  if (!offer) { done(T('No update was found.')); return; }
  if (job && !job.over) { done(T('The update is already running.')); return; }
  var mine = job = { step: 'get', part: 0, back: alarms(), here: !!store && host.note().bad !== offer.version, over: false };
  function cb(e) { mine.over = true; if (e) calm(); else mine.part = 1; done(e); }
  function part_(n, all) { mine.part = all > 0 ? Math.min(1, n / all) : 0; }
  function get(name, f) { if (offer.github) github.fetch(offer.version, name, f, part_); else fetch(offer.host, '/' + name, f, part_); }
  if (!mine.here) { get('TVWeb.wgt', got); return; }
  get('TVWeb.update', function (b) {
    try { if (!b) throw new Error('none'); host.take(b, offer.version); } catch (e) { mine.here = false; mine.part = 0; get('TVWeb.wgt', got); return; }
    mine.step = 'open'; mine.over = true; done(null, true);
  });
  function got(w) {
    if (!w || w.length < 1000) { cb(T('The update could not be fetched.')); return; }
    mine.step = 'copy'; mine.part = 0; var to = '/home/owner/share/tmp/sdk_tools/TVWeb.wgt', answer = '', said = false; function say(e) { if (!said) { said = true; cb(e); } }
    function part(id, d) { var h = new Buffer(8); h.write(id, 0, 4, 'ascii'); h.writeUInt32LE(typeof d === 'number' ? d : d.length, 4); return typeof d === 'number' ? h : Buffer.concat([h, d]); }
    var end = bridge('sync:', { quick: true,
      open: function (write) { var i = 0; write(part('SEND', buf(to + ',33188')), function more() { if (i < w.length) { var c = w.slice(i, i + 4000); part_(i, w.length); i += c.length; write(part('DATA', c), more); } else write(part('DONE', Math.floor(Date.now() / 1000))); }); },
      data: function (b) { answer += b.toString('binary'); if (answer.indexOf('OKAY') === 0) { end(null); } else if (answer.indexOf('FAIL') === 0) { say(T('The TV did not take the file: ') + answer.slice(8)); end(null); } },
      end: function (e) {
        if (said) return; if (answer.indexOf('OKAY') !== 0) { say(e || T('The TV did not take the file.')); return; }
        // the TV takes one connection at a time: this one has to be gone before the next can start the installation
        mine.step = 'install'; mine.part = 0; wake(); var tries = 0; (function start() {
          var out = ''; tries++;
          setTimeout(function () {
            bridge('shell:0 vd_appinstall ' + APP.split('.')[0] + ' ' + to, {
              data: function (b) { out = (out + b.toString()).slice(-2000); var m = /.*installing\[(\d+)\]/.exec(out.replace(/\s+/g, ' ')); if (m) part_(m[1] - 50, 50); m = /install failed[^\n]*/.exec(out); if (m) say(T('The TV refused the update: ') + m[0]); else if (/install completed/.test(out)) say(null); },
              end: function (e) { setTimeout(function () { if (said) return; if (!out.trim() && tries < 5) start(); else say(/completed/.test(out) ? null : T('The update did not finish. ') + (e || '') + ' ' + out.slice(-120).trim()); }, 50); }
            });
          }, 1500);
        })();
      }
    });
  }
}
// hands everything over to the new version: the debugger's port, the tabs
function next() { host.restart({ from: VERSION, t: Date.now(), door: door, tabs: tabs, cur: cur }); }

// ---- recently opened pages, on the TV only
var recent = [], past = [], settings = {}, DEFAULT = { size: 150, cursor: 'normal', remote: 'frame', ads: true, fixes: true, results: true, hide: false, dark: false, tiles: true, subs: 'normal', lang: 'en', sizes: {} }, words = require('./words.js'), tiles = require('./tiles.js');
function T(t) { return words.say(t, setting('lang')); }
var HOME = 'http://127.0.0.1:' + PORT + '/home.html', marks = [], tabs = [{ u: HOME, t: 'Featured' }], cur = 0; // the TV has one page: a tab is the address it goes back to
// (written next to it first: a TV that loses its power meanwhile, or a full one, keeps the file it had)
function keepFile(n, v) { if (store) try { n = path.join(store, n); fs.writeFileSync(n + '.new', JSON.stringify(v)); fs.renameSync(n + '.new', n); } catch (e) {} }
function readFile(n, v) { if (store) try { return JSON.parse(fs.readFileSync(path.join(store, n), 'utf8')) || v; } catch (e) {} return v; }
function setting(k) { return settings[k] === undefined ? DEFAULT[k] : settings[k]; }
function allSettings() { var o = {}; Object.keys(DEFAULT).forEach(function (k) { o[k] = setting(k); }); return o; }
function change(k, v) {
  if (k === 'size') { v = Math.round(+v); if (!(v >= 50 && v <= 300)) return; settings.sizes = {}; } else if (k === 'cursor') { if (!/^(slow|normal|fast)$/.test(v)) return; } else if (k === 'remote') { if (!/^(pointer|frame)$/.test(v)) return; } else if (k === 'subs') { if (!/^(small|normal|large)$/.test(v)) return; } else if (k === 'lang') { if (v !== 'en' && !words.all[v]) return; } else if (/^(ads|fixes|results|hide|tiles|dark)$/.test(k)) v = v === 'true'; else return;
  settings[k] = v; keepFile('settings.json', settings); if (k === 'tiles' && store) { if (!v) tiles.prune(store, [], true); recent.forEach(function (x) { delete x.tried; }); clearTimeout(fillT); fillT = setTimeout(fill, 800); } if (k === 'tiles' || k === 'lang') home_(); if (live) live.settings();
}
function keepRecent(now) { keepFile('recent.json', recent); if (store) tiles.prune(store, recent, now); }
var turned = false; // Google has refused the search that is open
function seen(o, ctx) {
  if (!o || !/^https?:/.test(o.u) || !o.t) return; var a = require('url').parse(String(o.u), true), h = a.hostname, n = 0, d = Date.now();
  // of Google only the searches, with nothing in the address but the words and the kind (pictures, videos)
  var g = /(^|\.)google\.[a-z.]+$/.test(h || ''), q = g && a.pathname === '/search' && !turned && String(a.query.q || '').trim().slice(0, 120), p = o.pics; if (g && !q) return;
  if (!g) { past = [{ u: String(o.u), t: String(o.t), d: d }].concat(past[0] && past[0].u === o.u ? past.slice(1) : past).slice(0, 400); keepFile('history.json', past); }
  o = { u: g ? a.protocol + '//' + a.host + '/search?q=' + encodeURIComponent(q) + ['tbm', 'udm'].map(function (k) { return a.query[k] ? '&' + k + '=' + encodeURIComponent(a.query[k]) : ''; }).join('') : String(o.u), t: g ? q : String(o.t), pic: String(o.pic || ''), icon: String(o.icon || '') }; if (g) o.q = q;
  var was = recent.filter(function (x) { return x.u === o.u && x.t === o.t && x.pic === o.pic; })[0]; if (was) { if (was.tile) o.tile = was.tile; if (store && tiles.has(store, was.card)) o.card = was.card; }
  recent = [o].concat(recent.filter(function (x) { return x.u !== o.u && x.t !== o.t; })).filter(function (x) { return require('url').parse(x.u).hostname !== h || ++n <= (g ? 3 : 6); }).slice(0, 24); keepRecent();
  if (setting('tiles')) paint(o, Array.isArray(p) ? p.slice(0, 5).map(String) : [], ctx, home_);
}
// A page's card is drawn in the page itself or on the start screen (ctx) and nowhere else: a site must not see what else was opened
function paint(o, pics, ctx, cb) {
  if (o.card && (o.tile || o.q)) { cb(); return; }
  tiles.pick(o.q ? [] : pics, function (r) {
    o.tile = r && r.h >= 150 ? { u: r.u, s: r.s } : o.tile || false; if (!live || !live.draw || !ctx) { keepRecent(); cb(); return; }
    live.draw(tiles.script({ b: r ? r.b.toString('base64') : '', t: o.t, h: String(require('url').parse(o.u).hostname).replace(/^www\./, ''), q: o.q || '' }), ctx, function (d) { if (store && d && recent.indexOf(o) >= 0) o.card = tiles.save(store, d) || undefined; keepRecent(); cb(); });
  });
}
// pages without a card: opened before there were any, or left before theirs was drawn. On the start screen, one after the other
var homeCtx = 0, fillT = null;
function fill() {
  var o = homeCtx && store && setting('tiles') && recent.slice(0, 10).filter(function (x) { return !x.tried && !tiles.has(store, x.card); })[0]; if (!o) { home_(true); return; }
  Object.defineProperty(o, 'tried', { value: true, configurable: true }); paint(o, [o.tile && o.tile.u, o.pic, o.icon].filter(Boolean), homeCtx, fill); // (not written down: tried again at the next start)
}
// the tiles on the TV's home screen, see tiles.js. The TV takes new ones every ten minutes at most
var tilesT = null, stopped = false, door = null, failed_ = false; // failed_: a new version did not start and this one is back
function home_(first) {
  if (!store) return; if (!first || setting('tiles') && recent.some(function (x) { return x.tile || x.card; })) tiles.write(store, setting('tiles') ? recent : [], T('Opened last'));
  if (tilesT) return; tilesT = setTimeout(function () { tilesT = null; try { tizen.application.launchAppControl(new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/service'), 'tvWebKgcmn.Preview', function () {}, function () {}); } catch (e) {} }, Math.max(3000, (tiles.last(store).at || 0) + 620000 - Date.now()));
}

// ---- "Report a problem": what the open page and its players say of themselves, sent to the computer that offers
// the updates and to nobody else, and only when the menu entry is pressed. Addresses go without what follows "?".
var trail = [], asked = {}; // errors of the open page, addresses of its requests
function bare(u) { return String(u || '').replace(/[?#].*$/, '').slice(0, 200); }
function noted(t) { t = String(t).slice(0, 400); if (trail[trail.length - 1] !== t) trail.push(t); if (trail.length > 120) trail.shift(); }
var answered = false; // the page that is on its way
function traffic(k, t) { // only what failed
  var m; if (k.indexOf('responseReceived"') > 0 && t.indexOf('"type":"Document"') > 0) answered = true; if (k.indexOf('requestWillBeSent"') > 0) { m = /"requestId":"([^"]+)"/.exec(t); var u = /"request":\{"url":"([^"]+)"/.exec(t); if (m && u) { asked[m[1]] = bare(u[1]); if (++asked.n > 600) asked = { n: 0 }; } }
  else if (k.indexOf('loadingFailed"') > 0) { m = /"requestId":"([^"]+)"/.exec(t); var e = /"errorText":"([^"]*)"/.exec(t), y = /"type":"([^"]*)"/.exec(t); if (m && e && !/"canceled":true/.test(t)) noted('failed ' + (y ? y[1] + ' ' : '') + e[1] + ' ' + (asked[m[1]] || '')); }
  else if (k.indexOf('responseReceived"') > 0 && t.indexOf('Fallback Required"') < 0 && (m = /"status":([45]\d\d)/.exec(t))) { // (Fallback Required: the engine's own note that a site's service worker leaves the request to it)
    e = /"response":\{"url":"([^"]+)"/.exec(t); noted('answer ' + m[1] + ' ' + bare(e && e[1])); }
}
asked.n = 0;
var LOOK = '(' + function () {
  function cut(u) { return String(u || '').replace(/[?#].*$/, '').slice(0, 200); } function box(e) { var r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(); }
  var o = { at: cut(location.href), size: innerWidth + 'x' + innerHeight, ready: document.readyState, text: (document.body ? document.body.innerText : '').replace(/\s+/g, ' ').slice(0, 300), has: ['jwplayer', 'Hls', 'videojs', 'Plyr', 'shaka', 'dashjs', 'Clappr', 'Artplayer', 'DPlayer', 'Playerjs', 'fluidPlayer', 'flowplayer', '_cf_chl_opt'].filter(function (n) { return window[n]; }) };
  o.frames = [].map.call(document.querySelectorAll('iframe'), function (f) { return cut(f.src || f.getAttribute('data-src')) + ' ' + box(f) + (f.getAttribute('sandbox') !== null ? ' sandbox=' + f.getAttribute('sandbox') : ''); }).slice(0, 20);
  o.videos = [].map.call(document.querySelectorAll('video,audio'), function (v) {
    var h = v.__tvhls, c = getComputedStyle(v); return { box: box(v), src: cut(v.currentSrc || v.src), net: v.networkState, ready: v.readyState, error: v.error ? v.error.code + ' ' + (v.error.message || '') : '', paused: v.paused, at: v.currentTime, of: String(v.duration), film: v.videoWidth + 'x' + v.videoHeight, muted: v.muted, look: [c.display, c.visibility, c.opacity].join(' '),
      sources: [].map.call(v.querySelectorAll('source'), function (s) { return s.type + ' ' + cut(s.src); }), hls: h && h.levels ? { from: cut(h.url), levels: h.levels.map(function (l) { return [l.height, l.videoCodec, l.audioCodec].join(' '); }) } : undefined };
  });
  o.stopped = window.__tvb && window.__tvb.stopped; o.undone = window.__tvb && window.__tvb.undone; o.steps = window.__tvb && window.__tvb.steps;
  var KEEP = { opacity: '1', filter: 'none', transform: 'none', mixBlendMode: 'normal', clipPath: 'none', webkitClipPath: 'none', webkitMaskImage: 'none', perspective: 'none', transformStyle: 'flat', willChange: 'auto', overflowX: 'visible', borderTopLeftRadius: '0px', visibility: 'visible', isolation: 'auto', zoom: '1', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', animationName: 'none', contain: 'none', objectFit: 'fill', zIndex: 'auto' };
  function plain(e) { var c = getComputedStyle(e), l = []; Object.keys(KEEP).forEach(function (k) { if (c[k] !== undefined && c[k] !== KEEP[k]) l.push(k + ':' + String(c[k]).replace(/[?#][^"')]*/g, '').slice(0, 90)); }); return e.tagName + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').slice(0, 60) + ' ' + box(e) + ' ' + l.join('; '); }
  var big = [].slice.call(document.querySelectorAll('video,iframe')).sort(function (a, b) { return b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight; })[0];
  if (big && big.offsetWidth > 200) {
    o.around = []; for (var e = big; e && e.nodeType === 1; e = e.parentElement) o.around.push(plain(e)); var r = big.getBoundingClientRect();
    o.over = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).slice(0, 12).map(plain); o.canvas = [].map.call(document.querySelectorAll('canvas'), plain).slice(0, 5);
    if (big.tagName === 'VIDEO') o.frames_ = { decoded: big.webkitDecodedFrameCount, dropped: big.webkitDroppedFrameCount, video: big.webkitVideoDecodedByteCount, audio: big.webkitAudioDecodedByteCount, keys: String(!!big.mediaKeys), attributes: [].map.call(big.attributes, function (a) { return a.name + (/src|poster|data/.test(a.name) ? '' : '=' + a.value.slice(0, 120)); }) };
  }
  var im = [].slice.call(document.images), bad = im.filter(function (i) { return i.complete && !i.naturalWidth && (i.currentSrc || i.src); }), wait = im.filter(function (i) { return !i.complete; }), later = im.filter(function (i) { return i.getAttribute('data-src') && i.naturalWidth < 3; }), from = {};
  im.forEach(function (i) { var h = cut(i.currentSrc || i.src).split('/')[2]; if (h) from[h] = (from[h] || 0) + 1; });
  o.pictures = { all: im.length, shown: im.filter(function (i) { return i.naturalWidth > 2; }).length, bad: bad.length, badOnes: bad.slice(0, 5).map(function (i) { return cut(i.currentSrc || i.src); }), waiting: wait.length, waitingOnes: wait.slice(0, 5).map(function (i) { return cut(i.currentSrc || i.src); }), later: later.length, laterOnes: later.slice(0, 5).map(function (i) { return cut(i.getAttribute('data-src')) + ' ' + box(i); }), from: from };
  o.styles = [].map.call(document.querySelectorAll('link[rel~="stylesheet"]'), function (l) { return cut(l.href) + (l.sheet ? '' : ' NOT LOADED'); }).slice(0, 12);
  o.full = document.documentElement.classList.contains('tvb-theater'); o.top = document.elementsFromPoint(innerWidth / 2, 20).slice(0, 6).map(plain);
  o.film = window.__tvfilm; o.breaks = window.__tvbreaks; o.scale = window.devicePixelRatio + ' ' + screen.width + 'x' + screen.height;
  try { var p = window.jwplayer && window.jwplayer(); if (p && p.getState) o.jw = { state: p.getState(), version: p.version, item: JSON.stringify(p.getPlaylistItem ? p.getPlaylistItem() : '').replace(/\?[^"]*/g, '').slice(0, 900), levels: (p.getQualityLevels() || []).length }; } catch (e) { o.jw = String(e); }
  if (window.top === window) { var t = document.createElement('video'); o.name = navigator.userAgent; try { t.gl = document.createElement('canvas'); o.gl = t.gl.getContext('webgl2') ? 2 : document.createElement('canvas').getContext('webgl') ? 1 : 0; } catch (e) {} o.can = ['application/vnd.apple.mpegurl', 'video/mp4; codecs="avc1.640028"', 'video/mp4; codecs="hvc1.1.6.L120.90"', 'audio/mp4; codecs="mp4a.40.2"', 'audio/mp4; codecs="ac-3"', 'video/webm; codecs="vp9"'].map(function (x) { return x + ': ' + (t.canPlayType(x) || '-') + ' ' + (window.MediaSource ? MediaSource.isTypeSupported(x) : '-'); }); }
  return JSON.stringify(o);
} + ')()';
function mail(o, cb, last) { // a computer that sleeps for a moment gets a second chance
  var pc = '', done = false; function end(ok) { if (done) return; done = true; if (ok || last || !pc) cb(ok); else setTimeout(function () { mail(o, cb, true); }, 3000); } pc = computer(); if (!pc) { end(false); return; }
  var b = buf(JSON.stringify(o)), r = http.request({ host: pc, port: OFFER, path: '/report', method: 'POST', agent: false, headers: { 'Content-Type': 'application/json', 'Content-Length': b.length } }, function (q) { q.resume(); end(q.statusCode === 200); });
  r.on('error', function () { end(false); }); r.setTimeout(4000, function () { r.abort(); end(false); }); r.end(b);
}

// ---- small WebSocket client, enough for the debugger
function socket(host, port, where, on) {
  var s = net.connect(port, host), head = true, inb = new Buffer(0), parts = [];
  function frame(op, d) {
    var n = d.length, k = crypto.randomBytes(4), h, i; if (n < 126) { h = new Buffer(2); h[1] = 128 | n; } else if (n < 65536) { h = new Buffer(4); h[1] = 254; h.writeUInt16BE(n, 2); } else { h = new Buffer(10); h[1] = 255; h.writeUInt32BE(0, 2); h.writeUInt32BE(n, 6); }
    h[0] = 128 | op; var m = new Buffer(n); for (i = 0; i < n; i++) m[i] = d[i] ^ k[i & 3]; s.write(Buffer.concat([h, k, m]));
  }
  s.setNoDelay(true);
  s.on('connect', function () { s.write('GET ' + where + ' HTTP/1.1\r\nHost: ' + host + ':' + port + '\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ' + crypto.randomBytes(16).toString('base64') + '\r\n\r\n'); });
  s.on('error', function () {}); s.on('close', function () { on.close(); });
  s.on('data', function (d) {
    inb = inb.length ? Buffer.concat([inb, d]) : d;
    if (head) { var e = inb.toString('binary').indexOf('\r\n\r\n'); if (e < 0) return; if (!/^HTTP\/1\.1 101/.test(inb.toString('ascii', 0, 20))) { s.destroy(); return; } head = false; inb = inb.slice(e + 4); on.open(); }
    while (inb.length >= 2) {
      var n = inb[1] & 127, o = 2; if (n === 126) { if (inb.length < 4) return; n = inb.readUInt16BE(2); o = 4; } else if (n === 127) { if (inb.length < 10) return; n = inb.readUInt32BE(2) * 4294967296 + inb.readUInt32BE(6); o = 10; }
      if (inb.length < o + n) return; var op = inb[0] & 15, fin = inb[0] & 128, b = inb.slice(o, o + n); inb = inb.slice(o + n);
      if (op === 8) { s.destroy(); return; } if (op === 9) { frame(10, b); continue; } if (op === 10) continue;
      parts.push(b); if (fin) { var t = Buffer.concat(parts).toString('utf8'); parts = []; on.message(t); }
    }
  });
  return { send: function (o) { frame(1, buf(JSON.stringify(o))); }, end: function () { s.destroy(); } };
}

// ---- adds the script to every page and frame, as early as the page exists
function attach(n, hosts, port, tries, most, lost) {
  if (n !== run) return; var ip = hosts[tries % hosts.length];
  function again() { if (n !== run) return; if (tries > (most || 60)) { if (lost) lost(); else fail(n, T('No connection to the page (port ') + port + ').'); } else setTimeout(function () { attach(n, hosts, port, tries + 1, most, lost); }, 150); }
  var r = http.get({ host: ip, port: port, path: '/json', agent: false }, function (res) {
    var d = ''; res.on('data', function (c) { d += c; }); res.on('end', function () {
      var l = null; try { l = JSON.parse(d); } catch (e) {} l = l && l.filter(function (p) { return p.webSocketDebuggerUrl && (p.type === 'page' || !p.type); })[0]; if (!l) { again(); return; }
      var id = 0, calls = {}, lateT = null, ws = socket(ip, port, l.webSocketDebuggerUrl.replace(/^ws:\/\/[^\/]+/, ''), { open: ready, close: closed, message: message });
      function send(m, p, f) { calls[++id] = f || null; ws.send({ id: id, method: m, params: p || {} }); }
      function ready() {
        send('Page.enable'); traffic_(true); send('Runtime.evaluate', { expression: 'navigator.userAgent' }, function (e, r) { if (!e && r.result && r.result.type === 'string') own = ownName(r.result.value); }); send('Runtime.enable'); send('Page.addScriptToEvaluateOnLoad', { scriptSource: BEGAN }); addScript();
        send('Runtime.evaluate', { expression: '0' }, function () { if (n === run) { door = { hosts: [ip], port: port }; state.attached = true; state.busy = false; state.error = ''; if (failed_) { failed_ = false; send('Page.navigate', { url: HOME + '?' + Date.now() + '#failed' }); } started = way.way + '-' + (Date.now() - since) + 'ms-pages' + pages; } });
      }
      // The engine reports every piece of data that arrives, hundreds a second while a film loads. Only the list of failed requests in a
      // problem report needs that, and the other name for old sites: so it is on while a page comes in and when a film gets stuck.
      var hears = false, hearsT = null;
      function traffic_(on, ms) { clearTimeout(hearsT); if (on && !hears) send('Network.enable', { maxTotalBufferSize: 1, maxResourceBufferSize: 1 }); if (on) { hears = true; if (ms) hearsT = setTimeout(function () { traffic_(false); }, ms); } else if (named) hearsT = setTimeout(function () { traffic_(false); }, 20000); else { hears = false; send('Network.disable'); } }
      var added = null; // the script with the settings in front of it, for every page that opens from now on
      function whole() { return 'window.__tvset=' + JSON.stringify({ cursor: setting('cursor'), remote: setting('remote'), ads: setting('ads'), fixes: setting('fixes'), results: setting('results'), hide: setting('hide'), dark: setting('dark'), subs: setting('subs'), size: setting('size'), sizes: settings.sizes || {} }) + ';' + words.put(script, setting('lang')) + '\n//# sourceURL=tvweb.js'; }
      // The debugger may stop in this script only. Chromium 56 crashes when it stops at some errors of a page itself, such as a
      // refused fetch, so every script with an address counts as a "black box"; this one has none.
      var BEGAN = 'window.__tvbegan=performance.now()', HALT = "if(location.protocol!=='file:'&&!/^(www\\.)?google\\./.test(location.hostname)&&!window.__tvhalt)(function(){var s=document.createDocumentFragment(),t='';s.addEventListener('a',function(){throw t});Object.defineProperty(window,'__tvhalt',{value:function(x){t=x;s.dispatchEvent(new Event('a'))}})})();";
      function addScript() { if (added) send('Page.removeScriptToEvaluateOnLoad', { identifier: added }); send('Page.addScriptToEvaluateOnLoad', { scriptSource: whole() }, function (e, r) { added = e ? null : r.identifier; }); }
      var at = ''; // the site that is open
      live = { end: function () { ws.end(); }, settings: function () { addScript(); }, clear: function (what) { if (what === 'cookies') { send('Network.clearBrowserCookies'); send('Network.clearBrowserCache'); } },
        draw: function (code, ctx, cb_) { var t = setTimeout(function () { cb(''); }, 8000); function cb(d) { if (t) { clearTimeout(t); t = null; cb_(d); } } send('Runtime.evaluate', { expression: code, contextId: ctx, returnByValue: true, awaitPromise: true }, function (e, r) { cb(!e && r && r.result && typeof r.result.value === 'string' ? r.result.value : ''); }); } };
      // While another tab opens, what the page before still says is not its address. An answer without a page never ends that: the clock does.
      var moving = false, movingT = null;
      // Some servers end the connection at its second request (a header table of 0 in HTTP/2, which Chromium 56 does not heed). The engine then
      // gives up without a word and the old page stays. A page of which not even an answer came is asked for again.
      var came = true, aim = '', tries = 0;
      function lost() { came = true; if (answered) { aim = ''; return; } if (aim && tries++ < 4) send('Page.navigate', { url: aim }); else { aim = ''; send('Runtime.evaluate', { expression: 'window.__tvagain&&__tvagain()' }); } }
      function show() { aim = tabs[cur].u; tries = 0; moving = true; clearTimeout(movingT); movingT = setTimeout(function () { moving = false; }, 10000); rename(tabs[cur].u); send('Page.navigate', { url: tabs[cur].u }); }
      // the name has to fit before the first request: changed afterwards, the page is asked for twice, under two names
      function rename(u) { traffic_(true, 20000); if (freshT) arm(6000); var h = hostOf(u); if (h) { name(called(h)); stopper(wants(u)); } }
      var went = '', wentAt = 0;
      var maybe = false; // an address typed without http or https: https is asked first, http when that does not answer
      function visit(u, guess) { if (!/^https?:\/\//i.test(u) || u === went && Date.now() - wentAt < 1500) return; went = aim = u; tries = 0; wentAt = Date.now(); maybe = !!guess && /^https:/.test(u); rename(u); send('Page.navigate', { url: u }); }
      // how often Google turns a search down; no words of a search are kept
      function searched(more, why) { if (google.v !== VERSION) google = { v: VERSION, asked: 0, refused: 0, more: 0, moreRefused: 0, way: [], last: [] }; if (more) google[why ? 'moreRefused' : 'more']++; if (why) { google.refused++; google.last = google.last.concat({ at: new Date().toISOString(), why: why, next: !!more, asked: google.asked }).slice(-10); } else google.asked++;
        // how the last searches went: T typed, N next page, L a link or box of Google's own; the number of its cookies; "-" when refused
        var w = google.way = google.way || []; if (why) w[w.length - 1] = (w[w.length - 1] || '?').replace(/-?$/, '-'); else { w.push(more ? 'N' : Date.now() - wentAt < 15000 && /[?&]q=/.test(went) ? 'T' : 'L'); w.splice(0, w.length - 8); send('Network.getCookies', {}, function (e, r) { var i = w.length - 1; if (!e && r && r.cookies && i >= 0 && w[i].length < 3) w[i] = w[i].charAt(0) + r.cookies.length + w[i].slice(1); keepFile('google.json', google); }); }
        keepFile('google.json', google); }
      function tab(what, i) {
        i = Math.floor(+i); if (what === 'new' || what === 'secret') { if (tabs.length >= 8) return false; tabs.splice(++cur, 0, { u: HOME, t: 'Featured', secret: what === 'secret' }); show(); return false; }
        if (!tabs[i]) return false; if (what === 'go') { cur = i; show(); return false; }
        tabs.splice(i, 1); if (!tabs.length) tabs = [{ u: HOME, t: 'Featured' }]; if (i < cur) { cur--; return true; } if (i > cur) return true; cur = Math.min(cur, tabs.length - 1); show(); return false;
      }
      function starred(u) { return marks.some(function (m) { return m.u === u; }); }
      function star(m) { m = { u: String(m.u), t: String(m.t).slice(0, 200), icon: String(m.icon || '') }; if (starred(m.u)) marks = marks.filter(function (x) { return x.u !== m.u; }); else if (/^https?:/.test(m.u)) marks.unshift(m); keepFile('bookmarks.json', marks); }
      function bar(ctx) { send('Runtime.evaluate', { expression: 'window.__tvui&&__tvui(' + text_({ tabs: tabs.map(function (t) { return { t: t.t === 'Featured' && t.u === HOME ? T(t.t) : t.t, icon: t.icon, u: t.u, secret: t.secret }; }), cur: cur, star: starred(tabs[cur].u) }) + ')', contextId: ctx }); }
      function closed() { if (n === run && state.attached) { state.attached = false; state.busy = false; attach(n, [ip], port, 0, 20, function () {}); } else if (n === run && state.busy) again(); } // broken off: once more, unless the app has been closed
      // a few sites turn old browsers away by name although their page would work here
      var named = '', own = ''; // the name in use, '' = the TV's; the app's own, for Google
      function name(n) { if (named === n) return; traffic_(true, 20000); named = n; send('Network.setUserAgentOverride', { userAgent: n }); }
      function called(h) { return GOOGLE.test(h) ? own : old[h] ? NEWER : ''; }
      // Back and Forward: a page that is not kept any more is asked for again, so the name has to fit it before that
      function step(by, ctx) {
        send('Page.getNavigationHistory', {}, function (e, r) { var x = !e && r && r.entries && r.entries[r.currentIndex + by]; x = x ? x.url : e && by < 0 ? prior : ''; if (x) rename(x); send('Runtime.evaluate', { expression: 'window.__tvgo&&__tvgo()', contextId: ctx }); });
      }
      function newer(host, url, on) { // on: chosen in the menu; false = never by itself either
        if (on === false) { old[host] = 0; keepOld(); send('Network.clearBrowserCache'); name(''); send('Page.reload'); return; }
        if (on === undefined && host in old) return; old[host] = 1; keepOld(); send('Network.clearBrowserCache'); name(NEWER); // files kept from the visit under the old name would not fit
        send('Page.navigate', { url: /support|browser|update|upgrade|outdated/i.test(url.replace(/^https?:\/\/[^\/]+/, '')) ? url.replace(/^(https?:\/\/[^\/]+).*$/, '$1/') : url });
      }
      leave = function () { send('Page.navigate', { url: 'file:///index.html?exit=1' }); setTimeout(function () { if (n === run && state.attached) bridge('shell:0 was_kill ' + APP, { end: function () {} }); }, 2500); };
      // (Google is never asked a second time by itself: every search counts there, and Back shows the kept page)
      var prior = '', open_ = ''; // the page before this one
      function site(url) { turned = false; if (url !== open_) { prior = open_; open_ = url; } var h = /^https?:\/\/([^\/:?#]+)/.exec(url), was = named; if (!h) return; h = h[1]; at = h; if (/^(www\.)?google\.[a-z.]{2,6}$/.test(h)) { pauses(false); if (/^[^?#]+\/search\?/.test(url)) searched(/[?&]start=[1-9]/.test(url)); } name(called(h)); var w = wants(url); if (stopper(w) && w && needed(h) || named !== was && !GOOGLE.test(h) && (named === NEWER || was === NEWER)) send('Page.reload'); }
      // The debugger. While it is on, this engine reads every script of a page completely instead of only what runs: two to three times the
      // work and the memory. It is needed where a script that others wait for can be neither read nor run by the page itself. So a server
      // that is not known yet gets it (from its page's or frame's first request on), and where no such script turned up it stays off from
      // the next page on (quiet). One that needs it later after all is found out, and its page or frame is loaded once more.
      var scripts = { n: 0 }, forms = {}, posted = false; // the scripts of the open page and the numbers of their requests; the page was asked for with a form
      // needs, quiet: servers that need it, servers that do not; fresh: those being found out; over: frames that have come in, and when; ran: scripts that late() has run
      var stopping = false, haltId = null, turns = [], needs = readFile('needs.json', {}), quiet = readFile('quiet.json', {}), fresh = {}, freshT = null, over = {}, begun = 0, peeked = 0, ran = {};
      function hostOf(u) { u = /^https?:\/\/([^\/:?#]+)/i.exec(u); return u ? u[1].toLowerCase() : ''; }
      function needed(h) { return needs[h] > Date.now() - 2592000000; } // a month, then once more without
      function wants(u) { var h = hostOf(u); return !!h && u.indexOf(HOME.slice(0, -10)) !== 0 && !GOOGLE.test(h) && (needed(h) || !quiet[h]); }
      // servers whose pages and frames have been read to their end with the debugger there and without a use for it
      function learn() {
        freshT = null; var t = Date.now(), n = 0, k;
        Object.keys(fresh).forEach(function (h) {
          if (t - begun < 30000 && Object.keys(from).some(function (i) { return from[i] === h && !(t - over[places[i]] > 1000); })) return;
          delete fresh[h]; if (!needed(h) && !quiet[h]) { quiet[h] = t; n++; }
        });
        if (n) { k = Object.keys(quiet); if (k.length > 500) k.sort(function (a, b) { return quiet[a] - quiet[b]; }).slice(0, k.length - 450).forEach(function (h) { delete quiet[h]; }); keepFile('quiet.json', quiet); }
        if (Object.keys(fresh).length) arm(3000); else if (!Object.keys(from).some(function (i) { return needed(from[i]); })) stopper(false);
      }
      function arm(ms) { clearTimeout(freshT); freshT = setTimeout(learn, ms); }
      // a frame that comes long after its page, such as a player after a press: the requests are not listened to any more by then
      function peek() {
        if (stopping || hears || Date.now() - peeked < 300) return; peeked = Date.now();
        Object.keys(places).slice(0, 8).forEach(function (i) { send('Runtime.evaluate', { expression: '[].map.call(document.querySelectorAll("iframe"),function(f){return f.src}).join("\\n")', contextId: +i, returnByValue: true }, function (e, r) { if (!e && r.result && String(r.result.value || '').split('\n').some(wants)) stopper(true); }); });
      }
      function stopper(on) { // told before a page is asked for; true = it was the other way round
        if (stopping === on) return false; stopping = on; failed = [];
        if (!on) { if (haltId) send('Page.removeScriptToEvaluateOnLoad', { identifier: haltId }); haltId = null; send('Debugger.disable'); return true; }
        stops = true; send('Debugger.enable'); calm(); send('Debugger.setBlackboxPatterns', { patterns: ['.'] }); send('Debugger.setPauseOnExceptions', { state: 'uncaught' });
        send('Page.addScriptToEvaluateOnLoad', { scriptSource: HALT }, function (e, r) { haltId = e ? null : r.identifier; if (!stopping && haltId) { send('Page.removeScriptToEvaluateOnLoad', { identifier: haltId }); haltId = null; } }); return true;
      }
      function note_(h) { var o = {}; if (quiet[h]) { delete quiet[h]; keepFile('quiet.json', quiet); } if (!h || needed(h)) return; Object.keys(needs).filter(needed).slice(-200).forEach(function (k) { o[k] = needs[k]; }); needs = o; needs[h] = Date.now(); keepFile('needs.json', needs); }
      // from now on with it at the server of this frame; cb where the frame cannot be loaded again: it was written by another page, or a form was sent for it
      function need(ctx, late, cb) { // late: the frame began before the debugger was there
        var h = from[ctx] || at, t = Date.now(); note_(h); if (stopping && !late || !h) { cb(); return; }
        if (ran['away ' + ctx]) return; // on its way already
        turns = turns.filter(function (x) { return t - x.t < 20000; }); if (posted || turns.filter(function (x) { return x.h === h; }).length > 1) { cb(); return; } turns.push({ t: t, h: h }); stopper(true);
        send('Runtime.evaluate', { expression: '(function(){var w=!/^http/.test(location.protocol);try{w=w||parent!==self&&parent.location.href===location.href}catch(e){}if(!w)setTimeout(function(){location.reload()});return w})()', contextId: ctx, returnByValue: true }, function (e, r) { if (e || r.result && r.result.value !== false) { delete ran['away ' + ctx]; cb(); } }); ran['away ' + ctx] = 1;
      }
      // the text of a script that this engine cannot read, or '' where that was not what went wrong
      function source(url, ctx, src, cb) {
        function judge(t) { send('Runtime.compileScript', { expression: t, sourceURL: '', persistScript: false }, function (e, r) { cb(e || r.exceptionDetails ? t : ''); }); }
        function held(e, r, next) { if (!e && r && !r.base64Encoded && (r.content || r.body)) judge(r.content || r.body); else next(); }
        function page(next) { send('Page.getResourceContent', { frameId: places[ctx], url: url }, function (e, r) { held(e, r, next); }); }
        // the engine lets go of a script that has run; asked for as a preload it comes from the store on the disk and is held
        function again() { send('Runtime.evaluate', { expression: '(function(u){return new Promise(function(ok){var l=document.createElement("link");l.rel="preload";l.as="script";l.onload=l.onerror=function(){setTimeout(function(){l.remove()},3000);ok(1)};l.href=u;(document.head||document.documentElement).appendChild(l)})})(' + text_(url) + ')', contextId: ctx, awaitPromise: true }, function () { page(function () { if (/^http/.test(url)) note_(from[ctx] || at); cb(''); }); }); } // out of reach: with the debugger from the next visit on
        if (src) judge(src); else if (scripts[url]) send('Network.getResponseBody', { requestId: scripts[url] }, function (e, r) { held(e, r, function () { page(again); }); }); else page(again);
      }
      // first stop: the text of the script that has just failed
      // Chromium 56 can crash when it is stopped at errors of the page itself, so the first one switches
      // the stops off until the next page; scripts are repaired without them then (late, job)
      var stops = true, main = '';
      function calm() { if (stopping) send('Debugger.setBreakpointsActive', { active: false }); } // forgotten when a site opens in a new process; players that find "debugger;" stopping show no film
      function pauses(on) { if (!stopping || on === stops) return; stops = on; send('Debugger.setPauseOnExceptions', { state: on ? 'uncaught' : 'none' }); }
      function take(ctx, url) {
        var f = null, i; for (i = failed.length - 1; i >= 0 && !f; i--) if (failed[i].url === url) f = failed.splice(i, 1)[0]; if (!f) { send('Debugger.resume'); return; } note_(from[ctx || f.executionContextId] || at);
        send('Debugger.getScriptSource', { scriptId: f.scriptId }, function (e, r) {
          if (!e && r.scriptSource) { var k = ++jobs.n; ctx = ctx || f.executionContextId; jobs[k] = { src: r.scriptSource, url: f.url, ctx: ctx }; delete jobs[k - 8]; send('Runtime.evaluate', { expression: 'window.__tvjob=' + k, contextId: ctx }); }
          send('Debugger.resume');
        });
      }
      // second stop: runs the rewritten one in its place
      function give(k) {
        var j = jobs[k]; if (j) { note_(from[j.ctx] || at); work(j); if (j.code) execute(j.code, j.url, j.ctx); delete jobs[k]; } send('Debugger.resume');
      }
      function execute(code, url, ctx) { send('Runtime.evaluate', { expression: 'window.__tvok=true', contextId: ctx }); send('Runtime.evaluate', { expression: wire(code) + '\n//# sourceURL=' + url, contextId: ctx }); }
      // a script that needs no stop: read, rewritten and run while the page goes on
      function afterwards(k, url, ctx, stop, src) { // stop: others wait for it, so it has to run in its place
        var f = null, i; for (i = failed.length - 1; i >= 0 && !f; i--) if (failed[i].url === url) f = failed.splice(i, 1)[0];
        function say(on) { if (k >= 0) send('Runtime.evaluate', { expression: '__tvlater(' + k + ',' + on + ')', contextId: ctx }); }
        function go(t) { var j = { src: t, url: url }; if (t) work(j); function run() { if (j.code) { say(true); execute(j.code, url, ctx); } say(false); } if (j.code && stop) need(ctx, stop === 2, run); else run(); }
        if (f) send('Debugger.getScriptSource', { scriptId: f.scriptId }, function (e, r) { go(!e && r.scriptSource || ''); }); else if (ran[ctx + ' ' + url]) { ran[ctx + ' ' + url]--; say(false); } else source(url, ctx, src, go);
      }
      // scripts whose page could not stop, such as one written by a script that was being repaired: late is better than never
      function late() {
        lateT = null; var f = failed.shift(); if (!f) return;
        send('Debugger.getScriptSource', { scriptId: f.scriptId }, function (e, r) { var k = f.executionContextId + ' ' + f.url, j = { src: !e && r.scriptSource || '', url: f.url }; if (j.src) ran[k] = (ran[k] || 0) + 1; if (j.src && !given[digest(j.src)]) { work(j); if (j.code) execute(j.code, j.url, f.executionContextId); } late(); });
      }
      var places = {}, from = {}; // the open page and its frames, and their servers
      function report(o, ctx) {
        var ids = Object.keys(places), left = ids.length, l = [], over = false; function end() {
          if (over) return; over = true; mail({ version: VERSION, debugger: stopping, page: bare(o.page), google: google, errors: trail, frames: l }, function (ok) { send('Runtime.evaluate', { expression: 'window.__tvnote&&__tvnote(' + ok + ')', contextId: ctx }); });
        }
        setTimeout(end, 3000); if (!left) end(); ids.forEach(function (i) { send('Runtime.evaluate', { expression: LOOK, contextId: +i, returnByValue: true }, function (e, r) { try { l.push(JSON.parse(r.result.value)); } catch (x) {} if (!--left) end(); }); });
      }
      // a page or a frame is asked for: the debugger has to be there before its first script. Everything else may turn out to be a script
      function request(t) {
        var u = /"request":\{"url":("(?:[^"\\]|\\.)+")/.exec(t), i; if (!u) return; u = u[1].indexOf('\\') < 0 ? u[1].slice(1, -1) : JSON.parse(u[1]); if (!/^http/.test(u)) return;
        if (t.slice(-40).indexOf('"type":"Document"') > 0) { i = /"frameId":"([^"]+)"/.exec(t); if (i) forms[i[1]] = t.indexOf('"method":"POST"') > 0; if (wants(u)) stopper(true); else if (i && i[1] === main) stopper(false); }
        else if (!/\.(png|jpe?g|gif|webp|svg|ico|css|woff2?|ttf|m3u8|ts|m4s|mp4|json)([?#]|$)/i.test(u) && (i = /"requestId":"([^"]+)"/.exec(t))) { scripts[u] = i[1]; if (++scripts.n > 400) scripts = { n: 0 }; }
      }
      function message(t) {
        var k = t.slice(0, 60); if (k.indexOf('"Network.') > 0) {
          if (k.indexOf('requestWillBeSent"') > 0) request(t);
          traffic(k, t); return;
        } if (k.indexOf('"Debugger.scriptParsed"') > 0 || k.indexOf('"Debugger.resumed"') > 0 || k.indexOf('"Page.') > 0 && k.indexOf('"Page.frameNavigated') < 0 && k.indexOf('"Page.frameSt') < 0 && k.indexOf('"Page.domC') < 0) return;
        var m; try { m = JSON.parse(t); } catch (e) { return; } var p = m.params, f;
        if (m.method === 'Page.frameNavigated') { if (!p.frame.parentId) { came = true; aim = ''; tries = 0; calm(); trail = []; scripts = { n: 0 }; fresh = {}; ran = {}; clearTimeout(freshT); over = {}; begun = Date.now(); posted = !!forms[p.frame.id]; forms = {}; main = p.frame.id; moving = false; if (maybe) { maybe = false; if (/^(data:text\/html,chromewebdata|chrome-error:)/.test(p.frame.url)) { visit('http' + went.slice(5)); return; } } site(p.frame.url); } return; }
        if (m.method === 'Page.frameStoppedLoading') { over[p.frameId] = Date.now(); if (p.frameId === main && !came) lost(); else if (stopping && !freshT) arm(1500); return; }
        if (m.method === 'Page.domContentEventFired') { over[main] = Date.now(); if (stopping && !freshT) arm(1500); return; } // no script holds up another one after that
        if (m.method === 'Page.frameStartedLoading') { delete over[p.frameId]; if (p.frameId === main) { came = answered = false; traffic_(true, 20000); calm(); pauses(true); } else peek(); return; }
        if (m.method === 'Inspector.targetCrashed') { stops = true; send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/home.html#crash' }); return; }
        if (m.id) { f = calls[m.id]; delete calls[m.id]; if (f) f(m.error, m.result); return; }
        if (m.method === 'Debugger.scriptFailedToParse') { if (p.url && !p.hasSourceURL) { failed.push(p); clearTimeout(lateT); lateT = setTimeout(late, 400); } }
        else if (m.method === 'Debugger.paused') { f = p.reason === 'exception' && p.data && p.data.value; f = /^tvweb-(\d) (.*)$/.exec(f || ''); if (f && f[1] === '1') { f = /^(\d+) (.*)$/.exec(f[2]); take(+f[1], f[2]); } else if (f) give(+f[2]); else { pauses(false); send('Debugger.resume'); } }
        else if (m.method === 'Runtime.executionContextDestroyed') { delete places[p.executionContextId]; delete from[p.executionContextId]; } else if (m.method === 'Runtime.executionContextsCleared') { places = {}; from = {}; }
        else if (m.method === 'Runtime.exceptionThrown') { f = p.exceptionDetails || {}; noted('error ' + (f.exception && f.exception.description || f.text) + ' ' + bare(f.url) + ':' + f.lineNumber);
          var c0 = f.stackTrace && f.stackTrace.callFrames[0]; if (!(c0 && c0.scriptId === f.scriptId) && /SyntaxError/.test(f.exception && f.exception.description || f.text) && scripts[f.url] && f.executionContextId) setTimeout(afterwards, stopping ? 700 : 0, -1, f.url, f.executionContextId); } // where the page did not see to it by itself
        else if (m.method === 'Runtime.consoleAPICalled') {
          if (p.type === 'error') noted('page says: ' + p.args.map(function (a) { return a.value === undefined ? a.description || a.type : a.value; }).join(' '));
          if (p.type !== 'debug' || !p.args[0] || p.args[0].value !== SIGN) return; var q, c; try { q = JSON.parse(p.args[1].value); } catch (e) { return; }
          if (q.later !== undefined) { afterwards(Math.floor(+q.later), String(q.url), p.executionContextId, +q.stop, String(q.src || '')); return; }
          if (q.job) { var w = jobs[+q.job]; if (w) { delete jobs[+q.job]; work(w); f = function () { execute(w.code, w.url, w.ctx || p.executionContextId); }; if (w.code && q.stop) need(p.executionContextId, q.stop === 2, f); else if (w.code) f(); } return; }
          if (q.speed) { speed = ['s', 'l', 'c', 'p', 'k', 'n', 'd'].map(function (k) { return k + String(q.speed[k]).replace(/[^\d\/.]/g, '').slice(0, 9); }).join('-'); if (Date.now() - spedAt > 60000) { spedAt = Date.now(); keepFile('speed.json', { v: VERSION, s: speed }); } return; }
          if (q.film) { var fm = readFile('film.json', {}); if (fm.v !== VERSION) fm = { v: VERSION }; ['m', 'w', 's', 'j', 'a', 'z', 'f', 'p'].forEach(function (k) { var y = +q.film[k]; if (y > 0 && y < 1e5) fm[k] = (fm[k] || 0) + y; }); keepFile('film.json', fm); return; }
          if (q.ui && !fine && String(q.ui.u).indexOf(HOME) === 0) { fine = true; host.good(); }
          if (q.ui) { if (moving && String(q.ui.u) !== tabs[cur].u) return; moving = false; var tt = tabs[cur]; tt.u = String(q.ui.u); tt.t = String(q.ui.t).slice(0, 200); tt.icon = String(q.ui.icon || ''); bar(p.executionContextId); homeCtx = tt.u.indexOf(HOME) === 0 ? p.executionContextId : 0; clearTimeout(fillT); if (homeCtx) fillT = setTimeout(fill, 5000); return; }
          if (q.tab) { if (tab(q.tab, q.i)) bar(p.executionContextId); return; }
          if (q.star) { star(q.star); bar(p.executionContextId); return; }
          if (q.go) { visit(String(q.go), q.guess); return; }
          if (q.step) { step(q.step < 0 ? -1 : 1, p.executionContextId); return; }
          if (q.refused) { turned = true; searched(!!q.next, String(q.refused).slice(0, 5)); return; }
          if (q.to) { if (freshT) arm(6000); if (wants(String(q.to))) stopper(true); return; } // a link to another server has been pressed
          if (q.again) { Object.keys(from).forEach(function (i) { delete quiet[from[i]]; }); stopper(true); return; } // Reload in the bar: something may be wrong with the page
          if (q.exit) { leave(); return; }
          if (q.stuck) { traffic_(true, 30000); return; }
          if (q.report) { report(q.report, p.executionContextId); return; }
          if (q.subs) { change('subs', q.subs); return; }
          if (q.size) { var z = Math.round(+q.size); if (z >= 50 && z <= 300 && q.host === at) { settings.sizes = settings.sizes || {}; if (z === setting('size')) delete settings.sizes[at]; else settings.sizes[at] = z; keepFile('settings.json', settings); addScript(); } return; }
          if (q.seen) { if (!tabs[cur].secret) seen(q.seen, p.executionContextId); return; }
          if (q.old) { newer(String(q.old), String(q.url), q.on); return; }
          try { c = convert(String(q.src), String(q.url), true); c = text_(c.deps) + ',' + wire(c.code); } catch (e) { c = 'null,' + text_(String(e.message)); }
          send('Runtime.evaluate', { expression: '__tvm(' + (+q.id) + ',' + c + ')\n//# sourceURL=' + String(q.url).split('\n')[0], contextId: p.executionContextId });
        } else if (m.method === 'Runtime.executionContextCreated') {
          var x = p.context; if (/^file:/.test(x.origin || '')) return; // normally there already
          if (!x.auxData || x.auxData.isDefault !== false) { places[x.id] = x.auxData && x.auxData.frameId || 1; f = from[x.id] = hostOf(x.origin || ''); if (stopping && f) { fresh[f] = 1; if (!freshT) arm(3000); } }
          send('Runtime.evaluate', { expression: 'window.__tvctx=' + x.id + ';typeof __tvm', contextId: x.id, returnByValue: true }, function (e, r) { if (!e && r.result && r.result.value === 'undefined') send('Runtime.evaluate', { expression: whole(), contextId: x.id }); });
        }
      }
    });
  }); r.on('error', again); r.setTimeout(3000, function () { r.abort(); });
}

function open(q, cb) {
  if (state.busy) { cb({ ok: true }); return; } if (store) tiles.learn(store);
  developer(function (ok) {
    if (!ok) { cb({ error: T('Developer mode is needed: in Apps press 1 2 3 4 5, set Host PC IP to 127.0.0.1, then unplug the TV for a minute.') }); return; }
    var n = ++run, hosts = [], i = os.networkInterfaces(), k; failed = []; state.busy = true; state.attached = false; state.error = '';
    if (/^\d+(\.\d+){3}$/.test(q.ip || '')) hosts.push(q.ip); for (k in i) i[k].forEach(function (a) { if (a.family === 'IPv4' && !a.internal && hosts.indexOf(a.address) < 0) hosts.push(a.address); }); hosts.push('127.0.0.1');
    state.leave = false; pages = 1; since = Date.now(); way = readFile('start.json', {}); if (way.version !== VERSION) way = { version: VERSION, way: 'stay' };
    function again(wait) { setTimeout(function () { state.leave = false; if (n === run) debugLaunch(q.v || '', function (e, port) { if (e) fail(n, e); else attach(n, hosts, port, 0); }); }, wait); }
    if (way.way !== 'stay') { cb({ ok: true, leave: true }); again(800); return; }
    // First the debugger is asked for while the app stays open. A TV that does not do that gets the longer way,
    // now and from then on: the app closes and the TV starts it again.
    cb({ ok: true }); function other() { if (n !== run) return; way.way = 'leave'; keepFile('start.json', way); state.leave = true; again(2600); }
    debugLaunch(q.v || '', function (e, port) { if (n !== run) return; if (e) other(); else attach(n, hosts, port, 0, 36, other); }, 4000);
  });
}
var speed = '', spedAt = 0; // how the pages ran on this TV, see tellSpeed() in src/tvblock.js
var way = {}, since = 0, started = '', pages = 1; // pages: 2 when the TV started the app again // how the app got its debugger and how many ms that took; the update check tells the computer

// Started by the TV for the tiles and not by the app: does that and ends, before the TV ends it
var alone = null, fine = false, links = [];
function used() { if (alone) { clearTimeout(alone); alone = null; } }
// handed: what the version before hands over when an update takes its place
module.exports.onStart = function (handed) {
  if (server) return; openStore(); if (store) { keepOwn(); awake(); }
  if (!handed) alone = setTimeout(function () { host.skip(); tiles.publish(store || '', function () { try { tizen.application.getCurrentApplication().exit(); } catch (e) {} }); }, 15000);
  script = lists.put(host.read('service/main.js'), readFile('ads.json', null), VERSION).replace('__SIGN__', SIGN); // its texts are put in by words.js
  var home = host.read('home.html'), tries = 0;
  server = http.createServer(function (q, r) {
    used(); var u = require('url').parse(q.url, true);
    function json(o) { r.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(o)); }
    function own(o) { r.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(o)); }
    function text(c) { r.writeHead(c ? 200 : 204, { 'Content-Type': 'text/plain; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); r.end(c || ''); }
    if (q.headers.host !== '127.0.0.1:' + PORT) { r.writeHead(403); r.end(); return; } // a site whose name was made to lead here
    if (u.pathname === '/job') { if (jobs[u.query.id]) work(jobs[u.query.id]); text('ok'); return; }
    // style sheets that src/layout.js has converted: kept for the site that sent them, and handed to nobody else
    if (u.pathname === '/css') {
      var from = /^https?:\/\/[^\/]+/.exec(q.headers.origin || q.headers.referer || ''), key = String(u.query.k || ''), file = store && from && /^[\d.-]{10,90}$/.test(key) && path.join(store, digest(['css', from[0], key].join('\n'))); if (!file) { text(''); return; }
      if (q.method === 'POST') { var part = [], sum = 0; q.on('data', function (x) { sum += x.length; if (sum < 2097152) part.push(x); }); q.on('end', function () { if (sum && sum < 2097152) fs.writeFile(file, Buffer.concat(part), function () {}); text(''); }); return; }
      fs.readFile(file, function (e, d) { text(e ? '' : d); }); return;
    }
    if (u.pathname === '/js' && q.method === 'POST') {
      var b = [], all = 0; q.on('data', function (x) { all += x.length; if (all < 8388608) b.push(x); else b = []; }); q.on('end', function () { if (all >= 8388608) { text(''); return; } var j = { src: Buffer.concat(b).toString('utf8'), url: u.query.url || '' }; work(j); if (j.code && j.url) { if (++givenN > 500) { given = {}; givenN = 1; } given[digest(j.src)] = 1; for (var i = failed.length - 1; i >= 0; i--) if (failed[i].url === j.url) { j.ctx = failed.splice(i, 1)[0].executionContextId; break; } j.ctx = +u.query.ctx || j.ctx; var k = ++jobs.n; jobs[k] = j; delete jobs[k - 8]; r.setHeader('X-Job', String(k)); r.setHeader('Access-Control-Expose-Headers', 'X-Job'); } text(j.code); }); return;
    }
    // Only the start screen may ask for these. How far an update is may be asked without the sign: by the page of the version before.
    if (/^\/(exit|recent|update|history|settings|marks)$/.test(u.pathname) && q.headers['x-tvweb'] !== OWN && !(u.pathname === '/update' && u.query.progress)) { r.writeHead(403); r.end(); return; }
    if (u.pathname === '/exit') { json({ ok: true }); if (leave) leave(); if (job && job.over && job.part === 1) setTimeout(function () { try { tizen.application.getCurrentApplication().exit(); } catch (e) {} }, 4000); return; }
    if (u.pathname === '/recent') { if (u.query.clear) recent = []; else if (u.query.remove) recent = recent.filter(function (x) { return x.u !== u.query.remove; }); if (u.query.clear || u.query.remove) { keepRecent(true); home_(); } own(recent); return; }
    if (u.pathname === '/history') { if (u.query.clear) { past = []; recent = []; keepRecent(true); home_(); } else if (u.query.remove) { var gone = past.filter(function (x) { return String(x.d) === u.query.remove; })[0]; past = past.filter(function (x) { return x !== gone; }); if (gone && !past.some(function (x) { return x.u === gone.u; })) { recent = recent.filter(function (x) { return x.u !== gone.u; }); keepRecent(true); home_(); } } // its picture on the TV's home screen goes too
      if (u.query.clear || u.query.remove) keepFile('history.json', past); own(past); return; }
    if (u.pathname === '/marks') {
      if (u.query.remove) marks = marks.filter(function (x) { return x.u !== u.query.remove; }); if (/^https?:/.test(u.query.add || '') && !marks.some(function (x) { return x.u === u.query.add; })) marks.push({ u: u.query.add, t: String(u.query.t || u.query.add), icon: '' });
      if (u.query.remove || u.query.add) keepFile('bookmarks.json', marks); own(marks); return;
    }
    if (/^\/sites\/[a-z]+\.jpg$/.test(u.pathname)) { var pic = function (e, d) { r.writeHead(e ? 404 : 200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=86400' }); r.end(e ? '' : d); }; fs.readFile(path.join(host.pack, u.pathname), function (e, d) { if (e && store) fs.readFile(path.join(store, u.pathname), pic); else pic(e, d); }); return; }
    if (u.pathname === '/settings') {
      if (u.query.set) change(u.query.set, u.query.v); if (u.query.clear === 'cookies' && live) live.clear('cookies');
      if (u.query.clear === 'scripts' && store) try { fs.readdirSync(store).forEach(function (f) { if (/^[0-9a-f]{40}$/.test(f)) fs.unlinkSync(path.join(store, f)); }); } catch (e) {}
      var a = allSettings(), k = readFile('ads.json', {}); a.version = VERSION; if (k.keys && k.v === VERSION) a.list = k.of; own(a); return;
    }
    if (u.pathname === '/update') { if (u.query.progress) { var j = { version: VERSION, attached: state.attached }; Object.keys(job || {}).forEach(function (k) { j[k] = job[k]; }); own(j); } else if (u.query.install) install(function (e, here) { if (here) r.on('finish', function () { setImmediate(next); }); own(e ? { error: e } : { ok: true, here: !!here }); }); else look(function (o, e) { own(o ? { version: o.version } : e ? { silent: true } : {}); }, !!u.query.now); return; }
    if (u.pathname === '/state') { if (u.query.first) pages++; state.dark = setting('dark'); json(state); } else if (u.pathname === '/open') { if (state.attached) json({ ok: true }); else open(u.query, json); }
    else if (u.pathname === '/home.html') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Frame-Options': 'DENY', 'Cache-Control': 'no-store' }); r.end(words.put(home, setting('lang')).replace('__OWN__', OWN).replace('<html lang="en">', '<html lang="' + setting('lang') + '">')); } else { r.writeHead(404); r.end(); }
  });
  server.on('connection', function (s) { links.push(s); s.on('close', function () { links.splice(links.indexOf(s), 1); }); });
  server.on('error', function () { if (handed && !stopped && ++tries < 50) setTimeout(function () { server.listen(PORT, '127.0.0.1'); }, 100); else server = null; }); server.listen(PORT, '127.0.0.1');
  if (!handed) return; failed_ = !!handed.failed; back = handed.from + 'to' + VERSION + '-here'; tabs = handed.tabs || tabs; cur = tabs[handed.cur] ? handed.cur : 0; if (!handed.door) return;
  way = { version: VERSION, way: 'here' }; since = handed.t; state.busy = true; var n = ++run; attach(n, handed.door.hosts, handed.door.port, 0);
};
module.exports.onStop = function () { // nothing of this version may go on when another takes its place
  run++; stopped = true; [later, adsT, alone, tilesT, fillT].forEach(clearTimeout); if (live && live.end) live.end(); live = leave = store = null; state.attached = false;
  if (server) server.close(); server = null; links.slice().forEach(function (s) { s.destroy(); });
};
