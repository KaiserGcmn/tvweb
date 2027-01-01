  // ---------------------------------------------------------------- the app's own buttons on a video
  // In the page a short row at the lower right of the video, the full-screen button last; in full screen a whole bar
  // above the one of the site's player. Runs in the frame that holds the video:
  // the remote control's pointer arrives through moveAt and clickAt, a real mouse through the listeners below.
  var PLAY_CSS =
    '#tvb-play{all:initial;position:fixed;z-index:2147483647;display:none;align-items:center;box-sizing:border-box;padding:.3em;border-radius:.4em;background:rgba(14,29,41,.93);color:#fff;font-family:sans-serif;line-height:1.2;-webkit-user-select:none;cursor:default}' +
    '#tvb-play.up{display:flex}#tvb-play *{box-sizing:border-box}' +
    '#tvb-play .p{position:relative;flex:none;display:flex;align-items:center;justify-content:center;min-width:2.5em;height:2.3em;margin:0 .1em;padding:0 .5em;border-radius:.3em;color:#fff;white-space:nowrap}' +
    '#tvb-play .p svg{display:block;width:1.5em;height:1.5em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}#tvb-play .p svg .f{fill:currentColor}' +
    '#tvb-play .hot,#tvb-play .p:hover{background:#fff;color:#1b87ad}' +
    '#tvb-play .time{flex:none;padding:0 .7em;color:#dfe8ed;white-space:nowrap}' +
    '#tvb-play .seek{position:relative;flex:1;height:2.3em;margin:0 .4em}#tvb-play .seek:before{content:"";position:absolute;left:0;right:0;top:50%;height:.36em;margin-top:-.18em;border-radius:.2em;background:rgba(255,255,255,.3)}' +
    '#tvb-play .seek i{position:absolute;left:0;top:50%;height:.36em;margin-top:-.18em;border-radius:.2em;background:#38b6e3}#tvb-play .seek i:after{content:"";position:absolute;right:-.45em;top:-.27em;width:.9em;height:.9em;border-radius:50%;background:#fff}' +
    '#tvb-play .seek.hot,#tvb-play .seek:hover{background:none}#tvb-play .seek.hot:before,#tvb-play .seek:hover:before{background:rgba(255,255,255,.55)}' +
    '#tvb-play .num{flex:none;min-width:3.2em;padding-left:.6em;text-align:right;color:#dfe8ed}#tvb-play .level{flex:none;width:9em;height:2.3em;padding:0 .8em}#tvb-play .level.hot,#tvb-play .level:hover{background:none}#tvb-play .way{position:relative;height:100%}#tvb-play .way:before{content:"";position:absolute;left:0;right:0;top:50%;height:.36em;margin-top:-.18em;border-radius:.2em;background:rgba(255,255,255,.35)}#tvb-play .level.hot .way:before{background:rgba(255,255,255,.6)}' +
    '#tvb-play .way i{position:absolute;left:0;top:50%;height:.36em;margin-top:-.18em;border-radius:.2em;background:#38b6e3}#tvb-play .way i:after{content:"";position:absolute;right:-.5em;top:-.32em;width:1em;height:1em;border-radius:50%;background:#fff}' +
    '#tvb-play .list{position:absolute;right:0;bottom:100%;margin-bottom:.4em;padding:.3em;border-radius:.4em;background:rgba(14,29,41,.97);overflow-y:auto}#tvb-play .list::-webkit-scrollbar{display:none}' +
    '#tvb-play .list .p{justify-content:flex-start;height:2em;padding:0 1.2em 0 .6em}#tvb-play .list .p:before{content:"";flex:none;width:.6em;height:.6em;margin-right:.7em;border-radius:50%;box-shadow:0 0 0 .1em currentColor}#tvb-play .list .yes:before{background:#38b6e3}#tvb-play .list .cut{margin-top:.7em}#tvb-play .list .cut:after{content:"";position:absolute;left:0;right:0;top:-.35em;height:1px;background:rgba(255,255,255,.3)}';
  var PICS = {
    play: '<path class="f" d="M7 4l13 8-13 8z"/>', pause: '<path class="f" d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
    back: '<path d="M11 6l-6 6 6 6M19 6l-6 6 6 6"/>', on: '<path d="M5 6l6 6-6 6M13 6l6 6-6 6"/>',
    loud: '<path class="f" d="M3 9v6h4l5 4V5L7 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.500 6a8 8 0 0 1 0 12"/>', low: '<path class="f" d="M3 9v6h4l5 4V5L7 9z"/><path d="M16 9a4 4 0 0 1 0 6"/>', mute: '<path class="f" d="M3 9v6h4l5 4V5L7 9z"/><path d="M16 9l6 6M22 9l-6 6"/>',
    full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', small: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>'
  };
  var pl = { box: null, v: null, looked: -1e9, up: false, hide: 0, tick: 0, made: '', open: '', low: 0, hot: null };

  // JW Player takes the browser of a TV for an app when its name lacks "SamsungBrowser", and gives it controls that know only
  // an app's keys: neither OK nor a mouse starts the film. This player, and nobody else, is told that it runs in a browser.
  if (!asIs) (function () {
    var jw, from = '', name = navigator.userAgent, Err = Error; if (!/SMART-TV/.test(name) || /SamsungBrowser/.test(name)) return;
    Object.defineProperty(window, 'jwplayer', { configurable: true, enumerable: false, get: function () { return jw; }, set: function (v) {
      jw = v; if (from || typeof v !== 'function') return; from = (document.currentScript && document.currentScript.src || location.href).replace(/[?#].*$/, '');
      Object.defineProperty(navigator, 'userAgent', { configurable: true, get: function () { var t = String(new Err().stack); return t.indexOf(from) > 0 || /jwplayer/.test(t) ? name.replace(/Version\/[\d.]+/, 'SamsungBrowser/2.1') : name; } });
    } });
  })();
  // hls.js keeps no list of its players, so each one is noted on the video it is given
  if (!asIs) (function () {
    var H; function note(h) {
      try { var p = h && h.prototype, was = p && p.attachMedia; if (was && !was.__tv) { p.attachMedia = function (m) { try { var v = m && m.media || m; if (v) Object.defineProperty(v, '__tvhls', { value: this, configurable: true }); } catch (e) {} return was.apply(this, arguments); }; p.attachMedia.__tv = 1; } } catch (e) {}
    }
    try { Object.defineProperty(window, 'Hls', { configurable: true, enumerable: false, get: function () { return H; }, set: function (h) { H = h; note(h); } }); } catch (e) {}
  })();

  function film() { // a film, not a silent moving picture of the page
    var now = performance.now(), v = pl.v; if (now - pl.looked < 1000 && (!v || v.isConnected !== false && v.getBoundingClientRect().width)) return v;
    pl.looked = now; v = largestVideo(); if (v && (!(v.currentSrc || v.srcObject) || v.loop && v.muted && !v.controls && !pl.up)) v = null;
    if (v !== pl.v) { pl.v = v; pl.low = 0; pl.open = ''; pl.made = ''; if (!v) playHide(); } return v;
  }

  // ---- what the player lets one choose: [{ t: text, on: chosen, go: choose it }]
  function jw(v) {
    try { if (typeof window.jwplayer !== 'function') return null; var b = v.closest('.jwplayer'), p = b && b.id ? window.jwplayer(b.id) : window.jwplayer(); return p && p.getQualityLevels ? p : null; } catch (e) { return null; }
  }
  function named(o) { return o.height ? o.height + 'p' : o.label || o.name || (o.bitrate ? Math.round(o.bitrate / 1000) + ' kbit/s' : '?'); }
  function again(v, change) { // another address for the same film: go on where it was
    moved_(); var t = v.currentTime, ran = !v.paused; function then() { v.removeEventListener('loadedmetadata', then); try { v.currentTime = t; } catch (e) {} if (ran) playVideo(v); }
    v.addEventListener('loadedmetadata', then); change();
  }
  var OFFERS = {
    quality: [
      function (v) { var p = jw(v), at = p && p.getCurrentQuality(); return p && (p.getQualityLevels() || []).map(function (q, i) { return { t: q.label || named(q), on: i === at, go: function () { p.setCurrentQuality(i); } }; }); },
      function (v) {
        var h = v.__tvhls, l = h && h.levels; if (!l || l.length < 2) return null; var auto = h.autoLevelEnabled, at = h.nextLoadLevel >= 0 && !auto ? h.manualLevel >= 0 ? h.manualLevel : h.nextLoadLevel : -1;
        return [{ t: __T('Auto'), on: auto, go: function () { h.nextLevel = -1; } }].concat(l.map(function (q, i) { return { t: named(q), n: q.height || q.bitrate, on: i === at, go: function () { h.nextLevel = i; } }; }).sort(function (a, b) { return b.n - a.n; }));
      },
      function (v) { // video.js
        var b = v.closest('.video-js'), p = b && b.player || v.player, t = p && p.tech && p.tech(true), h = t && (t.vhs || t.hls), l = h && h.representations && h.representations(); if (!l || l.length < 2) return null;
        var auto = l.every(function (r) { return r.enabled(); }); function only(r) {
          l.forEach(function (x) { x.enabled(!r || x === r); }); var n = 0; if (r) setTimeout(function wait() { // else the film goes on in the old quality until all that is already loaded has been shown
            var m = h.playlists && h.playlists.media && h.playlists.media(); if (!(m && m.attributes && m.attributes.BANDWIDTH === r.bandwidth)) { if (++n < 25) setTimeout(wait, 200); return; }
            var c = h.playlistController_ || h.masterPlaylistController_; if (!c) return; if (c.runFastQualitySwitch_) { c.runFastQualitySwitch_(); return; }
            [c.mainSegmentLoader_, c.audioSegmentLoader_].forEach(function (s) { if (s && s.resetEverything && s.playlist_) { s.resetEverything(); s.load(); } });
          }, 300);
        }
        return [{ t: __T('Auto'), on: auto, go: function () { only(null); } }].concat(l.map(function (r) { return { t: named(r.height ? r : { bitrate: r.bandwidth }), n: r.height || r.bandwidth, on: !auto && r.enabled(), go: function () { only(r); } }; }).sort(function (a, b) { return b.n - a.n; }));
      },
      function (v) { var p = v.plyr, l = p && p.options && p.options.quality; return l && l.map(function (q) { return { t: q > 0 ? q + 'p' : __T('Auto'), on: p.quality === q, go: function () { p.quality = q; } }; }); },
      function (v) {
        var a = window.Artplayer && (window.Artplayer.instances || []).filter(function (x) { return x.template && x.template.$video === v; })[0], l = a && a.option && a.option.quality;
        return l && l.map(function (q) { return { t: String(q.html || q.name).replace(/<[^>]*>/g, ''), on: a.__tvq ? a.__tvq === q : !!q.default, go: function () { a.__tvq = q; a.switchQuality(q.url); } }; });
      },
      function () { // YouTube
        var p = document.getElementById('movie_player'), l = p && p.getAvailableQualityLevels && p.getAvailableQualityLevels(), at = l && p.getPlaybackQuality(), N = { highres: '4320p', hd2160: '2160p', hd1440: '1440p', hd1080: '1080p', hd720: '720p', large: '480p', medium: '360p', small: '240p', tiny: '144p', auto: __T('Auto') };
        return l && l.map(function (q) { return { t: N[q] || q, on: q === at, go: function () { if (q === 'auto') p.setPlaybackQualityRange('auto'); else p.setPlaybackQualityRange(q, q); } }; });
      },
      function (v) { // several addresses in the page
        var l = [].filter.call(v.querySelectorAll('source'), function (s) { return s.src && (s.getAttribute('size') || s.getAttribute('label') || s.getAttribute('res') || s.getAttribute('title')); });
        return l.map(function (s) { var t = s.getAttribute('label') || s.getAttribute('title') || s.getAttribute('size') || s.getAttribute('res'); return { t: /^\d+$/.test(t) ? t + 'p' : t, on: v.currentSrc === s.src, go: function () { again(v, function () { v.src = s.src; }); } }; });
      },
      function (v) { // the entries of the player's own menu
        var box = boxOf(v) || v.parentNode, had = {}; if (!box || !box.querySelectorAll) return null;
        return [].filter.call(box.querySelectorAll('[class*="quality" i] *,[class*="resolution" i] *,[class*="kalite" i] *,[data-quality]'), function (e) { var t = e.textContent.trim(); if (e.children.length > 1 || e.closest('svg') || !/^(auto|otomatik|oto|4k|2k|fhd|hd|sd|(\d{3,4})\s?p?(\s?\(?(hd|fhd|full hd|4k|sd)\)?)?)$/i.test(t) || had[t]) return false; return had[t] = 1; })
          .map(function (e) { var c = e.className + ' ' + (e.parentNode.className || ''); return { t: e.textContent.trim(), on: /active|selected|current|checked/i.test(c) || e.getAttribute('aria-checked') === 'true', go: function () { e.click(); } }; });
      }
    ],
    subtitles: [
      function (v) { var p = jw(v), at = p && p.getCurrentCaptions && p.getCurrentCaptions(); return p && p.getCaptionsList && p.getCaptionsList().map(function (c, i) { return { t: c.label || __T('Subtitles ') + i, on: i === at, go: function () { p.setCurrentCaptions(i); } }; }); },
      function (v) { // video.js keeps the texts to itself, Plyr draws them and leaves the browser's own hidden
        var b = v.closest('.video-js'), p = b && b.player, y = v.plyr && v.plyr.captions ? v.plyr : null, l = [].filter.call(p && p.textTracks ? p.textTracks() : v.textTracks || [], function (t) { return /^(subtitles|captions)$/.test(t.kind); }), any; if (!l.length) return null;
        function on(t, i) { return y ? y.currentTrack === i : t.mode === 'showing'; }
        function only(t) { if (y) y.currentTrack = l.indexOf(t); else l.forEach(function (x) { x.mode = x === t ? 'showing' : 'disabled'; }); }
        any = l.some(on); return [{ t: __T('Off'), on: !any, go: function () { only(null); } }].concat(l.map(function (t, i) { return { t: t.label || t.language || __T('Subtitles ') + (i + 1), on: on(t, i), go: function () { only(t); } }; }));
      }
    ],
    audio: [
      function (v) { var p = jw(v), at = p && p.getCurrentAudioTrack && p.getCurrentAudioTrack(); return p && p.getAudioTracks && (p.getAudioTracks() || []).map(function (a, i) { return { t: a.name || a.language || __T('Audio ') + (i + 1), on: i === at, go: function () { p.setCurrentAudioTrack(i); } }; }); },
      function (v) { var h = v.__tvhls; return h && (h.audioTracks || []).map(function (a, i) { return { t: a.name || a.lang || __T('Audio ') + (i + 1), on: i === h.audioTrack, go: function () { h.audioTrack = i; } }; }); }
    ]
  };
  function offer(kind) { var f = OFFERS[kind], i, l; for (i = 0; i < f.length; i++) { try { l = f[i](pl.v); } catch (e) { l = null; } if (l && l.length > 1) return l; } return []; }

  // ---- how large the subtitles are: as the site has them, smaller or larger; kept for the next film. JW Player and video.js
  // are asked, the others take a rule. Nothing is touched as long as nobody has chosen another size.
  var SUBS = { small: 0.75, normal: 1, large: 1.5 }, OWN_SUBS = '.art-subtitle,.dplayer-subtitle';
  function subSize(v) {
    var k = SUBS[SET.subs] || 1, p, c, s; if ((v.__tvs || 1) === k) return; v.__tvs = k; addStyle('', 'tvb-subs'); s = document.getElementById('tvb-subs');
    if (s) s.textContent = k === 1 ? '' : 'video::cue{font-size:' + k + 'em!important}.plyr__caption,.art-subtitle>*,.dplayer-subtitle>*{font-size:' + k + 'em!important}' +
      (k > 1 ? ['.plyr__caption', '.art-subtitle>*', '.dplayer-subtitle>*'].map(function (e) { return 'html.tvb-theater ' + e; }).join() + '{font-size:' + 5 * k + 'vh!important;line-height:1.3!important;margin-top:.1em!important;margin-bottom:.1em!important}' : ''); // these stay as small as in the page when the film fills the screen
    try { p = jw(v); if (p && p.setCaptions) { c = p.getConfig().captions || {}; p.__tvs = p.__tvs || +c.fontSize || 14; p.setCaptions(Object.assign({}, c, { fontSize: p.__tvs * k })); } } catch (e) {}
    try { s = v.closest('.video-js'); p = s && s.player; if (p && p.textTrackSettings) { c = p.textTrackSettings.getValues(); p.textTrackSettings.setDefaults(); delete c.fontPercent; if (k !== 1) c.fontPercent = k; p.textTrackSettings.setValues(c); p.textTrackDisplay.updateDisplay(); } } catch (e) {}
  }
  function withSizes(l) { // the choices of the size below those of the language
    if (!l.length && !document.querySelector(OWN_SUBS)) return l; var N = { small: __T('Small text'), normal: __T('Normal text'), large: __T('Large text') };
    return l.concat(Object.keys(N).map(function (k, i) { return { t: N[k], cut: !i && l.length > 0, on: (SET.subs || 'normal') === k, go: function () { SET.subs = k; subSize(pl.v); tell({ subs: k }); } }; }));
  }

  // ---- full screen: the whole player when it follows the size (its subtitles and buttons stay), else the video alone
  function boxOf(v) {
    var a = v.getBoundingClientRect(), best = null, p = v.parentElement, b;
    for (; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      b = p.getBoundingClientRect(); if (b.width > a.width * 1.06 || b.height > a.height * 1.25) break; if (b.width < a.width * 0.9 || b.height < a.height * 0.8) continue; if (p.children.length > 1 || best) best = p;
    }
    return best;
  }
  function resized() { if (!theaterEl && !document.webkitFullscreenElement) bothBars(); try { origDispatch.call(window, new Event('resize')); } catch (e) {} }
  function fillFilm(v) {
    var b = boxOf(v); theaterOn(b || v); resized(); if (b) setTimeout(function () {
      if (theaterEl !== b) return; var r = v.getBoundingClientRect(), w = innerWidth, h = innerHeight;
      if (r.width > w * 1.02 || r.height > h * 1.02 || r.width < w * 0.97 && r.height < h * 0.97 || Math.abs(r.left + r.right - w) > w * 0.04 || Math.abs(r.top + r.bottom - h) > h * 0.04) theaterOn(v);
    }, 500);
    pl.looked = -1e9; setTimeout(playShow, 600);
  }
  function fullFilm() {
    if (isTop) toggleTheater(); else if (theaterEl || document.webkitFullscreenElement) window.top.postMessage({ tvb: 'unfill' }, '*'); else { fillFilm(pl.v); window.parent.postMessage({ tvb: 'theaterUp' }, '*'); }
  }

  // The player's own full-screen button, pressed with the remote control or a mouse, does what the Blue key does. The browser's own
  // full screen would hide the pointer, needs a real click, and makes sites draw their header again.
  var clicked = -1e9, steps = []; window.__tvb.steps = steps; // steps: for "Report a problem"
  function step(t) { if (steps.length > 30) steps.shift(); steps.push(Math.round(performance.now()) + ' ' + String(t).slice(0, 160)); }
  function name_(e) { return e ? e.tagName + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').slice(0, 60) : '-'; }
  var pressedEl = null, growEl = null; function pressAgain() { if (growEl && document.documentElement.contains(growEl)) { clicked = -1e9; fire(growEl, 'click', 0, 0); } }
  function byHand() { return performance.now() - clicked < 2500; }
  window.addEventListener('mousedown', function (e) { if (!e.isTrusted || pl.box && pl.box.contains(e.target)) return; clicked = performance.now(); pressedEl = e.target; if (isTop) pressed(window); else window.top.postMessage({ tvb: 'pressed' }, '*'); }, true);
  if (!asIs) (function () {
    function wrap(o, n, f) { var was = o && o[n]; if (typeof was === 'function') o[n] = function () { if (byHand() && f.call(this) === true) return Promise.resolve(); return was.apply(this, arguments); }; }
    function ask() {
      var e = this, v = film(); step('asked by ' + name_(e) + ', on: ' + !!theaterEl); if (theaterEl) { fullFilm(); return true; }
      if (v && (e === v || e.contains(v)) || isTop && (isFrameEl(e) || e.querySelector('iframe'))) { fullFilm(); return true; }
      if (e.tagName !== 'VIDEO' && !e.querySelector('video')) return false; theaterOn(e); if (isTop) { theaterActive = true; fills(); } else window.parent.postMessage({ tvb: 'theaterUp' }, '*'); return true;
    }
    function leave() { step('leave, on: ' + !!theaterEl); if (!theaterEl || document.webkitFullscreenElement) return false; fullFilm(); return true; }
    ['webkitRequestFullscreen', 'webkitRequestFullScreen', 'requestFullscreen'].forEach(function (n) { wrap(Element.prototype, n, ask); });
    ['webkitEnterFullscreen', 'webkitEnterFullScreen'].forEach(function (n) { wrap(HTMLVideoElement.prototype, n, ask); });
    ['webkitExitFullscreen', 'webkitCancelFullScreen', 'exitFullscreen'].forEach(function (n) { wrap(Document.prototype, n, leave); if (Object.prototype.hasOwnProperty.call(document, n)) wrap(document, n, leave); });
  })();

  // ---- the picture itself. The TV shows a film behind the page, through a hole in it. Round corners, filters, blending and
  // the like make the engine paint the player on a sheet of its own first; the hole is lost then: sound, but a black screen.
  var undone = []; window.__tvb.undone = undone; // for "Report a problem"
  function flat(e) {
    for (; e && e.nodeType === 1; e = e.parentElement) {
      var c = getComputedStyle(e), t = /^(VIDEO|IFRAME)$/.test(e.tagName), set = function (k, v) { var o = e.tagName + ' ' + k + ' was ' + String(c.getPropertyValue(k) || c.borderTopLeftRadius).slice(0, 80); if (undone.length < 40 && undone.indexOf(o) < 0) undone.push(o); e.style.setProperty(k, v, 'important'); };
      if ((t || c.overflowX !== 'visible' || c.overflowY !== 'visible') && [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomLeftRadius, c.borderBottomRightRadius].some(function (r) { return !/^0(px|%)?( 0(px|%)?)?$/.test(r); })) set('border-radius', '0');
      if (c.opacity !== '1' && +c.opacity > 0.5) set('opacity', '1'); if (c.filter && c.filter !== 'none') set('filter', 'none'); if (c.mixBlendMode && c.mixBlendMode !== 'normal') set('mix-blend-mode', 'normal');
      if (c.webkitClipPath && c.webkitClipPath !== 'none') set('-webkit-clip-path', 'none'); if (c.clipPath && c.clipPath !== 'none') set('clip-path', 'none'); if (c.webkitMaskImage && c.webkitMaskImage !== 'none') set('-webkit-mask-image', 'none');
      if (c.webkitBoxReflect && c.webkitBoxReflect !== 'none') set('-webkit-box-reflect', 'none'); if (c.perspective !== 'none') set('perspective', 'none'); if (c.transformStyle === 'preserve-3d') set('transform-style', 'flat'); if (/opacity|filter|mask|clip/.test(c.willChange)) set('will-change', 'auto');
    }
  }
  setInterval(function () {
    var v = asIs ? null : film(); if (!v) return; if (!v.__tvl) { v.__tvl = true; if (v.volume < 1) { if (v.muted) v.volume = 1; else setLoud(v, 1); } } subSize(v); flat(v); var r = v.getBoundingClientRect();
    document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).forEach(function (e) { if (e !== v && !isOurs(e) && getComputedStyle(e).mixBlendMode !== 'normal') e.style.setProperty('mix-blend-mode', 'normal', 'important'); });
    if (!isTop) window.parent.postMessage({ tvb: 'flat' }, '*'); if (v.__tvlook) v.__tvlook(); else watch(v);
  }, 1500);

  // ---- why a film stops or jumps. What happened to it goes along with a problem report (the last things, with the place in the
  // film and what was loaded there); the check for updates carries sums only. Nothing is measured but the film's own events and,
  // with the look above, whether its time and its pictures go on.
  var handAt = -1e9, breaks = window.__tvbreaks = [], sums = {}, sumsT = 0; function moved_() { handAt = performance.now(); }
  ['mousedown', 'keydown', 'touchstart'].forEach(function (t) { document.addEventListener(t, moved_, true); });
  var sumsSoon = false; function tellSums() { clearTimeout(sumsT); sumsT = 0; sumsSoon = false; if (Object.keys(sums).length) tvsay({ film: sums }); sums = {}; }
  function count_(k, n) { sums[k] = (sums[k] || 0) + n; if (sumsSoon || k === 'm' && sumsT) return; clearTimeout(sumsT); sumsSoon = k !== 'm'; sumsT = setTimeout(tellSums, sumsSoon ? 8000 : 300000); }
  window.addEventListener('pagehide', tellSums);
  function watch(v) {
    var last = v.currentTime, begun = performance.now(), since = 0, open = null, lastAt = begun, had = '', size = v.videoWidth, tick = begun, was = last, pics = 0;
    function held() { var l = [], i, b = v.buffered; for (i = 0; i < b.length; i++) if (b.end(i) > v.currentTime - 5 && l.length < 4) l.push(b.start(i).toFixed(1) + '-' + b.end(i).toFixed(1)); return l.join(' '); }
    function note(k, o) { o.what = k; o.after = Math.round(performance.now() / 1000); o.at = +v.currentTime.toFixed(2); o.held = o.held || held(); o.size = v.videoHeight; o.lost = v.webkitDroppedFrameCount; breaks.push(o); if (breaks.length > 40) breaks.shift(); return o; }
    function stop_(t) { if (since || v.paused || v.seeking || v.ended || performance.now() - handAt < 2500 || t - begun < 3000) return; since = t; had = held(); }
    function on() { var s, o = open; if (!since) return; s = (performance.now() - since) / 1000; since = 0; open = null; if (s < .3 || v.paused) return; if (o) { o.secs = +s.toFixed(1); delete o.still; } else note('stopped', { secs: +s.toFixed(1), held: had }); count_('w', 1); count_('s', s); }
    v.addEventListener('waiting', function () { stop_(performance.now()); });
    v.addEventListener('playing', on); v.addEventListener('pause', function () { since = 0; open = null; });
    v.addEventListener('timeupdate', function () { if (v.seeking) return; if (since && v.currentTime > last + .05) on(); last = v.currentTime; lastAt = performance.now(); });
    v.addEventListener('emptied', function () { since = 0; open = null; last = 0; begun = performance.now(); size = 0; pics = 0; });
    v.addEventListener('seeking', function () { var n = performance.now(), d = v.currentTime - last - (since || v.paused ? 0 : Math.min(1, (n - lastAt) / 1000) * v.playbackRate); if (n - handAt > 2500 && n - begun > 3000 && last > 0 && Math.abs(d) > .02) { note('jumped', { from: +last.toFixed(2), by: +d.toFixed(2), stood: since ? +((n - since) / 1000).toFixed(1) : 0 }); count_('j', 1); count_('a', Math.abs(d)); } last = v.currentTime; lastAt = n; });
    v.addEventListener('resize', function () { if (size && v.videoWidth && size !== v.videoWidth) { note('other picture size', { from: size, to: v.videoWidth }); count_('z', 1); } size = v.videoWidth; });
    v.__tvlook = function () {
      var n = performance.now(), t = v.currentTime, p = v.webkitDecodedFrameCount || 0, late = n - tick - 1500; if (v.paused || v.ended) { tick = n; was = t; pics = p; return; }
      count_('m', (n - tick) / 60000); if (late > 700) { note('page busy', { secs: +(late / 1000).toFixed(1) }); count_('p', 1); }
      if (since && !open && n - since > 3000) open = note('stopped', { secs: Math.round((n - since) / 1000), still: true, held: had });
      if (t === was && !v.seeking) stop_(tick); else if (pics && p === pics && t - was > 1) { note('picture stood still', { secs: +(t - was).toFixed(1) }); count_('f', 1); } tick = n; was = t; pics = p;
    };
  }

  // a film that waits or fails: the service listens to the network again for a while, for a problem report
  var stuckAt = -1e9; ['waiting', 'error'].forEach(function (t) { document.addEventListener(t, function (e) { var n = performance.now(); if (!/^(VIDEO|SOURCE)$/.test(e.target.tagName) || n - stuckAt < 15000) return; stuckAt = n; tvsay({ stuck: 1 }); }, true); });

  // ---- how loud the film is, 0 to 1. Players with a bar of their own are asked, so that it shows the same. Every film starts
  // at full: nothing is kept, and a player that kept the level of the last film is set back.
  function loud(v) { return v.muted ? 0 : v.volume; }
  function setLoud(v, n) {
    var p = jw(v), y = document.getElementById('movie_player'); n = n < 0.03 ? 0 : n > 0.97 ? 1 : Math.round(n * 100) / 100;
    try { if (p && p.setVolume) { p.setVolume(n * 100); if (p.setMute) p.setMute(!n); } else if (y && y.setVolume) { y.setVolume(n * 100); if (n) y.unMute(); } } catch (e) {}
    v.volume = n; v.muted = !n; v.__tvl = true; if (n) v.__tvn = n;
  }
  function mute(v) {
    var p = jw(v); if (!loud(v)) { if (v.volume) { if (p && p.setMute) p.setMute(false); v.muted = false; } else setLoud(v, v.__tvn || 1); } else { if (p && p.setMute) p.setMute(true); v.muted = true; }
  }

  // ---- drawing
  function clock(s) { s = Math.max(0, Math.floor(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s % 60 < 10 ? '0' : '') + s % 60; }
  function make(cls, parent, go) { var e = document.createElement('div'); e.className = cls; if (go) e.__go = go; parent.appendChild(e); return e; }
  // The site's own bar at the lower edge of the video: how high it reaches, its thin progress line included, and what it is made
  // of. Measured in the page itself, so it is also known while the player hides it.
  var WORKS = '[class*="control" i],[class*="progress" i],[class*="seek" i],[class*="slider" i],[class*="timeline" i],[class*="bar-" i],[class*="-bar" i],[role="slider"],input[type="range"],button';
  function drawn_(e) { for (var o = 1, n = e; n && n.nodeType === 1; n = n.parentElement) o *= getComputedStyle(n).opacity; return o > 0.05 && getComputedStyle(e).visibility !== 'hidden'; }
  function siteBar(v, full) {
    var out = { low: 0, list: [] }; if (theaterEl === v) return out; var r = v.getBoundingClientRect(), low = Math.min(innerHeight, r.bottom), top = low, found = [], again = true;
    var root = theaterEl && theaterEl.contains(v) ? theaterEl : document.webkitFullscreenElement && document.webkitFullscreenElement.contains(v) ? document.webkitFullscreenElement : boxOf(v) || v.parentElement, l = root ? root.getElementsByTagName('*') : [], i, e, b;
    for (i = 0; i < l.length && i < 700; i++) {
      e = l[i]; b = e.getBoundingClientRect();
      if (b.width < r.width * 0.3 || b.height < 1 || b.height > Math.min(200, r.height * 0.42) || b.bottom > low + 12 || b.bottom < low - 200) continue;
      if (e.ownerSVGElement || e === v || e.contains(v) || isOurs(e)) continue;
      if (/sub(title)?s?\b|caption|cue|text-track|altyaz/i.test(e.className) || !(e.matches(WORKS) || e.querySelector(WORKS))) continue;
      if (!full && /next-?up|up-?next|related|tooltip|menu|popup|settings/i.test(e.className) && ![].some.call(e.getElementsByTagName('*'), function (x) { return !x.firstElementChild && x.offsetWidth && drawn_(x); })) continue; // comes up only now and then: no room is kept for it
      found.push({ e: e, t: b.top, b: b.bottom });
    }
    while (again) { again = false; found = found.filter(function (f) { if (f.b < top - 16) return true; if (f.t < top) { top = f.t; again = true; } out.list.push(f.e); return false; }); } // row upon row, from the edge upwards
    out.low = Math.max(low - top, v.controls ? 54 : 0); return out;
  }
  // In full screen there is one bar only: ours can do it all, the one of the site goes away until the film is small again
  function oneBar(v, full) {
    var key = [full, Math.round(v.offsetWidth), Math.round(v.offsetHeight)].join(), t = performance.now(), m; if (key !== pl.sized) { pl.sized = key; pl.sizes = 0; pl.low = 0; } else if (t - pl.sizedAt < (pl.sizes < 4 ? 450 : 3000)) return;
    pl.sizedAt = t; pl.sizes++; m = siteBar(v, full);
    if (!full) { bothBars(); pl.low = Math.max(pl.low, m.low); return; }
    pl.low = 0; addStyle('html [data-tvb-bar]:not(#tvb-a):not(#tvb-b){opacity:0!important;visibility:hidden!important;pointer-events:none!important}', 'tvb-onebar');
    m.list.forEach(function (e) { if (!e.hasAttribute('data-tvb-bar')) origSetAttr.call(e, 'data-tvb-bar', ''); }); if (v.controls) { v.controls = false; v.__tvc = true; }
  }
  function bothBars() { [].forEach.call(document.querySelectorAll('[data-tvb-bar]'), function (e) { e.removeAttribute('data-tvb-bar'); }); [].forEach.call(document.getElementsByTagName('video'), function (v) { if (v.__tvc) { v.__tvc = false; v.controls = true; } }); }
  function playShow(calm) { // calm: the pointer only moves; the buttons are up and are drawn twice a second anyway. Says whether it has drawn
    var v = film(); if (!v || disabled && !theaterEl) return; if (!pl.box) {
      addStyle(PLAY_CSS, 'tvb-playcss'); pl.box = document.createElement('div'); pl.box.id = 'tvb-play';
    }
    pl.up = true; clearTimeout(pl.hide); pl.hide = setTimeout(playHide, pl.open && pl.open !== 'level' ? 12000 : 4000); if (calm === true && pl.tick && pl.drawn === v) return false; playDraw(); if (!pl.tick) pl.tick = setInterval(function () { playDraw(true); }, 500); return true;
  }
  function playHide() { pl.up = false; pl.open = ''; clearTimeout(pl.hide); clearInterval(pl.tick); pl.tick = 0; if (pl.box) pl.box.classList.remove('up'); }
  function playDraw(tick) {
    var v = film(), t = performance.now(), b = pl.box, f = document.webkitFullscreenElement, full = !!(theaterEl || f), home; if (!v || !b) return; pl.drawn = v;
    home = f && !/^(VIDEO|IFRAME)$/.test(f.tagName) ? f : document.documentElement; if (b.parentNode !== home) home.appendChild(b);
    oneBar(v, full);
    var r = v.getBoundingClientRect(), L = full ? 0 : Math.max(0, r.left), R = full ? innerWidth : Math.min(innerWidth, r.right), B = full ? innerHeight : Math.min(innerHeight, r.bottom), w = R - L, whole = full, ends = isFinite(v.duration) && v.duration > 0;
    if (w < 260 || !full && r.height < 150) { b.classList.remove('up'); return; }
    if (tick !== true || !pl.offers || pl.offers.full !== full || pl.offers.v !== v || t - pl.offers.t > 1400) pl.offers = { t: t, v: v, full: full, q: offer('quality'), s: full ? withSizes(offer('subtitles')) : [], a: full ? offer('audio') : [] }; // the player itself is asked: not at every look
    var q = pl.offers.q, s = pl.offers.s, a = pl.offers.a, now = q.filter(function (o) { return o.on; })[0];
    var made = [whole, ends, full, v.paused, !loud(v), loud(v) > 0.5, pl.open, JSON.stringify([q, s, a])].join();
    if (made !== pl.made) {
      pl.made = made; b.innerHTML = ''; pl.hot = pl.level = null;
      var button = function (icon, go, text) { var e = make('p', b, go); if (icon) e.innerHTML = '<svg viewBox="0 0 24 24">' + PICS[icon] + '</svg>'; else e.textContent = text; return e; };
      var choice = function (kind, l, text) {
        if (l.length < 2) return; button('', function () { pl.open = pl.open === kind ? '' : kind; playShow(); }, text); if (pl.open !== kind) return; var m = make('list', b);
        l.forEach(function (o) { make('p' + (o.on ? ' yes' : '') + (o.cut ? ' cut' : ''), m, function () { try { o.go(); } catch (e) {} pl.open = ''; playShow(); }).textContent = o.t; });
      };
      button(v.paused ? 'play' : 'pause', function () { mediaAction('toggle'); setTimeout(playShow, 60); });
      if (whole && ends) { button('back', function () { mediaAction('rw'); playShow(); }); button('on', function () { mediaAction('ff'); playShow(); }); }
      if (whole) { pl.time = make('time', b); if (ends) { pl.bar = make('seek', b, function (x) { var z = pl.bar.getBoundingClientRect(); moved_(); v.currentTime = Math.max(0, Math.min(1, (x - z.left) / z.width)) * v.duration; playShow(); }); pl.bar.appendChild(document.createElement('i')); } else make('seek', b).style.visibility = 'hidden'; }
      if (pl.open === 'level') { // to the left of its button, which stays where the pointer is
        pl.num = make('num', b); pl.level = make('level', b, function (x) { var z = pl.level.getBoundingClientRect(), e = parseFloat(getComputedStyle(pl.level).paddingLeft); setLoud(v, (x - z.left - e) / (z.width - 2 * e)); playShow(); }); make('way', pl.level).appendChild(document.createElement('i'));
      }
      pl.sound = button(!loud(v) ? 'mute' : loud(v) > 0.5 ? 'loud' : 'low', function () { mute(v); setTimeout(playShow, 60); });
      choice('audio', a, __T('Audio')); choice('subtitles', s, __T('Subtitles')); choice('quality', q, now ? now.t : __T('Quality')); button(full ? 'small' : 'full', fullFilm);
    }
    var size = Math.max(13, Math.min(30, full ? w / 64 : w / 46)), low = (pl.low ? pl.low + 6 : whole ? size : 8), m = b.querySelector('.list');
    size = [size + 'px', innerHeight - B + low + 'px', innerWidth - R + (whole ? w * 0.03 : 8) + 'px', whole ? w * 0.03 + 'px' : 'auto', Math.max(120, B - low - size * 4) + 'px']; if (m) m.style.maxHeight = size[4];
    if (b.__at !== size.join()) { b.__at = size.join(); b.style.fontSize = size[0]; b.style.bottom = size[1]; b.style.right = size[2]; b.style.left = size[3]; }
    if (whole) { m = ends ? clock(v.currentTime) + ' / ' + clock(v.duration) : __T('Live'); if (pl.time.textContent !== m) pl.time.textContent = m; if (ends) pl.bar.firstChild.style.width = v.currentTime / v.duration * 100 + '%'; }
    if (pl.level) { var n_ = Math.round(loud(v) * 100) + '%'; pl.level.firstChild.firstChild.style.width = n_; if (pl.num.textContent !== n_) pl.num.textContent = n_; }
    b.classList.add('up');
  }

  // ---- the pointer: true when it is on these buttons, which then belong to nobody else
  function playAt(x, y, press, e) { // e: what lies there, if that is known already
    if (!pl.up || !pl.box) e = null; else if (e === undefined) e = document.elementFromPoint(x, y); if (!e || !pl.box.contains(e)) { if (pl.hot) { pl.hot.classList.remove('hot'); pl.hot = null; } if (pl.open === 'level') { pl.open = ''; if (pl.up) playDraw(); } return false; }
    while (e !== pl.box && !e.__go) e = e.parentNode; if (e === pl.box) e = null;
    if (e && (e === pl.sound ? !pl.open : pl.open === 'level' && e !== pl.level)) { pl.open = e === pl.sound ? 'level' : ''; playDraw(); return playAt(x, y, press); } // on the loudspeaker: its slider comes
    if (pl.hot !== e) { if (pl.hot) pl.hot.classList.remove('hot'); pl.hot = e; if (e) e.classList.add('hot'); } if (press && e) e.__go(x); return true;
  }
  function overFilm(x, y, e) {
    var v = asIs ? null : film(), r = v && v.getBoundingClientRect(); if (!v) return false;
    if (theaterEl || x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { if (playShow(true)) e = undefined; } return playAt(x, y, false, e);
  }
  var toldAt = 0; window.addEventListener('mousemove', function (e) {
    if (!e.isTrusted) return; if (!isTop && performance.now() - toldAt > 500) { toldAt = performance.now(); window.top.postMessage({ tvb: 'mouse' }, '*'); } overFilm(e.clientX, e.clientY);
  }, true);
  // the slider of the sound pulled with a mouse (a press that is kept from the page brings pointermove only, no mousemove)
  window.addEventListener('pointermove', function (e) { if (!pl.pull || !e.isTrusted) return; if (!(e.buttons & 1)) { pl.pull = false; return; } if (pl.level) { pl.pulled = true; pl.level.__go(e.clientX); } }, true);
  ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick'].forEach(function (n) {
    window.addEventListener(n, function (e) { if (!e.isTrusted || !pl.box || !pl.box.contains(e.target)) return; e.stopImmediatePropagation(); e.preventDefault(); if (n === 'pointerdown') { pl.pull = !!pl.level && pl.level.contains(e.target); pl.pulled = false; } if (n === 'click' && !pl.pulled) playAt(e.clientX, e.clientY, true); }, true);
  });
