/* The list of ad servers. One is built into main.js; a newer one is fetched once a week from those who keep the lists, and stays on the TV.
 * Also used by lists.js and build.js. The choice of names is the one of TVBlock's scripts/build.js (MIT, see licenses.txt). ES5, Node 4. */
'use strict';
var EASY = 'https://raw.githubusercontent.com/easylist/easylist/master/easylist/', LOWE = 'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=nohtml&showintro=0&mimetype=plaintext';
var WEEK = 6048e5, NAME = /^(?=.{4,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/;
// the large networks: always taken (the full list of EasyList is too long for a TV)
var LARGE = ('doubleclick.net googlesyndication.com googleadservices.com popads.net popcash.net propellerads.com adsterra.com exoclick.com exosrv.com ' +
  'juicyads.com trafficjunky.net adcash.com hilltopads.net clickadu.com mgid.com taboola.com outbrain.com revcontent.com a-ads.com bidvertiser.com monetag.com ' +
  'adnxs.com criteo.com pubmatic.com rubiconproject.com amazon-adsystem.com adsrvr.org openx.net zedo.com tsyndicate.com highperformanceformat.com ' +
  'profitablecpmgate.com onclickads.net adskeeper.com adspyglass.com galaksion.com ad-maven.com richads.com evadav.com dtscout.com').split(' ');
// a list with one of these in it is a mistake: no film would play and no page would open
var NEVER = ['google.com', 'google.com.tr', 'youtube.com', 'googlevideo.com', 'gstatic.com', 'googleapis.com', 'github.com', 'wikipedia.org', 'cloudflare.com', 'jsdelivr.net', 'jwpcdn.com', 'akamaized.net', 'cloudfront.net'];

function lines(t) { return t.split('\n').map(function (l) { return l.trim().toLowerCase(); }); }
function rules(l) { // ||name^ with any options but those for certain sites only
  return l.map(function (x) { return /^\|\|([a-z0-9.-]+)\^(?:\$(.*))?$/.exec(x); }).filter(function (m) { return m && !(m[2] || '').split(',').some(function (o) { return /^(domain=|~)/.test(o); }); }).map(function (m) { return m[1]; });
}
function names(popup, lowe) {
  var had = {}, l = rules(lines(popup)).concat(lines(lowe), LARGE).filter(function (n) { return NAME.test(n) && !had[n] && (had[n] = true); }).sort();
  if (l.length < 3000 || l.length > 15000) throw new Error(l.length + ' names'); NEVER.forEach(function (n) { if (had[n]) throw new Error(n); }); return l;
}
function keyOf(d) { // the same as in src/tvblock.js; build.js compares them
  var a = 0x9e3779b9 | 0, b = 0x85ebca6b | 0, i, c, t = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', o = '';
  for (i = 0; i < d.length; i++) { c = d.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
  a ^= a >>> 16; b ^= b >>> 13; for (i = 0; i < 3; i++) o += t.charAt(a >>> i * 6 & 63) + t.charAt(b >>> i * 6 & 63);
  return o;
}
function pack(l) { var had = {}; return l.map(keyOf).filter(function (k) { return !had[k] && (had[k] = true); }).sort().join(''); }

// main.js with the list that is on the TV; kept: what the service keeps of it, { v, t, keys }
function put(script, kept, version) {
  if (!kept || kept.v !== version || !/^[\w-]{18000,}$/.test(kept.keys || '') || kept.keys.length % 6) return script; var m = /"[\w-]{6000,}"/.exec(script); return m ? script.slice(0, m.index + 1) + kept.keys + script.slice(m.index + m[0].length - 1) : script;
}
function due(kept, version) { return !kept || kept.v !== version || !(Math.abs(Date.now() - kept.t) < WEEK); }
function refresh(get, cb) { // cb(error, keys)
  get(EASY + 'easylist_adservers_popup.txt', function (e, a) { if (e) { cb(e); return; } get(LOWE, function (e, b) { if (e) { cb(e); return; } var k; try { k = pack(names(a.toString('utf8'), b.toString('utf8'))); } catch (x) { cb(x.message); return; } cb(null, k); }); });
}
module.exports = { EASY: EASY, LOWE: LOWE, WEEK: WEEK, names: names, keyOf: keyOf, pack: pack, put: put, due: due, refresh: refresh };
