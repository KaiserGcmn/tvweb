# TV Web

An app for older Samsung TVs that is laid out and used like the TV's own browser, with an ad blocker, a remote-control pointer and repairs for old web engines.

**Tested on one TV only: Samsung UE49NU7100 (2018, Tizen 4.0, Chromium 56).** It is written for Tizen 3 and newer, but nobody has tried it on another model yet. If you do, an issue that names the model and says what works and what does not is welcome.

It is meant for people whose TV still works but whose built-in browser can no longer show today's sites. It is a free hobby project, not made or approved by Samsung, Google or any other company named here; their names only say what it works with. It brings no films and no channels: it is a browser, and what you open with it is up to you.

It holds [TVBlock](https://github.com/shotnine/tvblock) 1.0.3 (MIT) with these additions:

- **The bar** (`src/bar.js`) on top of every page: tabs, secret tab, menu, back, forward, start page, address, reload, bookmark, ad blocking and page size. It stands at the end of `<head>`, where frameworks such as React leave it alone. From the press until the page is there a line runs along its lower edge.
- **The start page** (`app/home.html`): Featured, Most visited, Bookmarks, Open Tabs, History and Settings. The TV shows one page at a time, so a tab is an address: changing to it loads the page again. A secret tab only stays out of the history; cookies are kept. The settings have a dark look for the bar, the menus, the start page and the list of Google results; sites keep their own colours.
- **A pointer on sites, a frame in the menus, and a scrollbar.** On sites the arrows of the remote control move a pointer, OK clicks. It stops below the bar: Up pressed once more leads into the bar, where a frame goes from item to item, as in the menu, on the start page, in the settings and in the list of results; Down or Back leads out again. Held at the bar, Up scrolls the page. What the frame is on is filled, to be told from across the room. A mouse only points: under it an item gets a light mark, and the frame is gone until the next arrow key. Settings, General, Remote control has the pointer everywhere instead. The pointer is an arrow, a hand over what can be clicked and a text line over fields; a ring shows that OK was pressed. The scrollbar can be dragged with a mouse, or taken with OK and pulled with up and down.
- **Buttons on every film** (`src/player.js`): play, sound, quality and full screen at the lower right of the video (on the loudspeaker a slider for the level comes up, a click on it is silent; every film starts at full); in full screen also a seek bar, ten seconds back and forward, subtitles (small, normal or large text, kept for the next film) and the language of the sound. The lists show what the player offers (JW Player, hls.js, video.js, Plyr, Artplayer, YouTube, several addresses in the page, or the player's own quality menu); a list with nothing to choose is left out. In the page they stand above the site's own bar. In full screen there is one bar only: the site's own goes away until the film is small again.
- **The picture stays visible.** The TV shows a film behind the page, through a hole in it. Round corners, filters or blending around a player close that hole: sound, but a black screen. The app takes them off the video and everything around it.
- **Google's results as a large list** for the arrows of the remote control. On Google's own pages the app adds its bar and replaces nothing: they have a version for old browsers.
- **One request for one search.** Typed addresses and the cards of the start page are opened by the service (`visit` in `app/service/app.js`): under the right browser name from the first request, and without telling the site which page was open before. Google is told the app's own name with the version of the TV's engine (`TVWeb/1.9.8 Chrome/56.0.2924.0`), which the TV leaves out of the name it gives to apps, and it is never asked again by itself. The next page of a search is asked for with a plain address, because Google's own link holds codes that grow old. When it turns a search down (error 403, or a check for robots), the app says so and offers to try again. How often that happens stands behind `&google=` in `serve.py`'s log (`1of20-next1of3`: all searches, and next pages among them; then how the last eight went) and in problem reports, without the words of any search.
- **Layout fixes** (`src/layout.js`). TVs from 2018 run Chromium 56, which has no CSS Grid, no flex gaps and no newer colour or size functions. The script rewrites a site's style sheets into rules the TV knows and places grid cells itself. After the first look only the parts of a page that changed are worked out again, in small pieces so that the pointer keeps moving, and the rewritten style sheets are kept on the TV for the next visit.
- **The pages opened last on the TV's home screen**, as pictures above the app's icon (Samsung's Smart Hub Preview). The app's service writes them down (`app/service/tiles.js`), a second, small one (`app/service/preview.js`) hands them to the TV and ends: the TV starts it every ten minutes and closes a service that stays longer than five. The TV gives no picture of the screen, so each page gets a card of 16:9, drawn from the picture the page names, else its largest one, else its icon and title; a Google search shows its words. Samsung's documents do not say whether the home screen takes pictures from a file on the TV: the app finds that out by itself in the first few starts and shows the pages' own pictures from the web if it does not. Settings, Privacy & Security switches this off; secret tabs are never shown.
- **Languages.** Settings, General, Language: English or Turkish, for the app's own texts only; sites stay as they are. A text stands in the code as `__T('...')`, and the service puts the words from `app/service/words.js` in its place before it gives a page out. Another language is one more table there and one more choice in `app/home.html`.
- **Script conversion** (`src/transform.js`, `src/runtime.js`, `src/scripts.js`). Chromium 56 cannot read JavaScript newer than 2017 and has no modules, so many video players and parts of pages stayed empty. When a script cannot be read, the page stops for a moment, the service rewrites the script and runs it in the same place, so the order of the page's scripts stays. `<script type="module">`, `import()` and code for workers go the same way. Scripts that may run at any time (`async`) are repaired without a stop. Results are kept on the TV (40 MB at most), so a second visit does not wait. The debugger may stop only in one small script of the app: this engine crashes when it stops at some errors of a page itself. While it is on, this engine compiles all scripts of a page completely, so it is on only where it may be needed: at servers that are not known yet, and at those whose scripts have needed such a stop. *Reload* in the bar loads the page with it once more.
- **Missing features** (`src/polyfills.js`), such as `ResizeObserver`, `AbortController`, `EventTarget`, unprefixed full screen and `Array.flat`. Films that would begin a few hundredths of a second before zero, which Chromium 56 refuses as a whole (video.js at higher qualities), are moved by that much.
- **Programs packed into `eval()`** are converted as well when this engine cannot read what they unpack (`packed` in `src/scripts.js`).
- **JW Player** takes the app for a Tizen app without a pointer and then answers to no click. It alone is told that it runs in a browser (`src/player.js`).
- **Posters come when they are needed.** Chromium 56 does not know `loading="lazy"` and fetches every picture of a long page at once. The app keeps those far below back until they come near the screen (`keepBack` in `src/tvblock.js`).
- **Pictures and styles at a dead address.** Sites that moved from one ending to another often leave them at the old one. When that does not answer, they are asked for at the ending that is open now (`movedTo` in `src/tvblock.js`).
- **An app of its own** (`app/`). A small service on the TV starts the app under the TV's debugger, the way TizenBrew does, and adds the script to every page. It listens on the TV only. It first asks for the debugger while the app stays open; a TV that does not allow that gets the longer way: the app closes and the TV starts it again.

Not possible on this engine: sites behind a check for newer browsers (Cloudflare's "Just a moment", the page says so), films with copy protection (Netflix and the like have their own TV apps), video formats the TV cannot decode, and WebAssembly.

## Build

You need Node 18 or newer, Python 3, OpenSSL and the `certificates` folder of Tizen's [certificate-generator](https://download.tizen.org/sdk/tizenstudio/official/binary/certificate-generator_0.1.4_ubuntu-64.zip) (a zip file, `data/tools/certificate-generator/certificates` in it). Then:

```
npm install
node lists.js                 # downloads the lists of ad servers
node build.js
node --test                   # optional: the script converter and the ad list
python3 package.py CERTDIR    # writes TVWeb.wgt; CERTDIR = that certificates folder, needed only the first time
```

The keys stay in `.sign/`: keep them, the TV takes an update only with the same keys, and never publish them. `TVWEB_AUTHOR=name` puts a name of yours into them.

The start page shows each site's own icon. If you want pictures instead, put them into `app/sites/` as `google.jpg`, `wikipedia.jpg` and so on (612 x 352 is enough); they are not part of this repository because they show other people's work.

## Install

1. TV: Apps, press 1 2 3 4 5, Developer mode on, Host PC IP = this computer. Unplug the TV for a minute.
2. Take `TVWeb.wgt` from the [latest release](https://github.com/KaiserGcmn/tvweb/releases/latest) or build it. Copy it to `/home/owner/share/tmp/sdk_tools/` with `sdb push`, then `sdb shell 0 vd_appinstall tvWebKgcmn /home/owner/share/tmp/sdk_tools/TVWeb.wgt`.
3. TV: Host PC IP = 127.0.0.1, unplug it for a minute again. The app needs this address to start.

## Update

When there is a newer version, the start page shows "Update now", and Settings, About has "Look for an update". Host PC IP stays 127.0.0.1. The app looks in two places:

- **GitHub.** The package of a release looks for the next release (`app/service/github.js`): once a day at most, half a minute after the start, and it asks only for the number of the latest version. Nothing about the TV or its pages is sent. The connection is checked against the certificate authorities in `app/service/roots.pem`, as those in the TV are too old.
- **A computer in the home network.** `python3 serve.py` offers `TVWeb.wgt` and `TVWeb.update` on port 8098. Write the address of that computer into `app/service/update-host.txt` before you build the package.

A new version comes in one of two ways:

- **`TVWeb.update`**, a signed file that the app takes in by itself. The app stays open and the tabs stay as they are. `app/service/index.js` checks the signature at every start and runs the new version from that file. A version that breaks, or whose start page is not there after 20 seconds, is dropped and the one before it goes on. The TV installs nothing, so it does not matter to it when a certificate ends.
- **`TVWeb.wgt`**, the package, when there is no `TVWeb.update` or it cannot be used. The TV checks it, closes the app and installs it; an alarm of the TV opens the app again. Changes to `index.html`, `config.xml`, the icon, `app/service/index.js` or `app/service/preview.js` come only this way: raise `LOADER` in `app/service/index.js` and `package.py` when the new `app.js` needs them.

A package you build yourself has keys of your own (`.sign/`), so releases from here cannot be installed over it, and it does not ask GitHub. To make releases of your own, write `name/repository` into `app/service/update-github.txt` before `node build.js`, then `python3 package.py --release` and `gh release create v1.2.3 release/TVWeb.wgt release/TVWeb.update` with the version of `package.json`. These files have neither the address of your computer nor the pictures in `app/sites/`; a TV that had them from an earlier package keeps them.

The list of ad servers is renewed once a week, straight from EasyList (raw.githubusercontent.com) and Peter Lowe's list (pgl.yoyo.org). A list that is far too short or long, or that has one of the large video or script servers in it, is not taken. Settings, Privacy & Security shows its date.

## Report a problem

The menu entry "Report a problem" sends a description of the open page to the computer that offers the updates, and only when it is pressed: addresses without what follows "?", the state of the players, when and where in the film one stopped or jumped, errors and what the ad blocker stopped. `serve.py` keeps the last 20 in `reports/`. The check for updates also carries a few figures without any address: how the app started, how long its part of a page took, how smoothly the pointer ran, how many minutes films ran and how often they stopped or jumped (never which film), how many searches Google turned down (never the words), how the last update went, how old the list of ad servers is and whether the TV took the pictures for its home screen. They go to your own computer only.

## Remote

The same is in the app: Settings, Remote guide.

The arrows move the pointer, held they get faster; at the edge of the screen the page scrolls. OK clicks. Holding OK (or Red) puts the frame on the address; Back goes back to the pointer on the page, closes the menu, leaves full screen, and otherwise goes to the page before. On the start page holding OK removes a bookmark or a line of the history, or closes a tab. CH ▲▼ scrolls, Blue shows the film on the whole screen, Play starts it, also on pages that show only a picture with a play sign. A mouse at the TV works too; the app's pointer stays away until an arrow key is pressed.

## Licence

The code is under the MIT licence (`LICENSE`). It contains parts of others:

- [TVBlock](https://github.com/shotnine/tvblock), MIT, `LICENSE-TVBlock`.
- [acorn](https://github.com/acornjs/acorn), MIT, `LICENSE-acorn`. It goes into the package at build time.

The lists of ad servers are **not** part of this repository and not under MIT. `lists.js` downloads them from their authors, and a package you build contains names from both:

- [EasyList](https://easylist.to/) by The EasyList authors: GPL 3 or later, or CC BY-SA 3.0 or later.
- [Peter Lowe's list](https://pgl.yoyo.org/adservers/): [McRae GPL](https://pgl.yoyo.org/license/). It must not be used in any way that makes anybody money, so a package built with it must not be sold.
