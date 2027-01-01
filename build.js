#!/usr/bin/env node
// Joins src/ into app/service/main.js. Usage: node build.js   (after npm install and node lists.js)
'use strict';
const fs = require('fs'), path = require('path'), at = (...p) => path.join(__dirname, ...p);
const pkg = JSON.parse(fs.readFileSync(at('package.json'), 'utf8'));
// The list of ad domains goes in as sorted keys of six signs (36 bits), which every frame reads three times faster than the names.
if (!fs.existsSync(at('src/domains.txt'))) { console.error('src/domains.txt is missing: node lists.js downloads it.'); process.exit(1); }
const names = [...new Set(fs.readFileSync(at('src/domains.txt'), 'utf8').trim().split(/\s+/))];
const keyOf = new Function('return ' + /function keyOf[\s\S]*?\n  }/.exec(fs.readFileSync(at('src/tvblock.js'), 'utf8'))[0])();
const core = [...new Set(names.map(keyOf))].sort(); if (core.join('') !== require('./app/service/lists.js').pack(names)) throw new Error('keyOf of app/service/lists.js is another one'); if (core.length !== names.length || core.some(k => !/^[\w-]{6}$/.test(k))) throw new Error('two domains share a key');
let block = fs.readFileSync(at('src/tvblock.js'), 'utf8').replace('/*PLAYER*/', () => fs.readFileSync(at('src/player.js'), 'utf8')).replace('/*BAR*/', () => fs.readFileSync(at('src/bar.js'), 'utf8'));
for (const [k, v] of Object.entries({ VERSION: pkg.version, HOME: 'http://127.0.0.1:8099/home.html', CORE: core.join('') })) block = block.replace(`'__${k}__'`, () => JSON.stringify(v));
if (/__[A-Z_]+__/.test(block)) throw new Error('placeholder left');
// bar.js, player.js and tvblock.js share one scope: a second function of the same name would quietly take the place of the first
const had = new Set(), once = n => { if (had.has(n)) throw new Error('two things are called ' + n); had.add(n); };
(function names_(l) { l.forEach(o => { if (!o) return; if (o.type === 'FunctionDeclaration') once(o.id.name); else if (o.type === 'VariableDeclaration') o.declarations.forEach(d => once(d.id.name)); }); })(require('acorn').parse(block, { ecmaVersion: 5 }).body.filter(o => o.type === 'ExpressionStatement').map(o => o.expression.callee && o.expression.callee.body.body).filter(Boolean).reduce((a, b) => a.concat(b), []));
const read = f => fs.readFileSync(at(f), 'utf8'), es = require('esbuild');
const base = 'var base=(function(){' + read('src/polyfills.js') + '\n' + read('src/runtime.js') + '});\nbase();\n'; // also given to workers; the brackets make the engine read it once, not twice
// tvsay tells the service something; the service puts its sign in place of __SIGN__. Pages cannot reach it, only the start screen gets it.
const tell = 'var tvsay=(function(){var say=console.debug.bind(console),text=JSON.stringify;return function(o){say("__SIGN__",text(o))}})();if(location.origin==="http://127.0.0.1:8099")window.__tvsay=tvsay;\n';
// Converted style sheets are kept on the TV, also across updates of the app: the number of this file is a part of their names
const layout_ = read('src/layout.js'), layout = layout_.replace("'__CONVERTER__'", () => parseInt(require('crypto').createHash('sha1').update(layout_).digest('hex').slice(0, 8), 16)); if (layout === layout_) throw new Error('src/layout.js has no place for its number');
const src = 'if(location.protocol!=="file:"&&!window.__tvm)(function(){' + tell + ['if(/^(www\\.)?google\\.[a-z.]{2,6}$/.test(location.hostname))(function(){Object.defineProperty(window,"__tvm",{value:function(){}})})();else (function(){' + base, read('src/scripts.js').replace("!'__DEBUG__'", process.env.DEBUG ? 'false' : 'true'), layout + '\n})();', block].join('\n') + '\n})();';
const out = es.transformSync(src, { minify: true, target: 'es5', charset: 'ascii' }).code;
require('acorn').parse(out, { ecmaVersion: 5 });
if ((out.match(/"[\w-]{6000,}"/g) || []).length !== 1) throw new Error('app/service/lists.js looks for the list of ad servers as the only long text');
if (out.split('__SIGN__').length !== 2) throw new Error('the sign has to stand in one place');
fs.writeFileSync(at('app/service/main.js'), out);
// the converter with its parser, for the TV's Node 4
const conv = es.buildSync({ entryPoints: [at('src/transform.js')], bundle: true, write: false, minify: true, platform: 'node', target: 'es5', format: 'cjs', charset: 'ascii', nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean), banner: { js: 'if(!Object.entries)Object.entries=function(o){return Object.keys(o).map(function(k){return[k,o[k]]})};' } }).outputFiles[0].text;
fs.writeFileSync(at('app/service/transform.js'), conv);
// one version number for the package and the update check
fs.writeFileSync(at('app/service/version.txt'), pkg.version + '\n');
fs.writeFileSync(at('app/config.xml'), read('app/config.xml').replace(/(<widget[^>]*\sversion=")[^"]*"/, `$1${pkg.version}"`));
console.log('main.js', out.length, 'transform.js', conv.length, 'bytes');
