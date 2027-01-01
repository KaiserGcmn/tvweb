  // ======================================================================
  // The bar at the top of every page, laid out like the one of the TV's own browser: tabs, menu and exit;
  // back, forward, start page, address, reload, bookmark, ad blocking, size. Part of tvblock.js (build.js puts it there).
  // Everything that can be chosen has the class "fo", __go (OK) and sometimes __hold (hold OK).
  // ======================================================================
  var TALL = 140; // on a screen 1080 high
  var SIZES = [75, 90, 100, 110, 125, 150, 175, 200, 250];
  var barEl = null, dropEl = null, strip = null, box = null, star = null, shield = null, pct = null, resEl = null, sel = null, barOn = false, up = false;
  var ui = { tabs: [{ t: __T('New tab') }], cur: 0, star: false }, lifted = [], room = null, liftT = 0, name = '';
  var ICON = {
    back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', find: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.500 15.500L21 21',
    again: 'M19 12a7 7 0 1 1-2-5l2 2M19 4v5h-5', star: 'M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z', shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
    less: 'M5 12h14', more: 'M5 12h14M12 5v14', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6L6 18'
  };
  function tell(o) { if (o.go || o.tab && (o.tab !== 'close' || o.i === ui.cur)) coming(false); tvsay(o); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function act(e, go, tip, hold) { e.classList.add('fo'); e.__go = go; if (hold) e.__hold = hold; if (tip) e.setAttribute('data-tip', tip); return e; }
  function icon(n) { return '<svg viewBox="0 0 24 24"><path d="' + ICON[n] + '"/></svg>'; }
  function round(n, tip, go, cls) { var b = el('div', 'b ' + (cls || '')); b.innerHTML = icon(n); return act(b, go, tip); }
  function scale() { return W() / 1920; }

  // ---- size of the page: the TV's engine follows <meta name="viewport">, also while the page is open.
  // At 150 % a page gets a screen 1280 wide, as with the size setting of any browser. A film in full screen is shown 1:1.
  function size() { return onHome || filled ? 100 : SET.sizes && SET.sizes[location.hostname] || SET.size || 100; }
  var viewed = '';
  function view() {
    var z = size() / 100, w = screen.width || 1920, c = 'width=' + Math.round(w / z) + ', initial-scale=' + z + ', minimum-scale=' + z + ', maximum-scale=' + z + ', user-scalable=no', l = document.querySelectorAll('meta[name="viewport" i]'), m;
    if (viewed !== c) { viewed = c; if (screen.width) { wide = Math.round(w / z); tall = Math.round(screen.height / z); } } // what the window will have then
    if (!l.length) { m = el('meta'); m.name = 'viewport'; m.content = c; place(m); return; }
    for (var i = 0; i < l.length; i++) if (l[i].getAttribute('content') !== c) l[i].setAttribute('content', c);
  }
  function resize(by) {
    var n = size(), i; if (onHome) { toast(__T('The size belongs to the sites. Settings has the one for all of them.'), 3000); return; }
    if (by > 0) { for (i = 0; i < SIZES.length && SIZES[i] <= n; i++); } else { for (i = SIZES.length - 1; i > 0 && SIZES[i] >= n; i--); }
    n = SIZES[Math.max(0, Math.min(SIZES.length - 1, i))]; SET.sizes = SET.sizes || {}; SET.sizes[location.hostname] = n; view(); fit(); tell({ size: n, host: location.hostname });
  }
  function fit(first) { [barEl, resEl].forEach(function (e) { if (e) e.style.zoom = scale(); }); if (pct) pct.textContent = size() + '%'; makeRoom(first); if (!first) lift(); } // first: the page has only begun, nothing of it needs a look yet
  // the page gets another size, as for a film in full screen: the pointer stays where it is on the screen
  window.addEventListener('resize', function () { fit(); var f = W() / (cur.w || W()); cur.w = W(); if (f !== 1) [cur, from].forEach(function (p) { if (p) { p.x *= f; p.y *= f; } }); cur.x = Math.min(cur.x, W() - 4); cur.y = Math.min(cur.y, H() - 4); drawCursor(); });

  // ---- the page starts below the bar, and what it pins to the top of the screen moves down
  function high() { return up || filled || !barEl ? 0 : TALL * scale(); }
  function makeRoom(first) {
    if (!barEl || onHome) return; var h = Math.round(TALL * scale()), b = document.body, still = !first && b && (getComputedStyle(b).overflowY === 'hidden' || getComputedStyle(document.documentElement).overflowY === 'hidden');
    if (!room) { room = el('style'); room.id = 'tvb-room'; room.__tv = 1; place(room); }
    var css = 'html{margin-top:' + h + 'px!important;position:relative!important' + (still ? ';height:calc(100% - ' + h + 'px)!important' : '') + '}'; if (room.textContent !== css) room.textContent = css;
  }
  function lift() {
    if (!barEl || onHome || !document.elementsFromPoint) return; var h = high();
    lifted = lifted.filter(function (l) { if (l.h === h && document.documentElement.contains(l.e)) return true; if (l.was) l.e.style.setProperty('top', l.was); else l.e.style.removeProperty('top'); return false; });
    if (!h) return; var met = [];
    [0.03, 0.27, 0.5, 0.73, 0.97].forEach(function (x) { [0.25, 0.9].forEach(function (y) {
      document.elementsFromPoint(x * W(), y * h).forEach(function (n) {
        for (; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
          if (met.indexOf(n) >= 0) return; met.push(n); if (isOurs(n) || lifted.some(function (l) { return l.e === n; })) return; var c = getComputedStyle(n), p = c.position; if (p !== 'fixed' && p !== 'sticky') continue;
          var r = n.getBoundingClientRect(), t = parseFloat(c.top); if (r.top >= h - 1 || r.height > H() * 0.7 || isNaN(t)) return;
          lifted.push({ e: n, was: n.style.top, h: h }); n.style.setProperty('top', t + h + 'px', 'important'); return;
        }
      });
    }); });
  }
  // ---- the scrollbar: dragged with a mouse, pressed with the pointer, and it shows where one is
  var scr = null, thumb = null, roller = null, rolled = {}, rollT = 0, END = 34;
  function rolls() { // what scrolls: the page, or on some sites one large box in it
    if (resEl) return res.list; var d = document.scrollingElement || document.documentElement, b = document.body, e;
    if (d.scrollHeight > H() + 8 && getComputedStyle(document.documentElement).overflowY !== 'hidden' && !(b && getComputedStyle(b).overflowY === 'hidden')) return d;
    if (roller && document.documentElement.contains(roller) && roller.clientHeight > H() / 2 && roller.scrollHeight > roller.clientHeight + 8) return roller;
    e = targetAt(W() / 2, (high() + H()) / 2, false); e = e && !isFrameEl(e) && scrollable(e); return roller = e && e.clientHeight > H() / 2 && e.scrollHeight > e.clientHeight + 8 ? e : null;
  }
  function drawScroll() {
    if (!barEl) return; if (!scr) {
      scr = el('div'); scr.id = 'tvb-scroll'; scr.appendChild(el('div', 'a')); thumb = el('div', 'thumb'); scr.appendChild(thumb); scr.appendChild(el('div', 'z')); place(scr);
      var hold = null, again = 0; function end(e) { hold = null; clearInterval(again); scr.classList.remove('held', 'drag'); if (e) e.stopPropagation(); }
      scr.addEventListener('pointerdown', function (e) {
        e.stopPropagation(); if (e.button) return; try { scr.setPointerCapture(e.pointerId); } catch (x) {} var t = e.target;
        if (/^[az]$/.test(t.className)) { rollBy(t); again = setInterval(function () { rollBy(t); }, 220); return; }
        hold = t === thumb ? e.clientY / scale() - rolled.top - END - rolled.y : rolled.size / 2; scr.classList.add('held', 'drag'); rollTo(e.clientY, hold);
      });
      scr.addEventListener('pointermove', function (e) { e.stopPropagation(); if (hold !== null) { if (e.buttons) rollTo(e.clientY, hold); else end(); } }); ['pointerup', 'pointercancel'].forEach(function (n) { scr.addEventListener(n, end); });
      ['mousedown', 'mouseup', 'click'].forEach(function (n) { scr.addEventListener(n, function (e) { e.stopPropagation(); e.preventDefault(); }); });
    }
    var m = filled ? null : rolls(); var show = m ? 'block' : 'none'; if (scr.style.display !== show) scr.style.display = show; if (!m) return;
    var s = scale(), page = m === (document.scrollingElement || document.documentElement), seen = page ? H() : m.clientHeight, top = high() / s, h = H() / s - top, way = h - 2 * END, size = Math.max(80, way * seen / m.scrollHeight), rest = m.scrollHeight - seen;
    rolled = { m: m, top: top, way: way, size: size, rest: rest, y: (way - size) * Math.max(0, Math.min(1, m.scrollTop / rest)) };
    var look = [s, top, h, size].join(); if (scr.__look !== look) { scr.__look = look; scr.style.zoom = s; scr.style.top = top + 'px'; scr.style.height = h + 'px'; thumb.style.height = size + 'px'; }
    handle(m.scrollTop);
  }
  function rollTo(y, grip) { var r = rolled; if (r.m) r.m.scrollTop = r.rest * Math.max(0, Math.min(1, (y / scale() - r.top - END - grip) / (r.way - r.size))); drawScroll(); }
  function rollBy(e, y) { var r = rolled; if (!r.m) return; if (/^[az]$/.test(e.className)) { r.m.scrollTop += (e.className === 'a' ? -0.5 : 0.5) * H(); drawScroll(); } else rollTo(y, r.size / 2); }
  var drawn = 0, liftGap = 200;
  function rollSoon() { if (!rollT) rollT = requestAnimationFrame(function () { // while it rolls only the handle moves; what scrolls and how far is looked up now and then
    rollT = 0; var r = rolled, t = performance.now(); if (!r.m || t - drawn > 400 || scr.style.display === 'none') { drawn = t; drawScroll(); return; } handle(r.m.scrollTop);
  }); }
  function handle(top) { var r = rolled, at; r.y = (r.way - r.size) * Math.max(0, Math.min(1, top / r.rest)); at = 'translateY(' + Math.round(r.y * 10) / 10 + 'px)'; if (thumb.__at !== at) { thumb.__at = at; thumb.style.transform = at; } }
  function soon() { rollSoon(); if (!liftT) liftT = setTimeout(function () { liftT = 0; peek(); var t = performance.now(); lift(); liftGap = Math.max(200, Math.min(1000, (performance.now() - t) * 10)); }, liftGap); }
  // "Hide tabs and toolbar automatically"
  function peek() {
    var d = document.scrollingElement || document.documentElement, hide = SET.hide === true && !onHome && !resEl && !barOn && !dropEl && d.scrollTop > 40 && !(cursorOn && cur.y < (up ? 6 : TALL * scale()));
    if (hide !== up && barEl) { up = hide; barEl.classList.toggle('up', up); lift(); }
  }

  // ---- a page is on its way: a line along the lower edge of the bar, from the press until the page is there. How much of it has come
  // nobody can tell, so the line is quick at first and then slower and slower. The engine moves it by itself, however busy the page is.
  var line = null, lineT = 0;
  function coming(into) { if (!line || filled) return; clearTimeout(lineT); line.className = into ? 'load in' : 'load out'; lineT = setTimeout(arrived, 45000); } // into: this page is the new one, not the one before it
  function arrived() { if (!line || !/ (in|out)$/.test(line.className)) return; clearTimeout(lineT); line.className = 'load end'; lineT = setTimeout(function () { line.className = 'load'; }, 500); }
  window.addEventListener('beforeunload', function () { coming(false); });
  window.addEventListener('load', arrived); document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { if (line && / in$/.test(line.className)) arrived(); }, 5000); }); // the rest of a page may take very long

  // ---- what stands in the bar
  // the engine's own page for a site that does not answer has another address; the one that was asked for is in it
  function here() { if (location.href === 'data:text/html,chromewebdata') try { return window.loadTimeData.data_.reloadButton.reloadUrl || location.href; } catch (e) {} return location.href; }
  function address() { var q = resEl && parse(location.href).searchParams.get('q'); return onHome ? '' : q || here(); }
  function shown() { if (onHome) return name === __T('Featured') ? '' : name; var a = address(); return a.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); }
  function typing() { return !!box && !box.readOnly && document.activeElement === box; }
  function type() { box.blur(); box.readOnly = false; box.value = address(); box.className = 'a in'; box.focus(); try { box.setSelectionRange(0, box.value.length); } catch (e) {} } // the TV keyboard comes up now
  function typed() { if (!box) return; box.readOnly = true; box.className = 'a'; box.value = shown(); if (document.activeElement === box) box.blur(); }
  function drawTabs() {
    var k = sel && sel.getAttribute('data-k'), w = Math.min(330, Math.floor(1420 / ui.tabs.length)); strip.innerHTML = '';
    ui.tabs.forEach(function (t, i) {
      var b = el('div', 't' + (i === ui.cur ? ' now' : '') + (t.secret ? ' secret' : '')), x = el('div', 'x'); b.style.width = w + 'px'; b.appendChild(el('span', 'n', i === ui.cur && name ? name : t.t || __T('New tab')));
      act(b, function () { if (i !== ui.cur) tell({ tab: 'go', i: i }); else if (!onHome) leaveBar(); }); b.setAttribute('data-k', 't' + i);
      x.innerHTML = icon('close'); act(x, function () { tell({ tab: 'close', i: i }); }, __T('Close tab')); x.setAttribute('data-k', 'x' + i); b.appendChild(x); strip.appendChild(b);
    });
    function plus(n, tip, kind) { var b = el('div', 'plus'); b.innerHTML = icon(n); act(b, function () { if (ui.tabs.length >= 8) toast(__T('Eight tabs are open. Close one first.'), 2500); else tell({ tab: kind }); }, tip); b.setAttribute('data-k', kind); strip.appendChild(b); }
    plus('more', __T('New tab'), 'new'); plus('lock', __T('Secret tab: not kept in the history'), 'secret');
    if (k && !document.documentElement.contains(sel)) { sel = null; choose(strip.querySelector('[data-k="' + k + '"]') || strip.firstChild); }
  }
  function drawBar() {
    if (barEl || !document.documentElement) return; view(); barEl = el('div'); barEl.id = 'tvb-bar';
    var top_ = el('div', 'strip'), tools = el('div', 'tools'), right = el('div', 'right'), find = el('div', 'url'), mag = el('div', 'mag'); strip = el('div', 'tabs');
    right.appendChild(act(function () { var b = el('div', 's'); b.innerHTML = icon('menu'); return b; }(), function () { if (dropEl) shut(); else drop(); }, __T('Menu')));
    right.appendChild(act(function () { var b = el('div', 's'); b.innerHTML = icon('close'); return b; }(), function () { tell({ exit: 1 }); }, __T('Exit'))); top_.appendChild(strip); top_.appendChild(right);
    tools.appendChild(round('back', __T('Back'), function () { back(); })); tools.appendChild(round('next', __T('Forward'), function () { walk(1); })); tools.appendChild(round('home', __T('Start page'), function () { goHome(''); }));
    box = el('input', 'a'); box.type = 'text'; box.readOnly = true; box.placeholder = __T('Enter URL or keyword'); box.setAttribute('autocomplete', 'off'); box.addEventListener('blur', typed);
    mag.innerHTML = icon('find'); find.appendChild(mag); find.appendChild(box); act(find, type); find.setAttribute('data-k', 'url'); tools.appendChild(find);
    tools.appendChild(round('again', __T('Reload'), function () { tell({ again: 1 }); location.reload(); }));
    star = round('star', __T('Bookmark'), function () { if (onHome) toast(__T('Open a site first, then the star keeps it in Bookmarks.'), 3000); else tell({ star: { u: location.href, t: document.title || location.hostname, icon: siteIcon() } }); }); tools.appendChild(star);
    shield = round('shield', '', function () { if (onHome) goHome('settings'); else { lsSet('tvb-off', disabled ? null : '1'); location.reload(); } }, disabled ? '' : 'lit'); shield.appendChild(el('i')); tools.appendChild(shield);
    tools.appendChild(round('less', __T('Zoom out'), function () { resize(-1); })); pct = el('span', 'pct', '100%'); tools.appendChild(pct); tools.appendChild(round('more', __T('Zoom in'), function () { resize(1); }));
    barEl.appendChild(top_); barEl.appendChild(tools); line = el('div', 'load'); line.appendChild(el('i')); line.appendChild(el('b')); barEl.appendChild(line);
    // the pointer, and a real mouse
    barEl.addEventListener('click', function (e) { var f = e.target; while (f && f !== barEl && !(f.classList && f.classList.contains('fo'))) f = f.parentNode; e.stopPropagation(); if (f && f !== barEl) { choose(f); f.__go(); } else if (dropEl) shut(); });
    place(barEl); keep(); drawTabs(); counted(); typed(); fit(true); tellTab(); if (!onHome && document.readyState !== 'complete') coming(true);
    window.addEventListener('scroll', soon, true); [300, 1200, 3000, 6000].forEach(function (t) { setTimeout(function () { requestAnimationFrame(function () { makeRoom(); lift(); }); }, t); }); // together with the engine's own look at the page
  }
  // What belongs to the bar stands at the end of <head>, which is shown for it: frameworks that take over a page
  // (React) start again from nothing when they find something strange in <html> or <body>, but not there.
  // Some sites build the whole document again or clean the head; then it is put back.
  var skin = null, mine = [], seen_ = null, eye = null, tries = 0;
  function place(e) { if (mine.indexOf(e) < 0) mine.push(e); (document.head || document.documentElement).appendChild(e); }
  function keep() {
    var h = document.head || document.documentElement; if (!h) return; if (!skin) { skin = el('style'); skin.id = 'tvb-skin'; skin.__tv = 1; skin.textContent = SET.dark ? UI_CSS + DARK_CSS : UI_CSS; mine.unshift(skin); }
    if (!eye) eye = new MutationObserver(keep); if (h !== seen_) { seen_ = h; eye.disconnect(); eye.observe(document, { childList: true }); eye.observe(document.documentElement, { childList: true }); eye.observe(h, { childList: true }); }
    if (tries > 60) return; var lost = mine.filter(function (e) { return e.parentNode !== h; }); if (!lost.length) return; tries++; lost.forEach(function (e) { h.appendChild(e); });
  }
  function counted() { if (!shield) return; shield.lastChild.textContent = blockedCount ? String(Math.min(blockedCount, 99)) : ''; shield.setAttribute('data-tip', onHome ? __T('Ad blocking') : disabled ? __T('Ad blocking is off here') : __T('Ad blocking: ') + blockedCount + __T(' stopped on this page')); }
  function siteIcon() { var l = document.querySelector('link[rel~="apple-touch-icon"],link[rel~="icon"][sizes="192x192"],link[rel~="icon"]'); return l ? l.href : ''; }

  // the service keeps the tabs and bookmarks; it answers with __tvui
  var told = '';
  function tellTab() { var t = onHome ? name || __T('Featured') : document.title || location.hostname, u = here(), k = u + ' ' + t; if (k === told || !barEl) return; told = k; tell({ ui: { u: u, t: t, icon: onHome ? '' : siteIcon() } }); if (!typing()) box.value = shown(); }
  Object.defineProperty(window, '__tvui', { value: function (d) { ui = d; if (!barEl) return; drawTabs(); star.classList.toggle('lit', !!d.star); star.setAttribute('data-tip', d.star ? __T('Remove bookmark') : __T('Bookmark')); if (window.__home) window.__home.tabs(d); } });

  Object.defineProperty(window, '__tvnote', { value: function (ok) { toast(ok ? __T('The report has gone to your computer.') : __T('Your computer did not answer. It has to be on, with the update program running.'), 7000); } });

  // ---- menu
  function goHome(where) { shut(); if (onHome) window.__home.open(where); else location.href = HOME + (where ? '#' + where : ''); }
  function shut() { if (!dropEl) return; dropEl.remove(); dropEl = null; if (ptr() || mouse) overBar(); else choose(barEl.querySelector('.right .fo')); }
  function drop() {
    dropEl = el('div', 'drop'); function item(t, go, on) { var m = el('div', 'm', t); if (on !== undefined) m.appendChild(el('i', on ? 'yes' : '')); dropEl.appendChild(act(m, go)); }
    [[__T('Featured'), ''], [__T('Most visited'), 'visited'], [__T('Bookmarks'), 'bookmarks'], [__T('Open Tabs'), 'tabs'], [__T('History'), 'history']].forEach(function (x) { item(x[0], function () { goHome(x[1]); }); });
    if (!onHome) {
      var named = /Chrome\/138\./.test(navigator.userAgent), plain = lsGet('tvfix-off') === '1' || SET.fixes === false;
      if (window.__tvnewer) item(__T('Desktop View'), function () { shut(); leaveBar(); window.__tvnewer(!named); }, named); // not on Google, which is always told the app's own name
      item(__T('Page fixes'), function () { lsSet('tvfix-off', plain ? null : '1'); location.reload(); }, !plain);
      item(__T('Pointer'), function () { shut(); leaveBar(); setCursor(!cursorOn); }, cursorOn);
      item(theaterActive || theaterEl ? __T('Exit full screen') : __T('Full-screen video'), function () { shut(); leaveBar(); toggleTheater(); });
    }
    if (!onHome) item(__T('Report a problem'), function () { shut(); leaveBar(); toast(__T('Collecting what the page says\u2026'), 4000); tell({ report: { page: location.href } }); });
    item(__T('Settings'), function () { goHome('settings'); }); barEl.appendChild(dropEl); if (ptr() || mouse) overBar(); else choose(dropEl.firstChild);
  }

  // ---- choosing with the arrows: the nearest thing in that direction
  function choose(e) {
    if (e === sel) return; if (!e && document.documentElement.contains(sel)) was = sel; if (sel) sel.classList.remove('on'); sel = e || null; if (!sel) return; sel.classList.add('on'); if (ptr() || mouse) { if (sel.__over) sel.__over(); return; } if (sel.__on) sel.__on();
    if (onHome && !mouse && !barEl.contains(sel)) { var r = sel.getBoundingClientRect(), d = document.scrollingElement || document.documentElement, y = d.scrollTop; if (r.bottom + y < H() - 90) d.scrollTop = 0; else if (r.bottom > H() - 90) d.scrollTop = y + r.bottom - H() + 90; else if (r.top < TALL + 60) d.scrollTop = y + r.top - TALL - 60; }
  }
  function zone(e) { while (e && e.getAttribute) { var z = e.getAttribute('data-zone'); if (z) return z; e = e.parentNode; } return ''; }
  function move(code) {
    byMouse(false); var l = [], best = null, least = 1e9, side = code === KEY.LEFT || code === KEY.RIGHT, a, mine;
    (dropEl ? [dropEl] : onHome ? [barEl, document.getElementById('page')] : [barEl]).forEach(function (r) { [].push.apply(l, r.querySelectorAll('.fo')); });
    if (!sel || !document.documentElement.contains(sel)) { choose(l[0]); return true; } a = sel.getBoundingClientRect(); mine = zone(sel);
    l.forEach(function (e) {
      if (e === sel || e.contains(sel) && side && code === KEY.RIGHT) return; var b = e.getBoundingClientRect(), far, off; if (!b.width) return;
      if (side && barEl.contains(e) !== barEl.contains(sel)) return; // left and right stay in the bar, or below it
      if (side) { far = code === KEY.LEFT ? a.left - (sel.contains(e) || e.contains(sel) ? b.left + 1 : b.right) : (sel.contains(e) ? 0 : b.left - a.right); if (code === KEY.LEFT && !e.contains(sel) && e.querySelector('.fo')) far += 40; // tab, its cross, next tab, and the same way back
        off = Math.max(0, b.top - a.bottom, a.top - b.bottom); if (far < -4 || off && zone(e) === mine) return; far = far + off * 2; }
      else { far = code === KEY.UP ? a.top - b.bottom : b.top - a.bottom; if (far < -4) return; var mid = (a.left + a.right) / 2; far = far * 3 + Math.max(0, b.left - mid, mid - b.right) + Math.abs(mid - (b.left + b.right) / 2) * 0.1 + (zone(e) === mine ? 0 : 2000); }
      if (far < least) { least = far; best = e; }
    });
    if (best) choose(best); return !!best;
  }
  function openBar() { if (!barEl) return; if (!leaveFull() && (theaterActive || theaterEl)) toggleTheater();
    if (SET.remote === 'pointer' && ptr()) { var late = up; if (!from && cur.y > TALL * scale()) from = { x: cur.x, y: cur.y }; if (up) { cur.y = 0; peek(); } setTimeout(function () { jump(barEl.querySelector('.url')); }, late ? 230 : 0); return; }
    barOn = true; peek(); choose(barEl.querySelector('.url')); drawCursor(); }
  function leaveBar() {
    if (barOn && edge() && cur.y <= edge() + 3) { var r = sel && barEl.contains(sel) && sel.getBoundingClientRect(); if (r && r.width) cur.x = Math.max(cur.x < r.left || cur.x > r.right ? (r.left + r.right) / 2 : cur.x, 4); cur.y = edge() + 2; } // out below the item the frame was on
    shut(); typed(); barOn = false; choose(null); drawCursor(); peek(); if (resEl && !ptr()) mark(); }
  // the service first sees to the browser name that belongs to the page there; without an answer the step is made anyway
  var stepping = null;
  function walk(by) { var t = setTimeout(go, 250); function go() { if (stepping !== go) return; stepping = null; clearTimeout(t); history.go(by); } stepping = go; tell({ step: by }); }
  Object.defineProperty(window, '__tvgo', { value: function () { if (stepping) stepping(); } });
  function back() {
    var leaving = false; function gone() { leaving = true; } ['beforeunload', 'pagehide', 'popstate', 'hashchange'].forEach(function (n) { window.addEventListener(n, gone); });
    walk(-1); setTimeout(function () { if (!leaving && !onHome) location.href = HOME; }, 1200); // nothing to go back to
  }
  function barKey(code) {
    if (typing()) {
      if (code === KEY.ENTER || code === KEY.DONE) { var v = box.value; typed(); leaveOr(); goTo(v); return true; }
      if (code === KEY.BACK || code === KEY.CANCEL || code === KEY.DOWN || code === KEY.UP) { typed(); return true; } return false;
    }
    if (code === KEY.BACK || code === KEY.CANCEL) { if (dropEl) shut(); else if (onHome) window.__home.back(); else leaveBar(); return true; }
    if (code === KEY.RED) { if (dropEl) shut(); else if (!onHome) leaveBar(); else { drop(); if (ptr()) jump(dropEl.firstChild); } return true; }
    if (ARROWS[code]) { if (!move(code) && code === KEY.DOWN && !onHome && !dropEl) leaveBar(); return true; }
    return false;
  }
  window.__tvb.choose = function (e) { if (ptr() || mouse) { was = e; setTimeout(overBar, 0); } else choose(e); }; window.__tvb.title = function (t) { name = t; if (barEl) { drawTabs(); if (!typing()) box.value = shown(); tellTab(); } };
  function leaveOr() { if (!onHome) leaveBar(); }

