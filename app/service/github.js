/* Newer versions from GitHub, for a TV whose computer is off, and the lists of ad servers. Nothing about the TV or its pages is sent.
 * An update is signed: index.js checks that, and the TV that of a package. ES5, Node 4. */
'use strict';
var fs = require('fs'), path = require('path'), URL_ = require('url'), host = require('./host.js'), roots = null, repo = '';
try { repo = fs.readFileSync(path.join(host.pack, 'service', 'update-github.txt'), 'utf8').trim(); } catch (e) {}
if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) repo = '';
// the Node of a 2018 TV does not know today's certificate authorities
function known() { return roots || (roots = host.read('service/roots.pem').match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g)); }
function ask(method, u, left, cb, tell) { // cb(error, answer, body); tell(bytes so far, all bytes)
  var o = URL_.parse(u), done = false, q; function end(e, r, d) { if (!done) { done = true; cb(e, r, d); } }
  if (o.protocol !== 'https:' || !/^(github\.com|pgl\.yoyo\.org|([\w-]+\.)+githubusercontent\.com)$/.test(o.hostname)) { end('address'); return; }
  o = { hostname: o.hostname, port: 443, path: o.path, method: method, agent: false, ca: known(), headers: { 'User-Agent': 'TVWeb' } };
  try {
    q = require('https').request(o, function (r) {
      var to = r.headers.location, b = [], n = 0; if (method === 'GET' && r.statusCode >= 301 && r.statusCode <= 308 && to) { r.resume(); if (left) ask(method, URL_.resolve(u, to), left - 1, end, tell); else end('redirect'); return; }
      r.on('data', function (x) { n += x.length; if (n > 8388608) { end('size'); q.abort(); } else { b.push(x); if (tell) tell(n, +r.headers['content-length']); } });
      r.on('end', function () { var d = Buffer.concat(b); end(method === 'GET' && r.headers['content-length'] && +r.headers['content-length'] !== d.length ? 'cut off' : null, r, d); });
      r.on('aborted', function () { end('cut off'); });
    });
    q.on('error', function (e) { end(e.code || e.message); }); q.setTimeout(15000, function () { end('time'); q.abort(); }); q.end();
  } catch (e) { end(e.message); }
}
exports.on = !!repo;
// cb(error, version); without a release the version is ''
exports.latest = function (cb) {
  ask('HEAD', 'https://github.com/' + repo + '/releases/latest', 0, function (e, r) {
    var m = !e && /\/releases(?:\/tag\/v?(\d+\.\d+\.\d+))?$/.exec(r.headers.location || ''); if (m) cb(null, m[1] || ''); else cb(e || 'answer ' + r.statusCode);
  });
};
exports.get = function (u, cb) { ask('GET', u, 0, function (e, r, d) { cb(e || (r.statusCode === 200 ? null : 'status ' + r.statusCode), d); }); };
exports.fetch = function (version, name, cb, tell) { // name: TVWeb.wgt or TVWeb.update
  ask('GET', 'https://github.com/' + repo + '/releases/download/v' + version + '/' + name, 4, function (e, r, d) { cb(!e && r.statusCode === 200 && d.length > 1000 && d.toString('ascii', 0, 2) === (/wgt$/.test(name) ? 'PK' : 'TV') ? d : null); }, tell);
};
