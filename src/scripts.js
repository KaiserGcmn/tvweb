/* Page side of the script conversion. The service on the TV does the rewriting (transform.js):
 *  - a script this engine cannot read raises an error before the next script runs; the page stops there until the service has run the rewritten one
 *  - <script type="module"> and import() get a loader, as Chromium 56 has none
 *  - code given to workers is checked as well */
(function () {
  'use strict';
  var w = window, d = document, API = 'http://127.0.0.1:8099';
  if (w.__tvm) return;
  // every message of a page would be sent to the debugger, which costs time on a TV
  if (!'__DEBUG__') ['log', 'info', 'debug', 'warn', 'error', 'table', 'dir', 'trace', 'group', 'groupCollapsed', 'groupEnd', 'clear', 'count', 'time', 'timeEnd', 'dirxml', 'assert', 'timeStamp', 'profile', 'profileEnd'].forEach(function (k) { console[k] = function () {}; });

  // ---- scripts that failed
  // The page hands the text to the service and runs the answer in the same place. It waits for the answer in a way that
  // keeps the other frames still too. Where it may not read the text or add a script, the debugger stops the page twice
  // instead: for the service to fetch the text, and to run the rewritten one. It is on only at sites that have needed it once (__tvhalt).
  var job = 0; // the service keeps the rewritten script under this number
  function given(s, t) { // the script that the debugger runs now sees itself as the current one
    if (s) Object.defineProperty(d, 'currentScript', { configurable: true, get: function () { return s; } }); try { halt(t); } finally { if (s) delete d.currentScript; }
  }
  function halt(t) { if (w.__tvhalt) w.__tvhalt(t); } // a script of its own (service/app.js, HALT), the only one the debugger stops in
  function halts() { return w.__tvhalt ? 1 : 2; } // 2: this page began without the debugger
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
    if (k) { if (!w.__tvhalt && s.src && s.async) return later(s, url); given(s, 'tvweb-2 ' + k); if (!w.__tvok) { tvsay({ job: +k, stop: s.src && s.async ? 0 : halts() }); return true; } } return w.__tvok === true; // the page allows no added scripts: the debugger runs it
  }
  // A script that may run at any time (async, or added by another script) needs no stop, and stops are what this engine can
  // crash at while a frame loads. The service runs it a moment later, and its "load" event waits until then.
  var held = [], again = false;
  d.addEventListener('load', function (e) { if (!again && held.some(function (h) { return h && h.s === e.target; })) e.stopImmediatePropagation(); }, true);
  function done(n) { var h = held[n]; if (!h) return; held[n] = null; again = true; try { h.s.dispatchEvent(new Event('load')); } finally { again = false; } }
  Object.defineProperty(w, '__tvlater', { value: function (n, on) {
    if (on && held[n]) { var s = held[n].s; Object.defineProperty(d, 'currentScript', { configurable: true, get: function () { return s; } }); } else { delete d.currentScript; done(n); }
  } });
  function later(s, url, stop) { var n = held.push({ s: s }) - 1; setTimeout(function () { done(n); }, 10000); tvsay({ later: n, url: url, stop: stop }); return true; }
  function fix() {
    var s = d.currentScript, url = s && s.src || location.href, any = !!(s && s.src && s.async); if (s && d.characterSet === 'UTF-8' && direct(s, url, !any)) return true;
    if (any) return later(s, url);
    w.__tvok = false; w.__tvjob = 0; halt('tvweb-1 ' + (w.__tvctx || 0) + ' ' + url);
    if (w.__tvjob) { try { ask('GET', API + '/job?id=' + w.__tvjob); } catch (e) {} given(s, 'tvweb-2 ' + w.__tvjob); if (w.__tvok) return true; }
    if (s && !s.src) tvsay({ later: -1, url: url, src: s.textContent, stop: halts() });
    return !!(s && s.src && later(s, url, halts())); // another frame is stopped at this moment, or there are no stops here
  }
  w.addEventListener('error', function (e) { if (e.target === w && /SyntaxError|^Script error/.test(e.message) && fix()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  // where a link leads to, so that the debugger is there in time at a server that is new or needs it
  d.addEventListener('click', function (e) { var a = e.target; while (a && a.nodeName !== 'A') a = a.parentNode; if (a && a.host && a.host !== location.host && /^http/.test(a.protocol)) tvsay({ to: a.href.slice(0, 300) }); }, true);

  // ---- modules
  var mods = {}, wait = {}, n = 0, map = {}, used = false, late = false;
  function resolve(s, base) { var k; if (map[s]) return map[s]; for (k in map) if (k.slice(-1) === '/' && s.indexOf(k) === 0) return map[k] + s.slice(k.length); if (!/^(\.{0,2}\/|[a-z][\w+.-]*:)/i.test(s)) throw new TypeError('Unknown module ' + s); return new URL(s, base).href; }
  function def(id, deps, fn) { var f = wait[id]; delete wait[id]; if (f) f(deps, fn); }
  Object.defineProperty(w, '__tvm', { value: def });
  function get(url, src) {
    var m = mods[url]; if (m) return m.ready; m = mods[url] = { url: url, ns: Object.create(null), deps: [], state: 0 }; try { Object.defineProperty(m.ns, Symbol.toStringTag, { value: 'Module' }); } catch (e) {}
    m.ready = (src !== undefined ? Promise.resolve(src) : fetch(url, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new TypeError('Failed to fetch module ' + url); return r.text(); })).then(function (t) {
      return new Promise(function (ok, no) { var id = ++n; wait[id] = function (deps, fn) { if (!deps) { no(new SyntaxError(fn + ' (' + url + ')')); return; } try { m.deps = deps.map(function (s) { return resolve(s, m.base || url); }); } catch (e) { no(e); return; } m.fn = fn; ok(m); }; tvsay({ id: id, url: url, src: t }); });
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
  Object.defineProperty(w, '__tvnewer', { value: function (on) { tvsay({ old: location.hostname, url: location.href, on: on }); } });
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
  // (a heavy page may take minutes to be complete on a TV: 12 s after its text is there it counts as well)
  var told = false; function opened() { if (told) return; told = true;
    function of(q, a) { var e = d.querySelector(q); return e && e[a] ? new URL(e.getAttribute(a), d.baseURI).href : ''; } var pic = '', icon = '', pics = [];
    try { pic = of('meta[property="og:image"]', 'content'); icon = of('link[rel~="apple-touch-icon"]', 'href') || of('link[rel~="icon"][sizes="192x192"]', 'href');
      // for the tile on the TV's home screen: the picture the page names, else its largest one, else its icon
      var big = [].filter.call(d.images, function (i) { return i.naturalWidth >= 160 && i.naturalHeight >= 220 && i.offsetWidth; }).sort(function (a, b) { return b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight; })[0];
      pics = [pic, of('meta[name="twitter:image"]', 'content'), of('link[rel="image_src"]', 'href'), big && big.currentSrc, icon].filter(function (u, i, l) { return /^https?:/.test(u || '') && l.indexOf(u) === i; }); } catch (e) {}
    if (d.title) tvsay({ seen: { u: location.href, t: d.title.slice(0, 120), pic: pic, icon: icon, pics: pics } });
  }
  if (w.top === w && !/^127\./.test(location.hostname)) { w.addEventListener('load', function () { setTimeout(opened, 1500); }); d.addEventListener('DOMContentLoaded', function () { setTimeout(opened, 12000); }); }

  // ---- workers
  function unreadable(c) { try { new Function(c); return false; } catch (e) { return e instanceof SyntaxError; } }
  function convert(c) {
    if (unreadable(c)) try { c = ask('POST', API + '/js', c) || c; } catch (e) {}
    if (c.indexOf('_tv') < 0) return c; var names = {}; (c.match(/\b_w_[0-9a-f]+_\d+\b/g) || []).forEach(function (k) { names[k] = 1; });
    return '(' + base + ')();var ' + ['_tv'].concat(Object.keys(names)).join(',') + ';' + c;
  }
  // The globe of TV Garden and its many sisters (Famelack, tvgarden.world ...) is drawn by a worker, on a canvas that the page hands over
  // (OffscreenCanvas, Chromium 69), and the page waits for it for ever. Here the worker's script runs in the page itself. Only when such a
  // page asks for its globe: others that find no such canvas draw by themselves, which is better. Without WebGL 2 there is no globe; the
  // list of countries does everything it does.
  var here = false;
  // Famelack's server announces a header table of 0 (HTTP/2), which Chromium 56 does not heed: each connection breaks at its second request, and
  // the next one works again. So what fails is asked for again, one after the other. (Of 30 other sites none did this in December 2026.)
  var FRAIL = /^https:\/\/([\w-]+\.)*(famelack\.com|tv\.garden)\//, ASKS = 6;
  if (w.top === w && FRAIL.test(location.href)) (function () {
    var get_ = w.fetch, line = Promise.resolve();
    // handed on when all of it is there: a long file can break off in its middle, by the next request
    function get() { return get_.apply(w, arguments).then(function (r) { return r.body && !r.bodyUsed ? r.clone().arrayBuffer().then(function () { return r; }) : r; }); }
    w.fetch = function (u, o) {
      var a = typeof u === 'string' ? new URL(u, d.baseURI).href : u && u.url || String(u), s = o && o.signal; if (!FRAIL.test(a) || !/^(GET|HEAD)$/i.test(o && o.method || typeof u === 'object' && u.method || 'GET')) return get_.apply(w, arguments);
      function one(left) { return get.call(w, u, o).catch(function (e) { if (left < 1 || s && s.aborted || !(e instanceof TypeError)) throw e; return one(left - 1); }); }
      return get.call(w, u, o).catch(function (e) { if (s && s.aborted || !(e instanceof TypeError)) throw e; var p = line.then(function () { return one(ASKS); }); line = p.catch(function () {}); return p; });
    };
    var tries = new WeakMap(), queue = [], busy = false;
    function rules(l) { try { return l.sheet ? !l.sheet.cssRules || l.sheet.cssRules.length : 0; } catch (e) { return 1; } }
    // One after the other. A style file that has failed once never says "load" again in this engine, though it comes: so that is said for it.
    function next() {
      var i = queue.shift(), n = 0, over = false; busy = !!i; if (!i) return; var t = setTimeout(done, 8000), css = i instanceof HTMLLinkElement;
      function done() { if (over) return; over = true; clearTimeout(t); setTimeout(next, 0); }
      if (!css) { i.addEventListener('load', done); i.addEventListener('error', done); i.src = i.src; return; }
      function look() { if (over) return; if (rules(i) || !i.parentNode) { done(); i.dispatchEvent(new Event('load')); return; } if (n++ % 25 === 0) { if (n > 25 * ASKS) { done(); i.dispatchEvent(new Event('error')); return; } i.href = i.href; } setTimeout(look, 20); }
      w.fetch(i.href).then(look, look); // into the store of the engine, from where the element takes it
    }
    w.addEventListener('error', function (e) { var i = e.target, n; if (e instanceof ErrorEvent || !e.isTrusted || !(i instanceof HTMLImageElement || i instanceof HTMLLinkElement && /stylesheet/.test(i.rel)) || !FRAIL.test(i.src || i.href) || (n = tries.get(i) || 0) >= ASKS) return; tries.set(i, n + 1); e.stopImmediatePropagation(); queue.push(i); if (!busy) { busy = true; setTimeout(next, 0); } }, true);
  })();
  if (!w.OffscreenCanvas) w.addEventListener('initializeGlobe', function asked() { // (the window hears of it before the page does)
    w.removeEventListener('initializeGlobe', asked, true);
    var gl = null; try { gl = d.createElement('canvas').getContext('webgl2'); } catch (e) {}
    if (gl) {
      if (gl.getExtension('WEBGL_lose_context')) gl.getExtension('WEBGL_lose_context').loseContext(); gl = null;
      w.OffscreenCanvas = function OffscreenCanvas(a, b) { var c = d.createElement('canvas'); c.width = a; c.height = b; return c; };
      Object.defineProperty(w.OffscreenCanvas, Symbol.hasInstance, { value: function (x) { return x instanceof HTMLCanvasElement; } });
      HTMLCanvasElement.prototype.transferControlToOffscreen = function () { here = true; return this; };
    } else setTimeout(function () {
      d.dispatchEvent(new CustomEvent('globeInitialized', { detail: {} })); var g = d.getElementById('globe-viz'), t = d.createElement('div'); if (!g) return;
      t.textContent = __T('This TV cannot draw the globe. Choose a country from the list on the right.'); t.style.cssText = 'position:absolute;left:10%;right:10%;top:45%;text-align:center;color:#b8bec8;font-size:20px'; g.appendChild(t);
    }, 0);
  }, true);
  function within(u) { // a "worker" in the page
    var me = new w.EventTarget(), its = new w.EventTarget(), wait = [], on = false, over = false, own = { postMessage: function (x) { tell(me, x); }, close: function () { over = true; }, document: undefined, window: undefined, onmessage: null };
    function tell(to, x) { setTimeout(function () { if (over) return; var e = new MessageEvent('message', { data: x }); to.dispatchEvent(e); var f = to === me ? me.onmessage : own.onmessage; if (typeof f === 'function') f.call(to === me ? me : self_, e); }, 0); }
    ['addEventListener', 'removeEventListener', 'dispatchEvent'].forEach(function (k) { own[k] = its[k].bind(its); });
    var self_ = own.self = own.globalThis = new Proxy(own, { has: function (o, k) { return k in o || k in w; }, get: function (o, k) { if (k in o) return o[k]; var v = w[k]; return typeof v === 'function' && !v.prototype ? v.bind(w) : v; }, set: function (o, k, v) { o[k] = v; return true; } });
    me.onmessage = me.onerror = null; me.terminate = own.close; me.postMessage = function (x) { if (on) tell(its, x); else wait.push(x); };
    fetch(u).then(function (r) { return r.text(); }).then(function (c) { return unreadable(c) ? fetch(API + '/js', { method: 'POST', body: c }).then(function (r) { return r.text(); }).then(function (x) { return x || c; }) : c; }).then(function (c) {
      new Function('self', 'postMessage', 'addEventListener', 'close', c)(self_, own.postMessage, own.addEventListener, own.close); on = true; wait.forEach(function (x) { tell(its, x); }); wait = null;
    }).catch(function (e) { var f = me.onerror, x = new ErrorEvent('error', { message: String(e && e.message), error: e }); me.dispatchEvent(x); if (typeof f === 'function') f.call(me, x); d.dispatchEvent(new CustomEvent('globeInitialized', { detail: {} })); });
    return me;
  }
  var B = w.Blob, K = w.Worker, make = URL.createObjectURL;
  var B1 = function Blob(p, o) { if (o && /javascript|ecmascript/i.test(o.type) && Array.isArray(p) && p.length && p.every(function (x) { return typeof x === 'string'; })) p = [convert(p.join(''))]; return new B(p || [], o || {}); };
  B1.prototype = B.prototype; B.prototype.constructor = B1; w.Blob = B1;
  if (K) { var K1 = function Worker(u, o) { if (here) { here = false; return within(new URL(u, d.baseURI).href); } try { var a = new URL(u, d.baseURI); if (/^http/.test(a.protocol) && a.origin === location.origin) { var x = new XMLHttpRequest(); x.open('GET', a.href, false); x.send(); if (x.status === 200 && unreadable(x.responseText)) u = make.call(URL, new B1([x.responseText], { type: 'text/javascript' })); } } catch (e) {} return new K(u, o); }; K1.prototype = K.prototype; K.prototype.constructor = K1; w.Worker = K1; }
})();
