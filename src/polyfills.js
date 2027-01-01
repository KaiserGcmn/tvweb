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
  add(A, 'with', function (i, v) { var c = A.slice.call(this); i = int(i); if (i < 0) i += c.length; if (i < 0 || i >= c.length) throw new RangeError('Invalid index'); c[i] = v; return c; });
  add(Object, 'fromEntries', function (it) { var o = {}; Array.from(it).forEach(function (e) { o[e[0]] = e[1]; }); return o; });
  add(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  add(Object, 'groupBy', function (it, f) { var o = Object.create(null); Array.from(it).forEach(function (e, i) { var k = f(e, i); (o[k] = o[k] || []).push(e); }); return o; });
  add(Object, 'getOwnPropertyDescriptors', function (o) { var r = {}; o = Object(o); Reflect.ownKeys(o).forEach(function (k) { r[k] = Object.getOwnPropertyDescriptor(o, k); }); return r; });
  function pad(s, n, f, start) { s = String(s); f = f === undefined ? ' ' : String(f); n = int(n) - s.length; if (n <= 0 || !f) return s; f = f.repeat(Math.ceil(n / f.length)).slice(0, n); return start ? f + s : s + f; }
  add(T, 'padStart', function (n, f) { return pad(this, n, f, true); }); add(T, 'padEnd', function (n, f) { return pad(this, n, f, false); });
  add(T, 'trimStart', T.trimLeft); add(T, 'trimEnd', T.trimRight);
  add(T, 'replaceAll', function (a, b) { if (a instanceof RegExp) return this.replace(a, b); return this.replace(new RegExp(String(a).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), b); });
  add(T, 'matchAll', function (r) { var s = String(this), o = [], m; r = r instanceof RegExp ? new RegExp(r.source, r.flags) : new RegExp(r, 'g'); while ((m = r.exec(s))) { o.push(m); if (m[0] === '') r.lastIndex++; if (!r.global) break; } return o[Symbol.iterator](); });
  add(P, 'finally', function (f) { var C = this.constructor || Promise; return this.then(function (v) { return C.resolve(f()).then(function () { return v; }); }, function (e) { return C.resolve(f()).then(function () { throw e; }); }); });
  add(Promise, 'allSettled', function (l) { return Promise.all(Array.from(l).map(function (p) { return Promise.resolve(p).then(function (v) { return { status: 'fulfilled', value: v }; }, function (e) { return { status: 'rejected', reason: e }; }); })); });
  add(Promise, 'any', function (l) { return new Promise(function (ok, no) { var a = Array.from(l), n = a.length, es = []; if (!n) no(new w.AggregateError(es, 'All promises were rejected')); a.forEach(function (p, i) { Promise.resolve(p).then(ok, function (e) { es[i] = e; if (!--n) no(new w.AggregateError(es, 'All promises were rejected')); }); }); }); });
  add(Promise, 'withResolvers', function () { var r = {}; r.promise = new Promise(function (a, b) { r.resolve = a; r.reject = b; }); return r; });
  add(w, 'queueMicrotask', function (f) { Promise.resolve().then(f).catch(function (e) { setTimeout(function () { throw e; }); }); });
  add(w, 'structuredClone', function (v) {
    var had = new Map();
    return (function copy(v) {
      var t = typeof v, k, o; if (t === 'function' || t === 'symbol') throw new DOMException(String(v).slice(0, 80) + ' could not be cloned.', 'DataCloneError');
      if (v === null || t !== 'object') return v; if (had.has(v)) return had.get(v); k = Object.prototype.toString.call(v).slice(8, -1);
      function keep(x) { had.set(v, x); return x; }
      if (k === 'Date' || k === 'Boolean' || k === 'Number' || k === 'String') return keep(new v.constructor(v.valueOf())); if (k === 'RegExp') return keep(new RegExp(v.source, v.flags));
      if (k === 'ArrayBuffer') return keep(v.slice(0)); if (ArrayBuffer.isView(v)) return keep(new v.constructor(copy(v.buffer), v.byteOffset, k === 'DataView' ? v.byteLength : v.length));
      if (k === 'Map') { o = keep(new Map()); v.forEach(function (x, y) { o.set(copy(y), copy(x)); }); return o; } if (k === 'Set') { o = keep(new Set()); v.forEach(function (x) { o.add(copy(x)); }); return o; }
      if (k === 'Blob' || k === 'File' || k === 'FileList' || k === 'ImageData' || k === 'ImageBitmap') return v; // these do not change
      if (k === 'Error') { o = keep(new (/^(Eval|Range|Reference|Syntax|Type|URI)Error$/.test(v.name) ? w[v.name] : Error)(v.message)); o.stack = v.stack; return o; }
      if (w.Node && v instanceof w.Node || k === 'Window' || k === 'Promise' || k === 'WeakMap' || k === 'WeakSet') throw new DOMException('A ' + k + ' could not be cloned.', 'DataCloneError');
      o = keep(Array.isArray(v) ? new Array(v.length) : {}); Object.keys(v).forEach(function (x) { o[x] = copy(v[x]); }); return o;
    })(v);
  });
  if (w.Symbol && !Symbol.asyncIterator) Object.defineProperty(Symbol, 'asyncIterator', { value: Symbol('asyncIterator') });
  if (w.crypto) add(Object.getPrototypeOf(crypto), 'randomUUID', function () { return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, function (c) { return (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16); }); });
  add(A, 'values', A[Symbol.iterator]);
  if (!('description' in Symbol.prototype)) Object.defineProperty(Symbol.prototype, 'description', { configurable: true, get: function () { return Symbol.prototype.toString.call(this).slice(7, -1); } });
  add(Promise, 'try', function (f) { var a = A.slice.call(arguments, 1); return new Promise(function (ok) { ok(f.apply(undefined, a)); }); });
  add(w, 'WeakRef', function (v) { this.deref = function () { return v; }; }); add(w, 'FinalizationRegistry', function () { this.register = this.unregister = function () {}; });
  if (!w.AggregateError) { var AE = function AggregateError(l, m) { var e = new Error(m); Object.setPrototypeOf(e, AE.prototype); e.errors = Array.from(l); return e; }; AE.prototype = Object.create(Error.prototype, { constructor: { value: AE, writable: true, configurable: true }, name: { value: 'AggregateError', writable: true, configurable: true } }); add(w, 'AggregateError', AE); }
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
    w.fetch = function (u, o) { var s = o && o.signal || u && u.signal, p; if (!(u instanceof R0) && !(o && o.credentials)) o = Object.assign({}, o, { credentials: 'same-origin' }); if (!s) return F0.call(w, u, o); if (s.aborted) return Promise.reject(s.reason); p = F0.call(w, u, o); return new Promise(function (ok, no) { function stop() { no(s.reason); } function over() { s.removeEventListener('abort', stop); } s.addEventListener('abort', stop); p.then(over, over); p.then(ok, no); }); };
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
  if (dom && w.HTMLFormElement) add(HTMLFormElement.prototype, 'requestSubmit', function (b) { // with a button: as if that one was pressed
    if (b) { if (b.form !== this || !/^(submit|image)$/.test(b.type)) throw new TypeError('Not a submit button of this form'); b.click(); return; }
    if (!this.noValidate && !this.checkValidity()) { if (this.reportValidity) this.reportValidity(); return; } if (this.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))) HTMLFormElement.prototype.submit.call(this);
  });
  // Streams: Chromium 56 can read them only (the list of countries of famelack.com comes through a TransformStream)
  if (w.ReadableStream) (function () {
    var no = function (p) { p.catch(function () {}); return p; };
    if (!w.WritableStream) {
      var W = w.WritableStream = function WritableStream(sink, o) {
        var me = this, st = me._tvw = { sink: sink = sink || {}, locked: false, state: 'on', why: undefined, last: null, high: o && o.highWaterMark !== undefined ? +o.highWaterMark : 1, wait: 0 }, ctl = { error: function (e) { fail(st, e); } };
        st.ctl = ctl; st.closed = no(new Promise(function (ok, bad) { st.ok = ok; st.bad = bad; })); st.last = no(Promise.resolve().then(function () { return sink.start && sink.start(ctl); })); st.last.catch(function (e) { fail(st, e); });
      };
      var fail = function (st, e) { if (st.state !== 'on') return; st.state = 'broken'; st.why = e; st.bad(e); };
      // one after the other, as the sink sees them
      var then = function (st, f) { var p = st.last.then(function () { if (st.state === 'broken') throw st.why; return f(); }); st.last = no(p.catch(function (e) { fail(st, e); throw e; })); return no(p); };
      var stop = function (st, e) { if (st.state !== 'on') return Promise.resolve(); fail(st, e); return Promise.resolve(st.sink.abort && st.sink.abort(e)).then(function () {}); };
      var shut = function (st) { if (st.state === 'closing') return Promise.reject(new TypeError('The stream is closing')); if (st.state === 'broken') return no(Promise.reject(st.why)); var p = then(st, function () { return st.sink.close && st.sink.close(st.ctl); }).then(function () { st.state = 'closed'; st.ok(); }); st.state = 'closing'; return no(p); };
      var Wr = function WritableStreamDefaultWriter(s) { if (s._tvw.locked) throw new TypeError('The stream is locked'); s._tvw.locked = true; this._s = s; };
      Object.defineProperties(Wr.prototype, { closed: { get: function () { return this._s._tvw.closed; } }, ready: { get: function () { var st = this._s._tvw; return st.wait < Math.max(1, st.high) ? Promise.resolve() : no(st.last.then(function () {})); } }, desiredSize: { get: function () { var st = this._s._tvw; return st.state === 'broken' ? null : st.state === 'on' ? st.high - st.wait : 0; } } });
      Wr.prototype.write = function (x) { var st = this._s._tvw; if (st.state === 'closing' || st.state === 'closed') return no(Promise.reject(new TypeError('The stream is closed'))); st.wait++; var p = then(st, function () { return st.sink.write && st.sink.write(x, st.ctl); }); p.then(function () { st.wait--; }, function () { st.wait--; }); return no(p.then(function () {})); };
      Wr.prototype.close = function () { return shut(this._s._tvw); }; Wr.prototype.abort = function (e) { return stop(this._s._tvw, e); }; Wr.prototype.releaseLock = function () { this._s._tvw.locked = false; };
      Object.defineProperty(W.prototype, 'locked', { get: function () { return this._tvw.locked; } }); W.prototype.getWriter = function () { return new Wr(this); }; W.prototype.abort = function (e) { return stop(this._tvw, e); }; W.prototype.close = function () { return shut(this._tvw); };
      w.WritableStreamDefaultWriter = Wr;
    }
    if (!w.TransformStream) w.TransformStream = function TransformStream(t) {
      t = t || {}; var c, pull, over = false, ctl = { enqueue: function (x) { c.enqueue(x); }, error: function (e) { if (!over) { over = true; c.error(e); } free(); }, terminate: function () { if (!over) { over = true; c.close(); } free(); }, get desiredSize() { return c.desiredSize; } };
      function free() { var f = pull; pull = null; if (f) f(); } function bad(e) { ctl.error(e); throw e; }
      // a piece goes in when the reader has room for what comes out
      function room() { return over || c.desiredSize > 0 ? Promise.resolve() : new Promise(function (ok) { pull = ok; }); }
      this.readable = new w.ReadableStream({ start: function (x) { c = x; }, pull: free, cancel: function () { over = true; free(); } }, { highWaterMark: 1 });
      this.writable = new w.WritableStream({ start: function () { return t.start && t.start(ctl); },
        write: function (x) { return room().then(function () { if (over) throw new TypeError('The stream has ended'); if (!t.transform) c.enqueue(x); else return t.transform(x, ctl); }).catch(bad); },
        close: function () { return Promise.resolve().then(function () { return t.flush && t.flush(ctl); }).then(function () { ctl.terminate(); }).catch(bad); }, abort: function (e) { ctl.error(e); } });
    };
    var R = w.ReadableStream.prototype;
    add(R, 'pipeTo', function (to, o) {
      o = o || {}; var r, out; try { r = this.getReader(); out = to.getWriter(); } catch (e) { return Promise.reject(e); }
      function end() { r.releaseLock(); out.releaseLock(); no(r.closed); }
      return new Promise(function (ok, no_) {
        var done = false; function fin(f, x) { if (done) return; done = true; try { end(); } catch (e) {} f(x); }
        function halt(e) { if (!o.preventAbort) no(Promise.resolve(out.abort(e))); if (!o.preventCancel) no(Promise.resolve(r.cancel(e))); fin(no_, e); }
        if (o.signal) { if (o.signal.aborted) { halt(o.signal.reason || new DOMException('Aborted', 'AbortError')); return; } o.signal.addEventListener('abort', function () { if (!done) halt(o.signal.reason || new DOMException('Aborted', 'AbortError')); }); }
        (function next() {
          out.ready.then(function () { return r.read(); }).then(function (x) {
            if (done) return; if (x.done) { (o.preventClose ? Promise.resolve() : out.close()).then(function () { fin(ok); }, function (e) { fin(no_, e); }); return; }
            out.write(x.value).catch(function (e) { if (done) return; if (!o.preventCancel) no(Promise.resolve(r.cancel(e))); fin(no_, e); }); next();
          }, function (e) { if (done) return; if (!o.preventAbort) no(Promise.resolve(out.abort(e))); fin(no_, e); });
        })();
      });
    });
    add(R, 'pipeThrough', function (t, o) { no(this.pipeTo(t.writable, o)); return t.readable; });
  // An answer made of data in the page: its "body" is an empty stream in this engine. The data is handed out by a stream of our own.
  if (w.Response && w.ReadableStream && !w.DecompressionStream) (function () {
    var R = w.Response, P = R.prototype, own = Object.getOwnPropertyDescriptor(P, 'body'), data = new WeakMap(), made = new WeakMap(); if (!own || !own.get || !own.configurable) return;
    var R1 = w.Response = function Response(b, o) {
      if (!(this instanceof R1)) throw new TypeError("Please use the 'new' operator"); var r = arguments.length > 1 ? new R(b, o) : arguments.length ? new R(b) : new R(), p = Object.getPrototypeOf(this); if (p !== P) Object.setPrototypeOf(r, p);
      if (typeof b === 'string' || b instanceof ArrayBuffer || ArrayBuffer.isView(b) || b instanceof Blob || b instanceof URLSearchParams) data.set(r, b); return r;
    };
    R1.prototype = P; P.constructor = R1; ['error', 'redirect'].forEach(function (k) { if (R[k]) R1[k] = R[k].bind(R); });
    Object.defineProperty(P, 'body', { configurable: true, enumerable: own.enumerable, get: function () {
      var b = data.get(this), s = made.get(this); if (b === undefined) return own.get.call(this); if (s) return s;
      s = new w.ReadableStream({ start: function (to) {
        function give(a) { if (a.length) to.enqueue(a); to.close(); }
        if (b instanceof Blob) return new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { give(new Uint8Array(f.result)); ok(); }; f.onerror = function () { no(f.error); }; f.readAsArrayBuffer(b); });
        give(b instanceof ArrayBuffer ? new Uint8Array(b.slice(0)) : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) : new TextEncoder().encode(String(b)));
      } }); made.set(this, s); return s;
    } });
  })();
  // DecompressionStream (Chromium 80): sites send their data packed and open it themselves. Taken in whole, opened at the end.
  function inflate(src, kind) {
    var out = new Uint8Array(Math.max(src.length * 5, 1024)), n = 0, p = 0, hold = 0, have = 0, i, fixed;
    var LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
    var ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    function bad() { throw new TypeError('The compressed data was not valid.'); }
    function room(k) { if (n + k <= out.length) return; var o = new Uint8Array(Math.max(out.length * 2, n + k)); o.set(out); out = o; }
    function bits(k) { while (have < k) { if (p >= src.length) bad(); hold |= src[p++] << have; have += 8; } var v = hold & (1 << k) - 1; hold >>>= k; have -= k; return v; }
    function table(l) { // looked up by the next bits: the sign and how many bits it took
      var max = 1, i, c = 0, k, r, b, next = [], count = []; for (i = 0; i < 16; i++) count[i] = 0; for (i = 0; i < l.length; i++) { count[l[i]]++; if (l[i] > max) max = l[i]; } count[0] = 0;
      for (i = 1; i < 16; i++) { c = c + count[i - 1] << 1; next[i] = c; }
      var t = new Uint16Array(1 << max); for (i = 0; i < l.length; i++) if ((k = l[i])) { c = next[k]++; for (r = 0, b = 0; b < k; b++) r |= (c >> b & 1) << k - 1 - b; for (; r < t.length; r += 1 << k) t[r] = i << 4 | k; }
      return { t: t, max: max, mask: t.length - 1 };
    }
    function sign(h) { while (have < h.max && p < src.length) { hold |= src[p++] << have; have += 8; } var v = h.t[hold & h.mask], k = v & 15; if (!k || k > have) bad(); hold >>>= k; have -= k; return v >> 4; }
    function run(a, b) {
      for (var s, k, d, from; (s = sign(a)) !== 256;) {
        if (s < 256) { if (n >= out.length) room(1); out[n++] = s; continue; } s -= 257; if (s > 28) bad();
        k = LB[s] + (s < 8 || s === 28 ? 0 : bits((s >> 2) - 1)); d = sign(b); if (d > 29) bad(); d = DB[d] + (d < 4 ? 0 : bits((d >> 1) - 1)); if (d > n) bad(); room(k); for (from = n - d; k--;) out[n++] = out[from++];
      }
    }
    function part() {
      var last, type, k, l, h, a, b, c, v;
      do {
        last = bits(1); type = bits(2);
        if (type === 0) { hold = have = 0; k = src[p] | src[p + 1] << 8; if (p + 4 + k > src.length || (k ^ 0xffff) !== (src[p + 2] | src[p + 3] << 8)) bad(); p += 4; room(k); out.set(src.subarray(p, p + k), n); n += k; p += k; }
        else if (type === 1) { if (!fixed) { l = []; for (k = 0; k < 288; k++) l.push(k < 144 ? 8 : k < 256 ? 9 : k < 280 ? 7 : 8); h = []; for (k = 0; k < 30; k++) h.push(5); fixed = [table(l), table(h)]; } run(fixed[0], fixed[1]); }
        else if (type === 2) {
          a = bits(5) + 257; b = bits(5) + 1; c = bits(4) + 4; l = []; for (k = 0; k < 19; k++) l[k] = 0; for (k = 0; k < c; k++) l[ORDER[k]] = bits(3); h = table(l); l = [];
          while (l.length < a + b) { v = sign(h); if (v < 16) { l.push(v); continue; } if (v === 16 && !l.length) bad(); k = v === 16 ? 3 + bits(2) : v === 17 ? 3 + bits(3) : 11 + bits(7); v = v === 16 ? l[l.length - 1] : 0; while (k--) l.push(v); }
          run(table(l.slice(0, a)), table(l.slice(a, a + b)));
        } else bad();
      } while (!last);
      p -= have >> 3; hold = have = 0; // whole bytes that were read ahead go back
    }
    if (kind === 'gzip') do {
      if (src[p] !== 31 || src[p + 1] !== 139 || src[p + 2] !== 8) bad(); i = src[p + 3]; p += 10; if (i & 4) p += 2 + (src[p] | src[p + 1] << 8); if (i & 8) while (src[p++]); if (i & 16) while (src[p++]); if (i & 2) p += 2;
      part(); p += 8; if (p > src.length) bad();
    } while (p < src.length); else { if (kind === 'deflate') { if ((src[0] & 15) !== 8 || (src[0] << 8 | src[1]) % 31) bad(); p = 2; } part(); }
    return out.subarray(0, n);
  }
  if (!w.DecompressionStream) w.DecompressionStream = function DecompressionStream(kind) {
    if (!/^(gzip|deflate|deflate-raw)$/.test(kind)) throw new TypeError("Unsupported compression format: '" + kind + "'"); var got = [], size = 0;
    var t = new w.TransformStream({ transform: function (c) { c = c instanceof Uint8Array ? c : c instanceof ArrayBuffer ? new Uint8Array(c) : new Uint8Array(c.buffer, c.byteOffset, c.byteLength); got.push(c); size += c.length; }, flush: function (to) { var all = new Uint8Array(size), at = 0; got.forEach(function (c) { all.set(c, at); at += c.length; }); got = null; to.enqueue(inflate(all, kind)); } });
    this.readable = t.readable; this.writable = t.writable;
  };
    if (w.TextDecoder && !w.TextDecoderStream) w.TextDecoderStream = function TextDecoderStream(n, o) { var d = new TextDecoder(n || 'utf-8', o), t = new w.TransformStream({ transform: function (x, c) { x = d.decode(x, { stream: true }); if (x) c.enqueue(x); }, flush: function (c) { var x = d.decode(); if (x) c.enqueue(x); } }); this.readable = t.readable; this.writable = t.writable; this.encoding = d.encoding; };
    if (w.TextEncoder && !w.TextEncoderStream) w.TextEncoderStream = function TextEncoderStream() { var e = new TextEncoder(), t = new w.TransformStream({ transform: function (x, c) { c.enqueue(e.encode(String(x))); } }); this.readable = t.readable; this.writable = t.writable; this.encoding = 'utf-8'; };
  })();
  // Until Chromium 61 only a text is taken: an object became "[object Object]=" (the address of atv.com.tr's live stream), a list or a form nothing useful either
  if (w.URLSearchParams && String(new URLSearchParams({ a: 1 })) !== 'a=1') (function () {
    var O = w.URLSearchParams, N = function URLSearchParams(x) {
      if (!(this instanceof N)) throw new TypeError("Please use the 'new' operator, this DOM object constructor cannot be called as a function."); if (x === undefined) return new O(''); if (x === null || typeof x !== 'object' && typeof x !== 'function' || x instanceof O) return new O(x);
      var p = new O(''), f = x[Symbol.iterator]; if (f) Array.from(x).forEach(function (e) { e = Array.from(e); if (e.length !== 2) throw new TypeError('Sequence initializer must only contain pair elements'); p.append(e[0], e[1]); }); else Object.keys(x).forEach(function (k) { p.append(k, x[k]); }); return p;
    };
    N.prototype = O.prototype; Object.defineProperty(O.prototype, 'constructor', { value: N, writable: true, configurable: true }); Object.defineProperty(w, 'URLSearchParams', { value: N, writable: true, configurable: true });
  })();
  // (Chromium 61; the player of atv.com.tr's live page stops without it)
  if (w.DOMTokenList) add(DOMTokenList.prototype, 'replace', function (a, b) {
    [a, b].forEach(function (x) { if (String(x) === '') throw new DOMException('The token must not be empty.', 'SyntaxError'); if (/\s/.test(x)) throw new DOMException('The token must not contain spaces.', 'InvalidCharacterError'); });
    if (!this.contains(a)) return false; a = String(a); b = String(b); var had = {}; this.value = A.map.call(this, function (x) { return x === a ? b : x; }).filter(function (x) { return !had[x] && (had[x] = true); }).join(' '); return true;
  });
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
    Sig.timeout = function (ms) { var c = new w.AbortController(); setTimeout(function () { c.abort(new DOMException('signal timed out', 'TimeoutError')); }, ms); return c.signal; };
    Sig.abort = function (r) { var c = new w.AbortController(); c.abort(r); return c.signal; };
    Sig.any = function (l) { var c = new w.AbortController(); Array.from(l).forEach(function (s) { if (s.aborted) c.abort(s.reason); else s.addEventListener('abort', function () { c.abort(s.reason); }); }); return c.signal; };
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
    var F = Intl.DateTimeFormat.prototype; // The parts of a date (Chromium 57). A day whose numbers all differ tells in which order this format writes them; words are asked for alone.
    var WORD = ['weekday', 'era', 'month', 'timeZoneName'], NUM = ['month', 'day', 'year', 'hour', 'minute', 'second'], plans = new WeakMap();
    var numbers = function (d, zone) { return new Intl.DateTimeFormat('en-US', { hour12: false, timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).format(d).match(/\d+/g).map(Number); };
    var orderOf = function (f, o) {
      for (var i = 0, d, n, all; i < 60; i++) { // 2033 is far from every other number, 33 too
        d = new Date(Date.UTC(2033, 9 + i % 3, 14 + i % 14, 13 + i % 9, 40 + i % 19, 34 + i % 25)); n = numbers(d, o.timeZone); all = [n[0], n[1], n[3], n[3] % 12 || 12, n[4], n[5], 33];
        if (n[3] > 12 && new Set(all).size === all.length) break;
      }
      return (f.format(d).match(/\d+/g) || []).map(function (x) { x = Number(x); return x === 2033 || x === 33 ? 'year' : x === n[3] || x === n[3] % 12 ? 'hour' : NUM[n.indexOf(x)] || 'literal'; });
    };
    add(F, 'formatToParts', function (d) {
      var o = this.resolvedOptions(), t, out = [], order = plans.get(this), words = [], n = 0, last = 0, lit = function (x) { if (x) out.push({ type: 'literal', value: x }); };
      d = d === undefined ? new Date() : d; t = this.format(d); if (!order) plans.set(this, order = orderOf(this, o));
      WORD.forEach(function (k) {
        if (!o[k] || k === 'month' && /numeric|2-digit/.test(o[k])) return; var q = { timeZone: o.timeZone }, x, i; q[k] = o[k];
        x = new Intl.DateTimeFormat(o.locale, q).format(d); if (k === 'timeZoneName') x = x.replace(/^[\d\s.,\/-]+/, ''); if (k === 'era') x = x.replace(/^[\d\s.,\/-]+|[\d\s.,\/-]+$/g, ''); i = x ? t.indexOf(x) : -1; if (i >= 0) words.push([i, x, k]);
      });
      if (o.hour12) { var m = /(?:[ap]\.?\s?m\.?|\u00f6\u00f6|\u00f6s)(?![a-z])/i.exec(t); if (m) words.push([m.index, m[0], 'dayPeriod']); }
      words.sort(function (a, b) { return a[0] - b[0]; });
      function digits(x) { var r = /\d+/g, m, at = 0; while ((m = r.exec(x))) { var k = order[n++] || 'literal'; if (k === 'literal') continue; lit(x.slice(at, m.index)); out.push({ type: k, value: m[0] }); at = r.lastIndex; } lit(x.slice(at)); }
      words.forEach(function (w1) { if (w1[0] < last) return; digits(t.slice(last, w1[0])); out.push({ type: w1[2], value: w1[1] }); last = w1[0] + w1[1].length; });
      digits(t.slice(last)); return out;
    }); add(Intl.NumberFormat.prototype, 'formatToParts', function (n) { return [{ type: 'integer', value: this.format(n) }]; });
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
        else if (t === 0x74666474 && first === null && i.scale && o + 16 <= end && o + (v.getUint8(o + 8) ? 20 : 16) <= end) first = (v.getUint8(o + 8) ? v.getUint32(o + 12) * 4294967296 + v.getUint32(o + 16) : v.getUint32(o + 12)) / i.scale; // tfdt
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
