/* Started by the TV. Runs the service, app.js: the one of the package or a newer one that came as an update.
 * An update is one signed file in the app's folder on the TV (package.py makes it). It takes the place of home.html and of the files in
 * service/, but for this one, host.js and preview.js. The TV installs nothing for it, so the app stays open.
 * An update that does not start, that fails before the start page is there (20 s when it has just come, three starts later on), is dropped:
 * the one before it runs again, or the package. This file changes only with a package. When app.js needs something new from here, LOADER goes up here and in package.py. */
'use strict';
var fs = require('fs'), path = require('path'), os = require('os'), LOADER = 1, MOST = 3;
var PACK = path.join(__dirname, '..'), dir = null, running = null, guard = null, slow = null, PART, BEFORE, NOTE;
[process.env.TVWEB_CACHE, '/home/owner/share/tvweb', path.join(os.tmpdir(), 'tvweb')].some(function (d) {
  if (!d) return false; try { try { fs.mkdirSync(d); } catch (e) {} fs.writeFileSync(path.join(d, 'test'), ''); fs.unlinkSync(path.join(d, 'test')); dir = d; return true; } catch (e) { return false; }
});
if (dir) { PART = path.join(dir, 'part'); BEFORE = path.join(dir, 'part.before'); NOTE = path.join(dir, 'part.json'); }

function newer(a, b) { a = String(a).split('.'); b = String(b).split('.'); for (var i = 0; i < 3; i++) if ((+a[i] || 0) !== (+b[i] || 0)) return (+a[i] || 0) > (+b[i] || 0); return false; }
function note() { try { return JSON.parse(fs.readFileSync(NOTE, 'utf8')) || {}; } catch (e) { return {}; } }
function remember(o) { var n = note(); Object.keys(o).forEach(function (k) { n[k] = o[k]; }); try { fs.writeFileSync(NOTE, JSON.stringify(n)); } catch (e) {} }

// "TVWEB1 <signature>", a line feed, then packed JSON: { version, loader, files }. Throws when it is not ours, damaged or not newer than the package
function open(b) {
  var i = b.indexOf(10), h = b.toString('ascii', 0, Math.max(0, Math.min(i, 2000))).split(' '), v = require('crypto').createVerify('RSA-SHA256'), o; if (h[0] !== 'TVWEB1') throw new Error('kind');
  v.update(b.slice(i + 1)); if (!v.verify(fs.readFileSync(path.join(__dirname, 'update.pem'), 'utf8'), h[1] || '', 'base64')) throw new Error('signature');
  o = JSON.parse(require('zlib').gunzipSync(b.slice(i + 1)).toString('utf8')); if (o.loader > LOADER) throw new Error('loader');
  if (!newer(o.version, fs.readFileSync(path.join(__dirname, 'version.txt'), 'utf8').trim())) throw new Error('old'); return o;
}
function drop(v, e) {
  try { fs.renameSync(BEFORE, PART); } catch (x) { try { fs.unlinkSync(PART); } catch (y) {} }
  if (e.message === 'old') remember({ tries: 0 }); else remember({ tries: 0, bad: v || '?', why: String(e.message).slice(0, 100) });
}
function pick() {
  for (var i = 0, b, o; dir && i < 2; i++) {
    try { b = fs.readFileSync(PART); } catch (e) { return null; }
    o = null; try { o = open(b); if (note().tries >= MOST) throw new Error('start page not reached'); return o; } catch (e) { drop(o && o.version, e); }
  }
  return null;
}
// keeps an update for the next start; the one that runs now stays as the way back
function take(b, version) {
  if (!dir) throw new Error('folder'); var o = open(b); if (o.version !== version) throw new Error('version');
  fs.writeFileSync(PART + '.new', b); try { fs.renameSync(PART, BEFORE); } catch (e) {} fs.renameSync(PART + '.new', PART); remember({ tries: 0 });
}
function restart(given) { var was = running; running = null; try { was.onStop(); } catch (e) {} start(given); }
// until its start page is there, an error of an update ends the update and not the app
function watch(version, given) {
  guard = function (e) { calm(); drop(version, e || {}); restart(back(given)); }; process.on('uncaughtException', guard);
  if (given) slow = setTimeout(function () { guard(new Error('start page not reached')); }, 20000);
}
function calm() { if (guard) process.removeListener('uncaughtException', guard); clearTimeout(slow); guard = null; }
function back(given) { if (given) given.failed = true; return given; }
function fill(host, o) {
  host.dir = dir; host.pack = PACK; host.take = take; host.restart = restart; host.note = note;
  host.read = function (n) { if (!o) return fs.readFileSync(path.join(PACK, n), 'utf8'); if (typeof o.files[n] !== 'string') throw new Error('no file ' + n); return o.files[n]; };
  host.good = function () { if (o) { calm(); remember({ tries: 0 }); } }; // the start page is there
  host.skip = function () { if (o) remember({ tries: Math.max(0, (note().tries || 0) - 1) }); }; // started for something else than the start page
  return host;
}
// the package's service is an ordinary module; that of an update is read from the signed file, never from files that others could change
function load(o) {
  if (!o) { Object.keys(require.cache).forEach(function (k) { if (path.dirname(k) === __dirname && k !== __filename) delete require.cache[k]; }); fill(require('./host.js')); return require('./app.js'); }
  var mods = {}, host = fill({}, o);
  return (function req(id) {
    if (id === './host.js') return host; if (id.charAt(0) !== '.') return require(id); var n = 'service/' + id.slice(2), m = mods[n]; if (m) return m.exports; m = mods[n] = { exports: {} };
    require('vm').runInThisContext('(function(exports,require,module,tizen,webapis){' + host.read(n) + '\n})', { filename: o.version + '/' + n })(m.exports, req, m, typeof tizen === 'undefined' ? undefined : tizen, typeof webapis === 'undefined' ? undefined : webapis);
    return m.exports;
  })('./app.js');
}
function start(given) {
  for (var i = 0, o, app; i < 3; i++) {
    o = i < 2 ? pick() : null; app = null;
    try { if (o) remember({ tries: (note().tries || 0) + 1 }); app = load(o); if (o) watch(o.version, given); app.onStart(given); running = app; return; } catch (e) { calm(); if (!o) throw e; try { app.onStop(); } catch (x) {} drop(o.version, e); given = back(given); }
  }
}
module.exports.onStart = function () { if (!running) start(null); };
module.exports.onRequest = function () {};
module.exports.onStop = function () { calm(); var was = running; running = null; if (was) was.onStop(); };
