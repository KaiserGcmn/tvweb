/* Page-layout fixes for old TV engines (Chromium 47-86): rewrites newer CSS into CSS the TV knows
 * and lays out CSS Grid and flex gaps itself. ES5 only. */
(function () {
  'use strict';
  if (window.__tvfix) return;
  var S = { sheets: 0, blocked: 0, grids: 0, gaps: 0, passes: 0, ms: 0 };
  window.__tvfix = { stats: S };
  try { if (window.__tvset && __tvset.fixes === false || localStorage.getItem('tvfix-off') === '1') return; } catch (e) {}
  if (!window.CSS || !CSS.supports || (CSS.supports('display', 'grid') && CSS.supports('inset', '0') && CSS.supports('aspect-ratio', '1'))) return;
  var doc = document, NEED = /grid|gap|inset|aspect-ratio|(margin|padding|border)-(inline|block)|(inline|block)-size|place-|:is\(|:where\(|:focus-visible|:fullscreen|::placeholder|clamp\(|\bm(in|ax)\(|@layer|@property|@media[^{]*[<>]|[dsl]v[hw]\b|oklch|oklab|color-mix|#[0-9a-f]{8}\b|#[0-9a-f]{4}\b|(rgb|hsl)a?\(\s*[^\s,)]+\s+[^\s,]|(rgb|hsl)\(\s*var\(|(^|[{;\s])(translate|scale|rotate|mask|appearance)[a-z-]*\s*:|space-evenly|\benv\(|overflow[-xy]*:\s*clip|&/i;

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
    css = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--|-->/g, '');
    var i = 0, n = css.length, mark = /[\\"'(){};]/g, m; // from one sign that matters to the next
    function block() {
      var items = [], b = i, d = 0, c, t;
      while (i < n) {
        mark.lastIndex = i; m = mark.exec(css); if (!m) { i = n; break; } i = m.index;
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
        case 'vw': case 'dvw': case 'svw': case 'lvw': return v * window.innerWidth / 100;
        case 'vh': case 'dvh': case 'svh': case 'lvh': return v * window.innerHeight / 100;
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
    var re = /((?:rgb|hsl)a?|oklch|oklab|color-mix|clamp|min|max|env)\(/i, from = 0, m, a, e, inner, r, st;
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
  function call(n, a) {
    if (/^(rgb|hsl|ok)/.test(n)) return colour(n, a);
    var p = splitTop(a, ',').map(function (x) { return x.trim(); }), r;
    if (n === 'env') return p.length > 1 ? p.slice(1).join(',') : '0px';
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
    if (n === 'clamp') return /[-+*\/]\s/.test(p[1]) && !/^calc|^var/.test(p[1]) ? 'calc(' + p[1] + ')' : p[1];
    // a percentage takes part: at TV width the fixed one is the smaller, the percentage the larger
    var fix = p.filter(function (x) { return x.indexOf('%') < 0; }), pc = p.filter(function (x) { return x.indexOf('%') >= 0; });
    r = (n === 'min' ? fix[0] || pc[0] : pc[0] || fix[0]) || p[0];
    return /[-+*\/]\s/.test(r) && !/^calc|^var/.test(r) ? 'calc(' + r + ')' : r;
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
    if (k === 'translate') { if (v === 'none') return []; return [['transform', 'translate(' + splitTop(v, ' ').slice(0, 2).join(',') + ')']]; }
    if (k === 'scale') { if (v === 'none') return []; return [['transform', 'scale(' + splitTop(v, ' ').slice(0, 2).join(',') + ')']]; }
    if (k === 'rotate') { if (v === 'none') return []; return [['transform', 'rotate(' + v + ')']]; }
    if (/^(max-|min-)?(width|height)$/.test(k) && v === 'stretch') v = '-webkit-fill-available';
    return [[p, v]];
  }

  // ------------------------------------------------------------ selectors
  var probe = doc.createDocumentFragment(), known = {};
  function valid(s) {
    if (s.indexOf(':') < 0) return true;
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
  function wanted(k, s) { if (!seen[k + s]) { seen[k + s] = 1; want[k].push(s); } }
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
  var done_ = Object.create(null), kept = 0, keptFor = '', empty_ = 0;
  function body(items) {
    var out = [], g = false, q = false, i, k, o; k = rootPx + ' ' + window.innerWidth + ' ' + window.innerHeight; clearTimeout(empty_); empty_ = setTimeout(function () { done_ = Object.create(null); kept = 0; }, 8000); // the memory is needed for the film
    if (k !== keptFor || kept > 6000) { keptFor = k; kept = 0; done_ = Object.create(null); }
    for (i = 0; i < items.length; i++) {
      if (typeof items[i] !== 'string') continue; o = done_[items[i]]; if (!o) { o = done_[items[i]] = one(items[i]); kept++; }
      g = g || o.g; q = q || o.q; for (k = 0; k < o.out.length; k++) out.push(o.out[k]);
    }
    return { css: out.join(';'), g: g, q: q, list: out };
  }
  function one(t) {
      var out = [], g = false, q = false, c = t.indexOf(':'); if (c < 1 || t.charAt(0) === '@') return { out: out };
      var p = t.slice(0, c).trim(), v = t.slice(c + 1).trim(), imp = '';
      if (/!\s*important$/i.test(v)) { v = v.replace(/\s*!\s*important$/i, ''); imp = '!important'; }
      decl(p, v).forEach(function (d) {
        if (/^--tv-(g|rg|cg|c)$/.test(d[0])) g = true; else if (d[0] === '--tv-q') q = true;
        out.push(d[0] + ':' + (d[1] || (/^--/.test(d[0]) ? ' ' : '')) + imp); // "--x: ;" is a value of its own: without the space the variable is gone, and all that uses it
      });
      return { out: out, g: g, q: q };
  }
  function rules(items, up, ctx) {
    var out = '', plain;
    if (up && (plain = body(items)).css) {
      var ok = up.filter(valid);
      if (ok.length) { if (plain.g) collect('g', ok); if (plain.q) collect('q', ok); out += ok.join(',') + '{' + plain.css + '}'; }
    }
    items.forEach(function (r) {
      if (typeof r === 'string') {
        if (up) return;
        if (/^@import/i.test(r)) ctx.imports += r + ';';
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
    var ctx = { imports: '', order: [], layers: {}, props: '', flat: flat }, main = rules(parse(css), null, ctx);
    return ctx.imports + (ctx.props ? '*,::before,::after{' + ctx.props + '}' : '') + ctx.order.map(function (n) { return ctx.layers[n] || ''; }).join('') + main;
  }
  window.__tvfix.rewrite = rewrite;
  // The pages of a site mostly share their style sheets: the result is kept until the app closes
  function kept_(css) {
    if (css.length < 4000 || css.length > 6e5) return rewrite(css); var k, r, h = 5381, i, n = css.length, v;
    for (i = 0; i < n; i += 3) h = Math.imul(h, 33) ^ css.charCodeAt(i); // every third sign: the length counts too, and it is only kept while the app is open
    k = 'tvb-css ' + [n, h >>> 0, rootPx, window.innerWidth, window.innerHeight].join(' ');
    try { v = sessionStorage.getItem(k); if (v) { i = v.indexOf('\n'); r = JSON.parse(v.slice(0, i)); r.g.forEach(function (s) { wanted('g', s); }); r.q.forEach(function (s) { wanted('q', s); }); S.kept = (S.kept || 0) + 1; return v.slice(i + 1); } } catch (e) {}
    note = { g: [], q: [], had: {} }; try { r = rewrite(css); v = JSON.stringify({ g: note.g, q: note.q }) + '\n' + r; } finally { note = null; }
    setTimeout(function () { try { var all = 0, i, x; for (i = 0; i < sessionStorage.length; i++) { x = sessionStorage.key(i); if (x.slice(0, 8) === 'tvb-css ') all += sessionStorage.getItem(x).length; } if (all + v.length < 1.2e6) sessionStorage.setItem(k, v); } catch (e) {} }, 3000);
    return r;
  }

  // ------------------------------------------------------------ style sheets
  var base = null;
  function reset() { // every element starts without grid values, so they are not inherited
    if (base || !doc.documentElement) return; base = doc.createElement('style'); base.__tv = 1;
    base.textContent = 'head,script,style,template,link,meta,title{display:none!important}*{--tv-g:0;--tv-c:none;--tv-r:none;--tv-a:none;--tv-cg:0;--tv-rg:0;--tv-f:row;--tv-ac:auto;--tv-ar:auto;--tv-cs:auto;--tv-ce:auto;--tv-rs:auto;--tv-re:auto;--tv-n:none;--tv-ji:normal;--tv-js:auto;--tv-q:auto}';
    var h = doc.head || doc.documentElement; h.insertBefore(base, h.firstChild);
  }
  function absolute(css, from) {
    return css.replace(/url\(\s*(?:"((?:[^"\\]|\\[\s\S])*)"|'((?:[^'\\]|\\[\s\S])*)'|([^)"']*))\s*\)/gi, function (m, a, b, c) { var u = (a || b || c || '').trim(); if (!u || /^(data:|https?:|\/\/|#|blob:)/i.test(u)) return m; try { return 'url("' + new URL(u, from).href + '")'; } catch (e) { return m; } })
      .replace(/@import\s+(["'])([^"']+)\1/gi, function (m, q, u) { try { return '@import "' + new URL(u, from).href + '"'; } catch (e) { return m; } });
  }
  function doStyle(st) {
    if (st.__tv === st.textContent || st.__tv === 1) return;
    var t = st.textContent; if (!t || t.length > 3e6 || !NEED.test(t)) { st.__tv = t; return; }
    try { reset(); var r = kept_(t); st.textContent = r; if (!st.sheet && st.parentNode) { st.textContent = t; st.__tv = t; S.refused = (S.refused || 0) + 1; return; } st.__tv = st.textContent; S.sheets++; plan(); } catch (e) { st.__tv = t; S.error = String(e); }
  }
  function doLink(l) {
    if (l.__tv || !/(^|\s)stylesheet(\s|$)/i.test(l.rel) || !l.href) return;
    l.__tv = 1; var href = l.href, x = new XMLHttpRequest(), retry = false;
    function done() {
      var t = x.responseText; if (x.status && x.status !== 200 || !t) { S.blocked++; return; }
      if (t.length > 3e6 || !NEED.test(t)) return;
      try {
        reset(); var st = doc.createElement('style'); st.__tv = 1; st.textContent = kept_(absolute(t, href)); st.media = l.media; st.__from = l; l.__to = st;
        if (l.parentNode) { l.parentNode.insertBefore(st, l.nextSibling); if (!st.sheet || !st.sheet.cssRules.length) { l.parentNode.removeChild(st); l.__to = null; S.refused = (S.refused || 0) + 1; return; } if (l.sheet) l.sheet.disabled = true; l.disabled = true; l.addEventListener('load', function () { if (l.sheet) l.sheet.disabled = true; }); }
        S.sheets++; plan();
      } catch (e) { S.error = String(e); }
    }
    x.onload = done; x.onerror = function () { S.blocked++; };
    try { x.open('GET', href); x.send(); } catch (e) { S.blocked++; }
  }
  function look(n) {
    if (n.nodeType !== 1) { if (n.nodeType === 3 && n.parentNode && n.parentNode.tagName === 'STYLE') doStyle(n.parentNode); return; }
    if (n.tagName === 'STYLE') doStyle(n); else if (n.tagName === 'LINK') doLink(n);
    else if (n.firstElementChild) { var l = n.querySelectorAll('style,link[rel~="stylesheet"]'); for (var i = 0; i < l.length; i++) look(l[i]); }
  }
  var insert = CSSStyleSheet.prototype.insertRule;
  CSSStyleSheet.prototype.insertRule = function (r, i) {
    if (typeof r === 'string' && NEED.test(r) && !/^@(import|font-face|namespace)/.test(r)) {
      try { reset(); var t = rewrite(r, true); if (t) { plan(); return insert.call(this, '@media all{' + t + '}', i || 0); } return insert.call(this, '@media not all{}', i || 0); } catch (e) {}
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
  function set(el, o) { // our own inline styles; what is not named any more is taken away
    var old = el.__tvs || {}, k; for (k in old) if (!(k in o)) el.style.removeProperty(k);
    for (k in o) if (old[k] !== o[k]) el.style.setProperty(k, o[k], 'important');
    el.__tvs = o;
  }
  function kidsOf(el) {
    var out = [], c = el.firstElementChild, s; for (; c; c = c.nextElementSibling) {
      if (/^(SCRIPT|STYLE|TEMPLATE|LINK|META|NOSCRIPT)$/.test(c.tagName)) continue;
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
    var get = function (n) { return cs.getPropertyValue('--tv-' + n).trim(); };
    var w = el.clientWidth - num(cs.paddingLeft) - num(cs.paddingRight), kids = kidsOf(el); if (!kids.length) return;
    var cg = len(get('cg'), w), rg = len(get('rg'), w), ar = areas(get('a')), T = tracks(get('c'), w, cg, kids.length), rowT = tracks(get('r'), 0, rg, 0);
    var flow = get('f'), ji = get('ji'), colflow = /column/.test(flow), i, x, y;
    if (!T.length && ar) for (i = 0; i < ar['\u0000'].cols; i++) T.push({ fr: 1, px: 0 });
    kids.forEach(function (k) {
      var n = k.s.getPropertyValue('--tv-n').trim(), g = function (p) { return k.s.getPropertyValue('--tv-' + p); }; k.m = margins(k);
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
    // widths of the columns
    var left = Math.max(0, w - fixed - cg * (n - 1)), W = T.map(function (t) { return t.px; });
    if (autos) {
      T.forEach(function (t, x) { if (!t.auto) return; var m = 0; kids.forEach(function (k) { if (k.x === x && k.c.span === 1) { var q = k.el.style.cssText; k.el.style.setProperty('position', 'absolute', 'important'); k.el.style.setProperty('width', 'auto', 'important'); k.el.style.setProperty('flex', '0 0 auto', 'important'); m = Math.max(m, k.el.offsetWidth + 1); k.el.style.cssText = q; } }); W[x] = m; });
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
    jobs.late.push(function () { // cells over several rows or out of order: measured, then placed
      var H = [], autoR = tracks(get('ar'), 0, 0, 0)[0], i;
      set(el, { display: 'block', position: cs.position === 'static' ? 'relative' : cs.position });
      kids.forEach(function (k) { set(k.el, merge({ position: 'absolute', width: R(Math.max(0, span(k) - (k.m.al ? 0 : k.m.l) - (k.m.ar ? 0 : k.m.r))) + 'px', 'max-width': 'none' })); });
      for (i = 0; i < rows; i++) H[i] = rowT[i] && rowT[i].px || !rowT[i] && autoR && (autoR.px || autoR.min) || 0;
      kids.forEach(function (k) { k.h = k.el.offsetHeight + (k.m.at ? 0 : k.m.t) + k.m.b; });
      kids.forEach(function (k) { if (k.r.span === 1 && !(rowT[k.y] && rowT[k.y].px)) H[k.y] = Math.max(H[k.y], k.h); });
      kids.forEach(function (k) { if (k.r.span < 2) return; var s = rg * (k.r.span - 1), j; for (j = 0; j < k.r.span; j++) s += H[k.y + j]; if (k.h > s) for (j = 0; j < k.r.span; j++) H[k.y + j] += (k.h - s) / k.r.span; });
      var Y = [0]; for (i = 0; i < rows; i++) Y.push(Y[i] + H[i] + rg);
      var pl = num(cs.paddingLeft), pt = num(cs.paddingTop);
      kids.forEach(function (k) {
        var h = Y[k.y + k.r.span] - Y[k.y] - rg, o = merge(k.el.__tvs), as = k.s.alignSelf; if (!as || as === 'auto' || as === 'normal') as = ai; o.left = R(pl + X[k.x]) + 'px'; o.top = R(pt + Y[k.y] + (/center/.test(as) ? (h - k.h) / 2 : /end/.test(as) ? h - k.h : 0)) + 'px';
        if (/stretch|normal/.test(as)) o.height = R(h - (k.m.at ? 0 : k.m.t) - k.m.b) + 'px'; set(k.el, o);
      });
      var o = el.__tvs, all = {}, q; for (q in o) all[q] = o[q]; q = Y[rows] - rg; all['min-height'] = R(q + (cs.boxSizing === 'border-box' ? pt + num(cs.paddingBottom) + num(cs.borderTopWidth) + num(cs.borderBottomWidth) : 0)) + 'px'; set(el, all); S.late = (S.late || 0) + 1;
    });
  }
  function text_(n, way) { n = n[way]; while (n && (n.nodeType === 8 || n.nodeType === 3 && !/\S/.test(n.data))) n = n[way]; return !!n && n.nodeType === 3; }
  function gaps(el, cs, jobs) {
    var w = el.clientWidth, cg = len(cs.getPropertyValue('--tv-cg'), w), rg = len(cs.getPropertyValue('--tv-rg'), w); if (!cg && !rg && !el.__tvgap) return;
    el.__tvgap = 1; var kids = kidsOf(el), col = /^column/.test(cs.flexDirection), rev = /reverse/.test(cs.flexDirection), wrap = cs.flexWrap !== 'nowrap', g = col ? rg : cg; S.gaps++;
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
  function ratio(el, cs, jobs) {
    var full = doc.webkitFullscreenElement; if (full && (el === full || !full.contains(el)) || doc.documentElement.classList.contains('tvb-theater')) return; // its size in full screen is not the one it has in the page
    var m = /([\d.]+)\s*(?:\/\s*([\d.]+))?/.exec(cs.getPropertyValue('--tv-q')); if (!m) return; var r = m[1] / (m[2] || 1), w = el.offsetWidth, h; if (!r || !w || cs.display === 'inline') return;
    h = w / r; if (el.__tvq && Math.abs(el.__tvq - h) < 1) return; if (/^(IMG|VIDEO)$/.test(el.tagName) && cs.objectFit === 'fill' && el.naturalWidth) return;
    var now = el.offsetHeight; if (!el.__tvq && now > h + 1 && el.childElementCount) return; if (!el.__tvq && Math.abs(now - h) < 1) return;
    el.__tvq = h; el.style.setProperty('height', R(h) + 'px', 'important');
  }
  function inline() {
    var l = doc.querySelectorAll(INL), i, t, st; for (i = 0; i < l.length; i++) {
      t = l[i].getAttribute('style'); if (l[i].__tvi === t || !NEED.test(t)) continue; reset();
      st = l[i].style; body(parse(t)).list.forEach(function (d) { var c = d.indexOf(':'), v = d.slice(c + 1), im = /!important$/.test(v); if (c > 0) st.setProperty(d.slice(0, c), v.replace(/!important$/, ''), im ? 'important' : ''); });
      l[i].__tvi = l[i].getAttribute('style'); if (/--tv-/.test(l[i].__tvi)) l[i].setAttribute('data-tvi', '');
    }
  }
  function query(k) { var s = want[k], out = [], i, l, j, uniq = []; s = s.concat('[data-tvi]'); for (i = 0; i < s.length; i += 400) { try { l = doc.querySelectorAll(s.slice(i, i + 400).join(',')); } catch (e) { continue; } for (j = 0; j < l.length; j++) if (!l[j].__tvp) { l[j].__tvp = 1; uniq.push(l[j]); } } uniq.forEach(function (e) { e.__tvp = 0; }); if (s.length > 400) uniq.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; }); return out.concat(uniq); }
  function pass() {
    timer = 0; if (!doc.body) { plan(); return; } var t0 = performance.now(), again = 0; S.grids = S.gaps = S.late = 0;
    rootPx = num(getComputedStyle(doc.documentElement).fontSize) || 16; inline();
    var l = doc.querySelectorAll('link'), i, list; for (i = 0; i < l.length; i++) if (l[i].__to && l[i].__to.media !== l[i].media) l[i].__to.media = l[i].media;
    if (base) {
      list = query('g');
      // from the outside in: the width of an inner grid depends on the outer one
      var levels = {}, order = []; list.forEach(function (e) { var d = 0, p = e.parentNode; while (p) { if (p.__tvl) d++; p = p.parentNode; } e.__tvl = 1; if (!levels[d]) { levels[d] = []; order.push(d); } levels[d].push(e); });
      order.sort(function (a, b) { return a - b; });
      order.forEach(function (d) { var jobs = []; jobs.late = []; levels[d].forEach(function (e) { var cs = getComputedStyle(e), g = cs.getPropertyValue('--tv-g').trim(); if (cs.display.indexOf('flex') < 0 && !(e.__tvs && e.__tvs.display)) return; if (g === '1') grid(e, cs, jobs); else gaps(e, cs, jobs); }); jobs.forEach(function (j) { set(j[0], j[1]); }); jobs.late.forEach(function (f) { f(); }); });
      if (want.q.length) query('q').forEach(function (e) { ratio(e, getComputedStyle(e)); });
    }
    last = performance.now() - t0; S.passes++; S.ms = Math.round(S.ms + last); S.last = Math.round(last);
  }
  var timer = 0, last = 0, due = 0;
  function plan(soon) { // soon: true = at once, 'late' = something changed that hardly matters
    var w = soon === true ? 30 : soon === 'late' ? 2500 : Math.max(120, Math.min(4000, last * 8)), t = performance.now() + w; if (timer && t >= due - 20) return; clearTimeout(timer); due = t; timer = setTimeout(pass, w);
  }
  // The app's own bar, pointer and buttons change all the time and need nothing here
  function ours(e) { var i = e.id; return typeof i === 'string' && i.charCodeAt(0) === 116 && i.slice(0, 4) === 'tvb-'; }
  var asked_ = null, answer = false; function own(e) { if (e === asked_) return answer; asked_ = e; answer = false; for (var n = e; n; n = n.parentNode) if (n.nodeType === 1 && ours(n)) return answer = true; return false; }
  // Can a new class on this element change a grid, a gap or a shape? Rules reach its brothers and what is in them
  function matters(e) {
    if (e === doc.documentElement || e === doc.body) return true; if (!base || doc.documentElement.classList.contains('tvb-theater')) return false;
    var s = want.g.concat(want.q, '[data-tvi]'), up = e.parentElement || e, i, l; for (i = 0; i < s.length; i += 400) { l = s.slice(i, i + 400).join(','); try { if (up.closest(l) || up.querySelector(l)) return true; } catch (x) { return true; } }
    return false;
  }
  new MutationObserver(function (ms) {
    var hit = false, late = false, i, j, a, seen_ = []; for (i = 0; i < ms.length; i++) {
      a = ms[i].target; if (own(a)) continue;
      if (ms[i].type === 'attributes') { if (hit || seen_.indexOf(a) >= 0) continue; seen_.push(a); if (seen_.length > 8 || matters(a)) hit = true; else late = true; continue; }
      a = ms[i].addedNodes; for (j = 0; j < a.length; j++) if (!a[j].__tv && !(a[j].nodeType === 1 && ours(a[j]))) { look(a[j]); hit = true; }
    } if (hit) plan(); else if (late) plan('late');
  }).observe(doc, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  if (doc.documentElement) look(doc.documentElement);
  doc.addEventListener('DOMContentLoaded', function () { plan(true); });
  window.addEventListener('load', function () { plan(true); setTimeout(plan, 1500); });
  doc.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG' && S.late) plan(); }, true);
  window.addEventListener('resize', function () { plan(); }); doc.addEventListener('webkitfullscreenchange', function () { plan(true); });
})();
