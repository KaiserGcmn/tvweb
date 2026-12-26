'use strict';
/* Rewrites newer JavaScript (ES2018 and later) into ES2017, which Chromium 56 can read.
 * Runs in the TV's service (Node 4), so this file is ES5. The helpers (_tv...) are in runtime.js. */
var acorn = require('acorn');
var LATE = /\(\?<|\\[pPk][{<]/;

module.exports = function transform(src, opt) {
  opt = opt || {};
  var module_ = !!opt.module, uid = '_' + (opt.id || 0) + '_', n = 0, vars = [], names = [], sup = null, ag = false, tc = [];
  var ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: module_ ? 'module' : 'script', allowReturnOutsideFunction: true, allowHashBang: true, allowAwaitOutsideFunction: module_, onTrailingComma: function (at) { tc.push(at); } });
  function tmp(k) { return '_' + k + uid + (n++); }
  function wide() { var t = tmp('w'); vars.push(t); return t; }

  // ---- what has to change: marks the way down to it
  var SKIP = { type: 1, start: 1, end: 1, raw: 1, value_: 1, regex: 1, bigint: 1 };
  function kids(o) {
    if (o._k) return o._k; var r = [], k, v, i;
    for (k in o) {
      if (SKIP[k] || k.charAt(0) === '_') continue; v = o[k]; if (!v || typeof v !== 'object') continue;
      if (Array.isArray(v)) { for (i = 0; i < v.length; i++) if (v[i] && v[i].type) r.push(v[i]); } else if (v.type) r.push(v);
    }
    r.sort(function (a, b) { return a.start - b.start || b.end - a.end; });
    if ((o.type === 'Property' && o.shorthand) || o.type === 'ImportSpecifier' || o.type === 'ExportSpecifier') r = o.type === 'Property' ? [o.value] : [];
    return (o._k = r);
  }
  function trailing(from, to) { // place of a comma before the closing bracket, or -1
    var a = 0, b = tc.length, m; while (a < b) { m = (a + b) >> 1; if (tc[m] < from) a = m + 1; else b = m; } return a < tc.length && tc[a] < to ? tc[a] : -1;
  }
  function comma(list, to) { return list.length > 0 && trailing(list[list.length - 1].end, to) >= 0; } // f(a, b,) came with Chromium 58
  function cut(from, to) { var t = trailing(from, to); return t < 0 ? src.slice(from, to) : src.slice(from, t) + src.slice(t + 1, to); }
  function own(o) {
    switch (o.type) {
      case 'Identifier': return !!o._ref;
      case 'ChainExpression': case 'PropertyDefinition': case 'StaticBlock': case 'PrivateIdentifier': case 'ImportExpression': case 'ImportDeclaration': case 'ExportNamedDeclaration': case 'ExportDefaultDeclaration': case 'ExportAllDeclaration': return true;
      case 'MetaProperty': return o.meta.name === 'import';
      case 'LogicalExpression': return o.operator === '??';
      case 'UnaryExpression': return o.operator === 'typeof' && o.argument.type === 'Identifier' && o.argument.name === 'BigInt';
      case 'AssignmentExpression': return /^(\?\?|\|\||&&)=$/.test(o.operator);
      case 'ObjectExpression': return o.properties.some(function (p) { return p.type === 'SpreadElement'; });
      case 'ObjectPattern': return o.properties.some(function (p) { return p.type === 'RestElement'; }) && (o._rest = true);
      case 'CatchClause': return !o.param;
      case 'ForOfStatement': return !!o.await;
      case 'AwaitExpression': return module_ && !fnDepth && (o._top = topAwait = true);
      case 'FunctionDeclaration': case 'FunctionExpression': return (o.async && o.generator) || comma(o.params, o.body.start);
      case 'ArrowFunctionExpression': return comma(o.params, o.body.start);
      case 'CallExpression': case 'NewExpression': return !!(o.callee.type === 'ChainExpression' && o.callee.expression.type === 'MemberExpression') || comma(o.arguments, o.end);
      case 'Literal': return o.bigint !== undefined && o.bigint !== null || typeof o.value === 'number' && o.raw.indexOf('_') > 0 || !!(o.regex && (/[sdv]/.test(o.regex.flags) || LATE.test(o.regex.pattern))) || typeof o.value === 'string' && /[\u2028\u2029]/.test(o.raw);
      case 'TemplateLiteral': return false;
    }
    return false;
  }
  var fnDepth = 0, topAwait = false;
  function mark(o) {
    var f = /Function/.test(o.type), k = kids(o), i, x; if (f) fnDepth++; x = own(o); o._own = x;
    for (i = 0; i < k.length; i++) if (mark(k[i])) x = true; if (f) fnDepth--; return (o._x = x);
  }
  // an async generator changes every await and yield in it
  function force(o) { var k = kids(o), i, x = o._x; for (i = 0; i < k.length; i++) { if (/Function/.test(k[i].type) && k[i].type !== 'ArrowFunctionExpression') { continue; } if (force(k[i])) x = true; } if (/^(Await|Yield)Expression$/.test(o.type)) x = true; return (o._x = x); }

  // ---- writing
  function gen(o) {
    if (!o._x) return src.slice(o.start, o.end); var h = H[o.type], r = h ? h(o) : copy(o);
    return o.start && /[\w$]/.test(src.charAt(o.start - 1)) && /^[\w$]/.test(r) && !/[\w$]/.test(src.charAt(o.start)) ? ' ' + r : r; // return{...a}
  }
  function copy(o, from, to) {
    var k = kids(o), p = from === undefined ? o.start : from, end = to === undefined ? o.end : to, out = '', i;
    for (i = 0; i < k.length; i++) { if (k[i].start < p || k[i].end > end) continue; if (!k[i]._x) continue; out += src.slice(p, k[i].start) + gen(k[i]); p = k[i].end; }
    return out + src.slice(p, end);
  }
  function plain(o) { return src.slice(o.start, o.end); }
  function list(a) { return a.map(function (x) { return x ? gen(x) : ''; }).join(','); }
  function priv(name) { for (var i = names.length - 1; i >= 0; i--) if (names[i][name]) return names[i][name]; return '_tvp_' + name; }
  function access(m) { return m.computed ? '[' + gen(m.property) + ']' : '.' + (m.property.type === 'PrivateIdentifier' ? priv(m.property.name) : m.property.name); }
  function simple(o) { return o.type === 'Identifier' || o.type === 'ThisExpression'; }
  function wrapObj(o) { var s = gen(o); return simple(o) || /^(Member|Call)Expression$/.test(o.type) || o.type === 'Super' ? s : '(' + s + ')'; }
  function key(p) { return p.computed ? gen(p.key) : p.key.type === 'Literal' ? JSON.stringify(String(p.key.value)) : JSON.stringify(p.key.name); }

  function chain(o) { // -> [guards, expression]
    var a, m, t, g;
    if (o.type === 'MemberExpression') { a = chain(o.object); return o.optional ? [a[0] + '(_tv=' + a[1] + ')==null?void 0:', '_tv' + access(o)] : [a[0], a[1] + access(o)]; }
    if (o.type === 'CallExpression') {
      if (!o.optional) { a = chain(o.callee); if (o.callee._ref) a[1] = '(0,' + a[1] + ')'; return [a[0], a[1] + '(' + list(o.arguments) + ')']; }
      if (o.callee.type === 'MemberExpression') {
        m = o.callee; a = chain(m.object); g = a[0]; if (m.object.type === 'Super') { return [g + '(_tv=super' + access(m) + ')==null?void 0:', '_tv.call(this' + (o.arguments.length ? ',' : '') + list(o.arguments) + ')']; }
        if (m.optional) { g += '(_tv=' + a[1] + ')==null?void 0:'; a[1] = '_tv'; }
        t = wide(); return [g + '(_tv=(' + t + '=' + a[1] + ')' + access(m) + ')==null?void 0:', '_tv.call(' + t + (o.arguments.length ? ',' : '') + list(o.arguments) + ')'];
      }
      a = chain(o.callee); return [a[0] + '(_tv=' + a[1] + ')==null?void 0:', '_tv(' + list(o.arguments) + ')'];
    }
    return ['', wrapObj(o)];
  }

  // patterns with a rest part: -> name to bind now, declarations to add
  function hasRest(p) {
    if (!p || !p._x) return false; if (p._r !== undefined) return p._r; var r = false;
    if (p.type === 'ObjectPattern') r = !!p._rest || p.properties.some(function (q) { return hasRest(q.type === 'RestElement' ? q.argument : q.value); });
    else if (p.type === 'ArrayPattern') r = p.elements.some(hasRest); else if (p.type === 'AssignmentPattern') r = hasRest(p.left); else if (p.type === 'RestElement') r = hasRest(p.argument);
    return (p._r = r);
  }
  function flat(p, extra, make) {
    var t, i, ps, keys, more;
    if (!hasRest(p)) return gen(p);
    if (p.type === 'AssignmentPattern') return flat(p.left, extra, make) + '=' + gen(p.right);
    if (p.type === 'RestElement') return '...' + flat(p.argument, extra, make);
    if (p.type === 'ArrayPattern') return '[' + p.elements.map(function (e) { return e ? flat(e, extra, make) : ''; }).join(',') + (p.elements.length && !p.elements[p.elements.length - 1] ? ',' : '') + ']';
    t = make(); more = []; ps = []; keys = [];
    for (i = 0; i < p.properties.length; i++) {
      var q = p.properties[i]; if (q.type === 'RestElement') { more.push([gen(q.argument), '_tvr(' + t + ',[' + keys.join(',') + '])']); continue; }
      keys.push(key(q)); ps.push(q.shorthand ? gen(q.value) : (q.computed ? '[' + gen(q.key) + ']' : plain(q.key)) + ':' + flat(q.value, more, make));
    }
    extra.push(['{' + ps.join(',') + '}', t]); more.forEach(function (e) { extra.push(e); }); return t;
  }
  function decls(e) { return e.map(function (x) { return x[0] + '=' + x[1]; }).join(','); }

  function func(o, inject, noStar) { // functions; inject = code for the start of the body
    var oldSup = sup, oldAg = ag, arrow = o.type === 'ArrowFunctionExpression', out, extra = [], moved = false, ps, i, body = o.body, tail, head, mid;
    if (!arrow) { sup = inject && inject.sup || null; ag = false; }
    if (o.async && o.generator) { ag = true; force(o.body); o._x = true; }
    ps = o.params.map(function (p) {
      if (!moved && !hasRest(p)) return gen(p); moved = true; if (p.type === 'RestElement') return '...' + (hasRest(p) ? flat(p.argument, extra, function () { return tmp('d'); }) : gen(p.argument));
      var t = tmp('d'), l = p, d = null; if (p.type === 'AssignmentPattern') { l = p.left; d = gen(p.right); } var val = d === null ? t : '(' + t + '===void 0?' + d + ':' + t + ')', k = [];
      var nm = flat(l, k, function () { return tmp('d'); }); extra.push([nm, val]); k.forEach(function (x) { extra.push(x); }); return t;
    });
    var first = o.params.length ? o.params[0].start : -1, last = o.params.length ? o.params[o.params.length - 1].end : -1, bs = body.start;
    if (first < 0) { head = src.slice(o.start, bs); mid = ''; } else { head = src.slice(o.start, first); mid = cut(last, bs); }
    var start = (extra.length ? 'var ' + decls(extra) + ';' : '') + (inject && inject.code || '');
    if (body.type === 'BlockStatement') {
      var b = gen(body); if (start) { var dir = 0, st = body.body; while (dir < st.length && st[dir].directive) dir++; if (dir) { b = '{' + src.slice(body.start + 1, st[dir - 1].end) + ';' + start + copy(body, st[dir - 1].end); } else b = '{' + start + b.slice(1); }
      out = head + ps.join(',') + mid + b;
    } else if (start) { var ar = src.lastIndexOf('=>', bs); mid = first < 0 ? '' : ')=>'; if (first < 0) head = src.slice(o.start, ar + 2); out = head + ps.join(',') + mid + '{' + start + 'return(' + gen(body) + ')}'; }
    else out = head + ps.join(',') + mid + gen(body) + src.slice(body.end, o.end);
    if (o.async && o.generator && !noStar) { var id = o.id ? o.id.name : '', pa = out.slice(out.indexOf('(', id ? out.indexOf(id) + id.length : 0)); out = 'function ' + id + '(){return _tvag(function*' + pa + ').apply(this,arguments)}'; if (o.type === 'FunctionExpression') out = '_tvaf(' + out + ')'; }
    sup = oldSup; ag = oldAg; return out;
  }
  function method(p) { // a method or property whose value is an async generator or a private name
    var v = p.value, s = p.static ? 'static ' : '', k = p.computed ? '[' + gen(p.key) + ']' : p.key.type === 'PrivateIdentifier' ? priv(p.key.name) : plain(p.key);
    if (v.async && v.generator) { var f = func(v, null, true); return s + k + '(){return _tvag(function*' + f + ').apply(this,arguments)}'; }
    return s + (p.kind === 'get' ? 'get ' : p.kind === 'set' ? 'set ' : '') + (v.async ? 'async ' : '') + (v.generator ? '*' : '') + k + (v._x ? func(v, p._inject) : p._inject ? func(v, p._inject) : plain(v));
  }
  function klass(o) {
    var map = {}, id = uid + (n++), inst = [], stat = [], parts = [], ctor = null, superC, body = o.body.body, oldSup = sup, i, m;
    body.forEach(function (m) { if (m.key && m.key.type === 'PrivateIdentifier') map[m.key.name] = '_tvp' + id + '_' + m.key.name; });
    superC = o.superClass ? gen(o.superClass) : ''; if (o.superClass && !/^(Identifier|MemberExpression|CallExpression)$/.test(o.superClass.type)) superC = '(' + superC + ')';
    names.push(map); sup = null; var oldAg = ag; ag = false;
    body.forEach(function (m) {
      if (m.type === 'StaticBlock') { stat.push('(()=>{' + m.body.map(gen).join(';') + '})()'); return; }
      if (m.type !== 'PropertyDefinition') return; var v = m.value ? gen(m.value) : 'void 0', to = m.static ? stat : inst;
      if (m.key.type === 'PrivateIdentifier') to.push('_tvd(this,"' + map[m.key.name] + '",' + v + ')');
      else if (m.computed || m.static) to.push('_tvf(this,' + key(m) + ',' + v + ')'); else to.push('this' + (m.key.type === 'Identifier' ? '.' + m.key.name : '[' + plain(m.key) + ']') + '=' + v);
    });
    var ini = '_tvi' + id, call = 'this.' + ini + '()';
    body.forEach(function (m) {
      if (m.type !== 'MethodDefinition') return;
      if (m.kind === 'constructor' && inst.length) { ctor = m; m._inject = o.superClass ? { sup: call } : { code: call + ';' }; if (o.superClass) markSuper(m.value); }
      parts.push(m._x || m._inject ? method(m) : plain(m));
    });
    if (inst.length) { if (!ctor) parts.unshift(o.superClass ? 'constructor(...a){super(...a);' + call + '}' : 'constructor(){' + call + '}'); parts.push(ini + '(){' + inst.join(';') + '}'); }
    if (stat.length) parts.push('static _tvs' + id + '(){' + stat.join(';') + '}');
    names.pop(); sup = oldSup; ag = oldAg;
    var c = 'class' + (o.id ? ' ' + o.id.name : '') + (superC ? ' extends ' + superC : '') + '{' + parts.join('\n') + '}';
    if (!stat.length) return c; if (o.type === 'ClassDeclaration' && o.id) return c + ';' + o.id.name + '._tvs' + id + '();'; return '_tvs(' + c + ',"_tvs' + id + '")';
  }
  function markSuper(o) { var k = kids(o), i, x = false; for (i = 0; i < k.length; i++) { if (/^(Function(Expression|Declaration)|Class(Expression|Declaration))$/.test(k[i].type)) continue; if (markSuper(k[i])) x = true; } if (o.type === 'CallExpression' && o.callee.type === 'Super') x = true; if (x) o._x = true; return x; }
  function wait(e) { return ag ? '(yield [0,' + e + '])' : '(await ' + e + ')'; }
  function forOf(o, label) {
    var l = o.left, extra = [], left, body = gen(o.body), decl = l.type === 'VariableDeclaration';
    if (!o.await) {
      if (!decl || !hasRest(l.declarations[0].id)) return copy(o);
      left = flat(l.declarations[0].id, extra, function () { return tmp('d'); }); return 'for(const ' + left + (o.type === 'ForInStatement' ? ' in ' : ' of ') + gen(o.right) + '){' + l.kind + ' ' + decls(extra) + ';' + body + '}';
    }
    var it = tmp('i'), r = tmp('r'), set; if (decl) { left = flat(l.declarations[0].id, extra, function () { return tmp('d'); }); set = l.kind + ' ' + left + '=' + r + '.value' + (extra.length ? ',' + decls(extra) : '') + ';'; } else set = '(' + gen(l) + '=' + r + '.value);';
    return '{let ' + r + ';const ' + it + '=_tvai(' + gen(o.right) + ');try{' + (label ? label + ':' : '') + 'for(;!(' + r + '=' + wait(it + '.next()') + ').done;){' + set + body + '}}finally{if(' + r + '&&!' + r + '.done&&' + it + '.return)' + wait(it + '.return()') + '}}';
  }
  var H = {
    Identifier: function (o) { return o._ref; },
    TaggedTemplateExpression: function (o) { return o.tag._ref ? '(0,' + o.tag._ref + ')' + copy(o, o.tag.end) : copy(o); },
    ChainExpression: function (o) { var c = chain(o.expression); return '(' + c[0] + c[1] + ')'; },
    UnaryExpression: function (o) { if (o.operator === 'typeof' && o.argument.name === 'BigInt') return '(self.BigInt&&self.BigInt._tv?"undefined":typeof BigInt)'; if (o.operator === 'delete' && o.argument.type === 'ChainExpression') { var c = chain(o.argument.expression); return '(' + c[0] + 'delete ' + c[1] + ')'; } return copy(o); },
    CallExpression: function (o) {
      if (o.callee.type === 'Super' && sup) return '(super(' + list(o.arguments) + '),' + sup + ',this)';
      return call(o, o.callee);
    },
    NewExpression: function (o) { return call(o, o.callee); },
    LogicalExpression: function (o) { return o.operator === '??' ? '((_tv=' + gen(o.left) + ')!=null?_tv:' + gen(o.right) + ')' : copy(o); },
    BinaryExpression: function (o) { return o.left.type === 'PrivateIdentifier' ? '("' + priv(o.left.name) + '" in ' + gen(o.right) + ')' : copy(o); },
    PrivateIdentifier: function (o) { return priv(o.name); },
    AssignmentExpression: function (o) {
      var op = o.operator, l = o.left, a, b, t, u;
      if (op === '=' && hasRest(l)) { var extra = []; t = wide(); a = flat(l, extra, wide); return '(' + t + '=' + gen(o.right) + ',' + (extra.length && a === extra[0][1] ? a + '=' + t : '(' + a + '=' + t + ')') + ',' + extra.map(function (e) { return '(' + e[0] + '=' + e[1] + ')'; }).join(',') + ',' + t + ')'; }
      if (!/^(\?\?|\|\||&&)=$/.test(op)) return copy(o); op = op.slice(0, 2);
      if (l.type !== 'MemberExpression') a = b = plain(l);
      else {
        a = l.object.type === 'Super' ? 'super' : simple(l.object) ? gen(l.object) : null; if (a === null) { t = wide(); a = '(' + t + '=' + gen(l.object) + ')'; b = t; } else b = a;
        if (!l.computed || l.property.type === 'Literal') { u = access(l); a += u; b += u; } else { t = wide(); a += '[' + t + '=' + gen(l.property) + ']'; b += '[' + t + ']'; }
      }
      return op === '??' ? '((_tv=' + a + ')!=null?_tv:(' + b + '=' + gen(o.right) + '))' : '(' + a + op + '(' + b + '=' + gen(o.right) + '))';
    },
    ObjectExpression: function (o) {
      if (!o._own) return copy(o); var parts = [], cur = []; o.properties.forEach(function (p) { if (p.type === 'SpreadElement') { if (cur.length || !parts.length) parts.push('{' + cur.join(',') + '}'); cur = []; parts.push(gen(p.argument)); } else cur.push(gen(p)); });
      if (cur.length) parts.push('{' + cur.join(',') + '}'); return '_tvo(' + parts.join(',') + ')';
    },
    Property: function (o) { if (o.method && o.value.async && o.value.generator) return method(o); if (o.shorthand) { var g = gen(o.value); return o.value.type === 'AssignmentPattern' || g === o.key.name ? g : o.key.name + ':' + g; } return copy(o); },
    VariableDeclaration: function (o) {
      if (!o.declarations.some(function (d) { return hasRest(d.id); })) return copy(o);
      return o.kind + ' ' + o.declarations.map(function (d) { if (!hasRest(d.id)) return gen(d); var e = [], a = flat(d.id, e, function () { return tmp('d'); }); return a + '=' + gen(d.init) + (e.length ? ',' + decls(e) : ''); }).join(',') + (src.charAt(o.end - 1) === ';' ? ';' : '');
    },
    CatchClause: function (o) { if (!o.param) return 'catch(_tve)' + gen(o.body); if (!hasRest(o.param)) return copy(o); var e = [], a = flat(o.param, e, function () { return tmp('d'); }); return 'catch(' + a + '){let ' + decls(e) + ';' + gen(o.body).slice(1); },
    ForOfStatement: function (o) { return forOf(o); }, ForInStatement: function (o) { return forOf(o); },
    LabeledStatement: function (o) { return o.body.type === 'ForOfStatement' && o.body.await ? forOf(o.body, o.label.name) : copy(o); },
    FunctionDeclaration: function (o) { return func(o); }, FunctionExpression: function (o) { return func(o); }, ArrowFunctionExpression: function (o) { return func(o); },
    MethodDefinition: function (o) { return method(o); },
    ClassDeclaration: function (o) { return klass(o); }, ClassExpression: function (o) { return klass(o); },
    AwaitExpression: function (o) { return ag ? '(yield [0,' + gen(o.argument) + '])' : copy(o); },
    YieldExpression: function (o) { return ag ? '(yield [' + (o.delegate ? 2 : 1) + ',' + (o.argument ? gen(o.argument) : 'void 0') + '])' : copy(o); },
    ReturnStatement: function (o) { return copy(o); },
    Literal: function (o) {
      if (o.regex) return '_tvx(' + JSON.stringify(o.regex.pattern) + ',' + JSON.stringify(o.regex.flags) + ')';
      if (o.bigint) return '_tvb("' + o.bigint + '")'; if (typeof o.value === 'number') return o.raw.replace(/_/g, ''); return o.raw.replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    },
    ImportExpression: function (o) { return '_tvimport(' + gen(o.source) + ',' + (module_ ? '_tvmeta.url' : JSON.stringify(opt.url || '')) + ')'; },
    MetaProperty: function () { return '_tvmeta'; },
    ImportDeclaration: function () { return ''; },
    ExportAllDeclaration: function (o) { star.push([dep(o.source.value), o.exported ? (o.exported.name || o.exported.value) : null]); return ''; },
    ExportDefaultDeclaration: function (o) { var d = o.declaration; if (/^(Function|Class)Declaration$/.test(d.type) && d.id) { exp.push(['default', d.id.name]); return gen(d); } return '_tve.default=' + (/Declaration$/.test(d.type) ? '(' + gen(d) + ')' : '(' + gen(d) + ')') + ';'; },
    ExportNamedDeclaration: function (o) {
      var d = o.declaration; if (d) { if (d.type === 'VariableDeclaration') d.declarations.forEach(function (x) { bound(x.id); }); else exp.push([d.id.name, d.id.name]); return gen(d); }
      var i = o.source ? dep(o.source.value) : -1; o.specifiers.forEach(function (s) { var l = s.local.name || s.local.value, e = s.exported.name || s.exported.value; exp.push([e, i < 0 ? (refs[l] || l) : '_tvn' + i + '[' + JSON.stringify(l) + ']']); }); return '';
    }
  };
  function call(o, callee) {
    var a = o.arguments, c, m, k, t, q;
    if (o.type === 'CallExpression' && callee.type === 'ChainExpression' && callee.expression.type === 'MemberExpression') { // (a?.b)() keeps its "this"
      m = callee.expression; k = chain(m.object); t = wide(); return '(' + k[0] + '(' + t + '=' + k[1] + ')' + (m.optional ? '==null?void 0:' + t : '') + access(m) + ').call(' + t + (a.length ? ',' : '') + list(a) + ')';
    }
    q = src.slice(o.start, callee.start); c = callee._ref && o.type === 'CallExpression' ? '(0,' + callee._ref + ')' : gen(callee); // "new " and brackets around the callee stay
    if (!a.length) return q + c + src.slice(callee.end, o.end); return q + c + src.slice(callee.end, a[0].start) + joined(a) + cut(a[a.length - 1].end, o.end);
  }
  function joined(a) { var s = '', i; for (i = 0; i < a.length; i++) s += (i ? src.slice(a[i - 1].end, a[i].start) : '') + gen(a[i]); return s; }

  // ---- modules
  var deps = [], exp = [], star = [], refs = {};
  function imports() {
    ast.body.forEach(function (o) {
      if (o.type !== 'ImportDeclaration') return; var i = dep(o.source.value);
      o.specifiers.forEach(function (s) { refs[s.local.name] = '_tvn' + i + (s.type === 'ImportNamespaceSpecifier' ? '' : '[' + JSON.stringify(s.type === 'ImportDefaultSpecifier' ? 'default' : s.imported.name || s.imported.value) + ']'); });
    });
    refs = Object.assign(Object.create(null), refs); walk(ast, null, null);
  }
  function pattern(p, set) { if (!p) return; if (p.type === 'Identifier') set[p.name] = 1; else if (p.type === 'ObjectPattern') p.properties.forEach(function (q) { pattern(q.argument || q.value, set); }); else if (p.type === 'ArrayPattern') p.elements.forEach(function (e) { pattern(e, set); }); else if (p.type === 'AssignmentPattern') pattern(p.left, set); else if (p.type === 'RestElement') pattern(p.argument, set); }
  function vars_(o, set) { var k = kids(o), i; if (o.type === 'VariableDeclaration' && o.kind === 'var') o.declarations.forEach(function (d) { pattern(d.id, set); }); for (i = 0; i < k.length; i++) if (!/Function|^Class|Expression$|^Literal$/.test(k[i].type)) vars_(k[i], set); }
  function lets(list, set) { list.forEach(function (o) { if (!o) return; if (o.type === 'VariableDeclaration' && o.kind !== 'var') o.declarations.forEach(function (d) { pattern(d.id, set); }); else if (/^(Function|Class)Declaration$/.test(o.type) && o.id) set[o.id.name] = 1; }); }
  function hidden(n, sc) { for (; sc; sc = sc.up) if (sc.set[n]) return true; return false; }
  function walk(o, sc, parent) { // finds the names that mean an import
    var set = null, k, i, t = o.type;
    if (t === 'Identifier') {
      if (refs[o.name] && !(parent.type === 'MemberExpression' && parent.property === o && !parent.computed) && !(/^(Property|MethodDefinition|PropertyDefinition)$/.test(parent.type) && parent.key === o && !parent.computed && !parent.shorthand) && !/^(LabeledStatement|BreakStatement|ContinueStatement|MetaProperty|ExportSpecifier|Import\w+)$/.test(parent.type) && !hidden(o.name, sc)) o._ref = refs[o.name];
      return;
    }
    if (/Function/.test(t)) { set = Object.create(null); if (t === 'FunctionExpression' && o.id) set[o.id.name] = 1; o.params.forEach(function (p) { pattern(p, set); }); if (o.body.type === 'BlockStatement') { vars_(o.body, set); lets(o.body.body, set); } }
    else if (t === 'BlockStatement' || t === 'StaticBlock') { set = Object.create(null); lets(o.body, set); if (t === 'StaticBlock') vars_(o, set); }
    else if (t === 'SwitchStatement') { set = Object.create(null); o.cases.forEach(function (c) { lets(c.consequent, set); }); }
    else if (/^For/.test(t)) { set = Object.create(null); lets([o.init || o.left], set); }
    else if (t === 'CatchClause') { set = Object.create(null); pattern(o.param, set); }
    else if (t === 'ClassExpression' && o.id) { set = Object.create(null); set[o.id.name] = 1; }
    if (set) sc = { set: set, up: sc }; k = kids(o); for (i = 0; i < k.length; i++) walk(k[i], sc, o);
  }
  function dep(u) { var i = deps.indexOf(u); return i < 0 ? deps.push(u) - 1 : i; }
  function bound(p) { if (p.type === 'Identifier') exp.push([p.name, p.name]); else if (p.type === 'ObjectPattern') p.properties.forEach(function (q) { bound(q.argument || q.value); }); else if (p.type === 'ArrayPattern') p.elements.forEach(function (e) { if (e) bound(e); }); else if (p.type === 'AssignmentPattern') bound(p.left); else if (p.type === 'RestElement') bound(p.argument); }

  if (module_) imports(); mark(ast);
  if (!module_ && !ast._x) return { code: src, changed: false };
  var at = 0; ast.body.some(function (s) { if (!s.directive) return true; at = s.end; });
  var out = copy(ast, at, src.length), pre = 'var _tv' + (vars.length ? ',' + vars.join(',') : '') + ';';
  if (!module_) return { code: src.slice(0, at) + (at ? ';' : '') + pre + out, changed: true };
  return { deps: deps, changed: true, code: (topAwait ? 'async ' : '') + 'function(_tve,_tvn,_tvmeta){"use strict";' + pre + (deps.length ? 'var ' + deps.map(function (d, i) { return '_tvn' + i + '=_tvn[' + i + ']'; }).join(',') + ';' : '') + (exp.length ? '_tvg(_tve,{' + exp.map(function (e) { return JSON.stringify(e[0]) + ':function(){return ' + e[1] + '}'; }).join(',') + '});' : '') + star.map(function (s) { return s[1] ? '_tve[' + JSON.stringify(s[1]) + ']=_tvn' + s[0] + ';' : '_tvstar(_tve,_tvn' + s[0] + ');'; }).join('') + '\n' + out + '\n}' };
};
