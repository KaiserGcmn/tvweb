#!/usr/bin/env node
// Downloads the lists of ad servers and writes src/domains.txt. Usage: node lists.js   (Node 18 or newer)
// The lists are not part of this repository, they have licences of their own:
//   EasyList (https://easylist.to/): GPL 3 or later, or CC BY-SA 3.0 or later
//   Peter Lowe's list (https://pgl.yoyo.org/adservers/): McRae GPL, never to be used for making money
// The choice of lists and names is the one of TVBlock's scripts/build.js (MIT, see LICENSE-TVBlock).
'use strict';
const fs = require('fs'), path = require('path');
const EASY = 'https://raw.githubusercontent.com/easylist/easylist/master/easylist/';
const FROM = { popup: EASY + 'easylist_adservers_popup.txt', all: EASY + 'easylist_adservers.txt', lowe: 'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=nohtml&showintro=0&mimetype=plaintext' };
// the large networks: taken when any of the lists knows them (the full list of EasyList is too long for a TV)
const LARGE = `doubleclick.net googlesyndication.com googleadservices.com popads.net popcash.net propellerads.com adsterra.com exoclick.com exosrv.com
juicyads.com trafficjunky.net adcash.com hilltopads.net clickadu.com mgid.com taboola.com outbrain.com revcontent.com a-ads.com bidvertiser.com monetag.com
adnxs.com criteo.com pubmatic.com rubiconproject.com amazon-adsystem.com adsrvr.org openx.net zedo.com tsyndicate.com highperformanceformat.com
profitablecpmgate.com onclickads.net adskeeper.com adspyglass.com galaksion.com ad-maven.com richads.com evadav.com dtscout.com`.split(/\s+/);
const NAME = /^(?=.{4,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/;
async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ': HTTP ' + r.status); return (await r.text()).split('\n').map(l => l.trim().toLowerCase()); }
function rules(lines) { // ||name^ with any options but those for certain sites only
  return lines.map(l => /^\|\|([a-z0-9.-]+)\^(?:\$(.*))?$/.exec(l)).filter(m => m && !(m[2] || '').split(',').some(o => /^(domain=|~)/.test(o))).map(m => m[1]);
}
(async () => {
  const [popup, all, lowe] = await Promise.all([get(FROM.popup), get(FROM.all), get(FROM.lowe)]);
  const names = new Set([...rules(popup), ...lowe]), known = new Set([...names, ...rules(all)]);
  LARGE.forEach(n => { if (known.has(n)) names.add(n); });
  const list = [...names].filter(n => NAME.test(n)).sort();
  if (list.length < 1000) throw new Error('only ' + list.length + ' names came, src/domains.txt stays as it is');
  fs.writeFileSync(path.join(__dirname, 'src', 'domains.txt'), list.join('\n') + '\n'); console.log('src/domains.txt', list.length, 'names');
})().catch(e => { console.error(e.message); process.exit(1); });
