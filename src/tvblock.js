/*
 * TVBlock: ad/popup blocker + remote-control cursor for TizenBrew.
 * Injected by TizenBrew into every page and frame as it is created (TizenTube-style).
 * Target: Samsung Tizen 6.0 (Chromium 76). Keep syntax at ES2018:
 * no optional chaining, no nullish coalescing, no class fields.
 */
(function () {
  'use strict';
  if (window.__tvb) return; var began = window.__tvbegan || performance.now(); delete window.__tvbegan;
  var stopped = []; // for "Report a problem"
  window.__tvb = { version: '__VERSION__', stopped: stopped };

  var HOME = '__HOME__';
  var CORE = '__CORE__';

  var isTop = window === window.top;
  var host = location.hostname;
  var onHome = location.href.indexOf(HOME) === 0;
  // Google has pages for old browsers and looks closely at the browser it talks to: nothing built in is replaced there
  var asIs = /^(www\.)?google\.[a-z.]{2,6}$/.test(host);

  // ---------------------------------------------------------------- utils
  function noop() {}
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) {
    try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {}
  }
  function parse(u) {
    try { return new URL(String(u), location.href); } catch (e) { return null; }
  }
  function isWeb(p) { return p && (p.protocol === 'http:' || p.protocol === 'https:'); }

  // Registrable domain, approximately (no full public-suffix list on a TV).
  var SLD2 = {};
  ('co.uk org.uk ac.uk gov.uk me.uk com.au net.au org.au co.nz co.jp ne.jp or.jp ' +
   'com.br com.mx com.ar com.tr co.in co.za com.cn com.hk com.tw co.kr com.sg ' +
   'com.my com.ph co.id com.vn com.pk com.ng com.eg com.sa co.il com.ua com.pl co.th ' +
   'net.tr org.tr gen.tr web.tr info.tr biz.tr tv.tr name.tr tel.tr gov.tr edu.tr k12.tr bel.tr pol.tr av.tr dr.tr')
    .split(' ').forEach(function (s) { SLD2[s] = 1; });
  function siteOf(h) {
    h = (h || '').toLowerCase();
    if (/^[\d.]+$/.test(h) || h.indexOf(':') >= 0) return h;
    var p = h.split('.');
    if (p.length <= 2) return h;
    return SLD2[p.slice(-2).join('.')] ? p.slice(-3).join('.') : p.slice(-2).join('.');
  }

  var topHost = host;
  if (!isTop) {
    try { topHost = window.top.location.hostname; } catch (e) {
      var ao = location.ancestorOrigins;
      var tp = ao && ao.length ? parse(ao[ao.length - 1]) : null;
      if (tp) topHost = tp.hostname;
    }
  }
  var topSite = siteOf(topHost);

  // Blocking can be switched off per site from the menu (stored on the top site).
  var SET = window.__tvset || {};
  var disabled = isTop && (lsGet('tvb-off') === '1' || SET.ads === false);
  var cursorOn = true;
  // Do the arrows move the pointer now? On sites always. In the bar, the menus, the start page and the list of results a frame goes
  // from item to item instead, unless the settings want the pointer there too.
  function ptr() { return cursorOn && (SET.remote === 'pointer' || !onHome && !barOn && !dropEl && !resEl); }

  // ---------------------------------------------------------------- size of the window
  // Asked for in the middle of a change, the engine first lays out the whole page, and the pointer needs it for every picture. So it
  // is kept: view() in bar.js sets it together with the size of the page, the window says when it changes, fills() looks again.
  var wide = 0, tall = 0;
  function sized() { wide = innerWidth; tall = innerHeight; }
  function checkSize() { var w = wide, h = tall; sized(); if (w !== wide || h !== tall) fit(); }
  function W() { if (!wide) sized(); return wide; }
  function H() { if (!wide) sized(); return tall; }
  window.addEventListener('resize', sized, true);

  // ---------------------------------------------------------------- domain list
  // The whole list is one string of sorted keys: nothing has to be built up in every frame.
  var asked = Object.create(null);
  function keyOf(d) { // also used by build.js
    var a = 0x9e3779b9 | 0, b = 0x85ebca6b | 0, i, c, t = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', o = '';
    for (i = 0; i < d.length; i++) { c = d.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
    a ^= a >>> 16; b ^= b >>> 13; for (i = 0; i < 3; i++) o += t.charAt(a >>> i * 6 & 63) + t.charAt(b >>> i * 6 & 63);
    return o;
  }
  function listed(d) { var k = keyOf(d), lo = 0, hi = CORE.length / 6 - 1, m, x; while (lo <= hi) { m = lo + hi >> 1; x = CORE.substr(m * 6, 6); if (x === k) return true; if (x < k) lo = m + 1; else hi = m - 1; } return false; }
  function hostBlocked(h) {
    if (!h) return false;
    h = h.toLowerCase();
    if (h in asked) return asked[h];
    var d = h, i;
    while ((i = d.indexOf('.')) >= 0) {
      if (listed(d)) return (asked[h] = true);
      d = d.slice(i + 1);
    }
    return (asked[h] = false);
  }
  function urlBlocked(u) {
    if (disabled || !u) return false;
    var p = parse(u);
    var yes = isWeb(p) && siteOf(p.hostname) !== topSite && hostBlocked(p.hostname); if (yes && stopped.length < 40 && stopped.indexOf(p.origin + p.pathname) < 0) stopped.push(p.origin + p.pathname); return yes;
  }

  // Save originals before patching anything.
  var XHR = window.XMLHttpRequest;
  var xhrOpen = XHR.prototype.open;
  var xhrSend = XHR.prototype.send;
  var origFetch = window.fetch;
  var origOpen = window.open;
  var origDispatch = EventTarget.prototype.dispatchEvent;
  var origSetAttr = Element.prototype.setAttribute;
  var origAnchorClick = HTMLAnchorElement.prototype.click;

  // ---------------------------------------------------------------- reporting
  var lastReport = 0;
  function report(what) {
    var now = Date.now();
    if (now - lastReport < 300) return;
    lastReport = now;
    try { window.top.postMessage({ tvb: 'blocked', what: what }, '*'); } catch (e) {}
  }

  // A frame served from an ad domain: stop it dead.
  if (!isTop && hostBlocked(host) && siteOf(host) !== topSite) {
    try { window.stop(); } catch (e) {}
    report('ad frame');
    return;
  }

  // ---------------------------------------------------------------- popups
  function fakeWindow() {
    var w = {
      closed: false, opener: window, name: '',
      location: { href: 'about:blank', assign: noop, replace: noop, reload: noop },
      document: { write: noop, writeln: noop, open: noop, close: noop, body: null },
      close: function () { w.closed = true; },
      focus: noop, blur: noop, postMessage: noop, moveTo: noop, resizeTo: noop,
      addEventListener: noop, removeEventListener: noop
    };
    return w;
  }
  function navigateTop(href) {
    try { window.top.location.href = href; } catch (e) { location.href = href; }
  }

  if (!asIs) window.open = function (url) {
    if (disabled) return origOpen.apply(window, arguments);
    var p = parse(url || 'about:blank');
    if (isWeb(p) && siteOf(p.hostname) === topSite) {
      // Same site: the TV has no tabs, so open it here instead.
      navigateTop(p.href);
      return fakeWindow();
    }
    report('popup');
    return fakeWindow();
  };

  function covers(el, frac) {
    var r = el.getBoundingClientRect();
    return r.width >= innerWidth * frac && r.height >= innerHeight * frac;
  }
  // 'block' | 'self' | null for a link that is being followed.
  function linkVerdict(a) {
    if (disabled || !a.href) return null;
    var p = parse(a.href.baseVal || a.href); // in a drawing (SVG) it is an object
    if (!isWeb(p)) return null;
    if (hostBlocked(p.hostname) && siteOf(p.hostname) !== topSite) return 'block';
    var t = (a.getAttribute('target') || '').toLowerCase();
    var newWin = t && t !== '_self' && t !== '_top' && t !== '_parent';
    if (!newWin) return null;
    if (siteOf(p.hostname) === topSite) return 'self';
    // Cross-site new-window link: popunder tricks use detached, invisible or
    // page-covering anchors. A normal visible link just opens in place.
    if (!a.isConnected) return 'block';
    if (covers(a, 0.4) && (a.textContent || '').trim().length < 4) return 'block';
    var cs = getComputedStyle(a);
    if (+cs.opacity < 0.1 || cs.visibility === 'hidden') return 'block';
    return 'self';
  }
  function applyVerdict(a, e) {
    var v = linkVerdict(a);
    if (v === 'block') {
      if (e) { e.preventDefault(); e.stopImmediatePropagation(); }
      report('popup link');
      return false;
    }
    // Opened here instead of in a new window, and by the engine itself: what the page does at the click stays as it is, and it can still say no
    if (v === 'self') origSetAttr.call(a, 'target', '_top');
    return true;
  }

  window.addEventListener('click', function (e) {
    var t = e.target;
    var a = t && t.closest ? t.closest('a') : null;
    if (a) applyVerdict(a, e); if (a && isTop) { aimed = a.href; aimedAt = Date.now(); aims = 4; }
  }, true);
  // The service says that a page was on its way and its connection broke before an answer (lost() there): once more, if it was a link.
  // Several, as each try uses up one of the connections that are still open.
  var aimed = '', aimedAt = 0, aims = 0;
  if (isTop) Object.defineProperty(window, '__tvagain', { value: function () { var u = aimed; if (aims-- > 0 && /^https?:/.test(u) && Date.now() - aimedAt < 20000 && u.split('#')[0] !== location.href.split('#')[0]) location.href = u; } });

  if (!asIs) HTMLAnchorElement.prototype.click = function () {
    if (applyVerdict(this, null)) return origAnchorClick.apply(this, arguments);
  };
  if (!asIs) EventTarget.prototype.dispatchEvent = function (ev) {
    if (ev && ev.type === 'click' && this instanceof HTMLAnchorElement && !this.isConnected && !applyVerdict(this, null)) return false;
    return origDispatch.apply(this, arguments);
  };

  // ---------------------------------------------------------------- network
  function guardSrc(proto, prop) {
    var d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.set || asIs) return;
    Object.defineProperty(proto, prop, {
      configurable: true, enumerable: d.enumerable, get: d.get,
      set: function (v) {
        if (urlBlocked(v)) { report('ad script'); return; }
        d.set.call(this, v);
      }
    });
  }
  guardSrc(HTMLScriptElement.prototype, 'src');
  guardSrc(HTMLIFrameElement.prototype, 'src');

  if (!asIs) Element.prototype.setAttribute = function (name, value) {
    if (typeof name === 'string' && name.toLowerCase() === 'src' &&
        (this instanceof HTMLScriptElement || this instanceof HTMLIFrameElement) &&
        urlBlocked(value)) {
      report('ad script');
      return;
    }
    return origSetAttr.apply(this, arguments);
  };

  if (origFetch && !asIs) {
    window.fetch = function (input) {
      var u = typeof input === 'string' ? input : (input && input.url);
      if (urlBlocked(u)) { report('ad request'); return Promise.reject(new TypeError('Failed to fetch')); }
      return origFetch.apply(this, arguments);
    };
  }
  if (!asIs) XHR.prototype.open = function (m, u) {
    this.__tvbBlocked = urlBlocked(u);
    return xhrOpen.apply(this, arguments);
  };
  if (!asIs) XHR.prototype.send = function () {
    if (this.__tvbBlocked) {
      var x = this;
      setTimeout(function () {
        try { x.dispatchEvent(new Event('error')); x.dispatchEvent(new Event('loadend')); } catch (e) {}
      }, 0);
      return;
    }
    return xhrSend.apply(this, arguments);
  };
  if (navigator.sendBeacon && !asIs) {
    var origBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (u) { return urlBlocked(u) ? true : origBeacon.apply(null, arguments); };
  }

  // ---------------------------------------------------------------- cosmetic
  var HIDE_CSS = [
    'ins.adsbygoogle', '.adsbygoogle', '[id^="google_ads_iframe"]', '[id^="div-gpt-ad"]',
    'iframe[src*="doubleclick.net"]', 'iframe[src*="googlesyndication.com"]',
    '.taboola', '[id^="taboola-"]', '.trc_rbox_container', '.OUTBRAIN', '[data-widget-id^="outbrain"]',
    '[id^="mgid_"]', '[class^="mgbox"]', '.revcontent', '[id^="rc-widget"]',
    'a[href*="//www.adskeeper."]', 'a[href*="/adsterra"]', 'iframe[data-aa]'
  ].join(',') + '{display:none!important}';

  var UI_CSS =
    'head{display:block!important}' +
    '#tvb-cursor{transform-origin:0 0;position:fixed;left:0;top:0;width:52px;height:52px;z-index:2147483647;pointer-events:none;' +
    'transition:opacity .2s;will-change:transform}' +
    '#tvb-cursor.off{opacity:0}#tvb-cursor svg{position:absolute!important;left:0!important;top:0!important;width:52px!important;height:52px!important;margin:0!important;max-width:none!important;display:none!important;overflow:visible!important}' +
    '#tvb-cursor svg.arrow,#tvb-cursor.hand svg.hand,#tvb-cursor.text svg.text{display:block!important}#tvb-cursor.hand svg.arrow,#tvb-cursor.text svg.arrow{display:none!important}' +
    '#tvb-cursor i{position:absolute;left:-24px;top:-24px;width:48px;height:48px;box-sizing:border-box;border:4px solid #38b6e3;border-radius:50%;opacity:0}#tvb-cursor.press i{animation:tvb-press .35s ease-out}@keyframes tvb-press{from{opacity:1;transform:scale(.25)}to{opacity:0;transform:scale(1)}}' +
    '#tvb-toast{position:fixed;left:40px;bottom:40px;z-index:2147483647;pointer-events:none;' +
    'background:rgba(20,20,28,.92);color:#fff;font:22px/1.3 sans-serif;padding:12px 20px;border-radius:10px;' +
    'opacity:0;transition:opacity .25s}' +
    '#tvb-toast.show{opacity:1}' +
    // sizes are for a page 1920 wide; the elements get a zoom where the page is shown larger
    '#tvb-bar,#tvb-res{all:initial;position:fixed;left:0;top:0;width:1920px;z-index:2147483646;font:26px/1.3 sans-serif;color:#1d2226;-webkit-user-select:none}' +
    '#tvb-bar :not(svg):not(path),#tvb-res *{all:unset;box-sizing:border-box;font-family:sans-serif}' +
    '#tvb-bar{z-index:2147483647;height:140px;transition:transform .2s}#tvb-bar.up{transform:translateY(-150px)}html.tvb-theater #tvb-bar,#tvb-bar.gone{display:none}' +
    'html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important}' +
    '#tvb-scroll{all:initial;position:fixed;right:0;top:0;width:30px;z-index:2147483645;background:rgba(214,226,233,.55);-webkit-user-select:none}#tvb-scroll div{position:absolute;left:0;width:30px;height:34px}' +
    '#tvb-scroll .a:after{content:"";position:absolute;left:8px;top:12px;border:7px solid transparent;border-top-width:0;border-bottom:10px solid #35687c}#tvb-scroll .z{bottom:0}#tvb-scroll .z:after{content:"";position:absolute;left:8px;top:12px;border:7px solid transparent;border-bottom-width:0;border-top:10px solid #35687c}' +
    '#tvb-scroll.drag{z-index:2147483647}#tvb-scroll.drag:before{content:"";position:fixed;left:0;top:0;right:0;bottom:0}' + // while it is dragged nothing below, such as a player's frame, gets the mouse
    '#tvb-scroll .thumb{left:6px;top:34px;width:18px;border-radius:9px;background:#3f7c92;box-shadow:0 0 0 1px rgba(255,255,255,.6)}#tvb-scroll:hover .thumb,#tvb-scroll.held .thumb{left:3px;width:24px;border-radius:12px;background:#1b87ad}' +
    '#tvb-bar svg{display:block;width:32px;height:32px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    '#tvb-bar .strip{display:block;position:relative;height:60px;background:#24435a}#tvb-bar .tabs{display:flex;align-items:flex-end;height:60px;padding-left:44px}' +
    '#tvb-bar .t{position:relative;display:flex;align-items:center;height:50px;margin-right:6px;padding:0 14px 0 34px;color:#a9bccb;font-size:24px}' +
    '#tvb-bar .t:before{content:"";position:absolute;left:0;right:0;top:0;bottom:0;border-radius:12px 12px 0 0;background:#2e5068;transform:perspective(60px) rotateX(9deg);transform-origin:bottom}' +
    '#tvb-bar .t.now:before{background:#3f7389}#tvb-bar .t.secret:before{background:#3a3f4c}#tvb-bar .t.now{color:#fff}' +
    '#tvb-bar .t .n{position:relative;flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    '#tvb-bar .t .x{position:relative;padding:8px;border-radius:50%}#tvb-bar .t .x svg{width:22px;height:22px}#tvb-bar .plus{position:relative;margin:0 0 4px 8px;padding:9px;border-radius:50%;color:#dfe9f0}#tvb-bar .plus svg{width:26px;height:26px}' +
    '#tvb-bar .right{position:absolute;right:44px;top:6px;display:flex}#tvb-bar .s{position:relative;margin-left:14px;padding:8px;border-radius:50%;color:#fff}' +
    '#tvb-bar .tools{display:flex;align-items:center;height:80px;padding:0 44px;background:linear-gradient(#3f7389,#47808f);box-shadow:0 2px 10px rgba(0,0,0,.35)}' +
    '#tvb-bar .b{position:relative;display:flex;align-items:center;justify-content:center;width:58px;height:58px;margin-right:16px;border-radius:50%;background:#2d5668;color:#fff}' +
    '#tvb-bar .b i{position:absolute;right:-6px;top:-4px;min-width:26px;padding:0 6px;border-radius:13px;background:#fff;color:#24435a;font-size:18px;line-height:26px;text-align:center}#tvb-bar .b i:empty{display:none}' +
    '#tvb-bar .b.lit path{fill:#fff}#tvb-bar .b.lit svg{stroke:#fff}' +
    '#tvb-bar .url{position:relative;flex:1;height:60px;margin:0 22px 0 6px;border-radius:6px;background:#f2f6fa}#tvb-bar .mag{position:absolute;left:18px;top:13px;color:#33424d}' +
    '#tvb-bar .a{display:block;width:100%;height:60px;padding:0 70px;color:#1d2226;font-size:27px;text-align:center;overflow:hidden;text-overflow:ellipsis}#tvb-bar .a.in{text-align:left;-webkit-user-select:text}' +
    '#tvb-bar .pct{width:86px;margin-right:16px;color:#fff;font-size:25px;text-align:center}' +
    '#tvb-bar .load{display:none;position:absolute;left:0;top:131px;width:1920px;height:10px;overflow:hidden;background:#101c26;pointer-events:none;z-index:1}#tvb-bar.up .load{top:150px}#tvb-bar .load.in,#tvb-bar .load.out,#tvb-bar .load.end{display:block}' +
    '#tvb-bar .load i{position:absolute;left:0;top:0;width:1920px;height:10px;background:#ffc21a;transform-origin:0 0;transform:scaleX(1);will-change:transform}#tvb-bar .load b{position:absolute;left:0;top:0;width:360px;height:10px;background:linear-gradient(90deg,rgba(255,255,255,0),#fff,rgba(255,255,255,0));transform:translateX(-360px);will-change:transform}' +
    '#tvb-bar .load.out i{animation:tvb-out 20s cubic-bezier(.1,.7,.3,1) both}#tvb-bar .load.in i{animation:tvb-in 25s cubic-bezier(.1,.7,.3,1) both}#tvb-bar .load.in b,#tvb-bar .load.out b{animation:tvb-run 1.5s linear infinite}#tvb-bar .load.end{opacity:0;transition:opacity .25s .2s}' +
    '@keyframes tvb-out{from{transform:scaleX(.08)}to{transform:scaleX(.45)}}@keyframes tvb-in{from{transform:scaleX(.45)}to{transform:scaleX(.95)}}@keyframes tvb-run{from{transform:translateX(-360px)}to{transform:translateX(1920px)}}' +
    '#tvb-bar .on{outline:none}#tvb-bar .b.on,#tvb-bar .s.on,#tvb-bar .plus.on,#tvb-bar .x.on{background:#fff;color:#0878b4}#tvb-bar:not(.tvb-ms) .s.on,#tvb-bar:not(.tvb-ms) .plus.on,#tvb-bar:not(.tvb-ms) .x.on{box-shadow:0 0 0 3px #0878b4,0 0 0 6px #fff}#tvb-bar:not(.tvb-ms) .b.on{box-shadow:0 0 0 4px #0878b4,0 0 0 8px #fff;transform:scale(1.1);z-index:2}#tvb-bar .b.on.lit path{fill:#0878b4}#tvb-bar .b.on svg{stroke:#0878b4}#tvb-bar:not(.tvb-ms) .url.on{box-shadow:0 0 0 5px #0878b4,0 0 0 10px #fff}#tvb-bar.tvb-ms .t.on:before{background:#4d8499}#tvb-bar:not(.tvb-ms) .t.on{color:#14202a}#tvb-bar:not(.tvb-ms) .t.on:before{background:#fff;box-shadow:0 -6px 0 #0878b4 inset}' +
    '#tvb-bar .b.on:after,#tvb-bar .s.on:after,#tvb-bar .plus.on:after,#tvb-bar .x.on:after{content:attr(data-tip);position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:12px;padding:10px 20px;background:#0878b4;color:#fff;font-size:23px;line-height:1.3;white-space:nowrap;z-index:3}' +
    '#tvb-bar .s.on:after{left:auto;right:0;transform:none}#tvb-bar [data-tip=""]:after{display:none}' +
    '#tvb-bar .drop{position:absolute;right:44px;top:62px;width:380px;padding:18px 22px;background:#0e1d29;color:#fff;box-shadow:0 8px 30px rgba(0,0,0,.45);z-index:4}' +
    '#tvb-bar .m{display:flex;align-items:center;justify-content:space-between;height:70px;padding:0 24px;font-size:27px;color:#fff}#tvb-bar.tvb-ms .m.on{background:#2b4152}#tvb-bar:not(.tvb-ms) .m.on{background:#fff;color:#14202a;font-weight:bold;box-shadow:14px 0 0 #0878b4 inset,0 0 0 4px #0878b4}' +
    '#tvb-bar .m i{width:30px;height:30px;border-radius:50%;border:3px solid #8fa6b5}#tvb-bar .m i.yes{border-color:#38b6e3;background:#38b6e3}' +
    '#tvb-res{top:140px;height:940px;background:#f3f7fa;overflow:hidden}' +
    '#tvb-res .top{position:absolute;left:0;top:0;width:1920px;height:96px;background:#f3f7fa;z-index:2;text-align:center}' +
    '#tvb-res .t{display:inline-block;margin:20px 10px 0;padding:12px 44px;font-size:27px;color:#69737b}#tvb-res .t.now{color:#14202a;font-size:30px}#tvb-res:not(.tvb-ms) .t.f{background:#0878b4;color:#fff}' +
    '#tvb-res .list{position:absolute;left:0;top:96px;width:1920px;height:844px;padding:12px 200px 30px;overflow-y:auto}#tvb-res .list::-webkit-scrollbar{display:none}' +
    '#tvb-res .c{display:flex;align-items:center;width:1520px;min-height:146px;margin-bottom:20px;padding:22px 34px;background:#fff;box-shadow:0 1px 5px rgba(20,40,60,.18)}' +
    '#tvb-res .c .x{display:block;flex:1;min-width:0}#tvb-res .c .n{display:block;font-size:31px;line-height:1.25;color:#14202a;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    '#tvb-res .c .u{display:block;margin:4px 0 6px;font-size:23px;color:#1b7fa3;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    '#tvb-res .c .s{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:24px;line-height:1.35;color:#5d676f}' +
    '#tvb-res .w{display:block;width:1520px;margin:0 0 34px;font-size:30px;line-height:1.45;color:#14202a}' +
    '#tvb-res .c img{width:200px;height:112px;object-fit:cover;margin-left:30px}' +
    '#tvb-res:not(.tvb-ms) .f{box-shadow:0 0 0 7px #0878b4!important}#tvb-res:not(.tvb-ms) .c.f{background:#0878b4}#tvb-res:not(.tvb-ms) .c.f .n,#tvb-res:not(.tvb-ms) .c.f .u,#tvb-res:not(.tvb-ms) .c.f .s{color:#fff}#tvb-res.tvb-ms .on{background:#e1eff7}';
  // the dark look, only if it is chosen in the settings; what the frame is on stays as it is
  var DARK_CSS =
    '#tvb-bar .strip{background:#0c1217}#tvb-bar .t{color:#93a0a9}#tvb-bar .t:before{background:#18222a}#tvb-bar .t.now:before{background:#25323c}#tvb-bar .t.secret:before{background:#2b2733}#tvb-bar.tvb-ms .t.on:before{background:#34444f}' +
    '#tvb-bar .tools{background:#25323c;box-shadow:0 2px 10px rgba(0,0,0,.5)}#tvb-bar .b{background:#364753}#tvb-bar .b,#tvb-bar .s,#tvb-bar .pct,#tvb-bar .t.now{color:#dfe5e9}#tvb-bar .b i{background:#c5d0d7;color:#16202a}' +
    '#tvb-bar .url{background:#141c22}#tvb-bar .mag{color:#93a0a9}#tvb-bar .a{color:#dfe5e9}#tvb-bar .drop{background:#0c1217;box-shadow:0 0 0 1px #33434f,0 8px 30px rgba(0,0,0,.6)}' +
    '#tvb-scroll{background:rgba(17,24,30,.6)}#tvb-scroll .thumb{background:#5b7482;box-shadow:0 0 0 1px rgba(0,0,0,.4)}#tvb-scroll .a:after{border-bottom-color:#8fa3af}#tvb-scroll .z:after{border-top-color:#8fa3af}' +
    '#tvb-res,#tvb-res .top{background:#11181e}#tvb-res .t{color:#93a0a9}#tvb-res .t.now{color:#eef2f4}#tvb-res .c{background:#1d272f;box-shadow:0 1px 5px rgba(0,0,0,.4)}#tvb-res .c .n,#tvb-res .w{color:#eef2f4}#tvb-res .c .u{color:#6fb4cf}#tvb-res .c .s{color:#a9b5bd}#tvb-res.tvb-ms .on{background:#2a3944}';
  var FULL_CSS = // also in the frames of players
    'html.tvb-theater,html.tvb-theater body{overflow:hidden!important}html [data-tvb-under]:not(#tvb-a):not(#tvb-b){visibility:hidden!important;opacity:0!important;pointer-events:none!important}' +
    'html [data-tvb-under]:not(#tvb-a) *,html [data-tvb-under]:not(#tvb-a){animation-play-state:paused!important}' +
    'html [data-tvb-around]:not(#tvb-a):not(#tvb-b){z-index:2147483646!important;transform:none!important;perspective:none!important;filter:none!important;clip-path:none!important;contain:none!important;will-change:auto!important;opacity:1!important;border-radius:0!important}';

  function addStyle(css, id) {
    var root = document.documentElement;
    if (!root) return false;
    if (id && document.getElementById(id)) return true;
    var s = document.createElement('style');
    if (id) s.id = id; s.__tv = 1; // nothing for layout.js
    s.textContent = css;
    (document.head || root).appendChild(s);
    return true;
  }

  function onRoot(fn) {
    if (document.documentElement) { fn(); return; }
    var mo = new MutationObserver(function () {
      if (document.documentElement) { mo.disconnect(); fn(); }
    });
    mo.observe(document, { childList: true });
  }
  function onReady(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  // Remove ad iframes/scripts that arrive through innerHTML or the parser.
  // The engine keeps the lists of frames and scripts by itself: each one is asked about once, whatever else comes into the page.
  var framesIn = document.getElementsByTagName('iframe'), scriptsIn = document.getElementsByTagName('script');
  function sweep_(l, what) {
    for (var i = l.length - 1, e, u; i >= 0; i--) { e = l[i]; u = e.getAttribute('src'); if (!u || e.__tvs === u) continue; e.__tvs = u; if (urlBlocked(u)) { e.remove(); report(what); } }
  }
  // Pictures marked loading="lazy" are fetched by newer engines when they come near the screen. This one does not know the mark and
  // fetches all posters of a page at once, so they are kept back here. The first 24 go through: they are in sight or soon will be.
  // The address waits in an attribute, where it is still there when a slider copies its slides.
  var imgsIn = document.images, imgsN = 0, lazyN = 0, kept_ = [], nearO = null, WAIT = 'data-tvb-src', imgSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  var holds_ = isTop && !asIs && !onHome && !('loading' in HTMLImageElement.prototype) && window.IntersectionObserver && imgSrc && SET.fixes !== false && lsGet('tvfix-off') !== '1';
  function keepBack() {
    if (!holds_ || imgsIn.length === imgsN) return; imgsN = imgsIn.length;
    for (var i = 0, e, u; i < imgsN; i++) {
      e = imgsIn[i]; if (e.__tvz) continue; e.__tvz = 1; u = e.getAttribute('src');
      if (!e.hasAttribute(WAIT)) { if (!u || !/^lazy$/i.test(e.getAttribute('loading')) || /^(data|blob):/i.test(u) || e.parentNode && e.parentNode.tagName === 'PICTURE' || e.naturalWidth || ++lazyN <= 24) continue; e.setAttribute(WAIT, u); if (e.hasAttribute('srcset')) { e.setAttribute(WAIT + 'set', e.getAttribute('srcset')); e.removeAttribute('srcset'); } e.removeAttribute('src'); }
      kept_.push(e); src_(e); if (!nearO) nearO = new IntersectionObserver(near_, { rootMargin: '150% 0px' }); nearO.observe(e);
    }
  }
  function src_(e) { // a script of the page that asks for the address gets it
    Object.defineProperty(e, 'src', { configurable: true, enumerable: true, get: function () { var a = document.createElement('a'); if (e.hasAttribute('src')) return imgSrc.get.call(e); a.href = e.getAttribute(WAIT) || ''; return a.href; }, set: function (v) { e.setAttribute('src', v); letGo_(e); } });
  }
  function letGo_(e) {
    var i = kept_.indexOf(e), u = e.getAttribute(WAIT), s = e.getAttribute(WAIT + 'set'); if (i >= 0) kept_.splice(i, 1); nearO.unobserve(e); delete e.src; e.removeAttribute(WAIT); e.removeAttribute(WAIT + 'set');
    if (u && !e.hasAttribute('src')) { if (s) e.setAttribute('srcset', s); e.setAttribute('src', u); if (goneHosts[hostOf(e.src)]) follow(e); } // has one: the page gave it another picture meanwhile
  }
  // One of them comes near: with it go all at that height, also those further along in a slider or below in a box that scrolls by itself
  function near_() { var h = window.innerHeight; kept_.slice().forEach(function (e) { var r = e.getClientRects()[0]; if (r && r.top < h * 2.5 && r.bottom > -h * 1.5) letGo_(e); }); }
  if (!disabled) onRoot(function () { addStyle(HIDE_CSS, 'tvb-hide'); });
  if (!disabled || holds_) new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) if (muts[i].addedNodes.length) { if (!disabled) { sweep_(framesIn, 'ad frame'); sweep_(scriptsIn, 'ad script'); } keepBack(); return; }
  }).observe(document, { childList: true, subtree: true });

  // ---------------------------------------------------------------- pointer emulation
  function isOurs(el) { return el && el.id && el.id.indexOf('tvb-') === 0 || (el && el.closest && el.closest('#tvb-bar,#tvb-res,#tvb-scroll,#tvb-play')); }

  function zOf(el) {
    var z = 0;
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var v = parseInt(getComputedStyle(n).zIndex, 10);
      if (v > z) z = v;
    }
    return z;
  }
  function fixedChain(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      if (getComputedStyle(n).position === 'fixed') return true;
    }
    return false;
  }
  // An invisible layer stretched over the page to steal the first click.
  function isClickjack(el) {
    if (disabled || el === document.body || el === document.documentElement) return false;
    var tag = el.tagName;
    if (tag === 'IFRAME') return urlBlocked(el.src);
    if (tag === 'VIDEO' || tag === 'CANVAS' || tag === 'IMG') return false;
    if (!covers(el, 0.5)) return false;
    var a = el.closest('a[href]');
    if (a) {
      var p = parse(a.href);
      if (isWeb(p) && siteOf(p.hostname) !== topSite) return true;
    }
    var empty = [el, el.shadowRoot].every(function (r) { return !r || (r.textContent || '').trim().length < 3 && !r.querySelector('video,img,svg,canvas,iframe,button,input,select'); }); // (players keep their film in a shadow tree)
    if (!empty || el === theaterEl) return false;
    var z = zOf(el);
    return (z >= 1000 && fixedChain(el)) || z >= 100000 || +getComputedStyle(el).opacity < 0.05;
  }
  function targetAt(x, y, sweep, top_) { // top_: what lies there, if that is known already
    if (!sweep) { if (top_ === undefined) top_ = document.elementFromPoint(x, y); if (!top_ || !isOurs(top_)) return top_; }
    var els = document.elementsFromPoint(x, y);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (isOurs(el)) continue;
      if (sweep && isClickjack(el)) {
        // Detach the whole overlay layer, not just the innermost box.
        var root = el;
        while (root.parentElement && root.parentElement !== document.body &&
               root.parentElement.children.length === 1 && covers(root.parentElement, 0.5)) {
          root = root.parentElement;
        }
        root.remove();
        report('click overlay');
        continue;
      }
      return el;
    }
    return null;
  }
  function frameOffset(el) {
    var r = el.getBoundingClientRect();
    var cs = getComputedStyle(el);
    return {
      x: r.left + el.clientLeft + (parseFloat(cs.paddingLeft) || 0),
      y: r.top + el.clientTop + (parseFloat(cs.paddingTop) || 0)
    };
  }
  function isFrameEl(el) { return el && (el.tagName === 'IFRAME' || el.tagName === 'FRAME'); }
  function forward(el, type, x, y, extra) {
    var o = frameOffset(el);
    var msg = { tvb: type, x: x - o.x, y: y - o.y };
    if (extra) for (var k in extra) msg[k] = extra[k];
    try { el.contentWindow.postMessage(msg, '*'); } catch (e) {}
  }

  function fire(el, type, x, y) {
    var down = type === 'pointerdown' || type === 'mousedown';
    var opts = {
      bubbles: type.indexOf('enter') < 0 && type.indexOf('leave') < 0, cancelable: true, composed: true,
      view: window, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: down ? 1 : 0,
      pointerId: 1, pointerType: 'mouse', isPrimary: true
    };
    var ev;
    if (type.indexOf('pointer') === 0 && window.PointerEvent) ev = new PointerEvent(type, opts);
    else ev = new MouseEvent(type, opts);
    return origDispatch.call(el, ev);
  }
  function isEditable(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName !== 'INPUT') return false;
    return /^(text|search|email|url|password|number|tel|)$/i.test(el.type || '');
  }

  var hoverEl = null;
  // the pointer is an arrow, a hand where something can be pressed, a line where text can be typed
  var shape = function (k) { if (k !== shaped) { shaped = k; window.top.postMessage({ tvb: 'shape', k: k }, '*'); } }, shaped = null;
  function moveAt(x, y, top_) {
    if (top_ === undefined) top_ = document.elementFromPoint(x, y);
    if (overFilm(x, y, top_)) { shape(pl.hot ? 'hand' : ''); hoverEl = null; return; }
    var el = targetAt(x, y, false, top_);
    if (!el) return;
    if (isFrameEl(el)) { // it says itself what is under the pointer
      var fresh = hoverEl !== el; if (fresh && hoverEl) { fire(hoverEl, 'pointerout', x, y); fire(hoverEl, 'mouseout', x, y); } hoverEl = el; forward(el, 'move', x, y, fresh ? { fresh: true } : null); return;
    }
    if (el !== hoverEl) {
      shape(isEditable(el) ? 'text' : getComputedStyle(el).cursor === 'pointer' || el.closest && el.closest('a[href],area[href],button,select,summary,label,input,[role="button"],[onclick]') ? 'hand' : '');
      if (hoverEl) { fire(hoverEl, 'pointerout', x, y); fire(hoverEl, 'mouseout', x, y); }
      fire(el, 'pointerover', x, y); fire(el, 'mouseover', x, y);
      hoverEl = el;
    }
    fire(el, 'pointermove', x, y); fire(el, 'mousemove', x, y);
  }
  function clickAt(x, y) {
    if (playAt(x, y, true)) return;
    if (theaterEl && theaterEl.tagName === 'VIDEO') { // the film alone on the screen: OK stops it and goes on, also where the site did not see to it
      var film_ = theaterEl, was = film_.paused; setTimeout(function () { if (theaterEl === film_ && film_.paused === was) mediaAction('toggle'); playShow(); }, 350);
    }
    var el = targetAt(x, y, true);
    if (!el) return;
    if (theaterEl && theaterEl.shadowRoot && (theaterEl.contains(el) || theaterEl.shadowRoot.contains(el))) { mediaAction('toggle'); playShow(); return; } // a film in a shadow tree: some sites end it at a click, so the page does not get this one
    if (isFrameEl(el)) { forward(el, 'click', x, y); return; }
    clicked = performance.now(); pressedEl = el; if (isTop) pressed(window); else window.top.postMessage({ tvb: 'pressed' }, '*');
    fire(el, 'pointerdown', x, y);
    fire(el, 'mousedown', x, y);
    if (isEditable(el)) { el.focus(); }
    fire(el, 'pointerup', x, y);
    fire(el, 'mouseup', x, y);
    var notCancelled = fire(el, 'click', x, y);
    if (el.tagName === 'SELECT' && el.options.length) {
      el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (el.tagName === 'VIDEO' && el.controls && notCancelled) {
      if (el.paused) playVideo(el); else el.pause();
    }
  }
  function scrollable(el) {
    for (var n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      var cs = getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX) &&
          (n.scrollHeight > n.clientHeight + 2 || n.scrollWidth > n.clientWidth + 2)) return n;
    }
    return null;
  }
  var held_ = { t: -1e9 };
  function scrollAt(x, y, dx, dy) {
    if (isTop && resEl) { res.list.scrollTop += dy; return; }
    var t = performance.now(), h = held_; if (t - h.t > 250 || Math.abs(h.x - x) + Math.abs(h.y - y) > 40) { h = held_ = { t: t, x: x, y: y, el: targetAt(x, y, false) }; h.s = h.el && !isFrameEl(h.el) ? scrollable(h.el) : null; }
    var el = h.el, s = h.s; if (isFrameEl(el)) { forward(el, 'scroll', x, y, { dx: dx, dy: dy }); return; }
    if (s) s.scrollBy(dx, dy); else window.scrollBy(dx, dy);
  }

  // ---------------------------------------------------------------- video
  function playVideo(v) {
    if (v.networkState === 0 || v.networkState === 3) { // nothing loaded yet: the site waits for a click on its own button
      var r = v.getBoundingClientRect(); clickAt(r.left + r.width / 2, r.top + r.height / 2); return;
    } try { var p = v.play(); if (p && p.catch) p.catch(noop); } catch (e) {} }
  // Has any script made a shadow tree? Only then are they searched, which means going through the whole page
  var shadows = document.getElementsByTagName('*').length > 5;
  if (!asIs) ['attachShadow', 'createShadowRoot'].forEach(function (n) { var was = Element.prototype[n]; if (was) Element.prototype[n] = function () { shadows = true; return was.apply(this, arguments); }; });
  function largestVideo() {
    var vids = [].slice.call(document.getElementsByTagName('video'));
    if (!vids.length && shadows) (function inside(root) { // players that keep the video in a shadow tree
      [].forEach.call(root.querySelectorAll('*'), function (e) { if (e.shadowRoot) { vids.push.apply(vids, e.shadowRoot.querySelectorAll('video')); inside(e.shadowRoot); } });
    })(document);
    var best = null, bestA = 200 * 120;
    for (var i = 0; i < vids.length; i++) {
      var r = vids[i].getBoundingClientRect();
      var a = r.width * r.height;
      if (a > bestA) { best = vids[i]; bestA = a; }
    }
    return best;
  }
  function mediaAction(a) {
    var v = largestVideo();
    if (!v) return; moved_();
    if (a === 'toggle') { if (v.paused) playVideo(v); else v.pause(); }
    else if (a === 'play') playVideo(v);
    else if (a === 'pause' || a === 'stop') v.pause();
    else if (a === 'ff') v.currentTime = Math.min(v.duration || 1e9, v.currentTime + 10);
    else if (a === 'rw') v.currentTime = Math.max(0, v.currentTime - 10);
  }

  var theaterEl = null, theaterStyle = null;
  var THEATER = ';position:fixed!important;left:0!important;top:0!important;right:auto!important;' +
    'bottom:auto!important;width:100vw!important;height:100vh!important;max-width:none!important;' +
    'max-height:none!important;min-width:0!important;min-height:0!important;margin:0!important;' +
    'padding:0!important;border:0!important;transform:none!important;z-index:2147483646!important;' +
    'background:#000!important;object-fit:contain!important;visibility:visible!important;opacity:1!important';
  function theaterOn(el) {
    for (var top_; el.getRootNode && (top_ = el.getRootNode()) !== document && top_.host;) el = top_.host; // a film in a shadow tree: the element that holds the tree
    if (theaterEl === el) return;
    theaterOff(); addStyle(FULL_CSS, 'tvb-full');
    theaterEl = el;
    theaterStyle = el.getAttribute('style');
    origSetAttr.call(el, 'style', (theaterStyle || '') + THEATER);
    document.documentElement.classList.add('tvb-theater');
    aloneN = 0; alone(); clearInterval(aloneT); aloneT = setInterval(alone, 500); if (!aloneO) aloneO = new MutationObserver(alone);
    for (var p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) aloneO.observe(p, { childList: true });
  }
  // Nothing beside the film may cover it, and nothing around it may shift or clip it. Marked with attributes and looked after
  // while the film is on: sites draw their header again when the size changes, which wipes a class, or add a strip later.
  var aloneT = 0, aloneO = null, aloneN = 0;
  function mark_(e, k) { if (!e.hasAttribute(k)) origSetAttr.call(e, k, ''); }
  function alone() {
    var el = theaterEl; if (!el) return; if (!document.documentElement.contains(el)) { theaterOff(); if (isTop) { theaterActive = false; fills(); } return; }
    if (el.style.position !== 'fixed' || el.style.width !== '100vw') origSetAttr.call(el, 'style', (el.getAttribute('style') || '') + THEATER);
    document.documentElement.classList.add('tvb-theater');
    for (var p = el, up; (up = p.parentElement) && p !== document.body; p = up) {
      [].forEach.call(up.children, function (c) { if (c !== p && !isOurs(c)) mark_(c, 'data-tvb-under'); });
      if (up !== document.documentElement) mark_(up, 'data-tvb-around');
    }
    if (++aloneN > 8 && aloneN % 4) return; // now and then is enough later on
    [0.04, 0.5, 0.96].forEach(function (x) { [0.02, 0.1, 0.5, 0.9, 0.98].forEach(function (y) { // whatever still lies on it
      var e = document.elementFromPoint(x * innerWidth, y * innerHeight); if (!e || isOurs(e) || e.contains(el) || el.contains(e)) return;
      while (e.parentElement && !e.parentElement.contains(el)) e = e.parentElement; if (e !== document.head) mark_(e, 'data-tvb-under');
    }); });
  }
  function theaterOff() {
    if (!theaterEl) return;
    if (theaterStyle === null) theaterEl.removeAttribute('style');
    else origSetAttr.call(theaterEl, 'style', theaterStyle);
    theaterEl = null; setTimeout(resized, 50);
    document.documentElement.classList.remove('tvb-theater');
    clearInterval(aloneT); if (aloneO) aloneO.disconnect(); ['data-tvb-under', 'data-tvb-around'].forEach(function (k) { [].forEach.call(document.querySelectorAll('[' + k + ']'), function (c) { c.removeAttribute(k); }); });
  }

  /*PLAYER*/

  // ---------------------------------------------------------------- frame messaging
  function broadcast(msg) {
    for (var i = 0; i < window.frames.length; i++) {
      try { window.frames[i].postMessage(msg, '*'); } catch (e) {}
    }
  }
  function isDescendant(win) {
    var stack = [window];
    var seen = 0;
    while (stack.length && seen < 500) {
      var w = stack.pop();
      seen++;
      try {
        for (var i = 0; i < w.frames.length; i++) {
          if (w.frames[i] === win) return true;
          stack.push(w.frames[i]);
        }
      } catch (e) {}
    }
    return false;
  }
  function frameElFor(win) {
    var list = document.querySelectorAll('iframe,frame');
    for (var i = 0; i < list.length; i++) if (list[i].contentWindow === win) return list[i];
    return null;
  }

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || typeof d !== 'object' || typeof d.tvb !== 'string') return;
    var fromParent = e.source === window.parent && !isTop;
    switch (d.tvb) {
      case 'key':
        if (isTop && isDescendant(e.source)) {
          if (d.up) { if (d.code === KEY.ENTER) enterUp(e.source); else letGo(d.code); } else handleKey(d.code, d.repeat, e.source);
        }
        break;
      case 'blocked':
        if (isTop && isDescendant(e.source)) noteBlocked(d.what);
        break;
      case 'hello':
        if (isTop && isDescendant(e.source)) {
          try { e.source.postMessage({ tvb: 'state', cursor: cursorOn, off: disabled }, '*'); } catch (x) {}
        }
        break;
      case 'state':
        if (fromParent) {
          cursorOn = !!d.cursor;
          if (d.off) disabled = true;
          broadcast(d);
        }
        break;
      case 'click': if (fromParent) clickAt(d.x, d.y); break;
      case 'move': if (fromParent) { if (d.fresh) { hoverEl = shaped = null; } moveAt(d.x, d.y); } break;
      case 'shape': if (isTop && isFrameEl(hoverEl) && isDescendant(e.source)) shape(/^(hand|text)$/.test(d.k) ? d.k : ''); break;
      case 'scroll': if (fromParent) scrollAt(d.x, d.y, d.dx, d.dy); break;
      case 'media':
        if (fromParent) { mediaAction(d.a); broadcast(d); }
        break;
      case 'theaterQuery':
        if (!fromParent) break;
        var v = largestVideo();
        if (v) { fillFilm(v); window.parent.postMessage({ tvb: 'theaterUp' }, '*'); }
        else broadcast(d);
        break;
      case 'theaterUp':
        var fe = frameElFor(e.source);
        if (fe) {
          theaterOn(fe);
          if (!isTop) window.parent.postMessage({ tvb: 'theaterUp' }, '*');
          else { theaterActive = true; fills(); }
        }
        break;
      case 'flat': var fl = frameElFor(e.source); if (fl) { flat(fl); if (!isTop) window.parent.postMessage({ tvb: 'flat' }, '*'); } break;
      case 'mouse': if (isTop && !mouse && isDescendant(e.source) && Date.now() - movedAt > 700) { byMouse(true); overBar(); } break; // a real mouse inside a frame
      case 'grewBy': if (!isTop && e.source === window.top) growEl = pressedEl; break;
      case 'pressAgain': if (!isTop && e.source === window.top) pressAgain(); break;
      case 'pressed': if (isTop && isDescendant(e.source)) pressed(e.source); break;
      case 'unfill': if (isTop && isDescendant(e.source) && (theaterActive || document.webkitFullscreenElement)) toggleTheater(); break;
      case 'theaterOff':
        if (fromParent) { theaterOff(); broadcast(d); }
        break;
    }
  });

  // ---------------------------------------------------------------- keys
  var KEY = {
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 10009,
    RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406,
    PLAYPAUSE: 10252, PLAY: 415, PAUSE: 19, STOP: 413, FF: 417, RW: 412,
    CHUP: 427, CHDOWN: 428,
    DONE: 65376, CANCEL: 65385  // Samsung on-screen keyboard
  };
  var ALWAYS = {};
  [KEY.RED, KEY.GREEN, KEY.YELLOW, KEY.BLUE, KEY.PLAYPAUSE, KEY.PLAY, KEY.PAUSE, KEY.STOP,
   KEY.FF, KEY.RW, KEY.CHUP, KEY.CHDOWN].forEach(function (k) { ALWAYS[k] = 1; });
  var ARROWS = {};
  ARROWS[KEY.LEFT] = 1; ARROWS[KEY.UP] = 1; ARROWS[KEY.RIGHT] = 1; ARROWS[KEY.DOWN] = 1;

  // A plain Enter press handed back to the page (cursor off, short OK press).
  // Marked so our own listeners ignore it.
  function synthEnter() {
    var el = document.activeElement || document.body;
    var go = true;
    ['keydown', 'keypress', 'keyup'].forEach(function (type) {
      var ev = new KeyboardEvent(type, { bubbles: true, cancelable: true, key: 'Enter', code: 'Enter' });
      Object.defineProperty(ev, 'keyCode', { get: function () { return 13; } });
      Object.defineProperty(ev, 'which', { get: function () { return 13; } });
      ev.__tvbSynth = true;
      if (!origDispatch.call(el, ev) && type !== 'keyup') go = false;
    });
    if (go && el !== document.body && /^(A|BUTTON|SUMMARY)$/.test(el.tagName)) el.click();
    return go;
  }
  window.addEventListener('message', function (e) {
    if (e.data && e.data.tvb === 'enter' && e.source === window.top) synthEnter();
  });

  // The TV keyboard's Done key is not Enter, so site search boxes never see a submit.
  window.addEventListener('keydown', function (e) {
    if (e.keyCode !== KEY.DONE && e.keyCode !== KEY.CANCEL) return;
    var el = document.activeElement;
    if (!isEditable(el) || (el.closest && el.closest('#tvb-bar'))) return;
    if (e.keyCode === KEY.CANCEL) { el.blur(); return; }
    if (el.tagName === 'TEXTAREA' || el.isContentEditable) { el.blur(); return; } // a text of several lines: Done only puts the keyboard away
    var form = el.form; if (!synthEnter() || !form || !document.documentElement.contains(form)) return; // the page has seen to it
    // as Enter does it in any browser: the form's first button is pressed; without one the page is asked, then the form goes
    var b = [].filter.call(form.elements, function (x) { return /^(submit|image)$/.test(x.type); })[0]; if (b) { if (!b.disabled) b.click(); return; }
    if (!form.noValidate && !form.checkValidity()) { if (form.reportValidity) form.reportValidity(); return; }
    if (origDispatch.call(form, new Event('submit', { bubbles: true, cancelable: true }))) HTMLFormElement.prototype.submit.call(form);
  }, true);

  if (!isTop) {
    // Keys pressed while an iframe has focus go up to the top page, which owns the cursor.
    var swallowUp = {};
    window.addEventListener('keydown', function (e) {
      if (e.__tvbSynth) return;
      var k = e.keyCode;
      var editing = isEditable(document.activeElement);
      var send = ALWAYS[k] || (!editing && (k === KEY.ENTER || k === KEY.BACK || (cursorOn && ARROWS[k])));
      if (!send) return;
      e.preventDefault(); e.stopImmediatePropagation();
      swallowUp[k] = 1;
      try { window.top.postMessage({ tvb: 'key', code: k, repeat: e.repeat }, '*'); } catch (x) {}
    }, true);
    window.addEventListener('keyup', function (e) {
      if (e.__tvbSynth || !swallowUp[e.keyCode]) return;
      delete swallowUp[e.keyCode];
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.keyCode === KEY.ENTER || ARROWS[e.keyCode]) {
        try { window.top.postMessage({ tvb: 'key', code: e.keyCode, up: true }, '*'); } catch (x) {}
      }
    }, true);
    try { window.top.postMessage({ tvb: 'hello' }, '*'); } catch (e) {}
    return;
  }

  // ======================================================================
  // Everything below runs in the top page only.
  // ======================================================================
  var cur = { x: 0, y: 0, el: null, kind: '', own: null, press: 0, speed: 0, lastKey: 0, lastCode: 0 };
  var toastEl = null, toastTimer = 0, blockedCount = 0;
  var theaterActive = false;
  window.__tvb.cursor = cur;

  function toast(text, ms) {
    if (!toastEl) {
      if (!document.body) return;
      toastEl = document.createElement('div');
      toastEl.id = 'tvb-toast';
      place(toastEl);
    }
    toastEl.textContent = text;
    toastEl.className = 'show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.className = ''; }, ms || 1600);
  }
  function noteBlocked(what) {
    blockedCount++; counted();
  }
  window.__tvb.noteBlocked = noteBlocked;

  // Same-frame reports come straight here instead of via postMessage.
  report = function (what) {
    var now = Date.now();
    if (now - lastReport < 300) return;
    lastReport = now;
    noteBlocked(what);
  };

  var filled = false; // a video covers the screen
  // A real mouse at the TV has a pointer of its own: the app's one goes away until an arrow key moves it, from the same place
  var mouse = false, seenAt = '';
  window.addEventListener('mousemove', function (e) {
    var at = e.screenX + ',' + e.screenY; if (!isTop || !e.isTrusted || at === seenAt) return; var first = !seenAt; seenAt = at; if (first) return; // a page that opens below a resting mouse
    cur.x = e.clientX; cur.y = e.clientY; byMouse(true); if (up && cur.y < 6 || !up && SET.hide) peek(); overBar();
  }, true);
  // The mouse only points: what lies under it gets a light mark and nothing is chosen by that. The frame of the remote control goes
  // away, and comes back with the next arrow key where the mouse was, or where the frame stood last.
  var was = null;
  function byMouse(on) {
    if (on && barOn && !dropEl && !typing()) barOn = false;
    if (mouse !== on) { mouse = on; [barEl, resEl, onHome && document.documentElement].forEach(function (e) { if (e) e.classList.toggle('tvb-ms', on); }); } else if (!on) return;
    drawCursor();
  }
  function wake() { // true: the key was used up by showing the frame
    var h = sel || (was && document.documentElement.contains(was) ? was : null); if (SET.remote === 'pointer' && cursorOn) return false;
    if (dropEl) { if (!onHome) barOn = true; if (!h || !dropEl.contains(h)) h = dropEl.firstChild; }
    else if (!onHome) { if (resEl || cur.y >= edge()) return false; barOn = true; if (!h || !barEl.contains(h)) h = barEl.querySelector('.url'); }
    if (!h) return false; choose(null); choose(h); drawCursor(); return true;
  }
  function drawCursor() {
    if (!cur.el) return;
    cur.el.style.transform = 'translate(' + Math.round(cur.x) + 'px,' + Math.round(cur.y) + 'px) scale(' + scale() * 1.2 + ')';
    var c = (cursorOn && !barOn && !mouse ? '' : 'off ') + (cur.own === null ? cur.kind : cur.own) + (cur.press ? ' press' : ''); if (cur.el.className !== c) cur.el.className = c;
    clearTimeout(cur.idle); if (filled) cur.idle = setTimeout(function () { if (filled) cur.el.className = 'off'; }, 3000); // not in the way of a film
  }
  function setCursor(on) {
    cursorOn = on;
    drawCursor();
    broadcast({ tvb: 'state', cursor: cursorOn, off: disabled });
    toast(on ? __T('Cursor on: arrows move, OK clicks') : __T('Cursor off: arrows go to the page'));
  }

  // An arrow key moves the pointer a small step at once; held, it glides and gets faster, like a mouse.
  var glide = { on: {}, raf: 0, since: 0, last: 0, felt: 0 }, DIR = {}; DIR[KEY.LEFT] = [-1, 0]; DIR[KEY.RIGHT] = [1, 0]; DIR[KEY.UP] = [0, -1]; DIR[KEY.DOWN] = [0, 1];
  function pace() { return W() / 1920 * ({ slow: 0.6, fast: 1.6 }[SET.cursor] || 1); }
  function moveCursor(code) {
    var now = performance.now(), g = glide, k = g.on[code]; byMouse(false); movedAt = Date.now(); if (k) { k.seen = now; k.again = true; return; }
    g.on[code] = { seen: now, again: false }; if (code === KEY.UP && atBar()) { if (!below()) { enterBar(); return; } g.on[code].tap = now; } else shift(DIR[code][0] * 10 * pace(), DIR[code][1] * 10 * pace(), now);
    if (!g.raf) { g.since = g.last = now; g.raf = requestAnimationFrame(onward); }
  }
  function letGo(code) { var k = glide.on[code]; delete glide.on[code]; if (code === KEY.UP) entered = 0; if (k && k.tap && performance.now() - k.tap < 350 && !k.again) enterBar(); }
  // Below the bar the pointer stops. Up pressed once more there leads into the bar, where the frame takes over; held, it scrolls the page.
  var entered = 0;
  function edge() { return SET.remote !== 'pointer' && !onHome && !resEl && !up && !filled && barEl ? TALL * scale() : 0; }
  function atBar() { var e = edge(); return e > 0 && cur.y <= e + 3; }
  function below() { var d = document.scrollingElement || document.documentElement; return d.scrollTop > 2; }
  function enterBar() {
    var best = null, least = 1e9; [].forEach.call(barEl.querySelectorAll('.fo'), function (e) { var r = e.getBoundingClientRect(), far = Math.max(0, edge() - r.bottom) * 3 + Math.max(0, r.left - cur.x, cur.x - r.right); if (r.width && far < least) { least = far; best = e; } });
    glide.on = {}; entered = Date.now() + 300; openBar(); if (best) choose(best);
  }
  function onward(now) {
    var g = glide, dx = 0, dy = 0, any = false, c, k, v, long = now - g.since - 160, before = g.last;
    for (c in g.on) { k = g.on[c]; if (now - k.seen > (k.again ? 400 : 1000)) { delete g.on[c]; continue; } any = true; dx += DIR[c][0]; dy += DIR[c][1]; } // a key whose release got lost
    if (!any) { g.raf = 0; feel(); return; }
    v = Math.min(1500, 320 + long) * pace() * Math.min(50, now - g.last) / 1000; g.last = now; if (long > 0 && (dx || dy)) shift(dx * v, dy * v, now);
    if (now - g.since > 400 && now - before > 0) { pics.n++; pics.ms += now - before; if (now - before > 100) pics.stuck++; }
    g.raf = requestAnimationFrame(onward);
  }
  var pics = { n: 0, ms: 0, stuck: 0 }; // how smoothly the pointer runs, for tellSpeed()
  function shift(dx, dy, now) {
    if (grab !== null) { if (dx) grab = null; else { cur.y = Math.max(high(), Math.min(H() - 4, cur.y + dy)); rollTo(cur.y, grab); drawCursor(); return; } }
    var nx = cur.x + dx, ny = cur.y + dy, maxX = W() - 4, maxY = H() - 4, minY = edge(); if (cur.y < minY) minY = 0;
    // Pushing against an edge scrolls whatever is under the pointer.
    var sx = nx < 0 ? nx : nx > maxX ? nx - maxX : 0, sy = ny < minY ? ny - minY : ny > maxY ? ny - maxY : 0;
    cur.x = Math.max(0, Math.min(maxX, nx)); cur.y = Math.max(minY, Math.min(maxY, ny)); if (sx || sy) scrollAt(cur.x, cur.y, sx * 1.4, sy * 1.4);
    drawCursor(); if (now - glide.felt > gapF) { glide.felt = now; feel(); }
  }
  // tells the page and the bar where the pointer is
  // (as often as the TV can answer without the pointer getting stuck: never more than about a sixth of the time)
  var gapF = 60; function feel() { var t = performance.now(), e = document.elementFromPoint(cur.x + 1, cur.y + 1); if (!onHome) moveAt(cur.x + 1, cur.y + 1, e); if (up || SET.hide) peek(); if (from && cur.y > TALL * scale()) from = null; overBar(e); gapF = Math.max(60, Math.min(300, (performance.now() - t) * 6)); }
  // the thing of the app's own (bar, menu, start page, results) that OK would press
  function under(t) {
    if (!t) t = document.elementFromPoint(cur.x + 1, cur.y + 1); if (!t || !onHome && !isOurs(t) || pl.box && pl.box.contains(t)) return null;
    while (t && t.nodeType === 1 && !t.__go) t = t.parentNode; return t && t.__go ? t : null;
  }
  function overBar(t) {
    if (t === undefined) t = document.elementFromPoint(cur.x + 1, cur.y + 1); var mine_ = t && under(t), k = mine_ || grab !== null ? 'hand' : t && (onHome || isOurs(t)) && !(pl.box && pl.box.contains(t)) ? '' : null; if (k !== cur.own) { cur.own = k; drawCursor(); } choose(mine_); if (scr) scr.classList.toggle('held', grab !== null || !mouse && !!t && scr.contains(t)); }
  var grab = null; // the scrollbar's handle taken with OK: up and down pull it, OK or any other way lets go
  var movedAt = 0, from = null; // where the pointer was before OK was held
  function jump(e) { var r = e.getBoundingClientRect(), z = barEl.contains(e) ? scale() : 1; byMouse(false); cur.x = (r.left + r.width / 2) * z; cur.y = (r.top + r.height / 2) * z; drawCursor(); overBar(); }

  function goTo(text) {
    text = (text || '').trim();
    if (!text) return;
    var url;
    var site_ = /^([^\s\/?#:]+)(:\d+)?([\/?#]\S*)?$/.exec(text), guess = false;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) url = text;
    else if (site_ && /^\d{1,3}(\.\d{1,3}){3}$/.test(site_[1])) url = 'http://' + text; // a device at home
    else if (site_ && /\.([a-z\u0080-\uffff]{2,}|xn--[a-z0-9-]+)$/i.test(site_[1])) { url = 'https://' + text; guess = true; } // "3.14" is something to search for
    else url = 'https://www.google.com/search?q=' + encodeURIComponent(text);
    visit(url, guess);
  }
  // An address of the app's own (typed, or a card of the start page) is opened by the service, as the address bar of any browser
  // does it: one request, under the right name, and the site is not told which page was open before.
  function visit(url, guess) { if (/^https?:/i.test(url)) tell({ go: url, guess: guess === true }); else location.href = url; }
  window.__tvb.go = visit;

  /*BAR*/
  // ---- Google's results as a list for the remote control
  var res = { items: [], at: 0, input: null }, isGoogle = /^www\.google\.[a-z.]+$/.test(location.hostname);
  // Google turns down a search now and then (an error such as 403, or a check for robots): say so in place of its bare page
  function refused() { if (!isTop || !isGoogle) return ''; var m = /^Error (\d{3})\b/.exec(document.title); return m ? m[1] : /^\/(sorry|httpservice)\b/.test(location.pathname) || document.getElementById('captcha-form') ? 'check' : ''; }
  // An address of a search without Google's codes for this one visit (sxsrf, ei...). They grow old while a film is on, and a next
  // page asked for with old ones is refused with error 403; a typed search has none either.
  function plainSearch(u) { var p = parse(u); return p && /^\/search/.test(p.pathname) ? 'https://' + p.hostname + '/search?' + ['q', 'tbm', 'udm', 'tbs', 'start'].filter(function (k) { return p.searchParams.get(k); }).map(function (k) { return k + '=' + encodeURIComponent(p.searchParams.get(k)); }).join('&') : u; }
  // a search stands among the last pages on the TV's home screen as well; src/scripts.js tells that of all other pages
  if (isTop && isGoogle && location.pathname === '/search') window.addEventListener('load', function () { setTimeout(function () { if (!refused()) tell({ seen: { u: location.href, t: document.title || 'Google' } }); }, 1500); });
  function refusal() {
    var why = refused(), to = location.href, list; if (!why || resEl) return; if (sessionStorage.getItem('tvb-plain') === location.search) return;
    if (!/^\/search/.test(location.pathname)) { to = parse(to).searchParams.get('continue') || ''; if (!/^https:\/\/www\.google\.[a-z.]+\/search/.test(to)) to = 'https://' + location.hostname + '/'; }
    var next = /[?&]start=[1-9]/.test(to); to = plainSearch(to); tell({ refused: why, next: next });
    list = el('div', 'list'); list.appendChild(el('div', 'w', next ? __T('Google did not give the next page of this search. A more exact search often finds it on the first one.') : __T('Google did not take this search. That happens now and then: wait a minute, then try again. Addresses still open.')));
    lay(null, list, null, (next ? [{ t: __T('Back to the results'), back: true, h: '', s: '' }] : []).concat([{ t: __T('Try again'), own: to, h: '', s: '' }, { t: __T('Search on Google\u2019s own page'), own: 'https://' + location.hostname + '/', h: '', s: '' }, { t: __T('Show what Google says'), plain: true, h: '', s: '' }]));
  }
  var INLINE = /^(B|EM|I|STRONG|SPAN|A|WBR|MARK|SUP|SUB|FONT)$/;
  function lines(e) {
    var out = [], last = null, w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      if (/^(STYLE|SCRIPT|NOSCRIPT)$/.test(n.parentNode.tagName) || !n.nodeValue.trim()) continue;
      var box = n.parentNode; while (box !== e && INLINE.test(box.tagName) && getComputedStyle(box).display === 'inline') box = box.parentNode;
      if (box === last) out[out.length - 1] += n.nodeValue; else out.push(n.nodeValue); last = box;
    }
    return out.map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  }
  function results() {
    if (!isGoogle || SET.results === false || resEl || !/^\/search/.test(location.pathname) || /[?&](tbm=isch|udm=2)\b/.test(location.search) || sessionStorage.getItem('tvb-plain') === location.search) return;
    var found = [], had = {}, links = [].filter.call(document.querySelectorAll('a[href]'), function (a) { var h = a.getAttribute('href'); return /^\/url\?/.test(h) || a.querySelector('h3') && /^https?:/.test(a.href); });
    links.forEach(function (a) {
      var p = parse(a.href), to = a.href, m, h3 = a.querySelector('h3'), host_ = '', n, box, text, title, img; if (!p) return;
      if (/^\/url/.test(p.pathname)) { m = p.searchParams.get('q') || p.searchParams.get('url') || ''; if (/^https?:/.test(m)) to = m; } p = parse(to); if (p && !/(^|\.)google\.|\.goog$/.test(p.hostname)) host_ = p.hostname.replace(/^www\./, ''); else return; // Google's own pages, and links that only Google can follow
      var l = lines(a); title = h3 ? lines(h3).join(' ') : l[0]; if (!title || title.length < 3 || had[to] || had[title]) return;
      box = a; for (n = 0; n < 7 && box.parentNode && box.parentNode !== document.body; n++) { var up = box.parentNode, other = links.some(function (b) { return b !== a && up.contains(b) && b.href !== a.href; }); if (other) break; box = up; }
      text = lines(box).filter(function (x) { return x !== title && l.indexOf(x) < 0 && x.length > 12; }).join(' '); img = [].filter.call(box.querySelectorAll('img'), function (i) { return i.naturalWidth > 60 || i.width > 60; })[0];
      had[to] = had[title] = 1; found.push({ t: title, u: to, h: host_ || (l[1] || ''), s: text.slice(0, 260), i: img ? img.src : '' });
    });
    if (found.length < 3) return;
    var next = [].filter.call(document.querySelectorAll('a[href*="start="]'), function (a) { return (+(parse(a.href).searchParams.get('start')) || 0) > (+(parse(location.href).searchParams.get('start')) || 0); })[0];
    if (next) found.push({ t: __T('More results'), own: plainSearch(next.href), h: '', s: '' }); found.push({ t: __T('Show Google\u2019s own page'), plain: true, h: '', s: '' });
    var tabs = el('div', 'top'), top_ = [], query = parse(location.href).searchParams.get('q') || '';
    [[__T('All'), ''], [__T('Videos'), '&tbm=vid'], [__T('News'), '&tbm=nws'], [__T('Images'), '&tbm=isch']].forEach(function (x) { var now = x[1] ? location.search.indexOf(x[1].slice(1)) > 0 : !/tbm=/.test(location.search), e = el('div', 't' + (now ? ' now' : ''), x[0]); tabs.appendChild(e); top_.push({ e: e, u: 'https://' + location.hostname + '/search?q=' + encodeURIComponent(query) + x[1] }); });
    lay(tabs, el('div', 'list'), top_, found);
  }
  function lay(tabs, list, first, found) {
    resEl = el('div'); resEl.id = 'tvb-res'; res = { items: first ? [first] : [], row: first ? 1 : 0, col: 0, list: list };
    found.forEach(function (f) { var c = el('div', 'c'), x = el('div', 'x'); x.appendChild(el('div', 'n', f.t)); if (f.h) x.appendChild(el('div', 'u', f.h)); if (f.s) x.appendChild(el('div', 's', f.s)); c.appendChild(x); if (f.i) { var g = el('img'); g.src = f.i; c.appendChild(g); } list.appendChild(c); res.items.push([{ e: c, u: f.u, own: f.own, back: f.back, plain: f.plain }]); });
    res.items.forEach(function (l, y) { l.forEach(function (o, x) { o.e.__over = function () { res.row = y; res.col = x; light(); }; o.e.__go = function () { res.row = y; res.col = x; resOpen(); }; o.e.addEventListener('click', o.e.__go); }); });
    if (tabs) resEl.appendChild(tabs); resEl.appendChild(list); place(resEl); if (mouse) resEl.classList.add('tvb-ms'); typed(); if (SET.remote !== 'pointer') cursorOn = false; drawCursor(); fit(); if (ptr()) overBar(); else mark(); drawScroll();
  }
  function mark() { res.row = Math.max(0, Math.min(res.row, res.items.length - 1)); var r = res.items[res.row]; res.col = Math.max(0, Math.min(res.col, r.length - 1)); light(); res.list.scrollTop = res.row < 1 ? 0 : Math.max(0, r[res.col].e.offsetTop - 300); }
  function light() { var f = resEl.querySelector('.f'); if (f) f.classList.remove('f'); res.items[res.row][res.col].e.classList.add('f'); }
  function plainPage() { if (!resEl) return; try { sessionStorage.setItem('tvb-plain', location.search); } catch (e) {} mine.splice(mine.indexOf(resEl), 1); resEl.remove(); resEl = null; typed(); cursorOn = true; drawCursor(); }
  function resOpen() { var o = res.items[res.row][res.col]; if (o.plain) plainPage(); else if (o.back) walk(-1); else visit(o.own || o.u); }
  function resKey(code) {
    if (code === KEY.UP && !res.row) { var f = resEl.querySelector('.f'); if (f) f.classList.remove('f'); openBar(); return true; }
    if (code === KEY.UP) res.row--; else if (code === KEY.DOWN) res.row++; else if (code === KEY.LEFT) res.col--; else if (code === KEY.RIGHT) res.col++; else if (code === KEY.CHDOWN) res.row += 4; else if (code === KEY.CHUP) res.row = Math.max(1, res.row - 4); else return undefined;
    mark(); return true;
  }

  // embedded players may use their full-screen button also where the page forgot to allow it
  function allowFull() { [].forEach.call(document.querySelectorAll('iframe:not([allowfullscreen])'), function (f) { var r = f.getBoundingClientRect(); if (r.width >= 400 && r.height >= 200) origSetAttr.call(f, 'allowfullscreen', ''); }); }
  function fills(e) {
    var now = !!(theaterActive || theaterEl || document.webkitFullscreenElement), t = performance.now(); if (e === 'look' && now === filled && glide.raf && t - looked < 5000) return; looked = t; // not while the pointer is on its way
    tellTab(); view(); if (!now) { allowFull(); setTimeout(function () { checkSize(); drawScroll(); }, 0); } else if (scr) setTimeout(drawScroll, 0); if (now !== filled) { filled = now; view(); fit(); if (barEl) barEl.classList.toggle('gone', now); drawCursor(); lift(); } }
  document.addEventListener('webkitfullscreenchange', fills);
  // The browser's own full screen hides the app's pointer. When the remote control pressed the player's button,
  // the player fills the page instead, so its buttons can still be reached; the button pressed again leaves it.
  var okAt = 0, swap = null;
  document.addEventListener('webkitfullscreenchange', function () {
    var f = document.webkitFullscreenElement;
    if (f) { if (!mouse && !ptr() || Date.now() - okAt > 2500) return; swap = { e: f, off: theaterActive || theaterEl }; document.webkitExitFullscreen(); return; }
    if (!swap) return; var s = swap; swap = null; if (s.off) { toggleTheater(); return; } theaterOn(s.e); theaterActive = true; fills();
  });
  // Some players cannot ask for full screen and tell the page around them, which then only makes their frame as large as
  // the window, below its own header. That becomes our full screen too, and ends when the page makes it small again.
  var grew = null; // { by: the window whose button was pressed, style: the film's own style before }
  function largest() { var b = null, m = 0; [].forEach.call(document.querySelectorAll('iframe,video'), function (f) { var a = f.offsetWidth * f.offsetHeight; if (a > m && a > 60000) { m = a; b = f; } }); return b; }
  function covers_(e) { var r = e.getBoundingClientRect(); return r.width >= innerWidth * 0.9 && r.height >= (innerHeight - 140 * scale()) * 0.9; }
  function smallAgain(e, mine) { // would it be small without our style? Asked and put back at once, so nothing is drawn
    if (e.getAttribute('style') !== mine) { theaterStyle = grew.style; return true; } // the page has changed the style itself
    if (theaterStyle === null) e.removeAttribute('style'); else origSetAttr.call(e, 'style', theaterStyle);
    var small = !covers_(e); origSetAttr.call(e, 'style', mine); return small;
  }
  function pressed(by) {
    okAt = Date.now(); var on = theaterActive, e = theaterEl || largest(); if (!e) return; var mine = e.getAttribute('style'), big = covers_(e);
    [500, 1300].forEach(function (t) { setTimeout(function () {
      if (theaterActive !== on || on && theaterEl !== e || !document.documentElement.contains(e)) return;
      if (!on && !big && covers_(e)) { step('the page made ' + name_(e) + ' large'); toggleTheater(); grew = { by: by, style: mine }; if (by === window) growEl = pressedEl; else by.postMessage({ tvb: 'grewBy' }, '*'); }
      else if (on && grew && smallAgain(e, mine)) { step('the page made it small'); grew = null; toggleTheater(); }
    }, t); });
    setTimeout(function () { var r = e.getBoundingClientRect(), n = document.elementFromPoint(innerWidth / 2, 12); step('after a press: ours ' + theaterActive + ', native ' + !!document.webkitFullscreenElement + ', ' + name_(e) + ' ' + [r.left, r.top, r.width, r.height].map(Math.round).join() + ' of ' + innerWidth + 'x' + innerHeight + ', at the top ' + name_(n)); }, 1800);
  }
  var looked = 0; setInterval(function () { fills('look'); if (kept_.length) { imgsN = -1; keepBack(); } }, 1000); // (a copy may have come for each picture that went)
  // Sites move from one ending to the next (.nl, then .is) and leave the addresses of their pictures and styles behind. When the
  // old one does not answer, they are asked for where the page is now: the same name with the page's own ending.
  var goneHosts = {}, anyGone = false, came = {}; // came: hosts that have sent a picture
  function movedTo(u) {
    var a, l = location.hostname.split('.'), h; try { a = new URL(u, location.href); } catch (e) { return null; } h = a.hostname.split('.'); if (l.length < 2 || h.length < 2 || !/^http/.test(a.protocol) || a.hostname === location.hostname) return null;
    if (h[h.length - 2] !== l[l.length - 2] || h[h.length - 2].length < 5 || h[h.length - 1] === l[l.length - 1]) return null; h[h.length - 1] = l[l.length - 1]; a.hostname = h.join('.'); return a.href;
  }
  function follow(e) {
    var link = e.tagName === 'LINK', u = link ? e.href : e.currentSrc || e.src, v = !e.__tvmoved && u && movedTo(u); if (!v) return; e.__tvmoved = u;
    if (link) { e.href = v; return; } if (e.parentNode && e.parentNode.tagName === 'PICTURE') [].forEach.call(e.parentNode.querySelectorAll('source'), function (s) { s.removeAttribute('srcset'); }); if (e.hasAttribute('srcset')) e.removeAttribute('srcset'); e.src = v;
  }
  function hostOf(u) { return /^https?:\/\/([^\/:?#]+)/.test(u || '') ? RegExp.$1 : ''; }
  function giveUp(h) { if (!goneHosts[h]) { goneHosts[h] = anyGone = true; try { sessionStorage.setItem('tvb-gone', Object.keys(goneHosts).join()); } catch (e) {} } }
  function pictures(first) { // first: nothing is known to be goneHosts yet, but a picture may wait for a long time before it fails
    var l = document.images, got = came, slow = [], i, h; for (i = 0; i < l.length; i++) { h = hostOf(l[i].currentSrc || l[i].src); if (!h || l[i].__tvmoved || l[i].hasAttribute(WAIT)) continue; if (l[i].naturalWidth) got[h] = true; else if (goneHosts[h]) follow(l[i]); else if (first && !l[i].complete && movedTo(l[i].src)) slow.push(l[i]); }
    if (first || anyGone) [].forEach.call(document.querySelectorAll('link[rel~="stylesheet"]'), function (e) { if (!e.sheet) follow(e); }); // the page stays white until they have come
    slow.forEach(function (e) { var h = hostOf(e.currentSrc || e.src); if (!got[h]) { giveUp(h); follow(e); } });
  }
  if (!asIs && !onHome) {
    try { (sessionStorage.getItem('tvb-gone') || '').split(',').forEach(function (h) { if (h) goneHosts[h] = anyGone = true; }); } catch (e) {}
    document.addEventListener('error', function (e) { var t = e.target, u; if (!t || t.tagName !== 'IMG' && !(t.tagName === 'LINK' && /stylesheet/.test(t.rel))) return; u = t.tagName === 'LINK' ? t.href : t.currentSrc || t.src;
      if (t.__tvmoved && t.__tvmoved !== true && u === movedTo(t.__tvmoved)) { u = t.__tvmoved; t.__tvmoved = true; if (came[hostOf(u)]) { if (t.tagName === 'LINK') t.href = u; else t.src = u; } return; } // not there either: back, unless nothing ever came from the old one, which would hold up the whole page
      if (!t.__tvmoved && movedTo(u)) { if (t.tagName === 'IMG') giveUp(hostOf(u)); follow(t); } }, true);
    [2000, 5000, 12000].forEach(function (t) { setTimeout(function () { pictures(true); }, t); }); setInterval(function () { if (anyGone) pictures(false); }, 700);
  }
  // How this TV copes with the page, in figures only (no address): goes to the service, which passes it on with the check for
  // updates to the own computer. s: ms our start took, l: ms for the layout and how often, p: pictures a second of the pointer
  function tellSpeed() {
    var f = window.__tvfix && __tvfix.stats || {}; if (onHome) return;
    tvsay({ speed: { s: Math.round(window.__tvb.ms || 0), l: (f.ms || 0) + '/' + (f.passes || 0), p: pics.n ? Math.round(1000 * pics.n / pics.ms) : 0, k: pics.stuck, c: (f.conv || 0) + '/' + (f.kept || 0), n: document.getElementsByTagName('*').length, d: window.__tvhalt ? 1 : 0 } });
  }
  setTimeout(tellSpeed, 15000); setInterval(function () { if (pics.n > 60) { tellSpeed(); pics = { n: 0, ms: 0, stuck: 0 }; } }, 20000);
  function leaveFull() { if (!document.webkitFullscreenElement) return false; document.webkitExitFullscreen(); return true; } // the player's own full screen
  function toggleTheater() {
    if (leaveFull()) return;
    if (theaterActive || theaterEl) {
      theaterOff();
      broadcast({ tvb: 'theaterOff' });
      if (grew) { var g = grew.by; grew = null; if (g !== window) g.postMessage({ tvb: 'pressAgain' }, '*'); else pressAgain(); } // left with Back or Blue: the page has to make it small too
      theaterActive = false; fills();
      return;
    }
    var v = largestVideo();
    if (v) { fillFilm(v); theaterActive = true; fills(); return; }
    broadcast({ tvb: 'theaterQuery' });
    setTimeout(function () { fills(); if (!theaterActive) toast(__T('No video found on this page')); }, 600);
  }

  // OK is click on a short press and the menu on a long one, so it acts on release.
  var LONG_PRESS_MS = 650;
  var enter = { timer: 0, long: false, src: null, at: 0 }, stamp = 0; // stamp: when the key was pressed, also if the page was too busy to notice
  function held() {
    clearTimeout(enter.timer); enter.timer = 0; enter.long = true;
    if (ptr()) { var h = under(); if (h && h.__hold) { h.__hold(); setTimeout(overBar, 80); } else openBar(); return; }
    if (onHome || barOn) { if (sel && sel.__hold) sel.__hold(); } else openBar();
  }
  function enterDown(src) {
    if (enter.timer || enter.long) return;  // auto-repeat while held
    enter.src = src; enter.at = stamp; if (ptr()) { clearTimeout(cur.press); cur.press = setTimeout(function () { cur.press = 0; drawCursor(); }, 380); drawCursor(); }
    enter.timer = setTimeout(held, LONG_PRESS_MS);
  }
  function enterUp(src) {
    if (enter.long) { enter.long = false; return true; }
    if (!enter.timer) return false;
    if (enter.at && stamp - enter.at > LONG_PRESS_MS) { held(); enter.long = false; return true; }
    clearTimeout(enter.timer);
    enter.timer = 0;
    src = src || enter.src;
    if (ptr()) {
      if (playAt(cur.x + 1, cur.y + 1, true)) return true;
      var own = under(), at = document.elementFromPoint(cur.x + 1, cur.y + 1);
      if (own) { choose(own); own.__go(); setTimeout(overBar, 80); return true; }
      if (grab !== null) { grab = null; overBar(); return true; }
      if (scr && scr.contains(at)) { if (at === thumb) grab = cur.y / scale() - rolled.top - END - rolled.y; else rollBy(at, cur.y); overBar(); return true; }
      if (dropEl) { shut(); return true; } if (onHome || isOurs(at)) return true;
      from = null; okAt = Date.now();
    } else if (onHome || barOn || dropEl || mouse && sel) { if (sel) sel.__go(); return true; }
    else if (resEl) { resOpen(); return true; }
    if (cursorOn) clickAt(cur.x + 1, cur.y + 1);
    else if (src && src !== window) { try { src.postMessage({ tvb: 'enter' }, '*'); } catch (e) {} }
    else synthEnter();
    return true;
  }

  // Returns true when the key was used. fromFrame is the sending frame's window, if any.
  function handleKey(code, repeat, fromFrame) {
    if (code === KEY.BACK && leaveFull()) return true;
    if (onHome && window.__home && window.__home.key(code)) return true;
    if (code === KEY.UP && entered) { if (Date.now() - entered < 450) { entered = Date.now(); return true; } entered = 0; } // still held from the way in
    if (mouse && !typing() && (ARROWS[code] || code === KEY.ENTER && onHome && !sel)) { byMouse(false); if (wake()) return true; }
    var free = ptr() && !typing() && (ARROWS[code] || code === KEY.CHUP || code === KEY.CHDOWN); // goes to the pointer, on the start page too
    if (typing() || (onHome || barOn) && code !== KEY.ENTER && !free) { if (barKey(code)) return true; if (typing() || onHome) return false; }
    if (resEl && !ptr()) { var used = resKey(code); if (used !== undefined) return used; }
    var editing = !fromFrame && isEditable(document.activeElement);
    if (code === KEY.ENTER) {
      if (editing) { // the box gets the key; held, it still leads to the bar
        var into = document.activeElement; clearTimeout(enter.edit); if (!repeat) enter.edit = setTimeout(function () { if (document.activeElement === into) { into.blur(); openBar(); } }, LONG_PRESS_MS); return false;
      }
      enterDown(fromFrame || window);
      return true;
    }
    if (code === KEY.BACK) {
      if (editing) { document.activeElement.blur(); return true; }
      if (theaterActive || theaterEl) { toggleTheater(); return true; }
      if (dropEl) { shut(); return true; }
      if (grab !== null) { grab = null; overBar(); return true; }
      if (from) { cur.x = from.x; cur.y = from.y; from = null; drawCursor(); feel(); return true; } // back from the bar to the page
      back();
      return true;
    }
    switch (code) {
      case KEY.RED: openBar(); return true;
      case KEY.GREEN: setCursor(!cursorOn); return true;
      case KEY.YELLOW: walk(-1); return true;
      case KEY.BLUE: toggleTheater(); return true;
      case KEY.PLAYPAUSE: sendMedia('toggle'); return true;
      case KEY.PLAY: sendMedia('play'); return true;
      case KEY.PAUSE: sendMedia('pause'); return true;
      case KEY.STOP: sendMedia('stop'); return true;
      case KEY.FF: sendMedia('ff'); return true;
      case KEY.RW: sendMedia('rw'); return true;
      case KEY.CHUP: scrollAt(cur.x, cur.y, 0, -innerHeight * 0.8); return true;
      case KEY.CHDOWN: scrollAt(cur.x, cur.y, 0, innerHeight * 0.8); return true;
    }
    if (onHome && !ptr() || !cursorOn) return false;
    if (ARROWS[code]) {
      if (editing && (code === KEY.LEFT || code === KEY.RIGHT)) return false;
      moveCursor(code, repeat);
      return true;
    }
    return false;
  }
  // Many film pages load their player only after a click on a picture with a play sign. The Play key does that click:
  // on the play sign that lies in the largest box, never on one that is a link to another page.
  function pressCover() {
    var best = null, most = 0;
    if ([].some.call(document.querySelectorAll('video,iframe[src]'), function (e) { var r = e.getBoundingClientRect(); return r.width >= 400 && r.height >= 200 && targetAt(r.left + r.width / 2, Math.max(1, r.top) + 1) === e; })) return false;
    [].forEach.call(document.querySelectorAll('[class*="play" i],[id*="play" i],[aria-label*="play" i],[class*="oynat" i],[id*="oynat" i],[aria-label*="oynat" i]'), function (e) {
      var r = e.getBoundingClientRect(), a = e.closest('a[href]'), p = e, i, b; if (r.width < 20 || r.height < 20 || r.width > 400 || r.height > 300 || isOurs(e)) return;
      if (a && !/^(#|javascript:)/i.test(a.getAttribute('href')) || getComputedStyle(e).visibility === 'hidden') return;
      for (i = 0; i < 6 && (p = p.parentElement); i++) { b = p.getBoundingClientRect(); if (b.width >= 400 && b.height >= 200) { if (b.height <= innerHeight * 1.5 && b.width * b.height > most) { most = b.width * b.height; best = e; } return; } }
    });
    if (!best) return false; best.scrollIntoView({ block: 'center' });
    setTimeout(function () { var r = best.getBoundingClientRect(); clickAt(r.left + r.width / 2, r.top + r.height / 2); }, 60); return true;
  }
  function sendMedia(a) {
    if ((a === 'play' || a === 'toggle') && !largestVideo() && pressCover()) return;
    mediaAction(a);
    broadcast({ tvb: 'media', a: a });
  }

  var swallowed = {};
  window.addEventListener('keydown', function (e) {
    if (e.__tvbSynth) return;
    stamp = e.timeStamp;
    if (handleKey(e.keyCode, e.repeat, null)) {
      swallowed[e.keyCode] = 1;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener('keyup', function (e) {
    if (e.keyCode === KEY.ENTER) clearTimeout(enter.edit);
    if (e.__tvbSynth || !swallowed[e.keyCode]) return;
    delete swallowed[e.keyCode];
    e.preventDefault();
    e.stopImmediatePropagation();
    stamp = e.timeStamp; if (e.keyCode === KEY.ENTER) enterUp(window); else letGo(e.keyCode);
  }, true);

  // a box that the site itself chooses would open the TV's keyboard and take the arrows: only after a key or click
  var touched = false; ['keydown', 'mousedown'].forEach(function (n) { window.addEventListener(n, function () { touched = true; }, true); });
  if (!onHome) document.addEventListener('focusin', function (e) { if (!touched && isEditable(e.target) && !isOurs(e.target)) e.target.blur(); }, true);
  // the bar and the pointer come as soon as there is a body, not when a slow page is ready
  function early() {
    if (cur.el || !document.body) return;
    view(); cur.x = W() / 2; cur.y = H() / 2; cur.w = W();
    cur.el = document.createElement('div');
    cur.el.id = 'tvb-cursor';
    cur.el.innerHTML =
      ['arrow', 'M2 2v33l8.2-7.6 5.6 12.4 6.4-2.8-5.5-12.2H28z', 'hand', 'M9 4.5a3.4 3.4 0 0 1 6.8 0V18l1.2.2V15a3 3 0 0 1 6 0v4l1.1.3v-1.8a2.9 2.9 0 0 1 5.8 0v3l1 .3v-.9a2.7 2.7 0 0 1 5.4 0V30c0 7.500-4.500 12-11.500 12-5.500 0-8.800-2.200-11.500-7L5.600 27.300c-1.900-3.400 2-6 4.300-3.500L9 24.500z', 'text', 'M-6-15h4.500l1.500 1 1.500-1H6v3H2v24h4v3H1.500l-1.500-1-1.500 1H-6v-3h4v-24h-4z'].map(function (d, i, l) {
        // the shadow is drawn, not an effect: the engine would work that out again for every picture
        return i % 2 ? '<svg class="' + l[i - 1] + '" viewBox="0 0 52 52"><g' + (i === 3 ? ' transform="translate(-11 -1)"' : '') + ' stroke-linejoin="round"><path d="' + d + '" transform="translate(1 2)" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="6"/><path d="' + d + '" fill="#fff" stroke="#14202a" stroke-width="2.6"/></g></svg>' : '';
      }).join('') + '<i></i>';
    shape = function (k) { if (k !== cur.kind) { cur.kind = k; drawCursor(); } };
    if (onHome && SET.remote !== 'pointer') cursorOn = false; else place(cur.el);
    drawBar(); drawCursor();
    // the size was worked out beforehand: see whether it is so, once the page is there. Earlier the engine would lay it out only for that
    var seen_ = false, see = function () { if (!seen_) { seen_ = true; requestAnimationFrame(function () { setTimeout(checkSize, 0); }); } }; if (document.readyState === 'complete') see(); else { window.addEventListener('load', see); setTimeout(see, 4000); }
  }
  (function wait() { early(); if (cur.el) return; var o = new MutationObserver(function () { if (document.body) { o.disconnect(); early(); } }); o.observe(document, { childList: true, subtree: true }); })();
  onReady(function () {
    early(); if (onHome) { if (window.__home) window.__home.ready(); return; }
    // a check for newer browsers that this engine cannot pass leaves an empty page: say so
    if (isTop) setTimeout(function () { if (window._cf_chl_opt && document.body && !document.body.innerText.trim()) toast(__T('This site checks for a newer browser (Cloudflare) and does not let this TV in. Back goes to the page before.'), 15000); }, 7000);
    view(); requestAnimationFrame(function () { makeRoom(); }); refusal(); results(); if (!resEl) setTimeout(results, 1200);
    var shown = +(lsGet('tvb-hints') || 0);
    if (shown < 3 && !resEl) {
      lsSet('tvb-hints', String(shown + 1));
      toast(__T('Arrows move the pointer \u00b7 OK clicks \u00b7 Hold OK for the address \u00b7 CH \u25b2\u25bc scrolls'), 5000);
    }
  });
  window.__tvb.ms = performance.now() - began;
})();
