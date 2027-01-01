/* Page-layout fixes for old TV engines (Chromium 47-86): rewrites newer CSS into CSS the TV knows
 * and lays out CSS Grid and flex gaps itself. ES5 only. */
(function () {
  'use strict';
  if (window.__tvfix) return;
  var S = { sheets: 0, blocked: 0, grids: 0, gaps: 0, passes: 0, ms: 0 };
  window.__tvfix = { stats: S };
  try { if (window.__tvset && __tvset.fixes === false || localStorage.getItem('tvfix-off') === '1') return; } catch (e) {}
  if (!window.CSS || !CSS.supports || (CSS.supports('display', 'grid') && CSS.supports('inset', '0') && CSS.supports('aspect-ratio', '1'))) return;
  var doc = document, NEED = /grid|gap|inset|aspect-ratio|(margin|padding|border)-(inline|block)|(inline|block)-size|place-|:is\(|:where\(|:focus-visible|:fullscreen|::placeholder|clamp\(|\bm(in|ax)\(|@layer|@property|@media[^{]*[<>]|[dsl]v[hw]\b|oklch|oklab|color-mix|light-dark|#[0-9a-f]{8}\b|#[0-9a-f]{4}\b|(rgb|hsl)a?\(\s*[^\s,)]+\s+[^\s,]|(rgb|hsl)\(\s*var\(|(^|[{;\s])(translate|scale|rotate|mask|appearance)[a-z-]*\s*:|space-evenly|\benv\(|overflow[-xy]*:\s*clip|&/i;

  // ------------------------------------------------------------ text helpers
  function splitTop(s, sep) {
    if (!/[\\"'(\[\])]/.test(s)) return sep === ' ' ? s.split(/\s+/).filter(Boolean) : s.split(sep);
    var out = [], d = 0, q = '', b = 0, i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (c === '\\') { i++; continue; }
      if (q) { if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") q = c;
      else if (c === '(' || c === '[') d++;
      else if (c === ')' || c === ']') d--;
      else if (!d && (sep === ' ' ? /\s/.test(c) : c === sep)) { if (sep !== ' ' || i > b) out.push(s.slice(b, i)); b = i + 1; }
    }
    if (sep !== ' ' || b < s.length) out.push(s.slice(b));
    return out;
  }
  function closing(s, i) { // index of the ")" that belongs to the "(" at i
    var d = 0, q = '', c;
    for (; i < s.length; i++) {
      c = s.charAt(i);
      if (c === '\\') { i++; continue; }
      if (q) { if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") q = c;
      else if (c === '(') d++;
      else if (c === ')' && !--d) return i;
    }
    return -1;
  }

  // ------------------------------------------------------------ parser
  function parse(css) {
    css = css.replace(/"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'|\/\*[\s\S]*?\*\/|<!--|-->/g, function (m) { var c = m.charCodeAt(0); return c === 34 || c === 39 ? m : ''; }); // a text may hold the signs of a comment, as image/* in a drawing
    var i = 0, n = css.length, mark = /[\\"'(){};]/g; // from one sign that matters to the next
    function block() {
      var items = [], b = i, d = 0, c, t;
      while (i < n) {
        mark.lastIndex = i; if (!mark.test(css)) { i = n; break; } i = mark.lastIndex - 1;
        c = css.charCodeAt(i);
        if (c === 92) i++;
        else if (c === 34 || c === 39) { t = c === 34 ? '"' : "'"; for (i++; i < n; i += 2) { var e = css.indexOf(t, i), s = css.indexOf('\\', i); if (e < 0) e = n; if (s < 0 || s > e) { i = e; break; } i = s; } }
        else if (c === 40) {
          if (/url$/i.test(css.slice(Math.max(b, i - 3), i)) && !/^\(\s*["']/.test(css.substr(i, 8))) { while (i < n && css.charCodeAt(i) !== 41) { if (css.charCodeAt(i) === 92) i++; i++; } }
          else d++;
        } else if (c === 41) { if (d) d--; }
        else if (!d && c === 59) { t = css.slice(b, i).trim(); if (t) items.push(t); b = i + 1; }
        else if (!d && c === 123) { t = css.slice(b, i).trim(); i++; items.push({ p: t, b: block() }); b = i + 1; }
        else if (c === 125) { t = css.slice(b, i).trim(); if (t) items.push(t); return items; }
        i++;
      }
      t = css.slice(b, n).trim(); if (t) items.push(t);
      return items;
    }
    var all = [], part;
    while (i < n) { part = block(); all = all.concat(part); i++; }
    return all;
  }

  // ------------------------------------------------------------ values
  var rootPx = 16;
  // The size of the window. Asked for in the middle of a change, the engine lays out the whole page first, so it is kept until the
  // window says that it has another one. The page itself gets the size that is set in the bar (view() in bar.js).
  var wide = 0, tall = 0;
  function vw_() { if (!wide) size_(); return wide; }
  function vh_() { if (!wide) size_(); return tall; }
  function size_() { var o = window.__tvset, z = window === window.top && !!o && ((o.sizes || {})[location.hostname] || o.size) / 100; if (z && screen.width && !full_()) { wide = Math.round(screen.width / z); tall = Math.round(screen.height / z); } else { wide = window.innerWidth; tall = window.innerHeight; } }
  window.addEventListener('resize', function () { wide = window.innerWidth; tall = window.innerHeight; }, true);
  function px(expr) { // absolute length in px, or null
    var i = 0, s = expr, bad = false;
    function ws() { while (/\s/.test(s.charAt(i))) i++; }
    function sum() { var v = mul(), o; for (;;) { ws(); o = s.charAt(i); if (o !== '+' && o !== '-') return v; i++; var w = mul(); v = o === '+' ? v + w : v - w; } }
    function mul() { var v = atom(), o; for (;;) { ws(); o = s.charAt(i); if (o !== '*' && o !== '/') return v; i++; var w = atom(); v = o === '*' ? v * w : v / w; } }
    function atom() {
      ws(); var m = /^([a-z]*)\(/i.exec(s.slice(i)), a, v;
      if (m) {
        i += m[0].length; a = [sum()]; ws(); while (s.charAt(i) === ',') { i++; a.push(sum()); ws(); }
        if (s.charAt(i) !== ')') bad = true; i++;
        m = m[1].toLowerCase();
        if (m === '' || m === 'calc') return a[0];
        if (m === 'min') return Math.min.apply(Math, a);
        if (m === 'max') return Math.max.apply(Math, a);
        if (m === 'clamp') return Math.max(a[0], Math.min(a[1], a[2]));
        bad = true; return 0;
      }
      m = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?([a-z%]*)/i.exec(s.slice(i)); if (!m) { bad = true; i = s.length; return 0; }
      i += m[0].length; v = parseFloat(m[0]);
      switch (m[3].toLowerCase()) {
        case '': case 'px': return v;
        case 'rem': case 'em': return v * rootPx;
        case 'vw': case 'dvw': case 'svw': case 'lvw': return v * vw_() / 100;
        case 'vh': case 'dvh': case 'svh': case 'lvh': return v * vh_() / 100;
        case 'ch': return v * 8; case 'pt': return v * 4 / 3;
      }
      bad = true; return 0;
    }
    var r = sum(); ws(); return bad || i < s.length || !isFinite(r) ? null : Math.round(r * 1000) / 1000;
  }
  function gamma(x) { x = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, x)) * 255); }
  function oklab(L, a, b) {
    var l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
    return [gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)].join(',');
  }
  function colour(name, a) {
    var cm = splitTop(a, ',').length; if (cm > 1 && !/^ok/.test(name)) return /^(rgb|hsl)$/.test(name) && cm === 4 ? name + 'a(' + a + ')' : null;
    var h = splitTop(a, '/'), p = splitTop(h[0].trim(), ' '), al = h[1] && h[1].trim();
    if (/^var\(/.test(p[0]) && p.length === 1) return al ? name.slice(0, 3) + 'a(' + p[0] + ',' + al + ')' : name + '(' + p[0] + ')';
    if (p.length < 3) return null;
    if (al && /%$/.test(al)) al = parseFloat(al) / 100;
    if (/^ok/.test(name)) {
      var L = parseFloat(p[0]) / (/%/.test(p[0]) ? 100 : 1), C = parseFloat(p[1]) * (/%/.test(p[1]) ? 0.004 : 1), H = parseFloat(p[2]) || 0;
      if (isNaN(L) || isNaN(C)) return null;
      p = name === 'oklch' ? oklab(L, C * Math.cos(H * Math.PI / 180), C * Math.sin(H * Math.PI / 180)) : oklab(L, C, H * (/%/.test(p[2]) ? 0.004 : 1));
      return al !== undefined ? 'rgba(' + p + ',' + al + ')' : 'rgb(' + p + ')';
    }
    p = p.slice(0, 3).map(function (x) { return x.replace(/deg$|^none$/, function (y) { return y === 'none' ? '0' : ''; }); });
    name = name.slice(0, 3);
    if (name === 'rgb') p = p.map(function (x) { return /^[\d.]+$/.test(x) ? String(Math.round(x)) : x; });
    return (al !== undefined ? name + 'a(' : name + '(') + p.join(',') + (al !== undefined ? ',' + al : '') + ')';
  }
    function value(v) { // addresses keep their text
    if (!/url\(/i.test(v)) return convert(v);
    var keep = [];
    v = v.replace(/url\(\s*(?:"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|[^)"']*)\s*\)/gi, function (m) { keep.push(m); return '\u0002' + (keep.length - 1) + '\u0002'; });
    return convert(v).replace(/\u0002(\d+)\u0002/g, function (m, i) { return keep[i]; });
  }
  function convert(v) {
    if (/#[0-9a-f]{4}/i.test(v)) v = v.replace(/#([0-9a-f]{8}|[0-9a-f]{4})(?![\w-])/gi, function (m, h) {
      if (h.length === 4) h = h.replace(/./g, '$&$&');
      return 'rgba(' + [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(',') + ',' + Math.round(parseInt(h.substr(6, 2), 16) / 2.55) / 100 + ')';
    });
    if (/[dsl]v[hw]/i.test(v)) v = v.replace(/(\d)[dsl](v[hw])\b/gi, '$1$2');
    if (v.indexOf('(') < 0) return v;
    // the regular expression may take one character before the name, which has to stay
    if (/gradient\(/i.test(v)) v = v.replace(/([(\s])\s*in\s+(?:(?:ok)?(?:lab|lch)|srgb(?:-linear)?|hsl|hwb|xyz)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?(?=[\s,])/gi, '$1').replace(/gradient\(\s*,/gi, 'gradient(');
    var re = /((?:rgb|hsl)a?|oklch|oklab|color-mix|clamp|min|max|env|light-dark)\(/i, from = 0, m, a, e, inner, r, st;
    while ((m = re.exec(v.slice(from)))) {
      st = from + m.index;
      if (st && /[\w-]/.test(v.charAt(st - 1))) { from = st + m[0].length; continue; }
      a = st + m[0].length - 1; e = closing(v, a); if (e < 0) break;
      inner = convert(v.slice(a + 1, e)); r = call(m[1].toLowerCase(), inner);
      if (r === null) r = m[1] + '(' + inner + ')';
      v = v.slice(0, st) + r + v.slice(e + 1); from = st + r.length;
    }
    return v;
  }
  // What a variable is worth, as the style sheet at hand says it first. Only to find out which term of a min() or max() wins: the term itself
  // stays as it is written.
  var src_ = '', vars_ = null;
  function from_(css) { src_ = css; vars_ = null; }
  function worth(x, deep) {
    if (x.indexOf('%') >= 0) return null; if (x.indexOf('var(') < 0) return px(x); if (deep > 8) return null;
    if (!vars_) { vars_ = {}; var r = /(--[\w-]+)\s*:\s*([^;{}]+)/g, m; while ((m = r.exec(src_))) if (!(m[1] in vars_)) vars_[m[1]] = m[2].trim(); }
    var i = x.indexOf('var('), e = closing(x, i + 3); if (e < 0) return null; var p = splitTop(x.slice(i + 4, e), ','), v = vars_[p[0].trim()]; if (v === undefined) v = p.slice(1).join(',').trim();
    return v ? worth(x.slice(0, i) + '(' + v + ')' + x.slice(e + 1), (deep || 0) + 1) : null;
  }
  function sum_(r) { return !/[-+*\/]\s/.test(r) || /^(calc|var)\(/.test(r) && closing(r, r.indexOf('(')) === r.length - 1 ? r : 'calc(' + r + ')'; }
  function call(n, a) {
    if (/^(rgb|hsl|ok)/.test(n)) return colour(n, a);
    var p = splitTop(a, ',').map(function (x) { return x.trim(); }), r;
    if (n === 'light-dark') return p[0]; if (n === 'env') return p.length > 1 ? p.slice(1).join(',') : '0px';
    if (n === 'color-mix') {
      var c = splitTop(p[1] || '', ' '), k = splitTop(p[2] || '', ' '), w = parseFloat(c[1]), col;
      if (k[0] !== 'transparent' && c[0] !== 'transparent') return (isNaN(w) || w >= 50 ? c : k)[0] || null;
      if (c[0] === 'transparent') { col = k[0]; w = isNaN(w) ? parseFloat(k[1]) : 100 - w; } else col = c[0];
      if (isNaN(w)) w = 50;
      r = /^rgb\(([^()]*)\)$/.exec(col); if (r) return 'rgba(' + r[1] + ',' + w / 100 + ')';
      r = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(col);
      if (r) { r = r[1].length === 3 ? r[1].replace(/./g, '$&$&') : r[1]; return 'rgba(' + [0, 2, 4].map(function (i) { return parseInt(r.substr(i, 2), 16); }).join(',') + ',' + w / 100 + ')'; }
      return w < 15 ? 'transparent' : col;
    }
    r = px(n + '(' + a + ')'); if (r !== null) return r + 'px';
    if (a.indexOf('var(') >= 0) {
      var is = p.map(function (x) { return worth(x, 0); }), best = is.indexOf(null) >= 0 ? -1 : n === 'clamp' ? (is[1] < is[0] ? 0 : is[1] > is[2] ? 2 : 1) : is.indexOf(Math[n].apply(Math, is));
      if (best >= 0) return sum_(p[best]);
    }
    if (n === 'clamp') return sum_(p[1]);
    if (n === 'max') { r = p.filter(function (x) { return !/^0[a-z]*$/.test(x); }); if (r.length) p = r; } // a zero only keeps the rest from going below it
    // a percentage takes part: at TV width the fixed one is the smaller, the percentage the larger
    var fix = p.filter(function (x) { return x.indexOf('%') < 0; }), pc = p.filter(function (x) { return x.indexOf('%') >= 0; });
    r = (n === 'min' ? fix[0] || pc[0] : pc[0] || fix[0]) || p[0];
    return sum_(r);
  }

  // ------------------------------------------------------------ declarations
  var SIDE = { 'inline-start': 'left', 'inline-end': 'right', 'block-start': 'top', 'block-end': 'bottom' };
  var PAIR = { inline: ['left', 'right'], block: ['top', 'bottom'] };
  var V = { 'grid-template-columns': 'c', 'grid-template-rows': 'r', 'grid-template-areas': 'a', 'grid-auto-flow': 'f', 'grid-auto-columns': 'ac', 'grid-auto-rows': 'ar', 'grid-column-start': 'cs', 'grid-column-end': 'ce', 'grid-row-start': 'rs', 'grid-row-end': 're', 'justify-items': 'ji', 'justify-self': 'js', 'aspect-ratio': 'q' };
  var flexy = { start: 'flex-start', end: 'flex-end', 'self-start': 'flex-start', 'self-end': 'flex-end', 'space-evenly': 'space-around', normal: 'stretch', left: 'flex-start', right: 'flex-end' };
  function fx(v) { v = v.replace(/^(safe|unsafe|first|last)\s+/, ''); return flexy[v] || v; }
  function lines(v, a, b, out) { var p = splitTop(v, '/'); out.push(['--tv-' + a, p[0].trim()], ['--tv-' + b, p[1] ? p[1].trim() : 'auto']); }
  function template(v, out) {
    if (/["']/.test(v)) {
      var h = splitTop(v, '/'), rows = [], ar = [], last = false;
      splitTop(h[0].replace(/\[[^\]]*\]/g, ' ').trim(), ' ').forEach(function (t) {
        if (/^["']/.test(t)) { ar.push(t); if (last) rows.push('auto'); last = true; } else { rows.push(t); last = false; }
      });
      if (last) rows.push('auto');
      out.push(['--tv-a', ar.join(' ')], ['--tv-r', rows.join(' ')]); if (h[1]) out.push(['--tv-c', h[1].trim()]);
    } else { var p = splitTop(v, '/'); out.push(['--tv-r', p[0].trim()], ['--tv-c', p[1] ? p[1].trim() : 'none']); }
  }
  function decl(p, v) {
    var out = [], m, a, k = p.toLowerCase();
    if (k.slice(0, 2) === '--') { v = value(v); if (/^\d+(\.\d+)?\s+\d+(\.\d+)?%?\s+\d+(\.\d+)?%?$/.test(v)) v = v.replace(/\s+/g, ','); return [[p, v]]; }
    v = value(v);
    if (k === 'display') {
      if (/^(inline-)?grid$/.test(v)) return [['display', v === 'grid' ? 'flex' : 'inline-flex'], ['flex-direction', 'column'], ['--tv-g', '1']];
      if (/flex$/.test(v)) return [['display', v], ['--tv-g', '0']];
      if (v === 'flow-root') return [['display', 'block'], ['overflow', 'hidden']];
      return [[p, v]];
    }
    if (V[k]) { out.push(['--tv-' + V[k], v]); return out; }
    if (k === 'gap' || k === 'grid-gap') { a = splitTop(v, ' '); return [['--tv-rg', a[0]], ['--tv-cg', a[1] || a[0]]]; }
    if (k === 'row-gap' || k === 'grid-row-gap') return [['--tv-rg', v]];
    if (k === 'column-gap' || k === 'grid-column-gap') return [['--tv-cg', v], ['column-gap', v]];
    if (k === 'grid-template' || k === 'grid') { template(v, out); return out; }
    if (k === 'grid-column') { lines(v, 'cs', 'ce', out); return out; }
    if (k === 'grid-row') { lines(v, 'rs', 're', out); return out; }
    if (k === 'grid-area') {
      a = splitTop(v, '/').map(function (x) { return x.trim(); });
      if (a.length === 1 && !/^(\d|auto|span)/.test(a[0])) return [['--tv-n', a[0]]];
      return [['--tv-rs', a[0]], ['--tv-cs', a[1] || 'auto'], ['--tv-re', a[2] || 'auto'], ['--tv-ce', a[3] || 'auto']];
    }
    if (k === 'place-items') { a = splitTop(v, ' '); return [['align-items', fx(a[0])], ['--tv-ji', a[1] || a[0]]]; }
    if (k === 'place-self') { a = splitTop(v, ' '); return [['align-self', fx(a[0])], ['--tv-js', a[1] || a[0]]]; }
    if (k === 'place-content') { a = splitTop(v, ' '); return [['align-content', fx(a[0])], ['justify-content', fx(a[1] || a[0])]]; }
    if (/^(align|justify)-(items|content|self)$/.test(k)) return [[k, fx(v)]];
    if (k === 'inset') { a = splitTop(v, ' '); return [['top', a[0]], ['right', a[1] || a[0]], ['bottom', a[2] || a[0]], ['left', a[3] || a[1] || a[0]]]; }
    if ((m = /^inset-(inline|block)(-start|-end)?$/.exec(k)) || (m = /^((?:scroll-)?(?:margin|padding))-(inline|block)(-start|-end)?$/.exec(k))) {
      var pre = m.length > 3 ? m[1] + '-' : '', ax = m.length > 3 ? m[2] : m[1], end = m.length > 3 ? m[3] : m[2];
      if (end) return [[pre + SIDE[ax + end], v]];
      a = splitTop(v, ' '); return [[pre + PAIR[ax][0], a[0]], [pre + PAIR[ax][1], a[1] || a[0]]];
    }
    if ((m = /^border-(inline|block)(-start|-end)?(-width|-style|-color)?$/.exec(k))) {
      return (m[2] ? [SIDE[m[1] + m[2]]] : PAIR[m[1]]).map(function (s) { return ['border-' + s + (m[3] || ''), v]; });
    }
    if ((m = /^border-(start|end)-(start|end)-radius$/.exec(k))) return [['border-' + (m[1] === 'start' ? 'top' : 'bottom') + '-' + (m[2] === 'start' ? 'left' : 'right') + '-radius', v]];
    if ((m = /^(min-|max-)?(inline|block)-size$/.exec(k))) return [[(m[1] || '') + (m[2] === 'inline' ? 'width' : 'height'), v]];
    if (/^mask/.test(k)) return [['-webkit-' + k, v], [k, v]];
    if (k === 'appearance') return [['-webkit-appearance', v]];
    if (k === 'background-clip' && v === 'text') return [['-webkit-background-clip', 'text']];
    if (/^overflow/.test(k)) { a = v.replace(/clip/g, 'hidden').split(/\s+/); return a.length > 1 ? [['overflow-x', a[0]], ['overflow-y', a[1]]] : [[k, a[0]]]; }
    if (k === 'translate' || k === 'scale') return [['transform', v === 'none' ? v : k + '(' + splitTop(v, ' ').slice(0, 2).join(',') + ')']];
    if (k === 'rotate') return [['transform', v === 'none' ? v : 'rotate(' + v + ')']];
    if (/^(max-|min-)?(width|height)$/.test(k) && v === 'stretch') v = '-webkit-fill-available';
    return [[p, v]];
  }

  // ------------------------------------------------------------ selectors
  var probe = doc.createDocumentFragment(), known = {};
  function valid(s) {
    if (s.indexOf(':') < 0) return true;
    s = s.replace(/([.#])(?:\\[0-9a-f]{1,6}\s?|\\[^0-9a-f]|[\w-]|[^\x00-\x7f])+/gi, '$1x'); // what a class is called makes no difference
    var k = known[s]; if (k !== undefined) return k;
    try { probe.querySelector(s); return (known[s] = true); } catch (e) { return (known[s] = false); }
  }
  function cut_(x) { // where the last element of a selector begins; signs inside brackets do not count
    var i, c, d = 0, at = 0; for (i = 0; i < x.length; i++) { c = x.charAt(i); if (c === '\\') i++; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (!d && /[\s>+~]/.test(c)) at = i + 1; } return at;
  }
  function both(a, b) { // one element that fits both; the name of a tag has to stand first
    var t = /^(\*|[a-z][\w-]*)/i, x = t.exec(a), y = t.exec(b); if (!y) return a + b; b = b.slice(y[0].length); if (y[0] === '*') return a + b || '*';
    if (!x) return y[0] + a + b; if (x[0] !== '*' && x[0].toLowerCase() !== y[0].toLowerCase()) return null; return y[0] + a.slice(x[0].length) + b;
  }
  function expand(s) {
    s = s.trim(); if (!/:(not\(|is\(|where\(|matches\(|focus-visible|fullscreen|placeholder|file-selector-button|any-link|dir\()/.test(s)) return [s];
    s = s.replace(/:focus-visible/g, ':focus').replace(/:fullscreen\b/g, ':-webkit-full-screen').replace(/::placeholder/g, '::-webkit-input-placeholder').replace(/::file-selector-button/g, '::-webkit-file-upload-button').replace(/:any-link/g, ':-webkit-any-link').replace(/:dir\(ltr\)/g, '');
    var i, e, inner;
    while ((i = s.search(/:not\((?=[^)]*[,: ])/)) >= 0) {
      e = closing(s, i + 4); if (e < 0) break;
      inner = s.slice(i + 5, e).trim(); var w = /^:(is|where)\((.*)\)$/.exec(inner); if (w && closing(inner, inner.indexOf('(')) === inner.length - 1) inner = w[2];
      var parts = splitTop(inner, ',').map(function (x) { return x.trim(); }).filter(function (x) { return !/[\s>+~]|:not\(|:is\(|:where\(|:has\(/.test(x); });
      s = s.slice(0, i) + parts.map(function (x) { return ':n\u0001ot(' + x + ')'; }).join('') + s.slice(e + 1);
    }
    s = s.replace(/\u0001/g, '');
    i = s.search(/:(is|where|matches)\(/); if (i < 0) return [s];
    var o = s.indexOf('(', i); e = closing(s, o); if (e < 0) return [s];
    var before = s.slice(0, i), post = s.slice(e + 1), m = cut_(before), comp = before.slice(m), head = before.slice(0, m), out = [];
    splitTop(s.slice(o + 1, e), ',').forEach(function (x) {
      x = x.trim(); if (!x || out.length > 60) return;
      var at = cut_(x), up = at > 0 && at < x.length ? [x, x.slice(0, at)] : null, own_ = both(comp, x.slice(up ? at : 0)), l; if (own_ === null) return;
      if (!up) l = [head + own_];
      else { // "a b:is(.dark *)": .dark may stand above a, between a and b, or be a itself; after "a >" it cannot stand between
        var above = /\s$/.test(up[1]) && !/[>+~]\s*$/.test(up[1]), one_ = up[1].replace(/\s*[>+~]?\s*$/, ''), near = /[>+~]\s*$/.exec(head), t, parts;
        l = near ? [] : [head + up[1] + own_];
        if (head.trim()) {
          if (above) l.push(up[1] + head + own_);
          if (!cut_(one_) && !/[()\[\\]/.test(head)) {
            parts = head.split(/(\s*[\s>+~]\s*)/);
            if (above) for (i = 0; i < parts.length && i < 7; i += 2) { if (parts[i] && (t = both(parts[i], one_)) !== null) { t = parts.slice(0, i).concat(t, parts.slice(i + 1)); l.push(t.join('') + own_); } }
            else if (!near || near[0].trim() === up[1].slice(one_.length).trim()) { t = both(parts[parts.length - 3], one_); if (t !== null) l.push(parts.slice(0, -3).join('') + t + up[1].slice(one_.length) + own_); }
          }
        }
      }
      l.forEach(function (y) { if (out.length < 90) out = out.concat(expand(y + post)); });
    });
    return out;
  }
  function nest(sel, up) {
    if (!up) return sel;
    var out = [];
    up.forEach(function (u) { sel.forEach(function (s) { if (out.length < 200) { s = s.trim(); out.push(s.indexOf('&') >= 0 ? s.replace(/&/g, u) : u + (/^[>+~]/.test(s) ? '' : ' ') + s); } }); });
    return out;
  }

  // ------------------------------------------------------------ rules
  var want = { g: [], q: [] }, seen = {};
  function collect(k, sels) { sels.forEach(function (s) { s = s.replace(/::?(before|after|-webkit-[\w-]+|first-l\w+|selection|backdrop)\b.*$/, ''); if (!s || !valid(s)) return; if (note && !note.had[k + s]) { note.had[k + s] = 1; note[k].push(s); } wanted(k, s); }); }
  function wanted(k, s) { if (!seen[k + s]) { whole = hard = true; seen[k + s] = 1; want[k].push(s); } }
  var note = null; // what one style sheet adds, to be kept with it
  function media(q) {
    if (!/[<>]/.test(q)) return q;
    function lim(n, op, v) { return '(' + (op.charAt(0) === '>' ? 'min-' : 'max-') + n + ':' + (op.length > 1 ? v : 'calc(' + v + ')') + ')'; }
    function edge(op, v) { if (op.length > 1) return v; var x = px(v); return x === null ? v : (op === '>' ? x + 0.02 : x - 0.02) + 'px'; }
    var flip = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
    q = q.replace(/\(\s*([^()<>=]+?)\s*(<=?|>=?)\s*(width|height)\s*(<=?|>=?)\s*([^()<>=]+?)\s*\)/g, function (m, a, o1, n, o2, b) { return lim(n, flip[o1].charAt(0) + '=', edge(flip[o1], a)) + ' and ' + lim(n, o2.charAt(0) + '=', edge(o2, b)); });
    q = q.replace(/\(\s*(width|height)\s*(<=?|>=?)\s*([^()<>=]+?)\s*\)/g, function (m, n, o, v) { return lim(n, o.charAt(0) + '=', edge(o, v)); });
    return q.replace(/\(\s*([^()<>=]+?)\s*(<=?|>=?)\s*(width|height)\s*\)/g, function (m, v, o, n) { return lim(n, flip[o].charAt(0) + '=', edge(flip[o], v)); });
  }
  // style sheets say the same thing over and over: every declaration is worked out once
  var done_ = Object.create(null), kept = 0, keptFor = '', empty_ = 0; // empty_: the timer
  function ready_() {
    var k = rootPx + ' ' + vw_() + ' ' + vh_(); if (k !== keptFor || kept > 6000) { keptFor = k; kept = 0; done_ = Object.create(null); }
    if (!empty_) empty_ = setTimeout(function () { empty_ = 0; done_ = Object.create(null); kept = 0; }, 12000); // the memory is needed for the film
  }
  function body(items) {
    var out = [], g = false, q = false, v = false, m = false, i, k, o;
    for (i = 0; i < items.length; i++) {
      if (typeof items[i] !== 'string') continue; o = done_[items[i]]; if (!o) { o = done_[items[i]] = one(items[i]); kept++; }
      g = g || o.g; q = q || o.q; v = v || o.v; m = m || o.m; for (k = 0; k < o.out.length; k++) out.push(o.out[k]);
    }
    if (m) out = moved(items, out);
    return { css: out.join(';'), g: g, q: q, v: v, list: out };
  }
  // translate, rotate and scale of one rule are one transform here, in the order in which the engine would apply them
  function moved(items, out) {
    var had = {}, n = 0, imp = '', all;
    items.forEach(function (t) { var m = typeof t === 'string' && /^\s*(translate|rotate|scale|transform)\s*:/i.exec(t), o; if (!m) return; o = /^transform:(.*?)(!important)?$/.exec(one(t).out[0].replace(/^\s*transform\s*:\s*/i, 'transform:').replace(/\s*!\s*important\s*$/i, '!important')); if (!o) return; m = m[1].toLowerCase(); if (!had[m]) n++; had[m] = o[1].trim(); imp = imp || o[2] || ''; });
    if (n < 2) return out; all = ['translate', 'rotate', 'scale', 'transform'].map(function (k) { return had[k] === 'none' ? '' : had[k] || ''; }).filter(Boolean).join(' ');
    return out.filter(function (t) { return !/^\s*transform\s*:/i.test(t); }).concat('transform:' + (all || 'none') + imp);
  }
  // most declarations stay as they are: those without a function, a colour with four or eight digits, and one of these names
  var PLAIN = /^(?!--|display|grid|(?:row-|column-)?gap|place-|align-|justify-|inset|mask|appearance|background-clip|overflow|translate|scale|rotate|aspect-ratio|(?:scroll-)?(?:margin|padding)-(?:i|b)[nl]|border-(?:s|e|i|bl)|(?:min-|max-)?(?:inline|block)-size)[a-z-]+\s*:(?!.*(?:stretch|\d[dsl]v[hw]))[^(#]*(?:#(?:[0-9a-f]{3}|[0-9a-f]{6})(?![\w-])[^(#]*)*$/i;
  function one(t) {
      if (PLAIN.test(t)) return { out: [t], g: false, q: false };
      var out = [], g = false, q = false, c = t.indexOf(':'); if (c < 1 || t.charAt(0) === '@') return { out: out };
      var p = t.slice(0, c).trim(), v = t.slice(c + 1).trim(), imp = '', v_ = false;
      if (/!\s*important$/i.test(v)) { v = v.replace(/\s*!\s*important$/i, ''); imp = '!important'; }
      decl(p, v).forEach(function (d) {
        if (d[0].slice(0, 5) === '--tv-') { v_ = true; if (/^--tv-(g|rg|cg|c)$/.test(d[0])) g = true; else if (d[0] === '--tv-q') q = true; }
        out.push(d[0] + ':' + (d[1] || (/^--/.test(d[0]) ? ' ' : '')) + imp); // "--x: ;" is a value of its own: without the space the variable is gone, and all that uses it
      });
      return { out: out, g: g, q: q, v: v_, m: /^(translate|rotate|scale)$/i.test(p) };
  }
  // The values for grids and gaps go to marked elements only, see mark() below. All these rules get the same sign added, so their order stays
  function isOurs_(d) { return d.charCodeAt(0) === 45 && d.slice(0, 5) === '--tv-'; }
  function solid(s) { return !/::|:(before|after|first-l)/.test(s); }
  function marked(s) { return s + '[data-tvz]'; }
  function rules(items, up, ctx) {
    var out = '', plain;
    if (up && (plain = body(items)).css) {
      var ok = up.filter(valid);
      if (ok.length) {
        if (!plain.v) out += ok.join(',') + '{' + plain.css + '}'; else {
          if (plain.g) collect('g', ok); if (plain.q) collect('q', ok); var ours_ = plain.list.filter(isOurs_), at = ok.filter(solid).map(marked);
          if (ours_.length < plain.list.length) out += ok.join(',') + '{' + plain.list.filter(function (d) { return !isOurs_(d); }).join(';') + '}'; if (at.length) out += at.join(',') + '{' + ours_.join(';') + '}';
        }
      }
    }
    items.forEach(function (r) {
      if (typeof r === 'string') {
        if (up) return;
        if (/^@import/i.test(r)) ctx.imports += r.replace(/^(@import\s+(?:url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*'))\s*layer\b(\s*\([^)]*\))?/i, '$1').replace(/\s+supports\((?:[^()]|\([^()]*\))*\)/i, '') + ';'; // else the engine takes them for the name of a screen and leaves the file out
        else if (/^@layer/i.test(r)) r.slice(6).split(',').forEach(function (n) { n = n.trim(); if (ctx.order.indexOf(n) < 0) ctx.order.push(n); });
        return;
      }
      var m = /^@([\w-]+)\s*([\s\S]*)$/.exec(r.p), inner;
      if (!m) { var s = []; nest(splitTop(r.p, ','), up).forEach(function (x) { s = s.concat(expand(x)); }); out += rules(r.b, s, ctx); return; }
      switch (m[1].toLowerCase()) {
        case 'media': inner = rules(r.b, up, ctx); if (inner) out += '@media ' + media(m[2]) + '{' + inner + '}'; break;
        case 'supports':
          inner = rules(r.b, up, ctx);
          if (inner) out += '@supports ' + m[2].replace(/\(\s*(display\s*:\s*(inline-)?grid|(row-|column-|grid-)?gap\s*:[^()]+|inset\s*:[^()]+|aspect-ratio\s*:[^()]+|grid[\w-]*\s*:[^()]+)\s*\)/gi, '(display:block)') + '{' + inner + '}';
          break;
        case 'layer':
          inner = rules(r.b, up, ctx); var n = m[2].trim();
          if (ctx.flat) { out += inner; break; }
          if (ctx.order.indexOf(n) < 0) ctx.order.push(n);
          ctx.layers[n] = (ctx.layers[n] || '') + inner; break;
        case 'property':
          var iv = r.b.filter(function (t) { return typeof t === 'string' && /^initial-value\s*:/i.test(t); })[0];
          if (iv) ctx.props += m[2].trim() + ':' + value(iv.slice(iv.indexOf(':') + 1).trim()) + ';';
          break;
        case 'keyframes': case '-webkit-keyframes':
          out += r.p + '{' + r.b.map(function (k) { return typeof k === 'string' ? '' : k.p + '{' + body(k.b).css + '}'; }).join('') + '}'; break;
        case 'font-face': case 'page':
          out += r.p + '{' + r.b.filter(function (t) { return typeof t === 'string'; }).join(';') + '}'; break;
        case 'scope': out += rules(r.b, up, ctx); break;
      }
    });
    return out;
  }
  function rewrite(css, flat) {
    var ctx = blank_(flat), main; ready_(); from_(css); main = rules(parse(css), null, ctx); return joined(ctx, main);
  }
  function blank_(flat) { return { imports: '', order: [], layers: {}, props: '', flat: flat }; }
  function joined(ctx, main) {
    return ctx.imports + (ctx.props ? '*,::before,::after{' + ctx.props + '}' : '') + ctx.order.map(function (n) { return ctx.layers[n] || ''; }).join('') + main;
  }
  window.__tvfix.rewrite = rewrite;
  // The pages of a site mostly share their style sheets. The result is kept for this visit, and by the service on the TV for the next
  // ones: converting takes the TV up to a second, and nothing on the page moves meanwhile.
  var STORE = 'http://127.0.0.1:8099/css?k=', shut = false;
  function key_(css) { // null: too short to be worth it, or too long
    var n = css.length, i, c, a = 5381, b = 52711; if (n < 4000 || n > 6e5) return null; for (i = 0; i < n; i++) { c = css.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b ^ c, 0x01000193); }
    return [n, a >>> 0, b >>> 0, rootPx, vw_(), vh_(), '__CONVERTER__'].join('-'); // the last one is another number for each version of this file (build.js)
  }
  function unpack(v) { var i = v.indexOf('\n'), r = JSON.parse(v.slice(0, i)); r.g.forEach(function (s) { wanted('g', s); }); r.q.forEach(function (s) { wanted('q', s); }); S.kept = (S.kept || 0) + 1; return v.slice(i + 1); }
  function visit_(k) { try { var v = sessionStorage.getItem('tvb-css ' + k); if (v && !dueT && sessionStorage.getItem(DUE)) dueT = setTimeout(keepAll, 3000); return v ? unpack(v) : null; } catch (e) { return null; } }
  // Kept as soon as the page has calmed down or is left: who goes from page to page quickly would else have everything converted each time.
  // What could not be handed to the service any more is noted, and the next page of the site does it.
  var due_ = [], dueT = 0, DUE = 'tvb-css-due';
  function put_(k, v) { try { var all = 0, i, x; for (i = 0; i < sessionStorage.length; i++) { x = sessionStorage.key(i); if (x.slice(0, 8) === 'tvb-css ') all += sessionStorage.getItem(x).length; } if (all + v.length < 1.2e6) { sessionStorage.setItem('tvb-css ' + k, v); return true; } } catch (e) {} return false; }
  function hand_(k, v) { if (!shut) try { var q = new XMLHttpRequest(); q.open('POST', STORE + k); q.send(v); } catch (e) {} }
  function keepAll(leaving) {
    clearTimeout(dueT); dueT = 0; var l = due_, left = []; due_ = []; l.forEach(function (d) { var in_ = put_(d.k, d.v); if (d.here) return; if (!leaving) hand_(d.k, d.v); else if (in_) left.push(d.k); });
    try { if (leaving) { if (left.length) sessionStorage.setItem(DUE, left.join(' ')); return; } var o = sessionStorage.getItem(DUE); if (o) { sessionStorage.removeItem(DUE); o.split(' ').forEach(function (k) { var v = sessionStorage.getItem('tvb-css ' + k); if (v) hand_(k, v); }); } } catch (e) {}
  }
  function keepCss(k, v, here) { due_.push({ k: k, v: v, here: here }); if (!dueT) dueT = setTimeout(keepAll, 3000); }
  window.addEventListener('pagehide', function () { if (due_.length) keepAll(true); });
  function noted_(f) { var n = note = { g: [], q: [], had: {} }, r; try { r = f(); } finally { note = null; } return { n: n, r: r }; }
  function packed_(n, r) { return JSON.stringify({ g: n.g, q: n.q }) + '\n' + r; }
  function kept_(css) { // at once, for a style sheet that stands in the page
    var k = key_(css), r, q, v; if (!k) return rewrite(css); r = visit_(k); if (r !== null) return r;
    if (!shut) try { q = new XMLHttpRequest(); q.open('GET', STORE + k, false); q.send(); if (q.status === 200 && q.responseText) { v = q.responseText; r = unpack(v); keepCss(k, v, true); return r; } } catch (e) { shut = true; }
    q = performance.now(); r = noted_(function () { return rewrite(css); }); S.conv = Math.round((S.conv || 0) + performance.now() - q); keepCss(k, packed_(r.n, r.r)); return r.r;
  }
  function later_(css, cb) { // for a file of the site: asks the service first, and converts in small pieces
    var k = key_(css), r, q; if (!k) { cb(rewrite(css)); return; } r = visit_(k); if (r !== null) { cb(r); return; }
    function work() {
      var items = parse(css), ctx = blank_(), main = '', i = 0, n = { g: [], q: [], had: {} }; (function go() {
        var t = performance.now(); ready_(); from_(css); note = n; try { while (i < items.length && performance.now() - t < 12) { main += rules(items.slice(i, i + 20), null, ctx); i += 20; } } finally { note = null; } S.conv = Math.round((S.conv || 0) + performance.now() - t);
        if (i < items.length) { setTimeout(go, 0); return; } main = joined(ctx, main); keepCss(k, packed_(n, main)); cb(main);
      })();
    }
    if (shut) { work(); return; } q = new XMLHttpRequest(); q.onload = function () { var v = q.responseText, r = null; if (q.status === 200 && v) try { r = unpack(v); } catch (e) {} if (r === null) work(); else { keepCss(k, v, true); cb(r); } }; q.onerror = function () { shut = true; work(); };
    try { q.open('GET', STORE + k); q.send(); } catch (e) { shut = true; work(); }
  }

  // ------------------------------------------------------------ style sheets
  var base = null, START = { g: '0', c: 'none', r: 'none', a: 'none', cg: '0', rg: '0', f: 'row', ac: 'auto', ar: 'auto', cs: 'auto', ce: 'auto', rs: 'auto', re: 'auto', n: 'none', ji: 'normal', js: 'auto', q: 'auto' }, used_ = { g: 1 }, more = false;
  // An element that is measured starts without grid values, so that it inherits none. Such values make it dear for the engine to work
  // out the styles, at every change of the page: only the elements that are measured get them, and only those that the page uses.
  function reset() {
    if (!doc.documentElement || base && !more) return; var fresh = !base, t = ''; more = false; for (var k in used_) t += '--tv-' + k + ':' + START[k] + ';';
    if (fresh) { base = doc.createElement('style'); base.__tv = 1; } base.textContent = 'head,script,style,template,link,meta,title{display:none!important}[data-tvz]{' + t + '}';
    if (fresh) { var h = doc.head || doc.documentElement; h.insertBefore(base, h.firstChild); }
  }
  function uses(css) { var re = /--tv-([a-z]+):/g, m; while ((m = re.exec(css))) if (START[m[1]] && !used_[m[1]]) { used_[m[1]] = 1; more = true; } reset(); }
  function mark(e) { if (!e.hasAttribute('data-tvz')) e.setAttribute('data-tvz', ''); }
  function var_(cs, k) { return used_[k] ? cs.getPropertyValue('--tv-' + k) : START[k]; }
  function absolute(css, from) {
    return css.replace(/url\(\s*(?:"((?:[^"\\]|\\[\s\S])*)"|'((?:[^'\\]|\\[\s\S])*)'|([^)"']*))\s*\)/gi, function (m, a, b, c) { var u = (a || b || c || '').trim(); if (!u || /^(data:|https?:|\/\/|#|blob:)/i.test(u)) return m; try { return 'url("' + new URL(u, from).href + '")'; } catch (e) { return m; } })
      .replace(/@import\s+(["'])([^"']+)\1/gi, function (m, q, u) { try { return '@import "' + new URL(u, from).href + '"'; } catch (e) { return m; } });
  }
  function doStyle(st) {
    if (st.__tv === st.textContent || st.__tv === 1) return;
    var t = st.textContent; if (!t || t.length > 3e6 || !NEED.test(t)) { st.__tv = t; return; }
    try { var r = kept_(t); uses(r); st.textContent = r; if (!st.sheet && st.parentNode) { st.textContent = t; st.__tv = t; S.refused = (S.refused || 0) + 1; return; } st.__tv = st.textContent; S.sheets++; whole = hard = true; plan(); } catch (e) { st.__tv = t; S.error = String(e); }
  }
  // Files that are on their way together are put in together: each time the engine works out all styles again, and the layout is measured
  var onWay = 0, ready = [], readyT = 0;
  function putIn() { clearTimeout(readyT); readyT = 0; var l = ready; ready = []; l.forEach(function (f) { f(); }); }
  function doLink(l) {
    if (l.__tv || !/(^|\s)stylesheet(\s|$)/i.test(l.rel) || /(^|\s)alternate(\s|$)/i.test(l.rel) || l.hasAttribute('disabled') || !l.href) return; // (those are not in use)
    var over_ = false; function end(f) { if (over_) return; over_ = true; onWay--; if (f) ready.push(f); if (!onWay) putIn(); else if (ready.length && !readyT) readyT = setTimeout(putIn, 150); }
    l.__tv = 1; onWay++; var href = l.href, x = new XMLHttpRequest(), again = href.indexOf(location.origin + '/') ? 0 : 4; // of the site itself: a broken connection is worth another try
    function done() {
      var t = x.responseText; if (x.status && x.status !== 200 || !t) { S.blocked++; end(); return; }
      if (t.length > 3e6 || !NEED.test(t)) { end(); return; }
      later_(absolute(t, href), function (r) { end(function () {
        if (l.href !== href) return; // the page has put another one in its place
        try {
          var st = doc.createElement('style'); uses(r); st.__tv = 1; st.textContent = r; st.media = l.media; st.__from = l; l.__to = st;
          if (l.parentNode) { l.parentNode.insertBefore(st, l.nextSibling); if (!st.sheet || !st.sheet.cssRules.length) { l.parentNode.removeChild(st); l.__to = null; S.refused = (S.refused || 0) + 1; return; } var has = l.sheet; try { has = has && (!has.cssRules || has.cssRules.length); } catch (e) {} if (has) { l.sheet.disabled = true; l.disabled = true; } l.addEventListener('load', function () { if (l.sheet) l.sheet.disabled = true; }); } // (not before it is there: a file switched off on its way never says "load", and sites wait for that. One that broke has an empty sheet)
          S.sheets++; whole = hard = true; plan();
        } catch (e) { S.error = String(e); }
      }); });
    }
    function ask() { try { x.open('GET', href); x.send(); } catch (e) { S.blocked++; end(); } }
    x.onload = done; x.onerror = x.onabort = function () { if (again-- > 0) setTimeout(ask, 0); else { S.blocked++; end(); } }; ask(); // (a connection that the server ends counts as "abort")
  }
  var styles_ = doc.getElementsByTagName('style'), links_ = doc.getElementsByTagName('link'); // the engine keeps these lists up to date by itself
  function look() { var i, e; for (i = 0; (e = styles_[i]); i++) if (e.__tv === undefined) doStyle(e); for (i = 0; (e = links_[i]); i++) if (!e.__tv) doLink(e); }
  var insert = CSSStyleSheet.prototype.insertRule;
  CSSStyleSheet.prototype.insertRule = function (r, i) {
    if (typeof r === 'string' && NEED.test(r) && !/^@(import|font-face|namespace)/.test(r)) {
      try { var t = rewrite(r, true); uses(t); if (t) { whole = hard = true; plan(); return insert.call(this, '@media all{' + t + '}', i || 0); } return insert.call(this, '@media not all{}', i || 0); } catch (e) {}
    }
    return insert.call(this, r, i || 0);
  };

  // ------------------------------------------------------------ layout
  var INL = '[style*="grid"],[style*="gap"],[style*="inset"],[style*="aspect-ratio"],[style*="-inline"],[style*="-block:"]';
  function num(v) { return parseFloat(v) || 0; }
  function len(v, w) { v = (v || '').trim(); if (!v || v === 'normal' || v === '0') return 0; if (/^-?[\d.]+px$/.test(v)) return parseFloat(v); if (/%$/.test(v)) return parseFloat(v) * w / 100; var r = px(v); return r === null ? 0 : r; }
  function tracks(t, w, gap, count) { // -> [{fr, px, auto}]
    var out = [];
    t = t.replace(/\[[^\]]*\]/g, ' ').trim(); if (!t || t === 'none' || t === 'subgrid' || t === 'masonry') return out;
    function one(x) {
      var m = /^minmax\(([\s\S]*)\)$/i.exec(x), p;
      if (m) { p = splitTop(m[1], ','); var hi = one(p[1].trim()), lo = one(p[0].trim()); if (hi.fr || hi.auto) { hi.min = lo.px || 0; return hi; } return hi; }
      if (/^fit-content/i.test(x) || /^(auto|min-content|max-content)$/i.test(x)) return { auto: 1, fr: 0, px: 0 };
      if (/fr$/i.test(x)) return { fr: num(x), px: 0 };
      return { fr: 0, px: Math.max(0, len(x, w)) };
    }
    splitTop(t, ' ').forEach(function (x) {
      x = x.trim(); if (!x) return;
      var m = /^repeat\(([\s\S]*)\)$/i.exec(x), a, list, n, need;
      if (!m) { out.push(one(x)); return; }
      a = m[1].indexOf(','); n = m[1].slice(0, a).trim(); list = splitTop(m[1].slice(a + 1).trim(), ' ').map(one);
      if (/^auto-fi/i.test(n)) {
        need = 0; list.forEach(function (k) { need += (k.min || k.px || 100) + gap; });
        var fit = Math.max(1, Math.floor((w + gap + 0.5) / need)); if (/fit/i.test(n) && count) fit = Math.min(fit, Math.ceil(count / list.length)) || 1; n = fit;
      }
      for (n = Math.min(+n || 1, 100); n > 0; n--) list.forEach(function (k) { out.push({ fr: k.fr, px: k.px, auto: k.auto, min: k.min }); });
    });
    return out;
  }
  function areas(t) { if (!t || t === 'none') return null; var m = t.match(/"[^"]*"|'[^']*'/g); if (!m) return null; var o = {}, cols = 0; m.forEach(function (r, y) { r.slice(1, -1).trim().split(/\s+/).forEach(function (n, x) { cols = Math.max(cols, x + 1); if (n.charAt(0) === '.') return; var a = o[n]; if (!a) o[n] = { c: x, r: y, cs: 1, rs: 1 }; else { a.cs = Math.max(a.cs, x - a.c + 1); a.rs = Math.max(a.rs, y - a.r + 1); } }); }); o['\u0000'] = { cols: cols, rows: m.length }; return o; }
  function line(s, e, n) { // -> {at, span}
    var m, a = null, b = null, sp = 0; s = (s || 'auto').trim(); e = (e || 'auto').trim();
    if ((m = /^span\s+(\d+)/.exec(s)) || (m = /^span\s+(\d+)/.exec(e))) sp = +m[1];
    if (/^-?\d+$/.test(s)) a = +s; if (/^-?\d+$/.test(e)) b = +e;
    if (a !== null && a < 0) a = n + 2 + a; if (b !== null && b < 0) b = n + 2 + b;
    if (a !== null && b !== null) return { at: Math.min(a, b) - 1, span: Math.abs(b - a) || 1 };
    if (a !== null) return { at: a - 1, span: sp || 1 };
    if (b !== null) return { at: Math.max(0, b - 1 - (sp || 1)), span: sp || 1 };
    return { at: null, span: sp || 1 };
  }
  var wrote = 0, byHand = false; // how much the pass has changed; cells that are placed by hand
  function set(el, o) { // our own inline styles; what is not named any more is taken away
    var old = el.__tvs || {}, k, was = wrote; for (k in old) if (!(k in o)) { wrote++; el.style.removeProperty(k); }
    for (k in o) if (old[k] !== o[k]) { wrote++; el.style.setProperty(k, o[k], 'important'); }
    el.__tvs = o; if (wrote !== was && !byHand) within(el); // what holds it may get another size
  }
  var NOBOX = /^(SCRIPT|STYLE|TEMPLATE|LINK|META|NOSCRIPT)$/;
  function kidsOf(el) {
    var out = [], c = el.firstElementChild, s; for (; c; c = c.nextElementSibling) {
      if (NOBOX.test(c.tagName)) continue;
      s = getComputedStyle(c); if (s.display === 'none' || ((s.position === 'absolute' || s.position === 'fixed') && !(c.__tvs && c.__tvs.position))) continue;
      out.push({ el: c, s: s, order: +s.order || 0, i: out.length });
    }
    if (out.some(function (k) { return k.order; })) out.sort(function (a, b) { return a.order - b.order || a.i - b.i; });
    return out;
  }
  function margins(k) { // the page's own margins, "auto" kept
    var c = k.el; if (c.__tvm) return c.__tvm; var m = { l: num(k.s.marginLeft), t: num(k.s.marginTop), r: num(k.s.marginRight), b: num(k.s.marginBottom) }, i, r, d, l;
    if ((m.l || m.t || m.r) && window.getMatchedCSSRules) {
      r = window.getMatchedCSSRules(c); for (i = 0; r && i < r.length; i++) { d = r[i].style; l = d.marginLeft; if (l) m.al = l === 'auto'; l = d.marginTop; if (l) m.at = l === 'auto'; l = d.marginRight; if (l) m.ar = l === 'auto'; }
    }
    c.__tvm = m; return m;
  }
  function R(x) { return Math.round(x * 100) / 100; }
  function grid(el, cs, jobs) {
    dear_(el);
    var get = function (n) { return var_(cs, n).trim(); };
    var w = el.clientWidth - num(cs.paddingLeft) - num(cs.paddingRight), kids = kidsOf(el); if (!kids.length) return; kids.forEach(function (k) { mark(k.el); });
    var cg = len(get('cg'), w), rg = len(get('rg'), w), ar = areas(get('a')), T = tracks(get('c'), w, cg, kids.length), rowT = tracks(get('r'), 0, rg, 0);
    var flow = get('f'), ji = get('ji'), colflow = /column/.test(flow), i, x, y;
    if (!T.length && ar) for (i = 0; i < ar['\u0000'].cols; i++) T.push({ fr: 1, px: 0 });
    kids.forEach(function (k) {
      var n = var_(k.s, 'n').trim(), g = function (p) { return var_(k.s, p); }; k.m = margins(k);
      if (ar && ar[n]) { k.c = { at: ar[n].c, span: ar[n].cs }; k.r = { at: ar[n].r, span: ar[n].rs }; } else { k.c = line(g('cs'), g('ce'), T.length); k.r = line(g('rs'), g('re'), rowT.length); }
      k.js = g('js').trim(); if (!k.js || k.js === 'auto') k.js = ji;
    });
    if (colflow) { // one column after the other
      var perCol = Math.max(1, rowT.length), auto = tracks(get('ac'), w, cg, 0)[0] || { auto: 1, fr: 0, px: 0 };
      kids.forEach(function (k, i) { if (k.c.at === null) k.c.at = Math.floor(i / perCol); if (k.r.at === null) k.r.at = i % perCol; });
      var most = 0; kids.forEach(function (k) { most = Math.max(most, k.c.at + k.c.span); }); while (T.length < most) T.push({ fr: auto.fr, px: auto.px, auto: auto.auto });
    }
    if (!T.length) { var far = 1; kids.forEach(function (k) { far = Math.max(far, (k.c.at || 0) + k.c.span); }); for (i = 0; i < Math.min(far, 24); i++) T.push(far > 1 ? { auto: 1, fr: 0, px: 0 } : { fr: 1, px: 0 }); }
    var n = T.length;
    // places
    var used = {}, cy = 0, cx = 0, free = function (x, y, a, b) { for (var j = 0; j < b; j++) for (var i = 0; i < a; i++) if (used[(y + j) + '_' + (x + i)]) return false; return true; };
    var take = function (k) { for (var j = 0; j < k.r.span; j++) for (var i = 0; i < k.c.span; i++) used[(k.y + j) + '_' + (k.x + i)] = 1; };
    kids.forEach(function (k) { k.c.span = Math.min(k.c.span, n); if (k.c.at !== null) k.c.at = Math.max(0, Math.min(k.c.at, n - k.c.span)); if (k.c.at !== null && k.r.at !== null) { k.x = k.c.at; k.y = Math.max(0, k.r.at); take(k); k.fixed = 1; } });
    kids.forEach(function (k) {
      if (k.fixed) return; var guard = 0;
      if (/dense/.test(flow)) { cx = 0; cy = 0; }
      if (k.c.at !== null) { if (k.c.at < cx) cy++; cx = k.c.at; while (!free(cx, cy, k.c.span, k.r.span) && guard++ < 2000) cy++; }
      else if (k.r.at !== null) { x = 0; while (!free(x, k.r.at, k.c.span, k.r.span) && x < n && guard++ < 2000) x++; k.x = Math.min(x, n - k.c.span); k.y = k.r.at; take(k); return; }
      else while ((cx + k.c.span > n || !free(cx, cy, k.c.span, k.r.span)) && guard++ < 5000) { cx++; if (cx + k.c.span > n) { cx = 0; cy++; } }
      k.x = cx; k.y = cy; take(k); cx += k.c.span;
    });
    var rows = 0, simple = true, px0 = -1, py0 = 0; kids.forEach(function (k) { rows = Math.max(rows, k.y + k.r.span); if (k.r.span > 1 || k.y < py0 || (k.y === py0 && k.x < px0)) simple = false; px0 = k.x + k.c.span; py0 = k.y; });
    var fr = 0, fixed = 0, autos = 0; T.forEach(function (t) { fr += t.fr; fixed += t.px; autos += t.auto ? 1 : 0; });
    var ai = cs.alignItems, box = { 'flex-wrap': 'nowrap' }, inner = { 'box-sizing': 'border-box', 'min-width': '0' };
    S.grids++;
    function merge(o) { var r = {}, k; for (k in inner) r[k] = inner[k]; for (k in o) r[k] = o[k]; return r; }
    if (n === 1 && simple) { // a plain column
      var fill = rowT.some(function (t) { return t.fr; });
      box['align-items'] = /center/.test(ji) ? 'center' : /start|left/.test(ji) ? 'flex-start' : /end|right/.test(ji) ? 'flex-end' : 'stretch';
      if (!fill && kids.length === 1 && /center/.test(ai)) box['justify-content'] = 'center';
      jobs.push([el, box]);
      kids.forEach(function (k, i) { var o = { 'max-width': '100%' }, t = rowT[k.y]; if (i && rg) o['margin-top'] = R(rg + (k.m.at ? 0 : k.m.t)) + 'px'; o.flex = t && t.fr ? t.fr + ' 1 auto' : '0 0 auto'; if (t && t.px) o['min-height'] = t.px + 'px'; if (k.js !== ji && k.js && k.js !== 'normal') o['align-self'] = fx(k.js); jobs.push([k.el, o]); });
      return;
    }
    box['flex-direction'] = 'row'; box['align-items'] = ai === 'normal' ? 'stretch' : ai;
    if (simple && rows === 1 && autos) { // one row with columns as wide as their content
      jobs.push([el, box]); var at = 0;
      kids.forEach(function (k, i) {
        var t = T[k.x], o = {}, f = 0, p = 0, au = false, j; for (j = k.x; j < k.x + k.c.span; j++) { f += T[j].fr; p += T[j].px; au = au || T[j].auto; } p += cg * (k.c.span - 1);
        o.flex = f ? f + ' 1 ' + R(p) + 'px' : au ? (fr ? '0 1 auto' : (/center|start|end|between|around/.test(cs.justifyContent) && cs.justifyContent !== 'flex-start' ? '0 1 auto' : '1 1 auto')) : '0 0 ' + R(p) + 'px';
        if (k.x && cg && i) o['margin-left'] = R(cg * (k.x - at + 1) + (k.m.al ? 0 : k.m.l)) + 'px'; at = k.x + k.c.span; if (t.auto && !f) o['min-width'] = 'auto'; jobs.push([k.el, merge(o)]);
      });
      return;
    }
    if (autos) jobs.auto.push({ kids: kids.filter(function (k) { return k.c.span === 1 && T[k.x].auto; }), then: widths }); else widths();
    function widths() {
    var left = Math.max(0, w - fixed - cg * (n - 1)), W = T.map(function (t) { return t.px; });
    if (autos) {
      T.forEach(function (t, x) { if (!t.auto) return; var m = 0; kids.forEach(function (k) { if (k.x === x && k.c.span === 1) m = Math.max(m, k.wide); }); W[x] = m; });
      var sum = 0; T.forEach(function (t, x) { if (t.auto) sum += W[x]; });
      if (sum > left) T.forEach(function (t, x) { if (t.auto) W[x] *= left / sum; }); else if (!fr) T.forEach(function (t, x) { if (t.auto) W[x] += (left - sum) / autos; });
      left = Math.max(0, left - Math.min(sum, left));
    }
    if (fr) { // a column never gets narrower than its minimum
      var pool = T.map(function (t, x) { return t.fr ? x : -1; }).filter(function (x) { return x >= 0; }), again = true, f2 = fr, l2 = left;
      while (again) { again = false; pool = pool.filter(function (x) { var s = l2 * T[x].fr / f2; if (T[x].min && s < T[x].min) { W[x] = T[x].min; l2 -= T[x].min; f2 -= T[x].fr; again = true; return false; } return true; }); if (!pool.length) break; }
      pool.forEach(function (x) { W[x] = Math.max(0, l2) * T[x].fr / Math.max(1, f2); });
    }
    var X = [0]; for (i = 0; i < n; i++) X.push(X[i] + W[i] + cg);
    var span = function (k) { return X[k.x + k.c.span] - X[k.x] - cg; };
    if (simple) {
      box['flex-wrap'] = 'wrap'; box['align-content'] = 'flex-start'; if (fr || autos) box['justify-content'] = 'flex-start'; jobs.push([el, box]); var ey = -1, ex = 0;
      kids.forEach(function (k, i) {
        var o = {}, ml = 0, sw = span(k) - (k.m.al ? 0 : k.m.l) - (k.m.ar ? 0 : k.m.r); if (k.y !== ey) { ey = k.y; ex = 0; ml = X[k.x]; } else ml = X[k.x] - ex; ex = X[k.x + k.c.span] - cg;
        o.flex = '0 0 ' + R(Math.max(0, sw - 0.1)) + 'px'; o['max-width'] = R(Math.max(0, sw - 0.1)) + 'px'; if (ml || k.m.l) o['margin-left'] = R(ml + (k.m.al ? 0 : k.m.l)) + 'px';
        if (k.y && rg) o['margin-top'] = R(rg + (k.m.at ? 0 : k.m.t)) + 'px'; if (rowT[k.y] && rowT[k.y].px) o['min-height'] = rowT[k.y].px + 'px'; if (/center/.test(k.js)) o['text-align'] = 'center'; jobs.push([k.el, merge(o)]);
      });
      return;
    }
    // cells over several rows or out of order: measured, then placed
    var H = [], Y = [0], autoR = tracks(get('ar'), 0, 0, 0)[0], place = cs.position, pl, pt, more_;
    var before = [el].concat(kids.map(function (k) { return k.el; })).map(function (e) { return [e, JSON.stringify(e.__tvs)]; }), count_;
    jobs.late.push([function () {
      count_ = wrote; byHand = true; set(el, { display: 'block', position: place === 'static' ? 'relative' : place });
      kids.forEach(function (k) { set(k.el, merge({ position: 'absolute', width: R(Math.max(0, span(k) - (k.m.al ? 0 : k.m.l) - (k.m.ar ? 0 : k.m.r))) + 'px', 'max-width': 'none' })); });
    }, function () {
      for (i = 0; i < rows; i++) H[i] = rowT[i] && rowT[i].px || !rowT[i] && autoR && (autoR.px || autoR.min) || 0;
      kids.forEach(function (k) { k.h = k.el.offsetHeight + (k.m.at ? 0 : k.m.t) + k.m.b; k.as = k.s.alignSelf; });
      kids.forEach(function (k) { if (k.r.span === 1 && !(rowT[k.y] && rowT[k.y].px)) H[k.y] = Math.max(H[k.y], k.h); });
      kids.forEach(function (k) { if (k.r.span < 2) return; var s = rg * (k.r.span - 1), j; for (j = 0; j < k.r.span; j++) s += H[k.y + j]; if (k.h > s) for (j = 0; j < k.r.span; j++) H[k.y + j] += (k.h - s) / k.r.span; });
      for (i = 0; i < rows; i++) Y.push(Y[i] + H[i] + rg);
      pl = num(cs.paddingLeft); pt = num(cs.paddingTop); more_ = cs.boxSizing === 'border-box' ? pt + num(cs.paddingBottom) + num(cs.borderTopWidth) + num(cs.borderBottomWidth) : 0;
    }, function () {
      kids.forEach(function (k) {
        var h = Y[k.y + k.r.span] - Y[k.y] - rg, o = merge(k.el.__tvs), as = k.as; if (!as || as === 'auto' || as === 'normal') as = ai; o.left = R(pl + X[k.x]) + 'px'; o.top = R(pt + Y[k.y] + (/center/.test(as) ? (h - k.h) / 2 : /end/.test(as) ? h - k.h : 0)) + 'px';
        if (/stretch|normal/.test(as)) o.height = R(h - (k.m.at ? 0 : k.m.t) - k.m.b) + 'px'; set(k.el, o);
      });
      var o = el.__tvs, all = {}, q; for (q in o) all[q] = o[q]; q = Y[rows] - rg; all['min-height'] = R(q + more_) + 'px'; set(el, all); S.late = (S.late || 0) + 1; S.placed = true; if (before.every(function (b) { return b[1] === JSON.stringify(b[0].__tvs); })) wrote = count_; else within(el); byHand = false;
    }]);
    }
  }
  function text_(n, way) { n = n[way]; while (n && (n.nodeType === 8 || n.nodeType === 3 && !/\S/.test(n.data))) n = n[way]; return !!n && n.nodeType === 3; }
  function gaps(el, cs, jobs) {
    var w = el.__tvw, cg = var_(cs, 'cg'), rg = var_(cs, 'rg'), pc = /%/.test(cg + rg); cg = len(cg, w); rg = len(rg, w); if (!pc) el.__tvfree = true; if (!cg && !rg && !el.__tvgap) return;
    el.__tvgap = 1; dear_(el); var kids = kidsOf(el), col = /^column/.test(cs.flexDirection), rev = /reverse/.test(cs.flexDirection), wrap = cs.flexWrap !== 'nowrap', g = col ? rg : cg; S.gaps++; if (wrap && !col) el.__tvfree = false;
    var text = !rev && g && [].some.call(el.childNodes, function (n) { return n.nodeType === 3 && /\S/.test(n.data); }); // bare words take part as well, such as those behind an icon
    if (kids.length < 2 && !el.__tvk && !(text && kids.length)) return; el.__tvk = 1;
    var inside = w - num(cs.paddingLeft) - num(cs.paddingRight), sum = 0, row = 0, first = true;
    kids.forEach(function (k, i) {
      var m = margins(k), o = {}, had = k.el.__tvs || {}, side = col ? (rev ? 'bottom' : 'top') : (rev ? 'right' : 'left'), own = col ? (rev ? m.b : m.at ? null : m.t) : (rev ? (m.ar ? null : m.r) : m.al ? null : m.l);
      if (wrap && !col) {
        var b = k.s.flexBasis, ow = /px$/.test(b) ? Math.max(num(b), num(k.s.minWidth)) : /%$/.test(b) ? parseFloat(b) * inside / 100 : k.el.offsetWidth; ow += (m.al ? 0 : m.l) + (m.ar ? 0 : m.r);
        if (!first && sum + cg + ow > inside + 0.6) { row++; first = true; sum = 0; }
        sum += ow + (first ? 0 : cg); if (!first && own !== null && cg) o['margin-' + side] = R(own + cg) + 'px'; if (row && rg) o['margin-top'] = R((m.at ? 0 : m.t) + rg) + 'px'; first = false;
      } else if (i && own !== null && g) o['margin-' + side] = R(own + g) + 'px';
      if (text) {
        if (!o['margin-' + side] && own !== null && text_(k.el, 'previousSibling')) o['margin-' + side] = R(own + g) + 'px';
        if ((col || !m.ar) && text_(k.el, 'nextSibling')) { o[col ? 'margin-bottom' : 'margin-right'] = R((col ? m.b : m.r) + g) + 'px'; if (wrap && !col) sum += cg; }
      }
      for (var q in had) if (!/^margin-/.test(q)) o[q] = had[q];
      jobs.push([k.el, o]);
    });
  }
  function ratio(el, cs, put) {
    var full = doc.webkitFullscreenElement; if (full && (el === full || !full.contains(el)) || doc.documentElement.classList.contains('tvb-theater')) return; // its size in full screen is not the one it has in the page
    var m = /([\d.]+)\s*(?:\/\s*([\d.]+))?/.exec(var_(cs, 'q')); if (!m) return; var r = m[1] / (m[2] || 1), w = el.offsetWidth, h; el.__tvsz = epoch + ' ' + w + ' ' + el.offsetHeight; if (!r || !w || cs.display === 'inline') return;
    h = w / r; if (el.__tvq && Math.abs(el.__tvq - h) < 1) return; if (/^(IMG|VIDEO)$/.test(el.tagName) && cs.objectFit === 'fill' && el.naturalWidth) return;
    var now = el.offsetHeight; if (!el.__tvq && now > h + 1 && el.childElementCount) return; if (!el.__tvq && Math.abs(now - h) < 1) return;
    put.push([el, h]);
  }
  function inline() {
    var l = doc.querySelectorAll(INL), i, t, st; for (i = 0; i < l.length; i++) {
      t = l[i].getAttribute('style'); if (l[i].__tvi === t || !NEED.test(t)) continue;
      st = l[i].style; ready_(); var b_ = body(parse(t)); uses(b_.css); b_.list.forEach(function (d) { var c = d.indexOf(':'), v = d.slice(c + 1), im = /!important$/.test(v); if (c > 0) st.setProperty(d.slice(0, c), v.replace(/!important$/, ''), im ? 'important' : ''); });
      touched(l[i].parentElement); l[i].__tvi = l[i].getAttribute('style'); if (/--tv-/.test(l[i].__tvi)) l[i].setAttribute('data-tvi', '');
    }
  }
  // ---- what has changed since the last pass. What is worked out for a grid holds until something changes in it or around it, or its
  // width does. "whole": everything is looked at again, because of a new style sheet, another size, or some time after the last change.
  var scopes = [], whole = true, epoch = 1, found = null;
  // "hard": a rule or the window has changed, so everything is measured again. Without it "whole" is only a look whether something has
  // moved that nobody told us of: what still has its old size and its children in their old places stays as it is.
  var hard = true, softly = false, fresh = [], freshT = 0;
  function sig_(e) {
    var h = 7, a = e.attributes, i, c, n = 0, s; function add(v) { h = Math.imul(h, 31) + v | 0; } add(e.clientWidth); add(e.clientHeight); add(e.scrollWidth); add(e.scrollHeight); add(e.childElementCount);
    for (i = 0; i < a.length; i++) if (a[i].name !== 'style') { s = a[i].value; add(s.length); if (s.length < 80) for (n = 0; n < s.length; n++) add(s.charCodeAt(n)); }
    for (c = e.firstElementChild, n = 0; c && n < 60; c = c.nextElementSibling, n++) { add(c.offsetLeft); add(c.offsetTop); add(c.offsetWidth); add(c.offsetHeight); if (c.__tvs && c.__tvs.height) { add(c.scrollHeight); s = c.lastElementChild; if (s) add(s.offsetTop + s.offsetHeight); } }
    return h;
  }
  function dear_(e) { e.__tvdear = true; fresh.push(e); }
  function signed() { freshT = 0; var l = fresh, t = performance.now(); fresh = []; while (l.length && performance.now() - t < 8) { var e = l.pop(); if (e.__tvok === epoch && !e.__tvsig) e.__tvsig = sig_(e); } if (l.length) { fresh = l.concat(fresh); freshT = setTimeout(signed, 4); } }
  function sign() { if (fresh.length && !freshT && doc.readyState === 'complete') freshT = requestAnimationFrame(function () { freshT = setTimeout(signed, 0); }); } // when the engine has laid out the page anyway
  function touched(e, only) { // only: elements came or went, nothing else in e has changed
    if (whole && hard) return; if (!e || e.nodeType !== 1 || e === doc.documentElement || e === doc.body) { whole = true; if (!only) hard = true; return; }
    if (scopes.indexOf(e) < 0) scopes.push(e); if (scopes.length > 40) { whole = hard = true; return; } within(e);
  }
  function within(e) { for (; e; e = e.parentElement) if (e.__tvok) e.__tvok = 0; }
  function known_(e) { return e.__tvok === epoch && (e.__tvfree || e.clientWidth === e.__tvw) && (!softly || !!e.__tvdear && e.__tvsig === sig_(e)); }
  function keep_(e, free) { e.__tvsig = null; e.__tvok = epoch; e.__tvfree = free; if (!free) e.__tvw = e.clientWidth; }

  // ---- which elements the collected selectors fit. The engine tries every selector at every element. That is quick for a few of them,
  // but some sites have hundreds: then an element is only looked at if it has a class, an id or a tag that the last part of one asks for.
  var shelf = null, LOW = doc.compatMode === 'BackCompat';
  function part_(s) { // -> ['c' | 'i' | 't', name], or null if it asks for none of these
    var t = s.slice(cut_(s)), i = 0, m, tag = null, id = null, c; if ((m = /^[a-z][\w-]*/i.exec(t))) { tag = m[0].toLowerCase(); i = tag.length; } else if (t.charAt(0) === '*') i = 1;
    while (i < t.length) {
      c = t.charAt(i);
      if (c === '.' || c === '#') {
        m = /^(?:[\w-]|[^\x00-\x7f]|\\[0-9a-f]{1,6}\s?|\\[^0-9a-f])+/i.exec(t.slice(i + 1)); if (!m) return null; i += 1 + m[0].length;
        m = m[0].replace(/\\(?:([0-9a-f]{1,6})\s?|([\s\S]))/gi, function (x, h, y) { return h ? String.fromCodePoint(parseInt(h, 16)) : y; }); if (LOW) m = m.toLowerCase(); if (c === '.') return ['c', m]; id = id || m;
      } else if (c === ':') { m = /^::?[\w-]+/.exec(t.slice(i)); if (!m) return null; i += m[0].length; if (t.charAt(i) === '(') { i = closing(t, i) + 1; if (!i) return null; } }
      else if (c === '[') { m = /^\[(?:[^\]"']|"[^"]*"|'[^']*')*\]/.exec(t.slice(i)); if (!m) return null; i += m[0].length; }
      else return null;
    }
    return id ? ['i', id] : tag ? ['t', tag] : null;
  }
  function shelve() {
    var n = want.g.length + want.q.length, x = shelf; if (x && x.n === n) return x; x = shelf = { n: n, c: Object.create(null), i: Object.create(null), t: Object.create(null), rest: { g: ['[data-tvi]'], q: ['[data-tvi]'] }, by: Object.create(null), ids: false, tags: false };
    ['g', 'q'].forEach(function (k) { want[k].forEach(function (s) { var p = part_(s), o; if (!p) { x.rest[k].push(s); return; } if (p[0] === 'i') x.ids = true; else if (p[0] === 't') x.tags = true; o = x[p[0]][p[1]] = x[p[0]][p[1]] || { g: [], q: [] }; o[k].push(s); if (p[0] === 'c' && /^\.(?:[\w-]|\\[^0-9a-f])+$/i.test(s)) o[k + '1'] = true; }); });
    return x;
  }
  function find() {
    softly = whole && !hard && !!found;
    if (whole || !found) {
      if (softly && scopes.length) found.g.forEach(function (e) { if (e.__tvok && scopes.some(function (o) { return o.contains(e); })) e.__tvok = 0; });
      found = search(null); if (!softly) epoch++; hard = false;
    } else if (scopes.length) {
      var s = scopes.filter(function (e) { return doc.documentElement.contains(e) && !scopes.some(function (o) { return o !== e && o.contains(e); }); }), more_ = s.map(search);
      ['g', 'q'].forEach(function (k) { found[k] = found[k].filter(function (e) { return doc.documentElement.contains(e) && !s.some(function (o) { return o.contains(e); }); }); more_.forEach(function (m) { m[k].forEach(function (e) { e.__tvok = 0; e.__tvsz = ''; }); found[k] = found[k].concat(m[k]); }); });
    }
    scopes = []; full = whole; whole = false; return found;
  }
  var full = true;
  function search(root) { // { g: grids and gaps, q: shapes }, in the order of the page; root: only this element and what is in it
    var out = { g: [], q: [] }, x, all, i, e, c, l, seen_, from = root || doc; function one_(k) { var s = want[k].concat('[data-tvi]'), l; if (s.length > 1 || k === 'g') { try { l = [].slice.call(from.querySelectorAll(s.join(','))); if (root && root.matches(s.join(','))) l.unshift(root); } catch (y) { l = []; s.forEach(function (z) { try { l.push.apply(l, from.querySelectorAll(z)); if (root && root.matches(z)) l.push(root); } catch (y2) {} }); l = tidy(l); } out[k] = l; } }
    function tidy(l) { l = l.filter(function (n) { if (n.__tvp) return false; return n.__tvp = 1; }); l.forEach(function (n) { n.__tvp = 0; }); return l.sort(function (a, b) { return a === b ? 0 : a.compareDocumentPosition(b) & 4 ? -1 : 1; }); }
    if (want.g.length + want.q.length < 80) { one_('g'); one_('q'); return out; }
    x = shelve(); all = from.getElementsByTagName('*');
    function test(l) { if (l.g.length && (seen_ & 1) === 0 && (l.g1 || e.matches(l.gs || (l.gs = l.g.join(','))))) { seen_ |= 1; out.g.push(e); } if (l.q.length && (seen_ & 2) === 0 && (l.q1 || e.matches(l.qs || (l.qs = l.q.join(','))))) { seen_ |= 2; out.q.push(e); } }
    try {
      for (i = root ? -1 : 0; (e = i < 0 ? root : all[i]); i++) {
        seen_ = 0; c = e.getAttribute('class');
        if (c) { l = x.by[c]; if (l === undefined) { l = null; (LOW ? c.toLowerCase() : c).split(/\s+/).forEach(function (n) { var o = x.c[n]; if (o) l = l ? { g: l.g.concat(o.g), q: l.q.concat(o.q), g1: l.g1 || o.g1, q1: l.q1 || o.q1 } : { g: o.g, q: o.q, g1: o.g1, q1: o.q1 }; }); x.by[c] = l; } if (l) test(l); }
        if (x.ids && e.id && (l = x.i[LOW ? e.id.toLowerCase() : e.id])) test(l); if (x.tags && (l = x.t[e.localName])) test(l);
      }
      ['g', 'q'].forEach(function (k) { if (k === 'q' && !want.q.length) return; l = [].slice.call(from.querySelectorAll(x.rest[k].join(','))); if (root && root.matches(x.rest[k].join(','))) l.push(root); if (l.length) out[k] = tidy(out[k].concat(l)); });
    } catch (y) { one_('g'); one_('q'); }
    return out;
  }
  // from the outside in: what an inner one gets depends on the outer one. mark: the name of the note on the elements
  function levels(list, mark) {
    var l = [], i, d, p; for (i = 0; i < list.length; i++) { d = 0; for (p = list[i].parentNode; p; p = p.parentNode) if (p[mark]) d++; list[i][mark] = 1; (l[d] = l[d] || []).push(list[i]); } return l.filter(Boolean);
  }
  // Everything on one level is measured first and written then: the engine lays out the page once for all of them instead of once for
  // each. While the page comes in this is done in one go. Later it pauses every few milliseconds, so that the pointer does not get stuck.
  var steps = [], began = 0, spent = 0, settled = false, wholeAt = -1e9;
  function pass() {
    timer = 0; if (!doc.body) { plan(); return; } began = wrote; spent = 0; S.late = 0; if (performance.now() - wholeAt > 4000) whole = true; steps = []; if (whole) { wholeAt = performance.now(); S.grids = S.gaps = 0; }
    function marks() { find(); found.g.forEach(mark); found.q.forEach(mark); }
    if (base) steps.push(marks);
    steps.push(function () {
      var was = rootPx; rootPx = num(getComputedStyle(doc.documentElement).fontSize) || 16; if (was !== rootPx) whole = hard = true; inline();
      for (var i = 0, l; (l = links_[i]); i++) if (l.__to && l.__to.media !== l.media) l.__to.media = l.media;
      if (!base) return; if (whole || scopes.length) marks();
      var todo = []; levels(found.g.filter(function (e) { return !known_(e); }), '__tvl').forEach(function (l) { todo = todo.concat(level(l)); });
      if (found.q.length) levels(found.q, '__tvr').forEach(function (l) { todo.push(function () { shapes(l); }); }); steps = todo.concat(steps);
    });
    walk();
  }
  function walk() {
    timer = 0; var t0 = performance.now(), t; while (steps.length) { try { steps.shift()(); } catch (e) { S.error = String(e); steps = []; } t = performance.now() - t0; if (t > (settled ? 10 : 60) && steps.length) { spent += t; timer = setTimeout(walk, 4); due = 0; return; } }
    last = spent + performance.now() - t0; over = performance.now(); S.passes++; sign(); S.ms = Math.round(S.ms + last); S.last = Math.round(last); S.wrote = wrote - began; fruitless = S.wrote ? 0 : fruitless + 1; asks.forEach(function (p) { p.__tvn = S.wrote ? 0 : (p.__tvn || 0) + 1; }); asks = []; if (still) { still = false; calm = S.wrote ? 2500 : Math.min(60000, calm * 2); } if (missed) { missed = false; plan(); } else if (!full) plan('late'); // once more for everything, when it is quiet
  }
  function level(l) {
    var jobs = [], w = [], out = [], i; jobs.late = []; jobs.auto = [];
    // The children of a grid get their mark all at once: one here and one there, and the engine works out the styles again for each grid
    function read(some) {
      var kinds = some.map(function (e) { var cs = getComputedStyle(e); if (cs.display.indexOf('flex') < 0 && !(e.__tvs && e.__tvs.display)) return null; return { e: e, cs: cs, grid: var_(cs, 'g').trim() === '1' }; });
      kinds.forEach(function (k) { if (k && k.grid) for (var c = k.e.firstElementChild; c; c = c.nextElementSibling) if (!NOBOX.test(c.tagName)) mark(c); });
      kinds.forEach(function (k, i) { if (!k) { keep_(some[i], true); return; } keep_(k.e, false); (k.grid ? grid : gaps)(k.e, k.cs, jobs); });
    }
    for (i = 0; i < l.length; i += 60) (function (some) { out.push(function () { read(some); }); })(l.slice(i, i + 60));
    out.push(function () {
      jobs.auto.forEach(function (a) { w = w.concat(a.kids); });
      w.forEach(function (k) { var s = k.el.style; k.was = s.cssText; s.setProperty('position', 'absolute', 'important'); s.setProperty('width', 'auto', 'important'); s.setProperty('flex', '0 0 auto', 'important'); });
      w.forEach(function (k) { k.wide = k.el.offsetWidth + 1; }); w.forEach(function (k) { k.el.style.cssText = k.was; }); jobs.auto.forEach(function (a) { a.then(); });
      jobs.forEach(function (j) { set(j[0], j[1]); }); [0, 1, 2].forEach(function (n) { jobs.late.forEach(function (f) { f[n](); }); });
    }); return out;
  }
  function shapes(l) { var put = []; l.forEach(function (e) { if (e.__tvsz !== epoch + ' ' + e.offsetWidth + ' ' + e.offsetHeight) ratio(e, getComputedStyle(e), put); }); put.forEach(function (p) { wrote++; within(p[0]); p[0].__tvq = p[1]; p[0].style.setProperty('height', R(p[1]) + 'px', 'important'); }); }

  var timer = 0, last = 0, due = 0, over = -1e9, calm = 2500, slow = false, fruitless = 0, missed = false, still = false;
  function plan(soon) { // soon: true = at once, 'late' = something changed that hardly matters: a look at it now and then, more and more seldom while there is nothing to do
    if (steps.length) { if (soon !== 'late') missed = true; return; } var now = performance.now(), t;
    if (soon === 'late') { if (timer || full_()) return; slow = true; due = now + calm; timer = setTimeout(function () { slow = false; whole = still = true; pass(); }, calm); return; }
    if (slow) { slow = false; clearTimeout(timer); timer = 0; } if (fruitless < 4) calm = 2500;
    // at once after a quiet time, else as often as it costs no more than a ninth of the time, or a good deal less while it changes nothing
    t = soon === true ? now + 30 : Math.max(now + (doc.readyState === 'loading' ? 300 : 120), over + Math.min(4000, last * (fruitless > 3 ? 24 : 8))); if (timer && t >= due - 20) return; clearTimeout(timer); due = t; timer = setTimeout(pass, t - now);
  }
  function full_() { return doc.documentElement.classList.contains('tvb-theater'); } // a film fills the screen: nobody sees the page
  // The app's own bar, pointer and buttons change all the time and need nothing here
  function ours(e) { var i = e.id; return typeof i === 'string' && i.charCodeAt(0) === 116 && i.slice(0, 4) === 'tvb-'; }
  var asked_ = null, answer = false; function own(e) { if (e === asked_) return answer; asked_ = e; answer = false; for (var n = e; n; n = n.parentNode) if (n.nodeType === 1 && ours(n)) return answer = true; return false; }
  function inOne(n) { for (; n; n = n.parentElement) if (n.__tvl || n.__tvr) return true; return false; }
  function holds(e) { var l = want.g.concat(want.q, '[data-tvi]').join(','); try { return e.matches(l) || !!e.querySelector(l); } catch (x) { return true; } }
  // Can a new class on this element change a grid, a gap or a shape? Rules reach its brothers and what is in them.
  // Where looking for that takes longer than the pass itself, the pass is made without asking
  var checks = { t: 0, ms: 0 };
  var asks = []; // parents of what changed its class before this pass
  function vain(e) { var p = e.parentElement; return !!p && p.__tvn >= 3; }
  function matters(e) {
    if (e === doc.documentElement || e === doc.body) return true; if (!base || full_()) return false; if (vain(e)) return false; if (e.parentElement && asks.indexOf(e.parentElement) < 0 && asks.length < 20) asks.push(e.parentElement); if (inOne(e)) return true;
    var t = performance.now(), yes; if (t - checks.t > 1000) checks = { t: t, ms: 0 }; if (checks.ms > last) return true; yes = holds(e.parentElement || e); checks.ms += performance.now() - t; return yes;
  }
  // the same for something new in the page: it may also take room from what is around it
  function counts(n, up) { return doc.readyState === 'loading' || !base || inOne(up) || n.nodeType === 1 && holds(n); }
  new MutationObserver(function (ms) {
    var hit = false, late = false, more = false, i, j, a, seen_ = [], n, full = full_(), under; for (i = 0; i < ms.length; i++) {
      a = ms[i].target; n = ms[i].addedNodes; if (n.length) { more = true; if (a.localName === 'style') doStyle(a); } if (hit && whole) continue; // while a page comes in: thousands of pieces, and all is looked at anyway
      if (own(a)) continue; under = full && a.nodeType === 1 && a.closest('[data-tvb-under]'); // hidden by the film
      if (ms[i].type === 'attributes') { touched(a.parentElement); if (under || hit || seen_.indexOf(a) >= 0) continue; seen_.push(a); if (seen_.length > 8 || matters(a)) hit = true; else late = true; continue; }
      touched(a, true); if (hit || under) continue; for (j = 0; j < n.length; j++) if (!n[j].__tv && !(n[j].nodeType === 1 && ours(n[j]))) { if (counts(n[j], a)) { hit = true; break; } late = true; }
    } asked_ = null; if (more) look(); if (hit) plan(); else if (late) plan('late');
  }).observe(doc, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  look();
  doc.addEventListener('DOMContentLoaded', function () { plan(true); });
  window.addEventListener('load', function () { plan(true); sign(); setTimeout(function () { whole = settled = true; plan(); }, 1500); });
  doc.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG') { within(e.target); if (S.placed) plan(); } }, true);
  if (doc.fonts && doc.fonts.addEventListener) doc.fonts.addEventListener('loadingdone', function () { if (base) { whole = hard = true; plan('late'); } });
  window.addEventListener('resize', function () { whole = hard = true; plan(); }); doc.addEventListener('webkitfullscreenchange', function () { plan(true); });
})();
