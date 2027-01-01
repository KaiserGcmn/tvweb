// node --test   (needs acorn, like build.js). Each script runs as it is and converted; both have to say the same, and Chromium 56 has to be able to read the converted one.
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm'), acorn = require('acorn');
const src = f => path.join(__dirname, '..', f), transform = require(src('src/transform.js')), runtime = fs.readFileSync(src('src/runtime.js'), 'utf8');
function run(code, converted) {
  return new Promise((ok, no) => {
    const box = vm.createContext({ setTimeout, out: ok }); box.self = box.window = box;
    try { if (converted) vm.runInContext(runtime, box); vm.runInContext(code, box); } catch (e) { no(e); }
    setTimeout(() => no(new Error('no answer')), 1000).unref();
  });
}
const Q = "const q={n:'q',k(){return this&&this.n}},p={n:'p',k(){return this&&this.n}};";
const CASES = {
  'nothing to convert': "out([1,2].map(x=>x*2).join())",
  '?. ?? ??= and private names': "class A{#n=7;f=()=>this?.m?.();m(){return this.#n}static s=(new A).f?.()}let z=null;z??=A.s;out([z,z?.x??'none'].join())",
  'for of with a rest, declared': "let o=[];for(const {a,...r} of [{a:1,b:2}])o.push(a,JSON.stringify(r));out(o.join())",
  'for of with a rest, not declared': "let a,r,o=[];for({a,...r} of [{a:1,b:2},{a:3,c:4}])o.push(a,JSON.stringify(r));out(o.join())",
  'for await with a rest, not declared': "(async()=>{let a,r,o=[];for await({a,...r} of [{a:1,b:2}])o.push(a,JSON.stringify(r));out(o.join())})()",
  'two runs of an async function at once': "const w=(v,t)=>new Promise(f=>setTimeout(()=>f(v),t));async function f(o,t){let a,r;({a=await w('d',t),...r}=o);return a+JSON.stringify(r)}Promise.all([f({x:1},20),f({y:2},5)]).then(v=>out(v.join()))",
  'a function that calls itself within x?.[k()]?.()': Q + "function g(d){const x=d?p:q;return x?.[d?'k':(g(1),'k')]?.()}out(g(0))",
  'a function that calls itself within (x?.[k()])()': Q + "function g(d){const x=d?p:q;return (x?.[d?'k':(g(1),'k')])()}out(g(0))",
  'a function that calls itself within x[k()] ??= 1': "const q={},p={};function g(d){(d?p:q)[d?'k':(g(1),'k')]??=d?'p':'q'}g(0);out(JSON.stringify([q,p]))",
  'a computed key is worked out once': "let n=0;const k=()=>{n++;return 'a'};const {[k()]:a,...r}={a:1,b:2};out([a,JSON.stringify(r),n].join())",
  'arrows with and without brackets': "const o={n:3,k(){return this.n}},f=x=>x?.k?.(),g=(x)=>x?.k?.(),h=async x=>x?.k?.(),i=()=>o?.k?.(),j=()=>({v:o?.k?.()});h(o).then(v=>out([f(o),g(o),v,i(),j().v].join()))",
  'values of parameters': "const o={n:1,k(){return this.n}};function f(a=o?.k?.(),{b=o?.k?.(),...r}={c:2},c=o.z??=5){return [a,b,JSON.stringify(r),c].join()}out(f())",
  '"use strict" stays first': "function f(){'use strict';const o={k(){return 1}};o?.k?.();return this===undefined}out(f())",
  'generators and getters': "const o={n:3,k(){return this.n},get g(){return this?.k?.()},*y(){yield o?.k?.();let c,s;({c,...s}={c:3,d:4});yield JSON.stringify(s)}};out([o.g,...o.y()].join())",
  'async generators': "async function* y(a){const o={k(){return a}};yield o?.k?.();yield 2}(async()=>{let l=[];for await(const x of y(1))l.push(x);out(l.join())})()",
  '#! at the start': "#!/usr/bin/env node\nconst a=null;out(a?.b??'x')",
  'lines without a semicolon': "const o={k(){return this.n},n:2},l=[]\nlet x=o\no?.k?.()\nl.push(1)\n;x=null\nx?.k()\nx??l.push(2)\nlet y\no?.k?.()\nout(l.join()+typeof y)",
  'a getter behind a spread stays one': "const a={x:1},o={...a,n:1,get g(){return this.n},set g(v){this.n=v},...{z:3}};o.n=5;const f=o.g;o.g=7;const p={get x(){return 0},...a};out([f,o.g,o.z,p.x].join())",
  'a, b in brackets': "const f=(...a)=>a.join('+'),o={f};class A{x=(1,2);static y=(3,4)}let z=null;z??=(5,6);const {q,...r}=(0,{q:1,w:2});out([(0,null)??(7,8),o?.f((1,2),3),new A().x,A.y,z,JSON.stringify({...(0,r)})].join())",
  'a field does not go into a setter further up': "let n=0;class A{set x(v){n++}get y(){return 1}}class B extends A{x=1;y=2}const b=new B;out([n,b.x,b.y].join())",
  '(a?.b)?.() keeps its this': Q + "let z;out([(q?.k)?.(),(z?.k)?.(),(q.k)?.()].join())",
  'escapes in a tagged template': "const t=[],f=s=>(t.push(s),s.raw[0]+(s[0]===void 0)),g=()=>f`\\unicode ${1} \\xerxes`;out([g(),g(),t[0]===t[1],String.raw`C:\\user\\x`].join())",
  'a name such as 1n': "class A{2n(){return 3}}out([JSON.stringify({1n:2}),new A()[2]()].join())",
  'a line goes on behind a \\ and U+2028': "out('a\\\u2028b'+'\u2028'.length)",
  'yield* of something that fails': "async function* y(){try{yield* {get [Symbol.asyncIterator](){throw 1}}}catch(e){yield 'caught '+e}}async function* z(){try{yield* [1,2]}catch(e){yield 'z'}}(async()=>{const a=y(),b=z();await b.next();out([(await a.next()).value,(await b.throw(3).catch(e=>e)).value].join())})()",
};
Object.keys(CASES).forEach(name => test(name, async () => {
  const code = transform(CASES[name], {}).code; acorn.parse(code, { ecmaVersion: 2017 }); assert.strictEqual(String(await run(code, true)), String(await run(CASES[name], false)));
}));
test('the parts for the TV\'s Node 4 are ES5', () => fs.readdirSync(src('app/service')).filter(f => /\.js$/.test(f)).forEach(f => acorn.parse(fs.readFileSync(src('app/service/' + f), 'utf8'), { ecmaVersion: 5, allowReturnOutsideFunction: true })));
test('the list of ad servers takes its place in main.js, a damaged one does not', () => {
  const lists = require(src('app/service/lists.js')), keys = 'abcdef'.repeat(4000), page = 'a="' + 'x'.repeat(7000) + '";b="short"';
  assert.strictEqual(lists.put(page, { v: '1', keys }, '1'), 'a="' + keys + '";b="short"'); [{ v: '0', keys }, { v: '1', keys: keys + 'x' }, { v: '1', keys: 'abcdef' }, null].forEach(k => assert.strictEqual(lists.put(page, k, '1'), page));
});
test('modules: for await outside of a function, and a default function that is there from the start', async () => {
  const r = transform("export default function (){ return 4 }\nlet n = 0\nfor await (const x of [1, 2]) n += x\nout([n, _tve.default()].join())", { id: 1, module: true, url: 'x' });
  assert.equal(await run('(' + r.code + ')({}, [], {})', true), '3,4');
});
