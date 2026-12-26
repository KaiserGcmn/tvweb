/* Features newer than Chromium 56 that sites use without asking. Each is added only if it is missing. */
(function () {
  'use strict';
  // also runs in workers, where there is no document
  var w = self, dom = !!w.document, A = Array.prototype, T = String.prototype, P = Promise.prototype, E = dom ? Element.prototype : null;
  function add(o, n, f) { if (o && !(n in o)) Object.defineProperty(o, n, { value: f, writable: true, configurable: true, enumerable: false }); }
  function int(n) { n = Number(n); return n !== n ? 0 : n < 0 ? Math.ceil(n) : Math.floor(n); }
  if (!('globalThis' in w)) Object.defineProperty(w, 'globalThis', { value: w, writable: true, configurable: true });
  function flat(a, d, o) { for (var i = 0; i < a.length; i++) if (i in a) { if (d > 0 && Array.isArray(a[i])) flat(a[i], d - 1, o); else o.push(a[i]); } return o; }
  add(A, 'flat', function (d) { return flat(this, d === undefined ? 1 : int(d), []); });
  add(A, 'flatMap', function (f, t) { return flat(A.map.call(this, f, t), 1, []); });
  function at(i) { i = int(i); if (i < 0) i += this.length; return i < 0 || i >= this.length ? undefined : this[i]; }
  add(A, 'at', at); add(T, 'at', at); if (w.Uint8Array) add(Object.getPrototypeOf(Uint8Array.prototype), 'at', at);
  add(A, 'findLast', function (f, t) { for (var i = this.length - 1; i >= 0; i--) if (f.call(t, this[i], i, this)) return this[i]; });
  add(A, 'findLastIndex', function (f, t) { for (var i = this.length - 1; i >= 0; i--) if (f.call(t, this[i], i, this)) return i; return -1; });
  add(A, 'toSorted', function (f) { return A.slice.call(this).sort(f); });
  add(A, 'toReversed', function () { return A.slice.call(this).reverse(); });
  add(A, 'toSpliced', function () { var c = A.slice.call(this); A.splice.apply(c, arguments); return c; });
  add(A, 'with', function (i, v) { var c = A.slice.call(this); c[i < 0 ? c.length + i : i] = v; return c; });
  add(Object, 'fromEntries', function (it) { var o = {}; Array.from(it).forEach(function (e) { o[e[0]] = e[1]; }); return o; });
  add(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  add(Object, 'groupBy', function (it, f) { var o = Object.create(null); Array.from(it).forEach(function (e, i) { var k = f(e, i); (o[k] = o[k] || []).push(e); }); return o; });
  add(Object, 'getOwnPropertyDescriptors', function (o) { var r = {}; Reflect.ownKeys(o).forEach(function (k) { r[k] = Object.getOwnPropertyDescriptor(o, k); }); return r; });
  function pad(s, n, f, start) { s = String(s); f = f === undefined ? ' ' : String(f); n = int(n) - s.length; if (n <= 0 || !f) return s; f = f.repeat(Math.ceil(n / f.length)).slice(0, n); return start ? f + s : s + f; }
  add(T, 'padStart', function (n, f) { return pad(this, n, f, true); }); add(T, 'padEnd', function (n, f) { return pad(this, n, f, false); });
  add(T, 'trimStart', T.trimLeft); add(T, 'trimEnd', T.trimRight);
  add(T, 'replaceAll', function (a, b) { if (a instanceof RegExp) return this.replace(a, b); return this.replace(new RegExp(String(a).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), b); });
  add(T, 'matchAll', function (r) { var s = String(this), o = [], m; r = r instanceof RegExp ? new RegExp(r.source, r.flags) : new RegExp(r, 'g'); while ((m = r.exec(s))) { o.push(m); if (m[0] === '') r.lastIndex++; if (!r.global) break; } return o[Symbol.iterator](); });
  add(P, 'finally', function (f) { var C = this.constructor || Promise; return this.then(function (v) { return C.resolve(f()).then(function () { return v; }); }, function (e) { return C.resolve(f()).then(function () { throw e; }); }); });
  add(Promise, 'allSettled', function (l) { return Promise.all(Array.from(l).map(function (p) { return Promise.resolve(p).then(function (v) { return { status: 'fulfilled', value: v }; }, function (e) { return { status: 'rejected', reason: e }; }); })); });
  add(Promise, 'any', function (l) { return new Promise(function (ok, no) { var a = Array.from(l), n = a.length, es = []; if (!n) no(new Error('All promises were rejected')); a.forEach(function (p, i) { Promise.resolve(p).then(ok, function (e) { es[i] = e; if (!--n) { var x = new Error('All promises were rejected'); x.errors = es; no(x); } }); }); }); });
  add(Promise, 'withResolvers', function () { var r = {}; r.promise = new Promise(function (a, b) { r.resolve = a; r.reject = b; }); return r; });
  add(w, 'queueMicrotask', function (f) { Promise.resolve().then(f).catch(function (e) { setTimeout(function () { throw e; }); }); });
  add(w, 'structuredClone', function (v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); });
  if (w.Symbol && !Symbol.asyncIterator) Object.defineProperty(Symbol, 'asyncIterator', { value: Symbol('asyncIterator') });
  if (w.crypto) add(Object.getPrototypeOf(crypto), 'randomUUID', function () { return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, function (c) { return (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16); }); });
  add(A, 'values', A[Symbol.iterator]);
  if (!('description' in Symbol.prototype)) Object.defineProperty(Symbol.prototype, 'description', { configurable: true, get: function () { return Symbol.prototype.toString.call(this).slice(7, -1); } });
  add(Promise, 'try', function (f) { var a = A.slice.call(arguments, 1); return new Promise(function (ok) { ok(f.apply(undefined, a)); }); });
  add(w, 'WeakRef', function (v) { this.deref = function () { return v; }; }); add(w, 'FinalizationRegistry', function () { this.register = this.unregister = function () {}; });
  add(w, 'AggregateError', function (l, m) { var e = new Error(m); e.name = 'AggregateError'; e.errors = Array.from(l); return e; });
  add(w, 'reportError', function (e) { setTimeout(function () { throw e; }); });
  var St = Set.prototype; add(St, 'union', function (o) { var r = new Set(this); o.forEach(function (v) { r.add(v); }); return r; }); add(St, 'intersection', function (o) { var r = new Set(); this.forEach(function (v) { if (o.has(v)) r.add(v); }); return r; }); add(St, 'difference', function (o) { var r = new Set(); this.forEach(function (v) { if (!o.has(v)) r.add(v); }); return r; });
  function read(b, how) { return new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = function () { no(f.error); }; f[how](b); }); }
  if (w.Blob) { add(Blob.prototype, 'text', function () { return read(this, 'readAsText'); }); add(Blob.prototype, 'arrayBuffer', function () { return read(this, 'readAsArrayBuffer'); }); }
  add(URL, 'canParse', function (u, b) { try { new URL(u, b); return true; } catch (e) { return false; } });
  if (w.performance) add(Object.getPrototypeOf(performance), 'timeOrigin', Date.now() - performance.now());
  if (w.PerformanceObserver) { if (!PerformanceObserver.supportedEntryTypes) PerformanceObserver.supportedEntryTypes = []; var po = PerformanceObserver.prototype.observe; PerformanceObserver.prototype.observe = function (o) { if (o && o.type) o = { entryTypes: [o.type] }; try { return po.call(this, o); } catch (e) {} }; }
  // new EventTarget() and classes built on it
  try { new EventTarget(); } catch (e0) { (function () {
    var N = w.EventTarget, p = N && N.prototype, on, off, fire; if (!p) return; on = p.addEventListener; off = p.removeEventListener; fire = p.dispatchEvent;
    var ET = function EventTarget() { Object.defineProperty(this, '_tvl', { value: [], writable: true }); }; ET.prototype = p; p.constructor = ET;
    p.addEventListener = function (t, f, o) { var l = this && this._tvl; if (!l) return on.call(this || w, t, f, o); if (!f || l.some(function (x) { return x.t === t && x.f === f; })) return; if (o && o.signal) { var me = this; if (o.signal.aborted) return; o.signal.addEventListener('abort', function () { me.removeEventListener(t, f); }); } l.push({ t: t, f: f, once: !!(o && o.once) }); };
    p.removeEventListener = function (t, f, o) { if (!this || !this._tvl) return off.call(this || w, t, f, o); this._tvl = this._tvl.filter(function (x) { return x.t !== t || x.f !== f; }); };
    p.dispatchEvent = function (e) { var l = this && this._tvl, me = this, stop = false; if (!l) return fire.call(this || w, e); try { Object.defineProperty(e, 'target', { value: me, configurable: true }); Object.defineProperty(e, 'currentTarget', { value: me, configurable: true }); e.stopImmediatePropagation = function () { stop = true; }; } catch (x) {} l.slice().forEach(function (x) { if (stop || x.t !== e.type) return; if (x.once) me.removeEventListener(x.t, x.f); try { if (typeof x.f === 'function') x.f.call(me, e); else x.f.handleEvent(e); } catch (er) { setTimeout(function () { throw er; }); } }); return !e.defaultPrevented; };
    w.EventTarget = ET;
  })(); }
  // requests: cookies of the own site are sent by default since Chromium 72, and a signal can stop them
  if (w.fetch && w.Request) {
    var F0 = w.fetch, R0 = w.Request;
    var R1 = function Request(u, o) { o = Object.assign({}, o); if (!o.credentials && !(u instanceof R0)) o.credentials = 'same-origin'; var q = new R0(u, o), s = o.signal || u && u.signal; if (s) Object.defineProperty(q, 'signal', { value: s }); return q; };
    R1.prototype = R0.prototype; R0.prototype.constructor = R1; w.Request = R1;
    w.fetch = function (u, o) { var s = o && o.signal || u && u.signal, p; if (!(u instanceof R0) && !(o && o.credentials)) o = Object.assign({}, o, { credentials: 'same-origin' }); if (!s) return F0.call(w, u, o); if (s.aborted) return Promise.reject(s.reason); p = F0.call(w, u, o); return new Promise(function (ok, no) { s.addEventListener('abort', function () { no(s.reason); }); p.then(ok, no); }); };
  }
  if (w.Intl) {
    add(Intl, 'DisplayNames', function () { this.of = function (c) { return c; }; }); add(Intl, 'Locale', function (t) { var p = String(t).split('-'); this.baseName = String(t); this.language = p[0]; this.region = (p[1] || '').length === 2 ? p[1] : undefined; this.toString = function () { return String(t); }; this.maximize = this.minimize = function () { return this; }; });
  }
  if (dom) {
    // full screen without the old prefix
    var full = E.webkitRequestFullscreen || E.webkitRequestFullScreen;
    if (full && !E.requestFullscreen) {
      E.requestFullscreen = function () { var me = this; return new Promise(function (ok, no) { function end(good) { document.removeEventListener('webkitfullscreenchange', y); document.removeEventListener('webkitfullscreenerror', n); if (good) ok(); else no(new TypeError('Full screen refused')); } function y() { end(true); } function n() { end(false); } document.addEventListener('webkitfullscreenchange', y); document.addEventListener('webkitfullscreenerror', n); full.call(me); }); };
      Document.prototype.exitFullscreen = function () { this.webkitExitFullscreen(); return Promise.resolve(); };
      Object.defineProperty(Document.prototype, 'fullscreenElement', { configurable: true, get: function () { return this.webkitFullscreenElement; } });
      Object.defineProperty(Document.prototype, 'fullscreenEnabled', { configurable: true, get: function () { return this.webkitFullscreenEnabled; } });
      [['fullscreenchange', 'onfullscreenchange'], ['fullscreenerror', 'onfullscreenerror']].forEach(function (n) { document.addEventListener('webkit' + n[0], function (e) { var v = new Event(n[0], { bubbles: true }); (e.target || document).dispatchEvent(v); if (typeof document[n[1]] === 'function') document[n[1]](v); }); });
    }
    // selectors this engine does not know would throw
    var older = function (s) { return String(s).replace(/:(is|where)\(/g, ':-webkit-any(').replace(/:focus-visible/g, ':focus').replace(/:(modal|popover-open|autofill)/g, ':not(*)'); };
    [[E, ['querySelector', 'querySelectorAll', 'matches', 'closest']], [Document.prototype, ['querySelector', 'querySelectorAll']], [DocumentFragment.prototype, ['querySelector', 'querySelectorAll']]].forEach(function (x) { x[1].forEach(function (n) { var o = x[0][n]; x[0][n] = function (s) { try { return o.call(this, s); } catch (e) { var t = older(s); if (t === String(s)) throw e; return o.call(this, t); } }; }); });
    add(E, 'getAttributeNames', function () { return A.map.call(this.attributes, function (a) { return a.name; }); }); add(E, 'getAnimations', function () { return []; }); add(Document.prototype, 'getAnimations', function () { return []; });
    if (w.HTMLSlotElement) add(HTMLSlotElement.prototype, 'assignedElements', function (o) { return this.assignedNodes(o).filter(function (n) { return n.nodeType === 1; }); });
    if (w.Animation && !('finished' in Animation.prototype)) Object.defineProperty(Animation.prototype, 'finished', { configurable: true, get: function () { var a = this; return a._tvf || (a._tvf = new Promise(function (ok, no) { if (a.playState === 'finished') ok(a); a.addEventListener('finish', function () { ok(a); }); a.addEventListener('cancel', function () { no(new DOMException('Cancelled', 'AbortError')); }); })); } });
    if (w.IntersectionObserver) { var IO = w.IntersectionObserver, IO1 = function IntersectionObserver(f, o) { if (o && o.root === document) o = Object.assign({}, o, { root: null }); return new IO(f, o); }; IO1.prototype = IO.prototype; w.IntersectionObserver = IO1; }
    if (!w.visualViewport) { var vv = new w.EventTarget(); Object.defineProperties(vv, { width: { get: function () { return w.innerWidth; } }, height: { get: function () { return w.innerHeight; } }, scale: { value: 1 }, offsetTop: { value: 0 }, offsetLeft: { value: 0 }, pageTop: { get: function () { return w.pageYOffset; } }, pageLeft: { get: function () { return w.pageXOffset; } } }); w.visualViewport = vv; }
  }
  function nodes(a) { var f = document.createDocumentFragment(); A.forEach.call(a, function (n) { f.appendChild(typeof n === 'object' ? n : document.createTextNode(String(n))); }); return f; }
  if (dom) [E, Document.prototype, DocumentFragment.prototype].forEach(function (p) { add(p, 'replaceChildren', function () { while (this.lastChild) this.removeChild(this.lastChild); this.appendChild(nodes(arguments)); }); });
  add(E, 'toggleAttribute', function (n, f) { var h = this.hasAttribute(n); if (f === undefined ? h : !f) { this.removeAttribute(n); return false; } if (!h) this.setAttribute(n, ''); return true; });
  // options objects of the scroll functions
  function scroller(p, n, by) { var o = p && p[n]; p[n] = function (a, b) { if (a && typeof a === 'object') { b = a.top; a = a.left; if (this === w || !(this instanceof Element)) return o ? o.call(w, a === undefined ? (by ? 0 : w.pageXOffset) : a, b === undefined ? (by ? 0 : w.pageYOffset) : b) : undefined; } if (this instanceof Element) { if (a !== undefined) this.scrollLeft = (by ? this.scrollLeft : 0) + a; if (b !== undefined) this.scrollTop = (by ? this.scrollTop : 0) + b; return; } return o.call(w, a, b); }; }
  if (dom && !('scrollTo' in E)) { scroller(E, 'scrollTo'); scroller(E, 'scroll'); scroller(E, 'scrollBy', true); scroller(w, 'scrollTo'); scroller(w, 'scroll'); scroller(w, 'scrollBy', true); }
  // Chromium 51-57 report crossings without saying in which direction
  if (w.IntersectionObserverEntry && !('isIntersecting' in IntersectionObserverEntry.prototype)) Object.defineProperty(IntersectionObserverEntry.prototype, 'isIntersecting', { configurable: true, get: function () { var r = this.intersectionRect; return this.intersectionRatio > 0 || r.width > 0 || r.height > 0; } });
  if (dom && !w.ResizeObserver) {
    var all = [], run = 0;
    var check = function () { run = 0; all.forEach(function (o) { var es = []; o.t.forEach(function (x) { var r = x.e.getBoundingClientRect(), c = getComputedStyle(x.e), W = Math.max(0, r.width - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight)) || 0, H = Math.max(0, r.height - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)) || 0; if (W !== x.w || H !== x.h) { x.w = W; x.h = H; var s = [{ inlineSize: W, blockSize: H }]; es.push({ target: x.e, contentRect: { x: 0, y: 0, left: 0, top: 0, width: W, height: H, right: W, bottom: H }, contentBoxSize: s, borderBoxSize: [{ inlineSize: r.width, blockSize: r.height }] }); } }); if (es.length) try { o.f.call(o.o, es, o.o); } catch (e) { setTimeout(function () { throw e; }); } }); if (all.length) soon(1000); };
    var soon = function (ms) { if (!run || ms < 500) { clearTimeout(run); run = setTimeout(check, ms); } };
    w.ResizeObserver = function (f) { this._ = { f: f, o: this, t: [] }; };
    w.ResizeObserver.prototype = { constructor: w.ResizeObserver, observe: function (e) { var s = this._; if (s.t.some(function (x) { return x.e === e; })) return; s.t.push({ e: e, w: -1, h: -1 }); if (all.indexOf(s) < 0) all.push(s); soon(16); }, unobserve: function (e) { var s = this._; s.t = s.t.filter(function (x) { return x.e !== e; }); }, disconnect: function () { var s = this._; s.t = []; all = all.filter(function (x) { return x !== s; }); } };
    w.addEventListener('resize', function () { if (all.length) soon(50); });
  }
  if (!w.AbortController) {
    var Sig = function () { this._l = []; this.aborted = false; this.onabort = null; this.reason = undefined; };
    Sig.prototype = { addEventListener: function (t, f) { this._l.push(f); }, removeEventListener: function (t, f) { this._l = this._l.filter(function (x) { return x !== f; }); }, dispatchEvent: function () { return true; }, throwIfAborted: function () { if (this.aborted) throw this.reason; } };
    w.AbortSignal = Sig; w.AbortController = function () { this.signal = new Sig(); };
    w.AbortController.prototype.abort = function (r) { var s = this.signal, e = { type: 'abort', target: s }; if (s.aborted) return; s.aborted = true; try { s.reason = r || new DOMException('Aborted', 'AbortError'); } catch (x) { s.reason = r; } if (s.onabort) s.onabort(e); s._l.forEach(function (f) { (f.handleEvent || f).call(s, e); }); };
    Sig.timeout = function (ms) { var c = new w.AbortController(); setTimeout(function () { c.abort(); }, ms); return c.signal; };
    // a listener given a signal has to go when the signal fires
    var on = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (t, f, o) { if (o && o.signal instanceof Sig) { var me = this; if (o.signal.aborted) return; o.signal.addEventListener('abort', function () { me.removeEventListener(t, f, o); }); } return on.call(this, t, f, o); };
  }
  if (w.Intl) {
    var tag = function (l) { l = Array.isArray(l) ? l[0] : l; return String(l || navigator.language || 'en'); }, turkish = function (o) { return /^tr/.test(o._l); };
    // sites test these before they use them and bring their own version if the answer looks wrong
    var kind = function (name, proto) { if (Intl[name]) return; var C = Intl[name] = function (l, o) { this._l = tag(l); this._o = Object.assign({}, o); }; Object.keys(proto).forEach(function (k) { add(C.prototype, k, proto[k]); }); add(C.prototype, 'resolvedOptions', function () { return Object.assign({ locale: this._l, numberingSystem: 'latn' }, this._o); }); C.supportedLocalesOf = function (l) { return l === undefined ? [] : [].concat(l); }; try { Object.defineProperty(C.prototype, Symbol.toStringTag, { value: 'Intl.' + name, configurable: true }); } catch (e) {} };
    kind('PluralRules', { select: function (n) { n = Math.abs(Number(n)); var t = n % 10, h = n % 100; if (this._o.type === 'ordinal') return turkish(this) ? 'other' : t === 1 && h !== 11 ? 'one' : t === 2 && h !== 12 ? 'two' : t === 3 && h !== 13 ? 'few' : 'other'; return n === 1 && !(this._o.minimumFractionDigits > 0) ? 'one' : 'other'; } });
    kind('ListFormat', { format: function (l) { l = Array.from(l); if (l.length < 2 || this._o.type === 'unit') return l.join(', '); var or = this._o.type === 'disjunction', w2 = turkish(this) ? (or ? ' veya ' : ' ve ') : (or ? ' or ' : ' and '); return l.slice(0, -1).join(', ') + (l.length > 2 && !turkish(this) ? ',' : '') + w2 + l[l.length - 1]; }, formatToParts: function (l) { return [{ type: 'literal', value: this.format(l) }]; } });
    kind('RelativeTimeFormat', { format: function (n, u) { u = String(u).replace(/s$/, ''); n = Number(n); var past = n < 0 || Object.is(n, -0), a = Math.abs(n); if (!turkish(this)) return (past ? '' : 'in ') + a + ' ' + u + (a === 1 ? '' : 's') + (past ? ' ago' : ''); var t = { second: 'saniye', minute: 'dakika', hour: 'saat', day: 'gün', week: 'hafta', month: 'ay', quarter: 'çeyrek', year: 'yıl' }; return a + ' ' + (t[u] || u) + (past ? ' önce' : ' sonra'); }, formatToParts: function (n, u) { return [{ type: 'literal', value: this.format(n, u) }]; } });
    // number styles this engine does not know
    try { new Intl.NumberFormat('en', { style: 'unit', unit: 'day' }); } catch (e0) { (function () {
      var N = Intl.NumberFormat, unit = { short: { kilobyte: 'kB', megabyte: 'MB', gigabyte: 'GB', byte: 'byte', bit: 'bit', kilometer: 'km', meter: 'm', centimeter: 'cm', kilogram: 'kg', gram: 'g', celsius: '\u00b0C', percent: '%', second: 'sec', minute: 'min', hour: 'hr' } };
      var N1 = function NumberFormat(l, o) {
        o = Object.assign({}, o); var u = o.style === 'unit' ? String(o.unit) : '', how = o.notation, long = o.unitDisplay === 'long', short = o.compactDisplay !== 'long', tr = /^tr/.test(tag(l)); if (u) o.style = 'decimal';
        if (o.currencyDisplay === 'narrowSymbol') o.currencyDisplay = 'symbol';
        if (o.maximumFractionDigits !== undefined && o.minimumFractionDigits === undefined && o.style === 'currency') o.minimumFractionDigits = Math.min(2, o.maximumFractionDigits);
        if (how === 'compact' && o.maximumFractionDigits === undefined && o.maximumSignificantDigits === undefined) { o.minimumFractionDigits = 0; o.maximumFractionDigits = 1; }
        var f = new N(l, o); if (!u && (!how || how === 'standard')) return f; var g = f.format, whole = how === 'compact' && new N(l, Object.assign({}, o, { maximumFractionDigits: 0 }));
        Object.defineProperty(f, 'format', { value: function (n) {
          n = Number(n); var t, e, a = Math.abs(n), k;
          if ((how === 'scientific' || how === 'engineering') && isFinite(n)) { e = a ? Math.floor(Math.log(a) / Math.LN10 + 1e-12) : 0; if (how === 'engineering') e = Math.floor(e / 3) * 3; t = g(n / Math.pow(10, e)) + 'E' + e; }
          else if (how === 'compact' && a >= 1000 && isFinite(n)) { k = a >= 999.5e9 ? 4 : a >= 999.5e6 ? 3 : a >= 999.5e3 ? 2 : 1; e = n / Math.pow(1000, k); t = (Math.abs(e) >= 100 || Math.abs(e) >= 10 ? whole.format(e) : g(e)) + (tr ? (short ? [' B', ' Mn', ' Mr', ' Tn'] : [' bin', ' milyon', ' milyar', ' trilyon']) : short ? ['K', 'M', 'B', 'T'] : [' thousand', ' million', ' billion', ' trillion'])[k - 1]; }
          else t = g(n);
          return u ? t + (unit.short[u] === '%' || unit.short[u] === '\u00b0C' ? '' : ' ') + (long ? u + (a === 1 || tr ? '' : 's') : unit.short[u] || u) : t;
        } }); return f;
      };
      N1.prototype = N.prototype; N1.supportedLocalesOf = N.supportedLocalesOf; N.prototype.constructor = N1; Intl.NumberFormat = N1;
      var plain = Number.prototype.toLocaleString; Number.prototype.toLocaleString = function (l, o) { return o && (o.style === 'unit' || o.notation) ? new N1(l, o).format(this) : plain.call(this, l, o); };
    })(); }
    var F = Intl.DateTimeFormat.prototype; add(F, 'formatToParts', function (d) { return [{ type: 'literal', value: this.format(d) }]; }); add(Intl.NumberFormat.prototype, 'formatToParts', function (n) { return [{ type: 'integer', value: this.format(n) }]; });
  }
})();

// ---- film that would begin before zero. Players place the first picture at zero; with B-frames its decoding time then lies
// a picture or two earlier. Newer browsers take that, Chromium 56 refuses the whole film and the screen stays black
// (video.js at higher qualities). The film is moved by those few hundredths of a second, sound and picture alike.
(function () {
  var g = typeof self !== 'undefined' ? self : this, S = g.SourceBuffer && g.SourceBuffer.prototype, M = g.MediaSource && g.MediaSource.prototype, d = S && Object.getOwnPropertyDescriptor(S, 'timestampOffset');
  if (!M || !d || !d.set || !d.configurable) return; var add = M.addSourceBuffer, put = S.appendBuffer, known = new WeakMap(), shared = new WeakMap();
  // for "Report a problem": what the film is made of
  var made = []; Object.defineProperty(g, '__tvfilm', { value: made }); function look(a, i) {
    if (i.n > 40) return; i.n = (i.n || 0) + 1; var b = a.buffer ? new Uint8Array(a.buffer, a.byteOffset, Math.min(a.byteLength, 3000)) : new Uint8Array(a, 0, Math.min(a.byteLength, 3000)), s = '', k, m; for (k = 0; k < b.length; k++) s += String.fromCharCode(b[k]);
    if ((m = /avcC|hvcC|vpcC|av1C|esds/.exec(s))) { k = ''; [].slice.call(b, m.index + 4, m.index + 28).forEach(function (x) { k += (x < 16 ? '0' : '') + x.toString(16); }); k = i.type + ' ' + m[0] + ' ' + k; if (made.length < 12 && made.indexOf(k) < 0) made.push(k); }
  }
  M.addSourceBuffer = function (type) { var b = add.apply(this, arguments), m = shared.get(this); if (!m) shared.set(this, m = {}); known.set(b, { moved: m, scale: 0, want: null, type: type }); return b; };
  // the decoding time of the first picture in seconds, or null; also notes the time scale
  function begins(a, i) {
    var v = a.buffer ? new DataView(a.buffer, a.byteOffset, a.byteLength) : new DataView(a), first = null;
    (function walk(o, end) {
      while (o + 8 <= end) {
        var n = v.getUint32(o), t = v.getUint32(o + 4), h = 8; if (n === 1 && o + 16 <= end) { n = v.getUint32(o + 8) * 4294967296 + v.getUint32(o + 12); h = 16; } if (n < h) return; var to = Math.min(end, o + n);
        if (t === 0x6d6f6f76 || t === 0x7472616b || t === 0x6d646961 || t === 0x6d6f6f66 || t === 0x74726166) walk(o + h, to); // moov trak mdia moof traf
        else if (t === 0x6d646864 && o + 32 <= end) i.scale = v.getUint32(o + (v.getUint8(o + 8) ? 28 : 20)); // mdhd
        else if (t === 0x74666474 && first === null && i.scale && o + 16 <= end) first = (v.getUint8(o + 8) ? v.getUint32(o + 12) * 4294967296 + v.getUint32(o + 16) : v.getUint32(o + 12)) / i.scale; // tfdt
        if (first !== null) return; o += n;
      }
    })(0, v.byteLength); return first;
  }
  Object.defineProperty(S, 'timestampOffset', { configurable: true, enumerable: d.enumerable,
    get: function () { var i = known.get(this); return i && i.want !== null ? i.want : d.get.call(this); },
    set: function (x) { var i = known.get(this); x = +x; d.set.call(this, x); if (i) i.want = x < 0 ? x : null; } });
  S.appendBuffer = function (a) {
    var i = known.get(this); if (i && a) look(a, i); if (i && a && !this.updating && this.mode !== 'sequence') try {
      var first = begins(a, i); if (first !== null && i.want !== null) {
        var to = i.moved[i.want] === undefined ? i.want : i.moved[i.want], low = first + to; if (low < 0 && low > -1) { to = 0.00001 - first; if (i.moved[i.want] === undefined) i.moved[i.want] = to; }
        if (d.get.call(this) !== to) d.set.call(this, to);
      }
    } catch (e) {}
    return put.apply(this, arguments);
  };
})();
