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
const read = f => fs.readFileSync(at(f), 'utf8'), es = require('esbuild');
const base = 'var base=(function(){' + read('src/polyfills.js') + '\n' + read('src/runtime.js') + '});\nbase();\n'; // also given to workers; the brackets make the engine read it once, not twice
const src = 'if(location.protocol!=="file:"&&!window.__tvm)(function(){' + ['if(/^(www\\.)?google\\.[a-z.]{2,6}$/.test(location.hostname))(function(){var say=console.debug.bind(console);Object.defineProperty(window,"__tvm",{value:function(){}});Object.defineProperty(window,"__tvsay",{value:function(o){say("__tvweb",JSON.stringify(o))}})})();else (function(){' + base, read('src/scripts.js').replace("!'__DEBUG__'", process.env.DEBUG ? 'false' : 'true'), read('src/layout.js') + '\n})();', block].join('\n') + '\n})();';
const out = es.transformSync(src, { minify: true, target: 'es5', charset: 'ascii' }).code;
require('acorn').parse(out, { ecmaVersion: 5 });
fs.writeFileSync(at('app/service/main.js'), out);
// the converter with its parser, for the TV's Node 4
const conv = es.buildSync({ entryPoints: [at('src/transform.js')], bundle: true, write: false, minify: true, platform: 'node', target: 'es5', format: 'cjs', charset: 'ascii', nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean), banner: { js: 'if(!Object.entries)Object.entries=function(o){return Object.keys(o).map(function(k){return[k,o[k]]})};' } }).outputFiles[0].text;
fs.writeFileSync(at('app/service/transform.js'), conv);
// one version number for the package and the update check
fs.writeFileSync(at('app/service/version.txt'), pkg.version + '\n');
fs.writeFileSync(at('app/config.xml'), read('app/config.xml').replace(/(<widget[^>]*\sversion=")[^"]*"/, `$1${pkg.version}"`));
console.log('main.js', out.length, 'transform.js', conv.length, 'bytes');
