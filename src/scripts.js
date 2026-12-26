/* Page side of the script conversion. The service on the TV does the rewriting (transform.js):
 *  - a script this engine cannot read raises an error before the next script runs; the page stops there until the service has run the rewritten one
 *  - <script type="module"> and import() get a loader, as Chromium 56 has none
 *  - code given to workers is checked as well */
(function () {
  'use strict';
  var w = window, d = document, say = console.debug.bind(console), API = 'http://127.0.0.1:8099';
  if (w.__tvm) return;
  // every message of a page would be sent to the debugger, which costs time on a TV
  if (!'__DEBUG__') ['log', 'info', 'debug', 'warn', 'error', 'table', 'dir', 'trace', 'group', 'groupCollapsed', 'groupEnd', 'clear', 'count', 'time', 'timeEnd', 'dirxml', 'assert', 'timeStamp', 'profile', 'profileEnd'].forEach(function (k) { console[k] = function () {}; });

  Object.defineProperty(w, '__tvsay', { value: function (o) { say('__tvweb', JSON.stringify(o)); } });

  // ---- scripts that failed
  // The page hands the text to the service and runs the answer in the same place. It waits for the answer in a way that
  // keeps the other frames still too. Where it may not read the text or add a script, the debugger stops the page twice
  // instead: for the service to fetch the text, and to run the rewritten one.
  var job = 0; // the service keeps the rewritten script under this number
  function given(s, t) { // the script that the debugger runs now sees itself as the current one
    if (s) Object.defineProperty(d, 'currentScript', { configurable: true, get: function () { return s; } }); try { halt(t); } finally { if (s) delete d.currentScript; }
  }
  function halt(t) { if (w.__tvhalt) w.__tvhalt(t); } // a script of its own (service/index.js, HALT), the only one the debugger stops in
  function ask(how, path, body) { var x = new XMLHttpRequest(); x.open(how, path, false); x.send(body); job = +x.getResponseHeader('X-Job') || 0; return x.status === 200 ? x.responseText : null; }
  function put(c, was) { var s = d.createElement('script'), k = was.nonce || was.getAttribute('nonce'); if (k) s.setAttribute('nonce', k); s.text = c; if (was.parentNode) was.parentNode.insertBefore(s, was.nextSibling); /* behind it: scripts look for the element before them */ else (d.head || d.documentElement).appendChild(s); if (s.parentNode) s.parentNode.removeChild(s); }
  function inject(code, was, url) {
    w.__tvok = false; put('window.__tvok=true', was); if (!w.__tvok) return false;
    try { Object.defineProperty(d, 'currentScript', { configurable: true, get: function () { return was; } }); put(code + '\n//# sourceURL=' + url, was); } finally { delete d.currentScript; } return true;
  }
  // A program packed into eval() can hold signs that this engine cannot read: the script itself is fine then, what it unpacks
  // is not. It goes on from there, with the unpacked program converted. What was unpacked and run before stays as it is.
  function packed(c, s) {
    var i = c.search(/\beval\(function\(p,a,c,k,e,\w\)\{/), on = false; if (i < 0 || s.__tvpacked) return null; try { new Function(c.slice(0, i)); new Function(c); } catch (e) { return null; }
    s.__tvpacked = true; w.__tvun = function (t) { var bad = false; try { new Function(t); } catch (e) { bad = true; } if (!on && !bad) return ''; on = true; return bad && ask('POST', API + '/js?url=', t) || t; };
    return c.slice(i).replace(/\breturn p\}\(/g, 'return __tvun(p)}(');
  }
  function direct(s, url, far) {
    var c; try { if (!s.src) c = s.textContent; else if (far || s.crossOrigin !== null || new URL(s.src).origin === location.origin) c = ask('GET', s.src); var un = c && packed(c, s); if (un && inject(un, s, url)) return true; if (c) c = ask('POST', API + '/js?ctx=' + (w.__tvctx || 0) + '&url=' + encodeURIComponent(url), c); } catch (e) { c = null; }
    if (!c) return false; var k = job; if (inject(c, s, url)) return true;
    if (k) { given(s, 'tvweb-2 ' + k); if (!w.__tvok) { w.__tvsay({ job: +k }); return true; } } return w.__tvok === true; // the page allows no added scripts: the debugger runs it
  }
  // A script that may run at any time (async, or added by another script) needs no stop, and stops are what this engine can
  // crash at while a frame loads. The service runs it a moment later, and its "load" event waits until then.
  var held = [], again = false;
  d.addEventListener('load', function (e) { if (!again && held.some(function (h) { return h && h.s === e.target; })) e.stopImmediatePropagation(); }, true);
  function done(n) { var h = held[n]; if (!h) return; held[n] = null; again = true; try { h.s.dispatchEvent(new Event('load')); } finally { again = false; } }
  Object.defineProperty(w, '__tvlater', { value: function (n, on) {
    if (on && held[n]) { var s = held[n].s; Object.defineProperty(d, 'currentScript', { configurable: true, get: function () { return s; } }); } else { delete d.currentScript; done(n); }
  } });
  function later(s, url) { var n = held.push({ s: s }) - 1; setTimeout(function () { done(n); }, 10000); w.__tvsay({ later: n, url: url }); return true; }
  function fix() {
    var s = d.currentScript, url = s && s.src || location.href, any = !!(s && s.src && s.async); if (s && d.characterSet === 'UTF-8' && direct(s, url, !any)) return true;
    if (any) return later(s, url);
    w.__tvok = false; w.__tvjob = 0; halt('tvweb-1 ' + (w.__tvctx || 0) + ' ' + url);
    if (w.__tvjob) { try { ask('GET', API + '/job?id=' + w.__tvjob); } catch (e) {} given(s, 'tvweb-2 ' + w.__tvjob); if (w.__tvok) return true; }
    return !!(s && s.src && later(s, url)); // another frame is stopped at this moment
  }
  w.addEventListener('error', function (e) { if (e.target === w && /SyntaxError|^Script error/.test(e.message) && fix()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  // ---- modules
  var mods = {}, wait = {}, n = 0, map = {}, used = false, late = false;
  function resolve(s, base) { var k; if (map[s]) return map[s]; for (k in map) if (k.slice(-1) === '/' && s.indexOf(k) === 0) return map[k] + s.slice(k.length); if (!/^(\.{0,2}\/|[a-z][\w+.-]*:)/i.test(s)) throw new TypeError('Unknown module ' + s); return new URL(s, base).href; }
  function def(id, deps, fn) { var f = wait[id]; delete wait[id]; if (f) f(deps, fn); }
  Object.defineProperty(w, '__tvm', { value: def });
  function get(url, src) {
    var m = mods[url]; if (m) return m.ready; m = mods[url] = { url: url, ns: Object.create(null), deps: [], state: 0 }; try { Object.defineProperty(m.ns, Symbol.toStringTag, { value: 'Module' }); } catch (e) {}
    m.ready = (src !== undefined ? Promise.resolve(src) : fetch(url, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new TypeError('Failed to fetch module ' + url); return r.text(); })).then(function (t) {
      return new Promise(function (ok, no) { var id = ++n; wait[id] = function (deps, fn) { if (!deps) { no(new SyntaxError(fn + ' (' + url + ')')); return; } try { m.deps = deps.map(function (s) { return resolve(s, m.base || url); }); } catch (e) { no(e); return; } m.fn = fn; ok(m); }; say('__tvweb', JSON.stringify({ id: id, url: url, src: t })); });
    }); return m.ready;
  }
  function all(url, seen, src) { if (seen[url]) return Promise.resolve(); seen[url] = 1; return get(url, src).then(function (m) { return Promise.all(m.deps.map(function (u) { return all(u, seen); })); }); }
  function run(m) { // imports first, in order; a promise only where a module waits at its top level
    if (m.state === 2) { if (m.error) throw m.error.e; return m.wait; } if (m.state === 1) return; m.state = 1; var p;
    function body() { var r = m.fn.call(undefined, m.ns, m.deps.map(function (u) { return mods[u].ns; }), { url: m.base || m.url, resolve: function (s) { return resolve(s, m.base || m.url); } }); m.fn = null; return r && typeof r.then === 'function' ? r : undefined; }
    function fail(e) { m.state = 2; m.error = { e: e }; throw e; }
    try { m.deps.forEach(function (u) { if (p) p = p.then(function () { return run(mods[u]); }); else p = run(mods[u]); }); p = p ? p.then(body) : body(); } catch (e) { fail(e); }
    if (p) m.wait = p = p.then(function () { m.wait = undefined; }, fail); m.state = 2; return p;
  }
  Object.defineProperty(w, '_tvimport', { value: function (s, base) { return new Promise(function (ok) { ok(resolve(String(s), base || d.baseURI)); }).then(function (u) { used = true; return all(u, {}).then(function () { return run(mods[u]); }).then(function () { return mods[u].ns; }); }); } });
  var chain = Promise.resolve(), seen = [], count = -1;
  function start(s) {
    var u, src, p; if (s.src) u = s.src; else { u = d.baseURI.split('#')[0] + '#module' + (++n); src = s.textContent; } used = true;
    p = all(u, {}, src); p.catch(function () {}); if (src !== undefined && mods[u]) mods[u].base = d.baseURI;
    chain = chain.then(function () { return p; }).then(function () { late = true; return run(mods[u]); }).then(function () { if (s.src) s.dispatchEvent(new Event('load')); }, function (e) { if (s.src) s.dispatchEvent(new Event('error')); setTimeout(function () { throw e; }); });
  }
  function look() {
    var l = d.scripts, i, s; if (l.length === count) return; count = l.length;
    for (i = 0; i < l.length; i++) { s = l[i]; if (s.type === 'importmap' && !s._tvm) { s._tvm = 1; try { var j = JSON.parse(s.textContent).imports || {}, k; for (k in j) map[k] = new URL(j[k], d.baseURI).href; } catch (e) {} } }
    // a page that brings a version for old engines runs that one
    for (i = 0; i < l.length; i++) if (l[i].hasAttribute('nomodule') && !/polyfill/i.test(l[i].src + l[i].id) && (l[i].src || !/nomodule/.test(l[i].textContent))) return;
    for (i = 0; i < l.length; i++) { s = l[i]; if (s.type === 'module' && seen.indexOf(s) < 0) { seen.push(s); start(s); } }
  }
  function begin() { look(); new MutationObserver(look).observe(d, { childList: true, subtree: true }); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', begin, true); else begin();
  // modules run later here than in a current engine: these events are over by then
  var on = w.EventTarget.prototype.addEventListener;
  w.EventTarget.prototype.addEventListener = function (t, f) {
    if (late && f && (t === 'DOMContentLoaded' && d.readyState !== 'loading' && (this === d || this === w) || t === 'load' && (this === w || !this) && d.readyState === 'complete')) { var me = this || w; setTimeout(function () { (f.handleEvent || f).call(f.handleEvent ? f : me, new Event(t)); }); return; }
    return on.apply(this || w, arguments);
  };

  // ---- "your browser is too old": the service then opens this site under a newer name
  // the same if the page stays empty, as some sites give old browsers a script that no longer fits their page
  Object.defineProperty(w, '__tvnewer', { value: function (on) { say('__tvweb', JSON.stringify({ old: location.hostname, url: location.href, on: on })); } });
  function empty() { var a = d.body ? d.body.querySelectorAll('*') : [], i; for (i = 0; i < a.length; i++) if (a[i].shadowRoot && a[i].shadowRoot.childElementCount) return false; // drawn in a shadow tree
    var l = d.body ? d.body.children : [], i, k, m; if (!l.length) return false; for (i = 0; i < l.length; i++) if (!/^tvb-/.test(l[i].id) && l[i].innerText && l[i].innerText.trim().length > 20 && l[i].offsetHeight) return false;
    m = d.querySelectorAll('video,img,canvas,iframe,embed,object,svg'); for (k = 0; k < m.length; k++) { var r = m[k].getBoundingClientRect(); if (r.width > 150 && r.height > 80 && getComputedStyle(m[k]).visibility !== 'hidden') return false; } return true;
  }
  if (w.top === w && !/^127\./.test(location.hostname)) w.addEventListener('load', function () {
    setTimeout(function () { if (!/(^|\.)google\./.test(location.hostname) && empty()) w.__tvnewer(); }, 6000);
    [800, 4000].forEach(function (ms) { setTimeout(function () {
      var t = d.body ? d.body.innerText : ''; if (t.length > 2500 || /(^|\.)(youtube|google)\./.test(location.hostname)) return;
      if (/(unsupported|outdated|obsolete|(update|upgrade)( your)?|(not|n.t|no longer) support(ed)?( this| your)?).{0,40}browser|browser.{0,60}(not( yet)? support|n.t support|unsupported|no longer support|out of date|outdated|too old)|(desteklenmeyen|desteklemedi|eski|g\u00fcncel olmayan).{0,40}taray[\u0131i]c[\u0131i]|taray[\u0131i]c[\u0131i].{0,80}(desteklenm|g\u00fcncel|eski)/i.test(t)) w.__tvnewer();
    }, ms); });
  });

  // ---- for the list of recently opened pages on the start screen
  if (w.top === w && !/^127\./.test(location.hostname)) w.addEventListener('load', function () { setTimeout(function () {
    function of(q, a) { var e = d.querySelector(q); return e && e[a] ? new URL(e.getAttribute(a), d.baseURI).href : ''; } var pic = '', icon = '', pics = [];
    try { pic = of('meta[property="og:image"]', 'content'); icon = of('link[rel~="apple-touch-icon"]', 'href') || of('link[rel~="icon"][sizes="192x192"]', 'href');
      // for the tile on the TV's home screen: the picture the page names, else its largest one, else its icon
      var big = [].filter.call(d.images, function (i) { return i.naturalWidth >= 160 && i.naturalHeight >= 220 && i.offsetWidth; }).sort(function (a, b) { return b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight; })[0];
      pics = [pic, of('meta[name="twitter:image"]', 'content'), of('link[rel="image_src"]', 'href'), big && big.currentSrc, icon].filter(function (u, i, l) { return /^https?:/.test(u || '') && l.indexOf(u) === i; }); } catch (e) {}
    if (d.title) say('__tvweb', JSON.stringify({ seen: { u: location.href, t: d.title.slice(0, 120), pic: pic, icon: icon, pics: pics } }));
  }, 1500); });

  // ---- workers
  function unreadable(c) { try { new Function(c); return false; } catch (e) { return e instanceof SyntaxError; } }
  function convert(c) {
    if (unreadable(c)) try { c = ask('POST', API + '/js', c) || c; } catch (e) {}
    if (c.indexOf('_tv') < 0) return c; var names = {}; (c.match(/\b_w_[0-9a-f]+_\d+\b/g) || []).forEach(function (k) { names[k] = 1; });
    return '(' + base + ')();var ' + ['_tv'].concat(Object.keys(names)).join(',') + ';' + c;
  }
  var B = w.Blob, K = w.Worker, make = URL.createObjectURL;
  var B1 = function Blob(p, o) { if (o && /javascript|ecmascript/i.test(o.type) && Array.isArray(p) && p.length && p.every(function (x) { return typeof x === 'string'; })) p = [convert(p.join(''))]; return new B(p || [], o || {}); };
  B1.prototype = B.prototype; B.prototype.constructor = B1; w.Blob = B1;
  if (K) { var K1 = function Worker(u, o) { try { var a = new URL(u, d.baseURI); if (/^http/.test(a.protocol) && a.origin === location.origin) { var x = new XMLHttpRequest(); x.open('GET', a.href, false); x.send(); if (x.status === 200 && unreadable(x.responseText)) u = make.call(URL, new B1([x.responseText], { type: 'text/javascript' })); } } catch (e) {} return new K(u, o); }; K1.prototype = K.prototype; K.prototype.constructor = K1; w.Worker = K1; }
})();
