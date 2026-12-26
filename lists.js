#!/usr/bin/env node
// Downloads the lists of ad servers and writes src/domains.txt. Usage: node lists.js   (Node 18 or newer)
// The lists are not part of this repository, they have licences of their own:
//   EasyList (https://easylist.to/): GPL 3 or later, or CC BY-SA 3.0 or later
//   Peter Lowe's list (https://pgl.yoyo.org/adservers/): McRae GPL, never to be used for making money
// What is taken from them is in app/service/lists.js, which also fetches them for the TV once a week.
'use strict';
const fs = require('fs'), path = require('path'), lists = require('./app/service/lists.js');
async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ': HTTP ' + r.status); return r.text(); }
(async () => {
  const list = lists.names(...await Promise.all([get(lists.EASY + 'easylist_adservers_popup.txt'), get(lists.LOWE)]));
  fs.writeFileSync(path.join(__dirname, 'src', 'domains.txt'), list.join('\n') + '\n'); console.log('src/domains.txt', list.length, 'names');
})().catch(e => { console.error(e.message); process.exit(1); });
