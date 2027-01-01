/* Helpers that code rewritten by transform.js calls. ES5 with generators' protocol only. */
(function () {
  'use strict';
  var w = self, own = Object.prototype.hasOwnProperty; if (w._tvo) return;
  function def(n, v) { Object.defineProperty(w, n, { value: v, writable: true, configurable: true, enumerable: false }); }
  def('_tvo', function (t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i], k, l; if (s === null || s === undefined) continue; if (typeof s !== 'object' && typeof s !== 'function') s = Object(s); k = Reflect.ownKeys(s); for (l = 0; l < k.length; l++) if (Object.prototype.propertyIsEnumerable.call(s, k[l])) { if (own.call(t, k[l]) || !(k[l] in t)) t[k[l]] = s[k[l]]; else Object.defineProperty(t, k[l], { value: s[k[l]], writable: true, configurable: true, enumerable: true }); } } return t; });
  def('_tvr', function (s, not) { var r = {}; not = not.map(function (k) { return typeof k === 'symbol' ? k : String(k); }); Reflect.ownKeys(Object(s)).forEach(function (k) { if (not.indexOf(k) < 0 && Object.prototype.propertyIsEnumerable.call(s, k)) r[k] = s[k]; }); return r; });
  def('_tvd', function (o, k, v) { Object.defineProperty(o, k, { value: v, writable: true, configurable: true, enumerable: false }); });
  def('_tvf', function (o, k, v) { Object.defineProperty(o, k, { value: v, writable: true, configurable: true, enumerable: true }); });
  def('_tvw', function (o, k, v) { if (k in o) w._tvf(o, k, v); else o[k] = v; }); // a field: never into a setter further up
  def('_tvoa', function (kind) { // the same as _tvo, for objects with getters: those of the parts marked 1 stay getters
    var t = arguments[1]; for (var i = 2; i < arguments.length; i++) { var s = arguments[i], l; if (s === null || s === undefined) continue; s = Object(s); l = Reflect.ownKeys(s); l.forEach(function (k) { var d = Object.getOwnPropertyDescriptor(s, k); if (d && d.enumerable) Object.defineProperty(t, k, kind.charAt(i - 1) === '1' ? d : { value: s[k], writable: true, configurable: true, enumerable: true }); }); } return t;
  });
  def('_tvt', function (c, r) { Object.defineProperty(c, 'raw', { value: Object.freeze(r) }); return Object.freeze(c); }); // the text of a tagged template
  def('_tvs', function (c, k) { c[k](); return c; });
  // whole numbers only, exact up to 2^53: enough for scripts that merely mention BigInt
  if (!w.BigInt) { var BI = function BigInt(v) { var n = typeof v === 'string' ? Number(v.trim() || 0) : Number(v); if (n !== n) throw new SyntaxError('Cannot convert ' + v + ' to a BigInt'); if (n % 1) throw new RangeError('The number ' + v + ' is not an integer'); return n; }; BI._tv = true; BI.asUintN = function (b, n) { var m = Math.pow(2, b); return ((n % m) + m) % m; }; BI.asIntN = function (b, n) { var m = Math.pow(2, b), r = ((n % m) + m) % m; return r >= m / 2 ? r - m : r; }; def('BigInt', BI); }
  def('_tvb', function (s) { return w.BigInt(s); });
  def('_tvg', function (e, g) { Object.keys(g).forEach(function (k) { Object.defineProperty(e, k, { get: g[k], enumerable: true, configurable: true }); }); });
  def('_tvstar', function (e, m) { Object.keys(m).forEach(function (k) { if (k !== 'default' && !own.call(e, k)) Object.defineProperty(e, k, { get: function () { return m[k]; }, enumerable: true, configurable: true }); }); });
  var R = w.RegExp, seen = {}, CLASS = { L: 'A-Za-z\\u00aa\\u00b5\\u00ba\\u00c0-\\u024f\\u0250-\\u02af\\u0370-\\u1fff\\u2c00-\\ud7ff\\uf900-\\ufdff', Lu: 'A-Z\\u00c0-\\u00de\\u0130\\u015e\\u011e', Ll: 'a-z\\u00df-\\u00ff\\u0131\\u015f\\u011f', N: '0-9\\u0660-\\u0669', Nd: '0-9\\u0660-\\u0669', P: '!-\\/:-@\\[-`{-~\\u2010-\\u2027\\u3000-\\u303f', S: '$+<=>^`|~\\u20a0-\\u20bf\\u2100-\\u2bff', Z: '\\s', Zs: '\\s', M: '\\u0300-\\u036f' }; CLASS.W = CLASS.L + CLASS.N + CLASS.M + '_'; CLASS.Y = '!-\\/:-@\\[-\\^`{-~\\u00a1-\\u00a9\\u2010-\\u203e\\u2190-\\u2bff\\u3001-\\u3003\\u3008-\\u3020';
  def('_tvx', function (p, f) {
    var id = f + '/' + p, c = seen[id], r, names = [], n = 0; if (c === undefined) {
      if (/s/.test(f)) p = p.replace(/\\[\s\S]|\[(?:\\[\s\S]|[^\]\\])*\]|\./g, function (m) { return m === '.' ? '[\\s\\S]' : m; });
      p = p.replace(/\\[\s\S]|\[(?:\\[\s\S]|[^\]\\])*\]|\((\?<([A-Za-z_$][\w$]*)>|\?)?/g, function (m, a, b) { if (m.charAt(0) !== '(') return m; if (b) { names[++n] = b; return '('; } if (!a) n++; return m; });
      p = p.replace(/\\k<([\w$]+)>/g, function (m, a) { return '\\' + names.indexOf(a); });
      p = p.replace(/\[(?:\\[\s\S]|[^\]\\])*\]|\\([pP])\{([^}]*)\}/g, function (m, a, b) { function set(x) { x = x.replace(/^.*=/, ''); return CLASS[{ Letter: 'L', Alphabetic: 'L', ID_Start: 'L', XID_Start: 'L', ID_Continue: 'W', XID_Continue: 'W', Latin: 'L', Latn: 'L', Number: 'N', Punctuation: 'P', Symbol: 'S', Mark: 'M', Separator: 'Z', White_Space: 'Z', Pattern_White_Space: 'Z', Pattern_Syntax: 'Y', Uppercase: 'Lu', Lowercase: 'Ll', Uppercase_Letter: 'Lu', Lowercase_Letter: 'Ll', Decimal_Number: 'Nd' }[x] || x] || '\\u2190-\\u2bff\\ud83c-\\ud83e\\udc00-\\udfff'; } if (a) return (a === 'P' ? '[^' : '[') + set(b) + ']'; return m.replace(/\\p\{([^}]*)\}/g, function (q, x) { return set(x); }); });
      f = f.replace(/[sdv]/g, ''); if (/\\u\{|\\p/.test(p) === false) f = f.replace('u', '');
      try { new R(p, f); c = [p, f, names]; } catch (e) { try { p = p.replace(/\(\?<[=!](?:\\[\s\S]|\[(?:\\[\s\S]|[^\]\\])*\]|[^()\\])*\)/g, ''); new R(p, f); c = [p, f, names]; } catch (x) { c = ['(?!)', '', []]; } } seen[id] = c;
    }
    r = new R(c[0], c[1]); if (c[2].length) { names = c[2]; var ex = r.exec; r.exec = function (s) { var m = ex.call(this, s), g; if (m) { g = Object.create(null); names.forEach(function (k, i) { g[k] = m[i]; }); m.groups = g; } return m; }; } return r;
  });
  if (!Symbol.asyncIterator) Object.defineProperty(Symbol, 'asyncIterator', { value: Symbol('asyncIterator') });
  // the same for patterns that are put together while the page runs
  try { new R('(?<a>.)\\p{L}', 'su'); } catch (e0) {
    var W = function RegExp(p, f) { var r; if (!(this instanceof W) && p instanceof R && f === undefined) return p; try { r = new R(p, f); } catch (e) { var s = p instanceof R ? p.source : String(p), g = f === undefined ? '' : String(f); if (!/\(\?<|\\[pP]\{/.test(s) && !/[sdv]/.test(g) || /[^dgimsuvy]/.test(g)) throw e; r = w._tvx(s, g); if (r.source === '(?!)') throw e; } if (this instanceof W && Object.getPrototypeOf(this) !== R.prototype) Object.setPrototypeOf(r, Object.getPrototypeOf(this)); return r; };
    W.prototype = R.prototype; Object.defineProperty(R.prototype, 'constructor', { value: W, writable: true, configurable: true }); Object.defineProperty(W, Symbol.species, { get: function () { return this; }, configurable: true });
    ['$1', '$2', '$3', '$4', '$5', '$6', '$7', '$8', '$9', '$_', '$&', '$+', '$`', "$'", 'input', 'lastMatch', 'lastParen', 'leftContext', 'rightContext'].forEach(function (k) { Object.defineProperty(W, k, { get: function () { return R[k]; }, set: function () {}, configurable: true }); });
    def('RegExp', W);
  }
  var AI = Symbol.asyncIterator;
  def('_tvai', function (o) { var m = AI && o[AI], it; if (m !== undefined && m !== null) return m.call(o); it = o[Symbol.iterator](); function f(r) { return Promise.resolve(r.value).then(function (v) { return { value: v, done: r.done }; }); } return { next: function (v) { try { return f(it.next(v)); } catch (e) { return Promise.reject(e); } }, return: function (v) { try { return it.return ? f(it.return(v)) : Promise.resolve({ value: v, done: true }); } catch (e) { return Promise.reject(e); } }, throw: function (v) { try { if (it.throw) return f(it.throw(v)); if (it.return) it.return(); return Promise.reject(new TypeError('The iterator has no throw method')); } catch (e) { return Promise.reject(e); } } }; });
  // the objects behind async generators, which some libraries look up
  var AP = {}, GP = Object.create(AP), FP = Object.create(Function.prototype); Object.defineProperty(AP, AI, { value: function () { return this; }, writable: true, configurable: true }); Object.defineProperty(FP, 'prototype', { value: GP, configurable: true });
  def('_tvaf', function (f) { Object.setPrototypeOf(f, FP); f.prototype = Object.create(GP); return f; });
  def('_tvag', function (gf) { return function () {
    var g = gf.apply(this, arguments), q = [], busy = false, sub = null, me = Object.create(GP);
    function run() { if (busy || !q.length) return; busy = true; var j = q[0]; if (sub) { subs(j[0], j[1]); return; } step(j[0], j[1]); }
    function done(ok, v, d) { var j = q.shift(); busy = false; if (ok) j[2]({ value: v, done: d }); else j[3](v); run(); }
    function step(k, v) { var r; try { r = g[k](v); } catch (e) { done(false, e); return; } if (r.done) { Promise.resolve(r.value).then(function (x) { done(true, x, true); }, function (e) { done(false, e); }); return; } var t = r.value[0]; if (t === 2) { try { sub = w._tvai(r.value[1]); if (!sub || typeof sub.next !== 'function') throw new TypeError('Not an iterator'); } catch (e) { sub = null; step('throw', e); return; } subs('next'); return; } Promise.resolve(r.value[1]).then(function (x) { if (t) done(true, x, false); else step('next', x); }, function (e) { step('throw', e); }); }
    function subs(k, v) { var s = sub; if (!s[k]) { sub = null; step(k, v); return; } var p; try { p = Promise.resolve(s[k](v)).then(function (r) { if (r === null || typeof r !== 'object' && typeof r !== 'function') throw new TypeError(r + ' is not an object'); return { done: r.done, value: r.value }; }); } catch (e) { sub = null; step('throw', e); return; } p.then(function (r) { if (r.done) { sub = null; step(k === 'return' ? 'return' : 'next', r.value); } else done(true, r.value, false); }, function (e) { sub = null; step('throw', e); }); }
    ['next', 'throw', 'return'].forEach(function (k) { me[k] = function (v) { return new Promise(function (a, b) { q.push([k, v, a, b]); run(); }); }; }); return me;
  }; });
})();
